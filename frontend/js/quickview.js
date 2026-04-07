(function () {
  'use strict';

  var PRODUCT_DESCRIPTION = {
    'featured-home-1': 'A premium hoodie with warm fleece lining for a cozy streetwear look.',
    'featured-home-2': 'Soft sweatshirt with bold branding and a comfortable fit.',
    'featured-home-3': 'Lightweight summer tee with modern print and breathable fabric.',
    'featured-home-4': 'Official jersey inspired by CPL design for sporty comfort.',
    'featured-home-5': 'Casual tee with a clean cut and everyday versatility.',
    'featured-home-6': 'Signature graphic T-shirt made from premium cotton.',
    'jersey-1': 'Lightweight athletic jersey with vibrant CPL colors and breathable mesh.',
    'jersey-2': 'Team-inspired jersey designed for fans and active motion.',
    'summer-1': 'Breathable summer tee designed for warm-weather texture and comfort.',
    'summer-2': 'Classic short-sleeve shirt with relaxed fit and everyday style.',
    'summer-3': 'Soft cotton tee with a modern look and easy layering potential.',
    'winter-1': 'Warm hoodie made for chilly evenings with a cozy inside lining.',
    'winter-2': 'Plush sweatshirt built to keep you warm and stylish through winter.',
  };

  function getQuickViewItem() {
    try {
      var raw = sessionStorage.getItem('fallacyQuickViewItem');
      if (!raw) return null;
      var item = JSON.parse(raw);
      if (!item || !item.productKey) return null;
      return item;
    } catch (err) {
      return null;
    }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setImage(src, alt) {
    var img = document.getElementById('quickviewImage');
    if (!img) return;
    img.src = src || 'assets/logo.png';
    img.alt = alt || 'Product image';
  }

  function renderEmptyState() {
    var container = document.getElementById('quickviewContent');
    if (!container) return;
    container.innerHTML = '<div class="quickview-empty"><h2>Product not found</h2><p>Please open a product quick view from the shop first.</p><a class="btn-primary-profile" href="index.html#products">Browse products</a></div>';
  }

  function renderQuickView(item) {
    if (!item) {
      renderEmptyState();
      return;
    }

    var description = PRODUCT_DESCRIPTION[item.productKey] || 'High-quality product designed for comfort and style.';
    setText('quickviewTitle', item.title || 'Product');
    setText('quickviewDescription', description);
    setText('quickviewPrice', item.price ? Number(item.price) + ' BDT' : 'Price unavailable');
    setImage(item.imagePath || 'assets/logo.png', item.title || 'Product image');

    var addBtn = document.getElementById('quickviewAddBtn');
    var sizeSelect = document.getElementById('quickviewSize');
    var qtyInput = document.getElementById('quickviewQty');

    if (addBtn) {
      addBtn.setAttribute('data-product-key', item.productKey);
      addBtn.setAttribute('data-title', item.title || 'Product');
      addBtn.setAttribute('data-price', item.price || '0');
      addBtn.setAttribute('data-image', item.imagePath || 'assets/logo.png');
      addBtn.setAttribute('data-quantity', qtyInput ? qtyInput.value : '1');
      addBtn.setAttribute('data-size', sizeSelect ? sizeSelect.value : 'M');
    }
  }

  function bindQuantityInput() {
    var qty = document.getElementById('quickviewQty');
    var addBtn = document.getElementById('quickviewAddBtn');
    if (!qty || !addBtn) return;
    qty.addEventListener('input', function () {
      var value = Math.max(1, Math.min(99, parseInt(qty.value, 10) || 1));
      qty.value = String(value);
      addBtn.setAttribute('data-quantity', String(value));
    });
  }

  function bindSizeSelect() {
    var sizeSelect = document.getElementById('quickviewSize');
    var addBtn = document.getElementById('quickviewAddBtn');
    if (!sizeSelect || !addBtn) return;
    sizeSelect.addEventListener('change', function () {
      addBtn.setAttribute('data-size', sizeSelect.value);
    });
  }

  function init() {
    var item = getQuickViewItem();
    renderQuickView(item);
    bindQuantityInput();
    bindSizeSelect();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

