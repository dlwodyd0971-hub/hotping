// MOODROBE 공통 로직
const FREE_SHIPPING_THRESHOLD = 30000;
const CART_KEY = "moodrobe_cart";
const WISH_KEY = "moodrobe_wish";

let activeFilter = "전체";
let cart = loadJSON(CART_KEY, []);
let wishlist = loadJSON(WISH_KEY, []);

let currentProduct = null;
let selectedColorIdx = 0;
let selectedSize = null;
let qty = 1;

function loadJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v || fallback;
  } catch (e) {
    return fallback;
  }
}
function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
}
function saveWishlist() {
  localStorage.setItem(WISH_KEY, JSON.stringify(wishlist));
}
function formatPrice(n) {
  return n.toLocaleString("ko-KR") + "원";
}
function findProduct(id) {
  return PRODUCTS.find((p) => p.id === id);
}

/* ---------- 스크롤 리빌 ---------- */
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("reveal-in");
      revealObserver.unobserve(entry.target);
    });
  },
  { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
);
function observeReveal(root) {
  (root || document).querySelectorAll(".reveal:not(.reveal-in)").forEach((el, i) => {
    if (!el.style.getPropertyValue("--reveal-delay")) {
      el.style.setProperty("--reveal-delay", `${Math.min(i, 7) * 70}ms`);
    }
    revealObserver.observe(el);
  });
}

/* ---------- 토스트 ---------- */
let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden", "toast-leave");
  el.classList.remove("toast-enter");
  void el.offsetWidth;
  el.classList.add("toast-enter");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add("toast-leave");
    setTimeout(() => el.classList.add("hidden"), 260);
  }, 2200);
}

/* ---------- 오버레이/드로어 공통 ---------- */
function lockScroll(lock) {
  document.body.style.overflow = lock ? "hidden" : "";
}
function showOverlay(overlayEl, panelEl, panelShowClass) {
  overlayEl.classList.remove("hidden");
  requestAnimationFrame(() => {
    overlayEl.classList.remove("opacity-0");
    if (panelEl) panelEl.classList.remove(...panelShowClass.hide.split(" "));
  });
  lockScroll(true);
}
function hideOverlay(overlayEl, panelEl, panelShowClass) {
  overlayEl.classList.add("opacity-0");
  if (panelEl) panelEl.classList.add(...panelShowClass.hide.split(" "));
  setTimeout(() => {
    overlayEl.classList.add("hidden");
  }, 300);
  if (!anyOverlayOpen()) lockScroll(false);
}
function anyOverlayOpen() {
  return ["mobile-drawer-overlay", "search-overlay", "product-modal-overlay", "look-modal-overlay", "cart-drawer-overlay"]
    .some((id) => !document.getElementById(id).classList.contains("hidden"));
}

/* ---------- 공지 바 ---------- */
function initNoticeBar() {
  const bar = document.getElementById("notice-bar");
  if (sessionStorage.getItem("noticeClosed")) {
    bar.remove();
    return;
  }
  document.getElementById("notice-close").addEventListener("click", () => {
    sessionStorage.setItem("noticeClosed", "1");
    bar.style.transition = "opacity .25s, height .25s, padding .25s";
    bar.style.opacity = "0";
    setTimeout(() => bar.remove(), 250);
  });
}

/* ---------- 헤더 스크롤 그림자 ---------- */
function initHeaderShadow() {
  const header = document.getElementById("site-header");
  window.addEventListener("scroll", () => {
    if (window.scrollY > 8) header.classList.add("shadow-sm");
    else header.classList.remove("shadow-sm");
  });
}

/* ---------- 모바일 드로어 ---------- */
function initMobileDrawer() {
  const overlay = document.getElementById("mobile-drawer-overlay");
  const drawer = document.getElementById("mobile-drawer");
  const open = () => {
    overlay.classList.remove("hidden");
    requestAnimationFrame(() => {
      overlay.classList.remove("opacity-0");
      drawer.classList.remove("-translate-x-full");
    });
    lockScroll(true);
  };
  const close = () => {
    overlay.classList.add("opacity-0");
    drawer.classList.add("-translate-x-full");
    setTimeout(() => overlay.classList.add("hidden"), 300);
    if (!anyOverlayOpen()) lockScroll(false);
  };
  document.getElementById("hamburger-btn").addEventListener("click", open);
  document.getElementById("drawer-close").addEventListener("click", close);
  overlay.addEventListener("click", close);
  window.__closeMobileDrawer = close;
}

