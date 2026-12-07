(function () {
  "use strict";
  document.addEventListener("DOMContentLoaded", function () {
    var user = window.AynimAuth && window.AynimAuth.getCurrentUser();
    var id = new URLSearchParams(location.search).get("id");
    var order =
      window.AynimOrders && id ? window.AynimOrders.getById(id) : null;
    if (!order || !user || order.userId !== user.id) {
      var title = document.querySelector(".notice__title");
      if (title) title.textContent = "سفارشی برای نمایش پیدا نشد";
      var text = document.querySelector(".notice__text");
      if (text)
        text.textContent = "برای مشاهده سفارش‌های خود وارد حساب کاربری شوید.";
      return;
    }
    var format = new Intl.NumberFormat("fa-IR");
    var date = new Date(order.createdAt).toLocaleDateString("fa-IR");
    var values = document.querySelectorAll(".notice__info dd");
    if (values[0]) values[0].textContent = "#" + order.id;
    if (values[1]) values[1].textContent = date;
    if (values[2])
      values[2].textContent = format.format(order.total) + " تومان";
    if (values[3])
      values[3].textContent = order.paymentMethod || "پرداخت در محل";
    var message = document.querySelector(".notice__text");
    if (message)
      message.textContent =
        "سفارش شما ثبت شد. می‌توانید وضعیت آن را در حساب کاربری دنبال کنید.";
    document.title = "سفارش " + order.id + " | Aynim";
  });
})();
