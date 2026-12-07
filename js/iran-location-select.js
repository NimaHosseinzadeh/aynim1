(function () {
  "use strict";

  var locations = {
    "آذربایجان شرقی": [
      "تبریز",
      "مراغه",
      "مرند",
      "اهر",
      "میانه",
      "شبستر",
      "بناب",
      "اسکو",
    ],
    "آذربایجان غربی": [
      "ارومیه",
      "خوی",
      "مهاباد",
      "میاندوآب",
      "بوکان",
      "سلماس",
      "نقده",
      "پیرانشهر",
    ],
    اردبیل: ["اردبیل", "پارس‌آباد", "مشگین‌شهر", "خلخال", "گرمی", "بیله‌سوار"],
    اصفهان: [
      "اصفهان",
      "کاشان",
      "خمینی‌شهر",
      "نجف‌آباد",
      "شاهین‌شهر",
      "شهرضا",
      "مبارکه",
      "فولادشهر",
      "گلپایگان",
      "نطنز",
    ],
    البرز: ["کرج", "فردیس", "نظرآباد", "هشتگرد", "اشتهارد", "طالقان"],
    ایلام: ["ایلام", "دهلران", "مهران", "آبدانان", "دره‌شهر", "ایوان"],
    بوشهر: [
      "بوشهر",
      "برازجان",
      "گناوه",
      "کنگان",
      "عسلویه",
      "خورموج",
      "دیر",
      "جم",
    ],
    تهران: [
      "تهران",
      "ری",
      "اسلامشهر",
      "شهریار",
      "قدس",
      "ملارد",
      "پاکدشت",
      "ورامین",
      "دماوند",
      "فیروزکوه",
      "رباط‌کریم",
    ],
    "چهارمحال و بختیاری": [
      "شهرکرد",
      "بروجن",
      "فارسان",
      "لردگان",
      "سامان",
      "اردل",
    ],
    "خراسان جنوبی": ["بیرجند", "قائن", "طبس", "فردوس", "نهبندان", "سرایان"],
    "خراسان رضوی": [
      "مشهد",
      "نیشابور",
      "سبزوار",
      "تربت حیدریه",
      "کاشمر",
      "قوچان",
      "چناران",
      "تربت جام",
      "تایباد",
      "گناباد",
      "فریمان",
    ],
    "خراسان شمالی": ["بجنورد", "شیروان", "اسفراین", "جاجرم", "فاروج", "آشخانه"],
    خوزستان: [
      "اهواز",
      "دزفول",
      "آبادان",
      "خرمشهر",
      "ماهشهر",
      "شوشتر",
      "بهبهان",
      "اندیمشک",
      "ایذه",
      "مسجدسلیمان",
    ],
    زنجان: ["زنجان", "ابهر", "خرمدره", "قیدار", "سلطانیه"],
    سمنان: ["سمنان", "شاهرود", "دامغان", "گرمسار", "مهدی‌شهر", "سرخه"],
    "سیستان و بلوچستان": [
      "زاهدان",
      "زابل",
      "چابهار",
      "ایرانشهر",
      "سراوان",
      "خاش",
      "کنارک",
      "نیک‌شهر",
    ],
    فارس: [
      "شیراز",
      "مرودشت",
      "کازرون",
      "جهرم",
      "فسا",
      "لار",
      "داراب",
      "آباده",
      "فیروزآباد",
    ],
    قزوین: ["قزوین", "تاکستان", "الوند", "آبیک", "بوئین‌زهرا"],
    قم: ["قم", "جعفریه", "کهک", "سلفچگان"],
    کردستان: ["سنندج", "سقز", "مریوان", "بانه", "قروه", "کامیاران", "بیجار"],
    کرمان: [
      "کرمان",
      "سیرجان",
      "رفسنجان",
      "جیرفت",
      "بم",
      "زرند",
      "شهربابک",
      "بافت",
      "کهنوج",
    ],
    کرمانشاه: [
      "کرمانشاه",
      "اسلام‌آباد غرب",
      "پاوه",
      "جوانرود",
      "کنگاور",
      "هرسین",
      "سنقر",
    ],
    "کهگیلویه و بویراحمد": ["یاسوج", "دهدشت", "گچساران", "لیکک", "سی‌سخت"],
    گلستان: [
      "گرگان",
      "گنبدکاووس",
      "علی‌آباد کتول",
      "بندر ترکمن",
      "آزادشهر",
      "مینودشت",
      "کردکوی",
    ],
    گیلان: [
      "رشت",
      "بندر انزلی",
      "لاهیجان",
      "لنگرود",
      "آستارا",
      "رودسر",
      "فومن",
      "صومعه‌سرا",
    ],
    لرستان: [
      "خرم‌آباد",
      "بروجرد",
      "دورود",
      "الیگودرز",
      "کوهدشت",
      "ازنا",
      "نورآباد",
    ],
    مازندران: [
      "ساری",
      "بابل",
      "آمل",
      "قائم‌شهر",
      "چالوس",
      "نوشهر",
      "تنکابن",
      "بابلسر",
      "بهشهر",
      "رامسر",
    ],
    مرکزی: ["اراک", "ساوه", "خمین", "محلات", "دلیجان", "شازند", "تفرش"],
    هرمزگان: [
      "بندرعباس",
      "میناب",
      "قشم",
      "کیش",
      "بندرلنگه",
      "جاسک",
      "رودان",
      "حاجی‌آباد",
      "بستک",
    ],
    همدان: ["همدان", "ملایر", "نهاوند", "تویسرکان", "اسدآباد", "کبودرآهنگ"],
    یزد: ["یزد", "میبد", "اردکان", "بافق", "تفت", "مهریز", "ابرکوه"],
  };
  var provinces = Object.keys(locations);

  function addOption(select, value, label) {
    var option = document.createElement("option");
    option.value = value;
    option.textContent = label || value;
    select.appendChild(option);
  }

  function fillCities(citySelect, province, selectedCity) {
    var cities = locations[province] || [];
    citySelect.replaceChildren();
    addOption(citySelect, "", "انتخاب شهر");
    cities.forEach(function (city) {
      addOption(citySelect, city);
    });
    if (selectedCity && !cities.includes(selectedCity))
      addOption(citySelect, selectedCity);
    citySelect.disabled = !province;
    citySelect.value = selectedCity || "";
  }

  function set(provinceSelect, citySelect, province, city) {
    if (!provinceSelect || !citySelect) return;
    if (province && !provinces.includes(province))
      addOption(provinceSelect, province);
    provinceSelect.value = province || "";
    fillCities(citySelect, province || "", city || "");
  }

  function init() {
    document
      .querySelectorAll("[data-iran-province]")
      .forEach(function (provinceSelect) {
        var form = provinceSelect.form;
        var citySelect = form && form.querySelector("[data-iran-city]");
        if (!citySelect) return;
        provinceSelect.replaceChildren();
        addOption(provinceSelect, "", "انتخاب استان");
        provinces.forEach(function (province) {
          addOption(provinceSelect, province);
        });
        fillCities(citySelect, "", "");
        provinceSelect.addEventListener("change", function () {
          fillCities(citySelect, provinceSelect.value, "");
        });
        if (form)
          form.addEventListener("reset", function () {
            window.setTimeout(function () {
              set(provinceSelect, citySelect, "", "");
            }, 0);
          });
      });
  }

  window.AynimIranLocation = {
    init: init,
    set: set,
    provinces: provinces.slice(),
    cities: locations,
  };
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else init();
})();
