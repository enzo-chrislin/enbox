/* ==========================================================================
   研弘科技有限公司 Yanhong Technology Co., Ltd.
   Shared Chrome, Dual Theme Switcher (標準模式 / 夜晚護眼), Particles & Forms
   ========================================================================== */

(function () {
  "use strict";

  const CO = (window.YANHONG_DATA && window.YANHONG_DATA.company) || {
    zh: "研弘科技有限公司",
    en: "YANHONG TECHNOLOGY CO., LTD.",
    taxId: "53709566",
    contactPerson: "陳伯川",
    phone: "0930-333-089",
    phoneHref: "+886930333089",
    address: "新北市蘆洲區長樂路 85 號",
    hours: "週一至週五 09:00 ~ 18:00",
    mapUrl: "https://www.google.com/maps/search/?api=1&query=%E6%96%B0%E5%8C%97%E5%B8%82%E8%98%86%E6%B4%B2%E5%8D%80%E9%95%B7%E6%A8%82%E8%B7%AF85%E8%99%9F"
  };

  const THEME_KEY = "yanhong_theme_mode";

  function getSavedTheme() {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "standard" || saved === "night") return saved;
    } catch (_) {}
    return "standard";
  }

  function applyTheme(mode) {
    const valid = mode === "night" ? "night" : "standard";
    if (valid === "night") {
      document.documentElement.setAttribute("data-theme", "night");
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
      dockToggle.title = valid === "night" ? "切換至一般標準模式（明亮日間）" : "切換至夜晚護眼模式（深色低眩光）";
      dockToggle.innerHTML = valid === "night"
        ? '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        : '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>';
    }
  }

  applyTheme(getSavedTheme());

  function currentPage() {
    const p = (window.location.pathname.split("/").pop() || "index").replace(/\.html$/i, "");
    return p === "" ? "index" : p;
  }

  function mountHeader() {
    const host = document.getElementById("site-header-mount");
    if (!host) return;
    const cur = currentPage();
    const isActive = (f) => (cur === f.replace(/\.html$/i, "") ? "active" : "");

    host.innerHTML = `
      <div class="top-strip">
        <div class="container top-strip-inner">
          <div style="display:flex; gap:18px; flex-wrap:wrap;">
            <span>會議系統建置 ・ 機房弱電工程 ・ 智慧監控門禁</span>
            <span>統一編號：${CO.taxId}</span>
          </div>
          <div style="display:flex; gap:18px; flex-wrap:wrap;">
            <a href="tel:${CO.phoneHref}">專案專線：${CO.phone}（${CO.contactPerson}）</a>
            <a href="${CO.mapUrl}" target="_blank" rel="noopener">${CO.address}</a>
          </div>
        </div>
      </div>

      <header class="site-header" id="site-header">
        <div class="container header-inner">
          <a href="index.html" class="brand-logo" aria-label="研弘科技有限公司首頁">
            <span class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="4" width="18" height="6" rx="1.8" stroke="#fff" stroke-width="2"/>
                <rect x="3" y="14" width="18" height="6" rx="1.8" stroke="#fff" stroke-width="2"/>
                <circle cx="7.5" cy="7" r="1.2" fill="#6ee7b7"/>
                <circle cx="7.5" cy="17" r="1.2" fill="#7dd3fc"/>
                <line x1="12" y1="7" x2="17.5" y2="7" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
                <line x1="12" y1="17" x2="17.5" y2="17" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>
              </svg>
            </span>
            <span class="brand-text">
              <span class="brand-name">研弘科技有限公司</span>
              <span class="brand-sub">AV · ELV · SERVER ROOM</span>
            </span>
          </a>

          <nav class="main-nav" aria-label="主導覽選單">
            <a href="index.html" class="nav-link ${isActive("index.html")}">首頁</a>
            <a href="solutions.html" class="nav-link ${isActive("solutions.html")}">核心系統建置</a>
            <a href="projects.html" class="nav-link ${isActive("projects.html")}">場域工程實務</a>
            <a href="process.html" class="nav-link ${isActive("process.html")}">施工與驗收標準</a>
            <a href="about.html" class="nav-link ${isActive("about.html")}">關於研弘</a>
            <a href="contact.html" class="nav-link ${isActive("contact.html")}">聯絡與場勘</a>
          </nav>

          <div class="header-actions">
            <div class="theme-switch" role="group" aria-label="網頁顯示模式切換">
              <button type="button" class="theme-opt" data-set-theme="standard" title="一般標準模式（明亮日間）">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>
                <span>標準</span>
              </button>
              <button type="button" class="theme-opt" data-set-theme="night" title="夜晚護眼模式（深色低眩光）">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
                <span>夜晚護眼</span>
              </button>
            </div>
            <a href="contact.html#survey-form" class="btn btn-primary btn-sm">預約免費場勘</a>
            <button class="hamburger" id="mobile-menu-btn" aria-label="開啟選單" aria-expanded="false">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
          </div>
        </div>
      </header>

      <div class="mobile-overlay" id="drawer-overlay"></div>
      <aside class="mobile-drawer" id="mobile-drawer" aria-label="行動版導覽">
        <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:14px; border-bottom:1px solid var(--border-subtle);">
          <span class="brand-name">研弘科技有限公司</span>
          <button class="hamburger" id="mobile-close-btn" style="display:inline-flex" aria-label="關閉選單">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <nav class="mobile-nav-list">
          <a class="mobile-nav-link ${isActive("index.html")}" href="index.html">首頁</a>
          <a class="mobile-nav-link ${isActive("solutions.html")}" href="solutions.html">核心系統建置（四大工程）</a>
          <a class="mobile-nav-link ${isActive("projects.html")}" href="projects.html">場域工程實務</a>
          <a class="mobile-nav-link ${isActive("process.html")}" href="process.html">施工與驗收標準</a>
          <a class="mobile-nav-link ${isActive("about.html")}" href="about.html">關於研弘科技</a>
          <a class="mobile-nav-link ${isActive("contact.html")}" href="contact.html">聯絡我們與免費場勘</a>
          <a class="mobile-nav-link ${isActive("privacy.html")}" href="privacy.html">隱私權政策</a>
        </nav>
        <div style="margin-top:22px; display:grid; gap:10px;">
          <div class="theme-switch" style="width:100%;" role="group" aria-label="行動版模式切換">
            <button type="button" class="theme-opt" style="flex:1; justify-content:center;" data-set-theme="standard">☀️ 標準模式</button>
            <button type="button" class="theme-opt" style="flex:1; justify-content:center;" data-set-theme="night">🌙 夜晚護眼</button>
          </div>
          <a href="contact.html#survey-form" class="btn btn-primary">預約免費現場勘查</a>
          <a href="tel:${CO.phoneHref}" class="btn btn-signal">直撥專線 ${CO.phone}</a>
        </div>
      </aside>
    `;

    const header = document.getElementById("site-header");
    const onScroll = () => header && header.classList.toggle("scrolled", window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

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

  function mountFooter() {
    const host = document.getElementById("site-footer-mount");
    if (!host) return;

    host.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-box">
              <span class="badge-pill" style="margin-bottom:12px;">YANHONG TECH · 工程系統整合</span>
              <h3 style="font-size:20px; font-weight:800; color:var(--text-strong); margin-bottom:8px;">${CO.zh}</h3>
              <p style="font-size:14px; color:var(--text-secondary); margin-bottom:14px;">
                專注企業智慧會議系統建置、客戶端機房弱電結構化佈線、高清監控門禁安防與網路電話系統整合，提供從現場勘查、圖面設計、標準施工到長期維運的一條龍工程服務。
              </p>
              <p style="font-size:13.5px; color:var(--text-muted);">統一編號：${CO.taxId}</p>
            </div>

            <div class="footer-box">
              <h3 style="font-size:17px; font-weight:800; color:var(--text-strong); margin-bottom:14px;">核心服務導覽</h3>
              <div style="display:grid; gap:10px; font-size:14px; color:var(--text-secondary);">
                <a href="solutions.html#sys-conferencing">→ 智慧視訊會議系統建置</a>
                <a href="solutions.html#sys-server-elv">→ 客戶端機房與弱電工程</a>
                <a href="solutions.html#sys-surveillance">→ 智慧監控與門禁安防系統</a>
                <a href="solutions.html#sys-voip-comm">→ 企業網路電話 IP PBX</a>
                <a href="projects.html">→ 各類場域工程實務</a>
                <a href="process.html">→ 施工流程與驗收檢核標準</a>
              </div>
            </div>

            <div class="footer-box">
              <h3 style="font-size:17px; font-weight:800; color:var(--text-strong); margin-bottom:14px;">聯絡與場勘預約</h3>
              <p style="font-size:14px; color:var(--text-secondary); line-height:1.85;">
                專案聯繫：<strong style="color:var(--text-strong);">${CO.contactPerson}</strong><br>
                聯絡電話：<a href="tel:${CO.phoneHref}" style="color:var(--accent); font-weight:700;">${CO.phone}</a><br>
                公司地址：<a href="${CO.mapUrl}" target="_blank" rel="noopener" style="color:var(--accent);">${CO.address}</a><br>
                服務時間：${CO.hours}
              </p>
              <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:16px;">
                <a href="contact.html#survey-form" class="btn btn-primary btn-sm">線上預約場勘</a>
                <a href="tel:${CO.phoneHref}" class="btn btn-signal btn-sm">立即致電洽詢</a>
              </div>
            </div>
          </div>

          <div class="footer-bottom">
            <div>© 2026 ${CO.zh}（${CO.en}）All Rights Reserved. ｜ 統一編號：${CO.taxId}</div>
            <div class="footer-links">
              <a href="about.html">關於研弘</a>
              <a href="process.html">施工標準</a>
              <a href="privacy.html">隱私權政策</a>
              <a href="contact.html">聯絡我們</a>
            </div>
          </div>
        </div>
      </footer>

      <div class="floating-dock" aria-label="快捷功能">
        <button type="button" class="dock-btn" id="dock-theme-btn" aria-label="切換標準或夜晚護眼模式"></button>
        <a href="tel:${CO.phoneHref}" class="dock-btn call" title="直撥專案專線 ${CO.phone}" aria-label="致電研弘科技">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/></svg>
        </a>
        <button type="button" class="dock-btn" id="scroll-top-btn" title="回到頂部" aria-label="回到頂部">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
        </button>
      </div>
    `;

    document.getElementById("scroll-top-btn")?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
    });
    document.getElementById("dock-theme-btn")?.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "night" ? "standard" : "night";
      applyTheme(next);
    });
    applyTheme(getSavedTheme());
  }

  function initHeroCanvas() {
    const canvas = document.getElementById("hero-canvas");
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, nodes = [];

    function resize() {
      w = canvas.width = canvas.offsetWidth;
      h = canvas.height = canvas.offsetHeight;
      const count = Math.min(46, Math.max(20, Math.floor((w * h) / 26000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.8 + 0.9
      }));
    }

    function draw() {
      const isNight = document.documentElement.getAttribute("data-theme") === "night";
      const dot = isNight ? "rgba(56, 189, 248, 0.48)" : "rgba(3, 105, 161, 0.28)";
      const lineRgb = isNight ? "56, 189, 248" : "3, 105, 161";
      const lineAlpha = isNight ? 0.16 : 0.11;

      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > w) a.vx *= -1;
        if (a.y < 0 || a.y > h) a.vy *= -1;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fillStyle = dot;
        ctx.fill();
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 130) {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${lineRgb}, ${(1 - d / 130) * lineAlpha})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener("resize", resize);
    draw();
  }

  function initReveal() {
    const els = document.querySelectorAll(".reveal");
    if (!els.length) return;
    if (!("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("visible"));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("visible");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    els.forEach((e) => io.observe(e));
  }

  window.bindFaqAccordions = function (root) {
    (root || document).querySelectorAll(".faq-item").forEach((item) => {
      const btn = item.querySelector(".faq-q");
      const panel = item.querySelector(".faq-a");
      if (!btn || !panel || btn.dataset.bound) return;
      btn.dataset.bound = "1";
      if (item.classList.contains("open")) panel.style.maxHeight = panel.scrollHeight + "px";
      btn.addEventListener("click", () => {
        const open = !item.classList.contains("open");
        item.classList.toggle("open", open);
        panel.style.maxHeight = open ? panel.scrollHeight + "px" : "0px";
      });
    });
  };

  function initSurveyForms() {
    document.querySelectorAll("form[data-survey-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const company = (fd.get("company") || "").trim();
        const name = (fd.get("name") || "").trim();
        const phone = (fd.get("phone") || "").trim();
        const location = (fd.get("location") || "").trim();
        const services = fd.getAll("services");
        const timeline = (fd.get("timeline") || "").trim();
        const note = (fd.get("note") || "").trim();

        const summary = [
          "【研弘科技有限公司 工程場勘與估價需求單】",
          company ? `公司／單位名稱：${company}` : null,
          `聯絡人：${name}`,
          `聯絡電話：${phone}`,
          location ? `施工地點／區域：${location}` : null,
          services.length ? `建置項目：${services.join("、")}` : null,
          timeline ? `預計時程：${timeline}` : null,
          note ? `需求說明：${note}` : null
        ].filter(Boolean).join("\n");

        let modal = document.getElementById("survey-modal");
        if (!modal) {
          modal = document.createElement("div");
          modal.id = "survey-modal";
          modal.className = "modal-backdrop";
          document.body.appendChild(modal);
        }

        modal.innerHTML = `
          <div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="survey-modal-title">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
              <span class="badge-pill signal"><span class="live-dot"></span> 場勘需求摘要已建立</span>
              <button type="button" class="btn btn-outline btn-sm" id="close-survey-modal">關閉</button>
            </div>
            <h3 id="survey-modal-title" style="font-size:22px; font-weight:800; color:var(--text-strong); margin-bottom:8px;">感謝您的預約！</h3>
            <p style="font-size:14.5px; color:var(--text-secondary); margin-bottom:16px;">
              我們已替您整理好本次場勘需求摘要。您可以一鍵複製摘要並直接致電研弘專案窗口 <strong style="color:var(--text-strong);">${CO.contactPerson}（${CO.phone}）</strong> 加速安排勘場：
            </p>
            <pre style="background:var(--surface-inset); border:1px solid var(--border-subtle); border-radius:12px; padding:16px; font-size:13px; color:var(--text-secondary); white-space:pre-wrap; line-height:1.75; margin-bottom:20px;">${summary.replace(/</g, "&lt;")}</pre>
            <div style="display:flex; flex-wrap:wrap; gap:10px;">
              <button type="button" class="btn btn-primary" id="copy-survey-btn">複製需求摘要</button>
              <a href="tel:${CO.phoneHref}" class="btn btn-signal">直撥專線 ${CO.phone}</a>
            </div>
          </div>
        `;

        modal.classList.add("open");
        const close = () => modal.classList.remove("open");
        document.getElementById("close-survey-modal").addEventListener("click", close);
        modal.addEventListener("click", (ev) => { if (ev.target === modal) close(); });
        document.getElementById("copy-survey-btn").addEventListener("click", (ev) => {
          if (navigator.clipboard) navigator.clipboard.writeText(summary).catch(() => {});
          ev.currentTarget.textContent = "✓ 已複製到剪貼簿";
        });
        form.reset();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    mountHeader();
    mountFooter();
    initHeroCanvas();
    initReveal();
    window.bindFaqAccordions();
    initSurveyForms();
  });
})();
