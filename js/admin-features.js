(function () {
  "use strict";

  var KEYS = {
    categories: "aynim-categories-v1",
    articles: "aynim-articles-v1",
    comments: "aynim-comments-v1",
    banners: "aynim-banners-v1",
    settings: "aynim-store-settings-v1",
  };
  var $ = function (selector, root) {
    return (root || document).querySelector(selector);
  };
  var format = new Intl.NumberFormat("fa-IR");

  function read(key, fallback) {
    try {
      var value = JSON.parse(localStorage.getItem(key) || "null");
      return value == null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }
  function write(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }
  function notify(message, type) {
    if (window.AynimUI) window.AynimUI.toast(message, type || "success");
  }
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
  function id(prefix) {
    return (
      prefix +
      "-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 7)
    );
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

  function productList() {
    if (window.AynimProductStore) return window.AynimProductStore.getProducts();
    return [];
  }

  function setupProductCategoryOptions() {
    var select = $("#category");
    if (!select) return;
    if (window.AynimCategories) {
      window.AynimCategories.populateSelect(select, {
        placeholder: "انتخاب دسته‌بندی…",
      });
    }
  }

  function setupCategories() {
    var tree = $(".cat-tree");
    if (!tree || !window.AynimCategories) return;
    var addButton =
      $(".admin-head__actions [data-category-add]") ||
      $(".admin-head__actions .btn");
    if (addButton && addButton.dataset.categoryBound !== "true") {
      addButton.dataset.categoryAdd = "true";
      addButton.dataset.categoryBound = "true";
      addButton.addEventListener("click", async function (event) {
        event.preventDefault();
        var name = window.AynimUI
          ? await window.AynimUI.prompt("نام دسته‌بندی را وارد کنید.", "", {
              title: "افزودن دسته‌بندی",
              placeholder: "مثلاً لباس راحتی",
            })
          : window.prompt("نام دسته‌بندی را وارد کنید.");
        if (!name) return;
        var result = window.AynimCategories.add(name);
        if (!result.ok) return notify(result.message, "error");
        notify("دسته‌بندی اضافه شد.");
      });
    }

    function render() {
      var categories = window.AynimCategories.getAll();
      var products = productList();
      tree.replaceChildren();
      categories.forEach(function (category) {
        var count = products.filter(function (product) {
          return (
            window.AynimCategories.normalize(product.category) ===
            window.AynimCategories.normalize(category.name)
          );
        }).length;
        var row = document.createElement("div");
        row.className = "cat-item";
        row.innerHTML =
          '<span class="cat-item__icon"><i class="ri-price-tag-3-line"></i></span>' +
          '<span class="cat-item__name"></span><span class="cat-item__count"></span>' +
          '<div class="cat-item__actions"><button class="btn btn--icon" type="button" data-edit-category="' +
          escapeHTML(category.id) +
          '" title="ویرایش دسته‌بندی" aria-label="ویرایش دسته‌بندی"><i class="ri-edit-line"></i></button>' +
          '<button class="btn btn--icon" type="button" data-delete-category="' +
          escapeHTML(category.id) +
          '" title="حذف دسته‌بندی" aria-label="حذف دسته‌بندی"><i class="ri-delete-bin-line"></i></button></div>';
        row.querySelector(".cat-item__name").textContent = category.name;
        row.querySelector(".cat-item__count").textContent =
          format.format(count) + " محصول";
        tree.appendChild(row);
      });
      if (!categories.length)
        tree.innerHTML =
          '<p class="admin-empty">هنوز دسته‌بندی‌ای ثبت نشده است.</p>';
      setupProductCategoryOptions();
    }

    if (tree.dataset.categoryBound !== "true") {
      tree.dataset.categoryBound = "true";
      tree.addEventListener("click", async function (event) {
        var edit = event.target.closest("[data-edit-category]");
        var remove = event.target.closest("[data-delete-category]");
        if (edit) {
          var item = window.AynimCategories.getAll().find(function (entry) {
            return entry.id === edit.dataset.editCategory;
          });
          if (!item) return;
          var nextName = window.AynimUI
            ? await window.AynimUI.prompt(
                "نام جدید دسته‌بندی را وارد کنید.",
                item.name,
                { title: "ویرایش دسته‌بندی", placeholder: "نام دسته‌بندی" },
              )
            : window.prompt("نام جدید دسته‌بندی را وارد کنید.", item.name);
          if (!nextName) return;
          var renamed = window.AynimCategories.rename(item.id, nextName);
          if (!renamed.ok) return notify(renamed.message, "error");
          if (!renamed.unchanged)
            notify("دسته‌بندی و محصولات مرتبط به‌روزرسانی شدند.");
        }
        if (remove) {
          var approved = window.AynimUI
            ? await window.AynimUI.confirm("این دسته‌بندی حذف شود؟", {
                title: "حذف دسته‌بندی",
                danger: true,
              })
            : window.confirm("این دسته‌بندی حذف شود؟");
          if (!approved) return;
          var deleted = window.AynimCategories.remove(
            remove.dataset.deleteCategory,
          );
          if (!deleted.ok) return notify(deleted.message, "error");
          notify("دسته‌بندی حذف شد.");
        }
      });
    }

    window.addEventListener("aynim:categories-updated", render);
    render();
  }

  function defaultArticlesFromDOM(tbody) {
    return Array.from(tbody.querySelectorAll("tr"))
      .map(function (row) {
        var cells = row.querySelectorAll("td");
        if (cells.length < 5) return null;
        return {
          id: id("article"),
          title: cells[0].textContent.trim(),
          category: cells[1].textContent.trim(),
          author: cells[2].textContent.trim(),
          dateText: cells[3].textContent.trim(),
          status: cells[4].textContent.trim(),
          excerpt: "",
          body: "",
          image: "",
        };
      })
      .filter(Boolean);
  }

  function getArticles(tbody) {
    var articles = read(KEYS.articles, null);
    if (!Array.isArray(articles)) {
      articles = tbody ? defaultArticlesFromDOM(tbody) : [];
      write(KEYS.articles, articles);
    }
    return articles;
  }

  function setupArticlesList() {
    var tbody = $("tbody", $(".table"));
    if (!tbody || !location.pathname.endsWith("/articles.html")) return;
    tbody.dataset.adminArticles = "true";
    var search = $(".admin-search input");
    var category = $(".admin-toolbar select");
    if (search) search.dataset.articlesSearch = "true";
    if (category) category.dataset.articlesCategory = "true";

    var articles = getArticles(tbody);
    function render() {
      var query = (search?.value || "").trim().toLocaleLowerCase("fa");
      var selected = category?.value || "";
      var filtered = articles.filter(function (article) {
        return (
          article.title.toLocaleLowerCase("fa").includes(query) &&
          (!selected ||
            selected === "همه دسته‌ها" ||
            article.category === selected)
        );
      });
      tbody.innerHTML = filtered.length
        ? filtered
            .map(function (article) {
              var published = article.status === "منتشرشده";
              return (
                '<tr><td class="table__cell--bold">' +
                escapeHTML(article.title) +
                "</td><td>" +
                escapeHTML(article.category) +
                "</td>" +
                "<td>" +
                escapeHTML(article.author || "تیم آینیم") +
                '</td><td class="table__cell--muted">' +
                escapeHTML(article.dateText || "—") +
                "</td>" +
                '<td><span class="badge ' +
                (published ? "badge--active" : "badge--inactive") +
                '">' +
                escapeHTML(article.status) +
                "</span></td>" +
                '<td><div class="table__actions"><a class="btn btn--icon" href="article-add.html?id=' +
                encodeURIComponent(article.id) +
                '" title="ویرایش"><i class="ri-edit-line"></i></a>' +
                '<button class="btn btn--icon" type="button" data-delete-article="' +
                escapeHTML(article.id) +
                '" title="حذف"><i class="ri-delete-bin-line"></i></button></div></td></tr>'
              );
            })
            .join("")
        : '<tr><td colspan="6" class="admin-empty">مقاله‌ای پیدا نشد.</td></tr>';
    }
    search?.addEventListener("input", render);
    category?.addEventListener("change", render);
    $(".admin-search")?.addEventListener("submit", function (event) {
      event.preventDefault();
    });
    tbody.addEventListener("click", async function (event) {
      var button = event.target.closest("[data-delete-article]");
      if (!button) return;
      var approved = window.AynimUI
        ? await window.AynimUI.confirm("این مقاله حذف شود؟", {
            title: "حذف مقاله",
            danger: true,
          })
        : false;
      if (!approved) return;
      articles = articles.filter(function (item) {
        return item.id !== button.dataset.deleteArticle;
      });
      write(KEYS.articles, articles);
      render();
      notify("مقاله حذف شد.");
    });
    render();
  }

  function setupArticleForm() {
    var form = $("form");
    if (!form || !$("#a-title")) return;
    var articles = getArticles();
    var articleId = new URLSearchParams(location.search).get("id");
    var existing = articles.find(function (item) {
      return item.id === articleId;
    });
    if (existing) {
      $("#a-title").value = existing.title || "";
      $("#a-cat").value = existing.category || "مد و استایل";
      $("#a-status").value = existing.status || "پیش‌نویس";
      $("#a-excerpt").value = existing.excerpt || "";
      $("#a-body").value = existing.body || "";
      var head = $(".admin-head__title");
      if (head) head.textContent = "ویرایش مقاله";
    }
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var title = $("#a-title").value.trim();
      var category = $("#a-cat").value;
      var body = $("#a-body").value.trim();
      if (!title || !body || !category || category === "انتخاب کنید…")
        return notify("عنوان، دسته‌بندی و متن مقاله را کامل کنید.", "error");
      var image = existing?.image || "";
      var file = $('input[type="file"]', form)?.files?.[0];
      if (file) {
        try {
          image = await readImage(file);
        } catch (error) {
          return notify(error.message, "error");
        }
      }
      var next = {
        id: existing ? existing.id : id("article"),
        title: title,
        category: category,
        author: existing?.author || "تیم آینیم",
        dateText: new Date().toLocaleDateString("fa-IR"),
        status: $("#a-status").value,
        excerpt: $("#a-excerpt").value.trim(),
        body: body,
        image: image,
        adminManaged: true,
      };
      if (existing)
        articles = articles.map(function (item) {
          return item.id === existing.id ? next : item;
        });
      else articles.unshift(next);
      try {
        write(KEYS.articles, articles);
      } catch (error) {
        return notify(
          "ذخیره مقاله انجام نشد. حجم تصویر را کمتر کنید یا فضای ذخیره‌سازی مرورگر را بررسی کنید.",
          "error",
        );
      }
      window.dispatchEvent(new CustomEvent("aynim:articles-updated"));
      notify("مقاله ذخیره شد.");
      window.location.href = "articles.html";
    });
  }

  function defaultCommentsFromDOM(root) {
    return Array.from(root.querySelectorAll(".comment")).map(function (node) {
      return {
        id: id("comment"),
        name: $(".comment__name", node)?.textContent.trim() || "مشتری",
        date: $(".comment__meta", node)?.textContent.trim() || "",
        text: $(".comment__body", node)?.textContent.trim() || "",
        product: $(".comment__product", node)?.textContent.trim() || "",
        status: $(".badge", node)?.textContent.trim() || "در انتظار تایید",
        reply: "",
      };
    });
  }

  function setupComments() {
    var root = $("[data-admin-comment-list]");
    if (!root) return;
    var comments = read(KEYS.comments, []);
    if (!Array.isArray(comments)) comments = [];
    comments = comments.filter(function (item) {
      return item && item.id && item.userId && item.productId;
    });
    write(KEYS.comments, comments);
    var filter =
      $(".admin-toolbar select[data-comments-filter]") ||
      $(".admin-toolbar select");
    var pagination = $(".pagination");
    if (pagination) pagination.remove();

    function render() {
      var value = filter?.value || "همه";
      var filtered = comments.filter(function (item) {
        var status =
          item.deleted || item.status === "حذف شده" ? "حذف شده" : item.status;
        return (
          value === "همه" ||
          status === value ||
          (value.indexOf("در انتظار") === 0 && status === "در انتظار تایید")
        );
      });
      root.replaceChildren();
      filtered.forEach(function (item) {
        var isDeleted = Boolean(item.deleted || item.status === "حذف شده");
        var approved = item.status === "تایید شده" && !isDeleted;
        var pending = item.status === "در انتظار تایید";
        var article = document.createElement("article");
        article.className = "comment";
        article.innerHTML =
          '<header class="comment__head"><div class="comment__user"><span class="comment__avatar"></span><div><div class="comment__name"></div><div class="comment__meta"></div></div></div><span class="badge"></span></header>' +
          '<p class="comment__body"></p><span class="comment__product"></span>' +
          '<p class="comment__reply" hidden></p><div class="comment__actions"></div>';
        $(".comment__avatar", article).textContent = item.name.trim().charAt(0);
        $(".comment__name", article).textContent = item.name;
        $(".comment__meta", article).textContent = item.date;
        $(".badge", article).textContent = isDeleted ? "حذف شده" : item.status;
        $(".badge", article).classList.add(
          approved
            ? "badge--active"
            : pending
              ? "badge--pending"
              : "badge--inactive",
        );
        $(".comment__body", article).textContent = item.text;
        $(".comment__product", article).textContent = item.product;
        var reply = $(".comment__reply", article);
        if (item.reply) {
          reply.hidden = false;
          reply.textContent = "پاسخ فروشگاه: " + item.reply;
        }
        var actions = $(".comment__actions", article);
        if (isDeleted) {
          actions.insertAdjacentHTML(
            "beforeend",
            '<button class="btn btn--success btn--sm" type="button" data-comment-restore="' +
              escapeHTML(item.id) +
              '">بازیابی</button><button class="btn btn--danger btn--sm" type="button" data-comment-permanent-delete="' +
              escapeHTML(item.id) +
              '">حذف دائمی</button>',
          );
        } else {
          if (item.status !== "تایید شده")
            actions.insertAdjacentHTML(
              "beforeend",
              '<button class="btn btn--success btn--sm" type="button" data-comment-status="تایید شده" data-comment-id="' +
                escapeHTML(item.id) +
                '">تأیید</button>',
            );
          if (item.status !== "رد شده")
            actions.insertAdjacentHTML(
              "beforeend",
              '<button class="btn btn--danger btn--sm" type="button" data-comment-status="رد شده" data-comment-id="' +
                escapeHTML(item.id) +
                '">رد</button>',
            );
          actions.insertAdjacentHTML(
            "beforeend",
            '<button class="btn btn--outline btn--sm" type="button" data-comment-reply="' +
              escapeHTML(item.id) +
              '"><i class="ri-reply-line"></i> پاسخ</button><button class="btn btn--danger btn--sm" type="button" data-comment-delete="' +
              escapeHTML(item.id) +
              '"><i class="ri-delete-bin-line"></i> حذف</button>',
          );
        }
        root.appendChild(article);
      });
      if (!filtered.length)
        root.innerHTML =
          '<p class="admin-empty">دیدگاهی برای نمایش وجود ندارد.</p>';
    }

    filter?.addEventListener("change", render);
    root.addEventListener("click", async function (event) {
      var statusButton = event.target.closest("[data-comment-status]");
      var replyButton = event.target.closest("[data-comment-reply]");
      var deleteButton = event.target.closest("[data-comment-delete]");
      var restoreButton = event.target.closest("[data-comment-restore]");
      var permanentDeleteButton = event.target.closest(
        "[data-comment-permanent-delete]",
      );
      if (statusButton) {
        var target = comments.find(function (item) {
          return item.id === statusButton.dataset.commentId;
        });
        if (!target) return;
        target.status = statusButton.dataset.commentStatus;
        write(KEYS.comments, comments);
        window.dispatchEvent(new CustomEvent("aynim:comments-updated"));
        render();
        notify("وضعیت دیدگاه به‌روزرسانی شد.");
      }
      if (deleteButton) {
        var deleteTarget = comments.find(function (item) {
          return item.id === deleteButton.dataset.commentDelete;
        });
        if (!deleteTarget) return;
        deleteTarget.deleted = true;
        deleteTarget.status = "حذف شده";
        write(KEYS.comments, comments);
        window.dispatchEvent(new CustomEvent("aynim:comments-updated"));
        render();
        notify("دیدگاه به بخش حذف‌شده‌ها منتقل شد.");
      }
      if (restoreButton) {
        var restoreTarget = comments.find(function (item) {
          return item.id === restoreButton.dataset.commentRestore;
        });
        if (!restoreTarget) return;
        restoreTarget.deleted = false;
        restoreTarget.status = "در انتظار تایید";
        write(KEYS.comments, comments);
        window.dispatchEvent(new CustomEvent("aynim:comments-updated"));
        render();
        notify("دیدگاه بازیابی شد و برای بررسی قرار گرفت.");
      }
      if (permanentDeleteButton) {
        var approvedDelete = window.AynimUI
          ? await window.AynimUI.confirm("این دیدگاه برای همیشه حذف شود؟", {
              title: "حذف دائمی دیدگاه",
              danger: true,
            })
          : false;
        if (!approvedDelete) return;
        comments = comments.filter(function (item) {
          return (
            item.id !== permanentDeleteButton.dataset.commentPermanentDelete
          );
        });
        write(KEYS.comments, comments);
        window.dispatchEvent(new CustomEvent("aynim:comments-updated"));
        render();
        notify("دیدگاه برای همیشه حذف شد.");
      }
      if (replyButton) {
        var comment = comments.find(function (item) {
          return item.id === replyButton.dataset.commentReply;
        });
        if (!comment) return;
        var response = window.AynimUI
          ? await window.AynimUI.prompt(
              "پاسخ خود را وارد کنید.",
              comment.reply || "",
              { title: "پاسخ به دیدگاه" },
            )
          : null;
        if (response === null) return;
        if (!response.trim()) return notify("متن پاسخ را وارد کنید.", "error");
        comment.reply = response.trim();
        write(KEYS.comments, comments);
        window.dispatchEvent(new CustomEvent("aynim:comments-updated"));
        render();
        notify("پاسخ ذخیره شد.");
      }
    });
    render();
  }

  function readImage(file, maxSize, outputType) {
    maxSize = Number(maxSize) || 900;
    outputType = outputType || "image/jpeg";
    return new Promise(function (resolve, reject) {
      if (!file || !file.type.startsWith("image/"))
        return reject(new Error("فایل انتخاب‌شده باید تصویر باشد."));
      var reader = new FileReader();
      reader.onload = function () {
        var image = new Image();
        image.onload = function () {
          var scale = Math.min(
            1,
            maxSize / Math.max(image.width, image.height),
          );
          var canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          canvas
            .getContext("2d")
            .drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve(
            canvas.toDataURL(
              outputType,
              outputType === "image/jpeg" ? 0.76 : undefined,
            ),
          );
        };
        image.onerror = function () {
          reject(new Error("تصویر قابل خواندن نیست."));
        };
        image.src = reader.result;
      };
      reader.onerror = function () {
        reject(new Error("خواندن تصویر با خطا مواجه شد."));
      };
      reader.readAsDataURL(file);
    });
  }

  function bannerSeedFromDOM() {
    return Array.from(document.querySelectorAll(".banner-card")).map(
      function (node, index) {
        var title = $(".banner-card__title", node)?.textContent.trim() || "";
        var meta = Array.from(node.querySelectorAll(".banner-card__meta")).map(
          function (item) {
            return item.textContent.trim();
          },
        );
        var date =
          meta.find(function (item) {
            return item.indexOf("تا") !== -1;
          }) || "";
        var range = date.match(/(.+?)\s+تا\s+(.+)/);
        return {
          id: id("banner"),
          title: title,
          link: "pages/shop-sale.html",
          theme: "بنفش (پیش‌فرض)",
          type: index === 1 ? "image" : index === 2 ? "home" : "notice",
          from: range ? range[1] : "",
          to: range ? range[2] : "",
          status: $(".badge", node)?.textContent.trim() || "فعال",
          image: $("img", node)?.getAttribute("src") || "",
        };
      },
    );
  }

  function setupBanners() {
    var form = $("form");
    if (!form || !$("#b-title")) return;
    var grid = $(".banner-grid");
    var banners = read(KEYS.banners, null);
    if (!Array.isArray(banners)) banners = [];
    banners = banners.filter(function (item) {
      return item && item.adminManaged === true;
    });
    write(KEYS.banners, banners);
    form.dataset.bannerForm = "true";
    var typeRadios = Array.from(form.querySelectorAll('input[name="btype"]'));
    typeRadios.forEach(function (radio, index) {
      radio.value = ["notice", "image", "home"][index] || "notice";
    });

    function currentType() {
      return (
        typeRadios.find(function (radio) {
          return radio.checked;
        })?.value || "notice"
      );
    }
    function fill(item) {
      $("#b-title").value = item.title || "";
      $("#b-link").value = item.link || "";
      $("#b-theme").value = item.theme || "بنفش (پیش‌فرض)";
      $("#b-from").value = item.from || "";
      $("#b-to").value = item.to || "";
      $("#b-status").value = item.status || "فعال";
      typeRadios.forEach(function (radio) {
        radio.checked = radio.value === item.type;
      });
      form.dataset.editId = item.id;
      var heading = $(".admin-card__title", form.closest(".admin-card"));
      if (heading) heading.textContent = "ویرایش بنر";
      form.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    function render() {
      if (!grid) return;
      grid.innerHTML = banners.length
        ? banners
            .map(function (item) {
              var typeName =
                item.type === "image"
                  ? "بنر تصویری"
                  : item.type === "home"
                    ? "بنر صفحه اصلی"
                    : "نوار اعلان";
              var active = item.status === "فعال";
              var image =
                item.image || "../assets/images/aynim-high-resolution-logo.png";
              return (
                '<article class="banner-card" data-banner-card="' +
                escapeHTML(item.id) +
                '"><img alt="" class="banner-card__thumb" src="' +
                escapeHTML(image) +
                '">' +
                '<div class="banner-card__body"><div class="banner-card__title">' +
                escapeHTML(item.title) +
                "</div>" +
                '<div class="banner-card__meta">' +
                typeName +
                '</div><div class="banner-card__meta">' +
                escapeHTML(
                  [item.from, item.to].filter(Boolean).join(" تا ") ||
                    "بدون محدودیت زمانی",
                ) +
                "</div>" +
                '<div><span class="badge ' +
                (active ? "badge--active" : "badge--inactive") +
                '">' +
                escapeHTML(item.status) +
                "</span></div></div>" +
                '<div class="banner-card__actions"><button class="btn btn--icon" type="button" data-edit-banner="' +
                escapeHTML(item.id) +
                '" title="ویرایش"><i class="ri-edit-line"></i></button>' +
                '<button class="btn btn--icon" type="button" data-delete-banner="' +
                escapeHTML(item.id) +
                '" title="حذف"><i class="ri-delete-bin-line"></i></button></div></article>'
              );
            })
            .join("")
        : '<p class="admin-empty">بنری ثبت نشده است.</p>';
      var preview = $(".banner-preview .site-banner");
      var activeNotice = banners.find(function (item) {
        return item.status === "فعال" && item.type === "notice";
      });
      if (preview) {
        var previewText = preview.querySelector("span");
        if (previewText)
          previewText.textContent = activeNotice
            ? activeNotice.title
            : "در حال حاضر بنری فعال نیست.";
        var previewLink = preview.querySelector("a");
        if (previewLink) {
          previewLink.hidden = !activeNotice || !activeNotice.link;
          if (activeNotice && activeNotice.link)
            previewLink.href = activeNotice.link;
        }
      }
      var countNode = $("[data-banner-count]");
      if (countNode)
        countNode.textContent = format.format(banners.length) + " بنر";
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var title = $("#b-title").value.trim();
      if (!title) return notify("متن بنر را وارد کنید.", "error");
      var old = banners.find(function (item) {
        return item.id === form.dataset.editId;
      });
      var from = $("#b-from").value.trim();
      var to = $("#b-to").value.trim();
      function normalizeBannerDate(value) {
        var normalized = normalizeDigits(value).replace(/[-.]/g, "/");
        var match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
        if (!match) return value ? null : "";
        var month = Number(match[2]);
        var day = Number(match[3]);
        if (month < 1 || month > 12 || day < 1 || day > 31) return null;
        return (
          match[1] +
          "/" +
          match[2].padStart(2, "0") +
          "/" +
          match[3].padStart(2, "0")
        );
      }
      var normalizedFrom = normalizeBannerDate(from);
      var normalizedTo = normalizeBannerDate(to);
      if (normalizedFrom === null || normalizedTo === null)
        return notify("تاریخ را به شکل معتبر سال/ماه/روز وارد کنید.", "error");
      if (normalizedFrom && normalizedTo && normalizedFrom > normalizedTo)
        return notify("تاریخ پایان باید بعد از تاریخ شروع باشد.", "error");
      var image = old?.image || "";
      var file = $('input[type="file"]', form)?.files?.[0];
      if (file) {
        try {
          image = await readImage(file);
        } catch (error) {
          return notify(error.message, "error");
        }
      }
      var next = {
        id: old ? old.id : id("banner"),
        title: title,
        link: $("#b-link").value.trim(),
        theme: $("#b-theme").value,
        from: normalizedFrom,
        to: normalizedTo,
        status: $("#b-status").value,
        type: currentType(),
        image: image,
        adminManaged: true,
      };
      if (old)
        banners = banners.map(function (item) {
          return item.id === old.id ? next : item;
        });
      else banners.unshift(next);
      write(KEYS.banners, banners);
      window.dispatchEvent(new CustomEvent("aynim:banners-updated"));
      form.reset();
      delete form.dataset.editId;
      var heading = $(".admin-card__title", form.closest(".admin-card"));
      if (heading) heading.textContent = "افزودن بنر جدید";
      render();
      notify("بنر ذخیره شد.");
    });

    grid?.addEventListener("click", async function (event) {
      var edit = event.target.closest("[data-edit-banner]");
      var remove = event.target.closest("[data-delete-banner]");
      if (edit) {
        var selected = banners.find(function (item) {
          return item.id === edit.dataset.editBanner;
        });
        if (selected) fill(selected);
      }
      if (remove) {
        var approved = window.AynimUI
          ? await window.AynimUI.confirm("این بنر حذف شود؟", {
              title: "حذف بنر",
              danger: true,
            })
          : false;
        if (!approved) return;
        banners = banners.filter(function (item) {
          return item.id !== remove.dataset.deleteBanner;
        });
        write(KEYS.banners, banners);
        window.dispatchEvent(new CustomEvent("aynim:banners-updated"));
        render();
        notify("بنر حذف شد.");
      }
    });
    render();
  }

  function setupStoreSettings() {
    var form = $("form");
    if (!form || !$("#shipping-base") || !$("#free-over")) return;
    var defaults = {
      name: $("#name")?.value || "Aynim",
      phone: $("#phone")?.value || "",
      address: $("#address")?.value || "",
      email: $("#email")?.value || "",
      gateway: "zarinpal",
      shippingBase: Number($("#shipping-base").value) || 0,
      freeOver: Number($("#free-over").value) || 0,
      logoData: "",
    };
    var settings = Object.assign(defaults, read(KEYS.settings, {}));
    settings.gateway = "zarinpal";
    if ($("#name")) $("#name").value = settings.name;
    if ($("#phone")) $("#phone").value = settings.phone;
    if ($("#address")) $("#address").value = settings.address;
    if ($("#email")) $("#email").value = settings.email;
    if ($("#gateway")) $("#gateway").value = "zarinpal";
    $("#shipping-base").value = settings.shippingBase;
    $("#free-over").value = settings.freeOver;
    var preview = $("[data-store-logo-preview]");
    if (preview && settings.logoData) preview.src = settings.logoData;
    var logoInput = $("#store-logo");
    logoInput?.addEventListener("change", async function () {
      var file = logoInput.files?.[0];
      if (!file) return;
      try {
        var imageData = await readImage(file, 480, "image/png");
        if (preview) preview.src = imageData;
        form.dataset.pendingLogo = imageData;
      } catch (error) {
        notify(error.message, "error");
      }
    });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var next = {
        name: $("#name").value.trim(),
        phone: $("#phone").value.trim(),
        address: $("#address").value.trim(),
        email: $("#email").value.trim(),
        gateway: "zarinpal",
        shippingBase: Number(normalizeDigits($("#shipping-base").value)) || 0,
        freeOver: Number(normalizeDigits($("#free-over").value)) || 0,
        logoData: form.dataset.pendingLogo || settings.logoData || "",
      };
      if (!next.name) return notify("نام فروشگاه را وارد کنید.", "error");
      if (next.shippingBase < 0 || next.freeOver < 0)
        return notify("مقادیر هزینه ارسال معتبر نیستند.", "error");
      try {
        write(KEYS.settings, next);
        settings = next;
        delete form.dataset.pendingLogo;
        window.dispatchEvent(new CustomEvent("aynim:store-settings-updated"));
        notify("تنظیمات فروشگاه ذخیره شد.");
      } catch (error) {
        notify(
          "ذخیره تنظیمات انجام نشد. حجم تصویر لوگو را کمتر کنید.",
          "error",
        );
      }
    });
  }

  function setupExport() {
    var button = Array.from(document.querySelectorAll("button")).find(
      function (node) {
        return node.textContent.indexOf("خروجی CSV") !== -1;
      },
    );
    if (!button) return;
    button.addEventListener("click", function () {
      var rows = window.AynimOrders ? window.AynimOrders.getAll() : [];
      var header = ["شماره سفارش", "نام مشتری", "تاریخ", "مبلغ", "وضعیت"];
      var lines = [header].concat(
        rows.map(function (order) {
          return [
            order.id,
            order.customer?.fullName || "",
            new Date(order.createdAt).toLocaleDateString("fa-IR"),
            order.total,
            order.status,
          ];
        }),
      );
      var csv =
        "\ufeff" +
        lines
          .map(function (row) {
            return row
              .map(function (cell) {
                return (
                  '"' +
                  String(cell == null ? "" : cell).replace(/"/g, '""') +
                  '"'
                );
              })
              .join(",");
          })
          .join("\r\n");
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "aynim-orders.csv";
      link.click();
      URL.revokeObjectURL(url);
      notify("فایل سفارش‌ها آماده شد.");
    });
  }

  function init() {
    if (window.AynimAuth) {
      var currentAdmin = window.AynimAuth.getCurrentUser();
      if (
        !currentAdmin ||
        currentAdmin.role !== "admin" ||
        (window.AynimAuth.canAccessPage &&
          !window.AynimAuth.canAccessPage(window.location.pathname))
      )
        return;
    }
    setupProductCategoryOptions();
    setupCategories();
    setupArticlesList();
    setupArticleForm();
    setupComments();
    setupBanners();
    setupStoreSettings();
    setupExport();
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
