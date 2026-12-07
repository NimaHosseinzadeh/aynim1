(function () {
  "use strict";

  const USERS_KEY = "aynim-users-v1";
  const LOCAL_SESSION_KEY = "aynim-session-v1";
  const SESSION_KEY = "aynim-session-temp-v1";
  const ATTEMPTS_KEY = "aynim-auth-attempts-v1";
  const ADMIN_USERNAME = "admin";
  const DEFAULT_ADMIN_PASSWORD = "admin";
  const ADMIN_SETUP_KEY = "aynim-admin-setup-v2";
  const ADMIN_PERMISSIONS = [
    "dashboard",
    "orders",
    "discounts",
    "banners",
    "products",
    "categories",
    "articles",
    "customers",
    "comments",
    "settings",
  ];
  const ADMIN_PERMISSION_LABELS = {
    dashboard: "داشبورد",
    orders: "سفارش‌ها",
    discounts: "تخفیف‌ها",
    banners: "بنرها",
    products: "محصولات",
    categories: "دسته‌بندی‌ها",
    articles: "مقالات",
    customers: "مشتریان",
    comments: "دیدگاه‌ها",
    settings: "تنظیمات فروشگاه",
  };
  const PBKDF2_ITERATIONS = 210000;
  const REMEMBER_DURATION = 30 * 24 * 60 * 60 * 1000;
  const SESSION_DURATION = 8 * 60 * 60 * 1000;
  const LOCK_DURATION = 5 * 60 * 1000;
  const MAX_ATTEMPTS = 5;
  let adminInitializationPromise = null;

  function readUsers() {
    try {
      const users = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
      return Array.isArray(users) ? users : [];
    } catch (error) {
      return [];
    }
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function normalizeDigits(value) {
    return String(value || "")
      .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  }

  function normalizePhone(value) {
    return normalizeDigits(value).replace(/[\s-]/g, "");
  }

  function bytesToBase64(bytes) {
    let binary = "";
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    return btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1)
      bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  function cryptoAvailable() {
    return Boolean(
      window.crypto &&
      window.crypto.subtle &&
      window.crypto.getRandomValues &&
      window.TextEncoder,
    );
  }

  async function sha256Hex(value) {
    const encoded = new TextEncoder().encode(String(value));
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  async function derivePassword(password, salt, iterations) {
    const key = await window.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(String(password)),
      "PBKDF2",
      false,
      ["deriveBits"],
    );
    const bits = await window.crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: salt, iterations: iterations, hash: "SHA-256" },
      key,
      256,
    );
    return new Uint8Array(bits);
  }

  async function hashPassword(password) {
    if (!cryptoAvailable())
      throw new Error(
        "مرورگر شما از رمزنگاری امن پشتیبانی نمی‌کند. لطفاً سایت را با مرورگر به‌روز و از طریق Live Server اجرا کنید.",
      );
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const hash = await derivePassword(password, salt, PBKDF2_ITERATIONS);
    return [
      "pbkdf2",
      PBKDF2_ITERATIONS,
      bytesToBase64(salt),
      bytesToBase64(hash),
    ].join("$");
  }

  async function verifyPassword(password, storedHash) {
    if (!cryptoAvailable() || !storedHash)
      return { valid: false, upgradedHash: null };
    const value = String(storedHash);
    if (value.startsWith("pbkdf2$")) {
      try {
        const parts = value.split("$");
        const iterations = Number(parts[1]);
        if (
          !Number.isInteger(iterations) ||
          iterations < 100000 ||
          iterations > 1000000
        )
          return { valid: false, upgradedHash: null };
        const calculated = await derivePassword(
          password,
          base64ToBytes(parts[2]),
          iterations,
        );
        const expected = base64ToBytes(parts[3]);
        if (calculated.length !== expected.length)
          return { valid: false, upgradedHash: null };
        let mismatch = 0;
        for (let index = 0; index < calculated.length; index += 1)
          mismatch |= calculated[index] ^ expected[index];
        return { valid: mismatch === 0, upgradedHash: null };
      } catch (error) {
        return { valid: false, upgradedHash: null };
      }
    }

    // Upgrade SHA-256 password records created by earlier project versions after a successful login.
    if (
      /^[a-f0-9]{64}$/i.test(value) &&
      (await sha256Hex(password)) === value.toLowerCase()
    ) {
      return { valid: true, upgradedHash: await hashPassword(password) };
    }
    return { valid: false, upgradedHash: null };
  }

  async function initializeAdmin() {
    const users = readUsers();
    let admins = users.filter((user) => user.role === "admin");
    let primary =
      admins.find((user) => user.isPrimaryAdmin) ||
      admins.find((user) => user.id === "admin-aynim") ||
      admins[0];
    const isFirstMigration = localStorage.getItem(ADMIN_SETUP_KEY) !== "2";

    if (!primary) {
      primary = {
        id: "admin-root-" + randomToken().slice(0, 10),
        fullName: "مدیر اصلی",
        username: ADMIN_USERNAME,
        email: "",
        phone: "",
        passwordHash: await hashPassword(DEFAULT_ADMIN_PASSWORD),
        role: "admin",
        adminType: "owner",
        isPrimaryAdmin: true,
        permissions: ADMIN_PERMISSIONS.slice(),
        status: "active",
        createdAt: new Date().toISOString(),
      };
      users.push(primary);
      saveUsers(users);
      localStorage.setItem(ADMIN_SETUP_KEY, "2");
      return primary;
    }

    if (isFirstMigration) {
      primary.fullName = primary.fullName || "مدیر اصلی";
      primary.username = ADMIN_USERNAME;
      primary.email = "";
      primary.role = "admin";
      primary.adminType = "owner";
      primary.isPrimaryAdmin = true;
      primary.permissions = ADMIN_PERMISSIONS.slice();
      primary.status = "active";
      primary.passwordHash = await hashPassword(DEFAULT_ADMIN_PASSWORD);

      admins
        .filter((user) => user.id !== primary.id)
        .forEach((user, index) => {
          user.adminType = "staff";
          user.isPrimaryAdmin = false;
          user.username =
            user.username ||
            String(user.email || "").split("@")[0] ||
            "manager" + (index + 1);
          user.permissions = Array.isArray(user.permissions)
            ? user.permissions.filter((permission) =>
                ADMIN_PERMISSIONS.includes(permission),
              )
            : ["dashboard"];
          user.status = user.status || "active";
        });
      saveUsers(users);
      localStorage.setItem(ADMIN_SETUP_KEY, "2");
    } else {
      primary.isPrimaryAdmin = true;
      primary.adminType = "owner";
      primary.username = ADMIN_USERNAME;
      primary.permissions = ADMIN_PERMISSIONS.slice();
      primary.status = "active";
      saveUsers(users);
    }
    return primary;
  }

  function ensureAdmin() {
    if (!adminInitializationPromise) {
      adminInitializationPromise = initializeAdmin().finally(function () {
        adminInitializationPromise = null;
      });
    }
    return adminInitializationPromise;
  }

  function randomToken() {
    const bytes = window.crypto.getRandomValues(new Uint8Array(24));
    return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  function setSession(user, remember) {
    const now = Date.now();
    const session = JSON.stringify({
      userId: user.id,
      role: user.role,
      token: randomToken(),
      issuedAt: now,
      expiresAt: now + (remember ? REMEMBER_DURATION : SESSION_DURATION),
    });
    localStorage.removeItem(LOCAL_SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    if (remember) localStorage.setItem(LOCAL_SESSION_KEY, session);
    else sessionStorage.setItem(SESSION_KEY, session);
  }

  function getSession() {
    try {
      const storedInLocal = Boolean(localStorage.getItem(LOCAL_SESSION_KEY));
      const raw =
        localStorage.getItem(LOCAL_SESSION_KEY) ||
        sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw);
      if (
        !session ||
        !session.userId ||
        !["admin", "customer"].includes(session.role)
      )
        return null;
      if (session.expiresAt && Number(session.expiresAt) <= Date.now()) {
        localStorage.removeItem(LOCAL_SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      // Expire older sessions created before timed sessions were introduced.
      if (!session.expiresAt) {
        session.expiresAt =
          Date.now() + (storedInLocal ? REMEMBER_DURATION : SESSION_DURATION);
        const serialized = JSON.stringify(session);
        if (storedInLocal) localStorage.setItem(LOCAL_SESSION_KEY, serialized);
        else sessionStorage.setItem(SESSION_KEY, serialized);
      }
      return session;
    } catch (error) {
      localStorage.removeItem(LOCAL_SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session) return null;
    return (
      readUsers().find(
        (user) =>
          user.id === session.userId &&
          user.role === session.role &&
          user.status === "active",
      ) || null
    );
  }

  function logout() {
    localStorage.removeItem(LOCAL_SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  function attemptsKey(role, identifier) {
    const normalized =
      role === "admin"
        ? String(identifier || "")
            .trim()
            .toLowerCase()
        : normalizePhone(identifier);
    return role + ":" + normalized;
  }

  function readAttempts() {
    try {
      return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || "{}") || {};
    } catch (error) {
      return {};
    }
  }

  function checkLoginLock(key) {
    const record = readAttempts()[key];
    if (record && Number(record.lockUntil) > Date.now()) {
      const remaining = Math.ceil((record.lockUntil - Date.now()) / 60000);
      throw new Error(
        "به دلیل چند تلاش ناموفق، ورود موقتاً محدود شده است. " +
          remaining +
          " دقیقه دیگر دوباره تلاش کنید.",
      );
    }
  }

  function registerFailedAttempt(key) {
    const attempts = readAttempts();
    const record =
      attempts[key] && attempts[key].startedAt > Date.now() - LOCK_DURATION
        ? attempts[key]
        : { count: 0, startedAt: Date.now(), lockUntil: 0 };
    record.count = Number(record.count || 0) + 1;
    if (record.count >= MAX_ATTEMPTS)
      record.lockUntil = Date.now() + LOCK_DURATION;
    attempts[key] = record;
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
    return record;
  }

  function clearFailedAttempts(key) {
    const attempts = readAttempts();
    delete attempts[key];
    localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(attempts));
  }

  async function register(data) {
    const fullName = String(data.fullName || "").trim();
    const phone = normalizePhone(data.phone);
    const email = String(data.email || "")
      .trim()
      .toLowerCase();
    const password = String(data.password || "");

    if (fullName.length < 3)
      throw new Error("نام و نام خانوادگی را کامل وارد کنید.");
    if (!/^09\d{9}$/.test(phone))
      throw new Error("شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new Error("آدرس ایمیل معتبر نیست.");
    if (password.length < 8)
      throw new Error("رمز عبور باید حداقل ۸ نویسه داشته باشد.");

    const users = readUsers();
    if (users.some((user) => user.phone === phone))
      throw new Error("این شماره موبایل قبلاً ثبت‌نام کرده است.");
    if (
      email &&
      users.some((user) => user.email && user.email.toLowerCase() === email)
    )
      throw new Error("این ایمیل قبلاً ثبت شده است.");

    const user = {
      id: "user-" + Date.now() + "-" + randomToken().slice(0, 8),
      fullName,
      phone,
      email,
      passwordHash: await hashPassword(password),
      role: "customer",
      status: "active",
      createdAt: new Date().toISOString(),
    };
    users.push(user);
    saveUsers(users);
    setSession(user, true);
    return user;
  }

  async function login(identifier, password, role, remember) {
    const value = String(identifier || "").trim();
    const key = attemptsKey(role, value);
    checkLoginLock(key);
    const normalizedPhone = normalizePhone(value);
    const normalizedEmail = value.toLowerCase();
    const users = readUsers();
    const user = users.find((item) => {
      if (item.role !== role) return false;
      return role === "admin"
        ? String(item.username || "").toLowerCase() === normalizedEmail ||
            String(item.email || "").toLowerCase() === normalizedEmail
        : item.phone === normalizedPhone ||
            (item.email && item.email.toLowerCase() === normalizedEmail);
    });

    const result = user
      ? await verifyPassword(String(password || ""), user.passwordHash)
      : { valid: false, upgradedHash: null };
    if (!user || !result.valid) {
      const attempt = registerFailedAttempt(key);
      if (attempt.lockUntil > Date.now())
        throw new Error(
          "اطلاعات ورود صحیح نیست. به دلیل چند تلاش ناموفق، ورود تا ۵ دقیقه محدود شد.",
        );
      throw new Error(
        role === "admin"
          ? "نام کاربری یا رمز عبور مدیر اشتباه است."
          : "شماره موبایل یا رمز عبور اشتباه است.",
      );
    }
    if (user.status !== "active")
      throw new Error(
        "حساب کاربری شما غیرفعال است. برای پیگیری با پشتیبانی تماس بگیرید.",
      );
    if (result.upgradedHash) {
      user.passwordHash = result.upgradedHash;
      saveUsers(users);
    }
    clearFailedAttempts(key);
    setSession(user, remember);
    return user;
  }

  function updateProfile(data) {
    const current = getCurrentUser();
    if (!current || current.role !== "customer")
      throw new Error("ابتدا وارد حساب کاربری شوید.");
    const fullName = String(data.fullName || "").trim();
    const phone = normalizePhone(data.phone);
    const email = String(data.email || "")
      .trim()
      .toLowerCase();
    if (fullName.length < 3)
      throw new Error("نام و نام خانوادگی را کامل وارد کنید.");
    if (!/^09\d{9}$/.test(phone)) throw new Error("شماره موبایل معتبر نیست.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new Error("آدرس ایمیل معتبر نیست.");
    const users = readUsers();
    if (users.some((user) => user.id !== current.id && user.phone === phone))
      throw new Error("این شماره موبایل قبلاً ثبت شده است.");
    if (
      email &&
      users.some(
        (user) =>
          user.id !== current.id &&
          user.email &&
          user.email.toLowerCase() === email,
      )
    )
      throw new Error("این ایمیل قبلاً ثبت شده است.");
    const user = users.find((item) => item.id === current.id);
    Object.assign(user, {
      fullName,
      phone,
      email,
      birthDate: String(data.birthDate || ""),
      gender: String(data.gender || ""),
    });
    saveUsers(users);
    return user;
  }

  async function changePassword(currentPassword, newPassword) {
    const current = getCurrentUser();
    if (!current || current.role !== "customer")
      throw new Error("ابتدا وارد حساب کاربری شوید.");
    if (String(newPassword || "").length < 8)
      throw new Error("رمز جدید باید حداقل ۸ نویسه داشته باشد.");
    const verification = await verifyPassword(
      String(currentPassword || ""),
      current.passwordHash,
    );
    if (!verification.valid) throw new Error("رمز عبور فعلی صحیح نیست.");
    const users = readUsers();
    const user = users.find((item) => item.id === current.id);
    user.passwordHash = await hashPassword(String(newPassword));
    saveUsers(users);
    return true;
  }

  function deleteCurrentAccount() {
    const current = getCurrentUser();
    if (!current || current.role !== "customer") return false;
    if (
      window.AynimOrders &&
      typeof window.AynimOrders.deleteForUser === "function"
    )
      window.AynimOrders.deleteForUser(current.id);
    ["aynim-addresses-v1", "aynim-comments-v1"].forEach((key) => {
      try {
        const records = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(records))
          localStorage.setItem(
            key,
            JSON.stringify(
              records.filter((item) => item.userId !== current.id),
            ),
          );
      } catch (error) {}
    });
    try {
      const settings =
        JSON.parse(localStorage.getItem("aynim-user-settings-v1") || "{}") ||
        {};
      delete settings[current.id];
      localStorage.setItem("aynim-user-settings-v1", JSON.stringify(settings));
    } catch (error) {}
    saveUsers(readUsers().filter((user) => user.id !== current.id));
    logout();
    return true;
  }

  function getAdmins() {
    return readUsers()
      .filter((user) => user.role === "admin")
      .map((user) => {
        const safe = Object.assign({}, user);
        delete safe.passwordHash;
        return safe;
      });
  }

  function requirePrimaryAdmin() {
    const current = getCurrentUser();
    if (!current || current.role !== "admin" || !current.isPrimaryAdmin) {
      throw new Error("فقط مدیر اصلی اجازه انجام این عملیات را دارد.");
    }
    return current;
  }

  function validateAdminUsername(value) {
    const username = String(value || "")
      .trim()
      .toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username))
      throw new Error(
        "نام کاربری باید ۳ تا ۳۰ نویسه و شامل حروف انگلیسی، عدد یا . _ - باشد.",
      );
    return username;
  }

  async function createAdmin(data) {
    requirePrimaryAdmin();
    const fullName = String(data.fullName || "").trim();
    const username = validateAdminUsername(data.username);
    const password = String(data.password || "");
    const permissions = Array.from(
      new Set(Array.isArray(data.permissions) ? data.permissions : []),
    ).filter((permission) => ADMIN_PERMISSIONS.includes(permission));
    if (fullName.length < 3) throw new Error("نام مدیر را کامل وارد کنید.");
    if (password.length < 10)
      throw new Error("رمز عبور مدیر باید حداقل ۱۰ نویسه داشته باشد.");
    if (!permissions.length)
      throw new Error("حداقل یک دسترسی برای مدیر انتخاب کنید.");

    const users = readUsers();
    if (
      users.some(
        (user) =>
          user.role === "admin" &&
          String(user.username || "").toLowerCase() === username,
      )
    ) {
      throw new Error("این نام کاربری قبلاً استفاده شده است.");
    }
    const manager = {
      id: "admin-staff-" + Date.now() + "-" + randomToken().slice(0, 8),
      fullName,
      username,
      email: "",
      phone: "",
      passwordHash: await hashPassword(password),
      role: "admin",
      adminType: "staff",
      isPrimaryAdmin: false,
      permissions,
      status: "active",
      createdAt: new Date().toISOString(),
    };
    users.push(manager);
    saveUsers(users);
    window.dispatchEvent(new CustomEvent("aynim:admins-updated"));
    return Object.assign({}, manager, { passwordHash: undefined });
  }

  function updateAdminPermissions(adminId, permissions) {
    requirePrimaryAdmin();
    const nextPermissions = Array.from(
      new Set(Array.isArray(permissions) ? permissions : []),
    ).filter((permission) => ADMIN_PERMISSIONS.includes(permission));
    if (!nextPermissions.length)
      throw new Error("حداقل یک دسترسی برای مدیر انتخاب کنید.");
    const users = readUsers();
    const manager = users.find(
      (user) =>
        user.id === adminId && user.role === "admin" && !user.isPrimaryAdmin,
    );
    if (!manager) throw new Error("حساب مدیر موردنظر پیدا نشد.");
    manager.permissions = nextPermissions;
    saveUsers(users);
    window.dispatchEvent(new CustomEvent("aynim:admins-updated"));
    return true;
  }

  function updateAdminStatus(adminId, status) {
    requirePrimaryAdmin();
    const users = readUsers();
    const manager = users.find(
      (user) =>
        user.id === adminId && user.role === "admin" && !user.isPrimaryAdmin,
    );
    if (!manager) throw new Error("حساب مدیر موردنظر پیدا نشد.");
    if (!["active", "inactive"].includes(status))
      throw new Error("وضعیت انتخاب‌شده معتبر نیست.");
    manager.status = status;
    saveUsers(users);
    window.dispatchEvent(new CustomEvent("aynim:admins-updated"));
    return true;
  }

  function deleteAdmin(adminId) {
    requirePrimaryAdmin();
    const users = readUsers();
    const manager = users.find(
      (user) => user.id === adminId && user.role === "admin",
    );
    if (!manager) throw new Error("حساب مدیر موردنظر پیدا نشد.");
    if (manager.isPrimaryAdmin)
      throw new Error("حساب مدیر اصلی قابل حذف نیست.");
    saveUsers(users.filter((user) => user.id !== adminId));
    window.dispatchEvent(new CustomEvent("aynim:admins-updated"));
    return true;
  }

  async function resetAdminPassword(adminId, newPassword) {
    requirePrimaryAdmin();
    const password = String(newPassword || "");
    if (password.length < 10)
      throw new Error("رمز عبور جدید باید حداقل ۱۰ نویسه داشته باشد.");
    const users = readUsers();
    const manager = users.find(
      (user) =>
        user.id === adminId && user.role === "admin" && !user.isPrimaryAdmin,
    );
    if (!manager) throw new Error("حساب مدیر موردنظر پیدا نشد.");
    manager.passwordHash = await hashPassword(password);
    saveUsers(users);
    return true;
  }

  async function changeAdminPassword(currentPassword, newPassword) {
    const current = getCurrentUser();
    if (!current || current.role !== "admin")
      throw new Error("ابتدا وارد پنل مدیریت شوید.");
    if (String(newPassword || "").length < 10)
      throw new Error("رمز عبور جدید باید حداقل ۱۰ نویسه داشته باشد.");
    const verification = await verifyPassword(
      String(currentPassword || ""),
      current.passwordHash,
    );
    if (!verification.valid) throw new Error("رمز عبور فعلی صحیح نیست.");
    const users = readUsers();
    const manager = users.find(
      (user) => user.id === current.id && user.role === "admin",
    );
    if (!manager) throw new Error("حساب مدیر پیدا نشد.");
    manager.passwordHash = await hashPassword(String(newPassword));
    saveUsers(users);
    return true;
  }

  const ADMIN_PAGE_PERMISSIONS = {
    "index.html": "dashboard",
    "orders.html": "orders",
    "order-detail.html": "orders",
    "discounts.html": "discounts",
    "banners.html": "banners",
    "products.html": "products",
    "product-add.html": "products",
    "categories.html": "categories",
    "articles.html": "articles",
    "article-add.html": "articles",
    "customers.html": "customers",
    "customer-detail.html": "customers",
    "comments.html": "comments",
    "settings.html": "settings",
    "managers.html": "__primary__",
  };

  function permissionForPath(path) {
    const rawPath = String(path || window.location.pathname);
    if (rawPath.startsWith("../")) return null;
    const file = rawPath.split(/[?#]/)[0].split("/").pop();
    if (Object.prototype.hasOwnProperty.call(ADMIN_PAGE_PERMISSIONS, file))
      return ADMIN_PAGE_PERMISSIONS[file];
    return rawPath.indexOf("/admin/") !== -1 ? "__denied__" : null;
  }

  function canAccessPermission(permission) {
    const current = getCurrentUser();
    if (!current || current.role !== "admin" || current.status !== "active")
      return false;
    if (current.isPrimaryAdmin) return true;
    if (permission === "__primary__") return false;
    return (
      Array.isArray(current.permissions) &&
      current.permissions.includes(permission)
    );
  }

  function canAccessPage(path) {
    const permission = permissionForPath(path);
    if (!permission) return true;
    return canAccessPermission(permission);
  }

  function getAdminLandingPage() {
    const current = getCurrentUser();
    if (!current || current.role !== "admin") return "login.html";
    if (current.isPrimaryAdmin) return "index.html";
    const preferred = [
      "dashboard",
      "orders",
      "products",
      "articles",
      "customers",
      "discounts",
      "banners",
      "categories",
      "comments",
      "settings",
    ];
    const permission = preferred.find(
      (item) =>
        Array.isArray(current.permissions) &&
        current.permissions.includes(item),
    );
    const pages = {
      dashboard: "index.html",
      orders: "orders.html",
      products: "products.html",
      articles: "articles.html",
      customers: "customers.html",
      discounts: "discounts.html",
      banners: "banners.html",
      categories: "categories.html",
      comments: "comments.html",
      settings: "settings.html",
    };
    return pages[permission] || "login.html";
  }

  function getCustomerRedirect() {
    const next = new URLSearchParams(window.location.search).get("next");
    return next === "checkout" ? "checkout.html" : "../user/index.html";
  }

  async function createCustomerByAdmin(data) {
    const current = getCurrentUser();
    if (
      !current ||
      current.role !== "admin" ||
      !canAccessPermission("customers")
    ) {
      throw new Error("شما اجازه افزودن مشتری را ندارید.");
    }

    const fullName = String(data.fullName || "").trim();
    const phone = normalizePhone(data.phone);
    const email = String(data.email || "")
      .trim()
      .toLowerCase();
    const password = String(data.password || "");

    if (fullName.length < 3)
      throw new Error("نام و نام خانوادگی را کامل وارد کنید.");
    if (!/^09\d{9}$/.test(phone))
      throw new Error("شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw new Error("آدرس ایمیل معتبر نیست.");
    if (password.length < 8)
      throw new Error("رمز عبور باید حداقل ۸ نویسه داشته باشد.");

    const users = readUsers();
    if (users.some((user) => user.phone === phone))
      throw new Error("این شماره موبایل قبلاً ثبت شده است.");
    if (
      email &&
      users.some((user) => user.email && user.email.toLowerCase() === email)
    )
      throw new Error("این ایمیل قبلاً ثبت شده است.");

    const user = {
      id: "user-" + Date.now() + "-" + randomToken().slice(0, 8),
      fullName,
      phone,
      email,
      passwordHash: await hashPassword(password),
      role: "customer",
      status: "active",
      createdAt: new Date().toISOString(),
      createdByAdmin: current.id,
    };
    users.push(user);
    saveUsers(users);
    window.dispatchEvent(new CustomEvent("aynim:customers-updated"));
    return {
      id: user.id,
      fullName: user.fullName,
      phone: user.phone,
      email: user.email,
      status: user.status,
      createdAt: user.createdAt,
    };
  }

  function getCustomers() {
    return readUsers().filter((user) => user.role === "customer");
  }

  function updateCustomerStatus(userId, status) {
    const users = readUsers();
    const user = users.find(
      (item) => item.id === userId && item.role === "customer",
    );
    if (!user) return false;
    user.status = status;
    saveUsers(users);
    return true;
  }

  function deleteCustomer(userId) {
    const exists = readUsers().some(
      (user) => user.id === userId && user.role === "customer",
    );
    if (!exists) return false;
    if (
      window.AynimOrders &&
      typeof window.AynimOrders.deleteForUser === "function"
    )
      window.AynimOrders.deleteForUser(userId);
    ["aynim-addresses-v1", "aynim-comments-v1"].forEach((key) => {
      try {
        const records = JSON.parse(localStorage.getItem(key) || "[]");
        if (Array.isArray(records))
          localStorage.setItem(
            key,
            JSON.stringify(records.filter((item) => item.userId !== userId)),
          );
      } catch (error) {}
    });
    try {
      const settings =
        JSON.parse(localStorage.getItem("aynim-user-settings-v1") || "{}") ||
        {};
      delete settings[userId];
      localStorage.setItem("aynim-user-settings-v1", JSON.stringify(settings));
    } catch (error) {}
    saveUsers(
      readUsers().filter(
        (user) => user.id !== userId || user.role !== "customer",
      ),
    );
    window.dispatchEvent(new CustomEvent("aynim:customers-updated"));
    return true;
  }

  window.AynimAuth = {
    ensureAdmin,
    register,
    login,
    logout,
    getCurrentUser,
    getCustomers,
    createCustomerByAdmin,
    updateProfile,
    changePassword,
    deleteCurrentAccount,
    updateCustomerStatus,
    deleteCustomer,
    normalizePhone,
    getAdmins,
    createAdmin,
    updateAdminPermissions,
    updateAdminStatus,
    deleteAdmin,
    resetAdminPassword,
    changeAdminPassword,
    canAccessPage,
    canAccessPermission,
    permissionForPath,
    getAdminLandingPage,
    adminPermissions: ADMIN_PERMISSION_LABELS,
    adminUsername: ADMIN_USERNAME,
  };

  document.addEventListener("DOMContentLoaded", async function () {
    try {
      await ensureAdmin();
    } catch (error) {}

    const adminPath = window.location.pathname.indexOf("/admin/") !== -1;
    const adminFile = window.location.pathname.split("/").pop();
    if (adminPath && adminFile !== "login.html") {
      const adminUser = getCurrentUser();
      if (!adminUser || adminUser.role !== "admin") {
        window.location.replace("login.html");
        return;
      }
      if (!canAccessPage(window.location.pathname)) {
        window.location.replace(getAdminLandingPage());
        return;
      }
    }

    document.querySelectorAll("[data-auth-logout]").forEach((link) => {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        logout();
        window.location.href =
          link.getAttribute("href") || "../pages/login.html";
      });
    });

    const currentUser = getCurrentUser();
    if (currentUser) {
      document.querySelectorAll("[data-user-name]").forEach((node) => {
        node.textContent = currentUser.fullName;
      });
      document.querySelectorAll("[data-user-email]").forEach((node) => {
        node.textContent = currentUser.email || currentUser.phone;
      });
      document.querySelectorAll("[data-user-phone]").forEach((node) => {
        node.textContent = currentUser.phone;
      });
      document.querySelectorAll(".user-sidebar__avatar").forEach((node) => {
        node.textContent = currentUser.fullName.trim().charAt(0);
      });
    }

    const messageBox = document.querySelector("[data-auth-message]");
    const showAuthMessage = (message) => {
      if (!messageBox) return;
      messageBox.textContent = message;
      messageBox.classList.add("is-visible");
    };

    const loginForm = document.getElementById("customer-login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = loginForm.querySelector('button[type="submit"]');
        button.disabled = true;
        if (messageBox) messageBox.classList.remove("is-visible");
        try {
          const data = new FormData(loginForm);
          await login(
            data.get("phone"),
            data.get("password"),
            "customer",
            data.get("remember") === "on",
          );
          window.location.href = getCustomerRedirect();
        } catch (error) {
          showAuthMessage(error.message || "ورود انجام نشد.");
          button.disabled = false;
        }
      });
    }

    const registerForm = document.getElementById("customer-register-form");
    if (registerForm) {
      registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = registerForm.querySelector('button[type="submit"]');
        button.disabled = true;
        if (messageBox) messageBox.classList.remove("is-visible");
        try {
          const data = new FormData(registerForm);
          if (data.get("password") !== data.get("confirmPassword"))
            throw new Error("تکرار رمز عبور با رمز واردشده یکسان نیست.");
          await register({
            fullName: data.get("fullName"),
            phone: data.get("phone"),
            email: data.get("email"),
            password: data.get("password"),
          });
          window.location.href = getCustomerRedirect();
        } catch (error) {
          showAuthMessage(error.message || "ثبت‌نام انجام نشد.");
          button.disabled = false;
        }
      });
    }
  });
})();
