"use strict";
const form = document.getElementById("login-form"), error = form.querySelector(".error");
form.addEventListener("submit", async e => {
  e.preventDefault();
  error.hidden = true;
  const email = form.email.value.trim(), password = form.password.value;
  if (!email || !password) { error.textContent = "Enter your email and password"; error.hidden = false; return; }
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  const r = await api("POST", "/api/auth/login", { email, password });
  btn.disabled = false;
  if (r.ok) {
    const next = new URLSearchParams(location.search).get("next");
    location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/products";
  } else {
    error.textContent = r.status === 401 ? "Email or password is wrong" : "Something went wrong. Try again.";
    error.hidden = false;
  }
});
