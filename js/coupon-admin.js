(function () {
  "use strict";

  var KEY = "aynim-coupons-v1";
  var form = document.querySelector("[data-coupon-form]");
  var list = document.querySelector("[data-coupon-list]");
  if (!form || !list) return;
  if (window.AynimAuth && !window.AynimAuth.canAccessPage(location.pathname))
    return;

  var money = new Intl.NumberFormat("fa-IR");
  function read() {
    try {
      var items = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(items) ? items : [];
    } catch (error) {
      return [];
    }
  }
  function write(items) {
    localStorage.setItem(KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent("aynim:coupons-updated"));
  }
  function digits(value) {
    return String(value == null ? "" : value)
      .replace(/[۰-۹]/g, function (d) {
        return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));
      })
      .replace(/[٠-٩]/g, function (d) {
        return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));
      });
  }
  function escape(value) {
    return String(value == null ? "" : value).replace(
      /[&<>"']/g,
      function (char) {
        return {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }[char];
      },
    );
  }
  function toast(message, type) {
    if (window.AynimUI) window.AynimUI.toast(message, type || "success");
  }
  function render() {
    var coupons = read();
    list.innerHTML = coupons.length
      ? coupons
          .map(function (item) {
            var type = item.type === "fixed" ? "مبلغ ثابت" : "درصدی";
            var value =
              money.format(Number(item.value) || 0) +
              (item.type === "fixed" ? " تومان" : "٪");
            var status = item.status === "active";
            var limit = Number(item.limit) || 0;
            return (
              "<tr>" +
              '<td class="table__cell--bold" dir="ltr">' +
              escape(item.code) +
              "</td>" +
              "<td>" +
              type +
              "</td>" +
              "<td>" +
              value +
              "</td>" +
              "<td>" +
              money.format(Number(item.minimum) || 0) +
              " تومان</td>" +
              "<td>" +
              money.format(Number(item.usedCount) || 0) +
              " / " +
              (limit ? money.format(limit) : "نامحدود") +
              "</td>" +
              '<td><span class="badge ' +
              (status ? "badge--active" : "badge--inactive") +
              '">' +
              (status ? "فعال" : "غیرفعال") +
              "</span></td>" +
              '<td><div class="table__actions"><button class="btn btn--icon" type="button" data-coupon-toggle="' +
              escape(item.id) +
              '" title="' +
              (status ? "غیرفعال کردن" : "فعال کردن") +
              '"><i class="' +
              (status ? "ri-pause-circle-line" : "ri-play-circle-line") +
              '"></i></button><button class="btn btn--icon" type="button" data-coupon-delete="' +
              escape(item.id) +
              '" title="حذف کد"><i class="ri-delete-bin-line"></i></button></div></td>' +
              "</tr>"
            );
          })
          .join("")
      : '<tr><td class="admin-empty" colspan="7">هنوز کد تخفیفی ثبت نشده است.</td></tr>';
  }

  var typeSelect = form.elements.type;
  var valueInput = form.elements.value;
  function updateValueHint() {
    valueInput.max = typeSelect.value === "percent" ? "90" : "";
    valueInput.placeholder =
      typeSelect.value === "percent" ? "مثلاً ۲۰" : "مبلغ به تومان";
  }
  typeSelect.addEventListener("change", updateValueHint);
  updateValueHint();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var data = new FormData(form);
    var code = String(data.get("code") || "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "");
    var type = String(data.get("type") || "percent");
    var value = Number(digits(data.get("value")));
    var minimum = Number(digits(data.get("minimum")) || 0);
    var limit = Number(digits(data.get("limit")) || 0);
    if (!/^[A-Z0-9_-]{3,30}$/.test(code))
      return toast(
        "کد تخفیف باید حداقل ۳ و حداکثر ۳۰ حرف انگلیسی یا عدد باشد.",
        "error",
      );
    if (
      !Number.isInteger(value) ||
      value < 1 ||
      (type === "percent" && value > 90)
    )
      return toast("مقدار تخفیف معتبر نیست.", "error");
    if (
      !Number.isFinite(minimum) ||
      minimum < 0 ||
      !Number.isInteger(limit) ||
      limit < 0
    )
      return toast("حداقل خرید یا تعداد استفاده معتبر نیست.", "error");
    var coupons = read();
    if (
      coupons.some(function (item) {
        return String(item.code).toUpperCase() === code;
      })
    )
      return toast("این کد تخفیف قبلاً ثبت شده است.", "error");
    coupons.unshift({
      id:
        "coupon-" +
        Date.now().toString(36) +
        "-" +
        Math.random().toString(36).slice(2, 7),
      code: code,
      type: type,
      value: value,
      minimum: minimum,
      limit: limit,
      usedCount: 0,
      status: data.get("status") === "active" ? "active" : "inactive",
      createdAt: new Date().toISOString(),
    });
    try {
      write(coupons);
      form.reset();
      updateValueHint();
      render();
      toast("کد تخفیف ذخیره شد.");
    } catch (error) {
      toast(
        "ذخیره کد تخفیف انجام نشد. فضای ذخیره‌سازی را بررسی کنید.",
        "error",
      );
    }
  });

  list.addEventListener("click", async function (event) {
    var toggle = event.target.closest("[data-coupon-toggle]");
    var remove = event.target.closest("[data-coupon-delete]");
    var coupons = read();
    if (toggle) {
      var target = coupons.find(function (item) {
        return item.id === toggle.dataset.couponToggle;
      });
      if (!target) return;
      target.status = target.status === "active" ? "inactive" : "active";
      write(coupons);
      render();
      toast("وضعیت کد تخفیف تغییر کرد.");
    }
    if (remove) {
      var approved = window.AynimUI
        ? await window.AynimUI.confirm("این کد تخفیف حذف شود؟", {
            title: "حذف کد تخفیف",
            danger: true,
          })
        : false;
      if (!approved) return;
      write(
        coupons.filter(function (item) {
          return item.id !== remove.dataset.couponDelete;
        }),
      );
      render();
      toast("کد تخفیف حذف شد.");
    }
  });

  window.addEventListener("storage", function (event) {
    if (event.key === KEY) render();
  });
  render();
})();
