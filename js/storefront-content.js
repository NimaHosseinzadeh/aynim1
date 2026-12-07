(function () {
  "use strict";
  var KEY = "aynim-articles-v1";
  function read() {
    try {
      var list = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }
  function esc(value) {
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
  function image(value) {
    if (!value) return "../assets/images/m1.jpg";
    if (/^(data:image\/|https?:\/\/)/i.test(value)) return value;
    return "../assets/images/" + encodeURIComponent(value.split("/").pop());
  }
  function renderBlog() {
    var grid = document.querySelector(".blog-grid");
    if (!grid) return;
    var items = read().filter(function (item) {
      return item.adminManaged && item.status === "منتشرشده";
    });
    grid.querySelectorAll("[data-admin-article]").forEach(function (card) {
      if (
        !items.some(function (item) {
          return item.id === card.dataset.adminArticle;
        })
      )
        card.remove();
    });
    items.forEach(function (item) {
      var card = grid.querySelector(
        '[data-admin-article="' + CSS.escape(item.id) + '"]',
      );
      if (!card) {
        card = document.createElement("article");
        card.className = "post";
        card.dataset.adminArticle = item.id;
        card.innerHTML =
          '<img alt=""><h3 class="post__title"></h3><time class="post__date"></time><a class="post__more">ادامه مطلب</a>';
        grid.prepend(card);
      }
      card.querySelector("img").src = image(item.image);
      card.querySelector("img").alt = item.title || "";
      card.querySelector(".post__title").textContent = item.title || "";
      card.querySelector(".post__date").textContent = item.dateText || "";
      card.querySelector(".post__more").href =
        "article.html?id=" + encodeURIComponent(item.id);
    });
  }
  function renderArticle() {
    var article = document.querySelector(".article");
    var id = new URLSearchParams(location.search).get("id");
    if (!article || !id) return;
    var item = read().find(function (entry) {
      return (
        entry.id === id && entry.adminManaged && entry.status === "منتشرشده"
      );
    });
    if (!item) return;
    var text = String(item.body || "").trim();
    var body = text
      .split(/\n{2,}/)
      .map(function (paragraph) {
        return "<p>" + esc(paragraph).replace(/\n/g, "<br>") + "</p>";
      })
      .join("");
    article.innerHTML =
      '<header class="article__head"><a href="blog.html" class="article__tag">' +
      esc(item.category || "مد و استایل") +
      '</a><h1 class="article__title">' +
      esc(item.title) +
      '</h1><ul class="article__meta"><li><i class="ri-user-line"></i> ' +
      esc(item.author || "تیم آینیم") +
      '</li><li><i class="ri-calendar-line"></i> ' +
      esc(item.dateText || "") +
      "</li></ul></header>" +
      '<img class="article__cover" src="' +
      esc(image(item.image)) +
      '" alt="' +
      esc(item.title) +
      '"><div class="article__body">' +
      (item.excerpt
        ? "<p><strong>" + esc(item.excerpt) + "</strong></p>"
        : "") +
      (body || "<p>متن این مقاله در دسترس نیست.</p>") +
      "</div>";
    document.title = item.title + " | Aynim";
    var crumb = document.querySelector('.breadcrumb li[aria-current="page"]');
    if (crumb) crumb.textContent = item.title;
  }
  function render() {
    renderBlog();
    renderArticle();
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", render);
  else render();
  window.addEventListener("storage", function (event) {
    if (event.key === KEY) render();
  });
})();
