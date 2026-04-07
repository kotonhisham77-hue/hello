(function (global) {
  const GUEST_KEY = 'fallacy_guest_cart';

  function notifyCartChange() {
    try {
      window.dispatchEvent(new CustomEvent('fallacy-cart-changed'));
    } catch (e) {}
  }

  function getToken() {
    return localStorage.getItem('token');
  }

  function authHeaders() {
    const t = getToken();
    const h = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (t) h.Authorization = 'Bearer ' + t;
    return h;
  }

  function readGuestCart() {
    try {
      const raw = localStorage.getItem(GUEST_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function writeGuestCart(items) {
    localStorage.setItem(GUEST_KEY, JSON.stringify(items));
  }

  function guestFindIndex(items, productKey) {
    return items.findIndex(function (x) {
      return x.productKey === productKey;
    });
  }

  function summarizeGuest(items) {
    let subtotal = 0;
    let totalQty = 0;
    items.forEach(function (r) {
      subtotal += r.price * r.quantity;
      totalQty += r.quantity;
    });
    return { items: items.slice(), subtotal: subtotal, totalQty: totalQty, isGuest: true };
  }

  function guestUpsert(payload) {
    const items = readGuestCart();
    const i = guestFindIndex(items, payload.productKey);
    const qty = Math.min(99, Math.max(1, parseInt(payload.quantity, 10) || 1));
    if (i >= 0) {
      items[i].quantity = Math.min(99, items[i].quantity + qty);
      items[i].title = payload.title;
      items[i].price = Number(payload.price);
      if (payload.imagePath) items[i].imagePath = payload.imagePath;
    } else {
      items.push({
        id: 'g-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9),
        productKey: payload.productKey,
        title: payload.title,
        price: Number(payload.price),
        imagePath: payload.imagePath || null,
        quantity: qty,
      });
    }
    writeGuestCart(items);
    return summarizeGuest(items);
  }

  async function fetchCart() {
    if (!getToken()) {
      return summarizeGuest(readGuestCart());
    }
    const res = await fetch('/api/cart', { headers: authHeaders() });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('token');
      return summarizeGuest(readGuestCart());
    }
    const data = await res.json();
    return Object.assign({ isGuest: false }, data);
  }

  async function apiAdd(payload) {
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) throw new Error(data.message || 'Could not add to cart');
    return data;
  }

  async function addToCart(product) {
    var productKey = String(product.productKey || '').trim();
    var title = String(product.title || '').trim();
    var size = product.size ? String(product.size).trim() : '';
    if (size) {
      productKey = productKey + '|' + size;
      title = title + ' (' + size + ')';
    }
    const payload = {
      productKey: productKey,
      title: title,
      price: Number(product.price),
      imagePath: product.imagePath || null,
      quantity: product.quantity || 1,
      size: size || null,
    };
    if (!getToken()) {
      const g = guestUpsert(payload);
      updateBadges(g.totalQty);
      notifyCartChange();
      return g;
    }
    const data = await apiAdd(payload);
    updateBadges(data.totalQty);
    notifyCartChange();
    return data;
  }

  async function patchGuestQty(productKey, quantity) {
    const items = readGuestCart();
    const i = guestFindIndex(items, productKey);
    if (i < 0) return summarizeGuest(items);
    if (quantity <= 0) items.splice(i, 1);
    else items[i].quantity = Math.min(99, quantity);
    writeGuestCart(items);
    return summarizeGuest(items);
  }

  async function patchQuantity(lineId, productKey, quantity) {
    if (!getToken()) {
      const s = await patchGuestQty(productKey, quantity);
      updateBadges(s.totalQty);
      notifyCartChange();
      return s;
    }
    const res = await fetch('/api/cart/' + lineId, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ quantity: quantity }),
    });
    const data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) throw new Error(data.message || 'Could not update quantity');
    updateBadges(data.totalQty);
    notifyCartChange();
    return data;
  }

  async function removeLine(lineId, productKey) {
    if (!getToken()) {
      const items = readGuestCart().filter(function (x) {
        return x.productKey !== productKey;
      });
      writeGuestCart(items);
      const s = summarizeGuest(items);
      updateBadges(s.totalQty);
      notifyCartChange();
      return s;
    }
    const res = await fetch('/api/cart/' + lineId, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) throw new Error(data.message || 'Could not remove item');
    updateBadges(data.totalQty);
    notifyCartChange();
    return data;
  }

  async function clearCart() {
    if (!getToken()) {
      writeGuestCart([]);
      const s = summarizeGuest([]);
      updateBadges(0);
      notifyCartChange();
      return s;
    }
    const res = await fetch('/api/cart', { method: 'DELETE', headers: authHeaders() });
    const data = await res.json().catch(function () {
      return {};
    });
    if (!res.ok) throw new Error(data.message || 'Could not clear cart');
    updateBadges(data.totalQty);
    notifyCartChange();
    return data;
  }

  async function syncGuestToServer() {
    const t = getToken();
    if (!t) return { merged: 0 };
    const guest = readGuestCart();
    if (!guest.length) return { merged: 0 };
    for (let i = 0; i < guest.length; i++) {
      const line = guest[i];
      const res = await fetch('/api/cart', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          productKey: line.productKey,
          title: line.title,
          price: line.price,
          imagePath: line.imagePath,
          quantity: line.quantity,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(function () {
          return {};
        });
        throw new Error(err.message || 'Could not merge cart');
      }
    }
    localStorage.removeItem(GUEST_KEY);
    const summary = await fetchCart();
    updateBadges(summary.totalQty);
    notifyCartChange();
    return { merged: guest.length };
  }

  function updateBadges(qty) {
    const n = Math.max(0, parseInt(qty, 10) || 0);
    document.querySelectorAll('[data-cart-badge]').forEach(function (el) {
      el.textContent = String(n);
      el.classList.toggle('badge--hidden', n === 0);
    });
  }

  async function refreshBadges() {
    try {
      const c = await fetchCart();
      updateBadges(c.totalQty || 0);
    } catch (e) {
      updateBadges(0);
    }
  }

