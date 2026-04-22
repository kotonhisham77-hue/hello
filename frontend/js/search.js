(function () {
  'use strict';

  var searchInput = null;
  var searchBtn = null;
  var searchDropdown = null;
  var currentFocus = -1;

  function getProductCards() {
    return Array.from(document.querySelectorAll('.product-card'));
  }

  function getProductData(card) {
    var addBtn = card.querySelector('.add-to-cart-btn');
    if (!addBtn) return null;

    return {
      productKey: addBtn.getAttribute('data-product-key'),
      title: addBtn.getAttribute('data-title'),
      price: addBtn.getAttribute('data-price'),
      imagePath: addBtn.getAttribute('data-image'),
      element: card
    };
  }

  function getProductTitle(card) {
    var titleElement = card.querySelector('.product-title');
    if (!titleElement) return '';
    return titleElement.textContent.trim().toLowerCase();
  }

  function createSearchDropdown() {
    var dropdown = document.createElement('div');
    dropdown.className = 'search-dropdown';
    dropdown.id = 'searchDropdown';
    dropdown.style.display = 'none';

    // Append to search box instead of body for proper positioning
    var searchBox = document.querySelector('.search-box');
    if (searchBox) {
      searchBox.appendChild(dropdown);
    } else {
      document.body.appendChild(dropdown);
    }

    return dropdown;
  }

  function showSuggestions(suggestions) {
    if (!searchDropdown) searchDropdown = createSearchDropdown();

    if (suggestions.length === 0) {
      searchDropdown.style.display = 'none';
      return;
    }

    var html = '<div class="search-suggestions">';
    suggestions.forEach(function (item, index) {
      // Ensure we have valid data
      var title = item.title || 'Unknown Product';
      var price = item.price || '0';
      var imgSrc = item.imagePath || 'assets/logo.png';

      html += '<div class="search-suggestion-item" data-product-key="' + (item.productKey || '') + '">' +
              '<img src="' + imgSrc + '" alt="' + title + '" class="search-suggestion-img">' +
              '<div class="search-suggestion-info">' +
              '<div class="search-suggestion-title">' + title + '</div>' +
              '<div class="search-suggestion-price">' + price + ' BDT</div>' +
              '</div></div>';
    });
    html += '</div>';

    searchDropdown.innerHTML = html;
    searchDropdown.style.display = 'block';
    currentFocus = -1;
  }

  function hideSuggestions() {
    if (searchDropdown) {
      searchDropdown.style.display = 'none';
    }
    currentFocus = -1;
  }

  function searchProducts(query) {
    var searchTerm = query.trim().toLowerCase();
    var cards = getProductCards();
    var suggestions = [];

    if (searchTerm === '') {
      hideSuggestions();
      // Show all products when search is empty
      cards.forEach(function (card) {
        card.style.display = 'block';
      });
      return;
    }

    cards.forEach(function (card) {
      var productTitle = getProductTitle(card);
      var productData = getProductData(card);

      if (productData && productTitle && productTitle.includes(searchTerm)) {
        // Ensure we have valid data
        if (productData.title && productData.price && productData.imagePath) {
          suggestions.push(productData);
        }
        card.style.display = 'block';
      } else {
        card.style.display = 'none';
      }
    });
    showSuggestions(suggestions);
  }

  function handleSuggestionClick(e) {
    var suggestionItem = e.target.closest('.search-suggestion-item');
    if (!suggestionItem) return;

    var productKey = suggestionItem.getAttribute('data-product-key');
    var cards = getProductCards();

    for (var i = 0; i < cards.length; i++) {
      var productData = getProductData(cards[i]);
      if (productData && productData.productKey === productKey) {
        // Scroll to the product
        scrollToProduct(cards[i]);
        break;
      }
    }
  }

  function scrollToProduct(productCard) {
    // Hide suggestions
    hideSuggestions();

    // Clear search input
    if (searchInput) {
      searchInput.value = '';
      searchProducts(''); // Show all products
    }

    // Scroll to the product
    productCard.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });

    // Highlight the product temporarily
    productCard.style.boxShadow = '0 0 20px rgba(196, 30, 58, 0.6)';
    productCard.style.transform = 'scale(1.02)';

    setTimeout(function() {
      productCard.style.boxShadow = '';
      productCard.style.transform = '';
    }, 2000);
  }

  function handleKeyNavigation(e) {
    if (!searchDropdown || searchDropdown.style.display === 'none') return;

    var suggestions = searchDropdown.querySelectorAll('.search-suggestion-item');

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      currentFocus = currentFocus < suggestions.length - 1 ? currentFocus + 1 : 0;
      updateFocus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      currentFocus = currentFocus > 0 ? currentFocus - 1 : suggestions.length - 1;
      updateFocus();
    } else if (e.key === 'Enter' && currentFocus >= 0) {
      e.preventDefault();
      var focusedItem = suggestions[currentFocus];
      if (focusedItem) {
        var productKey = focusedItem.getAttribute('data-product-key');
        var cards = getProductCards();

        for (var i = 0; i < cards.length; i++) {
          var productData = getProductData(cards[i]);
          if (productData && productData.productKey === productKey) {
            scrollToProduct(cards[i]);
            break;
          }
        }
      }
    }
  }

  function updateFocus() {
    if (!searchDropdown) return;

    var suggestions = searchDropdown.querySelectorAll('.search-suggestion-item');
    suggestions.forEach(function (item, index) {
      if (index === currentFocus) {
        item.classList.add('focused');
      } else {
        item.classList.remove('focused');
      }
    });
  }

  function init() {
    searchInput = document.querySelector('.search-box input');
    searchBtn = document.querySelector('.search-btn');

    // Only initialize search on pages that have product cards
    var hasProducts = document.querySelectorAll('.product-card').length > 0;

    if (!searchInput || !searchBtn || !hasProducts) return;

    // Search on input change
    searchInput.addEventListener('input', function () {
      searchProducts(searchInput.value);
    });

    // Search on button click
    searchBtn.addEventListener('click', function (e) {
      e.preventDefault();
      searchProducts(searchInput.value);
    });

    // Search on Enter key
    searchInput.addEventListener('keypress', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        searchProducts(searchInput.value);
      }
    });

    // Handle suggestion clicks
    document.addEventListener('click', function (e) {
      if (e.target.closest('.search-suggestion-item')) {
        handleSuggestionClick(e);
      } else if (!e.target.closest('.search-box')) {
        hideSuggestions();
      }
    });

    // Handle keyboard navigation
    searchInput.addEventListener('keydown', handleKeyNavigation);

    // Hide suggestions when clicking outside
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.search-box') && !e.target.closest('.search-dropdown')) {
        hideSuggestions();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
