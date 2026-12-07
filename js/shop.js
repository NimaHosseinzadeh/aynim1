/* ======================================================================
   Aynim - storefront catalog, filters, sorting and pagination
   ====================================================================== */
(function () {
  "use strict";

  var PAGE_SIZE = 12;
  var VIEW_KEY = "aynim-product-views-v1";
  var numberFormat = new Intl.NumberFormat("fa-IR");
  var state = {
    page: 1,
    sort: "newest",
    search: "",
    categories: [],
    colors: [],
    sizes: [],
    minPrice: "",
    maxPrice: "",
    saleOnly: false,
  };
  var products = [];
  var grid = null;
  var pagination = null;
  var countLabel = null;
  var filterForm = null;
  var searchInput = null;
  var sortLinks = [];
  var rendering = false;

  function englishDigits(value) {
    return String(value == null ? "" : value)
      .replace(/[۰-۹]/g, function (digit) {
        return String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit));
      })
      .replace(/[٠-٩]/g, function (digit) {
        return String("٠١٢٣٤٥٦٧٨٩".indexOf(digit));
      });
  }

  function normalizedText(value) {
    return String(value == null ? "" : value)
      .replace(/[\u064A\u0649]/g, "\u06CC")
      .replace(/\u0643/g, "\u06A9")
      .replace(/[\u200c\u200e\u200f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase("fa");
  }

  function numericValue(value) {
    var raw = englishDigits(value).replace(/[،,\s]/g, "");
    if (raw === "") return null;
    var parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function pageScope() {
    var requestedCategory = new URLSearchParams(location.search).get(
      "category",
    );
    if (requestedCategory) return requestedCategory;
    var file = location.pathname.split("/").pop();
    var scopes = {
      "shop-men.html": "لباس مردانه",
      "shop-women.html": "لباس زنانه",
      "shop-kids.html": "لباس بچه‌گانه",
      "shop-shirt.html": "پیراهن",
      "shop-pants.html": "شلوار",
      "shop-coat.html": "کت",
      "shop-hoodie.html": "هودی",
      "shop-sale.html": "sale",
    };
    return scopes[file] || "all";
  }

  function getCatalog() {
    var catalog = window.AynimProductStore
      ? window.AynimProductStore.sync()
      : window.AYNIM_PRODUCTS || {};

    return Object.keys(catalog || {})
      .map(function (id, index) {
        var item = catalog[id] || {};
        return Object.assign({}, item, {
          id: String(item.id || id),
          _order: index,
        });
      })
      .filter(function (item) {
        return (
          item.id &&
          Number(item.price) > 0 &&
          item.status !== "غیرفعال" &&
          Number(item.stock) > 0
        );
      });
  }

  function isSale(product) {
    return (
      Number(product.oldPrice) > Number(product.price) ||
      Number(product.discountPercent) > 0 ||
      product.badge === "تخفیف" ||
      product.badge === "فروش ویژه"
    );
  }

  function normalizeCategory(value) {
    return window.AynimCategories
      ? window.AynimCategories.normalize(value)
      : normalizedText(value);
  }

  function categoryMatches(productCategory, selectedCategory) {
    if (
      window.AynimCategories &&
      typeof window.AynimCategories.matches === "function"
    ) {
      return window.AynimCategories.matches(productCategory, selectedCategory);
    }
    return (
      normalizeCategory(productCategory) === normalizeCategory(selectedCategory)
    );
  }

  function baseCatalog() {
    var scope = pageScope();
    if (scope === "all") return products.slice();
    if (scope === "sale") return products.filter(isSale);
    return products.filter(function (product) {
      return categoryMatches(product.category, scope);
    });
  }

  function colorName(color) {
    if (typeof color === "string") return color.trim();
    if (!color || typeof color !== "object") return "";
    return String(color.name || color.label || color.value || "").trim();
  }

  function colorHex(color) {
    if (color && typeof color === "object")
      return color.hex || color.color || "#ddd";
    return "#ddd";
  }

  function productColors(product) {
    return Array.isArray(product.colors)
      ? product.colors
          .map(function (color) {
            return { name: colorName(color), hex: colorHex(color) };
          })
          .filter(function (color) {
            return color.name;
          })
      : [];
  }

  function productSizes(product) {
    if (!Array.isArray(product.sizes)) return [];
    return product.sizes
      .map(function (size) {
        if (typeof size === "string" || typeof size === "number")
          return String(size).trim();
        return String(
          (size && (size.name || size.label || size.value)) || "",
        ).trim();
      })
      .filter(Boolean);
  }

  function checkedValues(root, selector) {
    if (!root) return [];
    return Array.prototype.slice
      .call(root.querySelectorAll(selector + ":checked"))
      .map(function (input) {
        return input.value || input.getAttribute("aria-label") || "";
      })
      .filter(Boolean);
  }

  function createCheckbox(label, value, type) {
    var wrapper = document.createElement("label");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.value = value;
    input.dataset.filterType = type;
    var text = document.createElement("span");
    text.textContent = label;
    wrapper.append(input, text);
    return wrapper;
  }

  function uniqueByName(items) {
    var output = [];
    items.forEach(function (item) {
      if (!item || !item.name) return;
      var key = normalizedText(item.name);
      if (
        !output.some(function (current) {
          return normalizedText(current.name) === key;
        })
      )
        output.push(item);
    });
    return output;
  }

  function restoreCheckedFilters() {
    if (!filterForm) return;
    var selected = {
      category: state.categories,
      color: state.colors,
      size: state.sizes,
      sale: state.saleOnly ? ["sale"] : [],
    };
    filterForm.querySelectorAll("[data-filter-type]").forEach(function (input) {
      var type = input.dataset.filterType;
      input.checked = (selected[type] || []).some(function (value) {
        return normalizedText(value) === normalizedText(input.value);
      });
    });
  }

  function setupFilterOptions() {
    if (!filterForm) return;
    var catalogForScope = baseCatalog();

    var categoryList = filterForm.querySelector(".filter__list");
    if (categoryList) {
      categoryList.replaceChildren();
      var availableNames = catalogForScope
        .map(function (product) {
          return product.category;
        })
        .filter(Boolean);
      var savedNames = window.AynimCategories
        ? window.AynimCategories.getNames()
        : [];
      uniqueByName(
        availableNames.concat(savedNames).map(function (name) {
          return { name: String(name || "").trim() };
        }),
      )
        .filter(function (item) {
          return catalogForScope.some(function (product) {
            return categoryMatches(product.category, item.name);
          });
        })
        .forEach(function (item) {
          var li = document.createElement("li");
          li.appendChild(createCheckbox(item.name, item.name, "category"));
          categoryList.appendChild(li);
        });

      if (pageScope() === "all" || pageScope() === "sale") {
        var saleItem = document.createElement("li");
        saleItem.appendChild(createCheckbox("فروش ویژه", "sale", "sale"));
        categoryList.appendChild(saleItem);
      }
    }

    var colorsBox = filterForm.querySelector(".swatches");
    if (colorsBox) {
      colorsBox.replaceChildren();
      var allColors = [];
      catalogForScope.forEach(function (product) {
        allColors = allColors.concat(productColors(product));
      });
      uniqueByName(allColors).forEach(function (color) {
        var label = document.createElement("label");
        var input = document.createElement("input");
        input.type = "checkbox";
        input.value = color.name;
        input.dataset.filterType = "color";
        input.setAttribute("aria-label", color.name);
        var swatch = document.createElement("span");
        swatch.style.backgroundColor = color.hex;
        swatch.title = color.name;
        label.append(input, swatch);
        colorsBox.appendChild(label);
      });
    }

    var sizesBox = filterForm.querySelector(".sizes");
    if (sizesBox) {
      sizesBox.replaceChildren();
      var sizes = [];
      catalogForScope.forEach(function (product) {
        sizes = sizes.concat(productSizes(product));
      });
      sizes = Array.from(new Set(sizes));
      var order = ["XS", "S", "M", "L", "XL", "XXL", "XXXL"];
      sizes.sort(function (a, b) {
        var ai = order.indexOf(String(a).toUpperCase());
        var bi = order.indexOf(String(b).toUpperCase());
        if (ai === -1 && bi === -1) return a.localeCompare(b, "fa");
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      });
      sizes.forEach(function (size) {
        sizesBox.appendChild(createCheckbox(size, size, "size"));
      });
    }

    restoreCheckedFilters();
  }

  function collectFilters() {
    if (!filterForm) return;
    var searchFromInput = searchInput ? searchInput.value : null;
    var searchFromQuery = new URLSearchParams(location.search).get("q") || "";
    state.search = normalizedText(
      searchFromInput !== null ? searchFromInput : searchFromQuery,
    );
    state.categories = checkedValues(
      filterForm,
      '[data-filter-type="category"]',
    );
    state.colors = checkedValues(filterForm, '[data-filter-type="color"]');
    state.sizes = checkedValues(filterForm, '[data-filter-type="size"]');
    state.saleOnly = Boolean(
      filterForm.querySelector('[data-filter-type="sale"]:checked'),
    );

    var prices = filterForm.querySelectorAll(".filter__price input");
    state.minPrice = prices[0] ? numericValue(prices[0].value) : null;
    state.maxPrice = prices[1] ? numericValue(prices[1].value) : null;
  }

  function getViews() {
    try {
      var data = JSON.parse(localStorage.getItem(VIEW_KEY) || "{}");
      return data && typeof data === "object" ? data : {};
    } catch (error) {
      return {};
    }
  }

  function getCreatedTimestamp(product) {
    var value =
      product.createdAt || product.created_at || product.createdDate || "";
    var timestamp = Date.parse(value);
    if (Number.isFinite(timestamp)) return timestamp;
    var numericId = Number(englishDigits(product.id));
    return Number.isFinite(numericId) ? numericId : 0;
  }

  function filteredProducts() {
    var list = baseCatalog().filter(function (product) {
      var title = normalizedText(product.title);
      var code = normalizedText(product.code);
      if (
        state.search &&
        !title.includes(state.search) &&
        !code.includes(state.search)
      )
        return false;

      if (
        state.categories.length &&
        !state.categories.some(function (category) {
          return categoryMatches(product.category, category);
        })
      )
        return false;

      if (state.saleOnly && !isSale(product)) return false;

      if (state.colors.length) {
        var availableColors = productColors(product).map(function (color) {
          return normalizedText(color.name);
        });
        if (
          !state.colors.some(function (color) {
            return availableColors.includes(normalizedText(color));
          })
        )
          return false;
      }

      if (state.sizes.length) {
        var availableSizes = productSizes(product).map(normalizedText);
        if (
          !state.sizes.some(function (size) {
            return availableSizes.includes(normalizedText(size));
          })
        )
          return false;
      }

      var price = Number(product.price) || 0;
      if (
        state.minPrice !== null &&
        state.minPrice !== "" &&
        price < state.minPrice
      )
        return false;
      if (
        state.maxPrice !== null &&
        state.maxPrice !== "" &&
        price > state.maxPrice
      )
        return false;
      return true;
    });

    var views = getViews();
    if (state.sort === "price-asc") {
      list.sort(function (a, b) {
        return Number(a.price) - Number(b.price);
      });
    } else if (state.sort === "price-desc") {
      list.sort(function (a, b) {
        return Number(b.price) - Number(a.price);
      });
    } else if (state.sort === "popular") {
      list.sort(function (a, b) {
        return (
          (Number(views[b.id]) || 0) - (Number(views[a.id]) || 0) ||
          a._order - b._order
        );
      });
    } else {
      list.sort(function (a, b) {
        return (
          getCreatedTimestamp(b) - getCreatedTimestamp(a) || a._order - b._order
        );
      });
    }
    return list;
  }

  function imagePath(product) {
    return (
      product.imageData ||
      "../assets/images/" +
        encodeURIComponent(product.image || "aynim-high-resolution-logo.png")
    );
  }

  function createCard(product) {
    var card = document.createElement("a");
    card.className = "card";
    card.href = "product/index.html?id=" + encodeURIComponent(product.id);
    card.dataset.productId = product.id;

    if (product.badge) {
      var badge = document.createElement("span");
      badge.className = "card__badge";
      badge.textContent = product.badge;
      card.appendChild(badge);
    }

    var image = document.createElement("img");
    image.className = "card__img";
    image.src = imagePath(product);
    image.alt = product.title || "محصول آینیم";
    image.loading = "lazy";

    var title = document.createElement("h3");
    title.className = "card__title";
    title.textContent = product.title || "";
    card.append(image, title);

    if (Number(product.oldPrice) > Number(product.price)) {
      var old = document.createElement("del");
      old.className = "card__old";
      old.textContent = numberFormat.format(Number(product.oldPrice));
      card.appendChild(old);
    }

    var price = document.createElement("p");
    price.className = "card__price";
    price.textContent =
      numberFormat.format(Number(product.price) || 0) + " تومان";
    card.appendChild(price);

    var colors = productColors(product);
    if (colors.length) {
      var colorsContainer = document.createElement("div");
      colorsContainer.className = "colors";
      colors.slice(0, 5).forEach(function (color) {
        var swatch = document.createElement("i");
        swatch.style.backgroundColor = color.hex;
        swatch.title = color.name;
        colorsContainer.appendChild(swatch);
      });
      card.appendChild(colorsContainer);
    }
    return card;
  }

  function renderPagination(totalPages) {
    if (!pagination) return;
    pagination.replaceChildren();
    if (totalPages <= 1) return;

    function addPageButton(label, page, active, disabled) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "pagination__link" + (active ? " is-active" : "");
      button.textContent = label;
      button.disabled = Boolean(disabled);
      if (!disabled && !active)
        button.addEventListener("click", function () {
          state.page = page;
          render();
          if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      pagination.appendChild(button);
    }

    addPageButton("قبلی", state.page - 1, false, state.page === 1);
    for (var page = 1; page <= totalPages; page += 1) {
      if (
        totalPages > 7 &&
        page > 2 &&
        page < totalPages - 1 &&
        Math.abs(page - state.page) > 1
      ) {
        if (!pagination.querySelector("[data-pagination-ellipsis]")) {
          var dots = document.createElement("span");
          dots.dataset.paginationEllipsis = "true";
          dots.className = "pagination__ellipsis";
          dots.textContent = "…";
          pagination.appendChild(dots);
        }
        continue;
      }
      addPageButton(
        numberFormat.format(page),
        page,
        page === state.page,
        false,
      );
    }
    addPageButton("بعدی", state.page + 1, false, state.page === totalPages);
  }

  function render() {
    if (!grid || rendering) return;
    rendering = true;
    try {
      var list = filteredProducts();
      var totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
      state.page = Math.min(Math.max(1, state.page), totalPages);
      var start = (state.page - 1) * PAGE_SIZE;
      var pageItems = list.slice(start, start + PAGE_SIZE);
      grid.replaceChildren();
      pageItems.forEach(function (product) {
        grid.appendChild(createCard(product));
      });

      var empty = document.querySelector("[data-shop-empty]");
      if (!empty && !list.length) {
        empty = document.createElement("p");
        empty.className = "shop-empty";
        empty.dataset.shopEmpty = "true";
        empty.textContent = "محصولی با این مشخصات پیدا نشد.";
        grid.after(empty);
      }
      if (empty) empty.hidden = list.length > 0;
      if (countLabel)
        countLabel.textContent = numberFormat.format(list.length) + " محصول";
      renderPagination(totalPages);
    } finally {
      rendering = false;
    }
    // Do not emit aynim:products-updated here: that event is reserved for data changes.
    window.dispatchEvent(
      new CustomEvent("aynim:shop-rendered", {
        detail: { count: filteredProducts().length },
      }),
    );
  }

  function setupSort() {
    sortLinks = Array.prototype.slice.call(
      document.querySelectorAll(".toolbar__sort a"),
    );
    sortLinks.forEach(function (link) {
      var text = link.textContent.trim();
      if (text.indexOf("ارزان") !== -1) link.dataset.sort = "price-asc";
      else if (text.indexOf("گران") !== -1) link.dataset.sort = "price-desc";
      else if (text.indexOf("پربازدید") !== -1) link.dataset.sort = "popular";
      else link.dataset.sort = "newest";
      link.addEventListener("click", function (event) {
        event.preventDefault();
        state.sort = link.dataset.sort;
        state.page = 1;
        sortLinks.forEach(function (item) {
          item.classList.toggle("is-active", item === link);
        });
        render();
      });
    });
  }

  function refreshCatalog() {
    products = getCatalog();
    setupFilterOptions();
    collectFilters();
    render();
  }

  function init() {
    grid = document.querySelector("[data-storefront-products]");
    if (!grid) return;

    countLabel = document.querySelector(".page-head__count");
    filterForm = document.querySelector(".filter form");
    searchInput = document.querySelector(".search__input");
    pagination = document.querySelector("[data-shop-pagination]");
    if (!pagination) {
      pagination = document.createElement("nav");
      pagination.className = "pagination";
      pagination.setAttribute("aria-label", "صفحه‌بندی محصولات");
      pagination.dataset.shopPagination = "true";
      grid.after(pagination);
    }

    var params = new URLSearchParams(location.search);
    if (searchInput && params.has("q")) searchInput.value = params.get("q");
    products = getCatalog();
    setupFilterOptions();
    setupSort();

    var searchForm = document.querySelector(".search");
    if (searchForm)
      searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        collectFilters();
        state.page = 1;
        render();
      });
    if (searchInput)
      searchInput.addEventListener("input", function () {
        collectFilters();
        state.page = 1;
        render();
      });

    if (filterForm) {
      filterForm.addEventListener("submit", function (event) {
        event.preventDefault();
        collectFilters();
        state.page = 1;
        render();
      });
      filterForm.addEventListener("change", function (event) {
        if (!event.target.matches("input")) return;
        collectFilters();
        state.page = 1;
        render();
      });

      var resetButton = document.createElement("button");
      resetButton.type = "button";
      resetButton.className = "filter__reset";
      resetButton.textContent = "پاک کردن فیلترها";
      resetButton.addEventListener("click", function () {
        filterForm.reset();
        if (searchInput) searchInput.value = "";
        state.categories = [];
        state.colors = [];
        state.sizes = [];
        state.saleOnly = false;
        state.minPrice = null;
        state.maxPrice = null;
        state.search = "";
        state.page = 1;
        render();
      });
      filterForm.appendChild(resetButton);
    }

    collectFilters();
    render();

    window.addEventListener("storage", function (event) {
      if (
        [
          "aynim-admin-products-v1",
          "aynim-product-overrides-v1",
          "aynim-deleted-product-ids-v1",
          "aynim-product-discounts-v1",
          "aynim-categories-v1",
        ].includes(event.key)
      )
        refreshCatalog();
      if (event.key === VIEW_KEY && state.sort === "popular") render();
    });

    window.addEventListener("aynim:categories-updated", refreshCatalog);
    window.addEventListener("aynim:products-updated", refreshCatalog);
    window.addEventListener("aynim:discounts-updated", refreshCatalog);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
