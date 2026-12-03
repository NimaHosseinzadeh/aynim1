/* ======================================================================
   Aynim - Admin demo tools: guard, customers, products and sample orders
   ====================================================================== */
(function () {
  const PRODUCTS_KEY = 'aynim-admin-products-v1';
  const ORDERS_KEY = 'aynim-demo-orders-v1';
  const $ = (selector, root = document) => root.querySelector(selector);

  function toEnglishDigits(value) {
    return String(value).replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
  }

  function numberText(value) {
    return Number(value || 0).toLocaleString('fa-IR');
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function showMessage(message) {
    let box = $('[data-admin-message]');
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('data-admin-message', '');
      box.className = 'admin-feedback';
      const content = $('.admin-content__inner');
      if (content) content.prepend(box);
    }
    if (box) {
      box.textContent = message;
      box.classList.add('admin-feedback--show');
      window.setTimeout(() => box.classList.remove('admin-feedback--show'), 2600);
    }
  }

  function requireAdmin() {
    const user = window.AynimAuth && window.AynimAuth.getCurrentUser();
    if (!user || user.role !== 'admin') {
      window.location.replace('login.html');
      return false;
    }
    return true;
  }

  function setupAdminHeader() {
    const user = window.AynimAuth.getCurrentUser();
    const name = $('.admin-topbar__name');
    const avatar = $('.admin-topbar__avatar');
    if (name && user) name.textContent = user.fullName;
    if (avatar && user) avatar.textContent = user.fullName.trim().charAt(0);

    const actions = $('.admin-topbar__actions');
    if (actions && ! $('[data-admin-logout]', actions)) {
      const logout = document.createElement('button');
      logout.type = 'button';
      logout.className = 'admin-topbar__action';
      logout.setAttribute('data-admin-logout', '');
      logout.title = 'خروج از پنل';
      logout.innerHTML = '<i class="ri-logout-box-r-line"></i>';
      logout.addEventListener('click', function () {
        window.AynimAuth.logout();
        window.location.href = 'login.html';
      });
      actions.appendChild(logout);
    }
  }

  function seedProducts() {
    const saved = localStorage.getItem(PRODUCTS_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (error) { /* create clean sample data */ }
    }

    const products = [
      { id: 'demo-014', code: '014', title: 'تی شرت دو رو چاپ مردانه مدل ۰۳۷', category: 'پیراهن', price: 868000, stock: 24, status: 'فعال', image: '014.jpg', description: '' },
      { id: 'demo-013', code: '013', title: 'شومیز زنانه درسا مدل ۰۸۵۱', category: 'پیراهن', price: 697000, stock: 8, status: 'فعال', image: '013.jpg', description: '' },
      { id: 'demo-012', code: '012', title: 'تی شرت آستین کوتاه یقه گرد مدل ۰۳۹', category: 'پیراهن', price: 887000, stock: 0, status: 'فعال', image: '012.jpg', description: '' },
      { id: 'demo-h1', code: 'h1', title: 'هودی کلاه‌دار مدل ۱۰۱', category: 'هودی', price: 1090000, stock: 15, status: 'فعال', image: 'h1.jpg', description: '' }
    ];
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    return products;
  }

  function saveProducts(products) {
    localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
  }

  function seedOrders() {
    const saved = localStorage.getItem(ORDERS_KEY);
    if (saved) {
      try { return JSON.parse(saved); } catch (error) { /* seed sample rows */ }
    }
    const orders = [
      { id: 'A-1024', name: 'مریم احمدی', date: '۱۴۰۵/۰۴/۱۲', price: 2850000, status: 'پرداخت شده' },
      { id: 'A-1023', name: 'رضا کریمی', date: '۱۴۰۵/۰۴/۱۲', price: 1450000, status: 'در انتظار' },
      { id: 'A-1022', name: 'سارا رضایی', date: '۱۴۰۵/۰۴/۱۱', price: 4200000, status: 'ارسال شده' },
      { id: 'A-1021', name: 'علی موسوی', date: '۱۴۰۵/۰۴/۱۱', price: 980000, status: 'لغو شده' }
    ];
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    return orders;
  }

  function saveOrders(orders) {
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }

  function statusClass(status) {
    const classes = {
      'فعال': 'badge--active', 'غیرفعال': 'badge--inactive', 'ناموجود': 'badge--inactive',
      'در انتظار': 'badge--pending', 'در انتظار پرداخت': 'badge--pending',
      'پرداخت شده': 'badge--paid', 'در حال پردازش': 'badge--pending',
      'ارسال شده': 'badge--shipped', 'تکمیل شده': 'badge--paid', 'لغو شده': 'badge--canceled'
    };
    return classes[status] || 'badge--pending';
  }

  function renderProducts() {
    const tbody = $('[data-admin-products]');
    if (!tbody) return;
    const search = ($('[data-products-search]')?.value || '').trim().toLowerCase();
    const category = $('[data-products-category]')?.value || '';
    const status = $('[data-products-status]')?.value || '';
    const products = seedProducts().filter(product => {
      const matchesSearch = `${product.title} ${product.code}`.toLowerCase().includes(search);
      const matchesCategory = !category || category === 'همه دسته‌ها' || product.category === category;
      const currentStatus = Number(product.stock) <= 0 ? 'ناموجود' : product.status;
      const matchesStatus = !status || status === 'همه وضعیت‌ها' || currentStatus === status;
      return matchesSearch && matchesCategory && matchesStatus;
    });

    tbody.innerHTML = products.length ? products.map(product => {
      const image = product.imageData || `../assets/images/${encodeURIComponent(product.image || 'aynim-high-resolution-logo.png')}`;
      const currentStatus = Number(product.stock) <= 0 ? 'ناموجود' : product.status;
      return `<tr>
        <td><div class="product-cell"><img class="product-cell__img" src="${image}" alt=""><div><div class="product-cell__name">${escapeHTML(product.title)}</div><div class="product-cell__code">کد: ${escapeHTML(product.code || '---')}</div></div></div></td>
        <td>${escapeHTML(product.category)}</td>
        <td class="table__cell--bold">${numberText(product.price)}</td>
        <td>${numberText(product.stock)}</td>
        <td><span class="badge ${statusClass(currentStatus)}">${currentStatus}</span></td>
        <td><div class="table__actions"><a href="product-add.html?id=${encodeURIComponent(product.id)}" class="btn btn--icon" title="ویرایش"><i class="ri-edit-line"></i></a><button type="button" class="btn btn--icon" data-delete-product="${escapeHTML(product.id)}" title="حذف"><i class="ri-delete-bin-line"></i></button></div></td>
      </tr>`;
    }).join('') : '<tr><td colspan="6" class="admin-empty">محصولی با این مشخصات پیدا نشد.</td></tr>';
  }

  async function readProductImage(file) {
    if (!file) return '';
    if (!file.type.startsWith('image/')) throw new Error('فایل انتخاب‌شده باید تصویر باشد.');
    const source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('خواندن تصویر با خطا مواجه شد.'));
      reader.readAsDataURL(file);
    });
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('تصویر قابل خواندن نیست.'));
      img.src = source;
    });
    const scale = Math.min(1, 700 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.72);
  }

  function setupProductForm() {
    const form = $('#admin-product-form');
    if (!form) return;
    const params = new URLSearchParams(window.location.search);
    const editId = params.get('id');
    const products = seedProducts();
    const existing = products.find(product => product.id === editId);
    const fields = {
      title: $('#title', form), category: $('#category', form), code: $('#code', form),
      price: $('#price', form), oldPrice: $('#price-old', form), description: $('#desc', form),
      stock: $('#stock', form), status: $('#status', form)
    };

    if (existing) {
      if (fields.title) fields.title.value = existing.title;
      if (fields.category) fields.category.value = existing.category;
      if (fields.code) fields.code.value = existing.code || '';
      if (fields.price) fields.price.value = existing.price;
      if (fields.oldPrice) fields.oldPrice.value = existing.oldPrice || '';
      if (fields.description) fields.description.value = existing.description || '';
      if (fields.stock) fields.stock.value = existing.stock;
      if (fields.status) fields.status.value = existing.status;
      const title = $('.admin-head__title');
      if (title) title.textContent = 'ویرایش محصول';
      const submit = $('button[type="submit"]', form);
      if (submit) submit.innerHTML = '<i class="ri-check-line"></i> ذخیره تغییرات';
    }

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      const title = fields.title.value.trim();
      const category = fields.category.value;
      const code = fields.code.value.trim();
      const price = Number(toEnglishDigits(fields.price.value));
      const oldPrice = Number(toEnglishDigits(fields.oldPrice.value)) || null;
      const stock = Number(toEnglishDigits(fields.stock.value)) || 0;
      if (!title || !category || category === 'انتخاب کنید…' || !Number.isFinite(price) || price <= 0) {
        showMessage('نام، دسته‌بندی و قیمت معتبر را وارد کنید.');
        return;
      }
      const currentProducts = seedProducts();
      if (code && currentProducts.some(product => product.code === code && product.id !== editId)) {
        showMessage('این کد محصول قبلاً استفاده شده است.');
        return;
      }
      const fileInput = $('input[type="file"]', form);
      let imageData = existing?.imageData || '';
      try {
        if (fileInput?.files?.[0]) imageData = await readProductImage(fileInput.files[0]);
      } catch (error) {
        showMessage(error.message);
        return;
      }

      const product = {
        id: existing ? existing.id : `product-${Date.now()}`,
        title, category, code: code || `P${Date.now().toString().slice(-5)}`,
        price, oldPrice, description: fields.description.value.trim(), stock,
        status: fields.status.value, image: existing?.image || 'aynim-high-resolution-logo.png', imageData
      };
      if (existing) {
        const index = currentProducts.findIndex(item => item.id === existing.id);
        currentProducts[index] = product;
      } else {
        currentProducts.unshift(product);
      }
      try {
        saveProducts(currentProducts);
      } catch (error) {
        showMessage('فضای LocalStorage کافی نیست؛ تصویر کوچک‌تری انتخاب کنید.');
        return;
      }
      window.location.href = 'products.html';
    });
  }

  function setupProductsPage() {
    if (!$('[data-admin-products]')) return;
    renderProducts();
    $('.admin-search')?.addEventListener('submit', event => event.preventDefault());
    ['[data-products-search]', '[data-products-category]', '[data-products-status]'].forEach(selector => {
      $(selector)?.addEventListener('input', renderProducts);
      $(selector)?.addEventListener('change', renderProducts);
    });
    $('[data-admin-products]').addEventListener('click', function (event) {
      const button = event.target.closest('[data-delete-product]');
      if (!button) return;
      if (!window.confirm('این محصول حذف شود؟')) return;
      const id = button.getAttribute('data-delete-product');
      saveProducts(seedProducts().filter(product => product.id !== id));
      renderProducts();
      showMessage('محصول حذف شد.');
    });
  }

  function renderCustomers() {
    const tbody = $('[data-admin-customers]');
    if (!tbody) return;
    const search = ($('[data-customers-search]')?.value || '').trim().toLowerCase();
    const status = $('[data-customers-status]')?.value || '';
    const customers = window.AynimAuth.getCustomers().filter(user => {
      const matches = `${user.fullName} ${user.phone} ${user.email || ''}`.toLowerCase().includes(search);
      return matches && (!status || status === 'همه مشتریان' || (status === 'فعال' ? user.status === 'active' : user.status !== 'active'));
    });
    tbody.innerHTML = customers.length ? customers.map(user => {
      const date = new Date(user.createdAt).toLocaleDateString('fa-IR');
      const active = user.status === 'active';
      return `<tr>
        <td><div class="table__user"><span class="table__avatar">${escapeHTML(user.fullName.trim().charAt(0))}</span><span class="table__cell--bold">${escapeHTML(user.fullName)}</span></div></td>
        <td class="table__cell--muted">${escapeHTML(user.email || '—')}</td>
        <td>${escapeHTML(user.phone)}</td>
        <td><span class="badge ${active ? 'badge--active' : 'badge--inactive'}">${active ? 'فعال' : 'غیرفعال'}</span></td>
        <td class="table__cell--muted">${date}</td>
        <td><div class="table__actions"><button type="button" class="btn btn--icon" data-toggle-customer="${escapeHTML(user.id)}" title="${active ? 'غیرفعال کردن' : 'فعال کردن'}"><i class="${active ? 'ri-user-forbid-line' : 'ri-user-follow-line'}"></i></button><button type="button" class="btn btn--icon" data-delete-customer="${escapeHTML(user.id)}" title="حذف مشتری"><i class="ri-delete-bin-line"></i></button></div></td>
      </tr>`;
    }).join('') : '<tr><td colspan="6" class="admin-empty">هنوز مشتری‌ای ثبت‌نام نکرده است.</td></tr>';
  }

  function setupCustomersPage() {
    const tbody = $('[data-admin-customers]');
    if (!tbody) return;
    renderCustomers();
    $('.admin-search')?.addEventListener('submit', event => event.preventDefault());
    $('[data-customers-search]')?.addEventListener('input', renderCustomers);
    $('[data-customers-status]')?.addEventListener('change', renderCustomers);
    tbody.addEventListener('click', function (event) {
      const toggle = event.target.closest('[data-toggle-customer]');
      const remove = event.target.closest('[data-delete-customer]');
      if (toggle) {
        const user = window.AynimAuth.getCustomers().find(item => item.id === toggle.getAttribute('data-toggle-customer'));
        if (!user) return;
        window.AynimAuth.updateCustomerStatus(user.id, user.status === 'active' ? 'inactive' : 'active');
        renderCustomers();
        showMessage('وضعیت مشتری به‌روزرسانی شد.');
      }
      if (remove) {
        if (!window.confirm('این مشتری از فهرست حذف شود؟')) return;
        window.AynimAuth.deleteCustomer(remove.getAttribute('data-delete-customer'));
        renderCustomers();
        showMessage('مشتری حذف شد.');
      }
    });
  }

  function renderOrders() {
    const tbody = $('[data-admin-orders]');
    if (!tbody) return;
    const search = ($('[data-orders-search]')?.value || '').trim().toLowerCase();
    const status = $('[data-orders-status]')?.value || '';
    const orders = seedOrders().filter(order => {
      return `${order.id} ${order.name}`.toLowerCase().includes(search) && (!status || status === 'همه وضعیت‌ها' || order.status === status);
    });
    tbody.innerHTML = orders.length ? orders.map(order => `<tr>
      <td class="table__cell--bold">#${escapeHTML(order.id)}</td>
      <td><div class="table__user"><span class="table__avatar">${escapeHTML(order.name.charAt(0))}</span><span>${escapeHTML(order.name)}</span></div></td>
      <td class="table__cell--muted">${escapeHTML(order.date)}</td>
      <td class="table__cell--bold">${numberText(order.price)}</td>
      <td><span class="badge ${statusClass(order.status)}">${escapeHTML(order.status)}</span></td>
      <td><select class="admin-select admin-select--small" data-order-status="${escapeHTML(order.id)}" aria-label="تغییر وضعیت سفارش">${['در انتظار', 'پرداخت شده', 'در حال پردازش', 'ارسال شده', 'تکمیل شده', 'لغو شده'].map(item => `<option ${item === order.status ? 'selected' : ''}>${item}</option>`).join('')}</select></td>
    </tr>`).join('') : '<tr><td colspan="6" class="admin-empty">سفارشی پیدا نشد.</td></tr>';
  }

  function setupOrdersPage() {
    const tbody = $('[data-admin-orders]');
    if (!tbody) return;
    renderOrders();
    $('.admin-search')?.addEventListener('submit', event => event.preventDefault());
    $('[data-orders-search]')?.addEventListener('input', renderOrders);
    $('[data-orders-status]')?.addEventListener('change', renderOrders);
    tbody.addEventListener('change', function (event) {
      const select = event.target.closest('[data-order-status]');
      if (!select) return;
      const orders = seedOrders();
      const order = orders.find(item => item.id === select.getAttribute('data-order-status'));
      if (!order) return;
      order.status = select.value;
      saveOrders(orders);
      renderOrders();
      showMessage('وضعیت سفارش ذخیره شد.');
    });
  }

  function updateDashboard() {
    if (!$('.stats')) return;
    const stats = $('.stats');
    const values = stats.querySelectorAll('.stat__value');
    const orders = seedOrders();
    const customers = window.AynimAuth.getCustomers();
    const products = seedProducts();
    if (values[0]) values[0].textContent = numberText(orders.length);
    if (values[1]) values[1].textContent = `${numberText(orders.reduce((sum, item) => sum + item.price, 0))} تومان`;
    if (values[2]) values[2].textContent = numberText(customers.length);
    if (values[3]) values[3].textContent = numberText(orders.filter(item => ['در انتظار', 'در حال پردازش'].includes(item.status)).length);
    const labels = stats.querySelectorAll('.stat__label');
    if (labels[0]) labels[0].textContent = 'سفارش‌های نمونه';
    if (labels[1]) labels[1].textContent = 'مجموع مبلغ نمونه سفارش‌ها';
    if (labels[2]) labels[2].textContent = 'مشتریان ثبت‌نام‌شده';
    if (labels[3]) labels[3].textContent = 'سفارش‌های در انتظار';
  }

  window.addEventListener('storage', function (event) {
    if (event.key === PRODUCTS_KEY) {
      renderProducts();
      updateDashboard();
    }
  });

  document.addEventListener('DOMContentLoaded', function () {
    if (!window.AynimAuth || !requireAdmin()) return;
    setupAdminHeader();
    setupProductsPage();
    setupProductForm();
    setupCustomersPage();
    setupOrdersPage();
    updateDashboard();
  });
})();
