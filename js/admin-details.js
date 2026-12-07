(function () {
  "use strict";

  var $ = function (selector, root) {
    return (root || document).querySelector(selector);
  };
  var money = function (value) {
    return new Intl.NumberFormat("fa-IR").format(Number(value) || 0) + " تومان";
  };
  var date = function (value) {
    var parsed = new Date(value);
    return Number.isNaN(parsed.getTime())
      ? "—"
      : parsed.toLocaleDateString("fa-IR") +
          "، " +
          parsed.toLocaleTimeString("fa-IR", {
            hour: "2-digit",
            minute: "2-digit",
          });
  };
  var esc = function (value) {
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
  };
  var badgeClass = function (status) {
    return (
      {
        "ثبت شده": "badge--pending",
        "در حال پردازش": "badge--pending",
        "ارسال شده": "badge--shipped",
        "تکمیل شده": "badge--paid",
        "لغو شده": "badge--canceled",
        فعال: "badge--active",
        غیرفعال: "badge--inactive",
      }[status] || "badge--pending"
    );
  };
  function toast(message, type) {
    if (window.AynimUI) window.AynimUI.toast(message, type || "success");
  }
  function setContent(root, html) {
    var breadcrumb = $(".breadcrumb", root);
    root.innerHTML = (breadcrumb ? breadcrumb.outerHTML : "") + html;
  }

  function invoiceMarkup(order, customer, address, logoPath, storeName) {
    var moneyText = function (value) {
      return money(value);
    };
    var brandName = storeName || "آینیم";
    var rows = (order.items || [])
      .map(function (item, index) {
        var quantity = Math.max(0, Number(item.quantity) || 0);
        var price = Math.max(0, Number(item.price) || 0);
        return (
          "<tr><td>" +
          new Intl.NumberFormat("fa-IR").format(index + 1) +
          "</td><td><strong>" +
          esc(item.title || "محصول") +
          "</strong><small>کد: " +
          esc(item.code || "—") +
          " | رنگ: " +
          esc(item.color || "—") +
          " | سایز: " +
          esc(item.size || "—") +
          "</small></td><td>" +
          new Intl.NumberFormat("fa-IR").format(quantity) +
          "</td><td>" +
          moneyText(price) +
          "</td><td>" +
          moneyText(price * quantity) +
          "</td></tr>"
        );
      })
      .join("");
    var subtotal = Number(order.subtotal) || 0;
    var shipping = Number(order.shipping) || 0;
    var discount = Number(order.discountAmount || order.discount) || 0;
    var total =
      Number(order.total) || Math.max(0, subtotal + shipping - discount);
    var discountLabel =
      order.coupon && order.coupon.code
        ? "کد تخفیف (" + esc(order.coupon.code) + ")"
        : "تخفیف";
    var addressText = [address.province, address.city, address.address]
      .filter(Boolean)
      .join("، ");
    return (
      '<section class="invoice" data-invoice hidden>' +
      '<header class="invoice__header"><div class="invoice__brand"><img src="' +
      esc(logoPath) +
      '" alt="' +
      esc(brandName) +
      '"><div><strong>' +
      esc(brandName) +
      '</strong><span>فروشگاه اینترنتی پوشاک</span></div></div><div class="invoice__identity"><span>فاکتور فروش</span><strong>#' +
      esc(order.id) +
      "</strong><small>تاریخ صدور: " +
      date(order.createdAt) +
      "</small></div></header>" +
      '<div class="invoice__rule"></div><div class="invoice__parties"><section><h2>فروشنده</h2><strong>فروشگاه اینترنتی ' +
      esc(brandName) +
      "</strong><p>فروش آنلاین پوشاک</p></section><section><h2>خریدار</h2><strong>" +
      esc(customer.fullName || address.fullName || "—") +
      "</strong><p>شماره تماس: " +
      esc(customer.phone || address.phone || "—") +
      "</p><p>" +
      esc(addressText || "—") +
      "</p><p>کد پستی: " +
      esc(address.postalCode || "—") +
      "</p></section></div>" +
      '<div class="invoice__table-wrap"><table class="invoice__table"><thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد</th><th>مبلغ کل</th></tr></thead><tbody>' +
      (rows ||
        '<tr><td colspan="5">کالایی در این سفارش ثبت نشده است.</td></tr>') +
      "</tbody></table></div>" +
      '<div class="invoice__totals"><div><span>جمع اقلام</span><strong>' +
      moneyText(subtotal) +
      "</strong></div><div><span>هزینه ارسال</span><strong>" +
      (shipping ? moneyText(shipping) : "رایگان") +
      "</strong></div>" +
      (discount
        ? "<div><span>" +
          discountLabel +
          "</span><strong>− " +
          moneyText(discount) +
          "</strong></div>"
        : "") +
      '<div class="invoice__grand-total"><span>مبلغ نهایی</span><strong>' +
      moneyText(total) +
      "</strong></div></div>" +
      '<div class="invoice__payment"><div class="invoice__payment-item"><span>روش پرداخت</span><strong>' +
      esc(order.paymentMethod || "پرداخت در محل") +
      '</strong></div><div class="invoice__payment-item"><span>وضعیت پرداخت</span><strong>' +
      esc(order.paymentStatus || "در انتظار پرداخت") +
      "</strong></div></div>" +
      '<footer class="invoice__footer"><strong>از خرید شما سپاسگزاریم.</strong><span>این فاکتور بر اساس اطلاعات ثبت‌شده سفارش صادر شده است.</span></footer>' +
      "</section>"
    );
  }

  function setupOrderDetail() {
    if (!location.pathname.endsWith("/order-detail.html")) return;
    var root = $(".admin-content__inner");
    if (!root || !window.AynimOrders) return;
    var orderId = new URLSearchParams(location.search).get("id");
    var order = orderId ? window.AynimOrders.getById(orderId) : null;
    if (!order) {
      setContent(
        root,
        '<section class="admin-card"><div class="admin-card__body"><h1 class="admin-head__title">سفارش پیدا نشد</h1><p>سفارشی با این شناسه وجود ندارد.</p><a class="btn btn--primary btn--sm" href="orders.html">بازگشت به سفارش‌ها</a></div></section>',
      );
      return;
    }

    function render() {
      order = window.AynimOrders.getById(orderId);
      if (!order) return;
      var items = (order.items || [])
        .map(function (item) {
          var image =
            item.imageData ||
            "../assets/images/" +
              encodeURIComponent(
                item.image || "aynim-high-resolution-logo.png",
              );
          return (
            '<tr><td><div class="product-cell"><img class="product-cell__img" src="' +
            esc(image) +
            '" alt=""><div><div class="product-cell__name">' +
            esc(item.title) +
            '</div><div class="product-cell__code">کد: ' +
            esc(item.code || "—") +
            " — رنگ: " +
            esc(item.color || "—") +
            " — سایز: " +
            esc(item.size || "—") +
            "</div></div></div></td><td>" +
            new Intl.NumberFormat("fa-IR").format(item.quantity || 0) +
            "</td><td>" +
            money(item.price) +
            '</td><td class="table__cell--bold">' +
            money((Number(item.price) || 0) * (Number(item.quantity) || 0)) +
            "</td></tr>"
          );
        })
        .join("");
      var customer = order.customer || {};
      var address = order.address || {};
      var statuses = window.AynimOrders.statuses || [
        "ثبت شده",
        "در حال پردازش",
        "ارسال شده",
        "تکمیل شده",
        "لغو شده",
      ];
      var shipping = Number(order.shipping) || 0;
      var subtotal = Number(order.subtotal) || 0;
      var discount = Number(order.discountAmount || order.discount) || 0;
      var total =
        Number(order.total) || Math.max(0, subtotal + shipping - discount);
      document.title = "سفارش " + order.id + " | پنل مدیریت Aynim";
      setContent(
        root,
        '<div class="admin-head"><div><h1 class="admin-head__title">سفارش #' +
          esc(order.id) +
          '</h1><p class="admin-head__desc">ثبت شده در ' +
          date(order.createdAt) +
          '</p></div><div class="admin-head__actions"><button class="btn btn--outline btn--sm" type="button" data-print-order><i class="ri-printer-line"></i> چاپ فاکتور</button><select class="admin-select" data-order-detail-status aria-label="وضعیت سفارش">' +
          statuses
            .map(function (status) {
              return (
                '<option value="' +
                esc(status) +
                '" ' +
                (status === order.status ? "selected" : "") +
                ">" +
                esc(status) +
                "</option>"
              );
            })
            .join("") +
          "</select></div></div>" +
          invoiceMarkup(
            order,
            customer,
            address,
            (function () {
              try {
                return (
                  JSON.parse(
                    localStorage.getItem("aynim-store-settings-v1") || "{}",
                  ).logoData ||
                  "../assets/images/aynim-high-resolution-logo.png"
                );
              } catch (error) {
                return "../assets/images/aynim-high-resolution-logo.png";
              }
            })(),
            (function () {
              try {
                return (
                  JSON.parse(
                    localStorage.getItem("aynim-store-settings-v1") || "{}",
                  ).name || "آینیم"
                );
              } catch (error) {
                return "آینیم";
              }
            })(),
          ) +
          '<div class="admin-order-layout">' +
          '<div><section class="admin-card" style="margin-bottom:1rem"><div class="admin-card__head"><h2 class="admin-card__title">اقلام سفارش</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>محصول</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead><tbody>' +
          (items ||
            '<tr><td colspan="4" class="admin-empty">محصولی در این سفارش ثبت نشده است.</td></tr>') +
          "</tbody></table></div></section>" +
          '<section class="admin-card"><div class="admin-card__head"><h2 class="admin-card__title">وضعیت سفارش</h2></div><div class="admin-card__body"><div class="timeline"><div class="timeline__item timeline__item--done"><div class="timeline__date">' +
          date(order.createdAt) +
          '</div><div class="timeline__title">ثبت سفارش</div><div class="timeline__text">سفارش توسط ' +
          esc(customer.fullName || "مشتری") +
          ' ثبت شده است.</div></div><div class="timeline__item timeline__item--current"><div class="timeline__date">' +
          date(order.updatedAt || order.createdAt) +
          '</div><div class="timeline__title">' +
          esc(order.status || "ثبت شده") +
          '</div><div class="timeline__text">آخرین وضعیت ثبت‌شده برای سفارش.</div></div></div></div></section></div>' +
          '<div><section class="admin-card" style="margin-bottom:1rem"><div class="admin-card__head"><h2 class="admin-card__title">مشتری</h2>' +
          (order.userId
            ? '<a class="btn btn--outline btn--sm" href="customer-detail.html?id=' +
              encodeURIComponent(order.userId) +
              '">پروفایل</a>'
            : "") +
          '</div><div class="admin-card__body"><div class="table__user"><span class="table__avatar">' +
          esc((customer.fullName || "م").trim().charAt(0)) +
          '</span><div><div class="table__cell--bold">' +
          esc(customer.fullName || "مشتری") +
          '</div><div class="table__cell--muted">' +
          esc(customer.phone || "—") +
          '</div></div></div><dl class="info-grid"><div><dt>ایمیل</dt><dd>' +
          esc(customer.email || "—") +
          "</dd></div></dl></div></section>" +
          '<section class="admin-card" style="margin-bottom:1rem"><div class="admin-card__head"><h2 class="admin-card__title">آدرس ارسال</h2></div><div class="admin-card__body"><p style="font-size:.85rem;line-height:2;color:#444">' +
          esc(address.fullName || customer.fullName || "—") +
          "<br>" +
          esc(address.phone || customer.phone || "—") +
          "<br>" +
          esc(
            [address.province, address.city, address.address]
              .filter(Boolean)
              .join("، ") || "—",
          ) +
          "<br>کد پستی: " +
          esc(address.postalCode || "—") +
          "</p></div></section>" +
          '<section class="admin-card admin-card--payment"><div class="admin-card__head"><h2 class="admin-card__title">خلاصه پرداخت</h2></div><div class="admin-card__body"><dl class="payment-summary"><div class="payment-summary__row"><dt>جمع اقلام</dt><dd>' +
          money(subtotal) +
          '</dd></div><div class="payment-summary__row"><dt>هزینه ارسال</dt><dd>' +
          (shipping ? money(shipping) : "رایگان") +
          "</dd></div>" +
          (discount
            ? '<div class="payment-summary__row"><dt>کد تخفیف ' +
              (order.coupon && order.coupon.code
                ? "(" + esc(order.coupon.code) + ")"
                : "") +
              "</dt><dd>− " +
              money(discount) +
              "</dd></div>"
            : "") +
          '<div class="payment-summary__row payment-summary__row--method"><dt>روش پرداخت</dt><dd><span class="payment-method"><i class="ri-wallet-3-line" aria-hidden="true"></i><span>' +
          esc(order.paymentMethod || "پرداخت در محل") +
          '</span></span></dd></div><div class="payment-summary__row payment-summary__row--status"><dt><label for="order-payment-status">وضعیت پرداخت</label></dt><dd><span class="payment-summary__select-wrap"><select id="order-payment-status" class="admin-select admin-select--payment" data-order-payment-status aria-label="وضعیت پرداخت">' +
          (
            window.AynimOrders.paymentStatuses || [
              "در انتظار پرداخت",
              "پرداخت شده",
              "بازگشت وجه",
            ]
          )
            .map(function (status) {
              return (
                '<option value="' +
                esc(status) +
                '" ' +
                (status === (order.paymentStatus || "در انتظار پرداخت")
                  ? "selected"
                  : "") +
                ">" +
                esc(status) +
                "</option>"
              );
            })
            .join("") +
          '</select><i class="ri-arrow-down-s-line" aria-hidden="true"></i></span></dd></div><div class="payment-summary__row payment-summary__row--total"><dt>مبلغ نهایی</dt><dd>' +
          money(total) +
          "</dd></div></dl></div></section></div></div>",
      );
    }
    root.addEventListener("change", function (event) {
      if (event.target.matches("[data-order-detail-status]")) {
        if (window.AynimOrders.updateStatus(orderId, event.target.value)) {
          render();
          toast("وضعیت سفارش به‌روزرسانی شد.");
        } else {
          toast("تغییر وضعیت انجام نشد؛ موجودی کالا را بررسی کنید.", "error");
        }
      }
      if (event.target.matches("[data-order-payment-status]")) {
        if (
          window.AynimOrders.updatePaymentStatus(orderId, event.target.value)
        ) {
          render();
          toast("وضعیت پرداخت به‌روزرسانی شد.");
        }
      }
    });
    root.addEventListener("click", function (event) {
      if (event.target.closest("[data-print-order]")) window.print();
    });
    window.addEventListener("aynim:orders-updated", render);
    render();
  }

  function setupCustomerDetail() {
    if (!location.pathname.endsWith("/customer-detail.html")) return;
    var root = $(".admin-content__inner");
    if (!root || !window.AynimAuth) return;
    var customerId = new URLSearchParams(location.search).get("id");
    var customer = window.AynimAuth.getCustomers().find(function (item) {
      return item.id === customerId;
    });
    if (!customer) {
      setContent(
        root,
        '<section class="admin-card"><div class="admin-card__body"><h1 class="admin-head__title">مشتری پیدا نشد</h1><p>این حساب کاربری وجود ندارد.</p><a class="btn btn--primary btn--sm" href="customers.html">بازگشت به مشتریان</a></div></section>',
      );
      return;
    }
    function render() {
      customer = window.AynimAuth.getCustomers().find(function (item) {
        return item.id === customerId;
      });
      if (!customer) return;
      var orders = window.AynimOrders
        ? window.AynimOrders.getForUser(customerId)
        : [];
      var addresses = [];
      try {
        addresses = JSON.parse(
          localStorage.getItem("aynim-addresses-v1") || "[]",
        ).filter(function (item) {
          return item.userId === customerId;
        });
      } catch (error) {}
      var sum = orders
        .filter(function (order) {
          return order.status !== "لغو شده";
        })
        .reduce(function (total, order) {
          return total + (Number(order.total) || 0);
        }, 0);
      var latest = orders.length ? date(orders[0].createdAt) : "—";
      var orderRows = orders
        .map(function (order) {
          return (
            '<tr><td class="table__cell--bold">#' +
            esc(order.id) +
            '</td><td class="table__cell--muted">' +
            date(order.createdAt) +
            '</td><td class="table__cell--bold">' +
            money(order.total) +
            '</td><td><span class="badge ' +
            badgeClass(order.status) +
            '">' +
            esc(order.status || "ثبت شده") +
            '</span></td><td><a class="btn btn--icon" href="order-detail.html?id=' +
            encodeURIComponent(order.id) +
            '" title="جزئیات"><i class="ri-arrow-left-s-line"></i></a></td></tr>'
          );
        })
        .join("");
      document.title = customer.fullName + " | پنل مدیریت Aynim";
      setContent(
        root,
        '<div class="admin-head"><div><h1 class="admin-head__title">' +
          esc(customer.fullName) +
          '</h1><p class="admin-head__desc">عضویت: ' +
          date(customer.createdAt) +
          '</p></div><div class="admin-head__actions"><span class="badge ' +
          (customer.status === "active" ? "badge--active" : "badge--inactive") +
          '">' +
          (customer.status === "active" ? "فعال" : "غیرفعال") +
          '</span><button class="btn btn--outline btn--sm" type="button" data-toggle-customer-detail>' +
          (customer.status === "active" ? "غیرفعال کردن" : "فعال کردن") +
          '</button><button class="btn btn--danger btn--sm" type="button" data-delete-customer-detail>حذف مشتری</button></div></div>' +
          '<div style="display:grid;grid-template-columns:minmax(0,1fr) 20rem;gap:1rem;align-items:start"><div><section class="admin-card"><div class="admin-card__head"><h2 class="admin-card__title">تاریخچه سفارش‌ها</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>شماره</th><th>تاریخ</th><th>مبلغ</th><th>وضعیت</th><th></th></tr></thead><tbody>' +
          (orderRows ||
            '<tr><td colspan="5" class="admin-empty">این مشتری هنوز سفارشی ثبت نکرده است.</td></tr>') +
          "</tbody></table></div></section></div>" +
          '<div><section class="admin-card" style="margin-bottom:1rem"><div class="admin-card__head"><h2 class="admin-card__title">اطلاعات تماس</h2></div><div class="admin-card__body"><dl class="info-grid"><div><dt>ایمیل</dt><dd>' +
          esc(customer.email || "—") +
          "</dd></div><div><dt>تلفن</dt><dd>" +
          esc(customer.phone || "—") +
          "</dd></div><div><dt>تاریخ تولد</dt><dd>" +
          esc(customer.birthDate || "—") +
          "</dd></div><div><dt>جنسیت</dt><dd>" +
          esc(customer.gender || "—") +
          "</dd></div></dl></div></section>" +
          '<section class="admin-card" style="margin-bottom:1rem"><div class="admin-card__head"><h2 class="admin-card__title">آدرس‌های ثبت‌شده</h2></div><div class="admin-card__body">' +
          (addresses.length
            ? addresses
                .map(function (address) {
                  return (
                    '<p style="font-size:.85rem;line-height:2;color:#444"><strong>' +
                    esc(address.label) +
                    (address.isDefault ? " (پیش‌فرض)" : "") +
                    "</strong><br>" +
                    esc(address.fullName) +
                    " — " +
                    esc(address.phone) +
                    "<br>" +
                    esc(
                      [address.province, address.city, address.address]
                        .filter(Boolean)
                        .join("، "),
                    ) +
                    "<br>کد پستی: " +
                    esc(address.postalCode) +
                    "</p>"
                  );
                })
                .join("")
            : '<p class="admin-empty">آدرسی ثبت نشده است.</p>') +
          "</div></section>" +
          '<section class="admin-card"><div class="admin-card__head"><h2 class="admin-card__title">آمار خرید</h2></div><div class="admin-card__body"><dl class="info-grid"><div><dt>تعداد سفارش</dt><dd>' +
          new Intl.NumberFormat("fa-IR").format(orders.length) +
          "</dd></div><div><dt>مجموع خرید</dt><dd>" +
          money(sum) +
          "</dd></div><div><dt>آخرین خرید</dt><dd>" +
          latest +
          "</dd></div></dl></div></section></div></div>",
      );
    }
    root.addEventListener("click", async function (event) {
      if (event.target.closest("[data-toggle-customer-detail]")) {
        window.AynimAuth.updateCustomerStatus(
          customerId,
          customer.status === "active" ? "inactive" : "active",
        );
        render();
        toast("وضعیت مشتری به‌روزرسانی شد.");
      }
      if (event.target.closest("[data-delete-customer-detail]")) {
        var approved = window.AynimUI
          ? await window.AynimUI.confirm("این مشتری حذف شود؟", {
              title: "حذف مشتری",
              danger: true,
            })
          : false;
        if (!approved) return;
        window.AynimAuth.deleteCustomer(customerId);
        toast("مشتری حذف شد.");
        window.location.href = "customers.html";
      }
    });
    window.addEventListener("storage", function (event) {
      if (
        event.key === "aynim-users-v1" ||
        event.key === "aynim-orders-v1" ||
        event.key === "aynim-addresses-v1"
      )
        render();
    });
    render();
  }

  document.addEventListener("DOMContentLoaded", function () {
    var current = window.AynimAuth && window.AynimAuth.getCurrentUser();
    if (
      !current ||
      current.role !== "admin" ||
      (window.AynimAuth.canAccessPage &&
        !window.AynimAuth.canAccessPage(window.location.pathname))
    )
      return;
    setupOrderDetail();
    setupCustomerDetail();
  });
})();
