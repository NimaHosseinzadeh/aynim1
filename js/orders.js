/* Shared local order storage for the frontend shopping flow. */
(function () {
  "use strict";
  var KEY = "aynim-orders-v1";
  var ALLOWED_STATUSES = [
    "ثبت شده",
    "در حال پردازش",
    "ارسال شده",
    "تکمیل شده",
    "لغو شده",
  ];

  function read() {
    try {
      var orders = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (!Array.isArray(orders)) return [];
      var migrated = false;
      orders.forEach(function (order) {
        if (order && order.paymentStatus === "پرداخت در محل") {
          order.paymentStatus = "در انتظار پرداخت";
          migrated = true;
        }
      });
      if (migrated) {
        try {
          localStorage.setItem(KEY, JSON.stringify(orders));
        } catch (storageError) {}
      }
      return orders;
    } catch (error) {
      return [];
    }
  }
  function save(orders) {
    localStorage.setItem(KEY, JSON.stringify(orders));
    window.dispatchEvent(new CustomEvent("aynim:orders-updated"));
  }
  function getAll() {
    return read();
  }
  function getForUser(userId) {
    return read()
      .filter(function (order) {
        return order.userId === userId;
      })
      .sort(function (a, b) {
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
  }
  function getById(id) {
    return (
      read().find(function (order) {
        return order.id === String(id);
      }) || null
    );
  }
  function adjustInventory(items, direction) {
    if (!window.AynimProductStore) return true;
    var products = window.AynimProductStore.getProducts();
    var quantities = {};
    (items || []).forEach(function (item) {
      quantities[String(item.productId)] =
        (quantities[String(item.productId)] || 0) +
        (Number(item.quantity) || 0);
    });
    for (var id in quantities) {
      var product = products.find(function (item) {
        return String(item.id) === id;
      });
      if (!product) {
        if (direction < 0) return false;
        continue;
      }
      if (direction < 0 && (Number(product.stock) || 0) < quantities[id])
        return false;
    }
    products.forEach(function (product) {
      var count = quantities[String(product.id)] || 0;
      if (count)
        product.stock = Math.max(
          0,
          (Number(product.stock) || 0) + direction * count,
        );
    });
    return window.AynimProductStore.saveAll(products);
  }
  function create(data) {
    var orders = read();
    if (!adjustInventory(data.items, -1))
      throw new Error("موجودی یکی از محصولات برای ثبت این سفارش کافی نیست.");
    var order = Object.assign({}, data, {
      id: "AY-" + Date.now().toString().slice(-8),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: "ثبت شده",
      stockDeducted: true,
      stockRestored: false,
      paymentStatus: data.paymentStatus || "در انتظار پرداخت",
    });
    orders.unshift(order);
    save(orders);
    return order;
  }
  function deleteForUser(userId) {
    var orders = read();
    orders
      .filter(function (order) {
        return (
          order.userId === userId && order.stockDeducted && !order.stockRestored
        );
      })
      .forEach(function (order) {
        adjustInventory(order.items, 1);
        order.stockRestored = true;
      });
    save(
      orders.filter(function (order) {
        return order.userId !== userId;
      }),
    );
  }
  function updateStatus(id, status) {
    if (!ALLOWED_STATUSES.includes(status)) return false;
    var orders = read();
    var order = orders.find(function (item) {
      return item.id === String(id);
    });
    if (!order) return false;
    if (status === "لغو شده" && order.stockDeducted && !order.stockRestored) {
      if (!adjustInventory(order.items, 1)) return false;
      order.stockRestored = true;
    } else if (status !== "لغو شده" && order.stockRestored) {
      if (!adjustInventory(order.items, -1)) return false;
      order.stockRestored = false;
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    save(orders);
    return true;
  }
  function updatePaymentStatus(id, status) {
    var allowed = ["در انتظار پرداخت", "پرداخت شده", "بازگشت وجه"];
    if (!allowed.includes(status)) return false;
    var orders = read();
    var order = orders.find(function (item) {
      return item.id === String(id);
    });
    if (!order) return false;
    order.paymentStatus = status;
    order.updatedAt = new Date().toISOString();
    save(orders);
    return true;
  }
  window.AynimOrders = Object.freeze({
    getAll: getAll,
    getForUser: getForUser,
    getById: getById,
    create: create,
    updateStatus: updateStatus,
    updatePaymentStatus: updatePaymentStatus,
    deleteForUser: deleteForUser,
    statuses: ALLOWED_STATUSES.slice(),
    paymentStatuses: ["در انتظار پرداخت", "پرداخت شده", "بازگشت وجه"],
  });
})();
