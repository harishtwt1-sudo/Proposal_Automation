const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const { documentValidator } = require('../validators');
const validate = require('../middleware/validate');
const { generateDocNumber } = require('../utils/docNumber');
const { calcLineTotal, calcVat, calcDocumentTotals } = require('../utils/calculations');
const pdfService = require('../services/pdfService');
const emailService = require('../services/emailService');
const { approvalRequestEmail } = require('../services/emailTemplates');
const { getOwnershipFilter } = require('../middleware/ownership');

async function notifyApprovers({ documentId, documentNumber, preparedBy, grandTotal }) {
  try {
    const res = await db.query(
      `SELECT email FROM users WHERE role IN ('admin', 'manager') AND is_active = 1 AND email IS NOT NULL`
    );
    const recipients = res.rows.map(r => r.email).filter(Boolean);
    if (recipients.length === 0) return;
    const appUrl = process.env.APP_URL ? `${process.env.APP_URL}/documents/${documentId}` : null;
    const { subject, html } = approvalRequestEmail({ documentNumber, preparedBy, grandTotal, appUrl });
    await emailService.sendEmail({
      to: recipients,
      subject, html,
      meta: { documentId, category: 'approval' }
    });
  } catch (e) {
    console.error('notifyApprovers failed:', e.message);
  }
}

