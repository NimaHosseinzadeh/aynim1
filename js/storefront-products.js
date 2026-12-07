(function () {
  "use strict";

  var format = new Intl.NumberFormat("fa-IR");
  var KEYS = [
    "aynim-product-discounts-v1",
    "aynim-admin-products-v1",
    "aynim-product-overrides-v1",
    "aynim-deleted-product-ids-v1",
  ];

  function imageSource(product) {
    if (product.imageData) return product.imageData;
    return (
      "assets/images/" +
      encodeURIComponent(product.image || "aynim-high-resolution-logo.png")
    );
  }

  function makeCard(product) {
    var card = document.createElement("a");
    card.className = "card";
    card.href = "pages/product/index.html?id=" + encodeURIComponent(product.id);
    card.dataset.adminProductCard = "true";

    var badge = document.createElement("span");
    badge.className = "card__badge";
    badge.textContent =
      Number(product.discountPercent) > 0
        ? format.format(Number(product.discountPercent)) + "٪ تخفیف"
        : "جدید";

    var image = document.createElement("img");
    image.className = "card__img";
    image.src = imageSource(product);
    image.alt = product.title || "محصول آینیم";
    image.loading = "lazy";

    var title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = product.title || "";

    card.append(badge, image, title);
    if (Number(product.oldPrice) > Number(product.price)) {
      var old = document.createElement("del");
      old.className = "card__old";
      old.textContent = format.format(Number(product.oldPrice));
      card.appendChild(old);
    }
    var price = document.createElement("p");
    price.className = "card__price";
    price.textContent = format.format(Number(product.price) || 0) + " تومان";
    card.appendChild(price);

    var colors = Array.isArray(product.colors) ? product.colors : [];
    if (colors.length) {
      var swatches = document.createElement("div");
      swatches.className = "colors";
      colors.slice(0, 5).forEach(function (color) {
        var swatch = document.createElement("i");
        swatch.style.backgroundColor =
          typeof color === "string" ? color : color.hex || "#ddd";
        swatch.title = typeof color === "string" ? color : color.name || "";
        swatches.appendChild(swatch);
      });
      card.appendChild(swatches);
    }
    return card;
  }

  function render() {
    if (!window.AynimProductStore) return;
    var newest = document.querySelector("[data-storefront-newest]");
    var discounts = document.querySelector("[data-storefront-discounts]");
    if (!newest && !discounts) return;

    var products = window.AynimProductStore.getProducts().filter(
      function (product) {
        return (
          product &&
          product.adminManaged &&
          product.status === "فعال" &&
          Number(product.stock) > 0
        );
      },
    );
    products.sort(function (a, b) {
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });

    [newest, discounts].forEach(function (track) {
      if (!track) return;
      track
        .querySelectorAll("[data-admin-product-card]")
        .forEach(function (card) {
          card.remove();
        });
    });

    if (newest)
      products.forEach(function (product) {
        newest.appendChild(makeCard(product));
      });
    if (discounts)
      products
        .filter(function (product) {
          return (
            Number(product.discountPercent) > 0 &&
            Number(product.oldPrice) > Number(product.price)
          );
        })
        .forEach(function (product) {
          discounts.appendChild(makeCard(product));
        });
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", render);
  else render();
  window.addEventListener("storage", function (event) {
    if (KEYS.includes(event.key)) render();
  });
  window.addEventListener("aynim:discounts-updated", render);
  window.addEventListener("aynim:products-updated", render);
})();
