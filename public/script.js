"use strict";

document.documentElement.classList.add("js");

const CONTACT_EMAIL = "bhuvaneshwaransanjay2003@gmail.com";
const $ = (selector) => document.querySelector(selector);
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ===== Mobile menu ===== */
const header = $("#header");
const menuBtn = $("#menuBtn");

function setMenu(open) {
  header.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

menuBtn.addEventListener("click", () => setMenu(!header.classList.contains("open")));
$("#navMenu").addEventListener("click", (e) => {
  if (e.target.closest("a")) setMenu(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && header.classList.contains("open")) {
    setMenu(false);
    menuBtn.focus();
  }
});

/* ===== Header, back to top, active link ===== */
const toTop = $("#toTop");
const sections = document.querySelectorAll("main section[id]");
const navLinks = document.querySelectorAll("#navMenu a");

function onScroll() {
  header.classList.toggle("scrolled", window.scrollY > 20);
  toTop.classList.toggle("show", window.scrollY > 500);

  let current = "home";
  sections.forEach((section) => {
    if (section.getBoundingClientRect().top <= window.innerHeight * 0.35) current = section.id;
  });
  const atBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 4;
  if (atBottom) current = "contact";

  navLinks.forEach((link) => link.classList.toggle("active", link.hash === `#${current}`));
}

window.addEventListener("scroll", onScroll, { passive: true });
onScroll();
toTop.addEventListener("click", () => window.scrollTo({ top: 0 }));

/* ===== Scroll reveal ===== */
const revealItems = document.querySelectorAll(".reveal");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.1 });
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("visible"));
}

/* ===== Typing effect ===== */
const typed = $("#typed");
const words = ["Software Developer", "Python Developer"];

if (!reduceMotion) {
  let word = 0;
  let length = words[0].length;
  let deleting = true;

  const tick = () => {
    length += deleting ? -1 : 1;
    typed.textContent = words[word].slice(0, length);
    let delay = deleting ? 40 : 80;

    if (!deleting && length === words[word].length) {
      deleting = true;
      delay = 1600;
    } else if (deleting && length === 0) {
      deleting = false;
      word = (word + 1) % words.length;
      delay = 300;
    }
    setTimeout(tick, delay);
  };
  setTimeout(tick, 1600);
}

/* ===== Contact form ===== */
const form = $("#contactForm");
const status = $("#formStatus");
const fields = ["name", "email", "subject", "message"].map((id) => $(`#${id}`));

function validate(field) {
  const value = field.value.trim();
  let message = "";

  if (!value) message = "This field is required.";
  else if (field.id === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) message = "Enter a valid email address.";
  else if (field.id === "name" && value.length < 2) message = "Enter at least 2 characters.";
  else if (field.id === "message" && value.length < 10) message = "Enter at least 10 characters.";

  $(`#${field.id}Error`).textContent = message;
  field.setAttribute("aria-invalid", String(Boolean(message)));
  return !message;
}

fields.forEach((field) => {
  field.addEventListener("input", () => {
    status.textContent = "";
    if (field.getAttribute("aria-invalid") === "true") validate(field);
  });
});

const submitBtn = form.querySelector("button[type=submit]");

// 1) The Python backend (app.py). Returns false when it is not available.
async function sendWithBackend(data) {
  let response;
  try {
    response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  } catch {
    return false;
  }
  const result = await response.json().catch(() => ({}));
  if (response.ok && result.ok) return true;
  // The backend refused this message, so do not send it another way.
  if (response.status === 429 || (response.status === 400 && result.error)) throw new Error(result.error);
  return false;
}

// 2) FormSubmit, for static hosting. The first message sends an activation email.
async function sendWithFormService({ name, email, subject, message }) {
  const response = await fetch(`https://formsubmit.co/ajax/${CONTACT_EMAIL}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ name, email, message, _subject: `Portfolio: ${subject}` }),
  });
  const result = await response.json().catch(() => ({}));
  // FormSubmit reports success as a string, and can refuse with HTTP 200.
  if (!response.ok || String(result.success) !== "true") {
    throw new Error(result.message || "The email service did not accept the message.");
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const invalid = fields.filter((field) => !validate(field));
  if (invalid.length) {
    invalid[0].focus();
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  if (data.website) return; // hidden field that only bots fill in
  submitBtn.disabled = true;
  status.textContent = "Sending...";

  try {
    if (window.location.protocol === "file:") {
      throw new Error("Sending works on the published website, not from a file on your computer.");
    }
    if (!(await sendWithBackend(data))) await sendWithFormService(data);
    form.reset();
    fields.forEach((field) => field.removeAttribute("aria-invalid"));
    status.textContent = "Thank you. Your message has been sent.";
  } catch (error) {
    // Keeps what the visitor typed and offers their own email app instead.
    const body = `${data.message}\n\nFrom: ${data.name} (${data.email})`;
    const link = document.createElement("a");
    link.className = "text-link";
    link.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(data.subject)}&body=${encodeURIComponent(body)}`;
    link.textContent = "Send it from your email app";
    const reason = error instanceof TypeError ? "Please check your internet connection." : error.message;
    status.replaceChildren(`The message could not be sent. ${reason} `, link, ".");
  } finally {
    submitBtn.disabled = false;
  }
});

$("#year").textContent = new Date().getFullYear();
