/* ==========================================================================
   ENBOX SELECT — Cloudflare Workers + D1 Cloud Backend API
   Handles Members (Auth/Profile/Wishlist), Orders, Catalog & Admin Console
   ========================================================================== */

const DEFAULT_ADMIN_PASS = "enbox83440172";
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function bytesToHex(bytes) {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex) {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return arr;
}

function b64urlEncode(bytes) {
  let bin = "";
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(str) {
  const pad = str.length % 4 ? "=".repeat(4 - (str.length % 4)) : "";
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function hashPassword(password, saltHex) {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return { hash: bytesToHex(new Uint8Array(bits)), salt: bytesToHex(salt) };
}

async function verifyPassword(password, expectedHash, saltHex) {
  const { hash } = await hashPassword(password, saltHex);
  return timingSafeEqual(hexToBytes(hash), hexToBytes(expectedHash));
}

async function getSigningSecret(db, env) {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  const row = await db.prepare("SELECT value_json FROM kv_store WHERE key = 'jwt_secret'").first();
  if (row && row.value_json) return JSON.parse(row.value_json);
  const secret = bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare("INSERT OR IGNORE INTO kv_store (key, value_json, updated_at) VALUES ('jwt_secret', ?, ?)")
    .bind(JSON.stringify(secret), new Date().toISOString()).run();
  const reread = await db.prepare("SELECT value_json FROM kv_store WHERE key = 'jwt_secret'").first();
  return reread ? JSON.parse(reread.value_json) : secret;
}

async function signToken(payload, secret) {
  const data = b64urlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return `${data}.${b64urlEncode(new Uint8Array(sig))}`;
}

async function verifyToken(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
  let provided;
  try { provided = b64urlDecode(sig); } catch (_) { return null; }
  if (!timingSafeEqual(expected, provided)) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(data)));
    if (payload.exp && Date.now() > payload.exp) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

function getBearer(request) {
  const h = request.headers.get("Authorization") || "";
  return h.startsWith("Bearer ") ? h.slice(7).trim() : "";
}

async function readJson(request) {
  try { return await request.json(); } catch (_) { return {}; }
}

async function ensureSchema(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      phone TEXT DEFAULT '',
      tel TEXT DEFAULT '',
      address TEXT DEFAULT '',
      company_title TEXT DEFAULT '',
      tax_id TEXT DEFAULT '',
      invoice TEXT DEFAULT '三聯式雲端發票',
      invoice_email TEXT DEFAULT '',
      pass_hash TEXT NOT NULL,
      pass_salt TEXT NOT NULL,
      wishlist_json TEXT DEFAULT '[]',
      active INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS orders (
      order_no TEXT PRIMARY KEY,
      member_email TEXT DEFAULT '',
      member_id TEXT DEFAULT '',
      status TEXT DEFAULT '待確認',
      customer_name TEXT DEFAULT '',
      phone TEXT DEFAULT '',
      tel TEXT DEFAULT '',
      address TEXT DEFAULT '',
      invoice TEXT DEFAULT '三聯式雲端發票',
      company_title TEXT DEFAULT '',
      tax_id TEXT DEFAULT '',
      invoice_email TEXT DEFAULT '',
      payment TEXT DEFAULT '',
      coupon TEXT DEFAULT '',
      subtotal INTEGER DEFAULT 0,
      discount INTEGER DEFAULT 0,
      shipping INTEGER DEFAULT 0,
      total INTEGER DEFAULT 0,
      items_json TEXT DEFAULT '[]',
      paid_at TEXT DEFAULT '',
      shipped_at TEXT DEFAULT '',
      completed_at TEXT DEFAULT '',
      tracking_no TEXT DEFAULT '',
      invoice_status TEXT DEFAULT '未開立',
      invoice_no TEXT DEFAULT '',
      invoiced_at TEXT DEFAULT '',
      updated_at TEXT DEFAULT '',
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS kv_store (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`)
  ]);

  /* Safe live migration for existing D1 orders table */
  const colsRes = await db.prepare("PRAGMA table_info(orders)").all();
  const existingCols = new Set((colsRes.results || []).map((c) => c.name));
  const addCols = [
    ["paid_at", "TEXT DEFAULT ''"],
    ["shipped_at", "TEXT DEFAULT ''"],
    ["completed_at", "TEXT DEFAULT ''"],
    ["tracking_no", "TEXT DEFAULT ''"],
    ["invoice_status", "TEXT DEFAULT '未開立'"],
    ["invoice_no", "TEXT DEFAULT ''"],
    ["invoiced_at", "TEXT DEFAULT ''"],
    ["updated_at", "TEXT DEFAULT ''"]
  ];
  for (const [colName, colDef] of addCols) {
    if (!existingCols.has(colName)) {
      await db.prepare(`ALTER TABLE orders ADD COLUMN ${colName} ${colDef}`).run();
    }
  }
}

function mapMember(row) {
  if (!row) return null;
  let wishlist = [];
  try { wishlist = JSON.parse(row.wishlist_json || "[]"); } catch (_) {}
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone || "",
    tel: row.tel || "",
    address: row.address || "",
    companyTitle: row.company_title || "",
    taxId: row.tax_id || "",
    invoice: row.invoice || "三聯式雲端發票",
    invoiceEmail: row.invoice_email || row.email,
    wishlist,
    active: row.active !== 0,
    createdAt: row.created_at
  };
}

function mapOrder(row) {
  let items = [];
  try { items = JSON.parse(row.items_json || "[]"); } catch (_) {}
  return {
    orderNo: row.order_no,
    memberEmail: row.member_email || "",
    memberId: row.member_id || "",
    status: row.status || "待確認",
    customerName: row.customer_name || "",
    phone: row.phone || "",
    tel: row.tel || "",
    address: row.address || "",
    invoice: row.invoice || "三聯式雲端發票",
    companyTitle: row.company_title || "",
    taxId: row.tax_id || "",
    invoiceEmail: row.invoice_email || "",
    payment: row.payment || "",
    coupon: row.coupon || "",
    subtotal: Number(row.subtotal || 0),
    discount: Number(row.discount || 0),
    shipping: Number(row.shipping || 0),
    total: Number(row.total || 0),
    items,
    paidAt: row.paid_at || "",
    shippedAt: row.shipped_at || "",
    completedAt: row.completed_at || "",
    trackingNo: row.tracking_no || "",
    invoiceStatus: row.invoice_status || "未開立",
    invoiceNo: row.invoice_no || "",
    invoicedAt: row.invoiced_at || "",
    updatedAt: row.updated_at || "",
    createdAt: row.created_at
  };
}

async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;

  if (path === "/api/health") {
    return json({ ok: true, cloud: Boolean(env.DB), service: "enbox-api" });
  }

  if (!env.DB) {
    return json({ ok: false, cloud: false, error: "尚未綁定 Cloudflare D1 資料庫（變數名稱需設為 DB）" }, 503);
  }

  const db = env.DB;
  await ensureSchema(db);
  const secret = await getSigningSecret(db, env);

  /* --- Public Catalog --- */
  if (path === "/api/catalog" && method === "GET") {
    const row = await db.prepare("SELECT value_json, updated_at FROM kv_store WHERE key = 'catalog'").first();
    return json({ ok: true, catalog: row ? JSON.parse(row.value_json) : null, updatedAt: row ? row.updated_at : null });
  }

  /* --- Member Auth & Profile --- */
  if (path === "/api/members/register" && method === "POST") {
    const b = await readJson(request);
    const email = String(b.email || "").trim().toLowerCase();
    const name = String(b.name || "").trim();
    const password = String(b.password || "");
    if (!name || !email || password.length < 6) {
      return json({ ok: false, error: "請完整填寫姓名、Email 與至少 6 碼密碼" }, 400);
    }
    const existing = await db.prepare("SELECT id FROM members WHERE email = ?").bind(email).first();
    if (existing) {
      return json({ ok: false, error: "此 Email 已註冊過會員，請直接登入" }, 409);
    }
    const { hash, salt } = await hashPassword(password);
    const id = "MB" + crypto.randomUUID().replace(/-/g, "").slice(0, 7).toUpperCase();
    const createdAt = new Date().toISOString();
    const invoiceEmail = String(b.invoiceEmail || email).trim();
    await db.prepare(
      `INSERT INTO members (id, email, name, phone, tel, address, company_title, tax_id, invoice, invoice_email, pass_hash, pass_salt, wishlist_json, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', 1, ?)`
    ).bind(
      id, email, name,
      String(b.phone || "").trim(),
      String(b.tel || "").trim(),
      String(b.address || "").trim(),
      String(b.companyTitle || "").trim(),
      String(b.taxId || "").trim(),
      String(b.invoice || "三聯式雲端發票").trim(),
      invoiceEmail, hash, salt, createdAt
    ).run();

    const row = await db.prepare("SELECT * FROM members WHERE id = ?").bind(id).first();
    const member = mapMember(row);
    const token = await signToken({ role: "member", id: member.id, email: member.email, exp: Date.now() + 7 * 86400 * 1000 }, secret);
    console.log(JSON.stringify({ event: "member_registered", id: member.id }));
    return json({ ok: true, token, member }, 201);
  }

  if (path === "/api/members/login" && method === "POST") {
    const b = await readJson(request);
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");
    const row = await db.prepare("SELECT * FROM members WHERE email = ?").bind(email).first();
    if (!row) return json({ ok: false, error: "查無此 Email 會員帳號，請先註冊" }, 401);
    if (row.active === 0) return json({ ok: false, error: "此帳號目前已停用，請聯繫客服 02-27202377" }, 403);
    const valid = await verifyPassword(password, row.pass_hash, row.pass_salt);
    if (!valid) return json({ ok: false, error: "密碼不正確，請重新輸入" }, 401);
    const member = mapMember(row);
    const token = await signToken({ role: "member", id: member.id, email: member.email, exp: Date.now() + 7 * 86400 * 1000 }, secret);
    return json({ ok: true, token, member });
  }

  if (path === "/api/members/me" || path === "/api/members/wishlist" || path === "/api/members/password" || path === "/api/members/orders") {
    const auth = await verifyToken(getBearer(request), secret);
    if (!auth || auth.role !== "member") return json({ ok: false, error: "請重新登入會員帳號" }, 401);
    const row = await db.prepare("SELECT * FROM members WHERE id = ?").bind(auth.id).first();
    if (!row || row.active === 0) return json({ ok: false, error: "帳號無效或已停用" }, 401);

    if (path === "/api/members/me" && method === "GET") {
      return json({ ok: true, member: mapMember(row) });
    }
    if (path === "/api/members/me" && method === "PUT") {
      const b = await readJson(request);
      await db.prepare(
        `UPDATE members SET name = ?, phone = ?, tel = ?, address = ?, company_title = ?, tax_id = ?, invoice = ?, invoice_email = ? WHERE id = ?`
      ).bind(
        String(b.name || row.name).trim(),
        String(b.phone ?? row.phone).trim(),
        String(b.tel ?? row.tel).trim(),
        String(b.address ?? row.address).trim(),
        String(b.companyTitle ?? row.company_title).trim(),
        String(b.taxId ?? row.tax_id).trim(),
        String(b.invoice || row.invoice || "三聯式雲端發票").trim(),
        String(b.invoiceEmail ?? row.invoice_email ?? row.email).trim(),
        row.id
      ).run();
      const updated = await db.prepare("SELECT * FROM members WHERE id = ?").bind(row.id).first();
      return json({ ok: true, member: mapMember(updated) });
    }
    if (path === "/api/members/wishlist" && method === "PUT") {
      const b = await readJson(request);
      const list = Array.isArray(b.wishlist) ? b.wishlist.slice(0, 100) : [];
      await db.prepare("UPDATE members SET wishlist_json = ? WHERE id = ?").bind(JSON.stringify(list), row.id).run();
      return json({ ok: true, wishlist: list });
    }
    if (path === "/api/members/password" && method === "PUT") {
      const b = await readJson(request);
      const oldPass = String(b.oldPassword || "");
      const newPass = String(b.newPassword || "");
      if (newPass.length < 6) return json({ ok: false, error: "新密碼至少需 6 碼" }, 400);
      const valid = await verifyPassword(oldPass, row.pass_hash, row.pass_salt);
      if (!valid) return json({ ok: false, error: "目前密碼輸入不正確" }, 401);
      const { hash, salt } = await hashPassword(newPass);
      await db.prepare("UPDATE members SET pass_hash = ?, pass_salt = ? WHERE id = ?").bind(hash, salt, row.id).run();
      return json({ ok: true });
    }
    if (path === "/api/members/orders" && method === "GET") {
      const res = await db.prepare("SELECT * FROM orders WHERE lower(member_email) = ? ORDER BY created_at DESC LIMIT 200")
        .bind(row.email.toLowerCase()).all();
      return json({ ok: true, orders: (res.results || []).map(mapOrder) });
    }
  }

  /* --- Create Order (Guest or Member) --- */
  if (path === "/api/orders" && method === "POST") {
    const b = await readJson(request);
    const auth = await verifyToken(getBearer(request), secret);
    const memberEmail = auth && auth.role === "member" ? auth.email : String(b.memberEmail || "").trim().toLowerCase();
    const memberId = auth && auth.role === "member" ? auth.id : String(b.memberId || "");
    const orderNo = String(b.orderNo || ("EB" + Date.now().toString().slice(-8))).trim();
    const createdAt = new Date().toISOString();

    await db.prepare(
      `INSERT INTO orders (order_no, member_email, member_id, status, customer_name, phone, tel, address, invoice, company_title, tax_id, invoice_email, payment, coupon, subtotal, discount, shipping, total, items_json, created_at)
       VALUES (?, ?, ?, '待確認', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      orderNo, memberEmail, memberId,
      String(b.customerName || "").trim(),
      String(b.phone || "").trim(),
      String(b.tel || "").trim(),
      String(b.address || "").trim(),
      String(b.invoice || "三聯式雲端發票").trim(),
      String(b.companyTitle || "").trim(),
      String(b.taxId || "").trim(),
      String(b.invoiceEmail || "").trim(),
      String(b.payment || "").trim(),
      String(b.coupon || "").trim(),
      Math.max(0, Number(b.subtotal || 0)),
      Math.max(0, Number(b.discount || 0)),
      Math.max(0, Number(b.shipping || 0)),
      Math.max(0, Number(b.total || 0)),
      JSON.stringify(Array.isArray(b.items) ? b.items : []),
      createdAt
    ).run();

    const row = await db.prepare("SELECT * FROM orders WHERE order_no = ?").bind(orderNo).first();
    console.log(JSON.stringify({ event: "order_created", orderNo, total: Number(b.total || 0) }));
    return json({ ok: true, order: mapOrder(row) }, 201);
  }

  /* --- Admin Login --- */
  if (path === "/api/admin/login" && method === "POST") {
    const b = await readJson(request);
    const entered = String(b.password || "").trim();
    const row = await db.prepare("SELECT value_json FROM kv_store WHERE key = 'admin_pass'").first();
    let ok = false;
    if (row && row.value_json) {
      const saved = JSON.parse(row.value_json);
      ok = await verifyPassword(entered, saved.hash, saved.salt);
    } else {
      const fallback = env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS;
      const enc = new TextEncoder();
      const a = enc.encode(entered);
      const e = enc.encode(fallback);
      ok = a.length === e.length && timingSafeEqual(a, e);
    }
    if (!ok) return json({ ok: false, error: "密碼不正確，請重新確認（預設密碼：enbox83440172）" }, 401);
    const token = await signToken({ role: "admin", exp: Date.now() + 24 * 3600 * 1000 }, secret);
    return json({ ok: true, token });
  }

  /* --- Protected Admin Endpoints --- */
  if (path.startsWith("/api/admin/")) {
    const auth = await verifyToken(getBearer(request), secret);
    if (!auth || auth.role !== "admin") return json({ ok: false, error: "管理員權限已逾時，請重新登入" }, 401);

    if (path === "/api/admin/members" && method === "GET") {
      const res = await db.prepare("SELECT * FROM members ORDER BY created_at DESC LIMIT 500").all();
      return json({ ok: true, members: (res.results || []).map(mapMember) });
    }

    if (path.startsWith("/api/admin/members/")) {
      const id = decodeURIComponent(path.slice("/api/admin/members/".length));
      if (method === "PATCH") {
        const b = await readJson(request);
        await db.prepare("UPDATE members SET active = ? WHERE id = ?").bind(b.active === false ? 0 : 1, id).run();
        return json({ ok: true });
      }
      if (method === "DELETE") {
        await db.prepare("DELETE FROM members WHERE id = ?").bind(id).run();
        return json({ ok: true });
      }
    }

    if (path === "/api/admin/orders" && method === "GET") {
      const res = await db.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT 500").all();
      return json({ ok: true, orders: (res.results || []).map(mapOrder) });
    }

    if (path.startsWith("/api/admin/orders/")) {
      const orderNo = decodeURIComponent(path.slice("/api/admin/orders/".length));
      if (method === "PATCH") {
        const b = await readJson(request);
        const cur = await db.prepare("SELECT * FROM orders WHERE order_no = ?").bind(orderNo).first();
        if (!cur) return json({ ok: false, error: "找不到此訂單" }, 404);
        const now = new Date().toISOString();
        const nextStatus = b.status != null ? String(b.status) : (cur.status || "待確認");
        const nextTracking = b.trackingNo != null ? String(b.trackingNo).trim() : (cur.tracking_no || "");
        const nextInvoiceStatus = b.invoiceStatus != null ? String(b.invoiceStatus).trim() : (cur.invoice_status || "未開立");
        const nextInvoiceNo = b.invoiceNo != null ? String(b.invoiceNo).trim().toUpperCase() : (cur.invoice_no || "");
        let paidAt = b.paidAt != null ? String(b.paidAt).trim() : (cur.paid_at || "");
        let shippedAt = b.shippedAt != null ? String(b.shippedAt).trim() : (cur.shipped_at || "");
        let completedAt = b.completedAt != null ? String(b.completedAt).trim() : (cur.completed_at || "");
        let invoicedAt = b.invoicedAt != null ? String(b.invoicedAt).trim() : (cur.invoiced_at || "");

        if (b.status != null) {
          if (nextStatus === "已付款" && !paidAt) paidAt = now;
          if (nextStatus === "已出貨" && !shippedAt) shippedAt = now;
          if (nextStatus === "已完成") {
            if (!completedAt) completedAt = now;
            if (!shippedAt) shippedAt = now;
          }
        }
        if (b.invoiceStatus === "已開立" && !invoicedAt) invoicedAt = now;
        if (b.invoiceStatus === "未開立" && b.invoicedAt == null) invoicedAt = "";

        await db.prepare(
          `UPDATE orders SET status = ?, tracking_no = ?, invoice_status = ?, invoice_no = ?, invoiced_at = ?, paid_at = ?, shipped_at = ?, completed_at = ?, updated_at = ? WHERE order_no = ?`
        ).bind(nextStatus, nextTracking, nextInvoiceStatus, nextInvoiceNo, invoicedAt, paidAt, shippedAt, completedAt, now, orderNo).run();
        const updated = await db.prepare("SELECT * FROM orders WHERE order_no = ?").bind(orderNo).first();
        return json({ ok: true, order: mapOrder(updated) });
      }
      if (method === "DELETE") {
        await db.prepare("DELETE FROM orders WHERE order_no = ?").bind(orderNo).run();
        return json({ ok: true });
      }
    }

    if (path === "/api/admin/catalog" && method === "PUT") {
      const b = await readJson(request);
      if (!b || !Array.isArray(b.products) || !Array.isArray(b.categories)) {
        return json({ ok: false, error: "商品資料格式不正確" }, 400);
      }
      await db.prepare(
        `INSERT INTO kv_store (key, value_json, updated_at) VALUES ('catalog', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(b), new Date().toISOString()).run();
      return json({ ok: true });
    }

    if (path === "/api/admin/catalog" && method === "DELETE") {
      await db.prepare("DELETE FROM kv_store WHERE key = 'catalog'").run();
      return json({ ok: true });
    }

    if (path === "/api/admin/password" && method === "PUT") {
      const b = await readJson(request);
      const newPass = String(b.password || "").trim();
      if (newPass.length < 6) return json({ ok: false, error: "新密碼至少需 6 碼" }, 400);
      const hashed = await hashPassword(newPass);
      await db.prepare(
        `INSERT INTO kv_store (key, value_json, updated_at) VALUES ('admin_pass', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`
      ).bind(JSON.stringify(hashed), new Date().toISOString()).run();
      return json({ ok: true });
    }
  }

  return json({ ok: false, error: "找不到對應的 API 路徑" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        return await handleApi(request, env);
      } catch (err) {
        console.error(JSON.stringify({ event: "api_error", path: url.pathname, error: err instanceof Error ? err.message : String(err) }));
        return json({ ok: false, error: "伺服器處理失敗，請稍後再試" }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  }
};
