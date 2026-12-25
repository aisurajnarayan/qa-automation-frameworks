"use strict";
// Runs inside the payment iframe. The parent page reads the fields through the frame (same origin).
const num = document.getElementById("card-number");
num.addEventListener("input", () => {
  const digits = num.value.replace(/\D/g, "").slice(0, 16);
  num.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");          // groups of 4 as you type
});
