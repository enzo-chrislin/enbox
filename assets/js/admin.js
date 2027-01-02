/* ==========================================================================
   ENBOX SELECT — Admin Backend Runtime
   Independent Product CRUD, Category CRUD, Orders, Coupons & GitHub Cloud Publish
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_CATALOG_KEY = "enbox_admin_catalog_v1";
  const STORAGE_ORDERS_KEY = "enbox_admin_orders_v1";
  const STORAGE_MEMBERS_KEY = "enbox_members_v1";
  const STORAGE_AUTH_KEY = "enbox_admin_session_v1";
  const STORAGE_ADMIN_TOKEN_KEY = "enbox_admin_token_v1";
  const STORAGE_PASS_HASH_KEY = "enbox_admin_pass_hash_v1";
  const STORAGE_GH_KEY = "enbox_admin_gh_cfg_v1";
  const THEME_KEY = "enbox_boutique_theme";
  const DEFAULT_PASS = "enbox83440172";

  let cloudMode = false;
  let cloudMembersCache = [];
  let cloudOrdersCache = [];

  const ICON_CHOICES = [
    ["charger", "⚡ 快充 / 充電器"],
    ["dock", "🔌 擴充座 / Hub"],
    ["keyboard", "⌨️ 鍵盤滑鼠組"],
    ["earbuds", "🎧 藍牙耳機"],
    ["kettle", "☕ 手沖快煮壺"],
    ["purifier", "🌬️ 空氣清淨機"],
    ["coffee", "☕ 義式咖啡機"],
    ["vacuum", "🧹 無線吸塵器"],
    ["shelf", "🪵 螢幕增高架"],
    ["cablebox", "📦 磁吸理線盒"],
    ["box", "🧺 折疊收納箱"],
    ["pouch", "🎒 3C 配件收納包"],
    ["monitor", "🖥️ 護眼顯示器"],
    ["camera", "📹 4K 視訊會議機"],
    ["wifi", "📡 Wi-Fi 7 路由器"],
    ["gift", "🎁 精緻禮盒組"]
  ];

  const TAB_TITLES = {
    products: "商品品項管理（獨立新增・修改・刪除）",
    categories: "商品分類管理",
    orders: "顧客訂單明細管理",
    members: "註冊會員名單管理",
    coupons: "優惠碼與商店設定",
    publish: "雲端發布至正式網站與備份"
  };

  let state = cloneData(window.YH_STORE_DATA);
  let hasLocalChanges = Boolean(localStorage.getItem(STORAGE_CATALOG_KEY));

  function cloneData(d) {
    return JSON.parse(JSON.stringify(d));
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    return "plain:" + str;
  }

  function toast(msg) {
    if (window.YHCart && window.YHCart.showToast) window.YHCart.showToast(msg);
  }

  function formatNT(n) {
    return "NT$" + Number(n || 0).toLocaleString("zh-TW");
  }

  /* Theme Sync */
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

  function adminToken() {
    return sessionStorage.getItem(STORAGE_ADMIN_TOKEN_KEY) || "";
  }

  async function persistState(msg) {
    if (cloudMode && adminToken()) {
      const res = await window.YHCloud.request("/api/admin/catalog", {
        method: "PUT",
        token: adminToken(),
        body: state
      });
      if (!res.ok) {
        alert("雲端儲存失敗：" + (res.error || "請重新登入後再試"));
        return false;
      }
      localStorage.removeItem(STORAGE_CATALOG_KEY);
      hasLocalChanges = false;
      window.YH_STORE_DATA.company = state.company;
      window.YH_STORE_DATA.categories = state.categories;
      window.YH_STORE_DATA.products = state.products;
      window.YH_STORE_DATA.coupons = state.coupons;
      renderAll();
      toast((msg || "✓ 已儲存") + "（☁️ 已即時同步雲端全站生效）");
      return true;
    }

    try {
      localStorage.setItem(STORAGE_CATALOG_KEY, JSON.stringify(state));
      hasLocalChanges = true;
    } catch (e) {
      alert("儲存空間不足（若上傳太多高解析圖片，建議改用圖片網址或縮小圖片）：" + e.message);
      return false;
    }
    window.YH_STORE_DATA.company = state.company;
    window.YH_STORE_DATA.categories = state.categories;
    window.YH_STORE_DATA.products = state.products;
    window.YH_STORE_DATA.coupons = state.coupons;
    renderAll();
    if (msg) toast(msg);
    return true;
  }

  function loadOrders() {
    if (cloudMode) return cloudOrdersCache;
    try { return JSON.parse(localStorage.getItem(STORAGE_ORDERS_KEY) || "[]"); } catch (_) { return []; }
  }
  function saveOrders(list) {
    if (cloudMode) { cloudOrdersCache = list; return; }
    try { localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(list)); } catch (_) {}
  }
  function loadMembers() {
    if (cloudMode) return cloudMembersCache;
    try { return JSON.parse(localStorage.getItem(STORAGE_MEMBERS_KEY) || "[]"); } catch (_) { return []; }
  }
  function saveMembers(list) {
    if (cloudMode) { cloudMembersCache = list; return; }
    try { localStorage.setItem(STORAGE_MEMBERS_KEY, JSON.stringify(list)); } catch (_) {}
  }

  async function syncFromCloud() {
    cloudMode = await window.YHCloud.check();
    updateCloudStatusUI();
    if (!cloudMode || !adminToken()) return;
    const [catRes, memRes, ordRes] = await Promise.all([
      window.YHCloud.request("/api/catalog"),
      window.YHCloud.request("/api/admin/members", { token: adminToken() }),
      window.YHCloud.request("/api/admin/orders", { token: adminToken() })
    ]);
    if (catRes.ok && catRes.catalog && Array.isArray(catRes.catalog.products)) {
      state = cloneData(catRes.catalog);
      window.YH_STORE_DATA.company = state.company;
      window.YH_STORE_DATA.categories = state.categories;
      window.YH_STORE_DATA.products = state.products;
      window.YH_STORE_DATA.coupons = state.coupons;
      hasLocalChanges = false;
    }
    if (memRes.ok && Array.isArray(memRes.members)) cloudMembersCache = memRes.members;
    if (ordRes.ok && Array.isArray(ordRes.orders)) cloudOrdersCache = ordRes.orders;
  }

  function updateCloudStatusUI() {
    const pill = document.getElementById("cloud-status-pill");
    const card = document.getElementById("d1-status-card");
    if (pill) {
      if (cloudMode) {
        pill.className = "pill ok";
        pill.textContent = "☁️ Cloudflare D1 雲端即時同步中";
      } else {
        pill.className = "pill promo";
        pill.textContent = "⚠️ 本機模式（點此啟用 D1 雲端同步）";
      }
    }
    if (card) {
      card.innerHTML = cloudMode
        ? `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;">
            <div>
              <span class="pill ok" style="margin-bottom:8px;">● CLOUDFLARE D1 已連線</span>
              <h2 class="serif" style="font-size:20px; color:var(--text-strong);">跨裝置雲端資料庫即時同步已啟用</h2>
              <p style="font-size:13.5px; color:var(--text-secondary); margin-top:4px;">所有顧客的會員註冊、購買訂單、出貨狀態以及後台商品新增／修改／刪除，皆已即時寫入 Cloudflare D1 雲端資料庫並全站同步生效。</p>
            </div>
            <button type="button" class="btn btn-outline btn-sm" id="d1-card-refresh">🔄 立即同步最新資料</button>
          </div>
        `
        : `
          <span class="pill promo" style="margin-bottom:8px;">尚未綁定 Cloudflare D1 資料庫</span>
          <h2 class="serif" style="font-size:20px; color:var(--text-strong); margin-bottom:8px;">3 步驟啟用「手機／電腦跨裝置即時同步」</h2>
          <p style="font-size:13.5px; color:var(--text-secondary); margin-bottom:12px;">後端雲端 API（<code>/api/*</code>）已經就緒！只要在 Cloudflare 控制台建立一個免費 D1 資料庫並綁定給 <code>enbox</code> Worker，會員註冊、訂單與商品就會自動全網即時同步：</p>
          <ol style="padding-left:20px; font-size:13.5px; color:var(--text-secondary); line-height:1.9;">
            <li>登入 <strong>Cloudflare Dashboard</strong> → 左側 <strong>Storage &amp; databases → D1 SQL database</strong> → 點 <strong>Create</strong>，名稱填 <code>enbox-db</code>。</li>
            <li>回到 <strong>Workers &amp; Pages → enbox → Settings → Bindings → Add</strong> → 選 <strong>D1 database</strong>，Variable name 填 <code>DB</code>，選擇 <code>enbox-db</code> 並按 Deploy。</li>
            <li>（建議）把 <code>enbox-db</code> 的 <strong>Database ID</strong> 貼給助手寫進 <code>wrangler.jsonc</code>，之後每次自動部署都會永久保留綁定！</li>
          </ol>
        `;
      document.getElementById("d1-card-refresh")?.addEventListener("click", async () => {
        await syncFromCloud();
        renderAll();
        toast("✓ 已從 Cloudflare D1 同步最新資料");
      });
    }
  }

  /* ------------------------------------------------------------------------
     Authentication Gate
     ------------------------------------------------------------------------ */
  async function checkLogin() {
    cloudMode = await window.YHCloud.check();
    const isAuthed = cloudMode
      ? Boolean(sessionStorage.getItem(STORAGE_ADMIN_TOKEN_KEY))
      : sessionStorage.getItem(STORAGE_AUTH_KEY) === "1";
    document.getElementById("admin-login-view").style.display = isAuthed ? "none" : "grid";
    document.getElementById("admin-app-view").style.display = isAuthed ? "grid" : "none";
    if (isAuthed) {
      await syncFromCloud();
      renderAll();
    }
  }

  document.getElementById("admin-login-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("admin-pass-input");
    const err = document.getElementById("admin-login-error");
    const entered = (input.value || "").trim();

    cloudMode = await window.YHCloud.check();
    if (cloudMode) {
      const res = await window.YHCloud.request("/api/admin/login", { method: "POST", body: { password: entered } });
      if (!res.ok) {
        err.textContent = res.error || "密碼不正確，請重新確認";
        err.style.display = "block";
        return;
      }
      sessionStorage.setItem(STORAGE_ADMIN_TOKEN_KEY, res.token);
      sessionStorage.setItem(STORAGE_AUTH_KEY, "1");
      err.style.display = "none";
      input.value = "";
      await checkLogin();
      toast("✓ 已登入 ENBOX SELECT 雲端管理後台");
      return;
    }

    const storedHash = localStorage.getItem(STORAGE_PASS_HASH_KEY);
    const enteredHash = await sha256Hex(entered);
    const defaultHash = await sha256Hex(DEFAULT_PASS);

    if ((storedHash && enteredHash === storedHash) || (!storedHash && enteredHash === defaultHash)) {
      sessionStorage.setItem(STORAGE_AUTH_KEY, "1");
      err.style.display = "none";
      input.value = "";
      checkLogin();
      toast("✓ 已登入 ENBOX SELECT 管理後台");
    } else {
      err.textContent = "密碼不正確，請重新確認（預設密碼：enbox83440172）";
      err.style.display = "block";
    }
  });

  document.getElementById("admin-logout-btn")?.addEventListener("click", () => {
    sessionStorage.removeItem(STORAGE_AUTH_KEY);
    sessionStorage.removeItem(STORAGE_ADMIN_TOKEN_KEY);
    checkLogin();
    toast("已安全登出後台");
  });

  document.getElementById("change-pass-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const val = (document.getElementById("new-admin-pass").value || "").trim();
    if (val.length < 6) return;
    if (cloudMode && adminToken()) {
      const res = await window.YHCloud.request("/api/admin/password", { method: "PUT", token: adminToken(), body: { password: val } });
      if (!res.ok) { alert(res.error || "密碼更新失敗"); return; }
    } else {
      localStorage.setItem(STORAGE_PASS_HASH_KEY, await sha256Hex(val));
    }
    e.target.reset();
    toast("✓ 管理員密碼已更新，下次登入請使用新密碼");
  });

  /* ------------------------------------------------------------------------
     Tab Navigation
     ------------------------------------------------------------------------ */
  function switchTab(tabId) {
    document.querySelectorAll(".admin-nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabId));
    document.querySelectorAll(".admin-tab-panel").forEach((p) => { p.style.display = p.id === `tab-${tabId}` ? "block" : "none"; });
    document.getElementById("topbar-title").textContent = TAB_TITLES[tabId] || "商城管理後台";
  }

  document.querySelectorAll(".admin-nav-btn").forEach((b) => b.addEventListener("click", () => switchTab(b.dataset.tab)));
  document.getElementById("banner-go-publish")?.addEventListener("click", () => switchTab("publish"));
  document.getElementById("topbar-quick-publish")?.addEventListener("click", () => switchTab("publish"));
  document.getElementById("cloud-status-pill")?.addEventListener("click", () => switchTab("publish"));

  /* ------------------------------------------------------------------------
     Render KPIs + Products Table
     ------------------------------------------------------------------------ */
  function renderKPIs() {
    const prods = state.products || [];
    const activeCnt = prods.filter((p) => p.active !== false).length;
    const hiddenCnt = prods.length - activeCnt;
    const lowStock = prods.filter((p) => Number(p.stock || 0) < 10).length;
    const orders = loadOrders();
    const revenue = orders.reduce((s, o) => s + Number(o.total || 0), 0);

    document.getElementById("nav-prod-count").textContent = prods.length;
    document.getElementById("nav-cat-count").textContent = (state.categories || []).length;
    document.getElementById("nav-order-count").textContent = orders.length;
    const navMem = document.getElementById("nav-member-count");
    if (navMem) navMem.textContent = loadMembers().length;
    document.getElementById("sync-banner").style.display = (!cloudMode && hasLocalChanges) ? "flex" : "none";

    document.getElementById("admin-kpis").innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">商品總數</div>
        <div class="kpi-value">${prods.length}</div>
        <div class="kpi-sub">上架中 ${activeCnt} 件 ｜ 下架 ${hiddenCnt} 件</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">庫存警戒（&lt; 10 件）</div>
        <div class="kpi-value" style="color:${lowStock > 0 ? "var(--promo)" : "var(--ok)"};">${lowStock}</div>
        <div class="kpi-sub">${lowStock > 0 ? "建議盡快補貨調整庫存" : "全館庫存狀態充裕"}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">累積訂單數</div>
        <div class="kpi-value">${orders.length}</div>
        <div class="kpi-sub">金額合計 ${formatNT(revenue)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">資料同步狀態</div>
        <div class="kpi-value" style="font-size:18px; color:${cloudMode ? "var(--ok)" : (hasLocalChanges ? "var(--brand)" : "var(--ok)")};">${cloudMode ? "☁️ D1 雲端同步" : (hasLocalChanges ? "本機已變更" : "與正式站同步")}</div>
        <div class="kpi-sub">${cloudMode ? "全裝置會員、訂單與商品即時同步" : (hasLocalChanges ? "可即時預覽，或點右上角發布上線" : "目前與最新 catalog.js 一致")}</div>
      </div>
    `;
  }

  function renderCategoryFilterSelect() {
    const sel = document.getElementById("prod-cat-filter");
    const cur = sel.value || "all";
    sel.innerHTML = `<option value="all">全部分類（${state.products.length}）</option>` +
      state.categories.map((c) => {
        const cnt = state.products.filter((p) => p.category === c.id).length;
        return `<option value="${esc(c.id)}">${esc(c.name)}（${cnt}）</option>`;
      }).join("");
    sel.value = cur;
  }

  function renderProductsTable() {
    renderCategoryFilterSelect();
    const kw = (document.getElementById("prod-search").value || "").trim().toLowerCase();
    const cat = document.getElementById("prod-cat-filter").value || "all";
    const status = document.getElementById("prod-status-filter").value || "all";

    const rows = state.products.filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      const isAct = p.active !== false;
      if (status === "active" && !isAct) return false;
      if (status === "hidden" && isAct) return false;
      if (kw && !(p.name + " " + p.sku + " " + (p.shortSpec || "") + " " + (p.categoryName || "")).toLowerCase().includes(kw)) return false;
      return true;
    });

    const tbody = document.getElementById("prod-table-body");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:40px; color:var(--text-muted);">目前沒有符合條件的商品品項，點擊「+ 新增獨立品項」立即建立！</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((p) => {
      const isAct = p.active !== false;
      const catObj = state.categories.find((c) => c.id === p.category);
      const catLabel = catObj ? catObj.name : (p.categoryName || p.category);
      return `
        <tr>
          <td>
            <div class="prod-thumb-mini">${window.renderProductVisual(p, 40)}</div>
          </td>
          <td>
            <div style="font-weight:800; color:var(--text-strong); line-height:1.35;">${esc(p.name)}</div>
            <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">
              SKU: ${esc(p.sku)} ${p.badge ? `· <span style="color:var(--brand); font-weight:700;">${esc(p.badge)}</span>` : ""}
            </div>
          </td>
          <td><span class="pill">${esc(catLabel)}</span></td>
          <td>
            <strong style="color:var(--promo); font-size:15px;">${formatNT(p.price)}</strong>
            ${p.oldPrice > p.price ? `<div style="font-size:11.5px; color:var(--text-muted); text-decoration:line-through;">${formatNT(p.oldPrice)}</div>` : ""}
          </td>
          <td>
            <strong style="color:${Number(p.stock) < 10 ? "var(--promo)" : "var(--text-strong)"};">${Number(p.stock || 0)} 件</strong>
            <div style="font-size:11.5px; color:var(--text-muted);">已售 ${Number(p.sold || 0)}</div>
          </td>
          <td>
            <button type="button" class="toggle-pill ${isAct ? "on" : "off"}" data-toggle-prod="${esc(p.id)}">
              ${isAct ? "● 上架中" : "○ 已下架"}
            </button>
          </td>
          <td>
            <div class="action-group">
              <button type="button" class="btn btn-primary btn-sm" style="padding:5px 12px;" data-edit-prod="${esc(p.id)}">編輯</button>
              <button type="button" class="btn btn-outline btn-sm" style="padding:5px 10px;" data-dup-prod="${esc(p.id)}" title="複製為新商品">複製</button>
              <a href="product-detail.html?id=${encodeURIComponent(p.id)}" target="_blank" class="btn btn-outline btn-sm" style="padding:5px 10px;" title="於前台預覽">預覽</a>
              <button type="button" class="btn btn-danger btn-sm" style="padding:5px 10px;" data-del-prod="${esc(p.id)}">刪除</button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-edit-prod]").forEach((b) => b.addEventListener("click", () => openProductEditor(b.dataset.editProd)));
    tbody.querySelectorAll("[data-toggle-prod]").forEach((b) => b.addEventListener("click", () => {
      const item = state.products.find((x) => x.id === b.dataset.toggleProd);
      if (!item) return;
      item.active = item.active === false ? true : false;
      persistState(item.active ? `✓ 已上架：${item.name}` : `已下架隱藏：${item.name}`);
    }));
    tbody.querySelectorAll("[data-dup-prod]").forEach((b) => b.addEventListener("click", () => {
      const src = state.products.find((x) => x.id === b.dataset.dupProd);
      if (!src) return;
      const copy = cloneData(src);
      copy.id = src.id + "-copy-" + Date.now().toString().slice(-4);
      copy.sku = src.sku + "-NEW";
      copy.name = src.name + "（複製）";
      state.products.unshift(copy);
      persistState(`✓ 已複製商品：${copy.name}`);
      openProductEditor(copy.id);
    }));
    tbody.querySelectorAll("[data-del-prod]").forEach((b) => b.addEventListener("click", () => {
      const item = state.products.find((x) => x.id === b.dataset.delProd);
      if (!item) return;
      if (!confirm(`確定要永久刪除「${item.name}」嗎？\n（刪除後前台會立即移除此品項）`)) return;
      state.products = state.products.filter((x) => x.id !== item.id);
      persistState(`🗑️ 已刪除商品：${item.name}`);
    }));
  }

  document.getElementById("prod-search")?.addEventListener("input", renderProductsTable);
  document.getElementById("prod-cat-filter")?.addEventListener("change", renderProductsTable);
  document.getElementById("prod-status-filter")?.addEventListener("change", renderProductsTable);

  /* ------------------------------------------------------------------------
     Independent Product Editor Drawer (Create / Edit / Delete + Image Upload)
     ------------------------------------------------------------------------ */
  const editorOverlay = document.getElementById("editor-overlay");
  const editorDrawer = document.getElementById("product-editor-drawer");
  const edImgPreview = document.getElementById("ed-img-preview");
  const edImageUrl = document.getElementById("ed-image-url");
  const edIconType = document.getElementById("ed-icon-type");
  const edVariantsList = document.getElementById("ed-variants-list");
  const edSpecsList = document.getElementById("ed-specs-list");

  edIconType.innerHTML = ICON_CHOICES.map(([v, l]) => `<option value="${v}">${l}</option>`).join("");

  function updateEditorPreview() {
    edImgPreview.innerHTML = window.renderProductVisual({
      name: document.getElementById("ed-name").value || "商品預覽",
      image: edImageUrl.value.trim(),
      iconType: edIconType.value
    }, 80);
  }

  function addVariantRow(val) {
    const row = document.createElement("div");
    row.className = "dyn-row";
    row.innerHTML = `
      <input type="text" class="input-ctrl ed-var-input" value="${esc(val || "")}" placeholder="例如：消光柔白 / 標準款">
      <button type="button" class="btn btn-danger btn-sm" style="padding:7px 11px;" aria-label="刪除此款式">✕</button>
    `;
    row.querySelector("button").addEventListener("click", () => row.remove());
    edVariantsList.appendChild(row);
  }

  function addSpecRow(k, v) {
    const row = document.createElement("div");
    row.className = "dyn-spec-row";
    row.innerHTML = `
      <input type="text" class="input-ctrl ed-spec-key" value="${esc(k || "")}" placeholder="規格項目（如：材質）">
      <input type="text" class="input-ctrl ed-spec-val" value="${esc(v || "")}" placeholder="詳細說明">
      <button type="button" class="btn btn-danger btn-sm" style="padding:7px 11px;" aria-label="刪除此規格">✕</button>
    `;
    row.querySelector("button").addEventListener("click", () => row.remove());
    edSpecsList.appendChild(row);
  }

  function closeProductEditor() {
    editorOverlay.classList.remove("open");
    editorDrawer.classList.remove("open");
    document.body.style.overflow = "";
  }

  function openProductEditor(productId) {
    const isEdit = Boolean(productId);
    const prod = isEdit ? state.products.find((p) => p.id === productId) : null;

    document.getElementById("ed-category").innerHTML = state.categories
      .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
      .join("");

    document.getElementById("editor-title").textContent = isEdit ? "編輯商品品項" : "新增獨立商品品項";
    document.getElementById("editor-subtitle").textContent = isEdit ? `目前編輯：${prod.name}（${prod.sku}）` : "填寫完成儲存後立即同步至前台顯示";
    document.getElementById("ed-orig-id").value = isEdit ? prod.id : "";
    document.getElementById("ed-id").value = isEdit ? prod.id : "";
    document.getElementById("ed-name").value = isEdit ? prod.name : "";
    document.getElementById("ed-sku").value = isEdit ? prod.sku : ("EB-" + Date.now().toString().slice(-5));
    document.getElementById("ed-category").value = isEdit ? prod.category : (state.categories[0]?.id || "tech3c");
    document.getElementById("ed-badge").value = isEdit ? (prod.badge || "") : "新品上架";
    document.getElementById("ed-short-spec").value = isEdit ? (prod.shortSpec || "") : "";
    document.getElementById("ed-price").value = isEdit ? prod.price : 1280;
    document.getElementById("ed-old-price").value = isEdit ? (prod.oldPrice || 0) : 0;
    document.getElementById("ed-stock").value = isEdit ? (prod.stock ?? 20) : 20;
    document.getElementById("ed-warranty").value = isEdit ? (prod.warranty || "") : "原廠 1 年保固";
    document.getElementById("ed-sold").value = isEdit ? (prod.sold || 0) : 0;
    document.getElementById("ed-rating").value = isEdit ? (prod.rating || 4.9) : 4.9;
    document.getElementById("ed-active").value = isEdit && prod.active === false ? "false" : "true";
    edImageUrl.value = isEdit ? (prod.image || "") : "";
    edIconType.value = isEdit ? (prod.iconType || "gift") : "gift";

    edVariantsList.innerHTML = "";
    const vars = isEdit && Array.isArray(prod.variants) && prod.variants.length ? prod.variants : ["標準款"];
    vars.forEach((v) => addVariantRow(v));

    edSpecsList.innerHTML = "";
    const specs = isEdit && prod.specs ? Object.entries(prod.specs) : [["材質工藝", ""], ["尺寸重量", ""]];
    specs.forEach(([k, v]) => addSpecRow(k, v));

    const delBtn = document.getElementById("ed-delete-btn");
    delBtn.style.display = isEdit ? "inline-flex" : "none";
    delBtn.onclick = () => {
      if (!prod) return;
      if (!confirm(`確定要刪除「${prod.name}」嗎？`)) return;
      state.products = state.products.filter((x) => x.id !== prod.id);
      closeProductEditor();
      persistState(`🗑️ 已刪除商品：${prod.name}`);
    };

    updateEditorPreview();
    editorOverlay.classList.add("open");
    editorDrawer.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  /* Compress Uploaded Image to Clean WebP/JPEG Data URL */
  document.getElementById("ed-img-file")?.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 720;
        let w = img.width, h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        canvas.getContext("2d").drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/webp", 0.82);
        edImageUrl.value = compressed.startsWith("data:image/webp") ? compressed : canvas.toDataURL("image/jpeg", 0.82);
        updateEditorPreview();
        toast("✓ 已自動壓縮並載入商品實拍圖");
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  });

  document.getElementById("ed-img-clear")?.addEventListener("click", () => { edImageUrl.value = ""; updateEditorPreview(); });
  edImageUrl.addEventListener("input", updateEditorPreview);
  edIconType.addEventListener("change", updateEditorPreview);
  document.getElementById("btn-add-variant")?.addEventListener("click", () => addVariantRow(""));
  document.getElementById("btn-add-spec")?.addEventListener("click", () => addSpecRow("", ""));
  document.getElementById("btn-new-product")?.addEventListener("click", () => openProductEditor(null));
  document.getElementById("topbar-add-prod")?.addEventListener("click", () => { switchTab("products"); openProductEditor(null); });
  document.getElementById("close-editor-btn")?.addEventListener("click", closeProductEditor);
  document.getElementById("cancel-editor-btn")?.addEventListener("click", closeProductEditor);
  editorOverlay?.addEventListener("click", closeProductEditor);

  document.getElementById("product-editor-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const origId = document.getElementById("ed-orig-id").value.trim();
    const rawId = document.getElementById("ed-id").value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-");
    const newId = rawId || ("en-item-" + Date.now().toString().slice(-6));

    if (newId !== origId && state.products.some((p) => p.id === newId)) {
      alert("商品網址 ID 重複，請更換一個專屬 ID。");
      return;
    }

    const catId = document.getElementById("ed-category").value;
    const catObj = state.categories.find((c) => c.id === catId);

    const variants = Array.from(edVariantsList.querySelectorAll(".ed-var-input"))
      .map((i) => i.value.trim())
      .filter(Boolean);
    if (!variants.length) variants.push("標準款");

    const specs = {};
    edSpecsList.querySelectorAll(".dyn-spec-row").forEach((row) => {
      const k = row.querySelector(".ed-spec-key").value.trim();
      const v = row.querySelector(".ed-spec-val").value.trim();
      if (k && v) specs[k] = v;
    });

    const record = {
      id: newId,
      sku: document.getElementById("ed-sku").value.trim(),
      category: catId,
      categoryName: catObj ? catObj.name : catId,
      badge: document.getElementById("ed-badge").value.trim(),
      name: document.getElementById("ed-name").value.trim(),
      shortSpec: document.getElementById("ed-short-spec").value.trim(),
      price: Math.max(0, Number(document.getElementById("ed-price").value) || 0),
      oldPrice: Math.max(0, Number(document.getElementById("ed-old-price").value) || 0),
      rating: Math.min(5, Math.max(1, Number(document.getElementById("ed-rating").value) || 4.9)),
      sold: Math.max(0, Number(document.getElementById("ed-sold").value) || 0),
      stock: Math.max(0, Number(document.getElementById("ed-stock").value) || 0),
      warranty: document.getElementById("ed-warranty").value.trim() || "原廠 1 年保固",
      variants,
      specs,
      iconType: edIconType.value || "gift",
      image: edImageUrl.value.trim(),
      active: document.getElementById("ed-active").value === "true"
    };

    if (origId) {
      const idx = state.products.findIndex((p) => p.id === origId);
      if (idx >= 0) state.products[idx] = record;
      else state.products.unshift(record);
    } else {
      state.products.unshift(record);
    }

    if (await persistState(origId ? `✓ 已更新商品：${record.name}` : `✓ 已新增商品：${record.name}`)) {
      closeProductEditor();
    }
  });

  /* ------------------------------------------------------------------------
     Category Management
     ------------------------------------------------------------------------ */
  function renderCategories() {
    const root = document.getElementById("cat-list-root");
    root.innerHTML = state.categories.map((c, idx) => {
      const cnt = state.products.filter((p) => p.category === c.id).length;
      return `
        <div class="inset-panel" style="display:grid; gap:10px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <strong style="font-size:13px; color:var(--brand);">${esc(c.id)} · 共 ${cnt} 件商品</strong>
            <div style="display:flex; gap:6px;">
              <button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px;" data-cat-up="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
              <button type="button" class="btn btn-outline btn-sm" style="padding:3px 9px;" data-cat-down="${idx}" ${idx === state.categories.length - 1 ? "disabled" : ""}>↓</button>
              <button type="button" class="btn btn-danger btn-sm" style="padding:3px 9px;" data-cat-del="${esc(c.id)}">刪除</button>
            </div>
          </div>
          <div class="field-row">
            <input type="text" class="input-ctrl" data-cat-name="${esc(c.id)}" value="${esc(c.name)}" aria-label="分類名稱">
            <input type="text" class="input-ctrl" data-cat-desc="${esc(c.id)}" value="${esc(c.desc || "")}" aria-label="分類副標">
          </div>
        </div>
      `;
    }).join("") + `<button type="button" id="btn-save-cats" class="btn btn-primary btn-sm" style="justify-self:start;">儲存分類名稱修改</button>`;

    root.querySelectorAll("[data-cat-up]").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.catUp;
      if (i <= 0) return;
      [state.categories[i - 1], state.categories[i]] = [state.categories[i], state.categories[i - 1]];
      persistState("✓ 已調整分類順序");
    }));
    root.querySelectorAll("[data-cat-down]").forEach((b) => b.addEventListener("click", () => {
      const i = +b.dataset.catDown;
      if (i >= state.categories.length - 1) return;
      [state.categories[i + 1], state.categories[i]] = [state.categories[i], state.categories[i + 1]];
      persistState("✓ 已調整分類順序");
    }));
    root.querySelectorAll("[data-cat-del]").forEach((b) => b.addEventListener("click", () => {
      const cid = b.dataset.catDel;
      const cnt = state.products.filter((p) => p.category === cid).length;
      if (cnt > 0) {
        alert(`此分類下還有 ${cnt} 件商品，請先將商品移至其他分類再刪除。`);
        return;
      }
      if (!confirm("確定要刪除此分類嗎？")) return;
      state.categories = state.categories.filter((c) => c.id !== cid);
      persistState("🗑️ 已刪除分類");
    }));
    document.getElementById("btn-save-cats")?.addEventListener("click", () => {
      state.categories.forEach((c) => {
        const nEl = root.querySelector(`[data-cat-name="${CSS.escape(c.id)}"]`);
        const dEl = root.querySelector(`[data-cat-desc="${CSS.escape(c.id)}"]`);
        if (nEl && nEl.value.trim()) c.name = nEl.value.trim();
        if (dEl) c.desc = dEl.value.trim();
      });
      state.products.forEach((p) => {
        const co = state.categories.find((c) => c.id === p.category);
        if (co) p.categoryName = co.name;
      });
      persistState("✓ 分類修改已儲存");
    });
  }

  document.getElementById("cat-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("new-cat-id").value.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "-");
    const name = document.getElementById("new-cat-name").value.trim();
    const desc = document.getElementById("new-cat-desc").value.trim();
    if (!id || !name) return;
    if (state.categories.some((c) => c.id === id)) {
      alert("分類代碼重複，請更換一個代碼。");
      return;
    }
    state.categories.push({ id, name, desc });
    e.target.reset();
    persistState(`✓ 已新增分類：${name}`);
  });

  /* ------------------------------------------------------------------------
     Orders Management
     ------------------------------------------------------------------------ */
  function renderOrders() {
    const orders = loadOrders();
    const root = document.getElementById("orders-list-root");
    if (!orders.length) {
      root.innerHTML = `<div class="card" style="text-align:center; padding:48px; color:var(--text-muted);">目前尚未收到顧客訂單。您可到前台 <a href="cart.html" target="_blank" style="color:var(--brand); font-weight:700;">購物袋結帳頁</a> 建立一筆測試訂單，立即會出現在此列表！</div>`;
      return;
    }

    const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString("zh-TW", { hour12: false }) : "—");
    const toLocalInput = (iso) => {
      if (!iso) return "";
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return "";
      const p = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    };
    const fromLocalInput = (val) => (val ? new Date(val).toISOString() : "");
    const statuses = ["待確認", "已付款", "已出貨", "已完成", "已取消"];
    const invStatuses = ["未開立", "已開立", "已作廢", "已折讓"];

    root.innerHTML = orders.map((o, idx) => `
      <div class="card" style="padding:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; margin-bottom:12px;">
          <div>
            <strong style="font-size:16px; color:var(--text-strong);">訂單 ${esc(o.orderNo)}</strong>
            <span style="font-size:12.5px; color:var(--text-muted); margin-left:8px;">下單：${fmtTime(o.createdAt)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <select class="select-ctrl" style="width:auto; padding:6px 12px;" data-order-status="${idx}">
              ${statuses.map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
            </select>
            <button type="button" class="btn btn-danger btn-sm" style="padding:5px 10px;" data-order-del="${idx}">刪除</button>
          </div>
        </div>

        <div class="inset-panel" style="display:grid; gap:12px; margin-bottom:12px; padding:14px 16px;">
          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(195px, 1fr)); gap:10px;">
            <div>
              <label class="field-label" style="font-size:12px; margin-bottom:4px;">🚚 出貨日期時間選擇</label>
              <input type="datetime-local" class="input-ctrl" style="padding:6px 10px; font-size:12.5px;" data-shipped-input="${idx}" value="${toLocalInput(o.shippedAt)}">
            </div>
            <div>
              <label class="field-label" style="font-size:12px; margin-bottom:4px;">✅ 完成日期時間選擇</label>
              <input type="datetime-local" class="input-ctrl" style="padding:6px 10px; font-size:12.5px;" data-completed-input="${idx}" value="${toLocalInput(o.completedAt)}">
            </div>
            <div>
              <label class="field-label" style="font-size:12px; margin-bottom:4px;">📦 物流業者與單號</label>
              <input type="text" class="input-ctrl" style="padding:6px 10px; font-size:12.5px;" data-tracking-input="${idx}" value="${esc(o.trackingNo || "")}" placeholder="如 黑貓 9012-3456">
            </div>
          </div>

          <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(195px, 1fr)); gap:10px; padding-top:10px; border-top:1px solid var(--border-subtle);">
            <div>
              <label class="field-label" style="font-size:12px; margin-bottom:4px;">🧾 電子發票開立狀態</label>
              <select class="select-ctrl" style="padding:6px 10px; font-size:12.5px;" data-inv-status="${idx}">
                ${invStatuses.map((s) => `<option value="${s}" ${(o.invoiceStatus || "未開立") === s ? "selected" : ""}>${s}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="field-label" style="font-size:12px; margin-bottom:4px;">發票號碼（如 AB-12345678）</label>
              <input type="text" class="input-ctrl" style="padding:6px 10px; font-size:12.5px;" data-inv-no="${idx}" value="${esc(o.invoiceNo || "")}" placeholder="AB-12345678">
            </div>
            <div>
              <label class="field-label" style="font-size:12px; margin-bottom:4px;">發票開立日期時間</label>
              <input type="datetime-local" class="input-ctrl" style="padding:6px 10px; font-size:12.5px;" data-invoiced-input="${idx}" value="${toLocalInput(o.invoicedAt)}">
            </div>
          </div>

          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <span style="font-size:12px; color:var(--text-muted);">儲存後將立即同步顯示於客戶「會員中心 → 購買紀錄查詢」</span>
            <button type="button" class="btn btn-primary btn-sm" style="padding:6px 16px;" data-save-order-meta="${idx}">✓ 儲存出貨時間與發票設定</button>
          </div>
        </div>

        <div style="font-size:13.5px; color:var(--text-secondary); line-height:1.8; margin-bottom:10px;">
          收件人：<strong>${esc(o.customerName)}</strong>（${esc(o.phone)}${o.tel ? ` / ${esc(o.tel)}` : ""}）｜地址：${esc(o.address)}<br>
          付款：${esc(o.payment)} ｜發票：${esc(o.invoice)}${o.companyTitle ? `（${esc(o.companyTitle)}${o.taxId ? ` / 統編 ${esc(o.taxId)}` : ""}）` : (o.taxId ? `（統編 ${esc(o.taxId)}）` : "")}${o.invoiceEmail ? ` ｜發票信箱：${esc(o.invoiceEmail)}` : ""}${o.coupon ? ` ｜優惠碼：${esc(o.coupon)}` : ""}
        </div>
        <div class="inset-panel" style="font-size:13px; display:grid; gap:6px;">
          ${(o.items || []).map((i) => `<div style="display:flex; justify-content:space-between;"><span>${esc(i.name)} [${esc(i.variant)}] ×${i.qty}</span><strong>${formatNT(i.price * i.qty)}</strong></div>`).join("")}
          <div style="display:flex; justify-content:space-between; border-top:1px solid var(--border-subtle); padding-top:8px; margin-top:4px;">
            <strong>應付總額（含運 ${formatNT(o.shipping)}${o.discount ? `，折抵 -${formatNT(o.discount)}` : ""}）</strong>
            <strong style="color:var(--promo); font-size:16px;">${formatNT(o.total)}</strong>
          </div>
        </div>
      </div>
    `).join("");

    async function patchOrder(idx, payload, successMsg) {
      const ord = orders[idx];
      const now = new Date().toISOString();
      if (cloudMode && adminToken()) {
        const res = await window.YHCloud.request(`/api/admin/orders/${encodeURIComponent(ord.orderNo)}`, { method: "PATCH", token: adminToken(), body: payload });
        if (res.ok && res.order) orders[idx] = res.order;
        else { toast(res.error || "更新失敗，請重試"); return; }
      } else {
        Object.assign(ord, payload);
        if (payload.status === "已出貨" && !ord.shippedAt) ord.shippedAt = now;
        if (payload.status === "已完成") { if (!ord.completedAt) ord.completedAt = now; if (!ord.shippedAt) ord.shippedAt = now; }
        if (payload.invoiceStatus === "已開立" && !ord.invoicedAt) ord.invoicedAt = now;
        ord.updatedAt = now;
        saveOrders(orders);
      }
      renderOrders();
      toast(successMsg);
    }

    root.querySelectorAll("[data-order-status]").forEach((s) => s.addEventListener("change", () => {
      const idx = +s.dataset.orderStatus;
      patchOrder(idx, { status: s.value }, `✓ 訂單 ${orders[idx].orderNo} 已更新為「${s.value}」並同步時間`);
    }));
    root.querySelectorAll("[data-save-order-meta]").forEach((b) => b.addEventListener("click", () => {
      const idx = +b.dataset.saveOrderMeta;
      const shippedVal = fromLocalInput(root.querySelector(`[data-shipped-input="${idx}"]`)?.value);
      const completedVal = fromLocalInput(root.querySelector(`[data-completed-input="${idx}"]`)?.value);
      const trackingNo = (root.querySelector(`[data-tracking-input="${idx}"]`)?.value || "").trim();
      const invoiceStatus = root.querySelector(`[data-inv-status="${idx}"]`)?.value || "未開立";
      const invoiceNo = (root.querySelector(`[data-inv-no="${idx}"]`)?.value || "").trim().toUpperCase();
      const invoicedVal = fromLocalInput(root.querySelector(`[data-invoiced-input="${idx}"]`)?.value);
      patchOrder(idx, {
        shippedAt: shippedVal,
        completedAt: completedVal,
        trackingNo,
        invoiceStatus,
        invoiceNo,
        invoicedAt: invoicedVal || (invoiceStatus === "已開立" ? new Date().toISOString() : "")
      }, `✓ 已儲存訂單 ${orders[idx].orderNo} 出貨時間與電子發票資訊`);
    }));
    root.querySelectorAll("[data-order-del]").forEach((b) => b.addEventListener("click", async () => {
      const ord = orders[+b.dataset.orderDel];
      if (!confirm(`確定要刪除訂單 ${ord.orderNo} 嗎？`)) return;
      if (cloudMode && adminToken()) {
        await window.YHCloud.request(`/api/admin/orders/${encodeURIComponent(ord.orderNo)}`, { method: "DELETE", token: adminToken() });
      }
      orders.splice(+b.dataset.orderDel, 1);
      saveOrders(orders);
      renderAll();
      toast("🗑️ 已刪除訂單紀錄");
    }));
  }

  document.getElementById("btn-export-orders-csv")?.addEventListener("click", () => {
    const orders = loadOrders();
    if (!orders.length) { toast("目前沒有訂單可匯出"); return; }
    const header = ["訂單編號", "建立時間", "狀態", "付款時間", "出貨時間", "完成時間", "物流單號", "電子發票狀態", "發票號碼", "發票開立時間", "收件人", "手機", "聯絡電話", "地址", "付款方式", "發票類型", "公司抬頭", "統編", "發票信箱", "優惠碼", "應付總額", "商品明細"];
    const csvRows = [header.join(",")].concat(orders.map((o) => {
      const itemsStr = (o.items || []).map((i) => `${i.name}(${i.variant})x${i.qty}`).join(" / ");
      return [o.orderNo, o.createdAt, o.status, o.paidAt || "", o.shippedAt || "", o.completedAt || "", o.trackingNo || "", o.invoiceStatus || "未開立", o.invoiceNo || "", o.invoicedAt || "", o.customerName, o.phone, o.tel || "", o.address, o.payment, o.invoice, o.companyTitle || "", o.taxId || "", o.invoiceEmail || "", o.coupon || "", o.total, itemsStr]
        .map((v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",");
    }));
    downloadText("\uFEFF" + csvRows.join("\n"), `enbox-orders-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
  });

  /* ------------------------------------------------------------------------
     Members Management
     ------------------------------------------------------------------------ */
  function renderMembers() {
    const tbody = document.getElementById("members-table-body");
    if (!tbody) return;
    const members = loadMembers();
    const orders = loadOrders();
    if (!members.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:40px; color:var(--text-muted);">目前尚未有註冊會員。顧客於前台 <a href="member.html" target="_blank" style="color:var(--brand); font-weight:700;">會員註冊頁</a> 完成註冊後會立即顯示於此！</td></tr>`;
      return;
    }

    tbody.innerHTML = members.map((m, idx) => {
      const mOrders = orders.filter((o) => o.memberEmail && o.memberEmail.toLowerCase() === String(m.email || "").toLowerCase());
      const spent = mOrders.reduce((s, o) => s + Number(o.total || 0), 0);
      const isAct = m.active !== false;
      return `
        <tr>
          <td>
            <div style="font-weight:800; color:var(--text-strong);">${esc(m.name)}</div>
            <div style="font-size:12px; color:var(--text-muted);">${esc(m.id)} · ${new Date(m.createdAt).toLocaleDateString("zh-TW")}</div>
          </td>
          <td>
            <div>${esc(m.email)}</div>
            <div style="font-size:12px; color:var(--text-muted);">${esc(m.phone || "未填手機")}${m.tel ? ` ｜ ${esc(m.tel)}` : ""}</div>
          </td>
          <td>
            <div>${esc(m.companyTitle || "未填公司抬頭")}</div>
            <div style="font-size:12px; color:var(--text-muted);">${esc(m.invoice || "三聯式雲端發票")}${m.taxId ? ` · 統編 ${esc(m.taxId)}` : ""}</div>
          </td>
          <td>
            <strong>${mOrders.length} 筆</strong>
            <div style="font-size:12px; color:var(--promo); font-weight:700;">${formatNT(spent)}</div>
          </td>
          <td>
            <button type="button" class="toggle-pill ${isAct ? "on" : "off"}" data-mem-toggle="${idx}">
              ${isAct ? "● 正常啟用" : "○ 已停用"}
            </button>
          </td>
          <td>
            <button type="button" class="btn btn-danger btn-sm" style="padding:5px 10px;" data-mem-del="${idx}">刪除</button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-mem-toggle]").forEach((b) => b.addEventListener("click", async () => {
      const m = members[+b.dataset.memToggle];
      m.active = m.active === false ? true : false;
      if (cloudMode && adminToken()) {
        await window.YHCloud.request(`/api/admin/members/${encodeURIComponent(m.id)}`, { method: "PATCH", token: adminToken(), body: { active: m.active } });
      } else {
        saveMembers(members);
      }
      renderAll();
      toast(`✓ 會員 ${m.name} 帳號已${m.active ? "啟用" : "停用"}`);
    }));
    tbody.querySelectorAll("[data-mem-del]").forEach((b) => b.addEventListener("click", async () => {
      const m = members[+b.dataset.memDel];
      if (!confirm(`確定要刪除會員「${m.name}（${m.email}）」嗎？`)) return;
      if (cloudMode && adminToken()) {
        await window.YHCloud.request(`/api/admin/members/${encodeURIComponent(m.id)}`, { method: "DELETE", token: adminToken() });
      }
      members.splice(+b.dataset.memDel, 1);
      saveMembers(members);
      renderAll();
      toast("🗑️ 已刪除會員帳號");
    }));
  }

  document.getElementById("btn-export-members-csv")?.addEventListener("click", () => {
    const members = loadMembers();
    if (!members.length) { toast("目前沒有會員資料可匯出"); return; }
    const header = ["會員編號", "姓名", "Email", "手機", "聯絡電話", "常用地址", "預設發票", "公司抬頭", "統編", "發票信箱", "狀態", "註冊時間"];
    const rows = [header.join(",")].concat(members.map((m) =>
      [m.id, m.name, m.email, m.phone || "", m.tel || "", m.address || "", m.invoice || "", m.companyTitle || "", m.taxId || "", m.invoiceEmail || "", m.active !== false ? "啟用" : "停用", m.createdAt]
        .map((v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`).join(",")
    ));
    downloadText("\uFEFF" + rows.join("\n"), `enbox-members-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
  });

  /* ------------------------------------------------------------------------
     Coupons & Store Settings
     ------------------------------------------------------------------------ */
  function renderCouponsAndSettings() {
    if (!Array.isArray(state.coupons)) state.coupons = [{ code: "ENBOX95", rate: 0.05, minSubtotal: 0, label: "全館 95 折", active: true }];
    const cRoot = document.getElementById("coupon-list-root");
    cRoot.innerHTML = state.coupons.map((cp, idx) => `
      <div class="inset-panel" style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div>
          <strong style="font-size:15px; color:var(--text-strong);">${esc(cp.code)}</strong>
          <span class="pill ok" style="margin-left:6px;">折 ${Math.round(cp.rate * 100)}%</span>
          <div style="font-size:12.5px; color:var(--text-muted); margin-top:2px;">${esc(cp.label || "")}${cp.minSubtotal > 0 ? ` · 滿 ${formatNT(cp.minSubtotal)} 可用` : " · 不限門檻"}</div>
        </div>
        <div style="display:flex; gap:6px;">
          <button type="button" class="toggle-pill ${cp.active !== false ? "on" : "off"}" data-cp-toggle="${idx}">${cp.active !== false ? "啟用中" : "已停用"}</button>
          <button type="button" class="btn btn-danger btn-sm" style="padding:4px 10px;" data-cp-del="${idx}">刪除</button>
        </div>
      </div>
    `).join("");

    cRoot.querySelectorAll("[data-cp-toggle]").forEach((b) => b.addEventListener("click", () => {
      const c = state.coupons[+b.dataset.cpToggle];
      c.active = c.active === false ? true : false;
      persistState(`✓ 優惠碼 ${c.code} 已${c.active ? "啟用" : "停用"}`);
    }));
    cRoot.querySelectorAll("[data-cp-del]").forEach((b) => b.addEventListener("click", () => {
      state.coupons.splice(+b.dataset.cpDel, 1);
      persistState("🗑️ 已刪除優惠碼");
    }));

    document.getElementById("set-free-ship").value = state.company.freeShippingThreshold ?? 2000;
    document.getElementById("set-ship-fee").value = state.company.shippingFee ?? 120;
    document.getElementById("set-company").value = state.company.zh || "";
    document.getElementById("set-taxid").value = state.company.taxId || "";
    document.getElementById("set-phone").value = state.company.phone || "";
    document.getElementById("set-hours").value = state.company.hours || "";
  }

  document.getElementById("coupon-add-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const code = document.getElementById("cp-code").value.trim().toUpperCase();
    const pct = Math.min(80, Math.max(1, Number(document.getElementById("cp-pct").value) || 5));
    const minSub = Math.max(0, Number(document.getElementById("cp-min").value) || 0);
    const label = document.getElementById("cp-label").value.trim() || `全館 ${100 - pct} 折`;
    if (!code) return;
    if (state.coupons.some((x) => x.code === code)) { alert("此優惠碼代碼已存在"); return; }
    state.coupons.push({ code, rate: pct / 100, minSubtotal: minSub, label, active: true });
    e.target.reset();
    persistState(`✓ 已新增優惠碼：${code}`);
  });

  document.getElementById("store-settings-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const phone = document.getElementById("set-phone").value.trim();
    state.company.freeShippingThreshold = Math.max(0, Number(document.getElementById("set-free-ship").value) || 0);
    state.company.shippingFee = Math.max(0, Number(document.getElementById("set-ship-fee").value) || 0);
    state.company.zh = document.getElementById("set-company").value.trim();
    state.company.taxId = document.getElementById("set-taxid").value.trim();
    state.company.phone = phone;
    state.company.phoneHref = "+886" + phone.replace(/^0/, "").replace(/[^0-9]/g, "");
    state.company.hours = document.getElementById("set-hours").value.trim();
    persistState("✓ 商店設定已儲存並同步前台");
  });

  /* ------------------------------------------------------------------------
     Catalog.js Generator, Export/Import & GitHub One-Click Cloud Publish
     ------------------------------------------------------------------------ */
  function buildCatalogJsSource() {
    const clean = cloneData(state);
    return `/* ==========================================================================
   ENBOX SELECT — Curated 3C, Home Appliances & Storage Catalog
   Published from ENBOX Admin Console (${new Date().toISOString()})
   ========================================================================== */

window.YH_STORE_DATA = ${JSON.stringify(clean, null, 2)};

/* Preserve default published catalog & hydrate live admin edits if present */
(function () {
  window.YH_STORE_DEFAULT = JSON.parse(JSON.stringify(window.YH_STORE_DATA));
  try {
    const raw = localStorage.getItem("enbox_admin_catalog_v1");
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && Array.isArray(saved.products) && Array.isArray(saved.categories)) {
      window.YH_STORE_DATA.company = Object.assign({}, window.YH_STORE_DATA.company, saved.company || {});
      window.YH_STORE_DATA.categories = saved.categories;
      window.YH_STORE_DATA.products = saved.products;
      if (Array.isArray(saved.coupons)) window.YH_STORE_DATA.coupons = saved.coupons;
    }
  } catch (_) {}
})();
`;
  }

  function downloadText(content, filename, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  document.getElementById("btn-download-catalogjs")?.addEventListener("click", () => {
    downloadText(buildCatalogJsSource(), "catalog.js", "application/javascript;charset=utf-8");
    toast("✓ 已下載最新 catalog.js");
  });

  document.getElementById("btn-export-json")?.addEventListener("click", () => {
    downloadText(JSON.stringify(state, null, 2), `enbox-catalog-backup-${new Date().toISOString().slice(0, 10)}.json`, "application/json;charset=utf-8");
    toast("✓ 已匯出商品 JSON 備份");
  });

  document.getElementById("input-import-json")?.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed.products) || !Array.isArray(parsed.categories)) throw new Error("格式不正確");
        state = parsed;
        persistState(`✓ 已匯入 ${parsed.products.length} 件商品資料`);
      } catch (err) {
        alert("JSON 匯入失敗：" + err.message);
      }
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  });

  document.getElementById("btn-reset-default")?.addEventListener("click", () => {
    if (!confirm("確定放棄目前瀏覽器本機未發布的所有修改，還原成線上正式版商品資料嗎？")) return;
    localStorage.removeItem(STORAGE_CATALOG_KEY);
    hasLocalChanges = false;
    state = cloneData(window.YH_STORE_DEFAULT);
    window.YH_STORE_DATA.company = state.company;
    window.YH_STORE_DATA.categories = state.categories;
    window.YH_STORE_DATA.products = state.products;
    window.YH_STORE_DATA.coupons = state.coupons;
    renderAll();
    toast("↺ 已還原為線上正式版本");
  });

  /* GitHub Config Persistence & Publish */
  try {
    const ghCfg = JSON.parse(localStorage.getItem(STORAGE_GH_KEY) || "{}");
    if (ghCfg.owner) document.getElementById("gh-owner").value = ghCfg.owner;
    if (ghCfg.repo) document.getElementById("gh-repo").value = ghCfg.repo;
    if (ghCfg.token) document.getElementById("gh-token").value = ghCfg.token;
  } catch (_) {}

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  document.getElementById("gh-publish-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const owner = document.getElementById("gh-owner").value.trim();
    const repo = document.getElementById("gh-repo").value.trim();
    const token = document.getElementById("gh-token").value.trim();
    const msg = document.getElementById("gh-msg").value.trim() || "Update catalog from ENBOX Admin";
    const log = document.getElementById("gh-publish-log");
    const btn = document.getElementById("btn-gh-publish");

    if (!token) {
      log.innerHTML = `<span style="color:var(--promo); font-weight:700;">請先填入具有 Contents 寫入權限的 GitHub Personal Access Token。</span>`;
      return;
    }

    localStorage.setItem(STORAGE_GH_KEY, JSON.stringify({ owner, repo, token }));
    btn.disabled = true;
    btn.textContent = "發布中，正在寫入 GitHub...";
    log.textContent = "正在讀取遠端 assets/js/catalog.js 版本...";

    try {
      const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/assets/js/catalog.js`;
      const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };

      const getRes = await fetch(apiUrl, { headers });
      if (!getRes.ok) throw new Error(`無法讀取檔案（HTTP ${getRes.status}），請確認 Token 權限與 Repo 名稱`);
      const fileInfo = await getRes.json();

      const putRes = await fetch(apiUrl, {
        method: "PUT",
        headers: Object.assign({ "Content-Type": "application/json" }, headers),
        body: JSON.stringify({
          message: msg,
          content: utf8ToBase64(buildCatalogJsSource()),
          sha: fileInfo.sha,
          branch: "main"
        })
      });
      if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(errData.message || `發布失敗（HTTP ${putRes.status}）`);
      }
      const resJson = await putRes.json();
      localStorage.removeItem(STORAGE_CATALOG_KEY);
      hasLocalChanges = false;
      window.YH_STORE_DEFAULT = cloneData(state);
      renderKPIs();
      log.innerHTML = `<span style="color:var(--ok); font-weight:700;">✓ 發布成功！Commit ${esc((resJson.commit?.sha || "").slice(0, 7))} 已推送至 main，Cloudflare 約 30 秒內自動更新全站！</span>`;
      toast("🚀 已成功發布至正式網站！");
    } catch (err) {
      log.innerHTML = `<span style="color:var(--promo); font-weight:700;">發布失敗：${esc(err.message)}</span>`;
    } finally {
      btn.disabled = false;
      btn.textContent = "🚀 立即發布至正式網站";
    }
  });

  function renderAll() {
    renderKPIs();
    renderProductsTable();
    renderCategories();
    renderOrders();
    renderMembers();
    renderCouponsAndSettings();
  }

  document.getElementById("topbar-refresh-data")?.addEventListener("click", async () => {
    await syncFromCloud();
    renderAll();
    toast(cloudMode ? "✓ 已從 Cloudflare D1 同步最新會員與訂單" : "✓ 已重新整理最新會員與訂單資料");
  });

  /* Real-time Cross-Tab Sync when members register or place orders in another tab */
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_MEMBERS_KEY || e.key === STORAGE_ORDERS_KEY || e.key === STORAGE_CATALOG_KEY) {
      if (e.key === STORAGE_CATALOG_KEY && e.newValue) {
        try { state = JSON.parse(e.newValue); hasLocalChanges = true; } catch (_) {}
      }
      renderAll();
    }
  });
  window.addEventListener("focus", async () => {
    if (sessionStorage.getItem(STORAGE_AUTH_KEY) === "1") { await syncFromCloud(); renderAll(); }
  });
  document.addEventListener("visibilitychange", async () => {
    if (!document.hidden && sessionStorage.getItem(STORAGE_AUTH_KEY) === "1") { await syncFromCloud(); renderAll(); }
  });

  document.querySelectorAll("[data-set-theme]").forEach((b) => b.addEventListener("click", () => setTheme(b.dataset.setTheme)));
  setTheme(localStorage.getItem(THEME_KEY) || "standard");
  checkLogin();
})();