/* ---------- 검색 오버레이 ---------- */
function initSearch() {
  const overlay = document.getElementById("search-overlay");
  const input = document.getElementById("search-input");
  const open = () => {
    overlay.classList.remove("hidden");
    requestAnimationFrame(() => overlay.classList.remove("opacity-0"));
    lockScroll(true);
    setTimeout(() => input.focus(), 100);
  };
  const close = () => {
    overlay.classList.add("opacity-0");
    setTimeout(() => overlay.classList.add("hidden"), 250);
    if (!anyOverlayOpen()) lockScroll(false);
  };
  document.getElementById("search-btn").addEventListener("click", open);
  document.getElementById("search-close").addEventListener("click", close);

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && input.value.trim()) {
      performSearch(input.value.trim());
      close();
    }
  });

  document.querySelectorAll(".search-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      performChipFilter(chip.dataset.chip, chip.textContent.trim());
      close();
    });
  });

  window.__closeSearch = close;
}

function performSearch(keyword) {
  activeFilter = { type: "search", value: keyword };
  renderGrid();
  scrollToNewArrival();
}
function performChipFilter(key, label) {
  const map = {
    summer: { type: "category", value: "원피스" },
    guest: { type: "search", value: "하객" },
    fit: { type: "search", value: "체형커버" },
    today: { type: "today" },
  };
  const f = map[key];
  activeFilter = f.type === "category" ? f.value : f;
  activeFilter._label = label;
  renderGrid();
  scrollToNewArrival();
}

/* ---------- GNB / 필터 탭 ---------- */
function initFilters() {
  document.querySelectorAll(".gnb-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
      if (window.__closeMobileDrawer) window.__closeMobileDrawer();
      scrollToNewArrival();
    });
  });
  document.querySelectorAll(".filter-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      setFilter(btn.dataset.filter);
    });
  });
  document.querySelectorAll(".hero-shop-btn, .promo-banner").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (el.tagName === "A") e.preventDefault();
      setFilter(el.dataset.filter);
      scrollToNewArrival();
    });
  });
}
function setFilter(filter) {
  activeFilter = filter;
  renderGrid();
}
function scrollToNewArrival() {
  document.getElementById("new-arrival").scrollIntoView({ behavior: "smooth", block: "start" });
}

function filterProducts() {
  if (typeof activeFilter === "object") {
    if (activeFilter.type === "search") {
      const kw = activeFilter.value.toLowerCase();
      return PRODUCTS.filter((p) => (p.name + p.desc + p.type).toLowerCase().includes(kw));
    }
    if (activeFilter.type === "today") {
      return PRODUCTS.filter((p) => p.todayShip);
    }
  }
  switch (activeFilter) {
    case "전체":
      return PRODUCTS;
    case "NEW":
      return PRODUCTS.filter((p) => p.badge === "NEW");
    case "BEST":
      return PRODUCTS.filter((p) => p.badge === "BEST");
    case "SALE":
      return PRODUCTS.filter((p) => p.discount >= 20);
    default:
      return PRODUCTS.filter((p) => p.category === activeFilter);
  }
}

function updateFilterTabUI() {
  let activeBtn = null;
  document.querySelectorAll(".filter-tab").forEach((btn) => {
    const active = btn.dataset.filter === activeFilter;
    if (active) activeBtn = btn;
    btn.classList.toggle("text-white", active);
    btn.classList.toggle("border-ink", active);
    btn.classList.toggle("border-line", !active);
    btn.classList.toggle("text-ink/70", !active);
  });
  document.querySelectorAll(".gnb-link").forEach((btn) => {
    const active = btn.dataset.filter === activeFilter;
    btn.classList.toggle("text-rose", active);
  });
  positionFilterIndicator(activeBtn);
}

