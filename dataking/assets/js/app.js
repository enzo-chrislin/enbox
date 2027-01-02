/* ==========================================================================
   藍科創新有限公司 Bluelink Innovation — Shared Interactive Runtime
   Header / Footer chrome, Particle Canvas, Scroll Reveal, Accordions, Modals
   ========================================================================== */

(function () {
  "use strict";

  const BRAND = (window.DATAKING_DATA && window.DATAKING_DATA.brand) || {
    companyZh: "藍科創新有限公司",
    companyEn: "Bluelink Innovation CO.,LTD",
    taxId: "90850853",
    email: "service@quickin.com.tw",
    hours: "週一至週五 08:30~12:00 / 13:30~18:00",
    lineUrl: "https://lin.ee/fhuFagn",
    fbUrl: "https://www.facebook.com/profile.php?id=61582860123761&locale=zh_TW",
    igUrl: "https://www.instagram.com/dataking.88/",
    ytUrl: "https://www.youtube.com/channel/UCdXszVzDyiRmec1zOI5wCEg"
  };

  const THEME_KEY = "dataking_theme_mode";

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "standard" || saved === "night") return saved;
    } catch (_) {}
    return "night";
  }

  function applyTheme(mode) {
    const valid = mode === "standard" ? "standard" : "night";
    if (valid === "standard") {
      document.documentElement.setAttribute("data-theme", "standard");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    try { localStorage.setItem(THEME_KEY, valid); } catch (_) {}
    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      const active = btn.dataset.setTheme === valid;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    const dockToggle = document.getElementById("dock-theme-btn");
    if (dockToggle) {
      dockToggle.title = valid === "standard" ? "切換至夜晚護眼模式" : "切換至一般標準模式";
      dockToggle.innerHTML = valid === "standard"
        ? '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>'
        : '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>';
    }
  }

  // Apply saved theme immediately before DOMContentLoaded to avoid flash
  applyTheme(getSavedTheme());

  function currentPage() {
    const p = (window.location.pathname.split("/").pop() || "index").replace(/\.html$/i, "");
    return p === "" ? "index" : p;
  }

  /* ------------------------------------------------------------------------
     1. Shared Header & Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  function mountHeader() {
    const host = document.getElementById("site-header-mount");
    if (!host) return;
    const cur = currentPage();
    const isActive = (f) => (cur === f.replace(/\.html$/i, "") ? "active" : "");

    host.innerHTML = `
      <div class="top-utility">
        <div class="container top-utility-inner">
          <div class="utility-meta">
            <span>服務時段：${BRAND.hours}</span>
            <a href="tel:+886-2-2999-6650">台北總部 +886-2-2999-6650</a>
            <a href="mailto:${BRAND.email}">${BRAND.email}</a>
          </div>
          <div class="utility-socials" aria-label="官方社群連結">
            <a href="${BRAND.lineUrl}" target="_blank" rel="noopener" title="LINE 官方帳號" aria-label="LINE">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>
            </a>
            <a href="${BRAND.fbUrl}" target="_blank" rel="noopener" title="Facebook 粉絲專頁" aria-label="Facebook">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M22.675 0h-21.35C.597 0 0 .597 0 1.326v21.348C0 23.403.597 24 1.326 24h11.495v-9.294H9.692V11.08h3.129V8.413c0-3.1 1.893-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.31h3.587l-.467 3.626h-3.12V24h6.116c.73 0 1.323-.597 1.323-1.326V1.326C24 .597 23.403 0 22.675 0z"/></svg>
            </a>
            <a href="${BRAND.igUrl}" target="_blank" rel="noopener" title="Instagram" aria-label="Instagram">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zm0 10.162a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
            </a>
            <a href="${BRAND.ytUrl}" target="_blank" rel="noopener" title="YouTube" aria-label="YouTube">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
            </a>
          </div>
        </div>
      </div>

      <header class="site-header" id="site-header">
        <div class="container header-inner">
          <a href="index.html" class="brand-logo" aria-label="藍科創新 DATAKING ERP 首頁">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M5 4h8.5a4.5 4.5 0 010 9H5V4z" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
                <path d="M5 13h9.5a4.5 4.5 0 010 9H5v-9z" fill="rgba(255,255,255,0.22)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-name">藍科創新有限公司</span>
              <span class="brand-sub">DATAKING ERP · BLUELINK</span>
            </span>
          </a>

          <nav class="main-nav" aria-label="主導覽選單">
            <div class="nav-item">
              <a href="index.html" class="nav-link ${isActive("index.html")}">首頁</a>
            </div>
            <div class="nav-item">
              <a href="erp-system.html" class="nav-link ${isActive("erp-system.html")}">
                ERP 系統
                <svg class="nav-caret" viewBox="0 0 20 20" fill="currentColor"><path d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"/></svg>
              </a>
              <div class="nav-dropdown mega">
                <a class="dropdown-link" href="erp-system.html#mod-order-purchase">訂單／採購管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-purchase-sales-stock">進銷存管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-account">帳款管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-bill-capital">票據資金管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-general-ledger">會計總帳管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-production">生產管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-human-resource">人力資源管理</a>
                <a class="dropdown-link" href="erp-system.html#mod-repair-order">維修單管理系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-custom-dev">客製化系統開發</a>
                <a class="dropdown-link" href="erp-system.html#mod-erp-vietnam">越南進銷存 ERP 系統</a>
                <a class="dropdown-link" href="erp-system.html#mod-eip-approval">EIP 簽核管理系統</a>
              </div>
            </div>
            <div class="nav-item">
              <a href="ecommerce-erp.html" class="nav-link ${isActive("ecommerce-erp.html")}">
                電商 ERP
                <svg class="nav-caret" viewBox="0 0 20 20" fill="currentColor"><path d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"/></svg>
              </a>
              <div class="nav-dropdown">
                <a class="dropdown-link" href="ecommerce-erp.html#tiandihui">天地匯雲地整合架構</a>
                <a class="dropdown-link" href="ecommerce-erp.html#ai-b2b">AI 雲特助—B2B 下單系統</a>
                <a class="dropdown-link" href="ecommerce-erp.html#ai-b2c">AI 雲特助—B2C 購物系統</a>
                <a class="dropdown-link" href="ecommerce-erp.html#webpos">WEB POS 多門店總部整合</a>
                <a class="dropdown-link" href="ecommerce-erp.html#einvoice">電子發票結合系統 ERP</a>
              </div>
            </div>
            <div class="nav-item">
              <a href="industries.html" class="nav-link ${isActive("industries.html")}">專案行業別</a>
            </div>
            <div class="nav-item">
              <a href="cases.html" class="nav-link ${isActive("cases.html")}">導入案例</a>
            </div>
            <div class="nav-item">
              <a href="about.html" class="nav-link ${isActive("about.html")}">關於藍科</a>
            </div>
            <div class="nav-item">
              <a href="news.html" class="nav-link ${isActive("news.html")}">
                資訊專欄
                <svg class="nav-caret" viewBox="0 0 20 20" fill="currentColor"><path d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"/></svg>
              </a>
              <div class="nav-dropdown">
                <a class="dropdown-link" href="news.html">最新消息與文章分享</a>
                <a class="dropdown-link" href="faq.html">常見 Q&A 完整指南</a>
                <a class="dropdown-link" href="cases.html">系統導入案例</a>
              </div>
            </div>
            <div class="nav-item">
              <a href="contact.html" class="nav-link ${isActive("contact.html")}">聯絡我們</a>
            </div>
          </nav>

          <div class="header-actions">
            <div class="theme-switch" role="group" aria-label="顯示模式切換">
              <button type="button" class="theme-opt" data-set-theme="standard" title="切換一般標準模式（明亮日間）">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>
                <span>標準</span>
              </button>
              <button type="button" class="theme-opt" data-set-theme="night" title="切換夜晚護眼模式（深色低眩光）">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
                <span>夜晚護眼</span>
              </button>
            </div>
            <a href="contact.html#consult-form" class="btn btn-primary btn-sm">免費評估與報價</a>
            <button class="hamburger" id="mobile-menu-btn" aria-label="開啟導覽選單" aria-expanded="false">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
            </button>
          </div>
        </div>
      </header>

      <div class="mobile-drawer-overlay" id="drawer-overlay"></div>
      <aside class="mobile-drawer" id="mobile-drawer" aria-label="行動版選單">
        <div class="mobile-drawer-head">
          <span class="brand-name">藍科 DATAKING ERP</span>
          <button class="hamburger" id="mobile-close-btn" style="display:inline-flex" aria-label="關閉選單">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <nav class="mobile-nav-list">
          <a class="mobile-nav-link ${isActive("index.html")}" href="index.html">首頁（電商 ERP）</a>
          <a class="mobile-nav-link ${isActive("erp-system.html")}" href="erp-system.html">ERP 系統（八大模組）</a>
          <a class="mobile-nav-link ${isActive("ecommerce-erp.html")}" href="ecommerce-erp.html">電商 ERP 與天地匯</a>
          <a class="mobile-nav-link ${isActive("industries.html")}" href="industries.html">專案行業別（25 大產業）</a>
          <a class="mobile-nav-link ${isActive("cases.html")}" href="cases.html">系統導入案例</a>
          <a class="mobile-nav-link ${isActive("about.html")}" href="about.html">關於藍科創新</a>
          <a class="mobile-nav-link ${isActive("news.html")}" href="news.html">最新消息與文章</a>
          <a class="mobile-nav-link ${isActive("faq.html")}" href="faq.html">常見 Q&A</a>
          <a class="mobile-nav-link ${isActive("contact.html")}" href="contact.html">聯絡我們與據點交通</a>
          <a class="mobile-nav-link ${isActive("privacy.html")}" href="privacy.html">隱私權政策</a>
        </nav>
        <div style="margin-top: 22px; display: grid; gap: 10px;">
          <div class="theme-switch" style="justify-content:center; width:100%;" role="group" aria-label="行動版顯示模式切換">
            <button type="button" class="theme-opt" style="flex:1; justify-content:center;" data-set-theme="standard">☀️ 一般標準模式</button>
            <button type="button" class="theme-opt" style="flex:1; justify-content:center;" data-set-theme="night">🌙 夜晚護眼模式</button>
          </div>
          <a href="contact.html#consult-form" class="btn btn-primary">免費評估需求與報價</a>
          <a href="${BRAND.lineUrl}" target="_blank" rel="noopener" class="btn btn-line">LINE 專人聯繫</a>
        </div>
      </aside>
    `;

    // Scroll elevation
    const header = document.getElementById("site-header");
    const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 24);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // Drawer controls
    const openBtn = document.getElementById("mobile-menu-btn");
    const closeBtn = document.getElementById("mobile-close-btn");
    const drawer = document.getElementById("mobile-drawer");
    const overlay = document.getElementById("drawer-overlay");
    const toggle = (state) => {
      drawer.classList.toggle("open", state);
      overlay.classList.toggle("open", state);
      openBtn.setAttribute("aria-expanded", String(state));
      document.body.style.overflow = state ? "hidden" : "";
    };
    openBtn && openBtn.addEventListener("click", () => toggle(true));
    closeBtn && closeBtn.addEventListener("click", () => toggle(false));
    overlay && overlay.addEventListener("click", () => toggle(false));
  }

  /* ------------------------------------------------------------------------
     2. Shared Multi-Office Footer & Floating Quick-Action Dock
     ------------------------------------------------------------------------ */
  function mountFooter() {
    const host = document.getElementById("site-footer-mount");
    if (!host) return;

    host.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-offices-grid">
            <div class="office-card">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:16px; flex-wrap:wrap; margin-bottom:20px;">
                <div>
                  <span class="eyebrow-pill" style="margin-bottom:10px;">TAIPEI HQ · 台北總部</span>
                  <h3 style="font-size:20px; font-weight:700; color:var(--text-strong);">藍科創新有限公司</h3>
                  <p style="font-size:13.5px; color:var(--text-muted); margin-top:4px;">新北市三重區重新路五段 609 巷 12 號 6F-17（湯城園區）</p>
                  <p style="font-size:13.5px; color:var(--text-secondary); margin-top:6px;">
                    TEL <a href="tel:+886-2-2999-6650" style="color:var(--cyan-bright);">+886-2-2999-6650</a> &nbsp;｜&nbsp; FAX +886-2-2999-6099
                  </p>
                </div>
                <a class="btn btn-metallic btn-sm" href="https://www.google.com/maps/search/?api=1&query=%E6%96%B0%E5%8C%97%E5%B8%82%E4%B8%89%E9%87%8D%E5%8D%80%E9%87%8D%E6%96%B0%E8%B7%AF%E4%BA%94%E6%AE%B5609%E5%B7%B712%E8%99%9F" target="_blank" rel="noopener">
                  在 Google 地圖開啟 →
                </a>
              </div>
              <div class="office-list" style="padding-top:18px; border-top:1px solid var(--border-subtle);">
                <div class="office-item">
                  <h4>台中分公司</h4>
                  <p>台中市西屯區台灣大道三段 96 號 9F-1<br>TEL +886-4-2312-5656<br>FAX +886-4-2312-5808</p>
                </div>
                <div class="office-item">
                  <h4>高雄分公司</h4>
                  <p>高雄市苓雅區光華一路 206 號 16 樓<br>TEL +886-7-2220221</p>
                </div>
                <div class="office-item">
                  <h4>越南胡志明分公司 <span class="lang-badge">中越語服務</span></h4>
                  <p>TEL +84-28-3962-6868</p>
                </div>
                <div class="office-item">
                  <h4>越南河內分公司 <span class="lang-badge">中越語服務</span></h4>
                  <p>TEL +84-24-3678-1166</p>
                </div>
              </div>
            </div>

            <div class="office-card" style="display:flex; flex-direction:column; justify-content:space-between; gap:20px;">
              <div>
                <span class="eyebrow-pill emerald" style="margin-bottom:12px;">DIRECT SUPPORT · 專人支援</span>
                <h3 style="font-size:20px; font-weight:700; color:var(--text-strong); margin-bottom:12px;">與藍科顧問團隊聯繫</h3>
                <p style="font-size:14px; color:var(--text-secondary); margin-bottom:14px;">
                  服務時段：${BRAND.hours}<br>
                  官方信箱：<a href="mailto:${BRAND.email}" style="color:var(--cyan-bright);">${BRAND.email}</a>
                </p>
                <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:14px;">
                  <a href="${BRAND.lineUrl}" target="_blank" rel="noopener" class="btn btn-line btn-sm">LINE 官方帳號對話</a>
                  <a href="${BRAND.fbUrl}" target="_blank" rel="noopener" class="btn btn-metallic btn-sm">Facebook 粉專</a>
                  <a href="${BRAND.igUrl}" target="_blank" rel="noopener" class="btn btn-metallic btn-sm">Instagram</a>
                  <a href="${BRAND.ytUrl}" target="_blank" rel="noopener" class="btn btn-metallic btn-sm">YouTube 頻道</a>
                </div>
              </div>

              <div style="padding-top:18px; border-top:1px solid var(--border-subtle); display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:13.5px; color:var(--text-muted);">
                <a href="erp-system.html">→ DATAKING ERP 八大模組</a>
                <a href="ecommerce-erp.html">→ 電商 ERP 與天地匯</a>
                <a href="industries.html">→ 25 大專案行業別</a>
                <a href="cases.html">→ 客戶導入實戰案例</a>
                <a href="faq.html">→ ERP 常見 Q&A</a>
                <a href="contact.html">→ 北中南據點交通指南</a>
              </div>
            </div>
          </div>

          <div class="footer-bottom">
            <div>
              © 2026 ${BRAND.companyZh}（${BRAND.companyEn}）All Rights Reserved. &nbsp;｜&nbsp; 統一編號：${BRAND.taxId}
            </div>
            <div class="footer-links">
              <a href="about.html">關於藍科</a>
              <a href="news.html">最新消息</a>
              <a href="privacy.html">隱私權政策</a>
              <a href="contact.html">聯絡我們</a>
            </div>
          </div>
        </div>
      </footer>

      <div class="floating-dock" aria-label="快捷功能">
        <button type="button" class="dock-btn" id="dock-theme-btn" title="切換標準／夜晚護眼模式" aria-label="切換顯示模式"></button>
        <a href="${BRAND.lineUrl}" target="_blank" rel="noopener" class="dock-btn line" title="開啟 LINE 官方帳號對話" aria-label="LINE 官方帳號">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.63 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63h2.386c.346 0 .627.285.627.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.63-.63.346 0 .628.285.628.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.282.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>
        </a>
        <a href="contact.html#consult-form" class="dock-btn" title="預約諮詢評估" aria-label="預約諮詢評估">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
        </a>
        <button type="button" class="dock-btn" id="scroll-top-btn" title="回到頂部" aria-label="回到頂部">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
        </button>
      </div>
    `;

    const topBtn = document.getElementById("scroll-top-btn");
    topBtn && topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
    });
    const dockThemeBtn = document.getElementById("dock-theme-btn");
    dockThemeBtn && dockThemeBtn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "standard" ? "night" : "standard";
      applyTheme(next);
    });
    applyTheme(getSavedTheme());
  }

  /* ------------------------------------------------------------------------
     3. Interactive Micro-Particle Mesh Background for Hero
     ------------------------------------------------------------------------ */
  function initHeroParticles() {
    const canvas = document.getElementById("hero-particles");
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, pts = [];

    function resize() {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
      const count = Math.min(54, Math.max(22, Math.floor((w * h) / 24000)));
      pts = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.36,
        vy: (Math.random() - 0.5) * 0.36,
        r: Math.random() * 1.8 + 0.8
      }));
    }

    function tick() {
      const isStandard = document.documentElement.getAttribute("data-theme") === "standard";
      const dotColor = isStandard ? "rgba(2, 132, 199, 0.34)" : "rgba(125, 211, 252, 0.55)";
      const lineBase = isStandard ? "37, 99, 235" : "56, 189, 248";
      const lineAlpha = isStandard ? 0.14 : 0.2;

      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;

        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fillStyle = dotColor;
        ctx.fill();

        for (let j = i + 1; j < pts.length; j++) {
          const b = pts[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${lineBase}, ${(1 - dist / 135) * lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(tick);
    }

    resize();
    window.addEventListener("resize", resize);
    tick();
  }

  /* ------------------------------------------------------------------------
     4. Scroll Reveal & FAQ Accordions
     ------------------------------------------------------------------------ */
  function initReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("visible"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("visible");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );
    els.forEach((el) => io.observe(el));
  }

  window.bindFaqAccordions = function (root) {
    const scope = root || document;
    scope.querySelectorAll(".faq-item").forEach((item) => {
      const btn = item.querySelector(".faq-q");
      const panel = item.querySelector(".faq-a");
      if (!btn || !panel || btn.dataset.bound) return;
      btn.dataset.bound = "1";
      if (item.classList.contains("open")) {
        panel.style.maxHeight = panel.scrollHeight + "px";
      }
      btn.addEventListener("click", () => {
        const willOpen = !item.classList.contains("open");
        item.classList.toggle("open", willOpen);
        panel.style.maxHeight = willOpen ? panel.scrollHeight + "px" : "0px";
      });
    });
  };

  /* ------------------------------------------------------------------------
     5. Consultation Form Submission Handler (Modal + LINE/Email Handoff)
     ------------------------------------------------------------------------ */
  function initConsultForms() {
    document.querySelectorAll("form[data-consult-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const company = (fd.get("company") || "").trim();
        const name = (fd.get("name") || "").trim();
        const email = (fd.get("email") || "").trim();
        const phone = (fd.get("phone") || "").trim();
        const subject = (fd.get("subject") || "DATAKING ERP 需求評估與報價").trim();
        const platforms = fd.getAll("platforms");
        const problems = fd.getAll("problems");
        const note = (fd.get("note") || "").trim();

        const lines = [
          `【藍科 DATAKING ERP 線上評估單】`,
          company ? `公司／商店名稱：${company}` : null,
          `聯絡人：${name}`,
          `電話：${phone}`,
          `Email：${email}`,
          platforms.length ? `目前經營平台：${platforms.join("、")}` : null,
          problems.length ? `最想改善項目：${problems.join("、")}` : null,
          note ? `補充需求：${note}` : null
        ].filter(Boolean);

        const summaryText = lines.join("\n");
        const mailto = `mailto:${BRAND.email}?subject=${encodeURIComponent(subject + " - " + (company || name))}&body=${encodeURIComponent(summaryText)}`;

        showConsultModal(summaryText, mailto);
        form.reset();
      });
    });
  }

  function showConsultModal(summaryText, mailto) {
    let modal = document.getElementById("consult-result-modal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "consult-result-modal";
      modal.className = "modal-backdrop";
      document.body.appendChild(modal);
    }

    modal.innerHTML = `
      <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="consult-modal-title">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">
          <span class="eyebrow-pill emerald"><span class="pulse-dot"></span> 需求單已整理完成</span>
          <button type="button" class="btn btn-metallic btn-sm" id="close-consult-modal">關閉</button>
        </div>
        <h3 id="consult-modal-title" style="font-size:22px; font-weight:700; margin-bottom:10px;">感謝您的填寫！</h3>
        <p style="font-size:14.5px; color:var(--text-secondary); margin-bottom:18px;">
          我們已為您彙整評估摘要。請選擇以下任一方式立即傳送給藍科顧問團隊，專人將於服務時段（週一至週五 08:30–18:00）優先回覆：
        </p>
        <pre style="background:var(--surface-inset); border:1px solid var(--border-subtle); border-radius:12px; padding:16px; font-size:13px; color:var(--text-secondary); white-space:pre-wrap; line-height:1.7; margin-bottom:20px;">${summaryText.replace(/</g, "&lt;")}</pre>
        <div style="display:flex; flex-wrap:wrap; gap:10px;">
          <button type="button" class="btn btn-line" id="copy-and-line">複製摘要並開啟 LINE 傳送</button>
          <a href="${mailto}" class="btn btn-primary">使用 Email 直接寄送</a>
        </div>
      </div>
    `;

    modal.classList.add("open");
    const close = () => modal.classList.remove("open");
    document.getElementById("close-consult-modal").addEventListener("click", close);
    modal.addEventListener("click", (ev) => { if (ev.target === modal) close(); });
    document.getElementById("copy-and-line").addEventListener("click", () => {
      if (navigator.clipboard) navigator.clipboard.writeText(summaryText).catch(() => {});
      window.open(BRAND.lineUrl, "_blank", "noopener");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    mountHeader();
    mountFooter();
    initHeroParticles();
    initReveal();
    window.bindFaqAccordions();
    initConsultForms();
  });
})();
