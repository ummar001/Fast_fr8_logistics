document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  // =========================
  // NAV (mobile menu + hide-on-scroll header)
  // =========================
  const nav = document.querySelector(".site-nav");
  const navBtn = document.querySelector(".site-nav__toggle");
  const navMenu = document.querySelector("#siteNavMenu");
  const navLabel = navBtn ? navBtn.querySelector(".site-nav__label") : null;
  const mobileMQ = window.matchMedia("(max-width: 768px)");
  let setNavOpen = () => {};

  // =========================
  // SMOOTH SCROLL (Lenis, desktop + touch)
  // Replaces luxy, which moved the whole page inside a position:fixed, translate3d wrapper:
  // mobile browsers then dropped other fixed elements (bottom Call/WhatsApp bar) mid-scroll.
  // Lenis animates the real document scroll position, so fixed elements behave natively.
  // =========================
  let lenis = null;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.Lenis && !reduceMotion) {
    lenis = new window.Lenis({
      lerp: 0.1,            // similar glide to the old luxy wrapperSpeed 0.12
      smoothWheel: true,
      syncTouch: true,      // smooth on phones too (owner request)
      syncTouchLerp: 0.075,
      touchInertiaMultiplier: 30,
    });
    lenis.on("scroll", () => { if (window.ScrollTrigger) window.ScrollTrigger.update(); });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    window.__lenis = lenis;
  }

  // =========================
  // STICKY CALL / WHATSAPP BAR (phones): hidden on the landing view, shown once the visitor
  // scrolls past CTA_SHOW_AT (60% of the screen height, roughly where the hero buttons leave view).
  // Lenis moves the real document scroll, so window scroll events and scrollY stay accurate.
  // =========================
  const ctaBar = document.querySelector("body > .sticky-cta, body > .svc-sticky-cta");
  if (ctaBar) {
    const root = document.documentElement;
    const CTA_SHOW_AT = () => Math.round(window.innerHeight * 0.6);
    let ctaTick = false;
    const updateCta = () => {
      ctaTick = false;
      root.classList.toggle("cta-visible", window.scrollY > CTA_SHOW_AT());
    };
    const queueCta = () => { if (!ctaTick) { ctaTick = true; requestAnimationFrame(updateCta); } };
    window.addEventListener("scroll", queueCta, { passive: true });
    window.addEventListener("resize", queueCta, { passive: true });
    if (lenis) lenis.on("scroll", queueCta);
    updateCta();
  }

  if (nav && navBtn && navMenu) {
    const root = document.documentElement;
    const isOpen = () => navMenu.classList.contains("is-open");
    navMenu.setAttribute("data-lenis-prevent", ""); // menu panel keeps its own native scrolling

    // Everything outside the nav is made inert while the menu is open,
    // so taps and focus can't reach the page, sticky bar, WhatsApp button or cookie banner.
    let inerted = [];
    const setBackgroundInert = (on) => {
      if (on) {
        inerted = [...document.body.children].filter(
          (el) => el !== nav && !el.contains(nav) && el.tagName !== "SCRIPT" && !el.inert
        );
        inerted.forEach((el) => { el.inert = true; });
      } else {
        inerted.forEach((el) => { el.inert = false; });
        inerted = [];
      }
    };

    const focusables = () =>
      [...nav.querySelectorAll("a[href], button:not([disabled])")].filter(
        (el) => el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden"
      );

    setNavOpen = (open, { returnFocus = false } = {}) => {
      if (open === isOpen()) return;
      navMenu.classList.toggle("is-open", open);
      nav.classList.toggle("is-open", open);
      navBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (navLabel) navLabel.textContent = open ? "Close" : "Menu";
      root.classList.toggle("nav-open", open);
      setBackgroundInert(open);
      if (lenis) { if (open) lenis.stop(); else lenis.start(); }
      if (open) {
        nav.classList.remove("is-hidden");
        const first = navMenu.querySelector("a[href]");
        if (first) setTimeout(() => first.focus({ preventScroll: true }), 30);
      } else if (returnFocus) {
        navBtn.focus({ preventScroll: true });
      }
    };

    navBtn.addEventListener("click", () => setNavOpen(!isOpen()));

    // Tapping a link closes the menu (same-page anchors are scrolled by the handler below)
    navMenu.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setNavOpen(false));
    });

    // Tapping outside: on the empty part of the panel, or anywhere outside the nav
    document.addEventListener("click", (e) => {
      if (!isOpen()) return;
      if (e.target === navMenu || !nav.contains(e.target)) setNavOpen(false);
    });

    document.addEventListener("keydown", (e) => {
      if (!isOpen()) return;
      if (e.key === "Escape") {
        e.preventDefault();
        setNavOpen(false, { returnFocus: true });
        return;
      }
      // Keep keyboard focus inside the header + open menu
      if (e.key === "Tab") {
        const items = focusables();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (!nav.contains(document.activeElement)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // iOS fallback for the scroll lock: block touch scrolling outside the menu panel
    document.addEventListener(
      "touchmove",
      (e) => {
        if (isOpen() && !navMenu.contains(e.target)) e.preventDefault();
      },
      { passive: false }
    );

    // Leaving the phone layout (rotate / resize) or coming back via the back button: reset
    const onMQ = () => {
      if (!mobileMQ.matches) {
        setNavOpen(false);
        nav.classList.remove("is-hidden", "is-scrolled");
      }
    };
    if (mobileMQ.addEventListener) mobileMQ.addEventListener("change", onMQ);
    else if (mobileMQ.addListener) mobileMQ.addListener(onMQ);
    window.addEventListener("pageshow", () => setNavOpen(false));

    // Mobile header is always visible (owner decision 2026-12-08: no hide-on-scroll).
    // Only the "is-scrolled" state is tracked (kept for styling hooks); the bar itself is
    // solid black at all times via CSS.
    let ticking = false;

    const updateHeader = () => {
      ticking = false;
      if (!mobileMQ.matches) return;
      nav.classList.remove("is-hidden");
      nav.classList.toggle("is-scrolled", Math.max(0, window.pageYOffset) > 10);
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateHeader);
        }
      },
      { passive: true }
    );
    updateHeader();

    // If keyboard focus lands in a hidden header, bring it back
    nav.addEventListener("focusin", () => nav.classList.remove("is-hidden"));
  }

  // =========================
  // SAME-PAGE ANCHORS (fixes nav links)
  // =========================
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;

      const href = a.getAttribute("href");
      if (!href || href === "#") return;

      const id = href.slice(1);
      const target = document.getElementById(id);
      if (!target) return;

      e.preventDefault();

      // Close menu if open (mobile); also releases the scroll lock before scrolling
      setNavOpen(false);

      const navH = nav ? nav.offsetHeight : 0;
      const OFFSET = navH + 40;

      const y = target.getBoundingClientRect().top + window.pageYOffset - OFFSET;
      if (lenis) lenis.scrollTo(y);
      else window.scrollTo({ top: y, behavior: "smooth" });
    },
    { passive: false }
  );

  // =========================
  // LIB GUARDS
  // =========================
  if (window.Splitting) Splitting();

  const hasGSAP = !!window.gsap;
  const hasST = !!window.ScrollTrigger;
  if (!hasGSAP || !hasST) return;

  gsap.registerPlugin(ScrollTrigger);

  const exists = (sel) => document.querySelector(sel);

  // Smooth scroll is Lenis (set up near the top of this file). It keeps native document
  // scrolling, so ScrollTrigger needs no scroller proxy; Lenis calls ScrollTrigger.update().
  window.addEventListener("resize", () => ScrollTrigger.refresh());
  ScrollTrigger.refresh();

  // =========================
  // CTA active state
  // =========================
  const cta = exists(".header__cta");
  if (cta && exists(".header")) {
    ScrollTrigger.create({
      trigger: ".header",
      start: "top top",
      end: "bottom top",
      onEnter: () => cta.classList.add("is-active"),
      onEnterBack: () => cta.classList.add("is-active"),
      onLeave: () => cta.classList.remove("is-active"),
      onLeaveBack: () => cta.classList.remove("is-active"),
    });
  }

  // =========================
  // Intro timeline (safe)
  // =========================
  if (document.querySelectorAll(".title .char").length) {
    const tl = gsap.timeline();
    tl.from(".title .char", { duration: 1, opacity: 0, yPercent: 130, stagger: 0.06, ease: "back.out" });

    if (exists(".header__img")) {
      tl.to(
        ".header__img",
        { duration: 2, clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)", scale: 1, ease: "expo.out" },
        "-=1"
      );
    }

    if (exists(".header__marq")) {
      tl.from(".header__marq", { duration: 2, opacity: 0, yPercent: 100, ease: "expo.out" }, "-=1.5");
    }
  }

  // =========================
  // Spinning squares
  // =========================
  gsap.utils.toArray(".section-title__square").forEach((sq) => {
    gsap.set(sq, { transformOrigin: "50% 50%" });
    gsap.to(sq, {
      rotation: "+=720",
      ease: "none",
      scrollTrigger: {
        trigger: sq,
        start: "top bottom",
        end: "bottom top",
        scrub: 4,
      },
    });
  });

  // =========================
  // Header parallax
  // =========================
  if (exists(".header")) {
    if (exists(".title_paralax")) {
      gsap.to(".title_paralax", { yPercent: -150, scrollTrigger: { trigger: ".header", start: "top top", scrub: 1.9 } });
    }
    // Outlined hero word slides right on scroll. Desktop only: on phones (< 768px) the
    // slide pushed words like "MANCHESTER" past the screen edge.
    if (exists(".header .stroke") && !window.matchMedia("(max-width: 767.98px)").matches) {
      gsap.to(".header .stroke", { xPercent: 50, scrollTrigger: { trigger: ".header", start: "top top", scrub: 1.9 } });
    }
    if (exists(".header__img")) {
      gsap.to(".header__img", { xPercent: -70, scrollTrigger: { trigger: ".header", start: "top top", scrub: 1.9 } });
    }
    if (exists(".header__img img")) {
      gsap.to(".header__img img", { scale: 1.3, scrollTrigger: { trigger: ".header", start: "top top", scrub: 1.9 } });
    }
    if (exists(".header__marq-wrapp")) {
      gsap.to(".header__marq-wrapp", { xPercent: -50, scrollTrigger: { trigger: ".header", start: "top top", scrub: 1.9 } });
    }
    if (exists(".header__marq-star img")) {
      gsap.to(".header__marq-star img", { rotate: -720, scrollTrigger: { trigger: ".header", start: "top top", scrub: 1.9 } });
    }
  }

  // =========================
  // About
  // =========================
  if (exists(".about")) {
    if (exists(".about__img")) {
      gsap.from(".about__img", { yPercent: 80, scrollTrigger: { trigger: ".about", start: "top bottom", scrub: 1.9 } });
    }
    if (exists(".about__img img")) {
      gsap.from(".about__img img", { scale: 1.6, scrollTrigger: { trigger: ".about", start: "top bottom", scrub: 1.9 } });
    }
    if (exists(".about__txt") && exists(".about__wrapp")) {
      gsap.to(".about__txt", { yPercent: 50, scrollTrigger: { trigger: ".about__wrapp", start: "top bottom", scrub: 1.9 } });
    }
  }

  // =========================
  // Benefits
  // =========================
  if (exists(".benefits__list")) {
    gsap.from(".benefits__num", {
      x: (i, el) => 1 - parseFloat(el.getAttribute("data-speed")),
      scrollTrigger: { trigger: ".benefits__list", start: "top bottom", scrub: 1.9 },
    });
  }

  // =========================
  // Portfolio (image-only parallax)
  // =========================
  gsap.utils.toArray(".work__item-img img").forEach((img) => {
    const item = img.closest(".work__item");
    if (!item) return;

    gsap.fromTo(
      img,
      { scale: 1.2, yPercent: 5 },
      {
        scale: 1,
        yPercent: 0,
        ease: "none",
        scrollTrigger: {
          trigger: item,
          start: "top bottom",
          end: "bottom top",
          scrub: 1.5,
        },
      }
    );
  });

  // =========================
  // Services
  // =========================
  if (exists(".serv__list")) {
    gsap.from(".serv__item-arrow", {
      x: (i, el) => 1 - parseFloat(el.getAttribute("data-speed")),
      scrollTrigger: { trigger: ".serv__list", start: "top bottom", scrub: 1.9 },
    });
  }

  // =========================
  // Footer
  // =========================
  if (exists(".footer")) {
    gsap.from(".footer__div span", {
      y: (i, el) => 1 - parseFloat(el.getAttribute("data-speed")),
      opacity: 0,
      scrollTrigger: { trigger: ".footer", start: "top bottom", end: "bottom bottom", scrub: 1.9 },
    });
  }
});
