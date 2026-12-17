// ==========================
// Smooth Scrolling Navigation (offset for the sticky header)
// ==========================
function scrollToSection(hash) {
  const target = document.querySelector(hash);
  if (!target) return;
  const header = document.querySelector("header");
  const offset = (header ? header.getBoundingClientRect().height : 0) + 12;
  const top = target.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  history.replaceState(null, "", hash);
}

document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
  anchor.addEventListener("click", (e) => {
    const href = anchor.getAttribute("href");
    if (!href || href === "#") return;
    if (document.querySelector(href)) {
      e.preventDefault();
      scrollToSection(href);
      if (href === "#mainContent") document.querySelector(href).focus({ preventScroll: true });
    }
  });
});

// ==========================
// Header / Navigation Toggles
// ==========================
const siteHeader = document.querySelector("header");
const navToggleBtn = document.getElementById("navToggle");
const navLinkButtons = document.querySelectorAll(".nav-link");

if (navToggleBtn && siteHeader) {
  navToggleBtn.addEventListener("click", () => {
    const isOpen = siteHeader.classList.toggle("nav-open");
    navToggleBtn.setAttribute("aria-expanded", String(isOpen));
  });
}

navLinkButtons.forEach((link) => {
  link.addEventListener("click", () => {
    if (
      window.innerWidth <= 768 &&
      siteHeader?.classList.contains("nav-open")
    ) {
      siteHeader.classList.remove("nav-open");
      navToggleBtn?.setAttribute("aria-expanded", "false");
    }
  });
});

window.addEventListener("resize", () => {
  if (window.innerWidth > 768 && siteHeader?.classList.contains("nav-open")) {
    siteHeader.classList.remove("nav-open");
    navToggleBtn?.setAttribute("aria-expanded", "false");
  }
});

// ==========================
// Dark/Light Mode with Storage
// ==========================
const themeToggle = document.getElementById("themeToggle");
const root = document.documentElement;
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");

// The theme itself is applied in <head> before first paint; this keeps the
// icon in sync and lets the device setting apply until the visitor chooses.
const syncThemeIcon = () => {
  const dark = root.dataset.theme === "dark";
  themeToggle.innerHTML = `<i class="fas fa-${dark ? "sun" : "moon"}" aria-hidden="true"></i>`;
  themeToggle.setAttribute("aria-pressed", String(dark));
};
const savedTheme = () => {
  try { return localStorage.getItem("theme"); } catch (e) { return null; }
};
syncThemeIcon();

darkQuery.addEventListener?.("change", (e) => {
  if (savedTheme()) return;
  if (e.matches) root.dataset.theme = "dark";
  else delete root.dataset.theme;
  syncThemeIcon();
});

themeToggle.addEventListener("click", () => {
  const goDark = root.dataset.theme !== "dark";
  if (goDark) root.dataset.theme = "dark";
  else delete root.dataset.theme;
  try { localStorage.setItem("theme", goDark ? "dark" : "light"); } catch (e) {}
  syncThemeIcon();
});

// ==========================
// Parallax Hero Image Effect
// ==========================
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (!prefersReducedMotion) {
  window.addEventListener(
    "scroll",
    () => {
      const hero = document.querySelector("#hero");
      if (hero) hero.style.backgroundPositionY = `${window.scrollY * 0.5}px`;
    },
    { passive: true }
  );
}

// ==========================
// Typing Animation
// ==========================
const typingText = document.getElementById("typing-text");
const phrases = [
  "Registered nurse. Laboratory scientist.",
  "Measuring how microbes hold on to surfaces.",
  "Antimicrobial resistance, surfaces and water.",
];
let phraseIndex = 0,
  letterIndex = 0,
  isDeleting = false;

function type() {
  const currentPhrase = phrases[phraseIndex];
  if (isDeleting) {
    typingText.textContent = currentPhrase.substring(0, letterIndex--);
  } else {
    typingText.textContent = currentPhrase.substring(0, letterIndex++);
  }

  let typingSpeed = isDeleting ? 60 : 120;
  if (!isDeleting && letterIndex > currentPhrase.length) {
    typingSpeed = 1500; // pause before deleting
    isDeleting = true;
  } else if (isDeleting && letterIndex === 0) {
    isDeleting = false;
    phraseIndex = (phraseIndex + 1) % phrases.length;
  }
  setTimeout(type, typingSpeed);
}
if (prefersReducedMotion) {
  typingText.textContent = phrases[0];
} else {
  type();
}

// ==========================
// Scroll Reveal Animations
// ==========================
const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("reveal");
        observer.unobserve(entry.target);
      }
    });
  },
  // threshold 0, not 0.2: sections taller than five screens (Experience on
  // phones) can never be 20% visible, so they would stay hidden forever.
  { threshold: 0, rootMargin: "0px 0px -12% 0px" }
);

document
  .querySelectorAll(".fade-in, .card, .project-card, .timeline-card")
  .forEach((el) => observer.observe(el));

// ==========================
// Metric Counters
// ==========================
const counterElements = document.querySelectorAll("[data-count]");

if (counterElements.length) {
  const countObserver = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.target.dataset.counted !== "true") {
          animateCounter(entry.target);
          entry.target.dataset.counted = "true";
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.6 }
  );

  counterElements.forEach((el) => countObserver.observe(el));
}

