(function () {
  'use strict';

  var filterPanel = null;
  var backdrop = null;
  var filterBtn = null;

  function getProductCards() {
    return Array.from(document.querySelectorAll('.product-card'));
  }

  function getProductPrice(card) {
    var priceElement = card.querySelector('.product-price span, .original-price');
    if (!priceElement) return 0;
    var priceText = priceElement.textContent.trim();
    var match = priceText.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  function sortProducts(order) {
    var grid = document.querySelector('.products-grid');
    if (!grid) return;

    var cards = getProductCards();
    cards.sort(function (a, b) {
      var priceA = getProductPrice(a);
      var priceB = getProductPrice(b);
      return order === 'low-to-high' ? priceA - priceB : priceB - priceA;
    });

    cards.forEach(function (card) {
      grid.appendChild(card);
    });

    closeFilterPanel();
  }

  function createFilterPanel() {
    var panel = document.createElement('div');
    panel.className = 'filter-panel';
    panel.id = 'filterPanel';
    panel.innerHTML = '<div class="filter-panel-content"><h3>Sort by Price</h3><button class="filter-btn-option" data-sort="low-to-high"><i class="fas fa-arrow-up"></i> Low to High</button><button class="filter-btn-option" data-sort="high-to-low"><i class="fas fa-arrow-down"></i> High to Low</button></div>';
    document.body.appendChild(panel);
    return panel;
  }

  function createBackdrop() {
    var bd = document.createElement('div');
    bd.className = 'filter-backdrop';
    bd.id = 'filterBackdrop';
    document.body.appendChild(bd);
    return bd;
  }

  function openFilterPanel() {
    if (!filterPanel) filterPanel = createFilterPanel();
    if (!backdrop) backdrop = createBackdrop();
    filterPanel.classList.add('is-open');
    backdrop.classList.add('is-open');
    document.body.classList.add('filter-lock');
  }

  function closeFilterPanel() {
    if (filterPanel) filterPanel.classList.remove('is-open');
    if (backdrop) backdrop.classList.remove('is-open');
    document.body.classList.remove('filter-lock');
  }

  function toggleFilterPanel() {
    if (filterPanel && filterPanel.classList.contains('is-open')) {
      closeFilterPanel();
    } else {
      openFilterPanel();
    }
  }

  function init() {
    filterBtn = document.getElementById('js-filter-btn');
    if (!filterBtn) return;

    filterBtn.addEventListener('click', function () {
      toggleFilterPanel();
    });

    document.addEventListener('click', function (e) {
      if (filterPanel && filterPanel.classList.contains('is-open')) {
        if (backdrop && e.target === backdrop) {
          closeFilterPanel();
        }
      }
    });

    document.addEventListener('click', function (e) {
      if (e.target.closest('.filter-btn-option')) {
        var order = e.target.closest('.filter-btn-option').getAttribute('data-sort');
        sortProducts(order);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