function bindQuickViewButtons() {
        document.addEventListener(
            'click',
            function (e) {
                const btn = e.target.closest('.quick-view-btn');
                if (!btn) return;
                e.preventDefault();
                const card = btn.closest('.product-card');
                if (!card) return;
                const addBtn = card.querySelector('.add-to-cart-btn');
                if (!addBtn) return;
                const payload = {
                    productKey: addBtn.getAttribute('data-product-key'),
                    title: addBtn.getAttribute('data-title'),
                    price: addBtn.getAttribute('data-price'),
                    imagePath: addBtn.getAttribute('data-image'),
                };
                if (!payload.productKey || !payload.title || payload.price == null) {
                    console.warn('Quick view: missing product metadata');
                    return;
                }
                try {
                    sessionStorage.setItem('fallacyQuickViewItem', JSON.stringify(payload));
                } catch (err) {
                    console.warn('Could not save quick view payload', err);
                }
                window.location.href = 'quickview.html';
            },
            false
        );
    }

    function bindAddButtons() {
        document.addEventListener(
            'click',
            function (e) {
                const btn = e.target.closest('.add-to-cart-btn');
                if (!btn) return;
                e.preventDefault();
                const key = btn.getAttribute('data-product-key');
                const title = btn.getAttribute('data-title');
                const price = btn.getAttribute('data-price');
                const imagePath = btn.getAttribute('data-image');
                const quantity = btn.getAttribute('data-quantity') || '1';
                const size = btn.getAttribute('data-size');
                if (!key || !title || price == null) {
                    console.warn('Add to cart: missing data-product-key / data-title / data-price');
                    return;
                }
                btn.disabled = true;
                addToCart({
                    productKey: key,
                    title: size ? title + ' (' + size + ')' : title,
                    price: price,
                    imagePath: imagePath,
                    quantity: quantity,
                })
                    .then(function () {
                        btn.classList.add('cart-added-flash');
                        setTimeout(function () {
                            btn.classList.remove('cart-added-flash');
                        }, 650);
                    })
                    .catch(function (err) {
                        alert(err.message || 'Could not add to cart');
                    })
                    .finally(function () {
                        btn.disabled = false;
                    });
            },
            false
        );
    }

    function init() {
        bindAddButtons();
        bindQuickViewButtons();
    refreshBadges();
  }

  global.FallacyCart = {
    init: init,
    getToken: getToken,
    authHeaders: authHeaders,
    fetchCart: fetchCart,
    addToCart: addToCart,
    patchQuantity: patchQuantity,
    removeLine: removeLine,
    clearCart: clearCart,
    syncGuestToServer: syncGuestToServer,
    refreshBadges: refreshBadges,
    updateBadges: updateBadges,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
