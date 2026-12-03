/* ======================================================================
   Aynim - Frontend demo authentication
   Users and password hashes are stored in LocalStorage for this stage.
   This is not production authentication; PHP/MySQL will replace it.
   ====================================================================== */
(function () {
  const USERS_KEY = 'aynim-users-v1';
  const LOCAL_SESSION_KEY = 'aynim-session-v1';
  const SESSION_KEY = 'aynim-session-temp-v1';
  const ADMIN_EMAIL = 'admin@aynim.ir';
  const ADMIN_PASSWORD = 'Aynim@1405';

  function readUsers() {
    try {
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
      return Array.isArray(users) ? users : [];
    } catch (error) {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function normalizeDigits(value) {
    return String(value || '').replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
      .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  }

  function normalizePhone(value) {
    return normalizeDigits(value).replace(/[\s-]/g, '');
  }

  async function hashPassword(password) {
    if (!window.crypto || !window.crypto.subtle) {
      throw new Error('برای ورود و ثبت‌نام، پروژه را با Live Server یا یک سرور محلی اجرا کنید.');
    }
    const bytes = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function ensureAdmin() {
    const users = readUsers();
    const existing = users.find(user => user.role === 'admin');
    if (existing) return;

    users.push({
      id: 'admin-aynim',
      fullName: 'مدیر آینیم',
      phone: '',
      email: ADMIN_EMAIL,
      passwordHash: await hashPassword(ADMIN_PASSWORD),
      role: 'admin',
      status: 'active',
      createdAt: new Date().toISOString()
    });
    saveUsers(users);
  }

  function setSession(user, remember) {
    const session = JSON.stringify({ userId: user.id, role: user.role });
    localStorage.removeItem(LOCAL_SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (remember) localStorage.setItem(LOCAL_SESSION_KEY, session);
    else sessionStorage.setItem(SESSION_KEY, session);
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null');
    } catch (error) {
      return null;
    }
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session) return null;
    return readUsers().find(user => user.id === session.userId && user.role === session.role) || null;
  }

  function logout() {
    localStorage.removeItem(LOCAL_SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  async function register(data) {
    const fullName = String(data.fullName || '').trim();
    const phone = normalizePhone(data.phone);
    const email = String(data.email || '').trim().toLowerCase();
    const password = String(data.password || '');

    if (fullName.length < 3) throw new Error('نام و نام خانوادگی را کامل وارد کنید.');
    if (!/^09\d{9}$/.test(phone)) throw new Error('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.');
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('آدرس ایمیل معتبر نیست.');
    if (password.length < 8) throw new Error('رمز عبور باید حداقل ۸ کاراکتر باشد.');

    const users = readUsers();
    if (users.some(user => user.phone === phone)) throw new Error('این شماره موبایل قبلاً ثبت‌نام کرده است.');
    if (email && users.some(user => user.email && user.email.toLowerCase() === email)) {
      throw new Error('این ایمیل قبلاً ثبت شده است.');
    }

    const user = {
      id: `user-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      fullName,
      phone,
      email,
      passwordHash: await hashPassword(password),
      role: 'customer',
      status: 'active',
      createdAt: new Date().toISOString()
    };

    users.push(user);
    saveUsers(users);
    setSession(user, true);
    return user;
  }

  async function login(identifier, password, role, remember) {
    const value = String(identifier || '').trim();
    const normalizedPhone = normalizePhone(value);
    const normalizedEmail = value.toLowerCase();
    const users = readUsers();
    const user = users.find(item => {
      if (item.role !== role) return false;
      return role === 'admin'
        ? item.email.toLowerCase() === normalizedEmail
        : item.phone === normalizedPhone || (item.email && item.email.toLowerCase() === normalizedEmail);
    });

    if (!user || user.passwordHash !== await hashPassword(password)) {
      throw new Error('شماره موبایل یا رمز عبور اشتباه است.');
    }
    if (user.status !== 'active') throw new Error('حساب کاربری شما غیرفعال است.');
    setSession(user, remember);
    return user;
  }

  function getCustomers() {
    return readUsers().filter(user => user.role === 'customer');
  }

  function updateCustomerStatus(userId, status) {
    const users = readUsers();
    const user = users.find(item => item.id === userId && item.role === 'customer');
    if (!user) return false;
    user.status = status;
    saveUsers(users);
    return true;
  }

  function deleteCustomer(userId) {
    saveUsers(readUsers().filter(user => user.id !== userId || user.role !== 'customer'));
  }

  window.AynimAuth = {
    ensureAdmin,
    register,
    login,
    logout,
    getCurrentUser,
    getCustomers,
    updateCustomerStatus,
    deleteCustomer,
    normalizePhone,
    adminEmail: ADMIN_EMAIL
  };

  document.addEventListener('DOMContentLoaded', async function () {
    try {
      await ensureAdmin();
    } catch (error) {
      // The login form will display the error when the user submits it.
    }

    document.querySelectorAll('[data-auth-logout]').forEach(link => {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        logout();
        window.location.href = link.getAttribute('href') || '../pages/login.html';
      });
    });

    const currentUser = getCurrentUser();
    if (currentUser) {
      document.querySelectorAll('[data-user-name]').forEach(node => node.textContent = currentUser.fullName);
      document.querySelectorAll('[data-user-email]').forEach(node => node.textContent = currentUser.email || currentUser.phone);
      document.querySelectorAll('[data-user-phone]').forEach(node => node.textContent = currentUser.phone);
      document.querySelectorAll('.user-sidebar__avatar').forEach(node => node.textContent = currentUser.fullName.trim().charAt(0));
    }

    const messageBox = document.querySelector('[data-auth-message]');
    const showAuthMessage = message => {
      if (!messageBox) return;
      messageBox.textContent = message;
      messageBox.classList.add('is-visible');
    };

    const loginForm = document.getElementById('customer-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const button = loginForm.querySelector('button[type="submit"]');
        button.disabled = true;
        if (messageBox) messageBox.classList.remove('is-visible');
        try {
          const data = new FormData(loginForm);
          await login(data.get('phone'), data.get('password'), 'customer', data.get('remember') === 'on');
          window.location.href = '../user/index.html';
        } catch (error) {
          showAuthMessage(error.message || 'ورود انجام نشد.');
          button.disabled = false;
        }
      });
    }

    const registerForm = document.getElementById('customer-register-form');
    if (registerForm) {
      registerForm.addEventListener('submit', async function (event) {
        event.preventDefault();
        const button = registerForm.querySelector('button[type="submit"]');
        button.disabled = true;
        if (messageBox) messageBox.classList.remove('is-visible');
        try {
          const data = new FormData(registerForm);
          await register({
            fullName: data.get('fullName'),
            phone: data.get('phone'),
            email: data.get('email'),
            password: data.get('password')
          });
          window.location.href = '../user/index.html';
        } catch (error) {
          showAuthMessage(error.message || 'ثبت‌نام انجام نشد.');
          button.disabled = false;
        }
      });
    }
  });
})();
