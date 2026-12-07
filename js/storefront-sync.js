(function () {
  "use strict";

  function assetUrl(product) {
    if (product.imageData) return product.imageData;
    var path =
      location.pathname.indexOf("/pages/") !== -1
        ? "../assets/images/"
        : "assets/images/";
    if (location.pathname.indexOf("/pages/product/") !== -1)
      path = "../../assets/images/";
    return new URL(
      path +
        encodeURIComponent(product.image || "aynim-high-resolution-logo.png"),
      location.href,
    ).href;
  }

  function render() {
    if (window.AynimProductStore) window.AynimProductStore.sync();
    var catalog = window.AYNIM_PRODUCTS || {};
    document
      .querySelectorAll('a.card[href*="product/index.html?id="]')
      .forEach(function (card) {
        var url;
        try {
          url = new URL(card.getAttribute("href"), location.href);
        } catch (error) {
          return;
        }
        var id = url.searchParams.get("id");
        var product = id && catalog[id];
        if (
          !product ||
          product.status === "غیرفعال" ||
          Number(product.stock) <= 0
        ) {
          card.hidden = true;
          return;
        }
        card.hidden = false;

        var badge = card.querySelector(".card__badge");
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "card__badge";
          card.prepend(badge);
        }
        badge.textContent =
          product.discountPercent > 0
            ? product.discountPercent + "٪ تخفیف"
            : product.badge || "جدید";
        badge.hidden = false;

        var image = card.querySelector(".card__img");
        if (image) {
          image.src = assetUrl(product);
          image.alt = product.title || "";
        }
        var title = card.querySelector(".card__title");
        if (title) title.textContent = product.title || "";

        var old = card.querySelector(".card__old");
        if (Number(product.oldPrice) > Number(product.price)) {
          if (!old) {
            old = document.createElement("del");
            old.className = "card__old";
            var priceNode = card.querySelector(".card__price");
            if (priceNode) card.insertBefore(old, priceNode);
            else card.appendChild(old);
          }
          old.textContent = new Intl.NumberFormat("fa-IR").format(
            Number(product.oldPrice),
          );
        } else if (old) old.remove();

        var price = card.querySelector(".card__price");
        if (price)
          price.textContent =
            new Intl.NumberFormat("fa-IR").format(Number(product.price) || 0) +
            " تومان";
      });
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", render);
  else render();
  window.addEventListener("storage", function (event) {
    if (
      [
        "aynim-product-discounts-v1",
        "aynim-admin-products-v1",
        "aynim-product-overrides-v1",
        "aynim-deleted-product-ids-v1",
      ].includes(event.key)
    )
      render();
  });
  window.addEventListener("aynim:discounts-updated", render);
  window.addEventListener("aynim:products-updated", render);
})();
