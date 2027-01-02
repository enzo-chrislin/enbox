/* ==========================================================================
   ENBOX SELECT — citiesocial-Modeled Storefront Runtime
   2-Tier Header, Mega-Menu, Hot Keywords, Wishlist Drawer, Cart Drawer, Recent Views
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.YH_STORE_DATA;
  const CO = DATA.company;
  const THEME_KEY = "enbox_boutique_theme";
  const CART_KEY = "enbox_boutique_cart_v1";
  const WISH_KEY = "enbox_wishlist_v1";
  const RECENT_KEY = "enbox_recent_v1";

  /* Theme */
  function getTheme() {
    try { const s = localStorage.getItem(THEME_KEY); if (s === "night" || s === "standard") return s; } catch (_) {}
    return "standard";
  }
  function setTheme(mode) {
    const v = mode === "night" ? "night" : "standard";
    if (v === "night") document.documentElement.setAttribute("data-theme", "night");
    else document.documentElement.removeAttribute("data-theme");
    try { localStorage.setItem(THEME_KEY, v); } catch (_) {}
    document.querySelectorAll("[data-set-theme]").forEach((b) => {
      const act = b.dataset.setTheme === v;
      b.classList.toggle("active", act);
      b.setAttribute("aria-pressed", String(act));
    });
  }
  setTheme(getTheme());

  /* Format & Toast */
  function formatNT(n) { return "NT$ " + Number(n || 0).toLocaleString("zh-TW"); }
  function showToast(msg) {
    let t = document.getElementById("store-toast");
    if (!t) { t = document.createElement("div"); t.id = "store-toast"; t.className = "store-toast"; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("show"), 2300);
  }

  /* Cart + Wishlist + Recently Viewed */
  function loadJSON(key) { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (_) { return []; } }
  function saveJSON(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {} }

  const YHCart = {
    get: () => loadJSON(CART_KEY),
    add(productId, qty, variant) {
      const prod = DATA.products.find((p) => p.id === productId);
      if (!prod) return;
      const v = variant || prod.variants[0] || "標準款";
      const items = loadJSON(CART_KEY);
      const idx = items.findIndex((i) => i.id === productId && i.variant === v);
      if (idx >= 0) items[idx].qty += (qty || 1);
      else items.push({ id: prod.id, brand: prod.brand, name: prod.name, sku: prod.sku, price: prod.price, variant: v, qty: qty || 1, iconType: prod.iconType });
      saveJSON(CART_KEY, items);
      updateCartUI();
      window.dispatchEvent(new CustomEvent("yh-cart-updated", { detail: items }));
      showToast(`已加入購物車：${prod.name}`);
    },
    setQty(index, qty) {
      const items = loadJSON(CART_KEY);
      if (!items[index]) return;
      if (qty <= 0) items.splice(index, 1);
      else items[index].qty = qty;
      saveJSON(CART_KEY, items);
      updateCartUI();
      window.dispatchEvent(new CustomEvent("yh-cart-updated", { detail: items }));
    },
    remove(index) {
      const items = loadJSON(CART_KEY);
      items.splice(index, 1);
      saveJSON(CART_KEY, items);
      updateCartUI();
      window.dispatchEvent(new CustomEvent("yh-cart-updated", { detail: items }));
    },
    clear() {
      saveJSON(CART_KEY, []);
      updateCartUI();
      window.dispatchEvent(new CustomEvent("yh-cart-updated", { detail: [] }));
    },
    totals(discountRate) {
      const items = loadJSON(CART_KEY);
      const count = items.reduce((s, i) => s + i.qty, 0);
      const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
      const discount = Math.round(subtotal * (discountRate || 0));
      const afterDiscount = Math.max(0, subtotal - discount);
      const shipping = subtotal === 0 || afterDiscount >= CO.freeShippingThreshold ? 0 : CO.shippingFee;
      return { count, subtotal, discount, shipping, total: afterDiscount + shipping };
    },
    getWishlist: () => loadJSON(WISH_KEY),
    toggleWishlist(productId) {
      let list = loadJSON(WISH_KEY);
      const exists = list.includes(productId);
      if (exists) { list = list.filter((id) => id !== productId); showToast("已從收藏清單移除"); }
      else { list.unshift(productId); showToast("♥ 已加入收藏清單"); }
      saveJSON(WISH_KEY, list);
      updateWishlistUI();
      return !exists;
    },
    trackRecent(productId) {
      let list = loadJSON(RECENT_KEY).filter((id) => id !== productId);
      list.unshift(productId);
      saveJSON(RECENT_KEY, list.slice(0, 8));
    },
    getRecent: () => loadJSON(RECENT_KEY),
    formatNT,
    showToast
  };
  window.YHCart = YHCart;

  /* Crisp Boutique Product Vector Art */
  window.renderProductArt = function (iconType, size) {
    const s = size || 124;
    const svgs = {
      charger: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="30" y="26" width="60" height="68" rx="16" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><path d="M62 42L48 62h12l-2 16 14-20H60l2-16z" fill="var(--brand)" stroke="var(--brand)" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
      dock: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="46" width="92" height="28" rx="9" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.5"/><rect x="24" y="56" width="14" height="8" rx="2.5" fill="var(--brand)"/><rect x="44" y="56" width="14" height="8" rx="2.5" fill="var(--brand)"/><rect x="64" y="56" width="10" height="8" rx="2.5" fill="var(--ok)"/><circle cx="92" cy="60" r="3.5" fill="var(--coral)"/></svg>`,
      keyboard: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="12" y="38" width="72" height="44" rx="10" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><rect x="92" y="44" width="18" height="32" rx="9" fill="var(--ok)" fill-opacity="0.2" stroke="var(--ok)" stroke-width="2.4"/><line x1="22" y1="53" x2="74" y2="53" stroke="var(--brand)" stroke-width="2.8" stroke-dasharray="6 5"/><line x1="22" y1="67" x2="74" y2="67" stroke="var(--brand)" stroke-width="2.8" stroke-dasharray="10 5"/></svg>`,
      earbuds: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="26" y="30" width="68" height="60" rx="20" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><line x1="26" y1="54" x2="94" y2="54" stroke="var(--brand)" stroke-width="2.2"/><circle cx="60" cy="66" r="3.5" fill="var(--ok)"/></svg>`,
      kettle: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><path d="M36 42h38l5 48H31l5-48z" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round"/><path d="M38 34h34v8H38z" stroke="var(--brand)" stroke-width="2.3"/><path d="M74 48h12a10 10 0 0110 10v14a10 10 0 01-10 10H78" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round"/><path d="M33 78C20 74 22 50 14 44" stroke="var(--ok)" stroke-width="2.7" stroke-linecap="round"/><line x1="24" y1="96" x2="86" y2="96" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
      purifier: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="34" y="20" width="52" height="80" rx="16" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><circle cx="60" cy="44" r="10" stroke="var(--ok)" stroke-width="2.4"/><line x1="44" y1="68" x2="76" y2="68" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"/><line x1="44" y1="77" x2="76" y2="77" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"/><line x1="44" y1="86" x2="76" y2="86" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"/></svg>`,
      coffee: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="26" y="22" width="68" height="22" rx="8" fill="var(--brand)" fill-opacity="0.18" stroke="var(--brand)" stroke-width="2.5"/><path d="M34 44v48h52V78" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="48" y="60" width="28" height="24" rx="5" fill="var(--ok)" fill-opacity="0.22" stroke="var(--ok)" stroke-width="2.4"/><line x1="24" y1="94" x2="96" y2="94" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
      vacuum: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="46" y="18" width="28" height="62" rx="14" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.5"/><path d="M52 80h16l6 18H46l6-18z" fill="var(--ok)" fill-opacity="0.22" stroke="var(--ok)" stroke-width="2.4"/><circle cx="60" cy="40" r="4" fill="var(--brand)"/></svg>`,
      shelf: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="42" width="92" height="10" rx="4" fill="var(--brand)" fill-opacity="0.22" stroke="var(--brand)" stroke-width="2.5"/><path d="M22 52v32M98 52v32" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/><rect x="34" y="60" width="52" height="12" rx="3" fill="var(--ok)" fill-opacity="0.2" stroke="var(--ok)" stroke-width="2.2"/></svg>`,
      cablebox: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="18" y="42" width="84" height="44" rx="10" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><rect x="16" y="34" width="88" height="12" rx="5" fill="var(--brand)" fill-opacity="0.24" stroke="var(--brand)" stroke-width="2.3"/><line x1="42" y1="64" x2="78" y2="64" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round"/></svg>`,
      box: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="22" y="24" width="76" height="34" rx="7" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.4"/><rect x="22" y="62" width="76" height="34" rx="7" fill="var(--ok)" fill-opacity="0.14" stroke="var(--ok)" stroke-width="2.4"/><line x1="48" y1="41" x2="72" y2="41" stroke="var(--brand)" stroke-width="2.5" stroke-linecap="round"/><line x1="48" y1="79" x2="72" y2="79" stroke="var(--ok)" stroke-width="2.5" stroke-linecap="round"/></svg>`,
      pouch: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="20" y="32" width="80" height="58" rx="16" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.5"/><path d="M20 56h80" stroke="var(--brand)" stroke-width="2.2" stroke-dasharray="5 4"/><rect x="46" y="48" width="28" height="14" rx="7" fill="var(--bg-surface)" stroke="var(--ok)" stroke-width="2.4"/></svg>`,
      monitor: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="22" width="92" height="60" rx="8" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><path d="M60 82v14M40 96h40" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
      camera: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="40" width="92" height="34" rx="17" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><circle cx="60" cy="57" r="11" fill="var(--bg-surface)" stroke="var(--brand)" stroke-width="2.5"/><circle cx="60" cy="57" r="4.5" fill="var(--ok)"/></svg>`,
      wifi: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="42" y="22" width="36" height="76" rx="18" fill="var(--brand)" fill-opacity="0.13" stroke="var(--brand)" stroke-width="2.5"/><circle cx="60" cy="78" r="4" fill="var(--ok)"/></svg>`,
      gift: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="22" y="44" width="76" height="52" rx="10" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.5"/><line x1="60" y1="44" x2="60" y2="96" stroke="var(--brand)" stroke-width="2.5"/><line x1="22" y1="64" x2="98" y2="64" stroke="var(--brand)" stroke-width="2.5"/><path d="M60 44c-12-16-24-8-14 0M60 44c12-16 24-8 14 0" stroke="var(--ok)" stroke-width="2.5" stroke-linecap="round"/></svg>`
    };
    return svgs[iconType] || svgs.gift;
  };

  /* citiesocial Borderless 1:1 Product Card Renderer */
  window.renderProductCard = function (p, opts) {
    const o = opts || {};
    const wished = YHCart.getWishlist().includes(p.id);
    return `
      <article class="cs-card">
        <div class="cs-thumb-wrap">
          ${o.rank ? `<span class="rank-num ${o.rank <= 3 ? "top3" : ""}">${o.rank}</span>` : (p.badge ? `<span class="thumb-ribbon">${p.badge}</span>` : "")}
          <a href="product-detail.html?id=${encodeURIComponent(p.id)}" aria-label="檢視 ${p.name}" style="width:100%; height:100%; display:grid; place-items:center;">
            ${window.renderProductArt(p.iconType, o.compact ? 98 : 118)}
          </a>
          <button type="button" class="wish-btn ${wished ? "wished" : ""}" data-wish-toggle="${p.id}" aria-label="加入或移除收藏">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="${wished ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.1"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
          </button>
        </div>
        <div class="cs-brand">${p.brand}</div>
        <a href="product-detail.html?id=${encodeURIComponent(p.id)}" class="cs-title">${p.name}</a>
        <div class="cs-price-row">
          <span class="cs-price">${formatNT(p.price)}</span>
          ${p.oldPrice > p.price ? `<span class="cs-old-price">${formatNT(p.oldPrice)}</span>` : ""}
        </div>
      </article>
    `;
  };

  function currentPage() {
    const p = (window.location.pathname.split("/").pop() || "index").replace(/\.html$/i, "");
    return p === "" ? "index" : p;
  }

  function megaMenuHtml(catId, links, promoIds) {
    const promos = promoIds.map((id) => DATA.products.find((p) => p.id === id)).filter(Boolean);
    return `
      <div class="mega-panel">
        <div class="container mega-grid">
          <div class="mega-col">
            <h4>探索分類</h4>
            <div class="mega-links">
              ${links.map((l) => `<a href="${l[1]}"><span>${l[0]}</span><span>›</span></a>`).join("")}
            </div>
          </div>
          <div class="mega-col">
            <h4>熱門選物標籤</h4>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              ${DATA.tags.map((t) => `<a class="pill teal" href="products.html?tag=${encodeURIComponent(t)}">${t}</a>`).join("")}
            </div>
          </div>
          <div class="mega-col">
            <h4>編輯推薦精選</h4>
            <div class="mega-promo-grid">
              ${promos.map((p) => `
                <a href="product-detail.html?id=${encodeURIComponent(p.id)}" class="mega-promo-card">
                  <div style="flex-shrink:0;">${window.renderProductArt(p.iconType, 56)}</div>
                  <div>
                    <div style="font-size:11.5px; color:var(--text-muted);">${p.brand}</div>
                    <div style="font-size:13.5px; font-weight:700; color:var(--text-strong); line-height:1.35;">${p.name}</div>
                    <div style="font-size:13.5px; font-weight:800; color:var(--coral); margin-top:4px;">${formatNT(p.price)}</div>
                  </div>
                </a>
              `).join("")}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function mountHeader() {
    const host = document.getElementById("store-header-mount");
    if (!host) return;
    const cur = currentPage();
    const act = (f) => (cur === f.replace(/\.html$/i, "") ? "active" : "");

    host.innerHTML = `
      <header class="store-header">
        <div class="container">
          <div class="header-tier1">
            <a href="index.html" class="brand-wordmark" aria-label="enbox select 找質感好物首頁">
              <span class="brand-wordmark-main">enbox<span>.</span></span>
              <span class="brand-wordmark-sub">找質感好物 · 3C・小家電・收納</span>
            </a>

            <div class="search-cluster">
              <form class="search-box" id="global-search-form" role="search">
                <input type="search" id="global-search-input" placeholder="搜尋好東西（如：手沖壺、氮化鎵、增高架、收納箱）" aria-label="搜尋全館好物">
                <button type="submit" aria-label="開始搜尋">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                </button>
              </form>
              <div class="hot-keywords" aria-label="熱門搜尋關鍵字">
                ${DATA.hotKeywords.map((k) => `<a href="products.html?q=${encodeURIComponent(k)}">${k}</a>`).join("")}
              </div>
            </div>

            <div class="header-icons">
              <div class="theme-switch" role="group" aria-label="顯示模式切換">
                <button type="button" class="theme-opt" data-set-theme="standard">☀️ 標準</button>
                <button type="button" class="theme-opt" data-set-theme="night">🌙 護眼</button>
              </div>
              <button type="button" class="icon-action-btn" id="open-wish-btn" title="我的收藏清單" aria-label="我的收藏清單">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
                <span class="icon-badge" id="header-wish-count" style="display:none;">0</span>
              </button>
              <button type="button" class="icon-action-btn" id="open-cart-btn" title="我的購物車" aria-label="開啟我的購物車">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>
                <span class="icon-badge" id="header-cart-count">0</span>
              </button>
            </div>
          </div>
        </div>

        <div class="header-tier2">
          <div class="container">
            <nav class="cat-nav" aria-label="商城分類導覽">
              <div class="cat-nav-item"><a href="index.html#flash-sale" class="cat-nav-link">限時閃購 <span class="nav-new-tag">HOT</span></a></div>
              <div class="cat-nav-item"><a href="index.html#top-ranking" class="cat-nav-link">即時排行</a></div>
              <div class="cat-nav-item"><a href="products.html?sort=new" class="cat-nav-link ${act("products.html")}">新品上架 <span class="nav-new-tag">NEW</span></a></div>
              <div class="cat-nav-item">
                <a href="products.html?cat=tech3c" class="cat-nav-link">3C 科技</a>
                ${megaMenuHtml("tech3c", [
                  ["全部 3C 科技", "products.html?cat=tech3c"],
                  ["氮化鎵快充 / 電源", "products.html?q=快充"],
                  ["Thunderbolt 擴充座", "products.html?q=擴充座"],
                  ["靜音無線鍵鼠", "products.html?q=鍵鼠"],
                  ["主動降噪藍牙耳機", "products.html?q=耳機"]
                ], ["en-gan-140w", "en-dock-tb4"])}
              </div>
              <div class="cat-nav-item">
                <a href="products.html?cat=appliances" class="cat-nav-link">質感小家電</a>
                ${megaMenuHtml("appliances", [
                  ["全部質感小家電", "products.html?cat=appliances"],
                  ["手沖溫控快煮壺", "products.html?q=手沖壺"],
                  ["靜音空氣清淨機", "products.html?q=清淨機"],
                  ["極簡義式咖啡機", "products.html?q=咖啡機"],
                  ["無線手持吸塵器", "products.html?q=吸塵器"]
                ], ["en-kettle-gooseneck", "en-air-pure"])}
              </div>
              <div class="cat-nav-item">
                <a href="products.html?cat=storage" class="cat-nav-link">美學收納</a>
                ${megaMenuHtml("storage", [
                  ["全部美學收納", "products.html?cat=storage"],
                  ["木質螢幕增高架", "products.html?q=增高"],
                  ["防火磁吸理線盒", "products.html?q=收納盒"],
                  ["前開折疊收納箱", "products.html?q=收納箱"],
                  ["3C 差旅防震收納包", "products.html?q=收納包"]
                ], ["en-desk-shelf", "en-mod-box"])}
              </div>
              <div class="cat-nav-item"><a href="products.html?cat=av-office" class="cat-nav-link">會議與顯示器</a></div>
              <div class="cat-nav-item"><a href="products.html?cat=smart-home" class="cat-nav-link">智慧居家</a></div>
              <div class="cat-nav-item"><a href="products.html?cat=gift-sets" class="cat-nav-link">質感禮盒</a></div>
              <div class="cat-nav-item"><a href="enterprise.html" class="cat-nav-link ${act("enterprise.html")}">企業採購</a></div>
              <div class="cat-nav-item"><a href="support.html" class="cat-nav-link ${act("support.html")}">購物須知</a></div>
            </nav>
          </div>
        </div>
      </header>

      <!-- Cart & Wishlist Slide-Over Drawers -->
      <div class="drawer-overlay" id="drawer-overlay"></div>

      <aside class="side-drawer" id="cart-drawer" aria-label="我的購物車">
        <div class="drawer-head">
          <strong style="font-size:16.5px; color:var(--text-strong);">我的購物車 (<span id="drawer-cart-count">0</span>)</strong>
          <button type="button" class="btn btn-outline btn-sm" data-close-drawers>關閉</button>
        </div>
        <div class="drawer-body" id="cart-drawer-items"></div>
        <div class="drawer-foot">
          <div style="display:flex; justify-content:space-between; font-size:14.5px; margin-bottom:6px;">
            <span style="color:var(--text-secondary);">小計</span><strong id="drawer-subtotal">NT$ 0</strong>
          </div>
          <div style="font-size:12.5px; color:var(--ok); margin-bottom:14px;" id="drawer-ship-hint">滿 NT$ 2,000 享免運費</div>
          <a href="cart.html" class="btn btn-primary" style="width:100%;">前往結帳 →</a>
        </div>
      </aside>

      <aside class="side-drawer" id="wish-drawer" aria-label="我的收藏清單">
        <div class="drawer-head">
          <strong style="font-size:16.5px; color:var(--text-strong);">♥ 我的收藏清單 (<span id="drawer-wish-count">0</span>)</strong>
          <button type="button" class="btn btn-outline btn-sm" data-close-drawers>關閉</button>
        </div>
        <div class="drawer-body" id="wish-drawer-items"></div>
      </aside>
    `;

    document.getElementById("global-search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = (document.getElementById("global-search-input")?.value || "").trim();
      window.location.href = q ? `products.html?q=${encodeURIComponent(q)}` : "products.html";
    });

    const overlay = document.getElementById("drawer-overlay");
    const cartDrawer = document.getElementById("cart-drawer");
    const wishDrawer = document.getElementById("wish-drawer");
    const closeAll = () => {
      overlay.classList.remove("open");
      cartDrawer.classList.remove("open");
      wishDrawer.classList.remove("open");
      document.body.style.overflow = "";
    };
    const openDrawer = (el) => {
      closeAll();
      overlay.classList.add("open");
      el.classList.add("open");
      document.body.style.overflow = "hidden";
    };
    document.getElementById("open-cart-btn")?.addEventListener("click", () => openDrawer(cartDrawer));
    document.getElementById("open-wish-btn")?.addEventListener("click", () => openDrawer(wishDrawer));
    overlay?.addEventListener("click", closeAll);
    document.querySelectorAll("[data-close-drawers]").forEach((b) => b.addEventListener("click", closeAll));

    document.querySelectorAll("[data-set-theme]").forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.setTheme)));
    setTheme(getTheme());
  }

  function updateCartUI() {
    const items = YHCart.get();
    const t = YHCart.totals(0);
    const badge = document.getElementById("header-cart-count");
    const dCount = document.getElementById("drawer-cart-count");
    const dSub = document.getElementById("drawer-subtotal");
    const dHint = document.getElementById("drawer-ship-hint");
    const dBody = document.getElementById("cart-drawer-items");

    if (badge) badge.textContent = t.count;
    if (dCount) dCount.textContent = t.count;
    if (dSub) dSub.textContent = formatNT(t.subtotal);
    if (dHint) {
      if (t.subtotal === 0) dHint.textContent = `滿 ${formatNT(CO.freeShippingThreshold)} 享免運費`;
      else if (t.shipping === 0) dHint.textContent = "✓ 本筆訂單已達免運門檻！";
      else dHint.textContent = `再湊 ${formatNT(CO.freeShippingThreshold - t.subtotal)} 即享免運優惠`;
    }

    if (dBody) {
      if (!items.length) {
        dBody.innerHTML = `<div style="text-align:center; padding:44px 12px; color:var(--text-muted);"><p style="margin-bottom:14px;">購物車目前沒有商品</p><a href="products.html" class="btn btn-primary btn-sm">逛逛質感好物 →</a></div>`;
      } else {
        dBody.innerHTML = items.map((item, idx) => `
          <div class="cart-line">
            <div style="width:64px; height:64px; border-radius:8px; background:var(--surface-media); display:grid; place-items:center;">${window.renderProductArt(item.iconType, 48)}</div>
            <div>
              <div style="font-size:13.5px; font-weight:700; color:var(--text-strong); line-height:1.35;">${item.name}</div>
              <div style="font-size:11.5px; color:var(--text-muted); margin:3px 0 6px;">${item.variant}</div>
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong style="font-size:14px; color:var(--text-strong);">${formatNT(item.price * item.qty)}</strong>
                <div style="display:flex; align-items:center; gap:5px;">
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;" data-cart-dec="${idx}">-</button>
                  <span style="font-size:13px; font-weight:700;">${item.qty}</span>
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px;" data-cart-inc="${idx}">+</button>
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 7px; color:var(--coral);" data-cart-del="${idx}" aria-label="移除">✕</button>
                </div>
              </div>
            </div>
          </div>
        `).join("");
        dBody.querySelectorAll("[data-cart-dec]").forEach((b) => b.addEventListener("click", () => YHCart.setQty(+b.dataset.cartDec, items[+b.dataset.cartDec].qty - 1)));
        dBody.querySelectorAll("[data-cart-inc]").forEach((b) => b.addEventListener("click", () => YHCart.setQty(+b.dataset.cartInc, items[+b.dataset.cartInc].qty + 1)));
        dBody.querySelectorAll("[data-cart-del]").forEach((b) => b.addEventListener("click", () => YHCart.remove(+b.dataset.cartDel)));
      }
    }
  }

  function updateWishlistUI() {
    const ids = YHCart.getWishlist();
    const badge = document.getElementById("header-wish-count");
    const dCount = document.getElementById("drawer-wish-count");
    const dBody = document.getElementById("wish-drawer-items");

    if (badge) { badge.textContent = ids.length; badge.style.display = ids.length ? "grid" : "none"; }
    if (dCount) dCount.textContent = ids.length;

    document.querySelectorAll("[data-wish-toggle]").forEach((btn) => {
      const w = ids.includes(btn.dataset.wishToggle);
      btn.classList.toggle("wished", w);
      const svg = btn.querySelector("svg");
      if (svg) svg.setAttribute("fill", w ? "currentColor" : "none");
    });

    if (dBody) {
      const prods = ids.map((id) => DATA.products.find((p) => p.id === id)).filter(Boolean);
      if (!prods.length) {
        dBody.innerHTML = `<div style="text-align:center; padding:44px 12px; color:var(--text-muted);"><p>點擊商品圖右下角的愛心即可收藏好物！</p></div>`;
      } else {
        dBody.innerHTML = prods.map((p) => `
          <div class="cart-line">
            <a href="product-detail.html?id=${encodeURIComponent(p.id)}" style="width:64px; height:64px; border-radius:8px; background:var(--surface-media); display:grid; place-items:center;">${window.renderProductArt(p.iconType, 48)}</a>
            <div>
              <div style="font-size:11.5px; color:var(--text-muted);">${p.brand}</div>
              <a href="product-detail.html?id=${encodeURIComponent(p.id)}" style="font-size:13.5px; font-weight:700; color:var(--text-strong); display:block; margin-bottom:6px;">${p.name}</a>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                <strong style="font-size:14px;">${formatNT(p.price)}</strong>
                <div style="display:flex; gap:6px;">
                  <button type="button" class="btn btn-primary btn-sm" style="padding:4px 10px; font-size:12px;" data-quick-add="${p.id}">加入購物車</button>
                  <button type="button" class="btn btn-outline btn-sm" style="padding:4px 8px; font-size:12px;" data-wish-toggle="${p.id}">移除</button>
                </div>
              </div>
            </div>
          </div>
        `).join("");
      }
    }
  }

  function mountFooter() {
    const host = document.getElementById("store-footer-mount");
    if (!host) return;
    host.innerHTML = `
      <footer class="store-footer">
        <div class="container">
          <div class="footer-cols">
            <div class="footer-col">
              <h4>關於 enbox select</h4>
              <p style="font-size:13.5px; color:var(--text-secondary); line-height:1.85; margin-bottom:12px;">
                找質感好物的生活選物平台。嚴選 3C 科技、日系質感小家電與美學收納整理好物，讓日常工作與居家空間更有秩序與溫度。
              </p>
              <p style="font-size:13px; color:var(--text-muted);">營運公司：${CO.zh} ｜ 統一編號：${CO.taxId}</p>
            </div>

            <div class="footer-col">
              <h4>聯絡我們</h4>
              <ul>
                <li>客服專線：<a href="tel:${CO.phoneHref}" style="color:var(--brand); font-weight:700;">${CO.phone}</a></li>
                <li>服務時間：${CO.hours}</li>
                <li><a href="contact.html">線上客服與表單諮詢</a></li>
                <li><a href="enterprise.html">企業採購・福委大量訂購</a></li>
              </ul>
            </div>

            <div class="footer-col">
              <h4>選物分類</h4>
              <ul>
                <li><a href="products.html?cat=tech3c">3C 科技設備</a></li>
                <li><a href="products.html?cat=appliances">質感小家電</a></li>
                <li><a href="products.html?cat=storage">美學收納整理</a></li>
                <li><a href="products.html?cat=av-office">會議與護眼顯示器</a></li>
                <li><a href="products.html?cat=gift-sets">精緻禮盒組合</a></li>
              </ul>
            </div>

            <div class="footer-col">
              <h4>顧客服務</h4>
              <ul>
                <li><a href="cart.html">我的購物車與結帳</a></li>
                <li><a href="support.html">運費免運與配送說明</a></li>
                <li><a href="support.html">7 天鑑賞期與保固維修</a></li>
                <li><a href="privacy.html">隱私權與購物條款</a></li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <div>© 2027 ${CO.zh}（enbox select）All Rights Reserved. ｜ 統一編號：${CO.taxId}</div>
            <div class="pay-badges" aria-label="支援付款方式">
              <span class="pay-badge">VISA</span>
              <span class="pay-badge">Mastercard</span>
              <span class="pay-badge">JCB</span>
              <span class="pay-badge">ATM 轉帳</span>
              <span class="pay-badge">三聯發票</span>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  /* Live Countdown Timer Helper */
  window.startCountdown = function (selector, hoursAhead) {
    const els = document.querySelectorAll(selector);
    if (!els.length) return;
    const target = Date.now() + (hoursAhead || 33.8) * 3600 * 1000;
    function tick() {
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const d = String(Math.floor(diff / 86400)).padStart(2, "0");
      const h = String(Math.floor((diff % 86400) / 3600)).padStart(2, "0");
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
      const s = String(diff % 60).padStart(2, "0");
      const txt = `${d} 天 : ${h} 時 : ${m} 分 : ${s} 秒`;
      els.forEach((e) => { e.textContent = txt; });
    }
    tick();
    setInterval(tick, 1000);
  };

  /* Global Click Delegation for Quick-Add & Wishlist Heart */
  document.addEventListener("click", (e) => {
    const addBtn = e.target.closest("[data-quick-add]");
    if (addBtn) { e.preventDefault(); YHCart.add(addBtn.dataset.quickAdd, 1); return; }
    const wishBtn = e.target.closest("[data-wish-toggle]");
    if (wishBtn) { e.preventDefault(); YHCart.toggleWishlist(wishBtn.dataset.wishToggle); return; }
  });

  document.addEventListener("DOMContentLoaded", () => {
    mountHeader();
    mountFooter();
    updateCartUI();
    updateWishlistUI();
  });
})();
