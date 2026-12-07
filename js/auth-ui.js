(function () {
  "use strict";

  function renderAuthAction() {
    if (!window.AynimAuth) return;
    var user = window.AynimAuth.getCurrentUser();
    document.querySelectorAll("[data-auth-action]").forEach(function (link) {
      if (user && user.role === "customer") {
        link.href = link.dataset.authCustomer;
        link.innerHTML =
          '<i class="ri-user-line" aria-hidden="true"></i><span>حساب کاربری</span>';
        link.setAttribute("aria-label", "حساب کاربری");
      } else if (user && user.role === "admin") {
        link.href = link.dataset.authAdmin;
        link.innerHTML =
          '<i class="ri-dashboard-line" aria-hidden="true"></i><span>پنل مدیریت</span>';
        link.setAttribute("aria-label", "پنل مدیریت");
      } else {
        link.href = link.dataset.authGuest;
        link.innerHTML =
          '<i class="ri-user-line" aria-hidden="true"></i><span>ورود / ثبت‌نام</span>';
        link.setAttribute("aria-label", "ورود و ثبت‌نام");
      }
    });
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", renderAuthAction);
  else renderAuthAction();
  window.addEventListener("storage", function (event) {
    if (event.key === "aynim-session-v1" || event.key === "aynim-users-v1")
      renderAuthAction();
  });
  window.addEventListener("aynim:auth-changed", renderAuthAction);
})();
