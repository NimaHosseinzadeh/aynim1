(function () {
  "use strict";

  var KEY = "aynim-banners-v1";
  var digits = function (value) {
    return String(value || "")
      .replace(/[۰-۹]/g, function (d) {
        return String("۰۱۲۳۴۵۶۷۸۹".indexOf(d));
      })
      .replace(/[٠-٩]/g, function (d) {
        return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));
      });
  };
  function read() {
    try {
      var values = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(values) ? values : [];
    } catch (error) {
      return [];
    }
  }
  function todayJalali() {
    var parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    var data = {};
    parts.forEach(function (part) {
      if (part.type !== "literal") data[part.type] = digits(part.value);
    });
    return [data.year, data.month, data.day].join("/");
  }
  function dateValue(value) {
    var normalized = digits(value).trim().replace(/[-.]/g, "/");
    var match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
    if (!match) return "";
    return (
      match[1] +
      "/" +
      match[2].padStart(2, "0") +
      "/" +
      match[3].padStart(2, "0")
    );
  }
  function isActive(item) {
    if (item.status !== "فعال") return false;
    var today = todayJalali();
    var from = dateValue(item.from);
    var to = dateValue(item.to);
    if (from && today < from) return false;
    if (to && today > to) return false;
    return true;
  }
  function safeHref(value) {
    if (!value) return "";
    try {
      var url = new URL(value, location.href);
      if (!["http:", "https:"].includes(url.protocol)) return "";
      return url.href;
    } catch (error) {
      return "";
    }
  }
  function imageSource(value) {
    if (!value) return "";
    if (/^data:image\//i.test(value)) return value;
    if (/^https?:\/\//i.test(value)) return value;
    return new URL(value.replace(/^\.\.\//, ""), location.href).href;
  }
  function makeBanner(item, className) {
    var node = document.createElement(item.link ? "a" : "div");
    node.className = "aynim-store-banner " + className;
    node.setAttribute("dir", "rtl");
    if (item.link) {
      node.href = safeHref(item.link) || "#";
      if (node.getAttribute("href") === "#") node.removeAttribute("href");
    }
    if (item.type === "image" || item.type === "home") {
      var src = imageSource(item.image);
      if (src) {
        var image = document.createElement("img");
        image.src = src;
        image.alt = item.title || "بنر فروشگاه آینیم";
        node.appendChild(image);
      }
      if (item.title) {
        var caption = document.createElement("span");
        caption.className = "aynim-store-banner__caption";
        caption.textContent = item.title;
        node.appendChild(caption);
      }
    } else {
      var text = document.createElement("span");
      text.textContent = item.title;
      node.appendChild(text);
      if (item.link) {
        var action = document.createElement("span");
        action.className = "aynim-store-banner__action";
        action.textContent = "مشاهده";
        node.appendChild(action);
      }
    }
    return node;
  }
  function render() {
    document.querySelectorAll(".aynim-store-banner").forEach(function (node) {
      node.remove();
    });
    var banners = read().filter(isActive);
    var header = document.querySelector(".header, header.header");
    var main = document.querySelector("main");
    if (!header) return;

    var notice = banners.find(function (item) {
      return item.type === "notice";
    });
    if (notice) {
      var theme =
        notice.theme === "سبز (موفقیت)"
          ? "theme-green"
          : notice.theme === "نارنجی (هشدار)"
            ? "theme-orange"
            : "theme-purple";
      header.after(makeBanner(notice, "aynim-store-banner--notice " + theme));
    }

    var homePage =
      location.pathname.endsWith("/index.html") ||
      location.pathname.endsWith("/");
    var selected = banners.filter(function (item) {
      return item.type === "image" || (item.type === "home" && homePage);
    });
    if (main && selected.length) {
      selected.slice(0, 2).forEach(function (item, index) {
        var banner = makeBanner(item, "aynim-store-banner--image");
        if (index === 0 && notice) main.before(banner);
        else main.before(banner);
      });
    }
  }
  var style = document.createElement("style");
  style.textContent =
    ".aynim-store-banner{position:relative;display:flex;align-items:center;justify-content:center;gap:.8rem;margin:0 auto 1rem;overflow:hidden;text-decoration:none}.aynim-store-banner--notice{width:100%;padding:.75rem 1rem;background:#7651bd;color:#fff;font-size:.88rem;text-align:center}.aynim-store-banner--notice.theme-green{background:#18845b}.aynim-store-banner--notice.theme-orange{background:#c66b24}.aynim-store-banner--notice.theme-purple{background:#7651bd}.aynim-store-banner__action{font-weight:700;text-decoration:underline}.aynim-store-banner--image{width:min(100% - 2rem,1200px);border-radius:1rem;min-height:4rem;background:#f4f0fa}.aynim-store-banner--image img{display:block;width:100%;max-height:300px;object-fit:cover}.aynim-store-banner__caption{position:absolute;inset:auto 0 0;padding:.75rem 1rem;background:linear-gradient(transparent,rgba(0,0,0,.62));color:#fff;font-weight:700}@media(max-width:600px){.aynim-store-banner--notice{font-size:.78rem}.aynim-store-banner--image{width:calc(100% - 1rem);border-radius:.65rem}}";
  document.head.appendChild(style);
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", render);
  else render();
  window.addEventListener("storage", function (event) {
    if (event.key === KEY) render();
  });
  window.addEventListener("aynim:banners-updated", render);
})();