// GET /api/v1/documents?type=&status=&search=&page=&limit=
router.get('/', auth, async (req, res, next) => {
  try {
    const { type, status, search, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    let where = [];
    let params = [];
    let idx = 1;

    if (type) { where.push(`d.type = $${idx++}`); params.push(type); }
    if (status) { where.push(`d.status = $${idx++}`); params.push(status); }
    if (search) {
      where.push(`(d.document_number ILIKE $${idx} OR c.company_name ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    const ownFilter = getOwnershipFilter(req.user, 'd');
    if (ownFilter.sql) {
      where.push(`${ownFilter.sql}${idx++}`);
      params.push(ownFilter.param);
    }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const query = `
      SELECT d.*, c.company_name, c.contact_person, u.name as salesperson_name
      FROM documents d
      LEFT JOIN customers c ON d.customer_id = c.id
      LEFT JOIN users u ON d.salesperson_id = u.id
      ${whereClause}
      ORDER BY d.created_at DESC
      LIMIT $${idx} OFFSET $${idx + 1}
    `;
    params.push(limit, offset);

    const countQuery = `
      SELECT COUNT(*) FROM documents d
      LEFT JOIN customers c ON d.customer_id = c.id
      ${whereClause}
    `;

    const [data, count] = await Promise.all([
      db.query(query, params),
      db.query(countQuery, params.slice(0, -2)),
    ]);

    res.json({ data: data.rows, total: parseInt(count.rows[0].count), page: parseInt(page) });
  } catch (err) { next(err); }
});

// GET /api/v1/documents/:id
router.get('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user, 'd');
    const params = [req.params.id];
    let query = `
      SELECT d.*, c.company_name, c.contact_person, c.email as customer_email,
             c.mobile as customer_mobile, c.address as customer_address, c.emirate,
             c.country, c.vat_trn, c.office_phone as customer_office_phone,
             u.name as salesperson_name, t.name as template_name
      FROM documents d
      LEFT JOIN customers c ON d.customer_id = c.id
      LEFT JOIN users u ON d.salesperson_id = u.id
      LEFT JOIN templates t ON d.template_id = t.id
      WHERE d.id = $1
    `;
    
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}2`;
    }

    const doc = await db.query(query, params);

    if (doc.rows.length === 0) return res.status(404).json({ error: 'Document not found' });

    const items = await db.query(`
      SELECT di.*, p.name as product_name, p.product_code
      FROM document_items di
      LEFT JOIN products p ON di.product_id = p.id
      WHERE di.document_id = $1
      ORDER BY di.sort_order
    `, [req.params.id]);

    res.json({ ...doc.rows[0], items: items.rows });
  } catch (err) { next(err); }
});

// POST /api/v1/documents
router.post('/', auth, documentValidator, validate, async (req, res, next) => {
  try {
    const {
      type, customer_id, template_id, prepared_by, reference_number,
      document_date, validity_date, terms, payment_terms, sections, notes, items
    } = req.body;

    const document_number = await generateDocNumber(type);
    const totals = items ? calcDocumentTotals(items) : { subtotal: 0, vat_total: 0, grand_total: 0, renewal_total: 0 };

    // Check if approval is needed
    let status = 'draft';
    if (items && items.length > 0) {
      const needsApproval = await checkApprovalNeeded(items);
      if (needsApproval) {
          status = 'approval_required';
          const { sendAdminApprovalRequest } = require('../services/telegramBot');
          sendAdminApprovalRequest(null, document_number, prepared_by || req.user.name, totals.grand_total, 0);
      }
    }

    const result = await db.query(
      `INSERT INTO documents (id, document_number, reference_number, type, customer_id, template_id,
       created_by, prepared_by, salesperson_id, document_date, validity_date, status,
       subtotal, vat_total, grand_total, renewal_total, terms, payment_terms, sections, notes, created_at, updated_at)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19, NOW(), NOW())
       RETURNING *`,
      [document_number, reference_number, type, customer_id, template_id,
       req.user.id, prepared_by || req.user.name, req.user.id,
       document_date || new Date().toISOString().split('T')[0],
       validity_date, status,
       totals.subtotal, totals.vat_total, totals.grand_total, totals.renewal_total,
       terms, payment_terms, JSON.stringify(sections || []), notes]
    );

    const docId = result.rows[0].id;

    if (status === 'approval_required') {
      notifyApprovers({
        documentId: docId,
        documentNumber: document_number,
        preparedBy: prepared_by || req.user.name,
        grandTotal: totals.grand_total
      });
    }

    // Insert items
    if (items && items.length > 0) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const lt = calcLineTotal(item.quantity, item.unit_price, item.discount_pct);
        await db.query(
          `INSERT INTO document_items (id, document_id, product_id, description, quantity, unit_price, discount_pct, vat_rate, line_total, renewal_price, sort_order)
           VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [docId, item.product_id, item.description, item.quantity, item.unit_price, item.discount_pct || 0, item.vat_rate || 5, lt, item.renewal_price || 0, i + 1]
        );
      }
    }

    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/documents/:id
router.put('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      const checkRes = await db.query(`SELECT id FROM documents WHERE id = $1 AND ${ownFilter.sql}2`, [req.params.id, ownFilter.param]);
      if (checkRes.rows.length === 0) return res.status(404).json({ error: 'Document not found' });
    }

    const {
      customer_id, template_id, prepared_by, reference_number,
      document_date, validity_date, terms, payment_terms, sections, notes, items
    } = req.body;
    let { status } = req.body;

    const totals = items ? calcDocumentTotals(items) : null;
    
    // Approval Check Override
    if (items) {
      const { checkApprovalNeeded } = require('../utils/calculations');
      const needsApproval = await checkApprovalNeeded(items);
      if (needsApproval && (status === 'draft' || !status)) {
        status = 'approval_required';
        const { sendAdminApprovalRequest } = require('../services/telegramBot');
        sendAdminApprovalRequest(null, reference_number || 'Update', prepared_by || req.user.name, totals.grand_total, 0);
        notifyApprovers({
          documentId: req.params.id,
          documentNumber: reference_number || 'Update',
          preparedBy: prepared_by || req.user.name,
          grandTotal: totals.grand_total
        });
      }
    }

    let updateFields = [];
    let params = [];
    let idx = 1;

    const fields = { customer_id, template_id, prepared_by, reference_number, document_date, validity_date, status, terms, payment_terms, notes };
    for (const [key, val] of Object.entries(fields)) {
      if (val !== undefined) {
        updateFields.push(`${key} = $${idx++}`);
        params.push(val);
      }
    }

    if (sections !== undefined) {
      updateFields.push(`sections = $${idx++}`);
      params.push(JSON.stringify(sections));
    }

    if (totals) {
      updateFields.push(`subtotal = $${idx++}`);
      params.push(totals.subtotal);
      updateFields.push(`vat_total = $${idx++}`);
      params.push(totals.vat_total);
      updateFields.push(`grand_total = $${idx++}`);
      params.push(totals.grand_total);
      updateFields.push(`renewal_total = $${idx++}`);
      params.push(totals.renewal_total);
    }

    updateFields.push('updated_at = NOW()');
    params.push(req.params.id);

    const result = await db.query(
      `UPDATE documents SET ${updateFields.join(', ')} WHERE id = $${idx} RETURNING *`,
      params
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Document not found' });

    // Replace items if provided
    if (items) {
      await db.query('DELETE FROM document_items WHERE document_id = $1', [req.params.id]);
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const lt = calcLineTotal(item.quantity, item.unit_price, item.discount_pct);
        await db.query(
          `INSERT INTO document_items (id, document_id, product_id, description, quantity, unit_price, discount_pct, vat_rate, line_total, renewal_price, sort_order)
           VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [req.params.id, item.product_id, item.description, item.quantity, item.unit_price, item.discount_pct || 0, item.vat_rate || 5, lt, item.renewal_price || 0, i + 1]
        );
      }
    }

    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/documents/:id/generate-pdf
router.post('/:id/generate-pdf', auth, async (req, res, next) => {
  try {
    const { htmlBody } = req.body;
    if (!htmlBody) return res.status(400).json({ error: 'htmlBody is required. Provide the full HTML string to render.' });

    const ownFilter = getOwnershipFilter(req.user);
    const params = [req.params.id];
    let query = 'SELECT * FROM documents WHERE id = $1';
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}2`;
    }

    const doc = await db.query(query, params);
    if (doc.rows.length === 0) return res.status(404).json({ error: 'Document not found' });

    const pdfUrl = await pdfService.generatePdfFromHtml(htmlBody, doc.rows[0]);
    res.json({ pdf_path: pdfUrl, url: pdfUrl });
  } catch (err) { next(err); }
});

// POST /api/v1/documents/:id/send
router.post('/:id/send', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      const checkRes = await db.query(`SELECT id FROM documents WHERE id = $1 AND ${ownFilter.sql}2`, [req.params.id, ownFilter.param]);
      if (checkRes.rows.length === 0) return res.status(404).json({ error: 'Document not found' });
    }

    await db.query("UPDATE documents SET status = 'sent', updated_at = NOW() WHERE id = $1", [req.params.id]);
    res.json({ message: 'Document marked as sent' });
  } catch (err) { next(err); }
});

// POST /api/v1/documents/:id/renew
router.post('/:id/renew', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    const params = [req.params.id];
    let query = 'SELECT * FROM documents WHERE id = $1';
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}2`;
    }

    const src = await db.query(query, params);
    if (src.rows.length === 0) return res.status(404).json({ error: 'Document not found' });
    const d = src.rows[0];

    const document_number = await generateDocNumber('renewal');
    const today = new Date().toISOString().split('T')[0];
    const validityDate = new Date();
    validityDate.setDate(validityDate.getDate() + 30);

    const result = await db.query(
      `INSERT INTO documents (id, document_number, type, customer_id, template_id,
       created_by, prepared_by, salesperson_id, document_date, validity_date, status,
       terms, payment_terms, sections, notes, parent_document_id, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, 'renewal', $2, $3, $4, $5, $6, $7, $8, 'draft',
       $9, $10, $11, $12, $13, NOW(), NOW()) RETURNING *`,
      [document_number, d.customer_id, d.template_id, req.user.id, d.prepared_by,
       d.salesperson_id, today, validityDate.toISOString().split('T')[0],
       d.terms, d.payment_terms, JSON.stringify(d.sections || []), d.notes, d.id]
    );

    // Copy items with renewal prices
    const items = await db.query('SELECT * FROM document_items WHERE document_id = $1 ORDER BY sort_order', [req.params.id]);
    for (const item of items.rows) {
      await db.query(
        `INSERT INTO document_items (id, document_id, product_id, description, quantity, unit_price, discount_pct, vat_rate, line_total, renewal_price, sort_order)
         VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [result.rows[0].id, item.product_id, item.description, item.quantity,
         item.renewal_price || item.unit_price, item.discount_pct, item.vat_rate,
         calcLineTotal(item.quantity, item.renewal_price || item.unit_price, item.discount_pct),
         item.renewal_price, item.sort_order]
      );
    }

    // Mark original as renewed
    await db.query("UPDATE documents SET status = 'renewed', updated_at = NOW() WHERE id = $1", [req.params.id]);

    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// DELETE /api/v1/documents/:id
router.delete('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      const checkRes = await db.query(`SELECT id FROM documents WHERE id = $1 AND ${ownFilter.sql}2`, [req.params.id, ownFilter.param]);
      if (checkRes.rows.length === 0) return res.status(404).json({ error: 'Document not found' });
    }

    await db.query('DELETE FROM document_items WHERE document_id = $1', [req.params.id]);
    await db.query('DELETE FROM documents WHERE id = $1', [req.params.id]);
    res.json({ message: 'Document deleted' });
  } catch (err) { next(err); }
});

// Helper: check if any item price is below standard price
async function checkApprovalNeeded(items) {
  for (const item of items) {
    if (!item.product_id) continue;
    const pl = await db.query(
      `SELECT standard_price, approval_trigger_price FROM price_lists
       WHERE product_id = $1 ORDER BY effective_date DESC, version DESC LIMIT 1`,
      [item.product_id]
    );
    if (pl.rows.length > 0) {
      const triggerPrice = pl.rows[0].approval_trigger_price || pl.rows[0].standard_price;
      if (item.unit_price < triggerPrice) return true;
    }
  }
  return false;
}

module.exports = router;
