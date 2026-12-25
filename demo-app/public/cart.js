"use strict";
const table = document.getElementById("cart");
if (table) {
  table.addEventListener("change", async e => {
    if (!e.target.classList.contains("qty")) return;
    const tr = e.target.closest("tr"), q = Number(e.target.value);
    const r = await api("PATCH", `/api/cart/items/${tr.dataset.productId}`, { quantity: q });
    if (r.ok) location.reload();
    else { toast(r.data.message); e.target.value = e.target.defaultValue; }
  });
  table.addEventListener("click", async e => {
    const btn = e.target.closest("button.remove");
    if (!btn) return;
    const tr = btn.closest("tr"), name = tr.querySelector(".name").textContent;
    if (!confirm(`Remove ${name} from your cart?`)) return;      // a native confirm dialog
    const r = await api("DELETE", `/api/cart/items/${tr.dataset.productId}`);
    if (r.status === 204) location.reload();
  });
}
