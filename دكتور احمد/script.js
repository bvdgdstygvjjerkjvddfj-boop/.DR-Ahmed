(function () {
  "use strict";

  // أيام الإجازة (0 = الأحد ... 5 = الجمعة)
  var CLOSED_DAYS = [5];

  var form = document.getElementById("bookingForm");
  var statusEl = document.getElementById("formStatus");
  var dateInput = document.getElementById("date");

  /* ---------- أدوات ---------- */
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  function toISO(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  // تحويل الأرقام العربية والفارسية إلى إنجليزية
  function digits(str) {
    return String(str)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06f0); });
  }

  // تصحيح السنة المكتوبة بخانتين (مثال: 0026 تتحول إلى 2026)
  function fixYear(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    if (m && Number(m[1]) < 100) {
      return String(2000 + Number(m[1])) + "-" + m[2] + "-" + m[3];
    }
    return iso;
  }

  function parseISO(iso) {
    var p = iso.split("-");
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  /* ---------- سنة الفوتر ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- القائمة في الموبايل ---------- */
  var navToggle = document.getElementById("navToggle");
  var nav = document.getElementById("mainNav");

  function setMenu(open) {
    if (!navToggle || !nav) return;
    nav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    navToggle.setAttribute("aria-label", open ? "إغلاق القائمة" : "فتح القائمة");
  }

  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      setMenu(navToggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth > 900) setMenu(false);
    });
  }

  /* ---------- ظل الهيدر عند التمرير ---------- */
  var headerEl = document.getElementById("header");
  function onScroll() {
    if (headerEl) headerEl.classList.toggle("is-scrolled", window.scrollY > 10);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- ظهور تدريجي عند التمرير (يعمل فقط لو المتصفح يدعمه) ---------- */
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("IntersectionObserver" in window && !reduceMotion) {
    document.documentElement.classList.add("js");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll(".service, .form, .booking__info, .contact > div, .contact__list li").forEach(function (el) {
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  /* ---------- نموذج الحجز ---------- */
  if (!form) return;

  // رابط واتساب الأساسي يُقرأ من الـ HTML (data-whatsapp في الفورم)
  var waBase = (form.getAttribute("data-whatsapp") || "").replace(/\/+$/, "");
  var doctorName = form.getAttribute("data-doctor") || "";

  // توحيد كل روابط واتساب في الصفحة على نفس الرقم
  if (waBase) {
    document.querySelectorAll("a[data-whatsapp]").forEach(function (a) {
      a.setAttribute("href", waBase);
    });
  }

  if (dateInput) {
    var now = new Date();
    dateInput.min = toISO(now);
    // سقف للحجز: سنة من اليوم (يمنع كتابة سنة بخمسة أرقام في كروم)
    dateInput.max = toISO(new Date(now.getFullYear() + 1, now.getMonth(), now.getDate()));
  }

  function setError(id, message) {
    var input = document.getElementById(id);
    var errorEl = document.getElementById(id + "Error");
    if (errorEl) errorEl.textContent = message;
    if (input) {
      input.setAttribute("aria-invalid", message ? "true" : "false");
      if (input.parentElement) input.parentElement.classList.toggle("invalid", Boolean(message));
    }
    return !message;
  }

  function validate() {
    var ok = true;

    var name = document.getElementById("name").value.trim();
    ok = setError("name", name.length < 3 ? "من فضلك اكتب اسمك بالكامل" : "") && ok;

    var phone = digits(form.phone.value).replace(/[\s\-]/g, "");
    var phoneOk = /^(\+?20|0)?1[0125]\d{8}$/.test(phone) || /^\+?\d{9,15}$/.test(phone);
    ok = setError("phone", phoneOk ? "" : "اكتب رقم موبايل صحيح، مثال: 01012345678") && ok;

    var ageVal = digits(form.age.value).trim();
    var ageBad = ageVal !== "" && (!/^\d{1,3}$/.test(ageVal) || Number(ageVal) < 1 || Number(ageVal) > 120);
    ok = setError("age", ageBad ? "اكتب سنًا صحيحًا بين 1 و 120" : "") && ok;

    ok = setError("service", form.service.value ? "" : "اختر نوع الكشف") && ok;

    var dateMsg = "";
    var dateVal = fixYear(digits(form.date.value).trim());
    if (dateVal && dateVal !== form.date.value) form.date.value = dateVal;
    if (!dateVal) {
      dateMsg = "اختر تاريخ الحجز";
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      dateMsg = "اختر تاريخًا صحيحًا";
    } else {
      var chosen = parseISO(dateVal);
      if (isNaN(chosen.getTime())) {
        dateMsg = "اختر تاريخًا صحيحًا";
      } else if (dateVal < toISO(new Date())) {
        dateMsg = "التاريخ المختار (" + formatDate(dateVal) + ") سابق لتاريخ اليوم (" + formatDate(toISO(new Date())) + ")";
      } else if (dateInput && dateInput.max && dateVal > dateInput.max) {
        dateMsg = "اختر تاريخًا خلال السنة القادمة";
      } else if (CLOSED_DAYS.indexOf(chosen.getDay()) !== -1) {
        dateMsg = "هذا اليوم إجازة (الجمعة)، اختر يومًا آخر";
      }
    }
    ok = setError("date", dateMsg) && ok;

    return ok;
  }

  function formatDate(iso) {
    try {
      return parseISO(iso).toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    } catch (e) {
      return iso;
    }
  }

  // إزالة رسالة الخطأ عند التعديل
  ["name", "phone", "age", "service", "exam", "date"].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    var evt = el.tagName === "SELECT" || el.type === "date" ? "change" : "input";
    el.addEventListener(evt, function () {
      setError(id, "");
      statusEl.textContent = "";
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    statusEl.textContent = "";

    if (!validate()) {
      statusEl.textContent = "راجع الحقول المطلوبة ثم أعد المحاولة.";
      var firstInvalid = form.querySelector(".invalid input, .invalid select");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var age = digits(form.age.value).trim();
    var exam = form.exam.value;
    var notes = form.notes.value.trim();

    var lines = [
      "السلام عليكم " + doctorName + "،",
      "أريد حجز موعد بالبيانات التالية:",
      "",
      "الاسم: " + document.getElementById("name").value.trim(),
      "الموبايل: " + digits(form.phone.value).trim()
    ];
    if (age) lines.push("السن: " + age);
    lines.push("نوع الكشف: " + form.service.value);
    if (exam) lines.push("نوع الفحص: " + exam);
    lines.push("التاريخ: " + formatDate(fixYear(digits(form.date.value).trim())));
    if (notes) lines.push("ملاحظات: " + notes);

    var url = waBase + "?text=" + encodeURIComponent(lines.join("\n"));

    // فتح واتساب في تبويب جديد، وإن حجبه المتصفح ننتقل إليه في نفس الصفحة
    var win = window.open(url, "_blank");
    if (win) {
      win.opener = null;
    } else {
      window.location.href = url;
    }

    statusEl.textContent = "تم تجهيز رسالة الحجز. اضغط إرسال في واتساب لتأكيد طلبك.";
  });
})();