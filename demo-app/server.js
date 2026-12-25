/* Demo Shop: the application under test for the SDET Metro guidebook.
   UI pages + REST API + PostgreSQL. Demo data only; the payment gateway is simulated.
   Configuration comes from environment variables (see .env.example). */
"use strict";
const express = require("express");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const multer = require("multer");
const { Pool } = require("pg");
const pages = require("./pages");

const APP_ENV = process.env.APP_ENV || "qa";
const PORT = Number(process.env.PORT || 3000);
const TOKEN_TTL = Number(process.env.TOKEN_TTL_SECONDS || 3600);
const TEST_DATA_API = process.env.ENABLE_TEST_DATA_API === "true";
let JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  JWT_SECRET = crypto.randomBytes(32).toString("hex");
  console.warn("JWT_SECRET is not set: using a random one, so tokens stop working when the app restarts.");
}
if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL, for example postgres://shop_owner:<password>@localhost:5433/shop_qa");
  process.exit(1);
}
const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

/* ---------- small helpers ---------- */
const money = n => Math.round(Number(n) * 100) / 100;
const b64 = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");
function sign(payload) {
  const head = b64({ alg: "HS256", typ: "JWT" }), body = b64(payload);
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(head + "." + body).digest("base64url");
  return `${head}.${body}.${sig}`;
}
function verify(token) {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return null;
  const sig = crypto.createHmac("sha256", JWT_SECRET).update(parts[0] + "." + parts[1]).digest("base64url");
  const a = Buffer.from(sig), b = Buffer.from(parts[2]);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return p.exp * 1000 > Date.now() ? p : null;
  } catch { return null; }
}
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  return salt + ":" + crypto.scryptSync(pw, salt, 32).toString("hex");
}
function checkPassword(pw, stored) {
  const [salt, hash] = String(stored).split(":");
  const got = crypto.scryptSync(String(pw), salt, 32);
  return crypto.timingSafeEqual(got, Buffer.from(hash, "hex"));
}
function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map(c => c.trim().split("=")).filter(p => p[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
}
const err = (res, status, error, message, extra) => res.status(status).json(Object.assign({ error: error.toUpperCase(), message }, extra));
function luhn(num) {
  let sum = 0, alt = false;
  for (let i = num.length - 1; i >= 0; i--) {
    let d = +num[i];
    if (alt) { d *= 2; if (d > 9) d -= 9; }
    sum += d; alt = !alt;
  }
  return num.length >= 12 && sum % 10 === 0;
}
const publicUser = u => ({ id: u.id, email: u.email, name: u.name, role: u.role });

/* ---------- database setup ---------- */
async function init() {
  await db.query(fs.readFileSync(path.join(__dirname, "db", "init.sql"), "utf8"));
  const seed = [["shopper@demo.test", "Sam Shopper", "shopper", "Passw0rd!"], ["admin@demo.test", "Ada Admin", "admin", "Admin123!"]];
  for (const [email, name, role, pw] of seed) {
    await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING", [email, name, role, hashPassword(pw)]);
  }
  // a read-only database user for tests (Phase 7): tests can read but never change data
  const reader = process.env.READER_USER, readerPw = process.env.READER_PASSWORD;
  if (reader && readerPw && /^[a-z_][a-z0-9_]*$/.test(reader)) {
    const exists = (await db.query("SELECT 1 FROM pg_roles WHERE rolname = $1", [reader])).rowCount;
    const pw = "'" + readerPw.replace(/'/g, "''") + "'";
    await db.query(`${exists ? "ALTER" : "CREATE"} ROLE ${reader} WITH LOGIN PASSWORD ${pw}`);
    await db.query(`GRANT SELECT ON ALL TABLES IN SCHEMA public TO ${reader}`);
  }
}

/* ---------- app ---------- */
const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use("/static", express.static(path.join(__dirname, "public"), { maxAge: 0 }));
app.use((req, res, next) => { res.set("X-App-Env", APP_ENV); next(); });

// who is calling? Bearer token (API clients) or the session cookie (the browser)
app.use(async (req, res, next) => {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : cookies(req).session;
  const p = token && verify(token);
  if (p) {
    const r = await db.query("SELECT * FROM users WHERE id = $1", [p.sub]);
    if (r.rowCount) req.user = r.rows[0];
  }
  req.tokenGiven = !!token;
  next();
});
const needUser = (req, res, next) => req.user ? next() : err(res, 401, "unauthorized", req.tokenGiven ? "Your session has expired or the token is invalid. Log in again." : "Log in first: send Authorization: Bearer <token>.");
const needAdmin = (req, res, next) => req.user.role === "admin" ? next() : err(res, 403, "forbidden", "Admins only.");
const needTestApi = (req, res, next) => TEST_DATA_API ? next() : err(res, 404, "not_found", "The test data API is switched off in this environment.");

app.get("/health", async (req, res) => {
  let dbUp = true;
  try { await db.query("SELECT 1"); } catch { dbUp = false; }
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? "ok" : "degraded", env: APP_ENV, db: dbUp ? "up" : "down" });
});

