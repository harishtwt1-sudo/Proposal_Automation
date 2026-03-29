const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');

// GET /api/v1/reports/summary
router.get('/summary', auth, async (req, res, next) => {
  try {
    const [docs, pending, customers, products] = await Promise.all([
      db.query("SELECT type, COUNT(*) as count, SUM(grand_total) as total FROM documents GROUP BY type"),
      db.query("SELECT COUNT(*) as count FROM documents WHERE status = 'approval_required'"),
      db.query("SELECT COUNT(*) as count FROM customers"),
      db.query("SELECT COUNT(*) as count FROM products WHERE is_active = true"),
    ]);

    const renewalsDue = await db.query(`
      SELECT COUNT(*) as count FROM documents
      WHERE type IN ('quotation', 'renewal')
      AND status IN ('sent', 'won', 'approved')
      AND validity_date <= CURRENT_DATE + INTERVAL '30 days'
      AND validity_date >= CURRENT_DATE
    `);

    res.json({
      documents: docs.rows,
      pending_approvals: parseInt(pending.rows[0].count),
      total_customers: parseInt(customers.rows[0].count),
      active_products: parseInt(products.rows[0].count),
      renewals_due_30_days: parseInt(renewalsDue.rows[0].count),
    });
  } catch (err) { next(err); }
});

// GET /api/v1/reports/quotations?from=&to=
router.get('/quotations', auth, async (req, res, next) => {
  try {
    const { from, to } = req.query;
    let where = '';
    const params = [];
    if (from) { where += ' AND d.document_date >= $1'; params.push(from); }
    if (to) { where += ` AND d.document_date <= $${params.length + 1}`; params.push(to); }

    const result = await db.query(`
      SELECT d.*, c.company_name, u.name as salesperson_name
      FROM documents d
      LEFT JOIN customers c ON d.customer_id = c.id
      LEFT JOIN users u ON d.salesperson_id = u.id
      WHERE d.type = 'quotation' ${where}
      ORDER BY d.document_date DESC
    `, params);
    res.json(result.rows);
  } catch (err) { next(err); }
});

// GET /api/v1/reports/revenue
router.get('/revenue', auth, async (req, res, next) => {
  try {
    const bySalesperson = await db.query(`
      SELECT u.name as salesperson, COUNT(*) as count, SUM(d.grand_total) as total
      FROM documents d
      LEFT JOIN users u ON d.salesperson_id = u.id
      WHERE d.status IN ('sent', 'won', 'approved')
      GROUP BY u.name ORDER BY total DESC
    `);

    const byCategory = await db.query(`
      SELECT c.name as category, COUNT(DISTINCT d.id) as doc_count, SUM(di.line_total) as total
      FROM document_items di
      JOIN documents d ON di.document_id = d.id
      JOIN products p ON di.product_id = p.id
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE d.status IN ('sent', 'won', 'approved')
      GROUP BY c.name ORDER BY total DESC
    `);

    res.json({ by_salesperson: bySalesperson.rows, by_category: byCategory.rows });
  } catch (err) { next(err); }
});

// GET /api/v1/reports/renewals
router.get('/renewals', auth, async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT d.*, c.company_name, c.contact_person, u.name as salesperson_name
      FROM documents d
      LEFT JOIN customers c ON d.customer_id = c.id
      LEFT JOIN users u ON d.salesperson_id = u.id
      WHERE d.type IN ('quotation', 'renewal')
      AND d.status IN ('sent', 'won', 'approved')
      AND d.validity_date <= CURRENT_DATE + INTERVAL '90 days'
      ORDER BY d.validity_date ASC
    `);
    res.json(result.rows);
  } catch (err) { next(err); }
});

module.exports = router;
