/* Shared by every page: cart badge, account menu, sign out, toasts, the <promo-code> component. */
"use strict";
async function api(method, url, body) {
  const res = await fetch(url, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, ok: res.ok, data };
}
let toastTimer;
function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3000);   // disappears by itself: tests must catch it in time
}
async function refreshCartCount() {
  const badge = document.getElementById("cart-count");
  if (!badge) return;
  const r = await api("GET", "/api/cart");
  if (r.ok) badge.textContent = r.data.itemCount;
}
refreshCartCount();

const menu = document.querySelector(".menu");
if (menu) {
  const btn = menu.querySelector(".menu-btn");
  const set = open => { menu.classList.toggle("open", open); btn.setAttribute("aria-expanded", String(open)); };
  menu.addEventListener("mouseenter", () => set(true));        // opens on hover…
  menu.addEventListener("mouseleave", () => set(false));
  btn.addEventListener("click", () => set(!menu.classList.contains("open")));   // …or on click / tap
  document.getElementById("logout").addEventListener("click", async () => { await api("POST", "/api/auth/logout"); location.href = "/login"; });
}

/* <promo-code>: a web component with an OPEN shadow root (Phase 5: shadow DOM) */
class PromoCode extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    const root = this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>:host{display:block}.row{display:flex;gap:8px}input{padding:8px;border:1px solid #9aa3b2;border-radius:6px;font:inherit}button{padding:8px 14px;border-radius:6px;border:1px solid #2f5bd3;background:#fff;color:#2f5bd3;font:inherit;cursor:pointer}.msg{margin:6px 0 0;font-size:14px}.ok{color:#137333}.bad{color:#b3261e}</style>
      <div class="row"><input id="promo" aria-label="Promo code" placeholder="SAVE10"><button id="apply" type="button">Apply</button></div><p class="msg" role="status"></p>`;
    const input = root.getElementById("promo"), msg = root.querySelector(".msg");
    root.getElementById("apply").addEventListener("click", async () => {
      const r = await api("POST", "/api/promo/check", { code: input.value });
      if (r.ok) { msg.className = "msg ok"; msg.textContent = `Code ${r.data.code} applied: ${r.data.percentOff}% off`; this.value = r.data.code; this.percentOff = r.data.percentOff; }
      else { msg.className = "msg bad"; msg.textContent = "That code isn't valid"; this.value = ""; this.percentOff = 0; }
      this.dispatchEvent(new CustomEvent("promo-change", { bubbles: true }));
    });
  }
}
customElements.define("promo-code", PromoCode);