function positionFilterIndicator(activeBtn) {
  const indicator = document.getElementById("filter-indicator");
  const wrap = document.getElementById("filter-tabs-wrap");
  if (!indicator || !wrap) return;
  if (!activeBtn) {
    indicator.style.width = "0px";
    return;
  }
  const wrapRect = wrap.getBoundingClientRect();
  const btnRect = activeBtn.getBoundingClientRect();
  indicator.style.width = `${btnRect.width}px`;
  indicator.style.transform = `translateX(${btnRect.left - wrapRect.left}px)`;
}
window.addEventListener("resize", () => {
  const activeBtn = document.querySelector(`.filter-tab[data-filter="${typeof activeFilter === "string" ? activeFilter : ""}"]`);
  positionFilterIndicator(activeBtn);
});

/* ---------- 상품 카드 렌더 ---------- */
function productCardHTML(p, opts) {
  opts = opts || {};
  const wished = wishlist.includes(p.id);
  const colorsHTML = p.colors
    .map((c) => `<span class="w-3.5 h-3.5 rounded-full border border-black/10 inline-block" style="background:${c}"></span>`)
    .join("");
  const badgeHTML = p.badge
    ? `<span class="absolute top-2 left-2 text-[11px] font-semibold px-2 py-1 rounded ${p.badge === "MADE" ? "bg-ink text-white" : p.badge === "BEST" ? "bg-rose text-white" : "bg-white text-ink border border-ink"}">${p.badge}</span>`
    : "";
  const rankHTML = opts.rank
    ? `<span class="absolute -top-1 -left-1 font-serif text-5xl sm:text-6xl text-ink/10 select-none leading-none z-0">${opts.rank}</span>`
    : "";

  const delay = Math.min(opts.idx || 0, 7) * 60;
  return `
  <div class="product-card reveal group cursor-pointer relative" data-id="${p.id}" style="--reveal-delay:${delay}ms">
    <div class="bezel-shell mb-3">
    <div class="relative aspect-[4/5] bezel-core bg-line card-hover">
      ${rankHTML}
      <img src="${p.image}" alt="${p.name}" class="card-img w-full h-full object-cover relative z-[1]" loading="lazy" />
      ${badgeHTML}
      <button class="wish-btn absolute top-2 right-2 z-[2] w-8 h-8 rounded-full bg-white/90 flex items-center justify-center" data-id="${p.id}" aria-label="찜하기">
        <svg width="16" height="16" viewBox="0 0 24 24" class="${wished ? "heart-fill" : ""}" fill="none" stroke="#222" stroke-width="1.6">
          <path d="M12 21s-7.5-4.6-10-9.2C.4 8 2 4 6 4c2.2 0 3.7 1.2 6 3.4C14.3 5.2 15.8 4 18 4c4 0 5.6 4 4 7.8-2.5 4.6-10 9.2-10 9.2Z"/>
        </svg>
      </button>
    </div>
    </div>
    <p class="text-sm leading-snug mb-1.5 line-clamp-2">${p.name}</p>
    <div class="flex items-baseline gap-1.5 mb-1.5">
      <span class="text-sale font-bold text-sm">${p.discount}%</span>
      <span class="font-bold text-sm">${formatPrice(p.salePrice)}</span>
      <span class="text-ink/35 line-through text-xs">${formatPrice(p.price)}</span>
    </div>
    <div class="flex items-center justify-between">
      <div class="flex gap-1">${colorsHTML}</div>
      <span class="text-[11px] text-ink/45">${p.buyers.toLocaleString("ko-KR")}명 구매중</span>
    </div>
  </div>`;
}

function renderGrid() {
  updateFilterTabUI();
  const list = filterProducts();
  const grid = document.getElementById("product-grid");
  const empty = document.getElementById("empty-filter");
  if (list.length === 0) {
    grid.innerHTML = "";
    empty.classList.remove("hidden");
    empty.textContent = "조건에 맞는 상품이 없어요. 다른 카테고리를 확인해보세요.";
  } else {
    empty.classList.add("hidden");
    grid.innerHTML = list.map((p, i) => productCardHTML(p, { idx: i })).join("");
  }
  observeReveal(grid);
}

function renderBestGrid() {
  const top4 = [...PRODUCTS].sort((a, b) => b.buyers - a.buyers).slice(0, 4);
  const grid = document.getElementById("best-grid");
  grid.innerHTML = top4
    .map((p, i) => productCardHTML(p, { rank: i + 1, idx: i }))
    .join("");
  observeReveal(grid);
}

