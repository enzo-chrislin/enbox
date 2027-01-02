/* ==========================================================================
   ENBOX 精緻生活選物電商 — Shared Boutique Storefront Runtime
   Header / Search / Cart Drawer / LocalStorage Cart / Boutique SVG Artworks
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.YH_STORE_DATA;
  const CO = DATA.company;
  const THEME_KEY = "enbox_boutique_theme";
  const CART_KEY = "enbox_boutique_cart_v1";
  const MEMBERS_KEY = "enbox_members_v1";
  const MEMBER_SESSION_KEY = "enbox_member_session_v1";
  const MEMBER_TOKEN_KEY = "enbox_member_token_v1";
  const MEMBER_CACHE_KEY = "enbox_member_cache_v1";
  const WISHLIST_KEY = "enbox_wishlist_v1";

  /* ------------------------------------------------------------------------
     Cloudflare D1 Cloud Client (auto-detects /api/health; seamless fallback)
     ------------------------------------------------------------------------ */
  let cloudReadyPromise = null;
  const YHCloud = {
    enabled: false,
    checked: false,
    async check() {
      if (this.checked) return this.enabled;
      if (!cloudReadyPromise) {
        cloudReadyPromise = fetch("/api/health", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { ok: false, cloud: false }))
          .then((j) => {
            this.enabled = Boolean(j && j.ok && j.cloud);
            this.checked = true;
            return this.enabled;
          })
          .catch(() => {
            this.enabled = false;
            this.checked = true;
            return false;
          });
      }
      return cloudReadyPromise;
    },
    async request(path, opts) {
      const o = opts || {};
      const headers = Object.assign({ "Content-Type": "application/json" }, o.headers || {});
      if (o.token) headers.Authorization = `Bearer ${o.token}`;
      const res = await fetch(path, {
        method: o.method || "GET",
        headers,
        body: o.body != null ? JSON.stringify(o.body) : undefined,
        cache: "no-store"
      });
      const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
      if (!res.ok && data.ok !== false) data.ok = false;
      return data;
    },
    async syncCatalog() {
      const isCloud = await this.check();
      if (!isCloud) return false;
      try {
        const res = await this.request("/api/catalog");
        if (res.ok && res.catalog && Array.isArray(res.catalog.products) && Array.isArray(res.catalog.categories)) {
          DATA.company = Object.assign({}, DATA.company, res.catalog.company || {});
          DATA.categories = res.catalog.categories;
          DATA.products = res.catalog.products;
          if (Array.isArray(res.catalog.coupons)) DATA.coupons = res.catalog.coupons;
          window.dispatchEvent(new CustomEvent("yh-catalog-ready", { detail: DATA }));
          return true;
        }
      } catch (_) {}
      return false;
    }
  };
  window.YHCloud = YHCloud;

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    return "plain:" + str;
  }

  function loadMembers() {
    try { return JSON.parse(localStorage.getItem(MEMBERS_KEY) || "[]"); } catch (_) { return []; }
  }
  function saveMembers(list) {
    try { localStorage.setItem(MEMBERS_KEY, JSON.stringify(list)); } catch (_) {}
  }
  function setCachedMember(member, token) {
    if (token) localStorage.setItem(MEMBER_TOKEN_KEY, token);
    if (member) {
      localStorage.setItem(MEMBER_CACHE_KEY, JSON.stringify(member));
      localStorage.setItem(MEMBER_SESSION_KEY, member.email);
    }
  }
  function clearCachedMember() {
    localStorage.removeItem(MEMBER_TOKEN_KEY);
    localStorage.removeItem(MEMBER_CACHE_KEY);
    localStorage.removeItem(MEMBER_SESSION_KEY);
  }

  const YHMember = {
    list: loadMembers,
    token() {
      try { return localStorage.getItem(MEMBER_TOKEN_KEY) || ""; } catch (_) { return ""; }
    },
    current() {
      try {
        const cached = localStorage.getItem(MEMBER_CACHE_KEY);
        if (cached) {
          const m = JSON.parse(cached);
          if (m && m.email && m.active !== false) return m;
        }
        const email = localStorage.getItem(MEMBER_SESSION_KEY);
        if (!email) return null;
        return loadMembers().find((m) => m.email === email && m.active !== false) || null;
      } catch (_) { return null; }
    },
    async refreshFromCloud() {
      const isCloud = await YHCloud.check();
      const tok = this.token();
      if (!isCloud || !tok) return this.current();
      const res = await YHCloud.request("/api/members/me", { token: tok });
      if (res.ok && res.member) {
        setCachedMember(res.member);
        updateMemberUI();
        window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: res.member }));
        return res.member;
      }
      clearCachedMember();
      updateMemberUI();
      window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: null }));
      return null;
    },
    async register({ name, email, phone, tel, password, address, companyTitle, taxId, invoice, invoiceEmail }) {
      const isCloud = await YHCloud.check();
      if (isCloud) {
        const res = await YHCloud.request("/api/members/register", {
          method: "POST",
          body: { name, email, phone, tel, password, address, companyTitle, taxId, invoice, invoiceEmail }
        });
        if (!res.ok) return { ok: false, error: res.error || "註冊失敗" };
        setCachedMember(res.member, res.token);
        updateMemberUI();
        window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: res.member }));
        return { ok: true, member: res.member };
      }

      const normEmail = String(email || "").trim().toLowerCase();
      if (!name || !normEmail || !password || password.length < 6) {
        return { ok: false, error: "請完整填寫姓名、Email 與至少 6 碼密碼" };
      }
      const list = loadMembers();
      if (list.some((m) => m.email === normEmail)) {
        return { ok: false, error: "此 Email 已註冊過會員，請直接登入" };
      }
      const passHash = await sha256Hex(password);
      const member = {
        id: "MB" + Date.now().toString().slice(-7),
        name: String(name).trim(),
        email: normEmail,
        phone: String(phone || "").trim(),
        tel: String(tel || "").trim(),
        address: String(address || "").trim(),
        companyTitle: String(companyTitle || "").trim(),
        taxId: String(taxId || "").trim(),
        invoice: invoice || "三聯式雲端發票",
        invoiceEmail: String(invoiceEmail || normEmail).trim(),
        passHash,
        active: true,
        createdAt: new Date().toISOString()
      };
      list.unshift(member);
      saveMembers(list);
      setCachedMember(member);
      updateMemberUI();
      window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: member }));
      return { ok: true, member };
    },
    async login(email, password) {
      const isCloud = await YHCloud.check();
      if (isCloud) {
        const res = await YHCloud.request("/api/members/login", { method: "POST", body: { email, password } });
        if (!res.ok) return { ok: false, error: res.error || "登入失敗" };
        setCachedMember(res.member, res.token);
        updateMemberUI();
        window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: res.member }));
        return { ok: true, member: res.member };
      }

      const normEmail = String(email || "").trim().toLowerCase();
      const list = loadMembers();
      const m = list.find((x) => x.email === normEmail);
      if (!m) return { ok: false, error: "查無此 Email 會員帳號，請先註冊" };
      if (m.active === false) return { ok: false, error: "此帳號目前已停用，請聯繫客服 02-27202377" };
      const hash = await sha256Hex(String(password || ""));
      if (hash !== m.passHash) return { ok: false, error: "密碼不正確，請重新輸入" };
      setCachedMember(m);
      updateMemberUI();
      window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: m }));
      return { ok: true, member: m };
    },
    logout() {
      clearCachedMember();
      updateMemberUI();
      window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: null }));
      showToast("已安全登出會員帳號");
    },
    async updateProfile(patch) {
      const isCloud = await YHCloud.check();
      if (isCloud && this.token()) {
        const res = await YHCloud.request("/api/members/me", { method: "PUT", token: this.token(), body: patch });
        if (!res.ok) return { ok: false, error: res.error || "更新失敗" };
        setCachedMember(res.member);
        updateMemberUI();
        window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: res.member }));
        return { ok: true, member: res.member };
      }

      const cur = this.current();
      if (!cur) return { ok: false, error: "尚未登入" };
      const list = loadMembers();
      const idx = list.findIndex((m) => m.email === cur.email);
      if (idx < 0) return { ok: false, error: "找不到帳號" };
      list[idx] = Object.assign({}, list[idx], {
        name: String(patch.name || list[idx].name).trim(),
        phone: String(patch.phone ?? list[idx].phone).trim(),
        tel: String(patch.tel ?? list[idx].tel ?? "").trim(),
        address: String(patch.address ?? list[idx].address).trim(),
        companyTitle: String(patch.companyTitle ?? list[idx].companyTitle ?? "").trim(),
        taxId: String(patch.taxId ?? list[idx].taxId).trim(),
        invoice: patch.invoice || list[idx].invoice || "三聯式雲端發票",
        invoiceEmail: String(patch.invoiceEmail ?? list[idx].invoiceEmail ?? list[idx].email).trim()
      });
      saveMembers(list);
      setCachedMember(list[idx]);
      updateMemberUI();
      window.dispatchEvent(new CustomEvent("yh-member-updated", { detail: list[idx] }));
      return { ok: true, member: list[idx] };
    },
    async changePassword(oldPass, newPass) {
      const isCloud = await YHCloud.check();
      if (isCloud && this.token()) {
        return YHCloud.request("/api/members/password", {
          method: "PUT",
          token: this.token(),
          body: { oldPassword: oldPass, newPassword: newPass }
        });
      }

      const cur = this.current();
      if (!cur) return { ok: false, error: "尚未登入" };
      if (!newPass || newPass.length < 6) return { ok: false, error: "新密碼至少需 6 碼" };
      const oldHash = await sha256Hex(String(oldPass || ""));
      if (oldHash !== cur.passHash) return { ok: false, error: "目前密碼輸入不正確" };
      const list = loadMembers();
      const idx = list.findIndex((m) => m.email === cur.email);
      if (idx < 0) return { ok: false, error: "找不到帳號" };
      list[idx].passHash = await sha256Hex(newPass);
      saveMembers(list);
      setCachedMember(list[idx]);
      return { ok: true };
    },
    async fetchOrders() {
      const cur = this.current();
      if (!cur) return [];
      const isCloud = await YHCloud.check();
      if (isCloud && this.token()) {
        const res = await YHCloud.request("/api/members/orders", { token: this.token() });
        if (res.ok && Array.isArray(res.orders)) return res.orders;
      }
      try {
        const all = JSON.parse(localStorage.getItem("enbox_admin_orders_v1") || "[]");
        return all.filter((o) => o.memberEmail && o.memberEmail.toLowerCase() === cur.email.toLowerCase());
      } catch (_) { return []; }
    },
    getWishlist() {
      const cur = this.current();
      if (cur && Array.isArray(cur.wishlist)) return cur.wishlist;
      const key = cur ? `${WISHLIST_KEY}_${cur.email}` : WISHLIST_KEY;
      try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch (_) { return []; }
    },
    toggleWishlist(productId) {
      const cur = this.current();
      const key = cur ? `${WISHLIST_KEY}_${cur.email}` : WISHLIST_KEY;
      let ids = this.getWishlist().slice();
      const exists = ids.includes(productId);
      if (exists) { ids = ids.filter((id) => id !== productId); showToast("已從收藏清單移除"); }
      else { ids.unshift(productId); showToast("♥ 已加入收藏清單"); }
      if (cur) {
        cur.wishlist = ids;
        setCachedMember(cur);
        if (YHCloud.enabled && this.token()) {
          YHCloud.request("/api/members/wishlist", { method: "PUT", token: this.token(), body: { wishlist: ids } }).catch(() => {});
        }
      }
      try { localStorage.setItem(key, JSON.stringify(ids)); } catch (_) {}
      updateWishlistButtons();
      window.dispatchEvent(new CustomEvent("yh-wishlist-updated", { detail: ids }));
      return !exists;
    },
    openAuthModal(defaultTab) {
      const m = document.getElementById("member-auth-modal");
      if (!m) { window.location.href = "member.html"; return; }
      m.classList.add("open");
      switchAuthModalTab(defaultTab || "login");
    }
  };
  window.YHMember = YHMember;

  function getTheme() {
    try {
      const s = localStorage.getItem(THEME_KEY);
      if (s === "night" || s === "standard") return s;
    } catch (_) {}
    return "standard";
  }

  function setTheme(mode) {
    const valid = mode === "night" ? "night" : "standard";
    if (valid === "night") document.documentElement.setAttribute("data-theme", "night");
    else document.documentElement.removeAttribute("data-theme");
    try { localStorage.setItem(THEME_KEY, valid); } catch (_) {}
    document.querySelectorAll("[data-set-theme]").forEach((b) => {
      const act = b.dataset.setTheme === valid;
      b.classList.toggle("active", act);
      b.setAttribute("aria-pressed", String(act));
    });
  }
  setTheme(getTheme());

  function loadCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch (_) { return []; }
  }

  function saveCart(items) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch (_) {}
    updateCartUI();
    window.dispatchEvent(new CustomEvent("yh-cart-updated", { detail: items }));
  }

  function formatNT(n) {
    return "NT$" + Number(n || 0).toLocaleString("zh-TW");
  }

  function showToast(msg) {
    let t = document.getElementById("store-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "store-toast";
      t.className = "store-toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(() => t.classList.remove("show"), 2400);
  }

  const YHCart = {
    get: loadCart,
    add(productId, qty, variant) {
      const prod = DATA.products.find((p) => p.id === productId);
      if (!prod) return;
      const v = variant || (prod.variants && prod.variants[0]) || "標準款";
      const items = loadCart();
      const idx = items.findIndex((i) => i.id === productId && i.variant === v);
      if (idx >= 0) items[idx].qty += (qty || 1);
      else items.push({ id: prod.id, name: prod.name, sku: prod.sku, price: prod.price, variant: v, qty: qty || 1, iconType: prod.iconType, image: prod.image || "" });
      saveCart(items);
      showToast(`已加入購物袋：${prod.name}`);
    },
    setQty(index, qty) {
      const items = loadCart();
      if (!items[index]) return;
      if (qty <= 0) items.splice(index, 1);
      else items[index].qty = qty;
      saveCart(items);
    },
    remove(index) {
      const items = loadCart();
      items.splice(index, 1);
      saveCart(items);
    },
    clear() { saveCart([]); },
    totals(discountRate) {
      const items = loadCart();
      const count = items.reduce((s, i) => s + i.qty, 0);
      const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
      const discount = Math.round(subtotal * (discountRate || 0));
      const afterDiscount = Math.max(0, subtotal - discount);
      const shipping = subtotal === 0 || afterDiscount >= CO.freeShippingThreshold ? 0 : CO.shippingFee;
      const total = afterDiscount + shipping;
      return { count, subtotal, discount, shipping, total };
    },
    formatNT,
    showToast
  };
  window.YHCart = YHCart;

  window.YHStore = {
    activeProducts() {
      return (DATA.products || []).filter((p) => p.active !== false);
    },
    findCoupon(code) {
      const c = (code || "").trim().toUpperCase();
      const list = Array.isArray(DATA.coupons) ? DATA.coupons : [{ code: "ENBOX95", rate: 0.05, minSubtotal: 0, label: "全館 95 折", active: true }];
      return list.find((x) => x.active !== false && String(x.code || "").toUpperCase() === c) || null;
    },
    async saveOrder(order) {
      try {
        const key = "enbox_admin_orders_v1";
        const list = JSON.parse(localStorage.getItem(key) || "[]");
        list.unshift(order);
        localStorage.setItem(key, JSON.stringify(list.slice(0, 200)));
      } catch (_) {}
      const isCloud = await YHCloud.check();
      if (isCloud) {
        try {
          const res = await YHCloud.request("/api/orders", {
            method: "POST",
            token: YHMember.token(),
            body: order
          });
          if (res.ok && res.order) return res.order;
        } catch (_) {}
      }
      return order;
    }
  };

  window.renderProductVisual = function (prod, size) {
    const s = size || 118;
    const imgUrl = prod && prod.image ? String(prod.image).trim() : "";
    if (imgUrl) {
      const safe = imgUrl.replace(/"/g, "&quot;");
      const alt = String((prod && prod.name) || "商品圖片").replace(/"/g, "&quot;");
      return `<img src="${safe}" alt="${alt}" loading="lazy" style="width:100%; height:100%; max-width:${Math.round(s * 1.45)}px; max-height:${Math.round(s * 1.45)}px; object-fit:cover; border-radius:12px;">`;
    }
    return window.renderProductArt((prod && prod.iconType) || "gift", s);
  };

  /* ------------------------------------------------------------------------
     Minimalist Boutique Vector Artworks (3C, Appliances, Storage)
     ------------------------------------------------------------------------ */
  window.renderProductArt = function (iconType, size) {
    const s = size || 124;
    const svgs = {
      charger: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="30" y="26" width="60" height="68" rx="16" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><path d="M62 42L48 62h12l-2 16 14-20H60l2-16z" fill="var(--brand)" stroke="var(--brand)" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
      dock: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="46" width="92" height="28" rx="9" fill="var(--brand)" fill-opacity="0.15" stroke="var(--brand)" stroke-width="2.6"/><rect x="24" y="56" width="14" height="8" rx="2.5" fill="var(--brand)"/><rect x="44" y="56" width="14" height="8" rx="2.5" fill="var(--brand)"/><rect x="64" y="56" width="10" height="8" rx="2.5" fill="var(--ok)"/><circle cx="92" cy="60" r="3.5" fill="var(--promo)"/></svg>`,
      keyboard: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="12" y="38" width="72" height="44" rx="10" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><rect x="92" y="44" width="18" height="32" rx="9" fill="var(--ok)" fill-opacity="0.2" stroke="var(--ok)" stroke-width="2.4"/><line x1="22" y1="53" x2="74" y2="53" stroke="var(--brand)" stroke-width="2.8" stroke-dasharray="6 5"/><line x1="22" y1="67" x2="74" y2="67" stroke="var(--brand)" stroke-width="2.8" stroke-dasharray="10 5"/></svg>`,
      earbuds: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="26" y="30" width="68" height="60" rx="20" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><line x1="26" y1="54" x2="94" y2="54" stroke="var(--brand)" stroke-width="2.2"/><circle cx="60" cy="66" r="3.5" fill="var(--ok)"/></svg>`,
      kettle: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><path d="M36 42h38l5 48H31l5-48z" fill="var(--brand)" fill-opacity="0.15" stroke="var(--brand)" stroke-width="2.6" stroke-linejoin="round"/><path d="M38 34h34v8H38z" stroke="var(--brand)" stroke-width="2.4"/><path d="M74 48h12a10 10 0 0110 10v14a10 10 0 01-10 10H78" stroke="var(--brand)" stroke-width="2.6" stroke-linecap="round"/><path d="M33 78C20 74 22 50 14 44" stroke="var(--ok)" stroke-width="2.8" stroke-linecap="round"/><line x1="24" y1="96" x2="86" y2="96" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
      purifier: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="34" y="20" width="52" height="80" rx="16" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><circle cx="60" cy="44" r="10" stroke="var(--ok)" stroke-width="2.4"/><line x1="44" y1="68" x2="76" y2="68" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"/><line x1="44" y1="77" x2="76" y2="77" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"/><line x1="44" y1="86" x2="76" y2="86" stroke="var(--brand)" stroke-width="2.4" stroke-linecap="round"/></svg>`,
      coffee: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="26" y="22" width="68" height="22" rx="8" fill="var(--brand)" fill-opacity="0.2" stroke="var(--brand)" stroke-width="2.6"/><path d="M34 44v48h52V78" stroke="var(--brand)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="48" y="60" width="28" height="24" rx="5" fill="var(--ok)" fill-opacity="0.22" stroke="var(--ok)" stroke-width="2.4"/><line x1="24" y1="94" x2="96" y2="94" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
      vacuum: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="46" y="18" width="28" height="62" rx="14" fill="var(--brand)" fill-opacity="0.15" stroke="var(--brand)" stroke-width="2.6"/><path d="M52 80h16l6 18H46l6-18z" fill="var(--ok)" fill-opacity="0.22" stroke="var(--ok)" stroke-width="2.4"/><circle cx="60" cy="40" r="4" fill="var(--brand)"/></svg>`,
      shelf: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="42" width="92" height="10" rx="4" fill="var(--brand)" fill-opacity="0.25" stroke="var(--brand)" stroke-width="2.6"/><path d="M22 52v32M98 52v32" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/><rect x="34" y="60" width="52" height="12" rx="3" fill="var(--ok)" fill-opacity="0.22" stroke="var(--ok)" stroke-width="2.2"/></svg>`,
      cablebox: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="18" y="42" width="84" height="44" rx="10" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><rect x="16" y="34" width="88" height="12" rx="5" fill="var(--brand)" fill-opacity="0.28" stroke="var(--brand)" stroke-width="2.4"/><line x1="42" y1="64" x2="78" y2="64" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round"/></svg>`,
      box: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="22" y="24" width="76" height="34" rx="7" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.4"/><rect x="22" y="62" width="76" height="34" rx="7" fill="var(--ok)" fill-opacity="0.15" stroke="var(--ok)" stroke-width="2.4"/><line x1="48" y1="41" x2="72" y2="41" stroke="var(--brand)" stroke-width="2.6" stroke-linecap="round"/><line x1="48" y1="79" x2="72" y2="79" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round"/></svg>`,
      pouch: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="20" y="32" width="80" height="58" rx="16" fill="var(--brand)" fill-opacity="0.15" stroke="var(--brand)" stroke-width="2.6"/><path d="M20 56h80" stroke="var(--brand)" stroke-width="2.2" stroke-dasharray="5 4"/><rect x="46" y="48" width="28" height="14" rx="7" fill="var(--bg-surface)" stroke="var(--ok)" stroke-width="2.4"/></svg>`,
      monitor: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="22" width="92" height="60" rx="8" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><path d="M60 82v14M40 96h40" stroke="var(--brand)" stroke-width="3" stroke-linecap="round"/></svg>`,
      camera: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="14" y="40" width="92" height="34" rx="17" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><circle cx="60" cy="57" r="11" fill="var(--bg-surface)" stroke="var(--brand)" stroke-width="2.6"/><circle cx="60" cy="57" r="4.5" fill="var(--ok)"/></svg>`,
      wifi: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="42" y="22" width="36" height="76" rx="18" fill="var(--brand)" fill-opacity="0.14" stroke="var(--brand)" stroke-width="2.6"/><circle cx="60" cy="78" r="4" fill="var(--ok)"/></svg>`,
      gift: `<svg width="${s}" height="${s}" viewBox="0 0 120 120" fill="none"><rect x="22" y="44" width="76" height="52" rx="10" fill="var(--brand)" fill-opacity="0.15" stroke="var(--brand)" stroke-width="2.6"/><line x1="60" y1="44" x2="60" y2="96" stroke="var(--brand)" stroke-width="2.6"/><line x1="22" y1="64" x2="98" y2="64" stroke="var(--brand)" stroke-width="2.6"/><path d="M60 44c-12-16-24-8-14 0M60 44c12-16 24-8 14 0" stroke="var(--ok)" stroke-width="2.6" stroke-linecap="round"/></svg>`
    };
    return svgs[iconType] || svgs.gift;
  };

  window.renderProductCard = function (p) {
    const discountPct = p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
    const wished = YHMember.getWishlist().includes(p.id);
    return `
      <article class="product-card">
        <div class="product-thumb" style="position:relative;">
          <a href="product-detail.html?id=${encodeURIComponent(p.id)}" aria-label="檢視 ${p.name}" style="width:100%; height:100%; display:grid; place-items:center;">
            ${window.renderProductVisual(p, 118)}
          </a>
          <div class="product-badges">
            ${p.badge ? `<span class="pill promo">${p.badge}</span>` : ""}
            ${discountPct > 0 ? `<span class="pill ok">省 ${discountPct}%</span>` : ""}
          </div>
          <button type="button" class="card-wish-btn ${wished ? "wished" : ""}" data-wish-toggle="${p.id}" aria-label="收藏 ${p.name}" title="收藏此商品">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="${wished ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2.1"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>
          </button>
        </div>
        <div class="product-body">
          <div class="product-cat">${p.categoryName} · ${p.sku}</div>
          <a href="product-detail.html?id=${encodeURIComponent(p.id)}" class="product-title">${p.name}</a>
          <p class="product-spec">${p.shortSpec}</p>
          <div style="font-size:12px; color:var(--text-muted);">★ ${p.rating}（已售 ${p.sold} 件）｜現貨供應</div>
          <div class="price-row">
            <span class="price-now">${formatNT(p.price)}</span>
            ${p.oldPrice > p.price ? `<span class="price-old">${formatNT(p.oldPrice)}</span>` : ""}
          </div>
          <div class="product-actions">
            <button type="button" class="btn btn-primary btn-sm" data-quick-add="${p.id}">加入購物袋</button>
            <a href="product-detail.html?id=${encodeURIComponent(p.id)}" class="btn btn-outline btn-sm">詳情</a>
          </div>
        </div>
      </article>
    `;
  };

  function currentPage() {
    const p = (window.location.pathname.split("/").pop() || "index").replace(/\.html$/i, "");
    return p === "" ? "index" : p;
  }

  function mountHeader() {
    const host = document.getElementById("store-header-mount");
    if (!host) return;
    const cur = currentPage();
    const act = (f) => (cur === f.replace(/\.html$/i, "") ? "active" : "");

    host.innerHTML = `
      <header class="store-header">
        <div class="container header-top">
          <a href="index.html" class="brand-logo" aria-label="ENBOX SELECT 首頁">
            <span class="brand-mark-unbox" aria-hidden="true">
              <svg width="42" height="44" viewBox="0 0 68 68" fill="none">
                <defs>
                  <radialGradient id="enboxAuraGrad" cx="50%" cy="52%" r="50%">
                    <stop offset="0%" stop-color="var(--logo-glow)" stop-opacity="0.72"/>
                    <stop offset="45%" stop-color="var(--logo-gold)" stop-opacity="0.28"/>
                    <stop offset="82%" stop-color="var(--logo-gold)" stop-opacity="0.06"/>
                    <stop offset="100%" stop-color="var(--logo-gold)" stop-opacity="0"/>
                  </radialGradient>
                </defs>
                <!-- Soft Seamless Radiating Aura Emerging from Opened Box -->
                <circle class="unbox-aura" cx="38" cy="24" r="26" fill="url(#enboxAuraGrad)"/>
                <!-- Interior Warm Glow -->
                <polygon class="unbox-glow" points="14,32 32,22 50,32 32,42"/>
                <!-- Delicate Radiating Micro Rays & Floating Sparkles -->
                <g class="unbox-rays" stroke="var(--logo-gold)" stroke-linecap="round">
                  <line x1="39" y1="24" x2="49" y2="14" stroke-width="1.8" stroke-opacity="0.8"/>
                  <line x1="34" y1="21" x2="40" y2="10" stroke-width="1.5" stroke-opacity="0.62"/>
                  <line x1="44" y1="27" x2="55" y2="21" stroke-width="1.5" stroke-opacity="0.62"/>
                  <circle class="unbox-spark s1" cx="53" cy="11" r="1.7" fill="var(--logo-glow)" stroke="none"/>
                  <circle class="unbox-spark s2" cx="46" cy="7" r="1.2" fill="var(--logo-gold)" stroke="none"/>
                  <circle class="unbox-spark s3" cx="59" cy="19" r="1.2" fill="var(--logo-gold)" stroke="none"/>
                </g>
                <!-- Back-right inner rim -->
                <path d="M32 21L52 32" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-opacity="0.45"/>
                <!-- Open Box Base -->
                <g class="unbox-body">
                  <path d="M12 32L32 43L52 32V52L32 63L12 52V32Z" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/>
                  <line x1="32" y1="43" x2="32" y2="63" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>
                </g>
                <!-- Hinged Lid Morphing Smoothly from Completely Closed to Open -->
                <g class="unbox-lid">
                  <path class="unbox-lid-face" d="M12 32 L32 21 L42 7 L22 18 Z" fill="var(--logo-gold)" fill-opacity="0.18" stroke="var(--logo-gold)" stroke-width="3.4" stroke-linejoin="round"/>
                  <path class="unbox-lid-bar" d="M21 23.5 L33 16.8" stroke="var(--logo-gold)" stroke-width="2.1" stroke-linecap="round" stroke-opacity="0.78"/>
                </g>
              </svg>
            </span>
            <span class="brand-wordmark-min">
              <strong>ENBOX</strong><span>SELECT</span>
            </span>
          </a>

          <form class="header-search" id="global-search-form" role="search">
            <input type="search" id="global-search-input" placeholder="搜尋質感好物（如：手沖壺、氮化鎵快充、桌面增高架、收納箱）" aria-label="搜尋選物商品">
            <button type="submit" aria-label="搜尋">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </button>
          </form>

          <div class="header-tools">
            <div class="theme-switch" role="group" aria-label="顯示模式切換">
              <button type="button" class="theme-opt" data-set-theme="standard">☀️ 標準</button>
              <button type="button" class="theme-opt" data-set-theme="night">🌙 護眼</button>
            </div>
            <button type="button" class="member-trigger" id="header-member-btn" aria-label="會員登入或會員中心">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
              <span id="header-member-label">會員登入</span>
            </button>
            <button type="button" class="cart-trigger" id="open-cart-btn" aria-label="開啟購物袋">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>
              <span>購物袋</span>
              <span class="cart-badge" id="header-cart-count">0</span>
            </button>
          </div>
        </div>

        <nav class="header-nav-bar" aria-label="選物分類導覽">
          <div class="container nav-row">
            <div class="nav-links">
              <a href="index.html" class="nav-link ${act("index.html")}">選物首頁</a>
              <a href="products.html" class="nav-link ${act("products.html")}">全部商品</a>
              <a href="products.html?cat=tech3c" class="nav-link">精緻 3C 設備</a>
              <a href="products.html?cat=appliances" class="nav-link">質感小家電</a>
              <a href="products.html?cat=storage" class="nav-link">美學收納整理</a>
              <a href="products.html?cat=av-office" class="nav-link">會議與顯示器</a>
              <a href="products.html?cat=gift-sets" class="nav-link">禮盒組合</a>
              <a href="enterprise.html" class="nav-link ${act("enterprise.html")}">企業採購與福委</a>
              <a href="support.html" class="nav-link ${act("support.html")}">保固與須知</a>
              <a href="contact.html" class="nav-link ${act("contact.html")}">聯絡我們</a>
            </div>
          </div>
        </nav>
      </header>

      <div class="modal-backdrop" id="member-auth-modal">
        <div class="modal-box" style="max-width:440px;" role="dialog" aria-modal="true" aria-label="會員登入與註冊">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
            <div style="display:flex; gap:8px;">
              <button type="button" class="btn btn-primary btn-sm" id="auth-tab-login">會員登入</button>
              <button type="button" class="btn btn-outline btn-sm" id="auth-tab-register">免費註冊</button>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="close-auth-modal" style="padding:5px 11px;">✕</button>
          </div>

          <form id="modal-login-form">
            <div class="field-group">
              <label class="field-label" for="ml-email">電子信箱 Email *</label>
              <input id="ml-email" type="email" class="input-ctrl" required placeholder="name@example.com">
            </div>
            <div class="field-group">
              <label class="field-label" for="ml-pass">會員密碼 *</label>
              <input id="ml-pass" type="password" class="input-ctrl" required placeholder="請輸入密碼">
            </div>
            <div id="ml-error" style="display:none; color:var(--promo); font-size:13px; font-weight:700; margin-bottom:12px;"></div>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">立即登入</button>
            <p style="text-align:center; font-size:12.5px; color:var(--text-muted); margin-top:12px;">
              登入後可自動帶入結帳收件與統編資訊、追蹤歷史訂單與收藏好物。
            </p>
          </form>

          <form id="modal-register-form" style="display:none;">
            <div class="field-row">
              <div class="field-group">
                <label class="field-label" for="mr-name">姓名／稱呼 *</label>
                <input id="mr-name" type="text" class="input-ctrl" required placeholder="您的姓名">
              </div>
              <div class="field-group">
                <label class="field-label" for="mr-phone">聯絡手機 *</label>
                <input id="mr-phone" type="tel" class="input-ctrl" required placeholder="09XX-XXX-XXX">
              </div>
            </div>
            <div class="field-group">
              <label class="field-label" for="mr-email">電子信箱 Email *</label>
              <input id="mr-email" type="email" class="input-ctrl" required placeholder="name@example.com">
            </div>
            <div class="field-group">
              <label class="field-label" for="mr-pass">設定密碼（至少 6 碼）*</label>
              <input id="mr-pass" type="password" minlength="6" class="input-ctrl" required placeholder="至少 6 位英數字">
            </div>
            <div id="mr-error" style="display:none; color:var(--promo); font-size:13px; font-weight:700; margin-bottom:12px;"></div>
            <button type="submit" class="btn btn-primary btn-lg" style="width:100%;">建立 ENBOX 會員帳號</button>
          </form>
        </div>
      </div>

      <div class="drawer-overlay" id="cart-overlay"></div>
      <aside class="cart-drawer" id="cart-drawer" aria-label="購物袋明細">
        <div class="cart-drawer-head">
          <strong style="font-size:17px; color:var(--text-strong);">我的購物袋 (<span id="drawer-cart-count">0</span>)</strong>
          <button type="button" class="btn btn-outline btn-sm" id="close-cart-btn">關閉</button>
        </div>
        <div class="cart-drawer-body" id="cart-drawer-items"></div>
        <div class="cart-drawer-foot">
          <div style="display:flex; justify-content:space-between; font-size:14px; color:var(--text-secondary); margin-bottom:6px;">
            <span>商品小計</span><strong id="drawer-subtotal">NT$0</strong>
          </div>
          <div style="font-size:12.5px; color:var(--ok); margin-bottom:14px;" id="drawer-ship-hint">滿 NT$2,000 享免運優惠</div>
          <a href="cart.html" class="btn btn-primary" style="width:100%;">前往購物袋結帳 →</a>
        </div>
      </aside>
    `;

    document.getElementById("global-search-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = (document.getElementById("global-search-input")?.value || "").trim();
      window.location.href = q ? `products.html?q=${encodeURIComponent(q)}` : "products.html";
    });

    const drawer = document.getElementById("cart-drawer");
    const overlay = document.getElementById("cart-overlay");
    const setDrawer = (open) => {
      drawer.classList.toggle("open", open);
      overlay.classList.toggle("open", open);
      document.body.style.overflow = open ? "hidden" : "";
    };
    document.getElementById("open-cart-btn")?.addEventListener("click", () => setDrawer(true));
    document.getElementById("close-cart-btn")?.addEventListener("click", () => setDrawer(false));
    overlay?.addEventListener("click", () => setDrawer(false));

    document.getElementById("header-member-btn")?.addEventListener("click", () => {
      if (YHMember.current()) window.location.href = "member.html";
      else YHMember.openAuthModal("login");
    });
    document.getElementById("auth-tab-login")?.addEventListener("click", () => switchAuthModalTab("login"));
    document.getElementById("auth-tab-register")?.addEventListener("click", () => switchAuthModalTab("register"));
    document.getElementById("close-auth-modal")?.addEventListener("click", () => document.getElementById("member-auth-modal")?.classList.remove("open"));
    document.getElementById("member-auth-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "member-auth-modal") e.currentTarget.classList.remove("open");
    });
    document.getElementById("modal-login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("ml-error");
      const res = await YHMember.login(document.getElementById("ml-email").value, document.getElementById("ml-pass").value);
      if (!res.ok) { err.textContent = res.error; err.style.display = "block"; return; }
      err.style.display = "none";
      document.getElementById("member-auth-modal")?.classList.remove("open");
      showToast(`歡迎回來，${res.member.name}！`);
    });
    document.getElementById("modal-register-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("mr-error");
      const res = await YHMember.register({
        name: document.getElementById("mr-name").value,
        phone: document.getElementById("mr-phone").value,
        email: document.getElementById("mr-email").value,
        password: document.getElementById("mr-pass").value
      });
      if (!res.ok) { err.textContent = res.error; err.style.display = "block"; return; }
      err.style.display = "none";
      document.getElementById("member-auth-modal")?.classList.remove("open");
      showToast(`✓ 註冊成功！歡迎加入 ENBOX，${res.member.name}`);
    });

    document.querySelectorAll("[data-set-theme]").forEach((b) => {
      b.addEventListener("click", () => setTheme(b.dataset.setTheme));
    });
    setTheme(getTheme());
    updateMemberUI();
  }

  function switchAuthModalTab(tab) {
    const isLogin = tab !== "register";
    const lf = document.getElementById("modal-login-form");
    const rf = document.getElementById("modal-register-form");
    const bl = document.getElementById("auth-tab-login");
    const br = document.getElementById("auth-tab-register");
    if (lf) lf.style.display = isLogin ? "block" : "none";
    if (rf) rf.style.display = isLogin ? "none" : "block";
    if (bl) { bl.classList.toggle("btn-primary", isLogin); bl.classList.toggle("btn-outline", !isLogin); }
    if (br) { br.classList.toggle("btn-primary", !isLogin); br.classList.toggle("btn-outline", isLogin); }
  }

  function updateMemberUI() {
    const cur = YHMember.current();
    const label = document.getElementById("header-member-label");
    const btn = document.getElementById("header-member-btn");
    if (label) label.textContent = cur ? cur.name : "會員登入";
    if (btn) btn.classList.toggle("logged-in", Boolean(cur));
    updateWishlistButtons();
  }

  function updateWishlistButtons() {
    const ids = YHMember.getWishlist();
    document.querySelectorAll("[data-wish-toggle]").forEach((btn) => {
      const w = ids.includes(btn.dataset.wishToggle);
      btn.classList.toggle("wished", w);
      const svg = btn.querySelector("svg");
      if (svg) svg.setAttribute("fill", w ? "currentColor" : "none");
    });
  }

  function updateCartUI() {
    const items = loadCart();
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
      if (t.subtotal === 0) dHint.textContent = `滿 ${formatNT(CO.freeShippingThreshold)} 享免運優惠`;
      else if (t.shipping === 0) dHint.textContent = "✓ 已達免運門檻，本筆訂單享免運配送";
      else dHint.textContent = `再挑選 ${formatNT(CO.freeShippingThreshold - t.subtotal)} 即享免運優惠`;
    }

    if (dBody) {
      if (!items.length) {
        dBody.innerHTML = `
          <div style="text-align:center; padding:42px 12px; color:var(--text-muted);">
            <p style="margin-bottom:14px;">您的購物袋目前還是空的</p>
            <a href="products.html" class="btn btn-primary btn-sm">探索精緻選物 →</a>
          </div>
        `;
      } else {
        dBody.innerHTML = items.map((item, idx) => `
          <div class="cart-line">
            <div style="width:62px; height:62px; border-radius:10px; background:var(--surface-media); display:grid; place-items:center; overflow:hidden;">
              ${window.renderProductVisual(item, 48)}
            </div>
            <div>
              <div style="font-size:13.5px; font-weight:700; color:var(--text-strong); line-height:1.35;">${item.name}</div>
              <div style="font-size:11.5px; color:var(--text-muted); margin:3px 0 6px;">${item.variant}</div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <strong style="font-size:14px; color:var(--promo);">${formatNT(item.price * item.qty)}</strong>
                <div style="display:flex; align-items:center; gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 9px;" data-cart-dec="${idx}">-</button>
                  <span style="font-size:13px; font-weight:700;">${item.qty}</span>
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 9px;" data-cart-inc="${idx}">+</button>
                  <button type="button" class="btn btn-outline btn-sm" style="padding:2px 8px; color:var(--promo);" data-cart-del="${idx}" aria-label="移除">✕</button>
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

  function mountFooter() {
    const host = document.getElementById("store-footer-mount");
    if (!host) return;

    host.innerHTML = `
      <footer class="store-footer">
        <div class="container">
          <div class="footer-cols">
            <div>
              <a href="index.html" class="brand-logo" aria-label="ENBOX SELECT 首頁" style="margin-bottom:14px;">
                <span class="brand-mark-unbox" aria-hidden="true">
                  <svg width="38" height="40" viewBox="0 0 68 68" fill="none">
                    <defs>
                      <radialGradient id="enboxFooterAuraGrad" cx="50%" cy="52%" r="50%">
                        <stop offset="0%" stop-color="var(--logo-glow)" stop-opacity="0.72"/>
                        <stop offset="45%" stop-color="var(--logo-gold)" stop-opacity="0.28"/>
                        <stop offset="82%" stop-color="var(--logo-gold)" stop-opacity="0.06"/>
                        <stop offset="100%" stop-color="var(--logo-gold)" stop-opacity="0"/>
                      </radialGradient>
                    </defs>
                    <circle class="unbox-aura" cx="38" cy="24" r="26" fill="url(#enboxFooterAuraGrad)"/>
                    <polygon class="unbox-glow" points="14,32 32,22 50,32 32,42"/>
                    <g class="unbox-rays" stroke="var(--logo-gold)" stroke-linecap="round">
                      <line x1="39" y1="24" x2="49" y2="14" stroke-width="1.8" stroke-opacity="0.8"/>
                      <line x1="34" y1="21" x2="40" y2="10" stroke-width="1.5" stroke-opacity="0.62"/>
                      <line x1="44" y1="27" x2="55" y2="21" stroke-width="1.5" stroke-opacity="0.62"/>
                      <circle class="unbox-spark s1" cx="53" cy="11" r="1.7" fill="var(--logo-glow)" stroke="none"/>
                      <circle class="unbox-spark s2" cx="46" cy="7" r="1.2" fill="var(--logo-gold)" stroke="none"/>
                      <circle class="unbox-spark s3" cx="59" cy="19" r="1.2" fill="var(--logo-gold)" stroke="none"/>
                    </g>
                    <path d="M32 21L52 32" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-opacity="0.45"/>
                    <g class="unbox-body">
                      <path d="M12 32L32 43L52 32V52L32 63L12 52V32Z" stroke="currentColor" stroke-width="3.6" stroke-linejoin="round"/>
                      <line x1="32" y1="43" x2="32" y2="63" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>
                    </g>
                    <g class="unbox-lid">
                      <path class="unbox-lid-face" d="M12 32 L32 21 L42 7 L22 18 Z" fill="var(--logo-gold)" fill-opacity="0.18" stroke="var(--logo-gold)" stroke-width="3.4" stroke-linejoin="round"/>
                      <path class="unbox-lid-bar" d="M21 23.5 L33 16.8" stroke="var(--logo-gold)" stroke-width="2.1" stroke-linecap="round" stroke-opacity="0.78"/>
                    </g>
                  </svg>
                </span>
                <span class="brand-wordmark-min">
                  <strong>ENBOX</strong><span>SELECT</span>
                </span>
              </a>
              <p style="font-size:13.5px; color:var(--text-secondary); margin-bottom:12px;">
                以溫潤簡約的生活美學，精選 3C 電子設備、質感小家電與居家書桌收納好物，讓日常工作與居家空間回歸俐落有序。由 ${CO.zh} 營運提供安心原廠保固。
              </p>
              <p style="font-size:13px; color:var(--text-muted);">營運公司：${CO.zh} ｜ 統一編號：${CO.taxId}</p>
            </div>

            <div>
              <h4 style="font-size:15px; font-weight:800; color:var(--text-strong); margin-bottom:12px;">精選分類</h4>
              <div style="display:grid; gap:8px; font-size:13.5px; color:var(--text-secondary);">
                <a href="products.html?cat=tech3c">精緻 3C 電子設備</a>
                <a href="products.html?cat=appliances">質感生活小家電</a>
                <a href="products.html?cat=storage">美學收納整理</a>
                <a href="products.html?cat=av-office">會議與護眼顯示器</a>
                <a href="products.html?cat=smart-home">智慧居家網路</a>
                <a href="products.html?cat=gift-sets">精緻禮盒組</a>
              </div>
            </div>

            <div>
              <h4 style="font-size:15px; font-weight:800; color:var(--text-strong); margin-bottom:12px;">顧客服務</h4>
              <div style="display:grid; gap:8px; font-size:13.5px; color:var(--text-secondary);">
                <a href="enterprise.html">企業大量採購與福委方案</a>
                <a href="support.html">配送、保固與退換貨須知</a>
                <a href="member.html">會員中心與訂單查詢</a>
                <a href="cart.html">我的購物袋與結帳</a>
                <a href="privacy.html">隱私權與購物條款</a>
                <a href="contact.html">聯絡線上客服</a>
              </div>
            </div>

            <div>
              <h4 style="font-size:15px; font-weight:800; color:var(--text-strong); margin-bottom:12px;">營運與客服資訊</h4>
              <p style="font-size:13.5px; color:var(--text-secondary); line-height:1.9;">
                營運公司：${CO.zh}<br>
                統一編號：${CO.taxId}<br>
                客服專線：<a href="tel:${CO.phoneHref}" style="color:var(--brand); font-weight:700;">${CO.phone}</a><br>
                服務時間：${CO.hours}
              </p>
            </div>
          </div>

          <div class="footer-bottom">
            <div>© 2027 ${CO.storeName}（${CO.zh}）All Rights Reserved. ｜ 統一編號：${CO.taxId}</div>
            <div style="display:flex; gap:16px; flex-wrap:wrap;">
              <a href="support.html">購物須知</a>
              <a href="privacy.html">隱私權政策</a>
              <a href="contact.html">聯絡客服</a>
            </div>
          </div>
        </div>
      </footer>
    `;
  }

  document.addEventListener("click", (e) => {
    const wishBtn = e.target.closest("[data-wish-toggle]");
    if (wishBtn) {
      e.preventDefault();
      YHMember.toggleWishlist(wishBtn.dataset.wishToggle);
      return;
    }
    const btn = e.target.closest("[data-quick-add]");
    if (!btn) return;
    e.preventDefault();
    YHCart.add(btn.dataset.quickAdd, 1);
  });

  function mountFavicon() {
    if (document.querySelector('link[rel="icon"]')) return;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#292524"/><stop offset="100%" stop-color="#5E3818"/></linearGradient></defs><rect width="64" height="64" rx="18" fill="url(#g)"/><g transform="translate(8,5) scale(0.75)"><path d="M32 20L52 31" fill="none" stroke="#FAF8F5" stroke-width="3" stroke-opacity="0.45"/><path d="M12 31L32 42L52 31V51L32 62L12 51V31Z" fill="none" stroke="#FAF8F5" stroke-width="4" stroke-linejoin="round"/><line x1="32" y1="42" x2="32" y2="62" stroke="#FAF8F5" stroke-width="3.8"/><polygon points="12,31 32,20 42,6 22,17" fill="#DFB27D" fill-opacity="0.2" stroke="#DFB27D" stroke-width="3.8" stroke-linejoin="round"/></g></svg>`;
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    link.href = "data:image/svg+xml," + encodeURIComponent(svg);
    document.head.appendChild(link);
  }

  document.addEventListener("DOMContentLoaded", () => {
    mountFavicon();
    mountHeader();
    mountFooter();
    updateCartUI();
    YHCloud.syncCatalog();
    YHMember.refreshFromCloud();
  });
})();
