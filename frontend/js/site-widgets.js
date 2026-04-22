(function () {
  if (typeof window.FallacyCart === 'undefined') {
    console.warn('site-widgets.js: load cart.js first');
  }

  var root;
  var backdrop;
  var cartDrawer;
  var accountPop;
  var toastHost;

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function showToast(msg) {
    if (!toastHost) return;
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    toastHost.appendChild(el);
    requestAnimationFrame(function () {
      el.classList.add('toast--show');
    });
    setTimeout(function () {
      el.classList.remove('toast--show');
      setTimeout(function () {
        el.remove();
      }, 320);
    }, 2600);
  }

  function setOpen(which) {
    var openCart = which === 'cart';
    var openAcc = which === 'account';
    if (backdrop) backdrop.classList.toggle('is-open', openCart || openAcc);
    if (cartDrawer) cartDrawer.classList.toggle('is-open', openCart);
    if (accountPop) accountPop.classList.toggle('is-open', openAcc);
    document.body.classList.toggle('site-widget-lock', openCart || openAcc);
    document.querySelectorAll('.js-open-cart').forEach(function (b) {
      b.setAttribute('aria-expanded', openCart ? 'true' : 'false');
    });
    document.querySelectorAll('.js-open-account').forEach(function (b) {
      b.setAttribute('aria-expanded', openAcc ? 'true' : 'false');
    });
  }

  function closeAll() {
    setOpen(null);
  }

  function openCart() {
    if (accountPop && accountPop.classList.contains('is-open')) setOpen(null);
    setOpen('cart');
    loadCartWidget();
  }

  function openAccount() {
    if (cartDrawer && cartDrawer.classList.contains('is-open')) setOpen(null);
    setOpen('account');
    loadAccountWidget();
  }

  function loadCartWidget() {
    if (!window.FallacyCart) return;
    var box = document.getElementById('widgetCartList');
    var empty = document.getElementById('widgetCartEmpty');
    var footer = document.getElementById('widgetCartFooter');
    var sub = document.getElementById('widgetCartSubtotal');
    var hint = document.getElementById('widgetCartHint');
    var token = localStorage.getItem('token');
    if (hint) {
      hint.textContent = token
        ? 'Items are saved to your account.'
        : 'Guest cart is stored on this device only. Sign in to sync.';
    }
    FallacyCart.fetchCart()
      .then(function (summary) {
        FallacyCart.updateBadges(summary.totalQty);
        if (!summary.items.length) {
          if (box) box.innerHTML = '';
          if (empty) empty.hidden = false;
          if (footer) footer.hidden = true;
          return;
        }
        if (empty) empty.hidden = true;
        if (footer) footer.hidden = false;
        if (sub) sub.textContent = String(Math.round(summary.subtotal * 100) / 100);
        if (box) {
          box.innerHTML = summary.items
            .map(function (item) {
              var img = item.imagePath || 'assets/logo.png';
              var pkEnc = encodeURIComponent(String(item.productKey));
              var sizeHtml = '';
              if (item.size) {
                sizeHtml = '<div class="cart-line-size">Size: ' + escapeHtml(item.size) + '</div>';
              } else if (item.title) {
                var sizeMatch = item.title.match(/\((XS|S|M|L|XL|XXL|XXXL)\)$/);
                if (sizeMatch) {
                  sizeHtml = '<div class="cart-line-size">Size: ' + escapeHtml(sizeMatch[1]) + '</div>';
                }
              }
              return (
                '<div class="cart-line" data-line-id="' +
                item.id +
                '" data-product-key="' +
                pkEnc +
                '">' +
                '<img src="' +
                img +
                '" alt="" class="cart-line-thumb" loading="lazy">' +
                '<div class="cart-line-body">' +
                '<div class="cart-line-title">' +
                escapeHtml(item.title) +
                '</div>' +
                sizeHtml +
                '<div class="cart-line-meta">' +
                Math.round(item.price) +
                ' BDT · each</div>' +
                '<div class="qty-stepper">' +
                '<button type="button" class="qty-btn" data-act="minus" aria-label="Decrease">−</button>' +
                '<span class="qty-val">' +
                item.quantity +
                '</span>' +
                '<button type="button" class="qty-btn" data-act="plus" aria-label="Increase">+</button>' +
                '</div></div>' +
                '<button type="button" class="cart-line-remove" title="Remove" aria-label="Remove">×</button></div>'
              );
            })
            .join('');
        }
      })
      .catch(function () {
        showToast('Could not load cart');
      });
  }

  function loadAccountWidget() {
    var guest = document.getElementById('widgetAccountGuest');
    var user = document.getElementById('widgetAccountUser');
    var emailEl = document.getElementById('widgetAccountEmail');
    var token = localStorage.getItem('token');
    if (!guest || !user) return;
    if (!token) {
      guest.hidden = false;
      user.hidden = true;
      return;
    }
    guest.hidden = true;
    user.hidden = false;
    if (emailEl) emailEl.textContent = '…';
    fetch('/api/profile', {
      headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
    })
      .then(function (res) {
        return res.json().then(function (body) {
          return { ok: res.ok, body: body };
        });
      })
      .then(function (r) {
        if (!r.ok || !r.body.user) {
          if (emailEl) emailEl.textContent = 'Signed in';
          return;
        }
        if (emailEl) emailEl.textContent = r.body.user.email;
      })
      .catch(function () {
        if (emailEl) emailEl.textContent = 'Signed in';
      });
  }

  function inject() {
    if (document.getElementById('site-widgets-root')) return;
    root = document.createElement('div');
    root.id = 'site-widgets-root';
    root.innerHTML =
      '<div class="site-overlay" id="siteOverlay" aria-hidden="true"></div>' +
      '<aside class="site-drawer" id="siteCartDrawer" aria-label="Shopping cart" aria-hidden="true">' +
      '<div class="site-drawer-head">' +
      '<h2 class="site-drawer-title">Your cart</h2>' +
      '<button type="button" class="site-drawer-close" id="siteCartClose" aria-label="Close cart"><i class="fas fa-times"></i></button>' +
      '</div>' +
      '<p class="cart-hint" id="widgetCartHint"></p>' +
      '<div id="widgetCartEmpty" class="cart-empty" hidden>' +
      '<i class="fas fa-shopping-basket cart-empty-icon"></i>' +
      '<p>Your cart is empty.</p>' +
      '<a href="index.html#products" class="btn-primary-profile">Browse products</a>' +
      '</div>' +
      '<div id="widgetCartList" class="cart-list site-drawer-scroll"></div>' +
      '<div class="cart-footer site-drawer-foot" id="widgetCartFooter" hidden>' +
      '<div class="cart-subtotal-row">' +
      '<span>Estimated total</span>' +
      '<strong><span id="widgetCartSubtotal">0</span> BDT</strong>' +
      '</div>' +
      '<div class="cart-footer-actions">' +
      '<button type="button" class="btn-secondary" id="widgetClearCart">Clear cart</button>' +
      '<button type="button" class="btn-primary-profile" id="widgetCheckout">Checkout</button>' +
      '</div></div></aside>' +
      '<div class="site-account-pop" id="siteAccountPop" role="dialog" aria-label="Account menu" aria-hidden="true">' +
      '<div class="site-account-pop-inner">' +
      '<button type="button" class="site-drawer-close site-account-close" id="siteAccountClose" aria-label="Close"><i class="fas fa-times"></i></button>' +
      '<div id="widgetAccountGuest">' +
      '<p class="site-account-title">Account</p>' +
      '<p class="site-account-lead">Sign in to save your cart and view orders.</p>' +
      '<a href="login.html" class="btn-primary-profile site-account-btn">Sign in</a>' +
      '<a href="signup.html" class="btn-secondary site-account-btn">Create account</a>' +
      '</div>' +
      '<div id="widgetAccountUser" hidden>' +
      '<p class="site-account-title">Signed in</p>' +
      '<p class="site-account-email" id="widgetAccountEmail"></p>' +
      '<a href="profile.html" class="btn-secondary site-account-btn">Account details</a>' +
      '<button type="button" class="btn-secondary site-account-btn" id="widgetLogout">Log out</button>' +
      '</div></div></div>' +
      '<div id="siteToastHost" class="toast-host" aria-live="polite"></div>';

    document.body.appendChild(root);
    backdrop = document.getElementById('siteOverlay');
    cartDrawer = document.getElementById('siteCartDrawer');
    accountPop = document.getElementById('siteAccountPop');
    toastHost = document.getElementById('siteToastHost');

    backdrop.addEventListener('click', closeAll);
    document.getElementById('siteCartClose').addEventListener('click', closeAll);
    document.getElementById('siteAccountClose').addEventListener('click', closeAll);

    document.getElementById('widgetClearCart').addEventListener('click', function () {
      if (!window.FallacyCart) return;
      FallacyCart.clearCart()
        .then(function () {
          showToast('Cart cleared');
          loadCartWidget();
        })
        .catch(function (err) {
          showToast(err.message || 'Error');
        });
    });

    document.getElementById('widgetCheckout').addEventListener('click', function () {
      if (!window.FallacyCart) {
        showToast('Could not load checkout');
        return;
      }
      FallacyCart.fetchCart()
        .then(function (summary) {
          if (!summary.items || !summary.items.length) {
            showToast('Your cart is empty');
            return;
          }
          window.location.href = 'checkout.html';
        })
        .catch(function () {
          showToast('Could not load cart');
        });
    });

    document.getElementById('widgetLogout').addEventListener('click', function () {
      localStorage.removeItem('token');
      showToast('Signed out');
      closeAll();
      loadAccountWidget();
      if (window.FallacyCart) FallacyCart.refreshBadges();
      window.dispatchEvent(new CustomEvent('fallacy-auth-changed'));
      if (window.location.pathname.indexOf('profile') !== -1) {
        window.location.reload();
      }
    });

    document.getElementById('widgetCartList').addEventListener('click', function (e) {
      if (!window.FallacyCart) return;
      var line = e.target.closest('.cart-line');
      if (!line) return;
      var lineId = line.getAttribute('data-line-id');
      var productKey = decodeURIComponent(line.getAttribute('data-product-key') || '');
      var qtyEl = line.querySelector('.qty-val');
      var q = parseInt(qtyEl.textContent, 10) || 1;

      if (e.target.closest('.cart-line-remove')) {
        FallacyCart.removeLine(lineId, productKey)
          .then(function () {
            showToast('Removed from cart');
            loadCartWidget();
          })
          .catch(function (err) {
            showToast(err.message || 'Error');
          });
        return;
      }

      var actBtn = e.target.closest('[data-act]');
      if (!actBtn) return;
      var act = actBtn.getAttribute('data-act');
      var next = act === 'plus' ? q + 1 : q - 1;
      FallacyCart.patchQuantity(lineId, productKey, next)
        .then(function () {
          loadCartWidget();
        })
        .catch(function (err) {
          showToast(err.message || 'Error');
        });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAll();
    });
  }

  function bindHeader() {
    document.addEventListener(
      'click',
      function (e) {
        if (e.target.closest('.js-open-cart')) {
          e.preventDefault();
          var isOpen = cartDrawer && cartDrawer.classList.contains('is-open');
          if (isOpen) closeAll();
          else openCart();
          return;
        }
        if (e.target.closest('.js-open-account')) {
          e.preventDefault();
          var isOpenA = accountPop && accountPop.classList.contains('is-open');
          if (isOpenA) closeAll();
          else openAccount();
          return;
        }
        if (e.target.closest('.quick-view-btn')) {
          e.preventDefault();
          var card = e.target.closest('.product-card');
          if (!card) return;
          var addBtn = card.querySelector('.add-to-cart-btn');
          if (!addBtn) return;
          var productKey = addBtn.getAttribute('data-product-key');
          var title = addBtn.getAttribute('data-title');
          var price = addBtn.getAttribute('data-price');
          var image = addBtn.getAttribute('data-image');
          if (!productKey || !title || !price || !image) return;
          var item = {
            productKey: productKey,
            title: title,
            price: price,
            imagePath: image
          };
          sessionStorage.setItem('fallacyQuickViewItem', JSON.stringify(item));
          window.location.href = 'frontend/quickview.html';
          return;
        }
      },
      true
    );
  }

  function routeHash() {
    var h = location.hash.replace(/^#/, '');
    if (h === 'cart') {
      openCart();
      history.replaceState(null, '', location.pathname + location.search);
    } else if (h === 'account') {
      openAccount();
      history.replaceState(null, '', location.pathname + location.search);
    }
  }

  function init() {
    inject();
    bindHeader();
    routeHash();
    window.addEventListener('hashchange', routeHash);
    window.SiteWidgets = {
      openCart: openCart,
      openAccount: openAccount,
      closeAll: closeAll,
      refreshCart: loadCartWidget,
      refreshAccount: loadAccountWidget,
    };
    window.addEventListener('fallacy-auth-changed', function () {
      loadAccountWidget();
    });
    window.addEventListener('fallacy-cart-changed', function () {
      if (cartDrawer && cartDrawer.classList.contains('is-open')) {
        loadCartWidget();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
