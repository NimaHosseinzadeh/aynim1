(function () {
  "use strict";
  var KEY = "aynim-store-settings-v1";
  function read() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
    } catch (error) {
      return {};
    }
  }
  function apply() {
    var settings = read();
    if (settings.logoData) {
      document
        .querySelectorAll(
          '.header__logo img, .footer__logo, .auth__logo, .admin-auth__logo, img[data-site-logo], img[alt="Aynim"], img[alt="آینیم"]',
        )
        .forEach(function (image) {
          image.src = settings.logoData;
        });
      document.querySelectorAll('link[rel~="icon"]').forEach(function (icon) {
        icon.href = settings.logoData;
      });
    }
    if (settings.name) {
      document.querySelectorAll("[data-store-name]").forEach(function (node) {
        node.textContent = settings.name;
      });
      var title = document.title;
      if (title.indexOf("Aynim") !== -1)
        document.title = title.replace(/Aynim/g, settings.name);
    }
    if (settings.phone) {
      var phone = document.querySelector('.footer .contact a[href^="tel:"]');
      if (phone) {
        phone.textContent = settings.phone;
        phone.href = "tel:" + settings.phone.replace(/[^0-9+]/g, "");
      }
    }
    if (settings.email) {
      var email = document.querySelector('.footer .contact a[href^="mailto:"]');
      if (email) {
        email.textContent = settings.email;
        email.href = "mailto:" + settings.email;
      }
    }
    if (settings.address) {
      var contact = document.querySelector(".footer .contact");
      var locationItem =
        contact &&
        Array.from(contact.children).find(function (item) {
          return item.querySelector('img[src*="map"]');
        });
      if (locationItem && locationItem.lastChild)
        locationItem.lastChild.textContent = settings.address;
    }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", apply);
  else apply();
  window.addEventListener("storage", function (event) {
    if (event.key === KEY) apply();
  });
  window.addEventListener("aynim:store-settings-updated", apply);
})();