/* 카드 클릭 위임 (그리드 재렌더링에도 항상 동작) */
function initCardDelegation() {
  document.body.addEventListener("click", (e) => {
    const wishBtn = e.target.closest(".wish-btn");
    if (wishBtn) {
      e.stopPropagation();
      toggleWishlist(Number(wishBtn.dataset.id));
      return;
    }
    const card = e.target.closest(".product-card");
    if (card) {
      openProductModal(Number(card.dataset.id));
    }
  });
}

function toggleWishlist(id) {
  const idx = wishlist.indexOf(id);
  if (idx > -1) wishlist.splice(idx, 1);
  else wishlist.push(id);
  saveWishlist();
  document.querySelectorAll(`.wish-btn[data-id="${id}"]`).forEach((btn) => {
    btn.querySelector("svg").classList.toggle("heart-fill", wishlist.includes(id));
    btn.classList.remove("pop");
    void btn.offsetWidth;
    btn.classList.add("pop");
  });
}

/* ---------- 룩북 ---------- */
function renderLookbook() {
  const wrap = document.getElementById("lookbook-scroll");
  wrap.innerHTML = LOOKBOOK.map(
    (look, i) => `
    <div class="look-card reveal bezel-shell snap-x-child shrink-0 w-[248px] sm:w-[308px] h-[350px] sm:h-[430px] group cursor-pointer" data-look-id="${look.id}" style="--reveal-delay:${i * 80}ms">
      <div class="bezel-core relative w-full h-full">
        <img src="${look.image}" class="w-full h-full object-cover group-hover:scale-105" />
        <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent"></div>
        <p class="absolute top-4 left-4 text-white font-serif text-lg">${look.title}</p>
        <div class="look-overlay absolute inset-0 flex items-end justify-center opacity-0 group-hover:opacity-100 pb-5">
          <span class="look-shop-btn cta-pill bg-white/95 text-ink text-xs font-medium pl-4 pr-1">
            <span>이 룩 쇼핑하기</span>
            <span class="cta-arrow" style="width:1.5rem;height:1.5rem;background:rgba(34,34,34,0.08)"><svg width="10" height="10" viewBox="0 0 24 24" fill="none"><path d="M7 17 17 7M9 7h8v8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
          </span>
        </div>
      </div>
    </div>`
  ).join("");

  wrap.querySelectorAll(".look-card").forEach((card) => {
    card.addEventListener("click", () => {
      const look = LOOKBOOK.find((l) => l.id === Number(card.dataset.lookId));
      openLookModal(look);
    });
  });
  observeReveal(wrap);
}

function openLookModal(look) {
  document.getElementById("look-modal-title").textContent = look.title;
  const items = look.productIds.map(findProduct);
  document.getElementById("look-modal-items").innerHTML = items
    .map(
      (p) => `
    <div class="look-item flex items-center gap-3 cursor-pointer hover:bg-black/[.03] p-2 rounded-md transition" data-id="${p.id}">
      <img src="${p.image}" class="w-14 h-16 object-cover rounded" />
      <div class="flex-1 min-w-0">
        <p class="text-sm line-clamp-1">${p.name}</p>
        <p class="text-sm font-bold mt-0.5">${formatPrice(p.salePrice)}</p>
      </div>
    </div>`
    )
    .join("");
  document.querySelectorAll(".look-item").forEach((el) => {
    el.addEventListener("click", () => {
      closeLookModal();
      openProductModal(Number(el.dataset.id));
    });
  });
  const overlay = document.getElementById("look-modal-overlay");
  overlay.classList.remove("hidden");
  requestAnimationFrame(() => overlay.classList.remove("opacity-0"));
  lockScroll(true);
}
function closeLookModal() {
  const overlay = document.getElementById("look-modal-overlay");
  overlay.classList.add("opacity-0");
  setTimeout(() => overlay.classList.add("hidden"), 250);
  if (!anyOverlayOpen()) lockScroll(false);
}
function initLookModal() {
  document.getElementById("look-modal-close").addEventListener("click", closeLookModal);
  document.getElementById("look-modal-overlay").addEventListener("click", (e) => {
    if (e.target.id === "look-modal-overlay") closeLookModal();
  });
}