function animateCounter(element) {
  const target = Number(element.dataset.count) || 0;
  const duration = Number(element.dataset.duration) || 1500;
  const suffix = element.dataset.suffix || "";
  const prefix = element.dataset.prefix || "";
  if (prefersReducedMotion) {
    element.textContent = `${prefix}${target.toLocaleString()}${suffix}`;
    return;
  }
  const startTime = performance.now();

  const step = (currentTime) => {
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const value = Math.round(progress * target);
    element.textContent = `${prefix}${value.toLocaleString()}${suffix}`;

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  };

  requestAnimationFrame(step);
}

// ==========================
// Visual Timeline Parallax
// ==========================
const parallaxCards = document.querySelectorAll(
  ".timeline-card[data-parallax-speed]"
);

function handleParallax() {
  const scrollY = window.scrollY;
  parallaxCards.forEach((card) => {
    const speed = parseFloat(card.dataset.parallaxSpeed) || 0.2;
    const offset = scrollY * speed * -0.05;
    card.style.setProperty("--parallax", `${offset}px`);
  });
}

if (parallaxCards.length && !prefersReducedMotion) {
  handleParallax();
  window.addEventListener("scroll", handleParallax, { passive: true });
}

// ==========================
// Header Scroll Effects & Scroll Spy (position based)
// ==========================
const navLinks = Array.from(document.querySelectorAll(".nav-link[href^='#']"));
const spySections = navLinks
  .map((link) => ({ link, section: document.querySelector(link.getAttribute("href")) }))
  .filter((x) => x.section);

function updateActiveNav() {
  const header = document.querySelector("header");
  const line = (header ? header.getBoundingClientRect().height : 0) + window.innerHeight * 0.25;
  let current = null;
  spySections.forEach((x) => {
    if (x.section.getBoundingClientRect().top <= line) current = x;
  });
  // at the very bottom, highlight the last section
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
    current = spySections[spySections.length - 1];
  }
  navLinks.forEach((l) => l.classList.remove("active"));
  if (current && !current.link.classList.contains("nav-cta")) current.link.classList.add("active");
}

window.addEventListener("scroll", () => {
  if (siteHeader) siteHeader.classList.toggle("header-scrolled", window.scrollY > 40);
  updateActiveNav();
}, { passive: true });
updateActiveNav();

// ==========================
// Back-to-Top Button
// ==========================
const backToTop = document.createElement("button");
backToTop.type = "button";
backToTop.className = "back-to-top";
backToTop.setAttribute("aria-label", "Back to top");
// A ring that fills with scroll progress, around an arrow that lifts on hover.
backToTop.innerHTML = `
  <svg class="btt-ring" viewBox="0 0 52 52" aria-hidden="true">
    <defs>
      <linearGradient id="bttGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#14b8a6" />
        <stop offset="55%" stop-color="#0ea5e9" />
        <stop offset="100%" stop-color="#6366f1" />
      </linearGradient>
    </defs>
    <circle class="btt-track" cx="26" cy="26" r="23" />
    <circle class="btt-progress" cx="26" cy="26" r="23" />
  </svg>
  <svg class="btt-arrow" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
  </svg>`;
document.body.appendChild(backToTop);

const bttRing = backToTop.querySelector(".btt-progress");
const BTT_LEN = 2 * Math.PI * 23;
bttRing.style.strokeDasharray = BTT_LEN;

const updateBackToTop = () => {
  const doc = document.documentElement;
  const max = doc.scrollHeight - doc.clientHeight;
  const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
  bttRing.style.strokeDashoffset = BTT_LEN * (1 - p);
  backToTop.classList.toggle("is-visible", window.scrollY > 600);
};
window.addEventListener("scroll", updateBackToTop, { passive: true });
window.addEventListener("resize", updateBackToTop);
updateBackToTop();

backToTop.addEventListener("click", () => {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
  backToTop.blur();
});

// ==========================
// Secure Contact Buttons
// ==========================
const contactTrigger = document.getElementById("contactTrigger");
const copyEmailBtn = document.getElementById("copyEmailBtn");
const contactStatus = document.getElementById("contactStatus");

const secretEmail = String.fromCharCode(
  107,
  119,
  97,
  98,
  101,
  110,
  97,
  111,
  112,
  111,
  107,
  117,
  106,
  110,
  114,
  64,
  103,
  109,
  97,
  105,
  108,
  46,
  99,
  111,
  109
);
const mailSubject = "Portfolio Inquiry";
const mailtoLink = `mailto:${secretEmail}?subject=${encodeURIComponent(
  mailSubject
)}`;

const updateContactStatus = (message) => {
  if (contactStatus) {
    contactStatus.textContent = message;
  }
};

if (contactTrigger) {
  contactTrigger.addEventListener("click", () => {
    window.location.href = mailtoLink;
    updateContactStatus("Launching your email client...");
  });
}

if (copyEmailBtn) {
  copyEmailBtn.addEventListener("click", async () => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(secretEmail);
        updateContactStatus("Email copied. Paste it where you need it.");
      } catch (error) {
        console.warn("Clipboard copy failed", error);
        updateContactStatus("Copy failed. Try the email button instead.");
      }
      return;
    }

    const textArea = document.createElement("textarea");
    textArea.value = secretEmail;
    textArea.style.position = "fixed";
    textArea.style.opacity = "0";
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    try {
      // execCommand returns false when the browser refuses to copy
      const copied = document.execCommand("copy");
      updateContactStatus(
        copied
          ? "Email copied. Paste it where you need it."
          : "Copy failed. Try the email button instead."
      );
    } catch (error) {
      console.warn("Legacy copy failed", error);
      updateContactStatus("Copy failed. Try the email button instead.");
    }
    document.body.removeChild(textArea);
  });
}
