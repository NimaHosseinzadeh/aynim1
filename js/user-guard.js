/* Protect the customer account area in the frontend demo. */
document.addEventListener('DOMContentLoaded', function () {
  const user = window.AynimAuth && window.AynimAuth.getCurrentUser();
  if (!user || user.role !== 'customer') {
    window.location.replace('../pages/login.html');
  }
});
