/* نمایش محصولات فعال ثبت‌شده در پنل مدیریت در فهرست فروشگاه */
(function () {
  'use strict';

  var STORAGE_KEY = 'aynim-admin-products-v1';
  var numberFormat = new Intl.NumberFormat('fa-IR');

  function readProducts() {
    try {
      var items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(items) ? items : [];
    } catch (error) {
      return [];
    }
  }

  function render() {
    var grid = document.querySelector('[data-storefront-products]');
    if (!grid) return;

    grid.querySelectorAll('[data-admin-product-card]').forEach(function (card) {
      card.remove();
    });

    readProducts().filter(function (product) {
      return product && product.id && product.status === 'فعال';
    }).forEach(function (product) {
      var card = document.createElement('a');
      card.className = 'card';
      card.href = 'product/index.html?id=' + encodeURIComponent(product.id);
      card.dataset.adminProductCard = 'true';

      var badge = document.createElement('span');
      badge.className = 'card__badge';
      badge.textContent = 'جدید';

      var image = document.createElement('img');
      image.className = 'card__img';
      image.src = product.imageData || ('../assets/images/' + encodeURIComponent(product.image || 'aynim-high-resolution-logo.png'));
      image.alt = product.title || 'محصول آینیم';
      image.loading = 'lazy';

      var title = document.createElement('h3');
      title.className = 'card__title';
      title.textContent = product.title || 'محصول جدید';

      var price = document.createElement('p');
      price.className = 'card__price';
      price.textContent = numberFormat.format(Number(product.price) || 0) + ' تومان';

      card.append(badge, image, title);
      if (Number(product.oldPrice) > Number(product.price)) {
        var oldPrice = document.createElement('del');
        oldPrice.className = 'card__old';
        oldPrice.textContent = numberFormat.format(Number(product.oldPrice));
        card.appendChild(oldPrice);
      }
      card.appendChild(price);
      grid.appendChild(card);
    });
  }

  function refresh() {
    if (window.AynimProductStore) window.AynimProductStore.sync();
    render();
    window.dispatchEvent(new CustomEvent('aynim:products-updated'));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', refresh);
  } else {
    refresh();
  }

  window.addEventListener('storage', function (event) {
    if (event.key === STORAGE_KEY) refresh();
  });
})();
