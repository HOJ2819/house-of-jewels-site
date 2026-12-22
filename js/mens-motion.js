"use strict";

/** Separate campaign carousel; the original homepage slideshow is not modified. */
(() => {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  for (const carousel of document.querySelectorAll("[data-mens-rotation]")) {
    const slides = [...carousel.querySelectorAll(".mens-rotation-slide")];
    const controls = carousel.querySelector(".mens-rotation-controls");
    const dots = [...carousel.querySelectorAll("[data-rotation-dot]")];
    const toggle = carousel.querySelector("[data-rotation-toggle]");
    const icon = toggle?.querySelector("[data-rotation-icon]");
    const caption = carousel.querySelector("[data-rotation-caption]");
    const campaign = carousel.closest(".mens-hero, .mens-promo");
    const interval = Number(carousel.dataset.mensRotation) || 4000;
    if (slides.length < 2 || !controls || !toggle || !icon) continue;
    let index = 0;
    let timer = 0;
    let paused = reducedMotion.matches;
    let visible = !("IntersectionObserver" in window);
    let request = 0;

    function schedule() {
      clearTimeout(timer);
      if (!paused && visible && !document.hidden) {
        timer = setTimeout(() => show((index + 1) % slides.length), interval);
      }
    }
    function updateToggle() {
      const label = paused ? "Play slideshow" : "Pause slideshow";
      toggle.setAttribute("aria-label", label);
      toggle.title = label;
      icon.textContent = paused ? "▶" : "Ⅱ";
    }
    function activate(next) {
      slides.forEach((slide, i) => {
        const shown = i === next;
        slide.classList.toggle("is-active", shown);
        if (shown) slide.removeAttribute("aria-hidden");
        else slide.setAttribute("aria-hidden", "true");
        if (dots[i]) {
          if (shown) dots[i].setAttribute("aria-current", "true");
          else dots[i].removeAttribute("aria-current");
        }
      });
      index = next;
      carousel.dataset.activeSlide = String(next + 1);
      if (caption) caption.textContent = slides[next].dataset.caption || "";
      if (campaign) campaign.dataset.campaignLook = slides[next].dataset.campaignLook || "onyx";
    }
    async function show(next) {
      clearTimeout(timer);
      const call = ++request;
      const image = slides[next];
      try {
        if (!image.complete || !image.naturalWidth) await image.decode();
        if (!image.naturalWidth) throw new Error("Image unavailable");
        if (request === call) activate(next);
      } catch {
        // Preserve the visible frame; move past an unavailable slide next time.
        if (request === call) {
          const available = slides.findIndex((slide,i) => i !== index && slide.complete && slide.naturalWidth > 0);
          if (available !== -1) activate(available);
        }
      } finally {
        if (request === call) schedule();
      }
    }
    dots.forEach((dot, i) => dot.addEventListener("click", () => show(i)));
    toggle.addEventListener("click", () => {
      paused = !paused;
      updateToggle();
      schedule();
    });
    controls.hidden = false;
    activate(0);
    updateToggle();
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= 0.15;
        schedule();
      }, {threshold: [0, 0.15]});
      observer.observe(carousel);
    }
    document.addEventListener("visibilitychange", schedule);
    reducedMotion.addEventListener("change", event => {
      if (event.matches) paused = true;
      updateToggle();
      schedule();
    });
    schedule();
  }

  // Event delegation also works for dynamically filtered products and gallery pages.
  if (!document.body.classList.contains("mens-page")) return;
  const selector = ".mens-page .product-card, .mens-page .gallery-main";
  let hovered = null;
  const pressTimers = new WeakMap();
  function light(target, event) {
    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(100, Math.max(0, (event.clientX - rect.left) * 100 / rect.width));
    const y = Math.min(100, Math.max(0, (event.clientY - rect.top) * 100 / rect.height));
    target.style.setProperty("--reflect-x", x.toFixed(2) + "%");
    target.style.setProperty("--reflect-y", y.toFixed(2) + "%");
    target.style.setProperty("--shadow-x", ((50 - x) * 0.18).toFixed(1) + "px");
    target.style.setProperty("--shadow-y", (8 + (50 - y) * 0.14).toFixed(1) + "px");
  }
  function clearHover() {
    if (hovered) hovered.classList.remove("motion-lit");
    hovered = null;
  }
  document.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const target = event.target.closest?.(selector);
    if (target !== hovered) {
      clearHover();
      hovered = target || null;
      if (hovered) hovered.classList.add("motion-lit");
    }
    if (hovered) light(hovered, event);
  }, {passive: true});
  document.addEventListener("pointerout", event => {
    if (hovered && !hovered.contains(event.relatedTarget)) clearHover();
  }, {passive: true});
  document.addEventListener("pointerdown", event => {
    const target = event.target.closest?.(selector);
    if (!target) return;
    if (!reducedMotion.matches) light(target, event);
    target.classList.add("motion-pressed");
    clearTimeout(pressTimers.get(target));
    pressTimers.set(target, setTimeout(() => target.classList.remove("motion-pressed"), 560));
  }, {passive: true});
  document.addEventListener("pointercancel", clearHover, {passive: true});
  window.addEventListener("blur", clearHover);
  reducedMotion.addEventListener("change", clearHover);
})();
