(function () {
  'use strict';

  function escapeHtml(s) {
    var d = document.createElement('div');
    d.textContent = s;
    return d.innerHTML;
  }

  function formatPrice(value) {
    return String(Math.round(value * 100) / 100) + ' BDT';
  }

  function createLine(item) {
    var sizeHtml = '';
    if (item.size) {
      sizeHtml = '<div class="checkout-item-size">Size: ' + escapeHtml(item.size) + '</div>';
    } else {
      var match = item.title && item.title.match(/\((XS|S|M|L|XL|XXL|XXXL)\)$/);
      if (match) {
        sizeHtml = '<div class="checkout-item-size">Size: ' + escapeHtml(match[1]) + '</div>';
      }
    }
    return (
      '<div class="checkout-item">' +
      '<img src="' + (item.imagePath || 'assets/logo.png') + '" alt="' + escapeHtml(item.title || 'Product') + '" loading="lazy">' +
      '<div class="checkout-item-info">' +
      '<div class="checkout-item-title">' + escapeHtml(item.title) + '</div>' +
      sizeHtml +
      '<div class="checkout-item-meta">' +
      item.quantity + ' × ' + formatPrice(item.price) +
      '</div>' +
      '</div></div>'
    );
  }

  function renderSummary(summary) {
    var list = document.getElementById('checkoutItems');
    var qty = document.getElementById('checkoutQty');
    var total = document.getElementById('checkoutTotal');
    var empty = document.getElementById('checkoutEmpty');
    var summaryCard = document.querySelector('.checkout-summary-card');
    if (!list || !qty || !total || !empty || !summaryCard) return;

    if (!summary.items || !summary.items.length) {
      list.innerHTML = '';
      empty.hidden = false;
      summaryCard.hidden = true;
      return;
    }

    empty.hidden = true;
    summaryCard.hidden = false;
    list.innerHTML = summary.items.map(createLine).join('');
    qty.textContent = String(summary.totalQty || 0);
    total.textContent = formatPrice(summary.subtotal || 0);
  }

  function init() {
    var placeOrder = document.getElementById('checkoutPlaceOrder');
    if (!window.FallacyCart || !placeOrder) return;

    window.FallacyCart.fetchCart()
      .then(renderSummary)
      .catch(function () {
        renderSummary({ items: [], subtotal: 0, totalQty: 0 });
      });

    placeOrder.addEventListener('click', function () {
      window.FallacyCart.clearCart()
        .then(function () {
          alert('Order placed! Your cart has been cleared. Thank you for shopping.');
          window.FallacyCart.refreshBadges();
          renderSummary({ items: [], subtotal: 0, totalQty: 0 });
        })
        .catch(function () {
          alert('Could not complete checkout. Please try again.');
        });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