/* ----- auth ----- */
function issue(res, user, ttl) {
  const token = sign({ sub: String(user.id), role: user.role, exp: Math.floor(Date.now() / 1000) + ttl });
  res.set("Cache-Control", "no-store");
  res.set("Set-Cookie", `session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${ttl}`);
  return { token, tokenType: "Bearer", expiresIn: ttl, user: publicUser(user) };
}
app.post("/api/auth/login", async (req, res) => {
  const { email, password, ttlSeconds } = req.body || {};
  if (!email || !password) return err(res, 400, "bad_request", "email and password are required");
  const r = await db.query("SELECT * FROM users WHERE lower(email) = lower($1)", [String(email)]);
  if (!r.rowCount || !checkPassword(password, r.rows[0].password_hash)) return err(res, 401, "invalid_credentials", "Email or password is wrong");
  // short-lived tokens let tests check session expiry (only where the test data API is on)
  const ttl = TEST_DATA_API && Number(ttlSeconds) > 0 ? Math.min(Number(ttlSeconds), TOKEN_TTL) : TOKEN_TTL;
  res.json(issue(res, r.rows[0], ttl));
});
app.post("/api/auth/refresh", needUser, (req, res) => res.json(issue(res, req.user, TOKEN_TTL)));
app.post("/api/auth/logout", (req, res) => { res.set("Set-Cookie", "session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0"); res.status(204).end(); });
app.get("/api/auth/me", needUser, (req, res) => res.json(publicUser(req.user)));
app.post("/api/auth/register", async (req, res) => {
  const { email, password, name } = req.body || {};
  if (!email || !password || !name) return err(res, 400, "bad_request", "name, email and password are required");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return err(res, 400, "bad_request", "email is not valid");
  if (String(password).length < 8) return err(res, 400, "bad_request", "password must have at least 8 characters");
  const r = await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, 'shopper', $3) ON CONFLICT (email) DO NOTHING RETURNING *", [email.toLowerCase(), name, hashPassword(password)]);
  if (!r.rowCount) return err(res, 409, "conflict", "An account with this email already exists");
  res.status(201).location("/api/auth/me").json(publicUser(r.rows[0]));
});

/* ----- products ----- */
const productOut = p => ({ id: p.id, name: p.name, price: money(p.price), discount: p.discount, stock: p.stock, inStock: p.stock > 0 });
app.get("/api/products", async (req, res) => {
  const order = req.query.sort === "price" ? "price ASC, id" : req.query.sort === "-price" ? "price DESC, id" : "id";
  const r = await db.query(`SELECT * FROM products WHERE name ILIKE $1 ORDER BY ${order}`, ["%" + String(req.query.q || "") + "%"]);
  res.json({ count: r.rowCount, items: r.rows.map(productOut) });
});
app.get("/api/products/:id", async (req, res) => {
  const r = await db.query("SELECT * FROM products WHERE id = $1", [Number(req.params.id) || 0]);
  if (!r.rowCount) return err(res, 404, "not_found", `No product with id ${req.params.id}`);
  res.json(productOut(r.rows[0]));
});

