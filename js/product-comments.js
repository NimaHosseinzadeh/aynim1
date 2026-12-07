(function () {
  "use strict";

  var KEY = "aynim-comments-v1";
  var params = new URLSearchParams(location.search);
  var productId = params.get("id");
  var product = (window.AYNIM_PRODUCTS || {})[productId];
  var content = document.querySelector("[data-product-content]");
  if (!product || !content) return;

  var style = document.createElement("style");
  style.textContent =
    ".product-reviews{margin:2rem 0}.product-reviews__grid{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(16rem,.7fr);gap:1.5rem}.product-review{padding:1rem 0;border-bottom:1px solid #eee}.product-review__head{display:flex;align-items:center;justify-content:space-between;gap:1rem}.product-review__name{font-weight:700}.product-review__date{font-size:.78rem;color:#888}.product-review__text{line-height:2;margin:.6rem 0;color:#555}.product-review__reply{padding:.75rem 1rem;background:#f7f4fb;border-radius:.65rem;color:#51416d;font-size:.86rem;line-height:1.9}.product-review-form{display:grid;gap:.8rem;padding:1rem;border:1px solid #eee;border-radius:.85rem}.product-review-form label{display:grid;gap:.4rem;font-size:.85rem}.product-review-form input,.product-review-form textarea{width:100%;border:1px solid #ddd;border-radius:.55rem;padding:.7rem;font:inherit}.product-review-form textarea{min-height:110px;resize:vertical}.product-reviews__empty{color:#777;padding:1rem 0}@media(max-width:700px){.product-reviews__grid{grid-template-columns:1fr}}";
  document.head.appendChild(style);

  var section = document.createElement("section");
  section.className = "section product-reviews";
  section.id = "product-reviews";
  section.innerHTML =
    '<h2 class="section__title">دیدگاه خریداران</h2><div class="product-reviews__grid"><div data-approved-reviews></div><div><form class="product-review-form" data-product-review-form><h3>ثبت دیدگاه</h3><label>نظر شما<textarea name="text" minlength="5" maxlength="1200" required placeholder="تجربه خود از این محصول را بنویسید"></textarea></label><button class="btn btn--primary" type="submit">ثبت دیدگاه</button><p data-review-auth-message></p></form></div></div>';
  var related = content
    .querySelector("[data-related-products]")
    ?.closest("section");
  if (related) related.before(section);
  else content.appendChild(section);
  var list = section.querySelector("[data-approved-reviews]");
  var form = section.querySelector("[data-product-review-form]");
  var authMessage = section.querySelector("[data-review-auth-message]");

  function read() {
    try {
      var values = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(values) ? values : [];
    } catch (error) {
      return [];
    }
  }
  function write(values) {
    localStorage.setItem(KEY, JSON.stringify(values));
    window.dispatchEvent(new CustomEvent("aynim:comments-updated"));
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
  function render() {
    var comments = read().filter(function (item) {
      return item.productId === product.id && item.status === "تایید شده";
    });
    list.innerHTML = comments.length
      ? comments
          .map(function (item) {
            return (
              '<article class="product-review"><div class="product-review__head"><span class="product-review__name">' +
              escape(item.name) +
              '</span><time class="product-review__date">' +
              escape(item.date) +
              '</time></div><p class="product-review__text">' +
              escape(item.text) +
              "</p>" +
              (item.reply
                ? '<p class="product-review__reply">پاسخ فروشگاه: ' +
                  escape(item.reply) +
                  "</p>"
                : "") +
              "</article>"
            );
          })
          .join("")
      : '<p class="product-reviews__empty">هنوز دیدگاهی برای این محصول ثبت نشده است.</p>';
  }

  var currentUser = window.AynimAuth && window.AynimAuth.getCurrentUser();
  if (!currentUser || currentUser.role !== "customer") {
    var link = document.createElement("a");
    link.className = "btn btn--outline";
    link.href = "../login.html";
    link.textContent = "برای ثبت دیدگاه وارد حساب شوید";
    form.replaceWith(link);
  } else {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) return;
      var text = form.elements.text.value.trim();
      if (text.length < 5) {
        if (window.AynimUI)
          window.AynimUI.toast("متن دیدگاه باید حداقل ۵ نویسه باشد.", "error");
        return;
      }
      var comments = read();
      comments.unshift({
        id:
          "comment-" +
          Date.now().toString(36) +
          "-" +
          Math.random().toString(36).slice(2, 7),
        userId: currentUser.id,
        name: currentUser.fullName,
        productId: product.id,
        product: product.title,
        date: new Date().toLocaleDateString("fa-IR"),
        text: text,
        status: "در انتظار تایید",
        reply: "",
      });
      try {
        write(comments);
        form.reset();
        if (window.AynimUI)
          window.AynimUI.toast("دیدگاه شما پس از بررسی نمایش داده می‌شود.");
      } catch (error) {
        if (window.AynimUI)
          window.AynimUI.toast(
            "ثبت دیدگاه انجام نشد. فضای ذخیره‌سازی را بررسی کنید.",
            "error",
          );
      }
    });
  }
  render();
  window.addEventListener("storage", function (event) {
    if (event.key === KEY) render();
  });
  window.addEventListener("aynim:comments-updated", render);
})();
