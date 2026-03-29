function calcLineTotal(quantity, unitPrice, discountPct = 0) {
  const base = quantity * unitPrice;
  const discount = base * (discountPct / 100);
  return Math.round((base - discount) * 100) / 100;
}

function calcVat(amount, vatRate = 5) {
  return Math.round(amount * (vatRate / 100) * 100) / 100;
}

function calcDocumentTotals(items) {
  let subtotal = 0;
  let vatTotal = 0;
  let renewalTotal = 0;

  for (const item of items) {
    const lineTotal = calcLineTotal(item.quantity, item.unit_price, item.discount_pct);
    subtotal += lineTotal;
    vatTotal += calcVat(lineTotal, item.vat_rate || 5);
    if (item.renewal_price) {
      renewalTotal += item.renewal_price * item.quantity;
    }
  }

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    vat_total: Math.round(vatTotal * 100) / 100,
    grand_total: Math.round((subtotal + vatTotal) * 100) / 100,
    renewal_total: Math.round(renewalTotal * 100) / 100,
  };
}

module.exports = { calcLineTotal, calcVat, calcDocumentTotals };
