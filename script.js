"use strict";

const products = window.HOJ_PRODUCTS ?? [];
const categories = [...new Set(["All", "Bangles", "Earrings", "Necklaces", "Bridal / Festive", "Everyday Wear",
  ...products.flatMap(product => [product.category, ...(product.edits ?? [])])])];
const money = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0
});

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function discount(product) {
  const { sellingPrice, mrp, discountPercent } = product;
  if (!Number.isFinite(sellingPrice) || !Number.isFinite(mrp) || mrp <= sellingPrice) return 0;
  return discountPercent ?? Math.round((1 - sellingPrice / mrp) * 100);
}

function price(product) {
  if (!Number.isFinite(product.sellingPrice)) {
    return '<p class="price-unavailable">See current price on Amazon</p>';
  }
  const saving = discount(product);
  const compare = saving > 0
    ? `<span class="mrp">MRP <del>${money.format(product.mrp)}</del></span><span class="discount">${saving}% OFF</span>`
    : "";
  return `<div class="price-row"><strong>${money.format(product.sellingPrice)}</strong>${compare}</div>`;
}

function amazonLink(product, className) {
  return `<a class="${className}" href="${escapeHTML(product.amazonUrl)}" target="_blank" rel="noopener noreferrer">Buy on Amazon <span class="arrow" aria-hidden="true"></span></a>`;
}

function card(product) {
  const photo = product.images[0];
  const url = `product-detail.html?id=${encodeURIComponent(product.id)}`;
  return `
    <article class="product-card" id="${escapeHTML(product.id)}" data-reveal>
      <a href="${url}" class="product-photo" aria-label="View ${escapeHTML(product.name)}">
        <img src="${escapeHTML(photo.src)}" alt="${escapeHTML(photo.alt)}" loading="lazy">
        <span class="finish-label">${escapeHTML(product.finish)}</span>
      </a>
      <div class="product-card-copy">
        <p class="eyebrow">${escapeHTML(product.category)}</p>
        <h3><a href="${url}">${escapeHTML(product.name)}</a></h3>
        ${price(product)}
        <div class="card-actions"><a class="text-link" href="${url}">View details</a>${amazonLink(product, "button outline")}</div>
      </div>
    </article>`;
}

const motionAllowed = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const revealObserver = motionAllowed && "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
      entries.filter(entry => entry.isIntersecting).forEach(entry => {
        entry.target.classList.add("revealed");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 })
  : null;

function observeReveals(scope = document) {
  if (!revealObserver) return;
  scope.querySelectorAll("[data-reveal]:not(.reveal)").forEach(element => {
    if (element.getBoundingClientRect().top < innerHeight) return;
    element.classList.add("reveal");
    revealObserver.observe(element);
  });
}

function renderCards(container, items) {
  if (revealObserver) container.querySelectorAll(".reveal").forEach(card => revealObserver.unobserve(card));
  container.innerHTML = items.map(card).join("");
  observeReveals(container);
}

function setupCatalog(container) {
  const filters = document.querySelector("[data-filters]");
  const sort = document.querySelector("[data-sort]");
  const results = document.querySelector("[data-results]");
  const params = new URLSearchParams(location.search);
  let category = params.get("category");
  if (!categories.includes(category)) category = "All";
  if ([...sort.options].some(option => option.value === params.get("sort"))) sort.value = params.get("sort");

  for (const name of categories) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.setAttribute("aria-pressed", String(name === category));
    button.addEventListener("click", () => {
      category = name;
      for (const filter of filters.children) filter.setAttribute("aria-pressed", String(filter === button));
      render(true);
    });
    filters.append(button);
  }

  function render(updateURL = false) {
    const items = products.filter(product =>
      category === "All" || product.category === category || product.edits?.includes(category));
    if (sort.value !== "featured") {
      const direction = sort.value === "price-low" ? 1 : -1;
      items.sort((a, b) => {
        if (!Number.isFinite(a.sellingPrice)) return Number.isFinite(b.sellingPrice) ? 1 : 0;
        if (!Number.isFinite(b.sellingPrice)) return -1;
        return direction * (a.sellingPrice - b.sellingPrice);
      });
    }
    results.textContent = `${items.length} ${items.length === 1 ? "piece" : "pieces"}`;
    renderCards(container, items);
    if (!items.length) {
      container.innerHTML = '<p class="empty-state">There are no pieces in this collection yet. Choose All to see the current catalogue.</p>';
    }
    if (updateURL) {
      if (category === "All") params.delete("category");
      else params.set("category", category);
      if (sort.value === "featured") params.delete("sort");
      else params.set("sort", sort.value);
      const query = params.size ? `?${params}` : "";
      history.replaceState(null, "", `${location.pathname}${query}`);
    }
  }

  sort.addEventListener("change", () => render(true));
  document.querySelector("[data-catalog-controls]").hidden = false;
  render();
  if (location.hash) {
    const target = document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView();
  }
}

