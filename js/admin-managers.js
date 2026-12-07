(function () {
  "use strict";

  var $ = function (selector, root) {
    return (root || document).querySelector(selector);
  };
  var modal = $("[data-manager-modal]");
  var modalForm = $("[data-manager-modal-form]");
  var modalTargetId = "";
  var modalMode = "";
  var labels = window.AynimAuth ? window.AynimAuth.adminPermissions : {};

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

  function notify(message, type) {
    if (window.AynimUI && typeof window.AynimUI.toast === "function")
      window.AynimUI.toast(message, type || "success");
  }

  function formatDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "—"
      : date.toLocaleDateString("fa-IR");
  }

  function selectedPermissions(root) {
    return Array.from(
      root.querySelectorAll('input[name="permissions"]:checked'),
    ).map(function (input) {
      return input.value;
    });
  }

  function renderManagers() {
    var tbody = $("[data-admin-managers]");
    if (!tbody || !window.AynimAuth) return;
    var admins = window.AynimAuth.getAdmins();
    var staff = admins.filter(function (admin) {
      return !admin.isPrimaryAdmin;
    });
    var count = $("[data-manager-count]");
    if (count)
      count.textContent =
        new Intl.NumberFormat("fa-IR").format(staff.length) + " مدیر همکار";

    tbody.innerHTML = staff.length
      ? staff
          .map(function (manager) {
            var permissions = Array.isArray(manager.permissions)
              ? manager.permissions
              : [];
            var permissionHTML = permissions
              .map(function (permission) {
                return (
                  '<span class="manager-table__permission">' +
                  escapeHTML(labels[permission] || permission) +
                  "</span>"
                );
              })
              .join("");
            var active = manager.status === "active";
            return (
              "<tr>" +
              '<td><div class="manager-table__name"><strong>' +
              escapeHTML(manager.fullName) +
              "</strong><span>مدیر همکار</span></div></td>" +
              '<td dir="ltr">' +
              escapeHTML(manager.username || "—") +
              "</td>" +
              '<td><div class="manager-table__permissions">' +
              permissionHTML +
              "</div></td>" +
              '<td><span class="badge ' +
              (active ? "badge--active" : "badge--inactive") +
              '">' +
              (active ? "فعال" : "غیرفعال") +
              "</span></td>" +
              '<td class="table__cell--muted">' +
              formatDate(manager.createdAt) +
              "</td>" +
              '<td><div class="manager-table__actions">' +
              '<button class="btn btn--icon" type="button" data-manager-permissions="' +
              escapeHTML(manager.id) +
              '" title="ویرایش دسترسی‌ها"><i class="ri-shield-keyhole-line"></i></button>' +
              '<button class="btn btn--icon" type="button" data-manager-reset="' +
              escapeHTML(manager.id) +
              '" title="تغییر رمز"><i class="ri-lock-password-line"></i></button>' +
              '<button class="btn btn--icon" type="button" data-manager-status="' +
              escapeHTML(manager.id) +
              '" data-next-status="' +
              (active ? "inactive" : "active") +
              '" title="' +
              (active ? "غیرفعال کردن" : "فعال کردن") +
              '"><i class="' +
              (active ? "ri-user-forbid-line" : "ri-user-follow-line") +
              '"></i></button>' +
              '<button class="btn btn--icon" type="button" data-manager-delete="' +
              escapeHTML(manager.id) +
              '" title="حذف مدیر"><i class="ri-delete-bin-line"></i></button>' +
              "</div></td>" +
              "</tr>"
            );
          })
          .join("")
      : '<tr><td class="admin-empty" colspan="6">مدیر دیگری ثبت نشده است.</td></tr>';
  }

  function closeModal() {
    if (modal) modal.hidden = true;
    if (modalForm) modalForm.reset();
    modalTargetId = "";
    modalMode = "";
  }

  function openPermissionsModal(manager) {
    modalMode = "permissions";
    modalTargetId = manager.id;
    $("[data-manager-modal-title]").textContent =
      "ویرایش دسترسی‌های " + manager.fullName;
    $("[data-modal-passwords]").hidden = true;
    var permissionRoot = $("[data-modal-permissions]");
    permissionRoot.innerHTML = Object.keys(labels)
      .map(function (key) {
        var checked =
          Array.isArray(manager.permissions) &&
          manager.permissions.includes(key);
        return (
          '<label class="manager-permission"><input type="checkbox" name="permissions" value="' +
          escapeHTML(key) +
          '" ' +
          (checked ? "checked" : "") +
          "><span>" +
          escapeHTML(labels[key]) +
          "</span></label>"
        );
      })
      .join("");
    modal.hidden = false;
  }

  function openPasswordModal(manager) {
    modalMode = "password";
    modalTargetId = manager.id;
    $("[data-manager-modal-title]").textContent =
      "تغییر رمز عبور " + manager.fullName;
    $("[data-modal-passwords]").hidden = false;
    $("[data-modal-permissions]").replaceChildren();
    modal.hidden = false;
  }

  function setupCreateForm() {
    var form = $("[data-create-manager-form]");
    if (!form) return;
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var password = String(data.get("password") || "");
      if (password !== String(data.get("confirmPassword") || ""))
        return notify("تکرار رمز عبور با رمز واردشده یکسان نیست.", "error");
      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await window.AynimAuth.createAdmin({
          fullName: data.get("fullName"),
          username: data.get("username"),
          password: password,
          permissions: selectedPermissions(form),
        });
        form.reset();
        renderManagers();
        notify("حساب مدیر با موفقیت ایجاد شد.");
      } catch (error) {
        notify(error.message || "ایجاد حساب مدیر انجام نشد.", "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  function setupPrimaryPasswordForm() {
    var form = $("[data-primary-password-form]");
    if (!form) return;
    var current = window.AynimAuth.getCurrentUser();
    var name = $("[data-primary-admin-name]");
    if (name && current) name.textContent = current.fullName;
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      var data = new FormData(form);
      var next = String(data.get("newPassword") || "");
      if (next !== String(data.get("confirmPassword") || ""))
        return notify("تکرار رمز جدید با رمز واردشده یکسان نیست.", "error");
      var button = form.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        await window.AynimAuth.changeAdminPassword(
          data.get("currentPassword"),
          next,
        );
        form.reset();
        notify("رمز عبور مدیر اصلی تغییر کرد.");
      } catch (error) {
        notify(error.message || "تغییر رمز عبور انجام نشد.", "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  function setupManagerActions() {
    var tbody = $("[data-admin-managers]");
    if (!tbody) return;

    tbody.addEventListener("click", async function (event) {
      var permissionsButton = event.target.closest(
        "[data-manager-permissions]",
      );
      var resetButton = event.target.closest("[data-manager-reset]");
      var statusButton = event.target.closest("[data-manager-status]");
      var deleteButton = event.target.closest("[data-manager-delete]");
      var id =
        (permissionsButton || resetButton || statusButton || deleteButton)
          ?.dataset.managerPermissions ||
        (permissionsButton || resetButton || statusButton || deleteButton)
          ?.dataset.managerReset ||
        (permissionsButton || resetButton || statusButton || deleteButton)
          ?.dataset.managerStatus ||
        (permissionsButton || resetButton || statusButton || deleteButton)
          ?.dataset.managerDelete;
      if (!id) return;
      var manager = window.AynimAuth.getAdmins().find(function (item) {
        return item.id === id;
      });
      if (!manager || manager.isPrimaryAdmin) return;

      if (permissionsButton) openPermissionsModal(manager);
      if (resetButton) openPasswordModal(manager);
      if (statusButton) {
        var approved = window.AynimUI
          ? await window.AynimUI.confirm(
              manager.status === "active"
                ? "این مدیر غیرفعال شود؟"
                : "این مدیر فعال شود؟",
              { title: "تغییر وضعیت مدیر" },
            )
          : false;
        if (!approved) return;
        try {
          window.AynimAuth.updateAdminStatus(
            id,
            statusButton.dataset.nextStatus,
          );
          renderManagers();
          notify("وضعیت مدیر به‌روزرسانی شد.");
        } catch (error) {
          notify(error.message, "error");
        }
      }
      if (deleteButton) {
        var approvedDelete = window.AynimUI
          ? await window.AynimUI.confirm(
              "حساب این مدیر حذف شود؟ دسترسی او بلافاصله قطع خواهد شد.",
              { title: "حذف مدیر", danger: true },
            )
          : false;
        if (!approvedDelete) return;
        try {
          window.AynimAuth.deleteAdmin(id);
          renderManagers();
          notify("حساب مدیر حذف شد.");
        } catch (error) {
          notify(error.message, "error");
        }
      }
    });

    modal?.addEventListener("click", function (event) {
      if (event.target.closest("[data-manager-modal-close]")) closeModal();
    });

    modalForm?.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!modalTargetId) return;
      var button = modalForm.querySelector('button[type="submit"]');
      button.disabled = true;
      try {
        if (modalMode === "permissions") {
          window.AynimAuth.updateAdminPermissions(
            modalTargetId,
            selectedPermissions(modalForm),
          );
          notify("دسترسی‌های مدیر به‌روزرسانی شد.");
        } else if (modalMode === "password") {
          var data = new FormData(modalForm);
          var password = String(data.get("newPassword") || "");
          if (password !== String(data.get("confirmPassword") || ""))
            throw new Error("تکرار رمز عبور با رمز جدید یکسان نیست.");
          await window.AynimAuth.resetAdminPassword(modalTargetId, password);
          notify("رمز عبور مدیر تغییر کرد.");
        }
        closeModal();
        renderManagers();
      } catch (error) {
        notify(error.message || "ذخیره تغییرات انجام نشد.", "error");
      } finally {
        button.disabled = false;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!window.AynimAuth) return;
    var current = window.AynimAuth.getCurrentUser();
    if (!current || current.role !== "admin" || !current.isPrimaryAdmin) return;
    setupCreateForm();
    setupPrimaryPasswordForm();
    setupManagerActions();
    renderManagers();
    window.addEventListener("aynim:admins-updated", renderManagers);
    window.addEventListener("storage", function (event) {
      if (event.key === "aynim-users-v1") renderManagers();
    });
  });
})();
