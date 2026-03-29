// Generate document numbers like TW-QT-2026-0001, TW-PR-2026-0001, TW-RN-2026-0001
const db = require('../config/db');

const prefixes = {
  quotation: 'QT',
  proposal: 'PR',
  renewal: 'RN',
};

async function generateDocNumber(type) {
  const prefix = prefixes[type] || 'DC';
  const year = new Date().getFullYear();
  const pattern = `TW-${prefix}-${year}-%`;

  const result = await db.query(
    `SELECT document_number FROM documents
     WHERE document_number LIKE $1
     ORDER BY document_number DESC LIMIT 1`,
    [pattern]
  );

  let seq = 1;
  if (result.rows.length > 0) {
    const last = result.rows[0].document_number;
    const lastSeq = parseInt(last.split('-').pop(), 10);
    seq = lastSeq + 1;
  }

  return `TW-${prefix}-${year}-${String(seq).padStart(4, '0')}`;
}

module.exports = { generateDocNumber };