function setupGallery(container, photos) {
  const viewer = container.querySelector(".gallery-main");
  const photo = viewer.querySelector("img");
  const dialog = container.querySelector("dialog");
  const enlarged = dialog.querySelector("img");
  const count = container.querySelector("[data-photo-count]");
  const thumbs = [...container.querySelectorAll(".thumbnail")];

  function select(index) {
    const item = photos[index];
    photo.src = item.src;
    photo.alt = item.alt;
    thumbs.forEach((thumb, position) => thumb.setAttribute("aria-pressed", String(index === position)));
    count.textContent = `Photo ${index + 1} of ${photos.length}`;
  }

  thumbs.forEach((thumb, index) => thumb.addEventListener("click", () => select(index)));
  viewer.addEventListener("click", () => {
    enlarged.src = photo.src;
    enlarged.alt = photo.alt;
    dialog.showModal();
  });
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => viewer.focus());
  if (motionAllowed) {
    viewer.addEventListener("pointermove", event => {
      if (event.pointerType !== "mouse") return;
      const bounds = viewer.getBoundingClientRect();
      const horizontal = (event.clientX - bounds.left) / bounds.width * 100;
      const vertical = (event.clientY - bounds.top) / bounds.height * 100;
      photo.style.transformOrigin = `${horizontal}% ${vertical}%`;
    });
  }
}

