"use strict";
const tbody = document.querySelector("#products tbody"), search = document.getElementById("search"), count = document.getElementById("result-count");
const sortBtn = document.getElementById("sort-price"), none = document.getElementById("no-results");
let timer;
search.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => {                 // filters 300 ms after typing stops (a debounce)
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    tbody.querySelectorAll("tr").forEach(tr => { const hit = tr.querySelector(".name").textContent.toLowerCase().includes(q); tr.hidden = !hit; shown += hit; });
    count.textContent = `${shown} product${shown === 1 ? "" : "s"}`;
    none.hidden = shown > 0;
  }, 300);
});
sortBtn.addEventListener("click", () => {
  const dir = sortBtn.dataset.dir === "asc" ? "desc" : "asc";
  sortBtn.dataset.dir = dir;
  sortBtn.textContent = dir === "asc" ? "Sort by price ↑" : "Sort by price ↓";
  [...tbody.rows].sort((a, b) => (a.dataset.price - b.dataset.price) * (dir === "asc" ? 1 : -1)).forEach(r => tbody.appendChild(r));
});
document.querySelector('#products thead input[type=checkbox]').addEventListener("change", e => {
  tbody.querySelectorAll('input[type=checkbox]').forEach(b => { if (!b.closest("tr").hidden) b.checked = e.target.checked; });
});
tbody.addEventListener("click", async e => {
  const btn = e.target.closest("button.add");
  if (!btn || btn.disabled) return;
  const tr = btn.closest("tr"), name = tr.querySelector(".name").textContent;
  btn.disabled = true;
  const r = await api("POST", "/api/cart/items", { productId: Number(tr.dataset.id), quantity: 1 });
  btn.disabled = false;
  if (r.ok) { toast(`Added ${name} to your cart`); document.getElementById("cart-count").textContent = r.data.itemCount; }
  else toast(r.data && r.data.message ? r.data.message : "Couldn't add to cart");
});
