/* Shared product-category store for Aynim. */
(function () {
  "use strict";

  var STORAGE_KEY = "aynim-categories-v1";
  var API_EVENT = "aynim:categories-updated";
  var cached = null;

  function normalize(value) {
    return String(value == null ? "" : value)
      .replace(/[\u064A\u0649]/g, "\u06CC")
      .replace(/\u0643/g, "\u06A9")
      .replace(/[\u200c\u200e\u200f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase("fa");
  }

  function makeId() {
    return (
      "cat-" +
      Date.now().toString(36) +
      "-" +
      Math.random().toString(36).slice(2, 7)
    );
  }

  function readStored() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(parsed)) return parsed;
      if (parsed && typeof parsed === "object")
        return Object.keys(parsed).map(function (key) {
          var item = parsed[key];
          return typeof item === "string"
            ? item
            : Object.assign({ name: key }, item || {});
        });
    } catch (error) {
      /* Recover from malformed legacy data below. */
    }
    return null;
  }

  function productNames() {
    if (!window.AynimProductStore) return [];
    try {
      return window.AynimProductStore.getProducts()
        .map(function (product) {
          return String((product && product.category) || "").trim();
        })
        .filter(Boolean);
    } catch (error) {
      return [];
    }
  }

  function persist(list, dispatch) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    cached = list;
    if (dispatch !== false)
      window.dispatchEvent(
        new CustomEvent(API_EVENT, { detail: { categories: list } }),
      );
  }

  function getAll() {
    var stored = readStored();
    var source = Array.isArray(stored) ? stored : [];
    var list = [];
    var changed = !Array.isArray(stored);

    source.forEach(function (item) {
      var name =
        typeof item === "string"
          ? item
          : item && (item.name || item.title || item.label || item.value);
      name = String(name || "").trim();
      if (!name) {
        changed = true;
        return;
      }
      if (
        list.some(function (entry) {
          return normalize(entry.name) === normalize(name);
        })
      ) {
        changed = true;
        return;
      }
      var id =
        item && typeof item === "object" && item.id
          ? String(item.id)
          : makeId();
      if (!(item && typeof item === "object" && item.id)) changed = true;
      var aliases =
        item && typeof item === "object" && Array.isArray(item.aliases)
          ? item.aliases
              .map(function (alias) {
                return String(alias || "").trim();
              })
              .filter(Boolean)
          : [];
      list.push({ id: id, name: name, aliases: aliases });
    });

    productNames().forEach(function (name) {
      if (
        !list.some(function (entry) {
          return normalize(entry.name) === normalize(name);
        })
      ) {
        list.push({ id: makeId(), name: name });
        changed = true;
      }
    });

    if (changed || !Array.isArray(stored)) persist(list, false);
    cached = list;
    return list.slice();
  }

  function getNames() {
    return getAll().map(function (item) {
      return item.name;
    });
  }

  function populateSelect(select, options) {
    if (!select) return;
    options = options || {};
    var selected = options.keepValue === false ? "" : select.value;
    var placeholder = options.placeholder || "انتخاب کنید…";
    var includeAll = options.includeAll || false;
    var records = getAll();
    var markup = '<option value="">' + placeholder + "</option>";
    if (includeAll)
      markup =
        '<option value="">' + (options.allLabel || "همه دسته‌ها") + "</option>";
    markup += records
      .map(function (item) {
        var safe = item.name.replace(/[&<>"']/g, function (char) {
          return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          }[char];
        });
        return '<option value="' + safe + '">' + safe + "</option>";
      })
      .join("");
    select.innerHTML = markup;
    if (
      selected &&
      records.some(function (item) {
        return normalize(item.name) === normalize(selected);
      })
    ) {
      var match = records.find(function (item) {
        return normalize(item.name) === normalize(selected);
      });
      select.value = match.name;
    }
  }

  function add(name) {
    name = String(name || "")
      .trim()
      .replace(/\s+/g, " ");
    if (!name) return { ok: false, message: "نام دسته‌بندی را وارد کنید." };
    var list = getAll();
    if (
      list.some(function (item) {
        return normalize(item.name) === normalize(name);
      })
    ) {
      return { ok: false, message: "این دسته‌بندی قبلاً ثبت شده است." };
    }
    list.push({ id: makeId(), name: name });
    persist(list);
    return { ok: true };
  }

  function rename(id, nextName) {
    nextName = String(nextName || "")
      .trim()
      .replace(/\s+/g, " ");
    if (!nextName) return { ok: false, message: "نام دسته‌بندی را وارد کنید." };
    var list = getAll();
    var item = list.find(function (entry) {
      return entry.id === String(id);
    });
    if (!item) return { ok: false, message: "دسته‌بندی پیدا نشد." };
    if (
      list.some(function (entry) {
        return (
          entry.id !== item.id && normalize(entry.name) === normalize(nextName)
        );
      })
    ) {
      return {
        ok: false,
        message: "این نام برای دسته‌بندی دیگری ثبت شده است.",
      };
    }
    var oldName = item.name;
    if (normalize(oldName) === normalize(nextName))
      return { ok: true, unchanged: true };

    var previousAliases = Array.isArray(item.aliases)
      ? item.aliases.slice()
      : [];
    item.aliases = previousAliases.slice();
    if (
      !item.aliases.some(function (alias) {
        return normalize(alias) === normalize(oldName);
      })
    )
      item.aliases.push(oldName);
    item.name = nextName;
    // Persist the renamed record before saving products so observers never recreate the old category.
    persist(list, false);
    try {
      if (window.AynimProductStore) {
        var products = window.AynimProductStore.getProducts();
        products.forEach(function (product) {
          if (normalize(product.category) === normalize(oldName))
            product.category = nextName;
        });
        window.AynimProductStore.saveAll(products);
      }
    } catch (error) {
      item.name = oldName;
      item.aliases = previousAliases;
      persist(list, false);
      return {
        ok: false,
        message:
          "ذخیره تغییرات دسته‌بندی انجام نشد. فضای ذخیره‌سازی را بررسی کنید.",
      };
    }
    persist(list, true);
    return { ok: true };
  }

  function matches(productCategory, requestedCategory) {
    var productName = normalize(productCategory);
    var requestedName = normalize(requestedCategory);
    if (!productName || !requestedName) return false;
    if (productName === requestedName) return true;
    var record = getAll().find(function (item) {
      return (
        normalize(item.name) === requestedName ||
        (item.aliases || []).some(function (alias) {
          return normalize(alias) === requestedName;
        })
      );
    });
    return Boolean(record && productName === normalize(record.name));
  }

  function syncCategoryNavigation() {
    if (!document || !document.querySelectorAll) return;
    var links = document.querySelectorAll('a[href*="shop.html?category="]');
    links.forEach(function (link) {
      var href = link.getAttribute("href") || "";
      var base = href.split("?")[0];
      var query =
        href.indexOf("?") >= 0 ? href.slice(href.indexOf("?") + 1) : "";
      var requested = new URLSearchParams(query).get("category");
      if (!requested) return;
      var record = getAll().find(function (item) {
        return (
          normalize(item.name) === normalize(requested) ||
          (item.aliases || []).some(function (alias) {
            return normalize(alias) === normalize(requested);
          })
        );
      });
      if (!record) return;
      link.setAttribute(
        "href",
        base + "?category=" + encodeURIComponent(record.name),
      );
      var label = link.querySelector("span");
      if (label) label.textContent = record.name;
      var image = link.querySelector("img");
      if (image) image.alt = record.name;
    });
  }

  function remove(id) {
    var list = getAll();
    var item = list.find(function (entry) {
      return entry.id === String(id);
    });
    if (!item) return { ok: false, message: "دسته‌بندی پیدا نشد." };
    var used = productNames().some(function (name) {
      return normalize(name) === normalize(item.name);
    });
    if (used)
      return {
        ok: false,
        message:
          "این دسته‌بندی به محصولات متصل است؛ ابتدا دسته محصولات را تغییر دهید.",
      };
    persist(
      list.filter(function (entry) {
        return entry.id !== item.id;
      }),
    );
    return { ok: true };
  }

  window.AynimCategories = Object.freeze({
    getAll: getAll,
    getNames: getNames,
    normalize: normalize,
    matches: matches,
    populateSelect: populateSelect,
    add: add,
    rename: rename,
    remove: remove,
    syncNavigation: syncCategoryNavigation,
  });

  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) return;
    cached = null;
    window.dispatchEvent(
      new CustomEvent(API_EVENT, { detail: { categories: getAll() } }),
    );
  });

  getAll();
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", syncCategoryNavigation);
  else syncCategoryNavigation();
  window.addEventListener(API_EVENT, syncCategoryNavigation);
})();