/* ----- cart ----- */
async function cartOf(userId) {
  const r = await db.query(`SELECT c.product_id, c.quantity, p.name, p.price FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = $1 ORDER BY p.id`, [userId]);
  const items = r.rows.map(x => ({ productId: x.product_id, name: x.name, unitPrice: money(x.price), quantity: x.quantity, lineTotal: money(x.price * x.quantity) }));
  return { cartId: 8900 + userId, items, itemCount: items.reduce((s, i) => s + i.quantity, 0), total: money(items.reduce((s, i) => s + i.lineTotal, 0)) };
}
function validQty(q) { return Number.isInteger(q) && q > 0 && q <= 99; }
app.get("/api/cart", needUser, async (req, res) => res.json(await cartOf(req.user.id)));
app.post("/api/cart/items", needUser, async (req, res) => {
  const { productId, quantity } = req.body || {};
  if (!Number.isInteger(productId) || !validQty(quantity)) return err(res, 400, "bad_request", "productId must be a number and quantity a whole number from 1 to 99");
  const p = await db.query("SELECT * FROM products WHERE id = $1", [productId]);
  if (!p.rowCount) return err(res, 404, "not_found", `No product with id ${productId}`);
  const cur = await db.query("SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2", [req.user.id, productId]);
  const want = (cur.rowCount ? cur.rows[0].quantity : 0) + quantity;
  if (want > p.rows[0].stock) return err(res, 422, "insufficient_stock", `Only ${p.rows[0].stock} left in stock`, { available: p.rows[0].stock });
  await db.query("INSERT INTO cart_items (user_id, product_id, quantity) VALUES ($1, $2, $3) ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = $3", [req.user.id, productId, want]);
  res.status(201).location("/api/cart").json(await cartOf(req.user.id));
});
app.patch("/api/cart/items/:productId", needUser, async (req, res) => {
  const { quantity } = req.body || {};
  if (!validQty(quantity)) return err(res, 400, "bad_request", "quantity must be a whole number from 1 to 99");
  const p = await db.query("SELECT stock FROM products WHERE id = $1", [Number(req.params.productId) || 0]);
  if (p.rowCount && quantity > p.rows[0].stock) return err(res, 422, "insufficient_stock", `Only ${p.rows[0].stock} left in stock`, { available: p.rows[0].stock });
  const r = await db.query("UPDATE cart_items SET quantity = $3 WHERE user_id = $1 AND product_id = $2", [req.user.id, Number(req.params.productId) || 0, quantity]);
  if (!r.rowCount) return err(res, 404, "not_found", "That product isn't in your cart");
  res.json(await cartOf(req.user.id));
});
app.delete("/api/cart/items/:productId", needUser, async (req, res) => {
  const r = await db.query("DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2", [req.user.id, Number(req.params.productId) || 0]);
  if (!r.rowCount) return err(res, 404, "not_found", "That product isn't in your cart");
  res.status(204).end();
});
app.delete("/api/cart", needUser, async (req, res) => { await db.query("DELETE FROM cart_items WHERE user_id = $1", [req.user.id]); res.status(204).end(); });

