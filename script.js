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
  if (!product.amazonUrl) return "";
  return `<a class="${className}" href="${escapeHTML(product.amazonUrl)}" target="_blank" rel="noopener noreferrer">Buy on Amazon <span class="arrow" aria-hidden="true"></span></a>`;
}

function card(product) {
  const photo = product.images[0];
  const url = `product-detail.html?id=${encodeURIComponent(product.id)}${document.body.classList.contains("mens-page") && isMensProduct(product) ? "&collection=men" : ""}`;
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

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const motionAllowed = !reducedMotion.matches;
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


function isMensProduct(product) {
  return product.audience?.some(value => value === "men" || value === "boys") === true;
}

function setupMensCatalog(container) {
  const items = products.filter(isMensProduct);
  const lookButtons = [...document.querySelectorAll("[data-mens-looks] button")];
  const categorySelect = document.querySelector("[data-mens-category]");
  const sort = document.querySelector("[data-mens-sort]");
  const results = document.querySelector("[data-mens-results]");
  const params = new URLSearchParams(location.search);
  const looks = ["all", "black", "silver", "gold"];
  let selectedLook = looks.includes(params.get("style")) ? params.get("style") : "all";

  for (const category of [...new Set(items.map(product => product.category))]) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categorySelect.append(option);
  }
  if ([...categorySelect.options].some(option => option.value === params.get("category"))) categorySelect.value = params.get("category");
  if ([...sort.options].some(option => option.value === params.get("sort"))) sort.value = params.get("sort");

  function render(updateURL = false) {
    document.body.dataset.look = selectedLook;
    lookButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.look === selectedLook)));
    const visible = items.filter(product => (selectedLook === "all" || product.mensStyles?.includes(selectedLook)) &&
      (categorySelect.value === "All" || product.category === categorySelect.value));
    if (sort.value !== "featured") {
      const direction = sort.value === "price-low" ? 1 : -1;
      visible.sort((a, b) => {
        if (!Number.isFinite(a.sellingPrice)) return Number.isFinite(b.sellingPrice) ? 1 : 0;
        if (!Number.isFinite(b.sellingPrice)) return -1;
        return direction * (a.sellingPrice - b.sellingPrice);
      });
    }
    results.textContent = visible.length + (visible.length === 1 ? " style" : " styles");
    renderCards(container, visible);
    if (!visible.length) container.innerHTML = '<p class="empty-state">No products in this selection yet. Choose another finish or category.</p>';
    if (updateURL) {
      if (selectedLook === "all") params.delete("style"); else params.set("style", selectedLook);
      if (categorySelect.value === "All") params.delete("category"); else params.set("category", categorySelect.value);
      if (sort.value === "featured") params.delete("sort"); else params.set("sort", sort.value);
      history.replaceState(null, "", location.pathname + (params.size ? "?" + params : "") + location.hash);
    }
  }
  lookButtons.forEach(button => button.addEventListener("click", () => {
    selectedLook = button.dataset.look;
    render(true);
  }));
  categorySelect.addEventListener("change", () => render(true));
  sort.addEventListener("change", () => render(true));
  document.querySelector("[data-mens-controls]").hidden = false;
  render();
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
  const mensContext = params.get("collection") === "men" && isMensProduct(product);
  if (mensContext) {
    document.body.classList.add("mens-page");
    document.body.dataset.look = "all";
    document.querySelectorAll("#primary-nav a[aria-current]").forEach(link => link.removeAttribute("aria-current"));
    document.querySelector('#primary-nav a[href="men.html"]')?.setAttribute("aria-current", "page");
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
  const related = products.filter(item => item.id !== product.id && (!mensContext || isMensProduct(item)))
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category))
    .slice(0, 3);

  container.innerHTML = `
    <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><a href="${mensContext ? "men.html" : "products.html"}">${mensContext ? "Men &amp; Boys" : "Collections"}</a><span aria-hidden="true">/</span><span aria-current="page">${escapeHTML(product.name)}</span></nav>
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
          ${product.details["Pack options"] ? `<p aria-label="Pack prices"><strong><mark>${product.details["Pack options"].split(" · ").map(escapeHTML).join("</mark><br><mark>")}</mark></strong></p>` : ""}
          <p class="caption">${product.priceNote && !product.details["Pack options"] ? escapeHTML(product.priceNote) + " " : ""}${product.amazonUrl ? "Check Amazon for the current price and availability." : "Amazon listing coming soon."}</p>
          ${amazonLink(product, "button")}
        </div>
        ${product.amazonUrl ? '<p class="detail-trust"><span aria-hidden="true">◇</span> Secure checkout via Amazon</p>' : ""}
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
const mobile = matchMedia("(max-width: 960px)");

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
if (featured) renderCards(featured, products.slice(0, 5));
const catalog = document.querySelector("[data-catalog]");
if (catalog) setupCatalog(catalog);
const mensCatalog = document.querySelector("[data-mens-catalog]");
if (mensCatalog) setupMensCatalog(mensCatalog);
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

function setupSlideshow(slideshow) {
  const slides = [...slideshow.querySelectorAll(".slide-image")];
  const interval = Number(slideshow.dataset.slideshow);
  let active = slides[0];
  let next = 0;
  let timer;
  let loading = false;
  let visible = !("IntersectionObserver" in window);

  function shouldRotate() {
    return visible && !document.hidden && !reducedMotion.matches;
  }

  function schedule() {
    clearTimeout(timer);
    if (!loading && shouldRotate()) timer = setTimeout(advance, interval);
  }

  async function advance() {
    if (!shouldRotate()) return;
    loading = true;
    next = (next + 1) % slides.length;
    const slide = slides[next];
    slide.loading = "eager";

    try {
      await slide.decode();
      if (shouldRotate() && slide !== active) {
        active.classList.remove("is-active");
        active.setAttribute("aria-hidden", "true");
        slide.classList.add("is-active");
        slide.removeAttribute("aria-hidden");
        active = slide;
      }
    } catch {
      // Keep the current photograph visible if the next one is unavailable.
    } finally {
      loading = false;
      schedule();
    }
  }

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.2;
      schedule();
    }, { threshold: 0.2 });
    observer.observe(slideshow);
  }
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", schedule);
  schedule();
}

document.querySelectorAll("[data-slideshow]").forEach(setupSlideshow);
