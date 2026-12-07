(function () {
  "use strict";

  document.documentElement.classList.add("has-js");

  function hideLoader() {
    document.body.classList.add("is-ready");
    var loader = document.querySelector(".page-loader");
    if (!loader) return;
    loader.classList.add("is-hidden");
    window.setTimeout(function () {
      loader.remove();
    }, 450);
  }

  if (document.readyState === "complete") hideLoader();
  else window.addEventListener("load", hideLoader, { once: true });

  var toastTimer;
  var invalidTimer;
  var invalidCooldown = false;

  function toast(message, type) {
    var oldToast = document.querySelector(".site-toast");
    if (oldToast) oldToast.remove();

    var element = document.createElement("div");
    element.className =
      "site-toast" + (type === "error" ? " site-toast--error" : "");
    element.setAttribute("role", type === "error" ? "alert" : "status");
    element.setAttribute("dir", "rtl");
    element.textContent = String(message || "عملیات انجام نشد.");
    document.body.appendChild(element);
    window.requestAnimationFrame(function () {
      element.classList.add("is-visible");
    });
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      element.classList.remove("is-visible");
      window.setTimeout(function () {
        element.remove();
      }, 250);
    }, 3000);
  }

  function openDialog(options) {
    options = options || {};
    return new Promise(function (resolve) {
      var overlay = document.createElement("div");
      overlay.className = "aynim-dialog-overlay";
      overlay.setAttribute("dir", "rtl");
      overlay.innerHTML =
        '<section class="aynim-dialog" role="dialog" aria-modal="true" aria-labelledby="aynim-dialog-title">' +
        '<h2 id="aynim-dialog-title"></h2><p class="aynim-dialog__message"></p>' +
        (options.input
          ? '<input class="aynim-dialog__input" type="text" autocomplete="off">'
          : "") +
        '<div class="aynim-dialog__actions"><button type="button" class="aynim-dialog__cancel">انصراف</button><button type="button" class="aynim-dialog__accept">تأیید</button></div>' +
        "</section>";
      document.body.appendChild(overlay);
      var title = overlay.querySelector("#aynim-dialog-title");
      var message = overlay.querySelector(".aynim-dialog__message");
      var input = overlay.querySelector(".aynim-dialog__input");
      var cancel = overlay.querySelector(".aynim-dialog__cancel");
      var accept = overlay.querySelector(".aynim-dialog__accept");
      title.textContent =
        options.title || (options.input ? "ثبت اطلاعات" : "تأیید عملیات");
      message.textContent = options.message || "";
      if (input) {
        input.value = options.value || "";
        input.placeholder = options.placeholder || "";
      }
      if (options.danger) accept.classList.add("aynim-dialog__accept--danger");

      var finished = false;
      function finish(value) {
        if (finished) return;
        finished = true;
        document.removeEventListener("keydown", onKeydown);
        overlay.remove();
        resolve(value);
      }
      function onKeydown(event) {
        if (event.key === "Escape") finish(options.input ? null : false);
        if (event.key === "Enter" && (event.target === input || !input)) {
          event.preventDefault();
          finish(options.input ? input.value.trim() : true);
        }
      }
      cancel.addEventListener("click", function () {
        finish(options.input ? null : false);
      });
      accept.addEventListener("click", function () {
        finish(options.input ? input.value.trim() : true);
      });
      overlay.addEventListener("click", function (event) {
        if (event.target === overlay) finish(options.input ? null : false);
      });
      document.addEventListener("keydown", onKeydown);
      window.requestAnimationFrame(function () {
        overlay.classList.add("is-visible");
        (input || accept).focus();
      });
    });
  }

  function confirm(message, options) {
    options = options || {};
    options.message = message;
    return openDialog(options);
  }

  function prompt(message, value, options) {
    options = options || {};
    options.message = message;
    options.value = value || "";
    options.input = true;
    return openDialog(options);
  }

  function validationMessage(field) {
    var validity = field.validity || {};
    if (validity.valueMissing) return "لطفاً این فیلد را تکمیل کنید.";
    if (validity.typeMismatch && field.type === "email")
      return "لطفاً یک نشانی ایمیل معتبر وارد کنید.";
    if (validity.typeMismatch && field.type === "url")
      return "لطفاً یک نشانی اینترنتی معتبر وارد کنید.";
    if (validity.patternMismatch) return "قالب اطلاعات واردشده معتبر نیست.";
    if (validity.tooShort)
      return "تعداد نویسه‌های واردشده کمتر از حد مجاز است.";
    if (validity.tooLong)
      return "تعداد نویسه‌های واردشده بیشتر از حد مجاز است.";
    if (validity.rangeUnderflow || validity.rangeOverflow)
      return "مقدار واردشده خارج از محدوده مجاز است.";
    if (validity.badInput || validity.stepMismatch)
      return "لطفاً مقدار معتبر وارد کنید.";
    return "اطلاعات واردشده را بررسی کنید.";
  }

  function prepareForms(scope) {
    (scope || document).querySelectorAll("form").forEach(function (form) {
      form.noValidate = true;
      form.setAttribute("novalidate", "");
    });
  }

  function showInvalidField(field) {
    if (invalidCooldown) return;
    invalidCooldown = true;
    toast(validationMessage(field), "error");
    if (field && typeof field.focus === "function") {
      window.setTimeout(function () {
        field.focus({ preventScroll: true });
      }, 0);
    }
    window.clearTimeout(invalidTimer);
    invalidTimer = window.setTimeout(function () {
      invalidCooldown = false;
    }, 650);
  }

  prepareForms(document);
  document.addEventListener("DOMContentLoaded", function () {
    prepareForms(document);
  });
  document.addEventListener(
    "invalid",
    function (event) {
      event.preventDefault();
      showInvalidField(event.target);
    },
    true,
  );
  document.addEventListener(
    "submit",
    function (event) {
      var form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      form.noValidate = true;
      var invalid = Array.from(
        form.querySelectorAll("input, select, textarea"),
      ).find(function (field) {
        return !field.disabled && field.willValidate && !field.validity.valid;
      });
      if (!invalid) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      showInvalidField(invalid);
    },
    true,
  );

  if (window.MutationObserver) {
    new MutationObserver(function (records) {
      records.forEach(function (record) {
        record.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          if (node.matches && node.matches("form"))
            prepareForms(node.parentNode || document);
          else if (node.querySelectorAll) prepareForms(node);
        });
      });
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  var style = document.createElement("style");
  style.textContent =
    ".aynim-dialog-overlay{position:fixed;inset:0;z-index:10000;background:rgba(20,16,32,.48);display:grid;place-items:center;padding:1rem;opacity:0;transition:opacity .18s ease}.aynim-dialog-overlay.is-visible{opacity:1}.aynim-dialog{width:min(100%,25rem);background:#fff;border-radius:1rem;padding:1.35rem;box-shadow:0 20px 70px rgba(0,0,0,.2);transform:translateY(8px);transition:transform .18s ease}.aynim-dialog-overlay.is-visible .aynim-dialog{transform:translateY(0)}.aynim-dialog h2{font-size:1.05rem;margin:0 0 .65rem;color:#211b31}.aynim-dialog__message{font-size:.9rem;line-height:1.9;color:#625c70;margin:0 0 1rem}.aynim-dialog__input{width:100%;height:2.7rem;border:1px solid #ded9e8;border-radius:.55rem;padding:0 .8rem;font:inherit;margin-bottom:1rem;outline:none}.aynim-dialog__input:focus{border-color:#7651bd;box-shadow:0 0 0 3px rgba(118,81,189,.12)}.aynim-dialog__actions{display:flex;justify-content:flex-end;gap:.6rem}.aynim-dialog__actions button{border:0;border-radius:.55rem;padding:.65rem 1rem;font:inherit;font-size:.85rem;cursor:pointer;background:#f0edf5;color:#514966}.aynim-dialog__accept{background:#7651bd!important;color:#fff!important}.aynim-dialog__accept--danger{background:#b42318!important}.site-toast{position:fixed;z-index:9999;inset-inline-start:1rem;bottom:1.25rem;max-width:min(28rem,calc(100% - 2rem));padding:.85rem 1.1rem;border-radius:.7rem;background:#251d36;color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.16);font-size:.88rem;line-height:1.7;opacity:0;transform:translateY(8px);transition:opacity .2s ease,transform .2s ease}.site-toast.is-visible{opacity:1;transform:translateY(0)}.site-toast--error{background:#a52a32;color:#fff}";
  document.head.appendChild(style);

  window.AynimUI = Object.freeze({
    toast: toast,
    confirm: confirm,
    prompt: prompt,
  });
})();
