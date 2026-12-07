(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    var form = document.querySelector("[data-checkout-form]");
    if (!form) return;

    var user = window.AynimAuth && window.AynimAuth.getCurrentUser();
    if (!user || user.role !== "customer") {
      window.location.replace("login.html?next=checkout");
      return;
    }

    var format = new Intl.NumberFormat("fa-IR");
    var summary = document.querySelector("[data-checkout-items]");
    var totalNode = document.querySelector("[data-checkout-total]");
    var shippingNode = document.querySelector("[data-checkout-shipping]");
    var warning = document.querySelector("[data-checkout-warning]");
    var submitButton = form.querySelector('button[type="submit"]');
    var couponInput = document.querySelector(
      "[data-checkout-coupon-box] input",
    );
    var couponApplyButton = document.querySelector(
      "[data-checkout-coupon-apply]",
    );
    var couponMessage = document.querySelector(
      "[data-checkout-coupon-message]",
    );
    var couponRow = document.querySelector("[data-checkout-coupon-row]");
    var couponDiscountNode = document.querySelector(
      "[data-checkout-coupon-discount]",
    );
    var addressesKey = "aynim-addresses-v1";
    var state = {
      items: [],
      subtotal: 0,
      shipping: 0,
      couponDiscount: 0,
      total: 0,
      available: false,
      coupon: null,
    };

    function readSettings() {
      try {
        return (
          JSON.parse(localStorage.getItem("aynim-store-settings-v1") || "{}") ||
          {}
        );
      } catch (error) {
        return {};
      }
    }

    function getCatalog() {
      if (window.AynimProductStore) {
        window.AYNIM_PRODUCTS = window.AynimProductStore.sync();
      }
      return window.AYNIM_PRODUCTS || {};
    }

    function normalizeDigits(value) {
      return String(value || "")
        .replace(/[۰-۹]/g, function (d) {
          return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));
        })
        .replace(/[٠-٩]/g, function (d) {
          return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));
        });
    }

    function readCoupons() {
      try {
        var coupons = JSON.parse(
          localStorage.getItem("aynim-coupons-v1") || "[]",
        );
        return Array.isArray(coupons) ? coupons : [];
      } catch (error) {
        return [];
      }
    }

    function writeCoupons(coupons) {
      localStorage.setItem("aynim-coupons-v1", JSON.stringify(coupons));
      window.dispatchEvent(new CustomEvent("aynim:coupons-updated"));
    }

    function couponValue(coupon, subtotal) {
      var amount =
        coupon.type === "fixed"
          ? Number(coupon.value) || 0
          : Math.floor((subtotal * (Number(coupon.value) || 0)) / 100);
      return Math.max(0, Math.min(subtotal, amount));
    }

    function setCouponMessage(message, success) {
      if (!couponMessage) return;
      couponMessage.textContent = message || "";
      couponMessage.classList.toggle("is-success", Boolean(success && message));
      couponMessage.classList.toggle("is-error", Boolean(!success && message));
    }

    function applyCoupon() {
      if (!couponInput) return;
      var code = normalizeDigits(couponInput.value)
        .trim()
        .toUpperCase()
        .replace(/\s+/g, "");
      if (!code) {
        state.coupon = null;
        state.couponDiscount = 0;
        renderSummary();
        setCouponMessage("کد تخفیف را وارد کنید.", false);
        return;
      }
      var coupon = readCoupons().find(function (item) {
        return String(item.code || "").toUpperCase() === code;
      });
      if (!coupon || coupon.status !== "active") {
        state.coupon = null;
        state.couponDiscount = 0;
        renderSummary();
        setCouponMessage("کد تخفیف معتبر یا فعال نیست.", false);
        return;
      }
      var used = Number(coupon.usedCount) || 0;
      var limit = Number(coupon.limit) || 0;
      if (limit > 0 && used >= limit) {
        state.coupon = null;
        state.couponDiscount = 0;
        renderSummary();
        setCouponMessage("ظرفیت استفاده از این کد تخفیف تکمیل شده است.", false);
        return;
      }
      if (state.subtotal < (Number(coupon.minimum) || 0)) {
        state.coupon = null;
        state.couponDiscount = 0;
        renderSummary();
        setCouponMessage(
          "مبلغ خرید شما به حداقل مبلغ لازم برای این کد نرسیده است.",
          false,
        );
        return;
      }
      state.coupon = coupon;
      state.couponDiscount = couponValue(coupon, state.subtotal);
      renderSummary();
      setCouponMessage("کد تخفیف با موفقیت اعمال شد.", true);
    }

    function showWarning(message) {
      if (warning) {
        warning.hidden = !message;
        warning.textContent = message || "";
      } else if (message && window.AynimUI) {
        window.AynimUI.toast(message, "error");
      }
    }

    function renderSummary() {
      var catalog = getCatalog();
      var cartItems = window.AynimCart ? window.AynimCart.getItems() : [];
      var totalById = {};
      cartItems.forEach(function (item) {
        totalById[item.id] =
          (totalById[item.id] || 0) + (Number(item.quantity) || 0);
      });

      var unavailable = [];
      var validItems = [];
      state.subtotal = 0;
      if (summary) summary.replaceChildren();

      cartItems.forEach(function (item) {
        var product = catalog[item.id];
        var quantity = Math.max(1, Number(item.quantity) || 1);
        var stock = product ? Math.max(0, Number(product.stock) || 0) : 0;
        if (
          !product ||
          product.status !== "فعال" ||
          stock < totalById[item.id]
        ) {
          unavailable.push(product ? product.title : "یک محصول حذف‌شده");
          return;
        }
        validItems.push(item);
        var line = Number(product.price) * quantity;
        state.subtotal += line;
        if (summary) {
          var row = document.createElement("div");
          row.className = "checkout-line";
          var title = document.createElement("span");
          title.textContent = product.title + " × " + format.format(quantity);
          var price = document.createElement("strong");
          price.textContent = format.format(line) + " تومان";
          row.append(title, price);
          summary.appendChild(row);
        }
      });

      var settings = readSettings();
      var shippingBase = Math.max(
        0,
        Number(settings.shippingBase ?? 50000) || 0,
      );
      var freeOver = Math.max(0, Number(settings.freeOver ?? 1000000) || 0);
      state.shipping =
        validItems.length && !(freeOver > 0 && state.subtotal >= freeOver)
          ? shippingBase
          : 0;
      if (state.coupon) {
        var currentCoupon = readCoupons().find(function (item) {
          return item.id === state.coupon.id && item.status === "active";
        });
        var couponLimit = currentCoupon ? Number(currentCoupon.limit) || 0 : 0;
        var couponUsed = currentCoupon
          ? Number(currentCoupon.usedCount) || 0
          : 0;
        if (
          !currentCoupon ||
          (couponLimit > 0 && couponUsed >= couponLimit) ||
          state.subtotal < (Number(currentCoupon.minimum) || 0)
        ) {
          state.coupon = null;
          state.couponDiscount = 0;
          setCouponMessage("کد تخفیف دیگر قابل استفاده نیست.", false);
        } else {
          state.coupon = currentCoupon;
          state.couponDiscount = couponValue(currentCoupon, state.subtotal);
        }
      } else {
        state.couponDiscount = 0;
      }
      state.total =
        Math.max(0, state.subtotal - state.couponDiscount) + state.shipping;
      state.items = validItems;
      state.available =
        validItems.length > 0 &&
        unavailable.length === 0 &&
        validItems.length === cartItems.length;

      if (shippingNode)
        shippingNode.textContent = state.shipping
          ? format.format(state.shipping) + " تومان"
          : "رایگان";
      if (couponRow)
        couponRow.hidden = !(state.coupon && state.couponDiscount > 0);
      if (couponDiscountNode)
        couponDiscountNode.textContent =
          format.format(state.couponDiscount) + " تومان";
      if (totalNode)
        totalNode.textContent = format.format(state.total) + " تومان";
      if (submitButton) submitButton.disabled = !state.available;
      if (!cartItems.length) {
        showWarning("سبد خرید شما خالی است.");
      } else if (unavailable.length) {
        showWarning(
          "موجودی یا وضعیت محصولات تغییر کرده است. لطفاً سبد خرید را اصلاح کنید.",
        );
      } else {
        showWarning("");
      }
      return state.available;
    }

    if (!renderSummary()) {
      if (!window.AynimCart || !window.AynimCart.getItems().length) {
        window.location.replace("cart.html");
      }
    }
    couponApplyButton?.addEventListener("click", applyCoupon);
    couponInput?.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        applyCoupon();
      }
    });

    if (form.elements.fullName) form.elements.fullName.value = user.fullName;
    if (form.elements.phone) form.elements.phone.value = user.phone;

    var addresses = [];
    try {
      var storedAddresses = JSON.parse(
        localStorage.getItem(addressesKey) || "[]",
      );
      addresses = Array.isArray(storedAddresses)
        ? storedAddresses.filter(function (address) {
            return address.userId === user.id;
          })
        : [];
    } catch (error) {}

    var select = form.querySelector("[data-checkout-addresses]");
    if (select && addresses.length) {
      select.hidden = false;
      addresses.forEach(function (address) {
        var option = document.createElement("option");
        option.value = address.id;
        option.textContent =
          address.label + " - " + address.city + "، " + address.address;
        option.selected = Boolean(address.isDefault) && !select.value;
        select.appendChild(option);
      });
      function fillAddress() {
        var address = addresses.find(function (item) {
          return item.id === select.value;
        });
        if (!address) return;
        ["fullName", "phone", "address", "postalCode"].forEach(function (key) {
          var field = form.elements[key];
          if (field) field.value = address[key] || "";
        });
        if (window.AynimIranLocation) {
          window.AynimIranLocation.set(
            form.elements.province,
            form.elements.city,
            address.province,
            address.city,
          );
        } else {
          if (form.elements.province)
            form.elements.province.value = address.province || "";
          if (form.elements.city) form.elements.city.value = address.city || "";
        }
      }
      select.addEventListener("change", fillAddress);
      if (select.value) fillAddress();
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!renderSummary()) {
        if (window.AynimUI)
          window.AynimUI.toast(
            "موجودی یا وضعیت محصولات را بررسی کنید.",
            "error",
          );
        return;
      }
      if (!form.checkValidity()) return;

      var data = new FormData(form);
      var postalCode = normalizeDigits(data.get("postalCode")).trim();
      var address = {
        fullName: String(data.get("fullName") || "").trim(),
        phone: window.AynimAuth.normalizePhone(data.get("phone")),
        province: String(data.get("province") || "").trim(),
        city: String(data.get("city") || "").trim(),
        address: String(data.get("address") || "").trim(),
        postalCode: postalCode,
      };
      if (!/^09\d{9}$/.test(address.phone)) {
        window.AynimUI?.toast("شماره موبایل معتبر وارد کنید.", "error");
        return;
      }
      if (!/^\d{10}$/.test(address.postalCode)) {
        window.AynimUI?.toast("کد پستی باید ۱۰ رقم باشد.", "error");
        return;
      }

      var catalog = getCatalog();
      var orderItems = state.items.map(function (item) {
        var product = catalog[item.id];
        return {
          productId: item.id,
          title: product.title,
          code: product.code,
          image: product.image,
          imageData: product.imageData || "",
          color: item.color,
          size: item.size,
          quantity: Number(item.quantity),
          price: Number(product.price),
        };
      });

      var order;
      try {
        order = window.AynimOrders.create({
          userId: user.id,
          customer: {
            fullName: address.fullName,
            phone: address.phone,
            email: user.email || "",
          },
          address: address,
          items: orderItems,
          subtotal: state.subtotal,
          discountAmount: state.couponDiscount,
          coupon: state.coupon
            ? {
                id: state.coupon.id,
                code: state.coupon.code,
                type: state.coupon.type,
                value: state.coupon.value,
                discountAmount: state.couponDiscount,
              }
            : null,
          shipping: state.shipping,
          total: state.total,
          paymentMethod: data.get("paymentMethod") || "پرداخت در محل",
          paymentStatus: "در انتظار پرداخت",
        });
      } catch (error) {
        window.AynimUI?.toast(error.message || "ثبت سفارش انجام نشد.", "error");
        return;
      }

      if (data.get("saveAddress") === "on") {
        var allAddresses = [];
        try {
          var saved = JSON.parse(localStorage.getItem(addressesKey) || "[]");
          allAddresses = Array.isArray(saved) ? saved : [];
        } catch (error) {}
        allAddresses = allAddresses.filter(function (item) {
          return !(
            item.userId === user.id &&
            item.address === address.address &&
            item.postalCode === address.postalCode
          );
        });
        allAddresses.push(
          Object.assign(
            {
              id: "address-" + Date.now(),
              userId: user.id,
              label: "خانه",
              isDefault: allAddresses.every(function (item) {
                return item.userId !== user.id;
              }),
            },
            address,
          ),
        );
        try {
          localStorage.setItem(addressesKey, JSON.stringify(allAddresses));
        } catch (error) {
          window.AynimUI?.toast(
            "سفارش ثبت شد، اما ذخیره آدرس انجام نشد.",
            "error",
          );
        }
      }

      if (state.coupon) {
        try {
          var coupons = readCoupons();
          var usedCoupon = coupons.find(function (item) {
            return item.id === state.coupon.id;
          });
          if (usedCoupon) {
            usedCoupon.usedCount = (Number(usedCoupon.usedCount) || 0) + 1;
            writeCoupons(coupons);
          }
        } catch (couponError) {}
      }
      window.AynimCart.clear();
      window.location.href =
        "order-success.html?id=" + encodeURIComponent(order.id);
    });

    window.addEventListener("aynim:products-updated", renderSummary);
    window.addEventListener("aynim:coupons-updated", renderSummary);
    window.addEventListener("storage", function (event) {
      if (
        [
          "aynim-admin-products-v1",
          "aynim-product-overrides-v1",
          "aynim-deleted-product-ids-v1",
          "aynim-product-discounts-v1",
        ].includes(event.key)
      )
        renderSummary();
      if (event.key === "aynim-store-settings-v1") renderSummary();
      if (event.key === "aynim-coupons-v1") renderSummary();
    });
  });
})();
