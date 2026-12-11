/* =========================================================
   BR Architects - site behaviour
   ========================================================= */

// ---- Contact form settings (Google Apps Script) -----------
// Messages go to a Google Sheet tab and Gmail. The script picks the tab from `domain`,
// so a new website address must be added to TABS inside the script.
const FORM_CONFIG = {
  endpoint:
    "https://script.google.com/macros/s/AKfycbwPYyhj1PMZSwQLhuHok9lv9C3EGkrJIqFhyZwpxrE_VUyv_bCsut7GZEWEQ5__HoJn/exec",
};

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const canHover = matchMedia("(hover: hover)").matches;

// ---- Header: solid on scroll, back-to-top ----------------
const header = $("#site-header");
const toTop = $("#to-top");
const heroBg = $("[data-parallax]");
function onScroll() {
  const y = window.scrollY;
  header.classList.toggle("scrolled", y > 40);
  toTop.classList.toggle("show", y > 600);
  if (heroBg && !reduceMotion && y < window.innerHeight) {
    heroBg.style.transform = `translateY(${y * 0.25}px)`;
  }
}
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
toTop.addEventListener("click", () => window.scrollTo({ top: 0 }));

// ---- Mobile menu: collapse first, then jump --------------
const navMenu = $("#mainNav");
$$(".nav-link, .btn-gold", navMenu).forEach((link) => {
  link.addEventListener("click", (e) => {
    if (!navMenu.classList.contains("show")) return;
    e.preventDefault();
    const target = $(link.getAttribute("href"));
    navMenu.addEventListener("hidden.bs.collapse", () => target.scrollIntoView(), { once: true });
    bootstrap.Collapse.getOrCreateInstance(navMenu).hide();
  });
});

// ---- Active nav link while scrolling ---------------------
const spyLinks = $$(".navbar .nav-link");
const spy = new IntersectionObserver(
  (entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        spyLinks.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + en.target.id));
      }
    });
  },
  { rootMargin: "-45% 0px -50% 0px" },
);
spyLinks.forEach((l) => {
  const sec = $(l.getAttribute("href"));
  if (sec) spy.observe(sec);
});

// ---- Reveal on scroll + counters -------------------------
function countUp(el) {
  const target = +el.dataset.count;
  if (reduceMotion) {
    el.textContent = target;
    return;
  }
  const dur = 1600,
    t0 = performance.now();
  (function tick(now) {
    const p = Math.min((now - t0) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
}
const revealObs = new IntersectionObserver(
  (entries, obs) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      $$("[data-count]", en.target).forEach(countUp);
      obs.unobserve(en.target);
    });
  },
  { threshold: 0.15 },
);
$$(".reveal").forEach((el) => revealObs.observe(el));

// ---- 3D tilt on cards (mouse devices only) ---------------
if (canHover && !reduceMotion) {
  $$("[data-tilt]").forEach((card) => {
    const max = 7;
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      card.classList.remove("resting");
      card.style.setProperty("--ry", `${px * max * 2}deg`);
      card.style.setProperty("--rx", `${-py * max * 2}deg`);
    });
    card.addEventListener("mouseleave", () => {
      card.classList.add("resting");
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  });
}

// ---- Project filter --------------------------------------
const items = $$(".project-item");
$$(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    $$(".filter-btn").forEach((b) => {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-pressed", b === btn);
    });
    const f = btn.dataset.filter;
    items.forEach((it) => {
      const show = f === "all" || it.dataset.cat === f;
      if (show) {
        it.classList.remove("hide");
        requestAnimationFrame(() => it.classList.remove("fade"));
      } else {
        it.classList.add("fade");
        setTimeout(() => it.classList.contains("fade") && it.classList.add("hide"), 350);
      }
    });
  });
});

// ---- Project lightbox ------------------------------------
const modalEl = $("#projectModal");
const modal = new bootstrap.Modal(modalEl);
let lastCard = null; // card that opened the modal, so focus can go back to it
modalEl.addEventListener("hidden.bs.modal", () => {
  if (lastCard) lastCard.focus({ preventScroll: true });
  lastCard = null;
});
function openProject(card) {
  lastCard = card;
  const img = $("img", card);
  $("#pm-img").src = img.src;
  $("#pm-img").alt = img.alt;
  $("#pm-title").textContent = card.dataset.title;
  $("#pm-meta").textContent = card.dataset.meta; // plain text: the HTML entities in data-meta are already decoded
  $("#pm-desc").textContent = card.dataset.desc;
  modal.show();
}
$$(".project-card").forEach((card) => {
  card.addEventListener("click", () => openProject(card));
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openProject(card);
    }
  });
});
// "Discuss a similar project" closes the modal, then scrolls to the form.
// It must NOT use data-bs-dismiss: with href="#contact" Bootstrap would try to close #contact instead of the modal.
$("#pm-cta").addEventListener("click", (e) => {
  e.preventDefault();
  lastCard = null; // going to the form, not back to the card
  modalEl.addEventListener("hidden.bs.modal", () => $("#contact").scrollIntoView(), { once: true });
  modal.hide();
});

// ---- Contact form ----------------------------------------
// Fields, text captcha and the Send button. Send stays disabled until every field and the code are valid.
const form = $("#contact-form");
const sendBtn = $("#send-btn");
const sendHint = $("#send-hint");
const statusBox = $("#form-status");
const captchaInput = $("#f-captcha");
const captchaMsg = $("#captcha-msg");
const fields = $$("input:not([type=checkbox]), textarea", form);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CAPTCHA_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I/L
let captchaCode = "";
let sending = false;