/* ---------- 리뷰 ---------- */
function renderReviews() {
  const grid = document.getElementById("review-grid");
  grid.innerHTML = REVIEWS.map(
    (r, i) => `
    <div class="reveal bezel-shell bg-paper" style="--reveal-delay:${i * 90}ms">
      <div class="bezel-core aspect-square">
        <img src="${r.image}" class="w-full h-full object-cover" />
      </div>
      <div class="p-4">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm font-medium">${r.name}</span>
          <span class="text-rose text-xs">${"★".repeat(r.rating)}</span>
        </div>
        <p class="text-xs text-ink/45 mb-2">${r.product}</p>
        <p class="text-sm text-ink/70 leading-relaxed">${r.text}</p>
      </div>
    </div>`
  ).join("");
  observeReveal(grid);
}

/* ---------- 히어로 슬라이더 ---------- */
let heroIndex = 0;
let heroTimer = null;
function initHero() {
  const slides = document.querySelectorAll(".hero-slide");
  const dots = document.querySelectorAll(".hero-dot");
  const pageCurrent = document.getElementById("hero-page-current");

  function goTo(i) {
    heroIndex = (i + slides.length) % slides.length;
    slides.forEach((s, idx) => s.classList.toggle("is-active", idx === heroIndex));
    dots.forEach((d, idx) => {
      const active = idx === heroIndex;
      d.classList.toggle("bg-white/40", !active);
      d.classList.toggle("bg-white", active);
      d.classList.toggle("w-6", !active);
      d.classList.toggle("w-9", active);
    });
    pageCurrent.textContent = String(heroIndex + 1).padStart(2, "0");
  }
  function next() {
    goTo(heroIndex + 1);
  }
  function prev() {
    goTo(heroIndex - 1);
  }
  function restartAutoplay() {
    clearInterval(heroTimer);
    heroTimer = setInterval(next, 5000);
  }
  document.getElementById("hero-next").addEventListener("click", () => {
    next();
    restartAutoplay();
  });
  document.getElementById("hero-prev").addEventListener("click", () => {
    prev();
    restartAutoplay();
  });
  dots.forEach((d) =>
    d.addEventListener("click", () => {
      goTo(Number(d.dataset.dot));
      restartAutoplay();
    })
  );
  goTo(0);
  restartAutoplay();
}

/* ---------- 상품 상세 모달 ---------- */
function openProductModal(id) {
  currentProduct = findProduct(id);
  selectedColorIdx = 0;
  selectedSize = null;
  qty = 1;
  renderModalContent();

  const overlay = document.getElementById("product-modal-overlay");
  const modal = document.getElementById("product-modal");
  overlay.classList.remove("hidden");
  requestAnimationFrame(() => {
    overlay.classList.remove("opacity-0");
    modal.classList.remove("translate-y-full", "sm:translate-y-0");
    modal.classList.remove("sm:opacity-0", "sm:scale-95");
  });
  lockScroll(true);
}
function closeProductModal() {
  const overlay = document.getElementById("product-modal-overlay");
  const modal = document.getElementById("product-modal");
  overlay.classList.add("opacity-0");
  modal.classList.add("translate-y-full");
  modal.classList.add("sm:opacity-0", "sm:scale-95");
  setTimeout(() => overlay.classList.add("hidden"), 300);
  if (!anyOverlayOpen()) lockScroll(false);
}

function renderModalContent() {
  const p = currentProduct;
  document.getElementById("modal-img").src = p.image;
  document.getElementById("modal-img").alt = p.name;
  document.getElementById("modal-badge").textContent = p.badge || "";
  document.getElementById("modal-name").textContent = p.name;
  document.getElementById("modal-desc").textContent = p.desc;
  document.getElementById("modal-discount").textContent = p.discount + "%";
  document.getElementById("modal-sale-price").textContent = formatPrice(p.salePrice);
  document.getElementById("modal-price").textContent = formatPrice(p.price);
  document.getElementById("modal-size-error").classList.add("hidden");
  document.getElementById("qty-value").textContent = "1";

  document.getElementById("modal-colors").innerHTML = p.colors
    .map(
      (c, i) => `
    <label class="cursor-pointer">
      <input type="radio" name="modal-color" class="color-radio sr-only" ${i === 0 ? "checked" : ""} data-idx="${i}" />
      <span class="w-8 h-8 rounded-full border border-black/10 inline-block" style="background:${c}" title="${p.colorNames[i]}"></span>
    </label>`
    )
    .join("");

  document.getElementById("modal-sizes").innerHTML = p.sizes
    .map(
      (s) => `
    <label class="cursor-pointer">
      <input type="radio" name="modal-size" class="size-radio sr-only" data-size="${s}" />
      <span class="w-10 h-10 flex items-center justify-center border border-line rounded text-sm">${s}</span>
    </label>`
    )
    .join("");

  document.querySelectorAll('input[name="modal-color"]').forEach((el) =>
    el.addEventListener("change", () => {
      selectedColorIdx = Number(el.dataset.idx);
    })
  );
  document.querySelectorAll('input[name="modal-size"]').forEach((el) =>
    el.addEventListener("change", () => {
      selectedSize = el.dataset.size;
      document.getElementById("modal-size-error").classList.add("hidden");
    })
  );
}

