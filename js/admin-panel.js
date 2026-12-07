/* ابزارهای پنل مدیریت آینیم */
(function () {
  const PRODUCTS_KEY = "aynim-admin-products-v1";
  const $ = (selector, root = document) => root.querySelector(selector);
  const ORDER_PAGE_SIZE = 10;
  let orderPage = 1;

  function toEnglishDigits(value) {
    return String(value).replace(/[۰-۹٠-٩]/g, (digit) =>
      String(
        digit >= "٠" && digit <= "٩"
          ? "٠١٢٣٤٥٦٧٨٩".indexOf(digit)
          : "۰۱۲۳۴۵۶۷۸۹".indexOf(digit),
      ),
    );
  }

  function numberText(value) {
    return Number(value || 0).toLocaleString("fa-IR");
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }

  function showMessage(message, type) {
    if (window.AynimUI) window.AynimUI.toast(message, type || "success");
  }

  function requireAdmin() {
    const user = window.AynimAuth && window.AynimAuth.getCurrentUser();
    if (!user || user.role !== "admin") {
      window.location.replace("login.html");
      return false;
    }
    if (
      window.AynimAuth.canAccessPage &&
      !window.AynimAuth.canAccessPage(window.location.pathname)
    ) {
      window.location.replace(window.AynimAuth.getAdminLandingPage());
      return false;
    }
    return true;
  }

  function setupAdminNavigation() {
    const nav = $(".admin-sidebar__nav");
    const user = window.AynimAuth && window.AynimAuth.getCurrentUser();
    if (!nav || !user) return;

    Array.from(nav.querySelectorAll("a[href]")).forEach((link) => {
      const permission = window.AynimAuth.permissionForPath(
        link.getAttribute("href"),
      );
      if (permission && !window.AynimAuth.canAccessPermission(permission))
        link.hidden = true;
    });

    if (
      user.isPrimaryAdmin &&
      !nav.querySelector("[data-admin-managers-link]")
    ) {
      const group = document.createElement("span");
      group.className = "admin-sidebar__group";
      group.textContent = "مدیریت دسترسی‌ها";
      group.dataset.adminManagersGroup = "";
      const link = document.createElement("a");
      link.className = "admin-sidebar__link";
      link.href = "managers.html";
      link.dataset.adminManagersLink = "";
      link.innerHTML =
        '<i class="ri-shield-user-line"></i><span>مدیران و دسترسی‌ها</span>';
      nav.append(group, link);
    }

    Array.from(nav.querySelectorAll(".admin-sidebar__group")).forEach(
      (group) => {
        let next = group.nextElementSibling;
        let hasVisibleLink = false;
        while (next && !next.classList.contains("admin-sidebar__group")) {
          if (next.matches("a.admin-sidebar__link") && !next.hidden)
            hasVisibleLink = true;
          next = next.nextElementSibling;
        }
        if (!hasVisibleLink) group.hidden = true;
      },
    );
  }

  function setupAdminHeader() {
    const user = window.AynimAuth.getCurrentUser();
    const name = $(".admin-topbar__name");
    const avatar = $(".admin-topbar__avatar");
    if (name && user) name.textContent = user.fullName;
    if (avatar && user) avatar.textContent = user.fullName.trim().charAt(0);

    const actions = $(".admin-topbar__actions");
    if (actions && !$("[data-admin-logout]", actions)) {
      const logout = document.createElement("button");
      logout.type = "button";
      logout.className = "admin-topbar__action";
      logout.setAttribute("data-admin-logout", "");
      logout.title = "خروج از پنل";
      logout.innerHTML = '<i class="ri-logout-box-r-line"></i>';
      logout.addEventListener("click", function () {
        window.AynimAuth.logout();
        window.location.href = "login.html";
      });
      actions.appendChild(logout);
    }
  }

  function seedProducts() {
    if (window.AynimProductStore) return window.AynimProductStore.getProducts();
    try {
      const saved = JSON.parse(localStorage.getItem(PRODUCTS_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      return [];
    }
  }

  function saveProducts(products) {
    if (window.AynimProductStore)
      return window.AynimProductStore.saveAll(products);
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    return true;
  }

  function statusClass(status) {
    const classes = {
      فعال: "badge--active",
      غیرفعال: "badge--inactive",
      ناموجود: "badge--inactive",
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
    return classes[status] || "badge--pending";
  }

  function renderProducts() {
    const tbody = $("[data-admin-products]");
    if (!tbody) return;
    const search = ($("[data-products-search]")?.value || "")
      .trim()
      .toLowerCase();
    const categorySelect = $("[data-products-category]");
    const currentCategory = categorySelect?.value || "";
    const productCategoryNames = seedProducts()
      .map((product) => product.category)
      .filter(Boolean);
    const storedCategoryNames = window.AynimCategories
      ? window.AynimCategories.getNames()
      : [];
    const normalizeCategory = (value) =>
      window.AynimCategories
        ? window.AynimCategories.normalize(value)
        : String(value || "")
            .trim()
            .toLowerCase();
    const categoryNames = [];
    storedCategoryNames.concat(productCategoryNames).forEach((name) => {
      if (
        name &&
        !categoryNames.some(
          (item) => normalizeCategory(item) === normalizeCategory(name),
        )
      )
        categoryNames.push(name);
    });
    if (categorySelect) {
      categorySelect.innerHTML =
        '<option value="">همه دسته‌ها</option>' +
        categoryNames
          .map(
            (name) =>
              `<option value="${escapeHTML(name)}">${escapeHTML(name)}</option>`,
          )
          .join("");
      if (categoryNames.includes(currentCategory))
        categorySelect.value = currentCategory;
    }
    const category = categorySelect?.value || "";
    const status = $("[data-products-status]")?.value || "";
    const products = seedProducts().filter((product) => {
      const matchesSearch = `${product.title} ${product.code}`
        .toLowerCase()
        .includes(search);
      const matchesCategory =
        !category ||
        category === "همه دسته‌ها" ||
        normalizeCategory(product.category) === normalizeCategory(category);
      const currentStatus =
        Number(product.stock) <= 0 ? "ناموجود" : product.status;
      const matchesStatus =
        !status || status === "همه وضعیت‌ها" || currentStatus === status;
      return matchesSearch && matchesCategory && matchesStatus;
    });

    tbody.innerHTML = products.length
      ? products
          .map((product) => {
            const image =
              product.imageData ||
              `../assets/images/${encodeURIComponent(product.image || "aynim-high-resolution-logo.png")}`;
            const currentStatus =
              Number(product.stock) <= 0 ? "ناموجود" : product.status;
            return `<tr>
        <td><div class="product-cell"><img class="product-cell__img" src="${image}" alt=""><div><div class="product-cell__name">${escapeHTML(product.title)}</div><div class="product-cell__code">کد: ${escapeHTML(product.code || "---")}</div></div></div></td>
        <td>${escapeHTML(product.category)}</td>
        <td class="table__cell--bold">${numberText(product.price)}</td>
        <td>${numberText(product.stock)}</td>
        <td><span class="badge ${statusClass(currentStatus)}">${currentStatus}</span></td>
        <td><div class="table__actions"><a href="product-add.html?id=${encodeURIComponent(product.id)}" class="btn btn--icon" title="ویرایش"><i class="ri-edit-line"></i></a><button type="button" class="btn btn--icon" data-delete-product="${escapeHTML(product.id)}" title="حذف"><i class="ri-delete-bin-line"></i></button></div></td>
      </tr>`;
          })
          .join("")
      : '<tr><td colspan="6" class="admin-empty">محصولی با این مشخصات پیدا نشد.</td></tr>';
  }

  async function readProductImage(file) {
    if (!file) return "";
    if (!file.type.startsWith("image/"))
      throw new Error("فایل انتخاب‌شده باید تصویر باشد.");
    const source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("خواندن تصویر با خطا مواجه شد."));
      reader.readAsDataURL(file);
    });
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("تصویر قابل خواندن نیست."));
      img.src = source;
    });
    const scale = Math.min(1, 700 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.72);
  }

  function setupProductForm() {
    const form = $("#admin-product-form");
    if (!form) return;
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("id");
    const products = seedProducts();
    const existing = products.find((product) => product.id === editId);
    const categorySelect = $("#category", form);
    if (categorySelect && window.AynimCategories)
      window.AynimCategories.populateSelect(categorySelect, {
        placeholder: "انتخاب دسته‌بندی…",
      });
    const fields = {
      title: $("#title", form),
      category: $("#category", form),
      code: $("#code", form),
      price: $("#price", form),
      description: $("#desc", form),
      stock: $("#stock", form),
      status: $("#status", form),
    };
    const colorsRoot = $("[data-product-colors]", form);
    const sizesRoot = $("[data-product-sizes]", form);
    const specsRoot = $("[data-product-specs-list]", form);
    const colorName = (value) =>
      typeof value === "string"
        ? value
        : String(value?.name || value?.label || value?.value || "");
    const sizeName = (value) =>
      typeof value === "string" || typeof value === "number"
        ? String(value)
        : String(value?.name || value?.label || value?.value || "");

    function addColorOption(name, hex, checked) {
      const cleanName = String(name || "").trim();
      if (!colorsRoot || !cleanName) return;
      const found = Array.from(
        colorsRoot.querySelectorAll('input[name="productColors"]'),
      ).find(
        (input) =>
          input.value.toLocaleLowerCase("fa") ===
          cleanName.toLocaleLowerCase("fa"),
      );
      if (found) {
        if (checked !== undefined) found.checked = Boolean(checked);
        return found;
      }
      const label = document.createElement("label");
      label.className = "product-variant-choice";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "productColors";
      input.value = cleanName;
      input.dataset.colorHex = hex || "#dddddd";
      input.checked = Boolean(checked);
      const span = document.createElement("span");
      const dot = document.createElement("i");
      dot.style.backgroundColor = input.dataset.colorHex;
      span.append(dot, document.createTextNode(cleanName));
      label.append(input, span);
      colorsRoot.appendChild(label);
      return input;
    }

    function addSizeOption(name, checked) {
      const cleanName = String(name || "").trim();
      if (!sizesRoot || !cleanName) return;
      const found = Array.from(
        sizesRoot.querySelectorAll('input[name="productSizes"]'),
      ).find(
        (input) =>
          input.value.toLocaleLowerCase("fa") ===
          cleanName.toLocaleLowerCase("fa"),
      );
      if (found) {
        if (checked !== undefined) found.checked = Boolean(checked);
        return found;
      }
      const label = document.createElement("label");
      label.className = "product-variant-choice";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "productSizes";
      input.value = cleanName;
      input.checked = Boolean(checked);
      const span = document.createElement("span");
      span.textContent = cleanName;
      label.append(input, span);
      sizesRoot.appendChild(label);
      return input;
    }

    function addSpecRow(labelValue, valueValue) {
      if (!specsRoot) return;
      const row = document.createElement("div");
      row.className = "product-spec-row";
      row.dataset.productSpecRow = "";
      row.innerHTML =
        '<input class="field__input" type="text" maxlength="50" placeholder="عنوان ویژگی" aria-label="عنوان ویژگی"><input class="field__input" type="text" maxlength="120" placeholder="مقدار ویژگی" aria-label="مقدار ویژگی"><button class="btn btn--icon" type="button" data-remove-product-spec aria-label="حذف ویژگی"><i class="ri-delete-bin-line"></i></button>';
      row.querySelectorAll("input")[0].value = labelValue || "";
      row.querySelectorAll("input")[1].value = valueValue || "";
      specsRoot.appendChild(row);
    }

    $("[data-add-product-color]", form)?.addEventListener("click", function () {
      const input = $("#custom-product-color", form);
      const name = input.value.trim();
      if (!name) return showMessage("نام رنگ را وارد کنید.", "error");
      const color = addColorOption(
        name,
        $("#custom-product-color-hex", form)?.value || "#dddddd",
        true,
      );
      if (!color) return showMessage("این رنگ قبلاً اضافه شده است.", "error");
      input.value = "";
    });
    $("#custom-product-color", form)?.addEventListener(
      "keydown",
      function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          $("[data-add-product-color]", form)?.click();
        }
      },
    );
    $("[data-add-product-size]", form)?.addEventListener("click", function () {
      const input = $("#custom-product-size", form);
      const name = input.value.trim();
      if (!name) return showMessage("نام سایز را وارد کنید.", "error");
      const size = addSizeOption(name, true);
      if (!size) return showMessage("این سایز قبلاً اضافه شده است.", "error");
      input.value = "";
    });
    $("#custom-product-size", form)?.addEventListener(
      "keydown",
      function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          $("[data-add-product-size]", form)?.click();
        }
      },
    );
    $("[data-add-product-spec]", form)?.addEventListener("click", function () {
      addSpecRow("", "");
    });
    specsRoot?.addEventListener("click", function (event) {
      const remove = event.target.closest("[data-remove-product-spec]");
      if (remove) remove.closest("[data-product-spec-row]")?.remove();
    });

    if (existing) {
      if (fields.title) fields.title.value = existing.title;
      if (fields.category) fields.category.value = existing.category;
      if (fields.code) fields.code.value = existing.code || "";
      if (fields.price)
        fields.price.value =
          Number(existing.oldPrice) > Number(existing.price)
            ? existing.oldPrice
            : existing.price;
      if (fields.description)
        fields.description.value = existing.description || "";
      if (fields.stock) fields.stock.value = existing.stock;
      if (fields.status) fields.status.value = existing.status;
      const existingColors = (existing.colors || []).map(colorName);
      Array.from(
        colorsRoot?.querySelectorAll('input[name="productColors"]') || [],
      ).forEach((input) => {
        input.checked = false;
      });
      (existing.colors || []).forEach((color) => {
        const name = colorName(color);
        const hex =
          typeof color === "object" ? color.hex || "#dddddd" : "#dddddd";
        addColorOption(name, hex, true);
      });
      const existingSizes = (existing.sizes || []).map(sizeName);
      Array.from(
        sizesRoot?.querySelectorAll('input[name="productSizes"]') || [],
      ).forEach((input) => {
        input.checked = false;
      });
      existingSizes.forEach((size) => addSizeOption(size, true));
      if (specsRoot) {
        specsRoot.replaceChildren();
        (Array.isArray(existing.specs) ? existing.specs : []).forEach((spec) =>
          addSpecRow(spec.label, spec.value),
        );
      }
      const title = $(".admin-head__title");
      if (title) title.textContent = "ویرایش محصول";
      const submit = $('button[type="submit"]', form);
      if (submit)
        submit.innerHTML = '<i class="ri-check-line"></i> ذخیره تغییرات';
    } else if (specsRoot && !specsRoot.children.length) {
      addSpecRow("", "");
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const title = fields.title.value.trim();
      const category = fields.category.value;
      const code = fields.code.value.trim();
      const price = Number(toEnglishDigits(fields.price.value));
      const stock = Number(toEnglishDigits(fields.stock.value));
      const colors = Array.from(
        form.querySelectorAll('input[name="productColors"]:checked'),
      ).map((input) => ({
        name: input.value,
        hex: input.dataset.colorHex || "#dddddd",
      }));
      const sizes = Array.from(
        form.querySelectorAll('input[name="productSizes"]:checked'),
      ).map((input) => input.value);
      const specs = Array.from(form.querySelectorAll("[data-product-spec-row]"))
        .map((row) => {
          const inputs = row.querySelectorAll("input");
          return {
            label: inputs[0]?.value.trim() || "",
            value: inputs[1]?.value.trim() || "",
          };
        })
        .filter((spec) => spec.label && spec.value);
      if (
        !title ||
        !category ||
        category === "انتخاب کنید…" ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !Number.isInteger(stock) ||
        stock < 0
      ) {
        showMessage(
          "نام، دسته‌بندی، قیمت و موجودی را به‌درستی وارد کنید.",
          "error",
        );
        return;
      }
      if (!colors.length || !sizes.length) {
        showMessage("حداقل یک رنگ و یک سایز برای محصول انتخاب کنید.", "error");
        return;
      }
      const currentProducts = seedProducts();
      if (
        code &&
        currentProducts.some(
          (product) => product.code === code && product.id !== editId,
        )
      ) {
        showMessage("این کد محصول قبلاً استفاده شده است.", "error");
        return;
      }
      const fileInput = $('input[type="file"]', form);
      let imageData = existing?.imageData || "";
      try {
        if (fileInput?.files?.[0])
          imageData = await readProductImage(fileInput.files[0]);
      } catch (error) {
        showMessage(error.message, "error");
        return;
      }

      const product = {
        id: existing ? existing.id : `product-${Date.now()}`,
        title,
        category,
        code: code || `P${Date.now().toString().slice(-5)}`,
        price,
        oldPrice: null,
        description: fields.description.value.trim(),
        stock,
        status: fields.status.value,
        image: existing?.image || "aynim-high-resolution-logo.png",
        imageData,
        colors,
        sizes,
        specs,
        createdAt: existing?.createdAt || new Date().toISOString(),
        adminManaged: true,
      };
      if (existing) {
        const index = currentProducts.findIndex(
          (item) => item.id === existing.id,
        );
        if (index >= 0)
          currentProducts[index] = Object.assign(
            {},
            currentProducts[index],
            product,
          );
      } else {
        currentProducts.unshift(product);
      }
      try {
        const activeDiscount =
          existing && window.AynimProductStore
            ? window.AynimProductStore.getDiscounts().find(
                (item) => item.productId === existing.id && item.active,
              )
            : null;
        saveProducts(currentProducts);
        if (activeDiscount && window.AynimProductStore)
          window.AynimProductStore.setDiscount(
            existing.id,
            activeDiscount.percent,
            price,
          );
        if (window.AynimProductStore) window.AynimProductStore.sync();
      } catch (error) {
        showMessage("ذخیره محصول انجام نشد. حجم تصویر را کمتر کنید.", "error");
        return;
      }
      window.location.href = "products.html";
    });
  }

  function setupProductsPage() {
    if (!$("[data-admin-products]")) return;
    renderProducts();
    $(".admin-search")?.addEventListener("submit", (event) =>
      event.preventDefault(),
    );
    [
      "[data-products-search]",
      "[data-products-category]",
      "[data-products-status]",
    ].forEach((selector) => {
      $(selector)?.addEventListener("input", renderProducts);
      $(selector)?.addEventListener("change", renderProducts);
    });
    $("[data-admin-products]").addEventListener(
      "click",
      async function (event) {
        const button = event.target.closest("[data-delete-product]");
        if (!button) return;
        const id = button.getAttribute("data-delete-product");
        const remove = window.AynimUI
          ? await window.AynimUI.confirm("این محصول حذف شود؟", {
              title: "حذف محصول",
              danger: true,
            })
          : true;
        if (!remove) return;
        saveProducts(seedProducts().filter((product) => product.id !== id));
        renderProducts();
        if (window.AynimProductStore) window.AynimProductStore.sync();
        showMessage("محصول حذف شد.");
      },
    );
  }

  function renderCustomers() {
    const tbody = $("[data-admin-customers]");
    if (!tbody) return;
    const search = ($("[data-customers-search]")?.value || "")
      .trim()
      .toLowerCase();
    const status = $("[data-customers-status]")?.value || "";
    const customers = window.AynimAuth.getCustomers().filter((user) => {
      const matches = `${user.fullName} ${user.phone} ${user.email || ""}`
        .toLowerCase()
        .includes(search);
      return (
        matches &&
        (!status ||
          status === "همه مشتریان" ||
          (status === "فعال"
            ? user.status === "active"
            : user.status !== "active"))
      );
    });
    tbody.innerHTML = customers.length
      ? customers
          .map((user) => {
            const date = new Date(user.createdAt).toLocaleDateString("fa-IR");
            const active = user.status === "active";
            return `<tr>
        <td><div class="table__user"><span class="table__avatar">${escapeHTML(user.fullName.trim().charAt(0))}</span><a class="table__cell--bold" href="customer-detail.html?id=${encodeURIComponent(user.id)}">${escapeHTML(user.fullName)}</a></div></td>
        <td class="table__cell--muted">${escapeHTML(user.email || "—")}</td>
        <td>${escapeHTML(user.phone)}</td>
        <td><span class="badge ${active ? "badge--active" : "badge--inactive"}">${active ? "فعال" : "غیرفعال"}</span></td>
        <td class="table__cell--muted">${date}</td>
        <td><div class="table__actions"><button type="button" class="btn btn--icon" data-toggle-customer="${escapeHTML(user.id)}" title="${active ? "غیرفعال کردن" : "فعال کردن"}"><i class="${active ? "ri-user-forbid-line" : "ri-user-follow-line"}"></i></button><button type="button" class="btn btn--icon" data-delete-customer="${escapeHTML(user.id)}" title="حذف مشتری"><i class="ri-delete-bin-line"></i></button></div></td>
      </tr>`;
          })
          .join("")
      : '<tr><td colspan="6" class="admin-empty">هنوز مشتری‌ای ثبت‌نام نکرده است.</td></tr>';
  }

  function setupCustomersPage() {
    const tbody = $("[data-admin-customers]");
    if (!tbody) return;
    renderCustomers();
    const createPanel = $("[data-customer-create-panel]");
    const createToggle = $("[data-toggle-customer-form]");
    const createForm = $("[data-customer-create-form]");
    const cancelCreate = $("[data-cancel-customer-form]");
    createToggle?.addEventListener("click", function () {
      if (!createPanel) return;
      createPanel.hidden = !createPanel.hidden;
      createToggle.setAttribute("aria-expanded", String(!createPanel.hidden));
      if (!createPanel.hidden)
        createPanel.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    cancelCreate?.addEventListener("click", function () {
      createPanel.hidden = true;
      createToggle?.setAttribute("aria-expanded", "false");
      createForm?.reset();
    });
    createForm?.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!createForm.checkValidity()) {
        createForm.reportValidity();
        return;
      }
      const button = createForm.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        const data = new FormData(createForm);
        await window.AynimAuth.createCustomerByAdmin({
          fullName: data.get("fullName"),
          phone: data.get("phone"),
          email: data.get("email"),
          password: data.get("password"),
        });
        createForm.reset();
        createPanel.hidden = true;
        createToggle?.setAttribute("aria-expanded", "false");
        renderCustomers();
        showMessage("حساب مشتری با موفقیت ایجاد شد.");
      } catch (error) {
        showMessage(error.message || "ایجاد حساب مشتری انجام نشد.", "error");
      } finally {
        button.disabled = false;
      }
    });
    $(".admin-search")?.addEventListener("submit", (event) =>
      event.preventDefault(),
    );
    $("[data-customers-search]")?.addEventListener("input", renderCustomers);
    $("[data-customers-status]")?.addEventListener("change", renderCustomers);
    tbody.addEventListener("click", async function (event) {
      const toggle = event.target.closest("[data-toggle-customer]");
      const remove = event.target.closest("[data-delete-customer]");
      if (toggle) {
        const user = window.AynimAuth.getCustomers().find(
          (item) => item.id === toggle.getAttribute("data-toggle-customer"),
        );
        if (!user) return;
        window.AynimAuth.updateCustomerStatus(
          user.id,
          user.status === "active" ? "inactive" : "active",
        );
        renderCustomers();
        showMessage("وضعیت مشتری به‌روزرسانی شد.");
      }
      if (remove) {
        const approved = window.AynimUI
          ? await window.AynimUI.confirm("این مشتری از فهرست حذف شود؟", {
              title: "حذف مشتری",
              danger: true,
            })
          : true;
        if (!approved) return;
        window.AynimAuth.deleteCustomer(
          remove.getAttribute("data-delete-customer"),
        );
        renderCustomers();
        showMessage("مشتری حذف شد.");
      }
    });
  }

  function renderOrders() {
    const tbody = $("[data-admin-orders]");
    if (!tbody) return;
    const search = ($("[data-orders-search]")?.value || "")
      .trim()
      .toLowerCase();
    const status = $("[data-orders-status]")?.value || "";
    const sort = $("[data-orders-sort]")?.value || "newest";
    let orders = window.AynimOrders
      ? window.AynimOrders.getAll().map((order) => ({
          id: order.id,
          name: order.customer?.fullName || "مشتری",
          date: new Date(order.createdAt).toLocaleDateString("fa-IR"),
          timestamp: Date.parse(order.createdAt) || 0,
          price: Number(order.total) || 0,
          status: order.status || "ثبت شده",
          source: "customer",
        }))
      : [];
    orders = orders.filter(
      (order) =>
        `${order.id} ${order.name}`.toLowerCase().includes(search) &&
        (!status || order.status === status),
    );
    if (sort === "oldest") orders.sort((a, b) => a.timestamp - b.timestamp);
    else if (sort === "amount-desc") orders.sort((a, b) => b.price - a.price);
    else orders.sort((a, b) => b.timestamp - a.timestamp);

    const totalPages = Math.max(1, Math.ceil(orders.length / ORDER_PAGE_SIZE));
    orderPage = Math.min(orderPage, totalPages);
    const start = (orderPage - 1) * ORDER_PAGE_SIZE;
    const visibleOrders = orders.slice(start, start + ORDER_PAGE_SIZE);
    tbody.innerHTML = visibleOrders.length
      ? visibleOrders
          .map((order) => {
            const availableStatuses = window.AynimOrders?.statuses || [
              "ثبت شده",
              "در حال پردازش",
              "ارسال شده",
              "تکمیل شده",
              "لغو شده",
            ];
            return `<tr>
        <td class="table__cell--bold">#${escapeHTML(order.id)}</td>
        <td><div class="table__user"><span class="table__avatar">${escapeHTML(order.name.charAt(0))}</span><span>${escapeHTML(order.name)}</span></div></td>
        <td class="table__cell--muted">${escapeHTML(order.date)}</td>
        <td class="table__cell--bold">${numberText(order.price)}</td>
        <td><span class="badge ${statusClass(order.status)}">${escapeHTML(order.status)}</span></td>
        <td><div class="table__actions"><select class="admin-select admin-select--small" data-order-source="customer" data-order-status="${escapeHTML(order.id)}" aria-label="تغییر وضعیت سفارش">${availableStatuses.map((item) => `<option value="${escapeHTML(item)}" ${item === order.status ? "selected" : ""}>${escapeHTML(item)}</option>`).join("")}</select><a href="order-detail.html?id=${encodeURIComponent(order.id)}" class="btn btn--icon" title="جزئیات"><i class="ri-arrow-left-s-line"></i></a></div></td>
      </tr>`;
          })
          .join("")
      : '<tr><td colspan="6" class="admin-empty">هنوز سفارشی ثبت نشده است.</td></tr>';

    const pagination = $(".pagination");
    if (pagination) {
      pagination.replaceChildren();
      pagination.hidden = totalPages <= 1;
      if (totalPages > 1) {
        const addPage = (page, label, active, disabled) => {
          const link = document.createElement("a");
          link.href = "#orders";
          link.textContent = label;
          if (active) link.classList.add("is-active");
          if (disabled) {
            link.setAttribute("aria-disabled", "true");
            link.tabIndex = -1;
          } else
            link.addEventListener("click", (event) => {
              event.preventDefault();
              orderPage = page;
              renderOrders();
            });
          pagination.appendChild(link);
        };
        addPage(Math.max(1, orderPage - 1), "قبلی", false, orderPage === 1);
        for (let page = 1; page <= totalPages; page += 1)
          addPage(page, numberText(page), page === orderPage, false);
        addPage(
          Math.min(totalPages, orderPage + 1),
          "بعدی",
          false,
          orderPage === totalPages,
        );
      }
    }
  }

  function setupOrdersPage() {
    const tbody = $("[data-admin-orders]");
    if (!tbody) return;
    renderOrders();
    $(".admin-search")?.addEventListener("submit", (event) =>
      event.preventDefault(),
    );
    $("[data-orders-search]")?.addEventListener("input", () => {
      orderPage = 1;
      renderOrders();
    });
    $("[data-orders-status]")?.addEventListener("change", () => {
      orderPage = 1;
      renderOrders();
    });
    $("[data-orders-sort]")?.addEventListener("change", () => {
      orderPage = 1;
      renderOrders();
    });
    tbody.addEventListener("change", function (event) {
      const select = event.target.closest("[data-order-status]");
      if (!select) return;
      if (
        window.AynimOrders.updateStatus(
          select.dataset.orderStatus,
          select.value,
        )
      ) {
        renderOrders();
        updateDashboard();
        showMessage("وضعیت سفارش به‌روزرسانی شد.");
      } else {
        showMessage(
          "تغییر وضعیت انجام نشد؛ موجودی محصولات را بررسی کنید.",
          "error",
        );
        renderOrders();
      }
    });
  }

  function updateDashboard() {
    const orders = window.AynimOrders ? window.AynimOrders.getAll() : [];
    const customers = window.AynimAuth ? window.AynimAuth.getCustomers() : [];
    const orderBadge = document.querySelector(
      '.admin-sidebar__link[href="orders.html"] .admin-sidebar__badge',
    );
    if (orderBadge) {
      orderBadge.textContent = numberText(orders.length);
      orderBadge.hidden = orders.length === 0;
    }
    const comments = (() => {
      try {
        return JSON.parse(localStorage.getItem("aynim-comments-v1") || "[]");
      } catch (error) {
        return [];
      }
    })();
    const pendingComments = comments.filter(
      (item) => item.status === "در انتظار تایید",
    ).length;
    const commentBadge = document.querySelector(
      '.admin-sidebar__link[href="comments.html"] .admin-sidebar__badge',
    );
    if (commentBadge) {
      commentBadge.textContent = numberText(pendingComments);
      commentBadge.hidden = pendingComments === 0;
    }

    const stats = $(".stats");
    if (!stats) return;
    const values = stats.querySelectorAll(".stat__value");
    const revenue = orders
      .filter((order) => order.status !== "لغو شده")
      .reduce((sum, item) => sum + (Number(item.total) || 0), 0);
    if (values[0]) values[0].textContent = numberText(orders.length);
    if (values[1]) values[1].textContent = `${numberText(revenue)} تومان`;
    if (values[2]) values[2].textContent = numberText(customers.length);
    if (values[3])
      values[3].textContent = numberText(
        orders.filter((item) =>
          ["ثبت شده", "در حال پردازش"].includes(item.status),
        ).length,
      );
    const labels = stats.querySelectorAll(".stat__label");
    if (labels[0]) labels[0].textContent = "کل سفارش‌ها";
    if (labels[1]) labels[1].textContent = "مجموع مبلغ سفارش‌ها";
    if (labels[2]) labels[2].textContent = "مشتریان ثبت‌نام‌شده";
    if (labels[3]) labels[3].textContent = "سفارش‌های در انتظار";
    stats.querySelectorAll(".stat__trend").forEach((node) => node.remove());

    const recentBody = $("[data-dashboard-orders]");
    if (recentBody) {
      const recent = orders
        .slice()
        .sort(
          (a, b) =>
            (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
        )
        .slice(0, 5);
      recentBody.innerHTML = recent.length
        ? recent
            .map((order) => {
              const name = order.customer?.fullName || "مشتری";
              return `<tr><td class="table__cell--bold">#${escapeHTML(order.id)}</td><td><div class="table__user"><span class="table__avatar">${escapeHTML(name.charAt(0))}</span><span>${escapeHTML(name)}</span></div></td><td class="table__cell--muted">${new Date(order.createdAt).toLocaleDateString("fa-IR")}</td><td class="table__cell--bold">${numberText(order.total)} تومان</td><td><span class="badge ${statusClass(order.status)}">${escapeHTML(order.status || "ثبت شده")}</span></td><td><a class="btn btn--icon" href="order-detail.html?id=${encodeURIComponent(order.id)}" title="جزئیات"><i class="ri-arrow-left-s-line"></i></a></td></tr>`;
            })
            .join("")
        : '<tr><td colspan="6" class="admin-empty">هنوز سفارشی ثبت نشده است.</td></tr>';
    }
  }

  window.addEventListener("storage", function (event) {
    if (
      [
        PRODUCTS_KEY,
        "aynim-product-overrides-v1",
        "aynim-deleted-product-ids-v1",
        "aynim-product-discounts-v1",
      ].includes(event.key)
    ) {
      renderProducts();
      updateDashboard();
    }
    if (event.key === "aynim-orders-v1") {
      renderOrders();
      updateDashboard();
    }
    if (event.key === "aynim-users-v1") {
      renderCustomers();
      updateDashboard();
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    if (!window.AynimAuth || !requireAdmin()) return;
    setupAdminHeader();
    setupAdminNavigation();
    setupProductsPage();
    setupProductForm();
    setupCustomersPage();
    setupOrdersPage();
    updateDashboard();
    window.addEventListener("aynim:orders-updated", () => {
      renderOrders();
      updateDashboard();
    });
    window.addEventListener("aynim:products-updated", () => {
      renderProducts();
      updateDashboard();
    });
    window.addEventListener("aynim:categories-updated", function () {
      const select = $("#category", $("#admin-product-form") || document);
      if (select && window.AynimCategories)
        window.AynimCategories.populateSelect(select, {
          placeholder: "انتخاب دسته‌بندی…",
        });
      renderProducts();
    });
    window.addEventListener("aynim:comments-updated", updateDashboard);
    window.addEventListener("aynim:customers-updated", function () {
      renderCustomers();
      updateDashboard();
    });
  });
})();
