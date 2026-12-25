"use strict";
document.getElementById("avatar-form").addEventListener("submit", async e => {
  e.preventDefault();
  const file = document.getElementById("avatar").files[0], out = document.getElementById("avatar-result");
  if (!file) { out.textContent = "Choose a file first."; return; }
  const fd = new FormData();
  fd.append("avatar", file);
  const res = await fetch("/api/account/avatar", { method: "POST", body: fd, credentials: "same-origin" });
  const data = await res.json();
  out.textContent = res.ok ? `Uploaded ${data.fileName} (${data.size} bytes)` : data.message;
});