function initProductModal() {
  document.getElementById("modal-close").addEventListener("click", closeProductModal);
  document.getElementById("product-modal-overlay").addEventListener("click", (e) => {
    if (e.target.id === "product-modal-overlay") closeProductModal();
  });
  document.getElementById("qty-minus").addEventListener("click", () => {
    qty = Math.max(1, qty - 1);
    document.getElementById("qty-value").textContent = qty;
  });
  document.getElementById("qty-plus").addEventListener("click", () => {
    qty = Math.min(10, qty + 1);
    document.getElementById("qty-value").textContent = qty;
  });
  document.getElementById("add-to-cart-btn").addEventListener("click", () => {
    if (!validateSize()) return;
    addToCart();
    showToast("장바구니에 담았어요");
    closeProductModal();
  });
  document.getElementById("buy-now-btn").addEventListener("click", () => {
    if (!validateSize()) return;
    addToCart();
    closeProductModal();
    showToast("데모 사이트에서는 실제 결제가 진행되지 않아요");
  });
}
function validateSize() {
  if (!selectedSize) {
    document.getElementById("modal-size-error").classList.remove("hidden");
    return false;
  }
  return true;
}
function addToCart() {
  const p = currentProduct;
  const color = p.colorNames[selectedColorIdx];
  const existing = cart.find((c) => c.id === p.id && c.color === color && c.size === selectedSize);
  if (existing) existing.qty += qty;
  else cart.push({ id: p.id, color, size: selectedSize, qty });
  saveCart();
  updateCartBadge();
}

/* ---------- 장바구니 ---------- */
function updateCartBadge() {
  const count = cart.reduce((sum, c) => sum + c.qty, 0);
  const badge = document.getElementById("cart-badge");
  const prevText = badge.textContent;
  if (count > 0) {
    badge.textContent = count > 99 ? "99+" : count;
    badge.classList.remove("hidden");
    if (prevText !== badge.textContent) {
      badge.classList.remove("pop");
      void badge.offsetWidth;
      badge.classList.add("pop");
    }
  } else {
    badge.classList.add("hidden");
  }
}

function openCartDrawer() {
  renderCartDrawer();
  const overlay = document.getElementById("cart-drawer-overlay");
  const drawer = document.getElementById("cart-drawer");
  overlay.classList.remove("hidden");
  requestAnimationFrame(() => {
    overlay.classList.remove("opacity-0");
    drawer.classList.remove("translate-x-full");
  });
  lockScroll(true);
}
function closeCartDrawer() {
  const overlay = document.getElementById("cart-drawer-overlay");
  const drawer = document.getElementById("cart-drawer");
  overlay.classList.add("opacity-0");
  drawer.classList.add("translate-x-full");
  setTimeout(() => overlay.classList.add("hidden"), 300);
  if (!anyOverlayOpen()) lockScroll(false);
}

