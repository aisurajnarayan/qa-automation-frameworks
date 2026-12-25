/* Server-rendered pages. Every element a test needs has a stable label, role, id or data-testid. */
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const usd = n => "$" + Number(n).toFixed(2);

function layout({ title, user, env, body, script, active }) {
  const nav = user ? `<nav class="top-nav" aria-label="Main">
      <a href="/products"${active === "products" ? ' aria-current="page"' : ""}>Products</a>
      <a href="/cart"${active === "cart" ? ' aria-current="page"' : ""}>Cart <span class="badge" id="cart-count" data-testid="cart-count" aria-label="items in cart">0</span></a>
      <a href="/lab"${active === "lab" ? ' aria-current="page"' : ""}>Practice lab</a>
      <div class="menu" data-testid="account-menu"><button class="menu-btn" aria-haspopup="true" aria-expanded="false">${esc(user.name)} ▾</button>
        <div class="menu-list" role="menu"><a role="menuitem" href="/account">My account</a><a role="menuitem" href="/orders">My orders</a>${user.role === "admin" ? '<a role="menuitem" href="/admin">Admin</a>' : ""}<button role="menuitem" id="logout">Sign out</button></div></div>
    </nav>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Demo Shop</title><link rel="stylesheet" href="/static/style.css"></head>
<body data-env="${esc(env)}"><header class="site"><a class="brand" href="/products">🛒 Demo Shop</a><span class="env-badge" data-testid="env-badge" title="Environment">${esc(env.toUpperCase())}</span>${nav}</header>
<main>${body}</main>
<div id="toast" role="status" aria-live="polite" hidden></div>
<script src="/static/app.js"></script>${script ? `<script src="/static/${script}"></script>` : ""}
</body></html>`;
}

