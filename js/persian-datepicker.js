(function () {
  "use strict";

  var formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "UTC",
  });
  var monthNames = [
    "فروردین",
    "اردیبهشت",
    "خرداد",
    "تیر",
    "مرداد",
    "شهریور",
    "مهر",
    "آبان",
    "آذر",
    "دی",
    "بهمن",
    "اسفند",
  ];
  var digits = "۰۱۲۳۴۵۶۷۸۹";
  var monthStartCache = Object.create(null);
  var pickerCount = 0;

  function parts(date) {
    var result = {};
    formatter.formatToParts(date).forEach(function (part) {
      if (part.type === "year" || part.type === "month" || part.type === "day")
        result[part.type] = Number(part.value);
    });
    return result;
  }

  function jalaliToday() {
    var now = new Date();
    return parts(
      new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
    );
  }

  function findMonthStart(year, month) {
    var key = year + "-" + month;
    if (monthStartCache[key]) return new Date(monthStartCache[key]);
    var start = Date.UTC(year + 621, 0, 1);
    for (var day = 0; day < 430; day += 1) {
      var date = new Date(start + day * 86400000);
      var value = parts(date);
      if (value.year === year && value.month === month && value.day === 1) {
        monthStartCache[key] = date.getTime();
        return date;
      }
    }
    return null;
  }

  function monthLength(year, month) {
    var start = findMonthStart(year, month);
    if (!start) return 30;
    var nextYear = month === 12 ? year + 1 : year;
    var nextMonth = month === 12 ? 1 : month + 1;
    var next = findMonthStart(nextYear, nextMonth);
    return next
      ? Math.round((next.getTime() - start.getTime()) / 86400000)
      : 30;
  }

  function toAscii(value) {
    return String(value || "")
      .replace(/[۰-۹]/g, function (d) {
        return String(digits.indexOf(d));
      })
      .replace(/[٠-٩]/g, function (d) {
        return String("٠١٢٣٤٥٦٧٨٩".indexOf(d));
      });
  }

  function toPersian(value) {
    return String(value).replace(/\d/g, function (d) {
      return digits[Number(d)];
    });
  }

  function readValue(value) {
    var match = toAscii(value).match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
    if (!match) return null;
    var year = Number(match[1]);
    var month = Number(match[2]);
    var day = Number(match[3]);
    if (month < 1 || month > 12 || day < 1 || day > monthLength(year, month))
      return null;
    return { year: year, month: month, day: day };
  }

  function dateString(year, month, day) {
    return toPersian(
      String(year).padStart(4, "0") +
        "/" +
        String(month).padStart(2, "0") +
        "/" +
        String(day).padStart(2, "0"),
    );
  }

  function createPicker(input) {
    if (input.dataset.persianPickerReady === "true") return;
    input.dataset.persianPickerReady = "true";
    input.readOnly = true;
    input.placeholder = input.placeholder || "انتخاب تاریخ";
    input.setAttribute("aria-haspopup", "dialog");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("autocomplete", "off");

    var wrapper = document.createElement("span");
    wrapper.className = "jalali-date-field";
    input.parentNode.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "jalali-date-field__trigger";
    trigger.setAttribute("aria-label", "انتخاب تاریخ");
    trigger.innerHTML = '<i class="ri-calendar-2-line" aria-hidden="true"></i>';
    wrapper.appendChild(trigger);

    var popover = document.createElement("div");
    popover.className = "jalali-calendar";
    popover.hidden = true;
    popover.setAttribute("role", "dialog");
    popover.setAttribute("aria-label", "انتخاب تاریخ شمسی");
    popover.id = "jalali-calendar-" + ++pickerCount;
    input.setAttribute("aria-controls", popover.id);
    document.body.appendChild(popover);

    var today = jalaliToday();
    var selected = readValue(input.value);
    var view = selected || {
      year: today.year,
      month: today.month,
      day: today.day,
    };
    var minYear = Math.min(today.year - 120, view.year);
    var maxYear = Math.max(today.year + 15, view.year);

    function close() {
      popover.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      input.setAttribute("aria-expanded", "false");
    }

    function positionPopover() {
      if (popover.hidden) return;
      var rect = input.getBoundingClientRect();
      var viewportWidth = document.documentElement.clientWidth;
      var viewportHeight = window.innerHeight;
      var edge = 8;

      popover.style.position = "fixed";
      popover.style.left = "0px";
      popover.style.top = "0px";
      popover.style.maxHeight = Math.max(180, viewportHeight - edge * 2) + "px";

      var width = popover.getBoundingClientRect().width;
      var fullHeight = popover.scrollHeight;
      var below = viewportHeight - rect.bottom - edge;
      var above = rect.top - edge;
      var openAbove = below < fullHeight && above > below;
      var available = Math.max(160, (openAbove ? above : below) - edge);
      var maxHeight = Math.min(viewportHeight - edge * 2, available);
      popover.style.maxHeight = maxHeight + "px";

      var visibleHeight = Math.min(fullHeight, maxHeight);
      var top = openAbove
        ? rect.top - visibleHeight - edge
        : rect.bottom + edge;
      top = Math.max(
        edge,
        Math.min(top, viewportHeight - visibleHeight - edge),
      );
      var isRTL =
        document.documentElement.dir === "rtl" ||
        getComputedStyle(input).direction === "rtl";
      var left = isRTL ? rect.right - width : rect.left;
      left = Math.max(edge, Math.min(left, viewportWidth - width - edge));
      popover.style.top = Math.round(top) + "px";
      popover.style.left = Math.round(left) + "px";
    }

    function emitValue(value) {
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function chooseCurrent() {
      if (!view.year || !view.month || !view.day) return;
      emitValue(dateString(view.year, view.month, view.day));
      selected = { year: view.year, month: view.month, day: view.day };
      close();
    }

    function render() {
      var limit = monthLength(view.year, view.month);
      if (view.day > limit) view.day = limit;
      var yearOptions = "";
      for (var year = maxYear; year >= minYear; year -= 1) {
        yearOptions +=
          '<option value="' +
          year +
          '"' +
          (year === view.year ? " selected" : "") +
          ">" +
          toPersian(year) +
          "</option>";
      }
      var monthOptions = monthNames
        .map(function (name, index) {
          var month = index + 1;
          return (
            '<option value="' +
            month +
            '"' +
            (month === view.month ? " selected" : "") +
            ">" +
            name +
            "</option>"
          );
        })
        .join("");
      var dayOptions = "";
      for (var day = 1; day <= limit; day += 1) {
        dayOptions +=
          '<option value="' +
          day +
          '"' +
          (day === view.day ? " selected" : "") +
          ">" +
          toPersian(day) +
          "</option>";
      }

      popover.innerHTML =
        '<div class="jalali-calendar__title">انتخاب تاریخ شمسی</div>' +
        '<div class="jalali-calendar__selectors">' +
        '<label class="jalali-calendar__field"><span>سال</span><select data-calendar-year aria-label="انتخاب سال">' +
        yearOptions +
        "</select></label>" +
        '<label class="jalali-calendar__field"><span>ماه</span><select data-calendar-month aria-label="انتخاب ماه">' +
        monthOptions +
        "</select></label>" +
        '<label class="jalali-calendar__field"><span>روز</span><select data-calendar-day aria-label="انتخاب روز">' +
        dayOptions +
        "</select></label>" +
        "</div>" +
        '<div class="jalali-calendar__foot">' +
        '<button type="button" data-calendar-today>امروز</button>' +
        '<button type="button" data-calendar-clear>پاک کردن</button>' +
        '<button type="button" class="jalali-calendar__confirm" data-calendar-confirm>ثبت تاریخ</button>' +
        "</div>";
    }

    function open() {
      selected = readValue(input.value);
      view = selected
        ? { year: selected.year, month: selected.month, day: selected.day }
        : { year: today.year, month: today.month, day: today.day };
      minYear = Math.min(today.year - 120, view.year);
      maxYear = Math.max(today.year + 15, view.year);
      render();
      popover.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      input.setAttribute("aria-expanded", "true");
      positionPopover();
    }

    trigger.addEventListener("click", function () {
      if (popover.hidden) open();
      else close();
    });
    input.addEventListener("click", open);
    input.addEventListener("focus", open);
    input.addEventListener("keydown", function (event) {
      if (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "ArrowDown"
      ) {
        event.preventDefault();
        open();
      }
    });

    popover.addEventListener("change", function (event) {
      var target = event.target;
      if (target.hasAttribute("data-calendar-year")) {
        view.year = Number(target.value);
        view.day = Math.min(view.day, monthLength(view.year, view.month));
        render();
      } else if (target.hasAttribute("data-calendar-month")) {
        view.month = Number(target.value);
        view.day = Math.min(view.day, monthLength(view.year, view.month));
        render();
      } else if (target.hasAttribute("data-calendar-day")) {
        view.day = Number(target.value);
      }
      positionPopover();
    });

    popover.addEventListener("click", function (event) {
      var target = event.target.closest("button");
      if (!target) return;
      if (target.hasAttribute("data-calendar-today")) {
        today = jalaliToday();
        view = { year: today.year, month: today.month, day: today.day };
        chooseCurrent();
      } else if (target.hasAttribute("data-calendar-clear")) {
        emitValue("");
        close();
      } else if (target.hasAttribute("data-calendar-confirm")) {
        chooseCurrent();
      }
    });

    document.addEventListener("pointerdown", function (event) {
      if (!wrapper.contains(event.target) && !popover.contains(event.target))
        close();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") close();
    });
    window.addEventListener("resize", positionPopover);
    document.addEventListener("scroll", positionPopover, true);
  }

  function init() {
    document.querySelectorAll("[data-jalali-date]").forEach(createPicker);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
  window.AynimPersianDate = { init: init };
})();