function renderCartDrawer() {
  const emptyEl = document.getElementById("cart-empty");
  const bodyEl = document.getElementById("cart-body");
  if (cart.length === 0) {
    emptyEl.classList.remove("hidden");
    emptyEl.classList.add("flex");
    bodyEl.classList.add("hidden");
    return;
  }
  emptyEl.classList.add("hidden");
  emptyEl.classList.remove("flex");
  bodyEl.classList.remove("hidden");

  let total = 0;
  document.getElementById("cart-items").innerHTML = cart
    .map((item, idx) => {
      const p = findProduct(item.id);
      const lineTotal = p.salePrice * item.qty;
      total += lineTotal;
      return `
      <div class="flex gap-3">
        <img src="${p.image}" class="w-16 h-20 object-cover rounded shrink-0" />
        <div class="flex-1 min-w-0">
          <p class="text-sm line-clamp-1">${p.name}</p>
          <p class="text-xs text-ink/45 mt-0.5">${item.color} / ${item.size}</p>
          <div class="flex items-center justify-between mt-2">
            <div class="flex items-center border border-line rounded">
              <button class="cart-qty-minus w-6 h-6 text-sm" data-idx="${idx}">-</button>
              <span class="w-6 text-center text-xs">${item.qty}</span>
              <button class="cart-qty-plus w-6 h-6 text-sm" data-idx="${idx}">+</button>
            </div>
            <span class="text-sm font-bold">${formatPrice(lineTotal)}</span>
          </div>
        </div>
        <button class="cart-remove text-ink/30 hover:text-sale text-lg leading-none h-fit" data-idx="${idx}" aria-label="삭제">&times;</button>
      </div>`;
    })
    .join("");

  document.getElementById("cart-total").textContent = formatPrice(total);

  const remaining = FREE_SHIPPING_THRESHOLD - total;
  const shippingMsg = document.getElementById("shipping-msg");
  const shippingBar = document.getElementById("shipping-bar");
  if (remaining > 0) {
    shippingMsg.textContent = `3만원 이상 무료배송까지 ${formatPrice(remaining)} 남았어요`;
    shippingBar.style.width = Math.min(100, (total / FREE_SHIPPING_THRESHOLD) * 100) + "%";
  } else {
    shippingMsg.textContent = "무료배송 조건을 달성했어요 🎉";
    shippingBar.style.width = "100%";
  }

  document.querySelectorAll(".cart-qty-minus").forEach((btn) =>
    btn.addEventListener("click", () => changeCartQty(Number(btn.dataset.idx), -1))
  );
  document.querySelectorAll(".cart-qty-plus").forEach((btn) =>
    btn.addEventListener("click", () => changeCartQty(Number(btn.dataset.idx), 1))
  );
  document.querySelectorAll(".cart-remove").forEach((btn) =>
    btn.addEventListener("click", () => removeCartItem(Number(btn.dataset.idx)))
  );
}

function changeCartQty(idx, delta) {
  cart[idx].qty = Math.max(1, Math.min(10, cart[idx].qty + delta));
  saveCart();
  updateCartBadge();
  renderCartDrawer();
}
function removeCartItem(idx) {
  cart.splice(idx, 1);
  saveCart();
  updateCartBadge();
  renderCartDrawer();
}

function initCart() {
  document.getElementById("cart-btn").addEventListener("click", openCartDrawer);
  document.getElementById("cart-close").addEventListener("click", closeCartDrawer);
  document.getElementById("cart-drawer-overlay").addEventListener("click", closeCartDrawer);
  document.getElementById("cart-empty-shop-btn").addEventListener("click", () => {
    closeCartDrawer();
    setFilter("전체");
    scrollToNewArrival();
  });
  document.getElementById("checkout-btn").addEventListener("click", () => {
    showToast("데모 사이트에서는 실제 결제가 진행되지 않아요");
  });
  updateCartBadge();
}

/* ---------- ESC 키 ---------- */
function initEscKey() {
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    closeProductModal();
    closeLookModal();
    closeCartDrawer();
    if (window.__closeSearch) window.__closeSearch();
    if (window.__closeMobileDrawer) window.__closeMobileDrawer();
  });
}

/* ---------- 초기화 ---------- */
document.addEventListener("DOMContentLoaded", () => {
  initNoticeBar();
  initHeaderShadow();
  initMobileDrawer();
  initSearch();
  initFilters();
  initCardDelegation();
  initLookModal();
  initProductModal();
  initCart();
  initHero();
  initEscKey();

  renderGrid();
  renderBestGrid();
  renderLookbook();
  renderReviews();

  observeReveal(document);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const activeBtn = document.querySelector(`.filter-tab[data-filter="${typeof activeFilter === "string" ? activeFilter : ""}"]`);
      positionFilterIndicator(activeBtn);
    });
  }
});