/* ----- checkout and orders (simulated payment gateway) ----- */
const PROMOS = { SAVE10: 0.10, WELCOME5: 0.05 };
const SHIPPING = { standard: 0, express: 9.99 };
const COUNTRIES = ["India", "United Kingdom", "United States", "Germany", "Australia"];
app.post("/api/promo/check", (req, res) => {
  const code = String((req.body || {}).code || "").trim().toUpperCase();
  if (!PROMOS[code]) return err(res, 404, "invalid_promo", "That code isn't valid");
  res.json({ code, percentOff: PROMOS[code] * 100 });
});
app.post("/api/orders", needUser, async (req, res) => {
  const b = req.body || {}, s = b.shipping || {}, pay = b.payment || {};
  const missing = ["name", "address", "city", "country"].filter(k => !String(s[k] || "").trim());
  if (missing.length) return err(res, 400, "bad_request", "Missing shipping fields: " + missing.join(", "), { fields: missing });
  if (!COUNTRIES.includes(s.country)) return err(res, 400, "bad_request", "We don't ship to that country", { fields: ["country"] });
  const method = s.method || "standard";
  if (!(method in SHIPPING)) return err(res, 400, "bad_request", "shipping.method must be standard or express", { fields: ["method"] });
  if (s.deliveryDate && !(new Date(s.deliveryDate) > new Date())) return err(res, 400, "bad_request", "Pick a delivery date after today", { fields: ["deliveryDate"] });
  if (!b.acceptTerms) return err(res, 400, "bad_request", "Accept the terms first", { fields: ["acceptTerms"] });
  const card = String(pay.cardNumber || "").replace(/\s+/g, "");
  if (!/^\d+$/.test(card) || !luhn(card)) return err(res, 400, "invalid_card", "The card number isn't valid", { fields: ["cardNumber"] });
  if (card === "4000000000000002") return err(res, 402, "card_declined", "Payment declined (simulated gateway)");
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const cart = await client.query("SELECT c.product_id, c.quantity, p.name, p.price, p.stock FROM cart_items c JOIN products p ON p.id = c.product_id WHERE c.user_id = $1 ORDER BY p.id FOR UPDATE OF p", [req.user.id]);
    if (!cart.rowCount) { await client.query("ROLLBACK"); return err(res, 422, "empty_cart", "Your cart is empty"); }
    const short = cart.rows.find(r => r.quantity > r.stock);
    if (short) { await client.query("ROLLBACK"); return err(res, 422, "insufficient_stock", `Only ${short.stock} ${short.name} left`, { productId: short.product_id }); }
    const subtotal = money(cart.rows.reduce((t, r) => t + r.price * r.quantity, 0));
    const promo = String(b.promoCode || "").trim().toUpperCase() || null;
    if (promo && !PROMOS[promo]) { await client.query("ROLLBACK"); return err(res, 400, "invalid_promo", "That code isn't valid", { fields: ["promoCode"] }); }
    const discount = promo ? money(subtotal * PROMOS[promo]) : 0, shipping = SHIPPING[method], total = money(subtotal - discount + shipping);
    const o = await client.query(`INSERT INTO orders (user_id, subtotal, discount, shipping, total, ship_name, ship_address, ship_city, ship_country, delivery_date, shipping_method, gift_wrap, promo_code, card_last4)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`, [req.user.id, subtotal, discount, shipping, total, s.name.trim(), s.address.trim(), s.city.trim(), s.country, s.deliveryDate || null, method, !!b.giftWrap, promo, card.slice(-4)]);
    const id = o.rows[0].id;
    for (const r of cart.rows) {
      await client.query("INSERT INTO order_items VALUES ($1,$2,$3,$4,$5,$6)", [id, r.product_id, r.name, r.price, r.quantity, money(r.price * r.quantity)]);
      await client.query("UPDATE products SET stock = stock - $2 WHERE id = $1", [r.product_id, r.quantity]);
    }
    await client.query("DELETE FROM cart_items WHERE user_id = $1", [req.user.id]);
    await client.query("COMMIT");
    res.status(201).location(`/api/orders/${id}`).json(await orderOut(id));
  } catch (e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
});
async function orderOut(id) {
  const o = (await db.query("SELECT * FROM orders WHERE id = $1", [id])).rows[0];
  if (!o) return null;
  const items = (await db.query("SELECT * FROM order_items WHERE order_id = $1 ORDER BY product_id", [id])).rows
    .map(i => ({ productId: i.product_id, name: i.name, unitPrice: money(i.unit_price), quantity: i.quantity, lineTotal: money(i.line_total) }));
  return { orderId: o.id, userId: o.user_id, status: o.status, items, subtotal: money(o.subtotal), discount: money(o.discount), shipping: money(o.shipping), total: money(o.total),
    shipTo: { name: o.ship_name, address: o.ship_address, city: o.ship_city, country: o.ship_country, method: o.shipping_method, deliveryDate: o.delivery_date ? o.delivery_date.toISOString().slice(0, 10) : null },
    giftWrap: o.gift_wrap, promoCode: o.promo_code, cardLast4: o.card_last4, createdAt: o.created_at };
}
async function ownOrder(req, res) {
  const o = await orderOut(Number(req.params.id) || 0);
  if (!o || (o.userId !== req.user.id && req.user.role !== "admin")) { err(res, 404, "not_found", `No order ${req.params.id}`); return null; }
  return o;
}
app.get("/api/orders", needUser, async (req, res) => {
  const r = await db.query("SELECT id FROM orders WHERE user_id = $1 ORDER BY id DESC", [req.user.id]);
  res.json({ items: await Promise.all(r.rows.map(x => orderOut(x.id))) });
});
app.get("/api/orders/:id", needUser, async (req, res) => { const o = await ownOrder(req, res); if (o) res.json(o); });
app.get("/api/orders/:id/invoice.csv", needUser, async (req, res) => {
  const o = await ownOrder(req, res);
  if (!o) return;
  const q = v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v);
  const lines = [["Order", "Product", "Unit price", "Quantity", "Line total"], ...o.items.map(i => [o.orderId, i.name, i.unitPrice.toFixed(2), i.quantity, i.lineTotal.toFixed(2)]),
    ["", "Subtotal", "", "", o.subtotal.toFixed(2)], ["", "Discount", "", "", (-o.discount).toFixed(2)], ["", "Shipping", "", "", o.shipping.toFixed(2)], ["", "Total", "", "", o.total.toFixed(2)]];
  res.set("Content-Type", "text/csv; charset=utf-8").set("Content-Disposition", `attachment; filename="invoice-${o.orderId}.csv"`).send(lines.map(l => l.map(q).join(",")).join("\n") + "\n");
});
app.get("/api/cities", (req, res) => {
  const all = ["Bengaluru", "Bern", "Berlin", "Birmingham", "Boston", "Brisbane", "Chennai", "Chicago", "Delhi", "Hamburg", "Hyderabad", "London", "Manchester", "Melbourne", "Mumbai", "Munich", "New York", "Pune", "San Francisco", "Sydney"];
  const q = String(req.query.q || "").toLowerCase();
  // a short, varying delay makes this a realistic thing to wait for
  setTimeout(() => res.json({ items: q ? all.filter(c => c.toLowerCase().startsWith(q)).slice(0, 8) : [] }), 150 + Math.floor(Math.random() * 250));
});

