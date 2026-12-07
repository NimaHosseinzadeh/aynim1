(function () {
  "use strict";

  var STORAGE_KEY = "aynim-cart-v1";
  var numberFormat = new Intl.NumberFormat("fa-IR");

  function toNumber(value, fallback) {
    var number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function productFor(id) {
    if (window.AynimProductStore)
      return window.AynimProductStore.getProduct(String(id));
    return (window.AYNIM_PRODUCTS || {})[String(id)] || null;
  }

  function readItems() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(function (item) {
          var quantity = Math.floor(Number(item && item.quantity));
          return (
            item &&
            typeof item.id === "string" &&
            typeof item.color === "string" &&
            typeof item.size === "string" &&
            Number.isSafeInteger(quantity) &&
            quantity > 0
          );
        })
        .map(function (item) {
          return {
            id: item.id,
            color: item.color,
            size: item.size,
            quantity: Math.floor(Number(item.quantity)),
          };
        });
    } catch (error) {
      return [];
    }
  }

  function getCount(items) {
    return items.reduce(function (total, item) {
      return total + item.quantity;
    }, 0);
  }

  function updateBadges(items) {
    var count = getCount(items);
    document
      .querySelectorAll(".cart__count, .user-topbar__count")
      .forEach(function (badge) {
        badge.textContent = numberFormat.format(count);
        badge.setAttribute(
          "aria-label",
          numberFormat.format(count) + " کالا در سبد خرید",
        );
        badge.hidden = count === 0;
      });
  }

  function saveItems(items) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      updateBadges(items);
      window.dispatchEvent(
        new CustomEvent("aynim:cart-updated", { detail: { items: items } }),
      );
      return true;
    } catch (error) {
      if (window.AynimUI)
        window.AynimUI.toast(
          "ذخیره سبد خرید انجام نشد. فضای ذخیره‌سازی را بررسی کنید.",
          "error",
        );
      return false;
    }
  }

  function getItems() {
    return readItems();
  }

  function totalQuantity(items, productId, except) {
    return items.reduce(function (total, item) {
      if (item.id !== String(productId) || item === except) return total;
      return total + item.quantity;
    }, 0);
  }

  function addItem(selection) {
    if (!selection || !selection.id || !selection.color || !selection.size) {
      if (window.AynimUI)
        window.AynimUI.toast("لطفاً رنگ و سایز محصول را انتخاب کنید.", "error");
      return false;
    }

    var product = productFor(selection.id);
    if (
      !product ||
      product.status === "غیرفعال" ||
      Number(product.stock) <= 0
    ) {
      if (window.AynimUI)
        window.AynimUI.toast("این محصول در حال حاضر موجود نیست.", "error");
      return false;
    }

    var items = readItems();
    var quantity = Math.max(1, Math.floor(toNumber(selection.quantity, 1)));
    if (!Number.isSafeInteger(quantity)) {
      if (window.AynimUI)
        window.AynimUI.toast("تعداد واردشده معتبر نیست.", "error");
      return false;
    }
    var existing = items.find(function (item) {
      return (
        item.id === String(selection.id) &&
        item.color === String(selection.color) &&
        item.size === String(selection.size)
      );
    });
    var inCart = totalQuantity(items, selection.id);
    var stock = Math.max(0, Math.floor(Number(product.stock) || 0));
    if (inCart + quantity > stock) {
      var remaining = Math.max(0, stock - inCart);
      if (window.AynimUI)
        window.AynimUI.toast(
          remaining
            ? "تنها " +
                numberFormat.format(remaining) +
                " عدد دیگر از این محصول موجود است."
            : "موجودی این محصول در سبد خرید شما تکمیل شده است.",
          "error",
        );
      return false;
    }

    if (existing) existing.quantity += quantity;
    else
      items.push({
        id: String(selection.id),
        color: String(selection.color),
        size: String(selection.size),
        quantity: quantity,
      });
    return saveItems(items);
  }

  function updateItem(selection, quantity) {
    var items = readItems();
    var item = items.find(function (entry) {
      return (
        entry.id === String(selection.id) &&
        entry.color === String(selection.color) &&
        entry.size === String(selection.size)
      );
    });
    if (!item) return false;

    var product = productFor(item.id);
    if (
      !product ||
      product.status === "غیرفعال" ||
      Number(product.stock) <= 0
    ) {
      if (window.AynimUI)
        window.AynimUI.toast("این محصول در حال حاضر قابل سفارش نیست.", "error");
      return false;
    }

    var nextQuantity = Math.max(1, Math.floor(toNumber(quantity, 1)));
    if (!Number.isSafeInteger(nextQuantity)) {
      if (window.AynimUI)
        window.AynimUI.toast("تعداد واردشده معتبر نیست.", "error");
      return false;
    }
    var stock = Math.max(0, Math.floor(Number(product.stock) || 0));
    var otherQuantity = totalQuantity(items, item.id, item);
    var maximum = Math.max(0, stock - otherQuantity);
    if (nextQuantity > maximum) {
      if (window.AynimUI)
        window.AynimUI.toast(
          "حداکثر تعداد قابل سفارش برای این محصول " +
            numberFormat.format(Math.max(0, maximum)) +
            " عدد است.",
          "error",
        );
      return false;
    }

    item.quantity = nextQuantity;
    return saveItems(items);
  }

  function removeItem(selection) {
    return saveItems(
      readItems().filter(function (item) {
        return !(
          item.id === String(selection.id) &&
          item.color === String(selection.color) &&
          item.size === String(selection.size)
        );
      }),
    );
  }

  function clear() {
    return saveItems([]);
  }

  updateBadges(readItems());
  window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) updateBadges(readItems());
  });

  window.AynimCart = Object.freeze({
    getItems: getItems,
    getAvailableQuantity: function (productId) {
      var product = productFor(productId);
      if (!product || product.status === "غیرفعال") return 0;
      return Math.max(
        0,
        Math.floor(Number(product.stock) || 0) -
          totalQuantity(readItems(), productId),
      );
    },
    getCount: function () {
      return getCount(readItems());
    },
    addItem: addItem,
    updateItem: updateItem,
    removeItem: removeItem,
    clear: clear,
    formatNumber: function (value) {
      return numberFormat.format(value);
    },
    formatMoney: function (value) {
      return numberFormat.format(value) + " تومان";
    },
  });
})();