function showStatus(type, msg) {
  const box = document.createElement("div");
  box.className = `alert alert-${type}`;
  box.setAttribute("role", "alert");
  box.textContent = msg;
  statusBox.replaceChildren(box);
}

function setLoading(on) {
  sending = on;
  $(".spinner-border", sendBtn).classList.toggle("d-none", !on);
  $(".btn-text", sendBtn).textContent = on ? "Sending..." : "Send Message";
  updateButton();
}

// Text captcha: stops simple spam bots. It runs in the browser only, so it is not a server-side check.
function captchaMatches() {
  return captchaInput.value.trim().toUpperCase() === captchaCode;
}

function checkCaptcha() {
  const ok = captchaMatches();
  captchaInput.setCustomValidity(ok ? "" : "Code does not match");
  return ok;
}

function newCaptcha(message = "Please type the code shown.") {
  captchaCode = Array.from({ length: 5 }, () => CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)]).join(
    "",
  );
  const box = $("#captcha-code");
  box.setAttribute("aria-label", "Code: " + [...captchaCode].join(" "));
  box.replaceChildren(
    ...[...captchaCode].map((char) => {
      const span = document.createElement("span");
      span.textContent = char;
      span.setAttribute("aria-hidden", "true");
      span.style.transform = `rotate(${Math.round(Math.random() * 30 - 15)}deg)`;
      return span;
    }),
  );
  captchaInput.value = "";
  captchaMsg.textContent = message;
  checkCaptcha();
}

// Rules the browser does not cover by itself (spaces-only, strict email, phone digits).
function applyRule(el) {
  if (el === captchaInput) {
    const typedFullCode = el.value.trim().length === 5;
    captchaMsg.textContent =
      typedFullCode && !captchaMatches() ? "That code did not match." : "Please type the code shown.";
    return checkCaptcha();
  }
  const value = el.value.trim();
  let bad = el.required && !value;
  if (value && el.type === "email") bad = !EMAIL_RE.test(value);
  if (value && el.type === "tel") bad = !/^\+?\d{7,15}$/.test(value);
  if (value && el.name === "name") bad = !/\p{L}/u.test(value); // a name needs at least one letter
  el.setCustomValidity(bad ? "Invalid" : "");
}

function applyRules() {
  fields.forEach((el) => el !== captchaInput && applyRule(el));
}

function updateButton() {
  applyRules();
  checkCaptcha();
  const valid = form.checkValidity();
  sendBtn.disabled = sending || !valid;
  sendHint.hidden = valid;
}

// Show a field's state once the user has left it (or has typed the full code).
function mark(el) {
  if (!fields.includes(el)) return;
  applyRule(el);
  el.classList.toggle("is-invalid", !el.validity.valid);
  el.classList.toggle("is-valid", el.validity.valid && el.value.trim() !== "");
}

function clearMarks() {
  fields.forEach((el) => el.classList.remove("is-invalid", "is-valid"));
}

form.addEventListener("input", (e) => {
  const el = e.target;
  // Phone accepts digits only, with an optional leading "+".
  if (el.type === "tel") el.value = el.value.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");
  const alreadyMarked = el.classList.contains("is-invalid") || el.classList.contains("is-valid");
  if (alreadyMarked || (el === captchaInput && el.value.length === 5)) mark(el);
  updateButton();
});
form.addEventListener("focusout", (e) => mark(e.target));

$("#captcha-new").addEventListener("click", () => {
  newCaptcha();
  captchaInput.classList.remove("is-invalid", "is-valid");
  captchaInput.focus();
  updateButton();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  statusBox.replaceChildren();
  fields.forEach((el) => (el.value = el.value.trim())); // a field with only spaces counts as empty
  applyRules();
  if (!checkCaptcha() && captchaInput.value) newCaptcha("That code did not match. Type the new one.");
  if (!form.checkValidity()) {
    form.classList.add("was-validated");
    form.querySelector(":invalid").focus();
    return;
  }
  if (form.botcheck.checked) return; // hidden honeypot filled in: it is a bot

  setLoading(true);
  try {
    const data = Object.fromEntries(new FormData(form));
    const res = await fetch(FORM_CONFIG.endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" }, // keeps the request "simple": no CORS preflight
      body: JSON.stringify({
        domain: location.hostname,
        subject: data.subject,
        name: data.name,
        email: data.email,
        phone: data.phone,
        message: data.message,
      }),
    });
    const json = await res.json();
    if (json.success) {
      showStatus("success", "Thank you! Your message has been sent. We'll get back to you soon.");
      form.reset();
      form.classList.remove("was-validated");
      newCaptcha();
      clearMarks();
    } else {
      showStatus("danger", json.message || "Something went wrong. Please try again.");
    }
  } catch {
    showStatus("danger", "Network error. Please check your connection or message us on WhatsApp.");
  } finally {
    setLoading(false);
  }
});

newCaptcha();
updateButton();

// ---- WhatsApp chat widget ---------------------------------
// A small chat card. "Start Chat" opens wa.me in a new tab. Nothing is stored or sent to our server.
(function () {
  const widget = $("#wa-widget");
  if (!widget) return;
  const panel = $("#wa-panel");
  const toggle = $("#wa-toggle");
  $("#wa-time").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });

  function setOpen(on) {
    panel.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    toggle.setAttribute("aria-label", on ? "Close WhatsApp chat" : "Chat with us on WhatsApp");
    if (on) $("#wa-close").focus();
  }
  toggle.addEventListener("click", (e) => {
    e.stopPropagation();
    setOpen(panel.hidden);
  });
  $("#wa-close").addEventListener("click", () => {
    setOpen(false);
    toggle.focus();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!panel.hidden && !widget.contains(e.target)) setOpen(false);
  });
})();

$("#year").textContent = new Date().getFullYear();