/* ----- account: avatar upload ----- */
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 1024 * 1024 } });
app.post("/api/account/avatar", needUser, (req, res, next) => upload.single("avatar")(req, res, e => {
  if (e) return err(res, 413, "too_large", "The file must be 1 MB or smaller");
  next();
}), async (req, res) => {
  const f = req.file;
  if (!f) return err(res, 400, "bad_request", "Send the file in a form field called avatar");
  if (!["image/png", "image/jpeg"].includes(f.mimetype)) return err(res, 415, "unsupported_type", "Use a PNG or JPEG image");
  await db.query("UPDATE users SET avatar_name = $2 WHERE id = $1", [req.user.id, f.originalname]);
  res.status(201).json({ fileName: f.originalname, size: f.size, type: f.mimetype });
});

/* ----- admin ----- */
app.get("/api/admin/users", needUser, needAdmin, async (req, res) => {
  const r = await db.query("SELECT * FROM users ORDER BY id");
  res.json({ count: r.rowCount, items: r.rows.map(publicUser) });
});

/* ----- test data API (on in QA/Staging/UAT of this demo; never in production) ----- */
app.post("/api/test-data/shoppers", needTestApi, async (req, res) => {
  const tag = String((req.body || {}).tag || "auto").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 30) || "auto";
  const email = `${tag}-${crypto.randomBytes(5).toString("hex")}@demo.test`, password = "Pw-" + crypto.randomBytes(9).toString("base64url");
  const r = await db.query("INSERT INTO users (email, name, role, password_hash) VALUES ($1, $2, 'shopper', $3) RETURNING *", [email, "Test " + tag, hashPassword(password)]);
  res.status(201).json(Object.assign(publicUser(r.rows[0]), { password }));
});
app.delete("/api/test-data/shoppers/:email", needTestApi, async (req, res) => {
  const email = String(req.params.email).toLowerCase();
  if (email === "shopper@demo.test" || email === "admin@demo.test") return err(res, 400, "bad_request", "The seed accounts can't be deleted");
  const r = await db.query("DELETE FROM users WHERE email = $1 AND role = 'shopper'", [email]);
  r.rowCount ? res.status(204).end() : err(res, 404, "not_found", "No such test shopper");
});
// put stock back and empty the seed shopper's cart: lets a demo run start from a known state
app.post("/api/test-data/reset", needTestApi, async (req, res) => {
  await db.query("UPDATE products SET stock = v.stock FROM (VALUES (201,5000),(202,7),(203,0),(204,9000),(205,500),(206,3000)) AS v(id, stock) WHERE products.id = v.id");
  await db.query("DELETE FROM cart_items WHERE user_id IN (SELECT id FROM users WHERE email IN ('shopper@demo.test', 'admin@demo.test'))");
  res.status(204).end();
});

app.use("/api", (req, res) => err(res, 404, "not_found", `No endpoint ${req.method} ${req.path}`));

/* ----- pages ----- */
pages.mount(app, { db, APP_ENV, cartOf, orderOut, COUNTRIES });

app.use((e, req, res, next) => {
  console.error(e);
  if (req.path.startsWith("/api")) return err(res, 500, "server_error", "Something broke on the server");
  res.status(500).send("Something broke on the server");
});

init().then(() => app.listen(PORT, () => console.log(`Demo Shop (${APP_ENV}) on http://localhost:${PORT}`)))
  .catch(e => { console.error("Couldn't start:", e.message); process.exit(1); });
