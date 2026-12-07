(function () {
  "use strict";

  var form = document.querySelector("[data-product-discount-form]");
  var select = document.querySelector("[data-discount-product]");
  var percentInput = document.querySelector("[data-discount-percent]");
  var list = document.querySelector("[data-discount-list]");
  if (!form || !select || !list || !window.AynimProductStore) return;

  var money = new Intl.NumberFormat("fa-IR");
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

  function renderOptions() {
    var products = window.AynimProductStore.getProducts();
    var current = select.value;
    select.innerHTML =
      '<option value="">انتخاب محصول</option>' +
      products
        .map(function (product) {
          return (
            '<option value="' +
            escapeHTML(product.id) +
            '">' +
            escapeHTML(product.title) +
            "</option>"
          );
        })
        .join("");
    if (
      products.some(function (product) {
        return product.id === current;
      })
    )
      select.value = current;
  }

  function renderList() {
    window.AynimProductStore.sync();
    var products = window.AynimProductStore.getProducts();
    var records = window.AynimProductStore.getDiscounts();
    var active = records.filter(function (record) {
      return record.active;
    });
    list.innerHTML = active.length
      ? active
          .map(function (record) {
            var product = products.find(function (item) {
              return item.id === record.productId;
            });
            if (!product) return "";
            return (
              "<tr>" +
              '<td><div class="product-cell"><img class="product-cell__img" src="' +
              escapeHTML(
                product.imageData ||
                  "../assets/images/" +
                    encodeURIComponent(
                      product.image || "aynim-high-resolution-logo.png",
                    ),
              ) +
              '" alt=""><div><div class="product-cell__name">' +
              escapeHTML(product.title) +
              '</div><div class="product-cell__code">کد: ' +
              escapeHTML(product.code || "—") +
              "</div></div></div></td>" +
              "<td>" +
              money.format(record.percent) +
              "٪</td>" +
              "<td>" +
              money.format(record.basePrice) +
              " تومان</td>" +
              '<td class="table__cell--bold">' +
              money.format(product.price) +
              " تومان</td>" +
              '<td><span class="badge badge--active">فعال</span></td>' +
              '<td><button class="btn btn--icon" type="button" data-remove-discount="' +
              escapeHTML(record.productId) +
              '" title="حذف تخفیف"><i class="ri-delete-bin-line"></i></button></td>' +
              "</tr>"
            );
          })
          .filter(Boolean)
          .join("")
      : '<tr><td class="admin-empty" colspan="6">برای محصولی تخفیف ثبت نشده است.</td></tr>';
  }

  select.addEventListener("change", function () {
    var record = window.AynimProductStore.getDiscounts().find(function (item) {
      return item.productId === select.value && item.active;
    });
    if (percentInput) percentInput.value = record ? record.percent : "";
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var productId = select.value;
    var percent = Number(
      String(percentInput.value).replace(/[۰-۹٠-٩]/g, function (d) {
        return String(
          d >= "٠" && d <= "٩"
            ? "٠١٢٣٤٥٦٧٨٩".indexOf(d)
            : "۰۱۲۳۴۵۶۷۸۹".indexOf(d),
        );
      }),
    );
    try {
      window.AynimProductStore.setDiscount(productId, percent);
      renderOptions();
      renderList();
      if (window.AynimUI) window.AynimUI.toast("تخفیف محصول ذخیره شد.");
      form.reset();
    } catch (error) {
      if (window.AynimUI)
        window.AynimUI.toast(
          error.message || "ذخیره تخفیف انجام نشد.",
          "error",
        );
    }
  });

  list.addEventListener("click", async function (event) {
    var button = event.target.closest("[data-remove-discount]");
    if (!button) return;
    var approved = window.AynimUI
      ? await window.AynimUI.confirm("تخفیف این محصول حذف شود؟", {
          title: "حذف تخفیف",
          danger: true,
        })
      : false;
    if (!approved) return;
    window.AynimProductStore.removeDiscount(button.dataset.removeDiscount);
    renderOptions();
    renderList();
    if (window.AynimUI) window.AynimUI.toast("تخفیف محصول حذف شد.");
  });

  window.addEventListener("storage", function (event) {
    if (
      [
        "aynim-admin-products-v1",
        "aynim-product-overrides-v1",
        "aynim-deleted-product-ids-v1",
        "aynim-product-discounts-v1",
      ].includes(event.key)
    ) {
      renderOptions();
      renderList();
    }
  });
  window.addEventListener("aynim:discounts-updated", function () {
    renderOptions();
    renderList();
  });
  window.addEventListener("aynim:products-updated", function () {
    renderOptions();
    renderList();
  });
  renderOptions();
  renderList();
})();
