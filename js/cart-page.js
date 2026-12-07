(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var cartPage = document.querySelector("[data-cart-page]");
    var list = document.querySelector("[data-cart-items]");
    var emptyState = document.querySelector("[data-cart-empty]");
    if (!cartPage || !list || !window.AynimCart) return;

    var countLabel = document.querySelector("[data-cart-count]");
    var subtotalLabel = document.querySelector("[data-cart-subtotal]");
    var discountLabel = document.querySelector("[data-cart-discount]");
    var discountRow = document.querySelector("[data-cart-discount-row]");
    var shippingLabel = document.querySelector("[data-cart-shipping]");
    var totalLabel = document.querySelector("[data-cart-total]");
    var checkout = document.querySelector("[data-cart-checkout]");
    var warning = document.querySelector("[data-cart-warning]");

    function settings() {
      try {
        return (
          JSON.parse(localStorage.getItem("aynim-store-settings-v1") || "{}") ||
          {}
        );
      } catch (error) {
        return {};
      }
    }

    function render() {
      if (window.AynimProductStore) window.AynimProductStore.sync();
      var products = window.AYNIM_PRODUCTS || {};
      var items = window.AynimCart.getItems();
      var totalById = {};
      items.forEach(function (item) {
        totalById[item.id] = (totalById[item.id] || 0) + item.quantity;
      });

      var itemCount = items.reduce(function (sum, item) {
        return sum + item.quantity;
      }, 0);
      var subtotal = 0;
      var discount = 0;
      var hasUnavailable = false;
      list.replaceChildren();

      items.forEach(function (item) {
        var product = products[item.id];
        var stock = product ? Math.max(0, Number(product.stock) || 0) : 0;
        var unavailable =
          !product ||
          product.status === "غیرفعال" ||
          stock <= 0 ||
          totalById[item.id] > stock;
        if (unavailable) hasUnavailable = true;

        var lineTotal = product ? Number(product.price) * item.quantity : 0;
        if (product) {
          subtotal += lineTotal;
          if (Number(product.oldPrice) > Number(product.price))
            discount +=
              (Number(product.oldPrice) - Number(product.price)) *
              item.quantity;
        }

        var row = document.createElement("li");
        row.className = "item";
        row.dataset.id = item.id;
        row.dataset.color = item.color;
        row.dataset.size = item.size;
        if (unavailable) row.classList.add("item--unavailable");

        var imageLink = document.createElement("a");
        imageLink.className = "item__img";
        imageLink.href = product
          ? "product/index.html?id=" + encodeURIComponent(item.id)
          : "shop.html";
        var image = document.createElement("img");
        image.src = product
          ? product.imageData ||
            "../assets/images/" +
              encodeURIComponent(
                product.image || "aynim-high-resolution-logo.png",
              )
          : "../assets/images/aynim-high-resolution-logo.png";
        image.alt = product ? product.title : "محصول در دسترس نیست";
        image.loading = "lazy";
        imageLink.appendChild(image);

        var info = document.createElement("div");
        info.className = "item__info";
        var title = document.createElement("h3");
        title.className = "item__title";
        var titleLink = document.createElement("a");
        titleLink.href = imageLink.href;
        titleLink.textContent = product
          ? product.title
          : "این محصول دیگر در فروشگاه موجود نیست";
        title.appendChild(titleLink);
        var options = document.createElement("p");
        options.className = "item__opts";
        options.textContent = "رنگ: " + item.color + " | سایز: " + item.size;
        var price = document.createElement("p");
        price.className = "item__price";
        if (product && Number(product.oldPrice) > Number(product.price)) {
          var old = document.createElement("del");
          old.textContent = window.AynimCart.formatNumber(product.oldPrice);
          price.appendChild(old);
        }
        var current = document.createElement("span");
        current.textContent = product
          ? window.AynimCart.formatMoney(product.price)
          : "—";
        price.appendChild(current);
        info.append(title, options, price);

        if (unavailable) {
          var status = document.createElement("p");
          status.className = "item__status";
          if (!product) status.textContent = "محصول حذف شده است.";
          else if (product.status === "غیرفعال" || stock <= 0)
            status.textContent = "این محصول ناموجود است.";
          else
            status.textContent =
              "موجودی این محصول " +
              window.AynimCart.formatNumber(stock) +
              " عدد است.";
          info.appendChild(status);
        }

        var quantity = document.createElement("input");
        quantity.className = "item__qty";
        quantity.type = "number";
        quantity.min = "1";
        quantity.max = String(
          product
            ? Math.max(1, stock - (totalById[item.id] - item.quantity))
            : 1,
        );
        quantity.step = "1";
        quantity.value = String(item.quantity);
        quantity.inputMode = "numeric";
        quantity.setAttribute(
          "aria-label",
          "تعداد " + (product ? product.title : "محصول"),
        );
        quantity.disabled =
          !product || product.status === "غیرفعال" || stock <= 0;

        var total = document.createElement("p");
        total.className = "item__total";
        total.textContent = product
          ? window.AynimCart.formatMoney(lineTotal)
          : "—";

        var remove = document.createElement("button");
        remove.className = "item__remove";
        remove.type = "button";
        remove.setAttribute("aria-label", "حذف محصول از سبد");
        remove.innerHTML =
          '<i class="ri-delete-bin-line" aria-hidden="true"></i>';

        row.append(imageLink, info, quantity, total, remove);
        list.appendChild(row);
      });

      var storeSettings = settings();
      var shippingBase = Math.max(
        0,
        Number(storeSettings.shippingBase ?? 50000) || 0,
      );
      var freeOver = Math.max(
        0,
        Number(storeSettings.freeOver ?? 1000000) || 0,
      );
      var shipping =
        items.length && !(freeOver > 0 && subtotal >= freeOver)
          ? shippingBase
          : 0;
      var isEmpty = items.length === 0;
      var canCheckout = !isEmpty && !hasUnavailable;

      cartPage.classList.toggle("is-empty", isEmpty);
      if (emptyState) emptyState.hidden = !isEmpty;
      if (countLabel)
        countLabel.textContent =
          window.AynimCart.formatNumber(itemCount) + " کالا در سبد شما";
      if (subtotalLabel)
        subtotalLabel.textContent = window.AynimCart.formatMoney(subtotal);
      if (discountLabel)
        discountLabel.textContent = window.AynimCart.formatMoney(discount);
      if (discountRow) discountRow.hidden = discount === 0;
      if (shippingLabel)
        shippingLabel.textContent = shipping
          ? window.AynimCart.formatMoney(shipping)
          : "رایگان";
      if (totalLabel)
        totalLabel.textContent = window.AynimCart.formatMoney(
          subtotal + shipping,
        );
      if (warning) {
        warning.hidden = !hasUnavailable;
        warning.textContent =
          "موجودی یا وضعیت یکی از محصولات تغییر کرده است. پیش از ادامه خرید، سبد خود را اصلاح کنید.";
      }
      if (checkout) {
        checkout.setAttribute("aria-disabled", canCheckout ? "false" : "true");
        checkout.classList.toggle("is-disabled", !canCheckout);
      }
    }

    list.addEventListener("change", function (event) {
      var input = event.target.closest(".item__qty");
      var row = input && input.closest(".item");
      if (!row) return;
      var quantity = Math.floor(Number(input.value) || 1);
      quantity = Math.max(1, quantity);
      window.AynimCart.updateItem(
        {
          id: row.dataset.id,
          color: row.dataset.color,
          size: row.dataset.size,
        },
        quantity,
      );
      render();
    });

    list.addEventListener("click", function (event) {
      var button = event.target.closest(".item__remove");
      var row = button && button.closest(".item");
      if (!row) return;
      window.AynimCart.removeItem({
        id: row.dataset.id,
        color: row.dataset.color,
        size: row.dataset.size,
      });
      if (window.AynimUI) window.AynimUI.toast("محصول از سبد خرید حذف شد.");
      render();
    });

    if (checkout) {
      checkout.addEventListener("click", function (event) {
        if (checkout.getAttribute("aria-disabled") === "true") {
          event.preventDefault();
          if (window.AynimUI)
            window.AynimUI.toast(
              "برای ادامه خرید، محصولات ناموجود را از سبد حذف کنید.",
              "error",
            );
          return;
        }
        var user = window.AynimAuth && window.AynimAuth.getCurrentUser();
        if (!user || user.role !== "customer") {
          event.preventDefault();
          window.location.href = "login.html?next=checkout";
        }
      });
    }

    window.addEventListener("aynim:cart-updated", render);
    window.addEventListener("aynim:products-updated", render);
    window.addEventListener("storage", function (event) {
      if (
        [
          "aynim-admin-products-v1",
          "aynim-product-overrides-v1",
          "aynim-deleted-product-ids-v1",
          "aynim-product-discounts-v1",
          "aynim-store-settings-v1",
        ].includes(event.key)
      )
        render();
    });
    render();
  });
})();
