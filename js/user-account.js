/* ======================================================================
   Aynim - customer account pages
   ====================================================================== */
(function () {
  "use strict";

  var ADDRESSES_KEY = "aynim-addresses-v1";
  var SETTINGS_KEY = "aynim-user-settings-v1";
  var numberFormat = new Intl.NumberFormat("fa-IR");
  var user = null;
  var transactionList = [];
  var transactionFilterBound = false;

  function escapeHTML(value) {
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
  function money(value) {
    return numberFormat.format(Number(value) || 0) + " تومان";
  }
  function dateText(value) {
    var date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleDateString("fa-IR");
  }
  function showMessage(message, type) {
    if (window.AynimUI) {
      window.AynimUI.toast(message, type === "error" ? "error" : undefined);
      return;
    }
    var inner = document.querySelector(".user-content__inner");
    if (!inner) return;
    var node = inner.querySelector("[data-account-message]");
    if (!node) {
      node = document.createElement("p");
      node.dataset.accountMessage = "";
      node.className = "account-message";
      inner.prepend(node);
    }
    node.textContent = message;
  }
  function readAddresses() {
    try {
      var all = JSON.parse(localStorage.getItem(ADDRESSES_KEY) || "[]");
      return Array.isArray(all) ? all : [];
    } catch (error) {
      return [];
    }
  }
  function saveAddresses(all) {
    localStorage.setItem(ADDRESSES_KEY, JSON.stringify(all));
  }
  function userAddresses() {
    return readAddresses().filter(function (address) {
      return address.userId === user.id;
    });
  }
  function readSettings() {
    try {
      var all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      return all[user.id] || {};
    } catch (error) {
      return {};
    }
  }
  function saveSettings(settings) {
    var all = {};
    try {
      all = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {};
    } catch (error) {}
    all[user.id] = settings;
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(all));
  }
  function orders() {
    return window.AynimOrders ? window.AynimOrders.getForUser(user.id) : [];
  }
  function statusBadge(status) {
    var classes = {
      "ثبت شده": "badge--pending",
      "در انتظار": "badge--pending",
      "در انتظار پرداخت": "badge--pending",
      "پرداخت در محل": "badge--pending",
      "پرداخت شده": "badge--paid",
      "در حال پردازش": "badge--pending",
      "ارسال شده": "badge--shipped",
      "تکمیل شده": "badge--paid",
      "لغو شده": "badge--canceled",
    };
    return (
      '<span class="badge ' +
      (classes[status] || "badge--pending") +
      '">' +
      escapeHTML(status || "ثبت شده") +
      "</span>"
    );
  }

  function renderOrderRows(tbody, list) {
    if (!tbody) return;
    tbody.innerHTML = list.length
      ? list
          .map(function (order) {
            return (
              '<tr><td class="table__cell--bold">#' +
              escapeHTML(order.id) +
              "</td>" +
              '<td class="table__cell--muted">' +
              dateText(order.createdAt) +
              "</td>" +
              '<td class="table__cell--bold">' +
              money(order.total) +
              "</td>" +
              "<td>" +
              statusBadge(order.status) +
              "</td>" +
              '<td><a href="order-detail.html?id=' +
              encodeURIComponent(order.id) +
              '" class="btn btn--outline btn--sm">جزئیات</a></td></tr>'
            );
          })
          .join("")
      : '<tr><td colspan="5" class="table__cell--muted" style="text-align:center;padding:1.5rem">هنوز سفارشی ثبت نکرده‌اید.</td></tr>';
  }

  function paymentStatus(order) {
    return order.paymentStatus || "در انتظار پرداخت";
  }

  function renderTransactions(tbody, list, compact) {
    if (!tbody) return;
    var rows = list.map(function (order) {
      var status = paymentStatus(order);
      if (compact) {
        return (
          '<tr><td class="table__cell--muted">—</td>' +
          '<td class="table__cell--bold">#' +
          escapeHTML(order.id) +
          "</td>" +
          '<td class="table__cell--bold">' +
          money(order.total) +
          "</td>" +
          '<td class="table__cell--muted">' +
          dateText(order.createdAt) +
          "</td>" +
          "<td>" +
          statusBadge(status) +
          "</td></tr>"
        );
      }
      return (
        '<tr><td class="table__cell--muted">—</td>' +
        '<td class="table__cell--bold"><a href="order-detail.html?id=' +
        encodeURIComponent(order.id) +
        '">#' +
        escapeHTML(order.id) +
        "</a></td>" +
        "<td>" +
        escapeHTML(order.paymentMethod || "پرداخت در محل") +
        "</td>" +
        '<td class="table__cell--muted">' +
        dateText(order.createdAt) +
        "</td>" +
        '<td class="table__cell--bold">' +
        money(order.total) +
        "</td>" +
        "<td>" +
        statusBadge(status) +
        "</td>" +
        '<td><a href="order-detail.html?id=' +
        encodeURIComponent(order.id) +
        '" class="btn btn--outline btn--sm">جزئیات</a></td></tr>'
      );
    });
    tbody.innerHTML = rows.length
      ? rows.join("")
      : '<tr><td colspan="' +
        (compact ? "5" : "7") +
        '" class="table__cell--muted" style="text-align:center;padding:1.5rem">هنوز پرداختی ثبت نشده است.</td></tr>';
  }

  function applyTransactionFilters() {
    var search = document.querySelector("[data-transaction-search]");
    var status = document.querySelector("[data-transaction-status]");
    var tbody = document.querySelector("[data-user-transactions]");
    if (!tbody) return;
    var query = (search?.value || "").trim().toLocaleLowerCase("fa");
    var selectedStatus = status?.value || "";
    var filtered = transactionList.filter(function (order) {
      var matchesText =
        String(order.id).toLocaleLowerCase("fa").includes(query) ||
        String(order.paymentMethod || "پرداخت در محل")
          .toLocaleLowerCase("fa")
          .includes(query);
      var matchesStatus =
        !selectedStatus || paymentStatus(order) === selectedStatus;
      return matchesText && matchesStatus;
    });
    renderTransactions(tbody, filtered, false);
  }

  function setupTransactionFilters(list) {
    transactionList = list;
    if (!transactionFilterBound) {
      document
        .querySelector("[data-transaction-search]")
        ?.addEventListener("input", applyTransactionFilters);
      document
        .querySelector("[data-transaction-status]")
        ?.addEventListener("change", applyTransactionFilters);
      transactionFilterBound = true;
    }
    applyTransactionFilters();
  }

  function updateTransactionStats(list) {
    var success = list.filter(function (order) {
      return paymentStatus(order) === "پرداخت شده";
    });
    var pending = list.filter(function (order) {
      return paymentStatus(order) === "در انتظار پرداخت";
    });
    var refunded = list.filter(function (order) {
      return paymentStatus(order) === "بازگشت وجه";
    });
    var values = document.querySelectorAll("[data-transaction-stat]");
    values.forEach(function (node) {
      var type = node.dataset.transactionStat;
      if (type === "success")
        node.textContent = numberFormat.format(success.length);
      if (type === "pending")
        node.textContent = numberFormat.format(pending.length);
      if (type === "total")
        node.textContent = money(
          success.reduce(function (sum, order) {
            return sum + (Number(order.total) || 0);
          }, 0),
        );
      if (type === "refund")
        node.textContent = money(
          refunded.reduce(function (sum, order) {
            return sum + (Number(order.total) || 0);
          }, 0),
        );
    });
  }

  function setupDashboard() {
    var greeting = document.querySelector("[data-greeting]");
    if (greeting)
      greeting.textContent = "سلام، " + user.fullName.split(/\s+/)[0] + " 👋";
    var list = orders();
    document.querySelectorAll(".user-sidebar__badge").forEach(function (badge) {
      badge.textContent = numberFormat.format(list.length);
      badge.hidden = list.length === 0;
    });
    var pending = list.filter(function (order) {
      return ["ثبت شده", "در انتظار", "در حال پردازش"].includes(order.status);
    }).length;
    var total = list.reduce(function (sum, order) {
      return sum + (Number(order.total) || 0);
    }, 0);
    var stats = document.querySelectorAll("[data-dashboard-stat]");
    if (stats[0]) stats[0].textContent = numberFormat.format(list.length);
    if (stats[1]) stats[1].textContent = numberFormat.format(pending);
    if (stats[2]) stats[2].textContent = money(total);
    if (stats[3])
      stats[3].textContent = numberFormat.format(
        list.filter(function (order) {
          return paymentStatus(order) === "پرداخت شده";
        }).length,
      );
    renderOrderRows(
      document.querySelector("[data-recent-orders]"),
      list.slice(0, 3),
    );
    renderTransactions(
      document.querySelector("[data-recent-transactions]"),
      list.slice(0, 3),
      true,
    );
  }

  function setupOrdersAndTransactions() {
    var list = orders();
    renderOrderRows(document.querySelector("[data-user-orders]"), list);
    var transactionTable = document.querySelector("[data-user-transactions]");
    if (transactionTable) {
      setupTransactionFilters(list);
      updateTransactionStats(list);
    }
    var pagination = document.querySelector(
      ".user-content__inner > .pagination",
    );
    if (pagination) pagination.hidden = true;
  }

  function setupProfile() {
    var form = document.querySelector("[data-profile-form]");
    if (!form) return;
    var names = user.fullName.trim().split(/\s+/);
    form.elements.firstName.value = names.shift() || "";
    form.elements.lastName.value = names.join(" ");
    form.elements.email.value = user.email || "";
    form.elements.phone.value = user.phone || "";
    form.elements.birthDate.value = user.birthDate || "";
    if (user.gender) form.elements.gender.value = user.gender;
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      try {
        var updated = window.AynimAuth.updateProfile({
          fullName:
            form.elements.firstName.value.trim() +
            " " +
            form.elements.lastName.value.trim(),
          email: form.elements.email.value,
          phone: form.elements.phone.value,
          birthDate: form.elements.birthDate.value,
          gender: form.elements.gender.value,
        });
        user = updated;
        document.querySelectorAll("[data-user-name]").forEach(function (node) {
          node.textContent = user.fullName;
        });
        document.querySelectorAll("[data-user-email]").forEach(function (node) {
          node.textContent = user.email || user.phone;
        });
        showMessage("اطلاعات حساب ذخیره شد.");
      } catch (error) {
        showMessage(error.message || "ذخیره اطلاعات انجام نشد.", "error");
      }
    });
  }

  function setupSecurity() {
    var form = document.querySelector("[data-change-password]");
    if (!form) return;
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var current = form.elements.currentPassword.value;
      var next = form.elements.newPassword.value;
      var confirm = form.elements.confirmPassword.value;
      if (next !== confirm) {
        showMessage("تکرار رمز جدید با رمز واردشده یکسان نیست.", "error");
        return;
      }
      try {
        await window.AynimAuth.changePassword(current, next);
        form.reset();
        showMessage("رمز عبور با موفقیت تغییر کرد.");
      } catch (error) {
        showMessage(error.message || "تغییر رمز انجام نشد.", "error");
      }
    });
  }

  function setupSettings() {
    var form = document.querySelector("[data-account-settings]");
    if (form) {
      var settings = readSettings();
      ["orderUpdates", "discountNews", "cartReminders"].forEach(
        function (name) {
          if (typeof settings[name] === "boolean" && form.elements[name])
            form.elements[name].checked = settings[name];
        },
      );
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        saveSettings({
          orderUpdates: form.elements.orderUpdates.checked,
          discountNews: form.elements.discountNews.checked,
          cartReminders: form.elements.cartReminders.checked,
        });
        showMessage("تنظیمات ذخیره شد.");
      });
    }
    var deleteButton = document.querySelector("[data-delete-account]");
    if (deleteButton)
      deleteButton.addEventListener("click", async function () {
        var approved = window.AynimUI
          ? await window.AynimUI.confirm(
              "حساب کاربری و اطلاعات مرتبط با آن حذف شود؟ این کار قابل بازگشت نیست.",
              { title: "حذف حساب کاربری", danger: true },
            )
          : false;
        if (!approved) return;
        saveAddresses(
          readAddresses().filter(function (address) {
            return address.userId !== user.id;
          }),
        );
        var allSettings = {};
        try {
          allSettings =
            JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") || {};
        } catch (error) {}
        delete allSettings[user.id];
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(allSettings));
        if (window.AynimOrders && window.AynimOrders.deleteForUser)
          window.AynimOrders.deleteForUser(user.id);
        localStorage.removeItem("aynim-cart-v1");
        localStorage.removeItem("aynim-wishlist-v1");
        window.AynimAuth.deleteCurrentAccount();
        window.location.href = "../pages/login.html";
      });
  }

  function setupAddresses() {
    var list = document.querySelector("[data-address-list]");
    var form = document.querySelector("[data-address-form]");
    if (!list || !form) return;
    var editingId = null;
    var addButton = document.querySelector("[data-address-add]");

    function closeForm() {
      form.hidden = true;
      editingId = null;
      form.reset();
    }
    function render() {
      var items = userAddresses();
      list.innerHTML = items.length
        ? items
            .map(function (address) {
              return (
                '<article class="address-card' +
                (address.isDefault ? " address-card--default" : "") +
                '">' +
                '<div class="address-card__head"><span class="address-card__label"><i class="ri-map-pin-line"></i> ' +
                escapeHTML(address.label) +
                (address.isDefault
                  ? ' <span class="badge badge--active">پیش‌فرض</span>'
                  : "") +
                "</span>" +
                '<div class="address-card__actions"><button type="button" class="btn btn--icon" data-edit-address="' +
                escapeHTML(address.id) +
                '" title="ویرایش"><i class="ri-edit-line"></i></button><button type="button" class="btn btn--icon" data-delete-address="' +
                escapeHTML(address.id) +
                '" title="حذف"><i class="ri-delete-bin-line"></i></button></div></div>' +
                '<div class="address-card__body">' +
                escapeHTML(address.fullName) +
                " — " +
                escapeHTML(address.phone) +
                "<br>" +
                escapeHTML(address.province) +
                "، " +
                escapeHTML(address.city) +
                "، " +
                escapeHTML(address.address) +
                "<br>کد پستی: " +
                escapeHTML(address.postalCode) +
                "</div>" +
                (address.isDefault
                  ? ""
                  : '<div class="address-card__actions"><button type="button" class="btn btn--outline btn--sm" data-default-address="' +
                    escapeHTML(address.id) +
                    '"><i class="ri-check-line"></i> تنظیم به‌عنوان پیش‌فرض</button></div>') +
                "</article>"
              );
            })
            .join("")
        : '<div class="empty"><i class="ri-map-pin-line"></i><p>هنوز آدرسی ثبت نکرده‌اید.</p></div>';
    }
    addButton?.addEventListener("click", function () {
      editingId = null;
      form.reset();
      form.elements.label.value = "خانه";
      form.elements.fullName.value = user.fullName;
      form.elements.phone.value = user.phone;
      form.querySelector("[data-address-form-title]").textContent = "آدرس جدید";
      form.hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    form
      .querySelector("[data-address-cancel]")
      ?.addEventListener("click", closeForm);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) return;
      var data = new FormData(form);
      var phone = window.AynimAuth.normalizePhone(data.get("phone"));
      var postalCode = String(data.get("postalCode") || "")
        .replace(/[۰-۹]/g, function (d) {
          return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));
        })
        .replace(/[٠-٩]/g, function (d) {
          return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));
        });
      if (!/^09\d{9}$/.test(phone) || !/^\d{10}$/.test(postalCode)) {
        showMessage("شماره موبایل یا کد پستی معتبر نیست.", "error");
        return;
      }
      var all = readAddresses();
      var existing = editingId
        ? all.find(function (item) {
            return item.id === editingId && item.userId === user.id;
          })
        : null;
      var address = {
        id: editingId || "address-" + Date.now(),
        userId: user.id,
        label: String(data.get("label")).trim(),
        fullName: String(data.get("fullName")).trim(),
        phone: phone,
        province: String(data.get("province")).trim(),
        city: String(data.get("city")).trim(),
        address: String(data.get("address")).trim(),
        postalCode: postalCode,
        isDefault: existing
          ? existing.isDefault
          : !all.some(function (item) {
              return item.userId === user.id && item.isDefault;
            }),
      };
      if (existing) Object.assign(existing, address);
      else all.push(address);
      saveAddresses(all);
      closeForm();
      render();
      showMessage("آدرس ذخیره شد.");
    });
    list.addEventListener("click", async function (event) {
      var edit = event.target.closest("[data-edit-address]");
      var remove = event.target.closest("[data-delete-address]");
      var setDefault = event.target.closest("[data-default-address]");
      var all = readAddresses();
      if (edit) {
        var address = all.find(function (item) {
          return (
            item.id === edit.dataset.editAddress && item.userId === user.id
          );
        });
        if (!address) return;
        editingId = address.id;
        Object.keys(address).forEach(function (key) {
          if (key === "province" || key === "city") return;
          if (form.elements[key]) form.elements[key].value = address[key];
        });
        if (window.AynimIranLocation) {
          window.AynimIranLocation.set(
            form.elements.province,
            form.elements.city,
            address.province,
            address.city,
          );
        }
        form.querySelector("[data-address-form-title]").textContent =
          "ویرایش آدرس";
        form.hidden = false;
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      } else if (remove) {
        var approved = window.AynimUI
          ? await window.AynimUI.confirm("این آدرس حذف شود؟", {
              title: "حذف نشانی",
              danger: true,
            })
          : false;
        if (!approved) return;
        var removed = all.find(function (item) {
          return (
            item.id === remove.dataset.deleteAddress && item.userId === user.id
          );
        });
        all = all.filter(function (item) {
          return !(
            item.id === remove.dataset.deleteAddress && item.userId === user.id
          );
        });
        if (removed && removed.isDefault) {
          var next = all.find(function (item) {
            return item.userId === user.id;
          });
          if (next) next.isDefault = true;
        }
        saveAddresses(all);
        render();
        showMessage("آدرس حذف شد.");
      } else if (setDefault) {
        all.forEach(function (item) {
          if (item.userId === user.id)
            item.isDefault = item.id === setDefault.dataset.defaultAddress;
        });
        saveAddresses(all);
        render();
        showMessage("آدرس پیش‌فرض تغییر کرد.");
      }
    });
    render();
  }

  function userInvoiceMarkup(order, address, user) {
    var rows = (order.items || [])
      .map(function (item, index) {
        var quantity = Math.max(0, Number(item.quantity) || 0);
        var price = Math.max(0, Number(item.price) || 0);
        return (
          "<tr><td>" +
          numberFormat.format(index + 1) +
          "</td><td><strong>" +
          escapeHTML(item.title || "محصول") +
          "</strong><small>کد: " +
          escapeHTML(item.code || "—") +
          " | رنگ: " +
          escapeHTML(item.color || "—") +
          " | سایز: " +
          escapeHTML(item.size || "—") +
          "</small></td><td>" +
          numberFormat.format(quantity) +
          "</td><td>" +
          money(price) +
          "</td><td>" +
          money(price * quantity) +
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
        ? "کد تخفیف (" + escapeHTML(order.coupon.code) + ")"
        : "تخفیف";
    var storeSettings = {};
    try {
      storeSettings =
        JSON.parse(localStorage.getItem("aynim-store-settings-v1") || "{}") ||
        {};
    } catch (error) {}
    var storeLogo =
      storeSettings.logoData ||
      "../assets/images/aynim-high-resolution-logo.png";
    var storeName = storeSettings.name || "آینیم";
    var addressText = [address.province, address.city, address.address]
      .filter(Boolean)
      .join("، ");
    return (
      '<section class="invoice" data-user-invoice hidden>' +
      '<header class="invoice__header"><div class="invoice__brand"><img src="' +
      escapeHTML(storeLogo) +
      '" alt="' +
      escapeHTML(storeName) +
      '"><div><strong>' +
      escapeHTML(storeName) +
      '</strong><span>فروشگاه اینترنتی پوشاک</span></div></div><div class="invoice__identity"><span>فاکتور فروش</span><strong>#' +
      escapeHTML(order.id) +
      "</strong><small>تاریخ صدور: " +
      dateText(order.createdAt) +
      "</small></div></header>" +
      '<div class="invoice__rule"></div><div class="invoice__parties"><section><h2>فروشنده</h2><strong>فروشگاه اینترنتی ' +
      escapeHTML(storeName) +
      "</strong><p>فروش آنلاین پوشاک</p></section><section><h2>خریدار</h2><strong>" +
      escapeHTML(user.fullName || address.fullName || "—") +
      "</strong><p>شماره تماس: " +
      escapeHTML(user.phone || address.phone || "—") +
      "</p><p>" +
      escapeHTML(addressText || "—") +
      "</p><p>کد پستی: " +
      escapeHTML(address.postalCode || "—") +
      "</p></section></div>" +
      '<div class="invoice__table-wrap"><table class="invoice__table"><thead><tr><th>ردیف</th><th>شرح کالا</th><th>تعداد</th><th>قیمت واحد</th><th>مبلغ کل</th></tr></thead><tbody>' +
      (rows ||
        '<tr><td colspan="5">کالایی در این سفارش ثبت نشده است.</td></tr>') +
      "</tbody></table></div>" +
      '<div class="invoice__totals"><div><span>جمع اقلام</span><strong>' +
      money(subtotal) +
      "</strong></div><div><span>هزینه ارسال</span><strong>" +
      (shipping ? money(shipping) : "رایگان") +
      "</strong></div>" +
      (discount
        ? "<div><span>" +
          discountLabel +
          "</span><strong>− " +
          money(discount) +
          "</strong></div>"
        : "") +
      '<div class="invoice__grand-total"><span>مبلغ نهایی</span><strong>' +
      money(total) +
      "</strong></div></div>" +
      '<div class="invoice__payment"><div class="invoice__payment-item"><span>روش پرداخت</span><strong>' +
      escapeHTML(order.paymentMethod || "پرداخت در محل") +
      '</strong></div><div class="invoice__payment-item"><span>وضعیت پرداخت</span><strong>' +
      escapeHTML(paymentStatus(order)) +
      "</strong></div></div>" +
      '<footer class="invoice__footer"><strong>از خرید شما سپاسگزاریم.</strong><span>این فاکتور بر اساس اطلاعات ثبت‌شده سفارش صادر شده است.</span></footer>' +
      "</section>"
    );
  }

  function setupOrderDetail() {
    var root = document.querySelector("[data-user-order-detail]");
    if (!root) return;
    var id = new URLSearchParams(location.search).get("id");
    var order =
      window.AynimOrders && id ? window.AynimOrders.getById(id) : null;
    if (!order || order.userId !== user.id) {
      root.innerHTML =
        '<nav class="breadcrumb"><ol><li><a href="index.html">داشبورد</a></li><li><a href="orders.html">سفارش‌ها</a></li><li>جزئیات</li></ol></nav><section class="card"><div class="card__body"><h1 class="card__title">سفارش پیدا نشد</h1><p>این سفارش در حساب کاربری شما وجود ندارد.</p><a class="btn btn--primary btn--sm" href="orders.html">بازگشت به سفارش‌ها</a></div></section>';
      return;
    }
    var address = order.address || {};
    var rows = (order.items || [])
      .map(function (item) {
        return (
          '<tr><td><div class="table__product"><a href="../pages/product/index.html?id=' +
          encodeURIComponent(item.productId) +
          '"><img class="table__thumb" src="' +
          escapeHTML(
            item.imageData || "../assets/images/" + (item.image || ""),
          ) +
          '" alt=""></a><div><a class="table__cell--bold" href="../pages/product/index.html?id=' +
          encodeURIComponent(item.productId) +
          '">' +
          escapeHTML(item.title) +
          '</a><div class="table__cell--muted">رنگ: ' +
          escapeHTML(item.color) +
          " — سایز: " +
          escapeHTML(item.size) +
          "</div></div></div></td><td>" +
          numberFormat.format(item.quantity) +
          '</td><td class="table__cell--bold">' +
          money(item.price * item.quantity) +
          "</td></tr>"
        );
      })
      .join("");
    root.innerHTML =
      '<nav class="breadcrumb"><ol><li><a href="index.html">داشبورد</a></li><li><a href="orders.html">سفارش‌های من</a></li><li>#' +
      escapeHTML(order.id) +
      "</li></ol></nav>" +
      '<div class="user-head"><div><h1 class="user-head__title">سفارش #' +
      escapeHTML(order.id) +
      '</h1><p class="user-head__desc">ثبت شده در ' +
      dateText(order.createdAt) +
      '</p></div><div class="user-head__actions">' +
      statusBadge(order.status) +
      "</div></div>" +
      '<section class="card" style="margin-bottom:1rem"><div class="card__head"><h2 class="card__title">اقلام سفارش</h2></div><div class="table-wrap"><table class="table"><thead><tr><th>محصول</th><th>تعداد</th><th>قیمت</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="3">موردی ثبت نشده است.</td></tr>') +
      "</tbody></table></div></section>" +
      '<section class="card" style="margin-bottom:1rem"><div class="card__head"><h2 class="card__title">آدرس تحویل</h2></div><div class="card__body"><p>' +
      escapeHTML(address.fullName) +
      "<br>" +
      escapeHTML(address.phone) +
      "<br>" +
      escapeHTML(address.province) +
      "، " +
      escapeHTML(address.city) +
      "، " +
      escapeHTML(address.address) +
      "<br>کد پستی: " +
      escapeHTML(address.postalCode) +
      "</p></div></section>" +
      '<section class="card"><div class="card__head"><h2 class="card__title">خلاصه سفارش</h2></div><div class="card__body"><dl class="info-grid"><div><dt>مبلغ محصولات</dt><dd>' +
      money(order.subtotal) +
      "</dd></div><div><dt>هزینه ارسال</dt><dd>" +
      (Number(order.shipping) ? money(order.shipping) : "رایگان") +
      "</dd></div>" +
      (Number(order.discountAmount || order.discount) || 0
        ? "<div><dt>" +
          (order.coupon && order.coupon.code
            ? "کد تخفیف (" + escapeHTML(order.coupon.code) + ")"
            : "تخفیف") +
          "</dt><dd>− " +
          money(order.discountAmount || order.discount) +
          "</dd></div>"
        : "") +
      '<div class=\"info-grid__payment\"><dt>روش پرداخت</dt><dd><span class=\"payment-method\"><i class=\"ri-wallet-3-line\" aria-hidden=\"true\"></i><span>' +
      escapeHTML(order.paymentMethod || "پرداخت در محل") +
      "</span></span></dd></div><div><dt>وضعیت سفارش</dt><dd>" +
      escapeHTML(order.status) +
      "</dd></div><div><dt>وضعیت پرداخت</dt><dd>" +
      escapeHTML(paymentStatus(order)) +
      "</dd></div><div><dt>مبلغ نهایی</dt><dd>" +
      money(order.total) +
      '</dd></div></dl><div class="form-actions"><button type="button" class="btn btn--outline" data-print-user-invoice><i class="ri-printer-line"></i> چاپ فاکتور</button><button type="button" class="btn btn--primary" data-reorder-order><i class="ri-refresh-line"></i> خرید مجدد اقلام این سفارش</button></div></div></section>';
    root.insertAdjacentHTML(
      "beforeend",
      userInvoiceMarkup(order, address, user),
    );
    root
      .querySelector("[data-print-user-invoice]")
      ?.addEventListener("click", function () {
        window.print();
      });
    var reorderButton = root.querySelector("[data-reorder-order]");
    reorderButton?.addEventListener("click", function () {
      var added = 0;
      (order.items || []).forEach(function (item) {
        if (!item.productId) return;
        if (
          window.AynimCart.addItem({
            id: String(item.productId),
            color: String(item.color || "مشکی"),
            size: String(item.size || "M"),
            quantity: Number(item.quantity) || 1,
          })
        )
          added += 1;
      });
      if (added) window.location.href = "../pages/cart.html";
      else
        showMessage(
          "اقلام این سفارش برای افزودن دوباره در دسترس نیستند.",
          "error",
        );
    });
  }

  function init() {
    user = window.AynimAuth && window.AynimAuth.getCurrentUser();
    if (!user || user.role !== "customer") return;
    setupDashboard();
    setupOrdersAndTransactions();
    setupProfile();
    setupSecurity();
    setupSettings();
    setupAddresses();
    setupOrderDetail();
    window.addEventListener("aynim:orders-updated", function () {
      setupDashboard();
      setupOrdersAndTransactions();
    });
    window.addEventListener("storage", function (event) {
      if (event.key === "aynim-orders-v1") {
        setupDashboard();
        setupOrdersAndTransactions();
      }
      if (event.key === "aynim-users-v1") {
        user = window.AynimAuth.getCurrentUser();
        if (!user || user.role !== "customer")
          window.location.href = "../pages/login.html";
      }
    });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