function renderDetail(container) {
  const params = new URLSearchParams(location.search);
  const product = products.find(item => item.id === params.get("id"));
  if (!product) {
    container.innerHTML = '<h1>Find your <em>piece.</em></h1><p>This product link is incomplete or the piece is no longer in the catalogue.</p><a class="button" href="products.html">Browse collections <span class="arrow" aria-hidden="true"></span></a>';
    return;
  }
  document.title = `${product.name} | House of Jewels`;
  document.querySelector('meta[name="description"]').content = product.description;
  const name = escapeHTML(product.name);
  const first = product.images[0];
  const thumbnails = product.images.map((photo, index) => `
    <button class="thumbnail" type="button" aria-label="View photo ${index + 1}: ${escapeHTML(photo.alt)}" aria-pressed="${index === 0}">
      <img src="${escapeHTML(photo.src)}" alt="" loading="lazy">
    </button>`).join("");
  const specs = Object.entries(product.details).map(([label, value]) =>
    `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join("");
  const related = products.filter(item => item.id !== product.id)
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
    .slice(0, 3);

  container.innerHTML = `
    <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="products.html">Collections</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHTML(product.finish)} bangles</span></nav>
    <article class="detail-grid">
      <div class="gallery">
        <button class="gallery-main" type="button" aria-label="Enlarge product photo">
          <img src="${escapeHTML(first.src)}" alt="${escapeHTML(first.alt)}"><span aria-hidden="true">+</span>
        </button>
        <div class="thumbnails" role="group" aria-label="Product photos">${thumbnails}</div>
        <p class="caption" data-photo-count aria-live="polite">Photo 1 of ${product.images.length}</p>
        <dialog class="gallery-dialog" aria-label="Enlarged product photo"><div><button type="button" aria-label="Close enlarged photo" autofocus>×</button><img alt=""></div></dialog>
      </div>
      <div class="detail-copy">
        <p class="eyebrow">${escapeHTML(product.category)} · ${escapeHTML(product.finish)}</p>
        <h1>${name}</h1><p class="description">${escapeHTML(product.description)}</p>
        <div class="detail-price">${price(product)}
          <p class="caption">${product.priceNote ? escapeHTML(product.priceNote) + " " : ""}Check Amazon for the current price and availability.</p>
          ${amazonLink(product, "button")}
        </div>
        <p class="detail-trust"><span aria-hidden="true">◇</span> Secure checkout via Amazon</p>
        <h2>Product details</h2><dl>${specs}</dl>
        <a class="text-link" href="care.html">Jewellery care &amp; styling <span class="arrow" aria-hidden="true"></span></a>
      </div>
    </article>
    ${related.length ? '<section class="related"><div class="section-heading"><h2>You may also <em>like.</em></h2></div><div class="product-grid" data-related></div></section>' : ""}`;
  setupGallery(container, product.images);
  if (related.length) renderCards(container.querySelector("[data-related]"), related);
}

const header = document.querySelector(".site-header");
const toggle = header.querySelector(".menu-toggle");
const nav = header.querySelector("#primary-nav");
const mobile = matchMedia("(max-width: 840px)");

function setMenu(open) {
  toggle.setAttribute("aria-expanded", String(open));
  toggle.textContent = open ? "Close" : "Menu";
  nav.classList.toggle("is-open", open);
}

toggle.addEventListener("click", () => setMenu(toggle.getAttribute("aria-expanded") !== "true"));
header.addEventListener("keydown", event => {
  if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    toggle.focus();
  }
});
mobile.addEventListener("change", () => setMenu(false));
function compactHeader() {
  header.classList.toggle("scrolled", scrollY > 32);
}
compactHeader();
addEventListener("scroll", compactHeader, { passive: true });

document.querySelectorAll("[data-year]").forEach(node => { node.textContent = new Date().getFullYear(); });
const featured = document.querySelector("[data-featured]");
if (featured) renderCards(featured, products.slice(0, 4));
const catalog = document.querySelector("[data-catalog]");
if (catalog) setupCatalog(catalog);
const detail = document.querySelector("[data-product-detail]");
if (detail) renderDetail(detail);
observeReveals();

const contact = document.querySelector("[data-contact]");
if (contact) {
  contact.addEventListener("submit", event => {
    event.preventDefault();
    const fields = new FormData(contact);
    const body = [
      `Name: ${fields.get("name")}`,
      `Email: ${fields.get("email")}`,
      "",
      fields.get("message")
    ].join("\r\n");
    const subject = `House of Jewels | ${fields.get("topic")}`;
    contact.querySelector("[data-contact-status]").textContent = "If an email draft doesn’t open, use the email address above to send your message.";
    location.href = `${contact.getAttribute("action")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const hoverPointer = matchMedia("(hover: hover) and (pointer: fine)");

function setupSlideshow(slideshow) {
  const slides = [...slideshow.querySelectorAll(".slide-image")];
  const controls = slideshow.querySelector("[data-slide-controls]");
  const playback = controls.querySelector("[data-slide-toggle]");
  const count = controls.querySelector("[data-slide-count]");
  const status = controls.querySelector("[data-slide-status]");
  const interval = Number(slideshow.dataset.slideshow);
  let current = 0;
  let requested = 0;
  let timer;
  let visible = !("IntersectionObserver" in window);
  let hovered = hoverPointer.matches && slideshow.matches(":hover");
  let playing = !reducedMotion.matches;

  function schedule() {
    clearTimeout(timer);
    if (playing && visible && !hovered && !document.hidden) {
      timer = setTimeout(() => select(1), interval);
    }
  }

  function setPlaying(value) {
    playing = value;
    playback.classList.toggle("is-paused", !playing);
    playback.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
    schedule();
  }

  async function select(direction, manual = false) {
    clearTimeout(timer);
    requested = (requested + direction + slides.length) % slides.length;
    const index = requested;
    const slide = slides[index];
    slide.loading = "eager";
    try {
      await slide.decode();
    } catch {
      if (index === requested) {
        if (manual) status.textContent = "This jewellery photo could not be loaded.";
        schedule();
      }
      return;
    }
    if (index !== requested) return;

    slides[current].classList.remove("is-active");
    slides[current].setAttribute("aria-hidden", "true");
    current = index;
    slide.classList.add("is-active");
    slide.removeAttribute("aria-hidden");
    count.textContent = `${current + 1} / ${slides.length}`;
    if (manual) status.textContent = `Image ${current + 1} of ${slides.length}. ${slide.alt}`;
    schedule();
  }

  controls.hidden = false;
  setPlaying(playing);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.2;
      schedule();
    }, { threshold: 0.2 });
    observer.observe(slideshow);
  }
  slideshow.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    hovered = true;
    schedule();
  });
  slideshow.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse") return;
    hovered = false;
    schedule();
  });
  slideshow.addEventListener("focusin", event => {
    if (event.target.matches(":focus-visible")) setPlaying(false);
  });
  controls.querySelector("[data-slide-prev]").addEventListener("click", () => select(-1, true));
  controls.querySelector("[data-slide-next]").addEventListener("click", () => select(1, true));
  playback.addEventListener("click", () => setPlaying(!playing));
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", event => {
    if (event.matches) setPlaying(false);
  });
}

document.querySelectorAll("[data-slideshow]").forEach(setupSlideshow);
