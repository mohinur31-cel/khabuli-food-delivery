/* =========================================================
   khabuli — app logic (plain JavaScript, no frameworks)
   Data lives in js/data.js. You normally don't need to edit
   this file to change menus, prices or the WhatsApp number.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- State (saved in the browser) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("khabuli:" + key); return v ? JSON.parse(v) : fallback; }
      catch (e) { return fallback; }
    },
    set(key, value) { try { localStorage.setItem("khabuli:" + key, JSON.stringify(value)); } catch (e) {} },
  };

  const state = {
    lang: store.get("lang", "en"),
    area: store.get("area", AREAS[0].id),
    category: "all",
    restaurant: null,
    query: "",
    cart: store.get("cart", {}), // { foodId: qty }
    step: "cart",                // "cart" | "checkout"
  };
  if (!AREAS.some(a => a.id === state.area)) state.area = AREAS[0].id;

  /* ---------- Helpers ---------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  const L = (obj) => (obj ? obj[state.lang] || obj.en : "");
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
  const num = (n) => {
    const s = Number(n).toLocaleString("en-IN");
    return state.lang === "bn" ? s.replace(/\d/g, d => BN_DIGITS[d]) : s;
  };
  const money = (n) => CONFIG.currency + num(n);
  const toLatinDigits = (s) => String(s).replace(/[০-৯]/g, d => BN_DIGITS.indexOf(d));

  const foodById = Object.fromEntries(FOODS.map(f => [f.id, f]));
  const restById = Object.fromEntries(RESTAURANTS.map(r => [r.id, r]));
  const areaById = Object.fromEntries(AREAS.map(a => [a.id, a]));

  /* Images: use Netlify Image CDN when deployed (smaller, WebP),
     and the original file when opened locally (e.g. VS Code Live Server). */
  const isLocal = location.protocol === "file:" || /^(localhost|127\.|192\.168\.|10\.|\[::1\])/.test(location.hostname);
  const img = (path, w) => isLocal ? path : `/.netlify/images?url=/${path.replace(/^\//, "")}&w=${w}&fm=webp&q=75`;

  /* ---------- Static text / language ---------- */
  function applyLang() {
    document.documentElement.lang = state.lang === "bn" ? "bn" : "en";
    $$("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    $$("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    $$(".lang-toggle button").forEach(b => b.classList.toggle("is-active", b.dataset.lang === state.lang));
    renderAll();
  }

  /* ---------- Areas ---------- */
  function renderAreas() {
    const sel = $("#areaSelect");
    sel.innerHTML = AREAS.map(a => `<option value="${a.id}">${esc(L(a.name))}</option>`).join("");
    sel.value = state.area;
    $("#areaName").textContent = L(areaById[state.area].name);

    $("#areaOptions").innerHTML = AREAS.map((a, i) => `
      <div class="area-opt ${i === AREAS.length - 1 && AREAS.length % 2 ? "area-opt--wide" : ""}">
        <input type="radio" name="area" id="area-${a.id}" value="${a.id}" ${a.id === state.area ? "checked" : ""} />
        <label for="area-${a.id}">${esc(L(a.name))}<small>${t("delivery")} ${money(a.fee)} · ${esc(a.eta)} ${t("minutes")}</small></label>
      </div>`).join("");

    $("#footerAreas").innerHTML = AREAS.map(a => `<li>📍 ${esc(L(a.name))}</li>`).join("");
  }

  function setArea(id) {
    state.area = id;
    store.set("area", id);
    if (state.restaurant && !restById[state.restaurant].areas.includes(id)) state.restaurant = null;
    renderAreas();
    renderRestaurants();
    renderFoods();
    renderCart();
  }

  /* ---------- Categories ---------- */
  function renderCategories() {
    $("#categoryChips").innerHTML = CATEGORIES.map(c => `
      <button type="button" class="chip ${c.id === state.category ? "is-active" : ""}" data-cat="${c.id}" role="tab" aria-selected="${c.id === state.category}">
        <span class="chip__icon">${c.icon}</span>${esc(L(c.name))}
      </button>`).join("");
  }

  /* ---------- Restaurants ---------- */
  const restaurantsInArea = () => RESTAURANTS.filter(r => r.areas.includes(state.area));

  function renderRestaurants() {
    const list = restaurantsInArea();
    $("#statRestaurants").textContent = num(RESTAURANTS.length);
    $("#restaurantList").innerHTML = list.map(r => `
      <button type="button" class="rest-card ${r.id === state.restaurant ? "is-active" : ""}" data-rest="${r.id}">
        <div class="rest-card__img">
          <img src="${img(r.image, 600)}" alt="${esc(L(r.name))}" loading="lazy" width="600" height="338" />
          ${r.badge ? `<span class="rest-card__badge">${esc(L(r.badge))}</span>` : ""}
          <span class="rest-card__time">🛵 ${esc(r.time)} ${t("minutes")}</span>
        </div>
        <div class="rest-card__body">
          <div class="rest-card__top">
            <h3>${esc(L(r.name))}</h3>
            <span class="rating">${num(r.rating)} <small>(${num(r.reviews)})</small></span>
          </div>
          <p>${esc(L(r.tagline))}</p>
        </div>
      </button>`).join("");
  }

  /* ---------- Foods ---------- */
  function filteredFoods() {
    const allowed = new Set(restaurantsInArea().map(r => r.id));
    const q = state.query.trim().toLowerCase();
    return FOODS
      .filter(f => allowed.has(f.restaurant))
      .filter(f => !state.restaurant || f.restaurant === state.restaurant)
      .filter(f => state.category === "all" || f.category === state.category)
      .filter(f => {
        if (!q) return true;
        const r = restById[f.restaurant];
        const hay = [f.name.en, f.name.bn, f.desc.en, f.desc.bn, r.name.en, r.name.bn, f.category].join(" ").toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => (b.popular ? 1 : 0) - (a.popular ? 1 : 0));
  }

  function controlHtml(food) {
    const qty = state.cart[food.id] || 0;
    if (!qty) return `<button type="button" class="add-btn" data-action="inc" data-id="${food.id}" aria-label="${t("add")} ${esc(L(food.name))}">＋ ${t("add")}</button>`;
    return `<div class="qty">
      <button type="button" data-action="dec" data-id="${food.id}" aria-label="−">−</button>
      <span>${num(qty)}</span>
      <button type="button" data-action="inc" data-id="${food.id}" aria-label="+">+</button>
    </div>`;
  }

  function renderFoods() {
    const foods = filteredFoods();

    // Title + active filter tags
    let title = t("menu");
    if (state.restaurant) title = `${t("menuFrom")} ${L(restById[state.restaurant].name)}`;
    else if (state.category !== "all") title = L(CATEGORIES.find(c => c.id === state.category).name);
    $("#menuTitle").textContent = title;

    const tags = [];
    if (state.query) tags.push(`<button type="button" class="filter-tag" data-clear="query">“${esc(state.query)}” <span>✕</span></button>`);
    if (state.category !== "all") tags.push(`<button type="button" class="filter-tag" data-clear="category">${esc(L(CATEGORIES.find(c => c.id === state.category).name))} <span>✕</span></button>`);
    if (state.restaurant) tags.push(`<button type="button" class="filter-tag" data-clear="restaurant">${esc(L(restById[state.restaurant].name))} <span>✕</span></button>`);
    $("#activeFilters").innerHTML = tags.join("");

    $("#foodGrid").innerHTML = foods.map((f, i) => `
      <article class="food-card" style="animation-delay:${Math.min(i, 10) * 30}ms">
        <div class="food-card__info">
          ${f.popular ? `<span class="food-card__tag">🔥 ${t("popular")}</span>` : ""}
          <h3>${esc(L(f.name))}</h3>
          <p class="food-card__rest">${esc(L(restById[f.restaurant].name))}</p>
          <p class="food-card__desc">${esc(L(f.desc))}</p>
          <div class="food-card__foot">
            <span class="price">${money(f.price)}<small>/ ${esc(L(f.unit))}</small></span>
          </div>
        </div>
        <div class="food-card__media">
          <img src="${img(f.image, 260)}" alt="${esc(L(f.name))}" loading="lazy" width="112" height="112" />
          <div class="add-wrap" data-control="${f.id}">${controlHtml(f)}</div>
        </div>
      </article>`).join("");

    $("#noResults").hidden = foods.length > 0;
  }

  /* ---------- Cart ---------- */
  function cartEntries() {
    return Object.entries(state.cart)
      .filter(([id, q]) => foodById[id] && q > 0)
      .map(([id, qty]) => ({ food: foodById[id], qty }));
  }
  function cartTotals(areaId = state.area) {
    const items = cartEntries();
    const count = items.reduce((s, i) => s + i.qty, 0);
    const subtotal = items.reduce((s, i) => s + i.qty * i.food.price, 0);
    const allFree = items.length > 0 && items.every(i => restById[i.food.restaurant].freeDelivery);
    const fee = items.length === 0 || allFree ? 0 : areaById[areaId].fee;
    return { items, count, subtotal, fee, total: subtotal + fee };
  }

  function changeQty(id, delta) {
    const next = (state.cart[id] || 0) + delta;
    if (next <= 0) delete state.cart[id]; else state.cart[id] = Math.min(next, 50);
    store.set("cart", state.cart);

    // Update only the affected card control (keeps scroll & animations calm)
    const ctl = document.querySelector(`[data-control="${id}"]`);
    if (ctl) ctl.innerHTML = controlHtml(foodById[id]);
    renderCart();

    if (delta > 0 && next === 1) {
      toast(`${L(foodById[id].name)} ${t("added")}`);
      const btn = $("#openCart"); btn.classList.remove("bump"); void btn.offsetWidth; btn.classList.add("bump");
    }
  }

  function renderCart() {
    const { items, count, subtotal, fee, total } = cartTotals(selectedCheckoutArea());
    $("#cartCount").textContent = num(count);
    $("#cartBarCount").textContent = num(count);
    $("#cartBarTotal").textContent = money(total);
    $("#cartBar").hidden = count === 0 || $("#drawer").classList.contains("is-open");

    $("#cartList").innerHTML = items.map(({ food, qty }) => `
      <li class="cart-item">
        <img src="${img(food.image, 120)}" alt="" width="58" height="58" />
        <div>
          <h4>${esc(L(food.name))}</h4>
          <small>${esc(L(restById[food.restaurant].name))} · ${esc(L(food.unit))}</small>
          <span class="cart-item__price">${money(food.price * qty)}</span>
        </div>
        <div class="cart-item__right">
          <div class="qty qty--light">
            <button type="button" data-action="dec" data-id="${food.id}" aria-label="−">${qty === 1 ? "🗑" : "−"}</button>
            <span>${num(qty)}</span>
            <button type="button" data-action="inc" data-id="${food.id}" aria-label="+">+</button>
          </div>
        </div>
      </li>`).join("");

    const empty = items.length === 0;
    $("#cartEmpty").hidden = !empty;
    $("#cartList").hidden = empty;
    $("#drawerFoot").hidden = empty;
    if (empty && state.step === "checkout") setStep("cart");

    $("#subtotal").textContent = money(subtotal);
    $("#deliveryFee").textContent = fee === 0 && !empty ? t("free") : money(fee);
    $("#grandTotal").textContent = money(total);
  }

  /* ---------- Drawer ---------- */
  function openDrawer() {
    $("#overlay").hidden = false;
    requestAnimationFrame(() => { $("#overlay").classList.add("is-open"); $("#drawer").classList.add("is-open"); });
    $("#drawer").setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    $("#cartBar").hidden = true;
    renderCart();
  }
  function closeDrawer() {
    $("#overlay").classList.remove("is-open");
    $("#drawer").classList.remove("is-open");
    $("#drawer").setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    setTimeout(() => { $("#overlay").hidden = true; }, 250);
    setTimeout(renderCart, 300);
  }
  function setStep(step) {
    state.step = step;
    const isCheckout = step === "checkout";
    $("#cartView").hidden = isCheckout;
    $("#checkoutForm").hidden = !isCheckout;
    $("#backToCart").hidden = !isCheckout;
    $("#checkoutBtn").hidden = isCheckout;
    $("#sendOrderBtn").hidden = !isCheckout;
    $("#waHint").hidden = !isCheckout;
    $("#drawerTitle").textContent = t(isCheckout ? "checkoutTitle" : "cart");
    $("#drawerTitle").dataset.i18n = isCheckout ? "checkoutTitle" : "cart";
    if (isCheckout) {
      renderAreas();
      const saved = store.get("customer", {});
      ["name", "phone", "address"].forEach(k => { const el = $("#checkoutForm")[k]; if (!el.value && saved[k]) el.value = saved[k]; });
      setTimeout(() => $("#cName").focus({ preventScroll: true }), 320);
    }
  }
  function selectedCheckoutArea() {
    const checked = document.querySelector('input[name="area"]:checked');
    return checked ? checked.value : state.area;
  }

  /* ---------- Checkout & WhatsApp ---------- */
  function normalisePhone(raw) {
    let p = toLatinDigits(raw).replace(/\D/g, "");
    if (p.startsWith("880")) p = p.slice(2);
    else if (p.startsWith("88")) p = p.slice(2);
    return p;
  }

  function validate(form) {
    const errors = {};
    const name = form.name.value.trim();
    const phone = normalisePhone(form.phone.value);
    const address = form.address.value.trim();
    const area = selectedCheckoutArea();
    if (name.length < 2) errors.name = t("errName");
    if (!/^01[3-9]\d{8}$/.test(phone)) errors.phone = t("errPhone");
    if (!areaById[area]) errors.area = t("errArea");
    if (address.length < 5) errors.address = t("errAddress");

    $$(".field").forEach(f => f.classList.remove("has-error"));
    $$("[data-err]").forEach(el => { el.textContent = ""; });
    Object.entries(errors).forEach(([k, msg]) => {
      const el = document.querySelector(`[data-err="${k}"]`);
      el.textContent = msg; el.closest(".field").classList.add("has-error");
    });
    const first = Object.keys(errors)[0];
    if (first && first !== "area") form[first].focus();
    return { ok: !first, name, phone, address, area, note: form.note.value.trim() };
  }

  function buildMessage(c) {
    const { items, subtotal, fee, total } = cartTotals(c.area);
    const area = areaById[c.area];
    const lines = [
      `🧡 *New khabuli order*`,
      ``,
      `👤 ${c.name}`,
      `📞 ${c.phone}`,
      `📍 ${area.name.en} (${area.name.bn})`,
      `🏠 ${c.address}`,
    ];
    if (c.note) lines.push(`📝 ${c.note}`);
    lines.push(``, `*Items:*`);
    items.forEach(({ food, qty }, i) => {
      lines.push(`${i + 1}. ${food.name.en} (${food.name.bn}) × ${qty} = ৳${food.price * qty}`);
      lines.push(`    ↳ ${restById[food.restaurant].name.en}`);
    });
    lines.push(
      ``,
      `Subtotal: ৳${subtotal}`,
      `Delivery: ${fee === 0 ? "Free" : "৳" + fee}`,
      `*Total: ৳${total}*`,
      ``,
      `💵 Cash on delivery`,
    );
    return lines.join("\n");
  }

  function submitOrder(e) {
    e.preventDefault();
    const c = validate(e.target);
    if (!c.ok) return;
    store.set("customer", { name: c.name, phone: c.phone, address: c.address });

    const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(buildMessage(c))}`;
    const win = window.open(url, "_blank");
    if (win) win.opener = null; else location.href = url;

    toast(t("orderSent"));
    state.cart = {};
    store.set("cart", state.cart);
    e.target.note.value = "";
    setStep("cart");
    closeDrawer();
    renderFoods();
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 2200);
  }

  /* ---------- Render everything ---------- */
  function renderAll() {
    renderAreas();
    renderCategories();
    renderRestaurants();
    renderFoods();
    renderCart();
    if (state.step === "checkout") $("#drawerTitle").textContent = t("checkoutTitle");
  }

  const scrollToMenu = () => $("#menu").scrollIntoView({ behavior: "smooth" });

  /* ---------- Events ---------- */
  function bindEvents() {
    $$(".lang-toggle button").forEach(b => b.addEventListener("click", () => {
      state.lang = b.dataset.lang; store.set("lang", state.lang); applyLang();
    }));

    $("#areaSelect").addEventListener("change", e => setArea(e.target.value));
    $("#areaOptions").addEventListener("change", e => { if (e.target.name === "area") setArea(e.target.value); });

    // Search (live + submit)
    let searchTimer;
    $("#searchInput").addEventListener("input", e => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { state.query = e.target.value; renderFoods(); }, 180);
    });
    $("#searchForm").addEventListener("submit", e => {
      e.preventDefault(); state.query = $("#searchInput").value; renderFoods(); scrollToMenu();
    });

    $("#categoryChips").addEventListener("click", e => {
      const chip = e.target.closest("[data-cat]"); if (!chip) return;
      state.category = chip.dataset.cat; renderCategories(); renderFoods();
    });

    $("#restaurantList").addEventListener("click", e => {
      const card = e.target.closest("[data-rest]"); if (!card) return;
      state.restaurant = state.restaurant === card.dataset.rest ? null : card.dataset.rest;
      state.category = "all";
      renderCategories(); renderRestaurants(); renderFoods();
      if (state.restaurant) scrollToMenu();
    });

    $("#activeFilters").addEventListener("click", e => {
      const tag = e.target.closest("[data-clear]"); if (!tag) return;
      const k = tag.dataset.clear;
      if (k === "query") { state.query = ""; $("#searchInput").value = ""; }
      if (k === "category") { state.category = "all"; renderCategories(); }
      if (k === "restaurant") { state.restaurant = null; renderRestaurants(); }
      renderFoods();
    });

    // Quantity buttons (menu + cart)
    document.addEventListener("click", e => {
      const btn = e.target.closest("[data-action]"); if (!btn) return;
      changeQty(btn.dataset.id, btn.dataset.action === "inc" ? 1 : -1);
    });

    $("#openCart").addEventListener("click", openDrawer);
    $("#cartBar").addEventListener("click", openDrawer);
    $("#closeCart").addEventListener("click", closeDrawer);
    $("#overlay").addEventListener("click", closeDrawer);
    $("#browseBtn").addEventListener("click", () => { closeDrawer(); scrollToMenu(); });
    $("#checkoutBtn").addEventListener("click", () => setStep("checkout"));
    $("#backToCart").addEventListener("click", () => setStep("cart"));
    $("#checkoutForm").addEventListener("submit", submitOrder);
    document.addEventListener("keydown", e => { if (e.key === "Escape" && $("#drawer").classList.contains("is-open")) closeDrawer(); });
  }

  /* ---------- Start ---------- */
  function init() {
    const heroImg = $(".hero__plate img");
    heroImg.src = img(heroImg.dataset.src, Number(heroImg.dataset.w));
    $("#hotline").textContent = CONFIG.hotline;
    $("#openHours").textContent = CONFIG.openHours;
    $("#year").textContent = new Date().getFullYear();
    bindEvents();
    applyLang();
  }

  init();
})();