function mount(app, { db, APP_ENV, cartOf, orderOut, COUNTRIES }) {
  const page = (res, opts) => res.type("html").send(layout(Object.assign({ env: APP_ENV }, opts)));
  const signedIn = (req, res, next) => req.user ? next() : res.redirect(302, "/login?next=" + encodeURIComponent(req.originalUrl));

  app.get("/", (req, res) => res.redirect(302, req.user ? "/products" : "/login"));

  app.get("/login", (req, res) => page(res, { title: "Sign in", body: `<form id="login-form" class="card" novalidate>
  <h1>Sign in</h1>
  <label for="email">Email</label>
  <input id="email" name="email" type="email" placeholder="you@example.com" data-testid="login-email" autocomplete="username">
  <label for="password">Password</label>
  <input id="password" name="password" type="password" data-testid="login-password" autocomplete="current-password">
  <div class="row">
    <label><input type="checkbox" name="remember"> Remember me</label>
    <a href="/forgot">Forgot password?</a>
  </div>
  <button type="submit" class="btn btn-primary" data-testid="login-submit">Sign in</button>
  <p class="error" role="alert" hidden></p>
  <p class="hint">Demo accounts: <code>shopper@demo.test</code> and <code>admin@demo.test</code> (passwords in the demo app README).</p>
</form>`, script: "login.js" }));

  app.get("/forgot", (req, res) => page(res, { title: "Forgot password", body: `<div class="card"><h1>Forgot password</h1><p>This demo doesn't send emails. Ask your team lead for the demo passwords.</p><a href="/login">Back to sign in</a></div>` }));

  app.get("/products", signedIn, async (req, res) => {
    const r = await db.query("SELECT * FROM products ORDER BY id");
    const rows = r.rows.map(p => `<tr data-id="${p.id}" data-price="${Number(p.price)}"><td><input type="checkbox" aria-label="Select ${esc(p.name)}"></td><td class="name">${esc(p.name)}</td><td class="price">${usd(p.price)}</td><td class="discount">${p.discount}%</td><td class="stock">${p.stock}</td><td>${p.stock > 0 ? '<button class="add">Add to cart</button>' : '<button class="add" disabled>Sold out</button>'}</td></tr>`).join("\n    ");
    page(res, { title: "Products", user: req.user, active: "products", script: "products.js", body: `<h1>Products</h1>
<div class="toolbar"><label for="search">Search products</label><input id="search" type="search" placeholder="Type a name…" autocomplete="off">
  <button id="sort-price" class="btn" aria-label="Sort by price" data-dir="none">Sort by price ↕</button>
  <span id="result-count" aria-live="polite">${r.rowCount} products</span></div>
<table id="products" class="grid">
  <thead>
    <tr><th><input type="checkbox" aria-label="Select all"></th><th>Product</th><th>Price</th><th>Discount</th><th>Stock</th><th>Action</th></tr>
  </thead>
  <tbody>
    ${rows}
  </tbody>
</table>
<p class="empty" id="no-results" hidden>No products match your search.</p>` });
  });

  app.get("/cart", signedIn, async (req, res) => {
    const c = await cartOf(req.user.id);
    const body = c.items.length ? `<table id="cart" class="grid"><thead><tr><th>Product</th><th>Unit price</th><th>Quantity</th><th>Line total</th><th></th></tr></thead><tbody>
      ${c.items.map(i => `<tr data-product-id="${i.productId}"><td class="name">${esc(i.name)}</td><td class="price">${usd(i.unitPrice)}</td>
        <td><label class="sr-only" for="qty-${i.productId}">Quantity of ${esc(i.name)}</label><input id="qty-${i.productId}" class="qty" type="number" min="1" max="99" value="${i.quantity}"></td>
        <td class="line-total">${usd(i.lineTotal)}</td><td><button class="remove" aria-label="Remove ${esc(i.name)}">Remove</button></td></tr>`).join("")}
      </tbody><tfoot><tr><th colspan="3">Total</th><td id="cart-total" data-testid="cart-total">${usd(c.total)}</td><td></td></tr></tfoot></table>
      <div class="actions"><a class="btn btn-primary" href="/checkout">Checkout</a></div>`
      : `<p class="empty" data-testid="cart-empty">Your cart is empty.</p><a href="/products">Browse products</a>`;
    page(res, { title: "Cart", user: req.user, active: "cart", script: "cart.js", body: `<h1>Your cart</h1>${body}` });
  });

  app.get("/checkout", signedIn, async (req, res) => {
    const c = await cartOf(req.user.id);
    if (!c.items.length) return res.redirect(302, "/cart");
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    page(res, { title: "Checkout", user: req.user, script: "checkout.js", body: `<h1>Checkout</h1>
<form id="checkout-form" class="card wide" novalidate>
  <fieldset><legend>Shipping</legend>
    <label for="ship-name">Full name</label><input id="ship-name" name="name" autocomplete="name" value="${esc(req.user.name)}">
    <label for="ship-address">Address</label><textarea id="ship-address" name="address" rows="2"></textarea>
    <label for="ship-city">City</label>
    <div class="combo"><input id="ship-city" name="city" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="city-options" autocomplete="off">
      <ul id="city-options" role="listbox" aria-label="City suggestions" hidden></ul></div>
    <label for="ship-country">Country</label>
    <select id="ship-country" name="country"><option value="">Choose a country</option>${COUNTRIES.map(x => `<option>${esc(x)}</option>`).join("")}</select>
    <label for="delivery-date">Delivery date</label><input id="delivery-date" name="deliveryDate" type="date" min="${tomorrow}">
    <div role="radiogroup" aria-labelledby="ship-method-label"><span id="ship-method-label" class="lbl">Shipping speed</span>
      <label><input type="radio" name="method" value="standard" checked> Standard (free)</label>
      <label><input type="radio" name="method" value="express"> Express ($9.99)</label></div>
    <label><input type="checkbox" id="gift-wrap" name="giftWrap"> Gift wrap</label>
  </fieldset>
  <fieldset><legend>Promo code</legend><promo-code></promo-code></fieldset>
  <fieldset><legend>Payment (simulated: no real money moves)</legend>
    <iframe id="payment-frame" title="Payment details" src="/pay-frame" height="190"></iframe>
    <p class="hint">Test cards: <code>4242 4242 4242 4242</code> is approved, <code>4000 0000 0000 0002</code> is declined.</p>
  </fieldset>
  <label><input type="checkbox" id="accept-terms" name="acceptTerms"> I accept the <a href="/terms" target="_blank" rel="noopener">terms and conditions</a></label>
  <div class="summary">Subtotal <b id="sum-subtotal">${usd(c.total)}</b> · Discount <b id="sum-discount">$0.00</b> · Shipping <b id="sum-shipping">$0.00</b> · Total <b id="sum-total" data-testid="order-total">${usd(c.total)}</b></div>
  <button type="submit" class="btn btn-primary" id="place-order">Place order</button>
  <p class="error" role="alert" hidden></p>
</form><script type="application/json" id="cart-data">${JSON.stringify({ subtotal: c.total }).replace(/</g, "\\u003c")}</script>` });
  });

  app.get("/pay-frame", (req, res) => res.type("html").send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/static/style.css"></head><body class="frame">
<form id="card-form" autocomplete="off"><label for="card-number">Card number</label><input id="card-number" inputmode="numeric" placeholder="4242 4242 4242 4242">
<div class="row"><span><label for="card-expiry">Expiry</label><input id="card-expiry" placeholder="MM/YY" size="6"></span><span><label for="card-cvc">CVC</label><input id="card-cvc" inputmode="numeric" size="4"></span></div></form>
<script src="/static/payframe.js"></script></body></html>`));

  app.get("/orders/:id", signedIn, async (req, res) => {
    const o = await orderOut(Number(req.params.id) || 0);
    if (!o || o.userId !== req.user.id) return page(res.status(404), { title: "Not found", user: req.user, body: `<h1>Order not found</h1>` });
    page(res, { title: "Order " + o.orderId, user: req.user, body: `<div class="card wide" data-testid="order-confirmation"><h1>Thank you! Order <span id="order-id">${o.orderId}</span> is placed</h1>
      <p>Status: <b id="order-status">${esc(o.status)}</b> · Total <b id="order-total">${usd(o.total)}</b> · Paid with card ending <b>${esc(o.cardLast4)}</b></p>
      <table class="grid"><thead><tr><th>Product</th><th>Quantity</th><th>Line total</th></tr></thead><tbody>${o.items.map(i => `<tr><td>${esc(i.name)}</td><td>${i.quantity}</td><td>${usd(i.lineTotal)}</td></tr>`).join("")}</tbody></table>
      <p><a class="btn" id="download-invoice" href="/api/orders/${o.orderId}/invoice.csv" download>Download invoice (CSV)</a></p></div>` });
  });

  app.get("/orders", signedIn, async (req, res) => {
    const r = await db.query("SELECT id, total, status, created_at FROM orders WHERE user_id = $1 ORDER BY id DESC", [req.user.id]);
    page(res, { title: "My orders", user: req.user, body: `<h1>My orders</h1>${r.rowCount ? `<table class="grid" id="orders"><thead><tr><th>Order</th><th>Status</th><th>Total</th></tr></thead><tbody>${r.rows.map(o => `<tr><td><a href="/orders/${o.id}">${o.id}</a></td><td>${esc(o.status)}</td><td>${usd(o.total)}</td></tr>`).join("")}</tbody></table>` : '<p class="empty">No orders yet.</p>'}` });
  });

  app.get("/account", signedIn, (req, res) => page(res, { title: "My account", user: req.user, script: "account.js", body: `<h1>My account</h1>
<div class="card wide"><p>Signed in as <b id="account-email">${esc(req.user.email)}</b> (${esc(req.user.role)})</p>
<form id="avatar-form"><label for="avatar">Profile picture (PNG or JPEG, up to 1 MB)</label><input id="avatar" name="avatar" type="file" accept="image/png,image/jpeg">
<button class="btn" type="submit">Upload</button></form>
<p id="avatar-result" role="status">${req.user.avatar_name ? "Current picture: " + esc(req.user.avatar_name) : "No picture yet."}</p></div>` }));

  app.get("/admin", signedIn, async (req, res) => {
    if (req.user.role !== "admin") return page(res.status(403), { title: "Forbidden", user: req.user, body: `<h1>403 · You don't have access</h1><p data-testid="forbidden">Only admins can open this page.</p>` });
    const r = await db.query("SELECT id, email, name, role FROM users ORDER BY id");
    page(res, { title: "Admin", user: req.user, body: `<h1>Users</h1><table class="grid" id="users"><thead><tr><th>Id</th><th>Email</th><th>Name</th><th>Role</th></tr></thead><tbody>${r.rows.map(u => `<tr><td>${u.id}</td><td>${esc(u.email)}</td><td>${esc(u.name)}</td><td>${esc(u.role)}</td></tr>`).join("")}</tbody></table>` });
  });

  app.get("/terms", (req, res) => page(res, { title: "Terms and conditions", body: `<div class="card wide"><h1>Terms and conditions</h1><p>This is a demo shop for test automation practice. Nothing is sold, and no real payment is taken.</p></div>` }));

  app.get("/lab", signedIn, (req, res) => page(res, { title: "Practice lab", user: req.user, active: "lab", script: "lab.js", body: `<h1>Practice lab</h1><p>Widgets that real apps have, in one place.</p>
<div class="lab">
  <section class="card" aria-labelledby="h-dd"><h2 id="h-dd">Custom dropdown</h2>
    <span id="size-label" class="lbl">T-shirt size</span>
    <div class="dropdown"><button id="size" class="btn" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="size-label size">Choose a size</button>
      <ul role="listbox" aria-label="T-shirt size" hidden>${["Small", "Medium", "Large", "X-Large"].map(s => `<li role="option" aria-selected="false" tabindex="-1">${s}</li>`).join("")}</ul></div>
    <p>You picked: <b id="size-picked">nothing yet</b></p></section>
  <section class="card" aria-labelledby="h-slider"><h2 id="h-slider">Slider</h2>
    <label for="volume">Volume</label><input id="volume" type="range" min="0" max="100" step="5" value="30"> <output id="volume-out" for="volume">30</output></section>
  <section class="card" aria-labelledby="h-wait"><h2 id="h-wait">Slow content</h2>
    <button class="btn" id="load-report">Load report</button><div id="spinner" class="spinner" hidden aria-label="Loading"></div>
    <p id="report" hidden data-testid="report">Report ready: 128 orders this week.</p></section>
  <section class="card" aria-labelledby="h-dialogs"><h2 id="h-dialogs">Browser dialogs</h2>
    <button class="btn" id="btn-alert">Show alert</button> <button class="btn" id="btn-confirm">Delete list</button> <button class="btn" id="btn-prompt">Rename list</button>
    <p>List name: <b id="list-name">Wishlist</b> · <span id="dialog-result" role="status"></span></p></section>
  <section class="card" aria-labelledby="h-hover"><h2 id="h-hover">Hover and keyboard</h2>
    <span class="tip-host" tabindex="0" aria-describedby="tip">ⓘ Delivery info<span id="tip" role="tooltip">Free delivery over $50</span></span>
    <p><label for="shortcut-box">Press Ctrl+Enter (or ⌘+Enter) to save</label><input id="shortcut-box" placeholder="Type, then press the shortcut"></p>
    <p id="saved" role="status"></p></section>
  <section class="card" aria-labelledby="h-drag"><h2 id="h-drag">Drag to reorder</h2>
    <ol id="priority" aria-label="Priority list">${["Fix login bug", "Write API tests", "Update docs", "Review pull request"].map((t, i) => `<li class="drag" data-testid="task-${i + 1}">${t}</li>`).join("")}</ol>
    <p>Order: <span id="priority-order"></span></p></section>
  <section class="card" aria-labelledby="h-tabs"><h2 id="h-tabs">New window</h2>
    <a href="/terms" target="_blank" rel="noopener" id="open-terms">Open the terms in a new tab</a></section>
</div>` }));
}

module.exports = { mount };
