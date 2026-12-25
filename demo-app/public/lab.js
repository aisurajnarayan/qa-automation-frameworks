"use strict";
/* custom dropdown: a button + a listbox, not a <select> */
const dd = document.querySelector(".dropdown"), ddBtn = dd.querySelector("button"), ddList = dd.querySelector("[role=listbox]");
const openDd = open => { ddList.hidden = !open; ddBtn.setAttribute("aria-expanded", String(open)); };
ddBtn.addEventListener("click", () => openDd(ddList.hidden));
ddList.addEventListener("click", e => {
  const li = e.target.closest("[role=option]");
  if (!li) return;
  ddList.querySelectorAll("[role=option]").forEach(o => o.setAttribute("aria-selected", String(o === li)));
  ddBtn.textContent = li.textContent; document.getElementById("size-picked").textContent = li.textContent;
  openDd(false);
});

const vol = document.getElementById("volume");
vol.addEventListener("input", () => { document.getElementById("volume-out").textContent = vol.value; });

document.getElementById("load-report").addEventListener("click", () => {
  const sp = document.getElementById("spinner"), rep = document.getElementById("report");
  rep.hidden = true; sp.hidden = false;
  setTimeout(() => { sp.hidden = true; rep.hidden = false; }, 1200 + Math.random() * 1300);   // 1.2–2.5 s: never the same
});

const result = document.getElementById("dialog-result");
document.getElementById("btn-alert").addEventListener("click", () => { alert("Saved!"); result.textContent = "Alert closed"; });
document.getElementById("btn-confirm").addEventListener("click", () => { result.textContent = confirm("Delete this list?") ? "List deleted" : "Kept the list"; });
document.getElementById("btn-prompt").addEventListener("click", () => {
  const name = prompt("New name for the list", document.getElementById("list-name").textContent);
  if (name) document.getElementById("list-name").textContent = name;
  result.textContent = name ? "Renamed" : "Rename cancelled";
});

document.getElementById("shortcut-box").addEventListener("keydown", e => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); document.getElementById("saved").textContent = "Saved: " + e.target.value; }
});

/* drag to reorder with pointer events: works with Selenium Actions and Playwright mouse/dragTo */
const ol = document.getElementById("priority"), orderOut = document.getElementById("priority-order");
const showOrder = () => { orderOut.textContent = [...ol.children].map(li => li.textContent).join(" → "); };
showOrder();
let dragging = null;
ol.addEventListener("pointerdown", e => { const li = e.target.closest("li"); if (!li) return; dragging = li; li.classList.add("dragging"); e.preventDefault(); });
document.addEventListener("pointermove", e => {
  if (!dragging) return;
  const over = document.elementFromPoint(e.clientX, e.clientY);
  const li = over && over.closest("#priority li");
  if (!li || li === dragging) return;
  const items = [...ol.children];                 // moving up: goes before the target; moving down: after it
  ol.insertBefore(dragging, items.indexOf(dragging) > items.indexOf(li) ? li : li.nextSibling);
});
document.addEventListener("pointerup", () => { if (!dragging) return; dragging.classList.remove("dragging"); dragging = null; showOrder(); });
