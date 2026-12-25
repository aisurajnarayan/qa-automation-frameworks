"use strict";
const form = document.getElementById("checkout-form"), error = form.querySelector(".error");
const subtotal = JSON.parse(document.getElementById("cart-data").textContent).subtotal;
const promo = form.querySelector("promo-code"), usd = n => "$" + n.toFixed(2);
function totals() {
  const discount = Math.round(subtotal * (promo.percentOff || 0)) / 100;
  const shipping = form.method.value === "express" ? 9.99 : 0;
  document.getElementById("sum-discount").textContent = usd(discount);
  document.getElementById("sum-shipping").textContent = usd(shipping);
  document.getElementById("sum-total").textContent = usd(Math.round((subtotal - discount + shipping) * 100) / 100);
}
form.addEventListener("change", totals);
form.addEventListener("promo-change", totals);

/* city autocomplete: suggestions arrive from the server after a short delay */
const city = document.getElementById("ship-city"), list = document.getElementById("city-options");
let cityTimer;
city.addEventListener("input", () => {
  clearTimeout(cityTimer);
  cityTimer = setTimeout(async () => {
    const r = await api("GET", "/api/cities?q=" + encodeURIComponent(city.value));
    list.innerHTML = r.data.items.map(c => `<li role="option">${c}</li>`).join("");
    list.hidden = !r.data.items.length;
    city.setAttribute("aria-expanded", String(!list.hidden));
  }, 200);
});
list.addEventListener("mousedown", e => {
  const li = e.target.closest("li");
  if (!li) return;
  e.preventDefault();
  city.value = li.textContent; list.hidden = true; city.setAttribute("aria-expanded", "false");
});
city.addEventListener("blur", () => setTimeout(() => { list.hidden = true; city.setAttribute("aria-expanded", "false"); }, 100));

form.addEventListener("submit", async e => {
  e.preventDefault();
  error.hidden = true;
  const frame = document.getElementById("payment-frame").contentDocument;
  const body = {
    shipping: { name: form.name.value, address: form.address.value, city: form.city.value, country: form.country.value, deliveryDate: form.deliveryDate.value || null, method: form.method.value },
    giftWrap: form.giftWrap.checked, promoCode: promo.value || null, acceptTerms: form.acceptTerms.checked,
    payment: { cardNumber: frame.getElementById("card-number").value }
  };
  const btn = document.getElementById("place-order");
  btn.disabled = true; btn.textContent = "Placing order…";
  const r = await api("POST", "/api/orders", body);
  if (r.ok) { location.href = "/orders/" + r.data.orderId; return; }
  btn.disabled = false; btn.textContent = "Place order";
  error.textContent = r.data && r.data.message ? r.data.message : "Couldn't place the order";
  error.hidden = false;
});
