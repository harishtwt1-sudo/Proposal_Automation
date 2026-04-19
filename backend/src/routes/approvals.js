const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');
const emailService = require('../services/emailService');
const { approvalDecisionEmail } = require('../services/emailTemplates');
const { getOwnershipFilter } = require('../middleware/ownership');

async function notifyCreatorDecision({ documentId, decision, approverName, comment }) {
  try {
    const res = await db.query(
      `SELECT d.document_number, u.email AS creator_email
       FROM documents d
       LEFT JOIN users u ON u.id = d.created_by
       WHERE d.id = $1`,
      [documentId]
    );
    const row = res.rows[0];
    if (!row || !row.creator_email) return;
    const appUrl = process.env.APP_URL ? `${process.env.APP_URL}/documents/${documentId}` : null;
    const { subject, html } = approvalDecisionEmail({
      documentNumber: row.document_number,
      decision, approverName, comment, appUrl
    });
    await emailService.sendEmail({
      to: row.creator_email,
      subject, html,
      meta: { documentId, category: 'approval' }
    });
  } catch (e) {
    console.error('notifyCreatorDecision failed:', e.message);
  }
}

// GET /api/v1/approvals - pending approvals
router.get('/', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user, 'd');
    let where = "WHERE d.status = 'approval_required'";
    const params = [];
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      where += ` AND ${ownFilter.sql}1`;
    }

    const result = await db.query(`
      SELECT d.*, c.company_name, c.contact_person, u.name as salesperson_name
      FROM documents d
      LEFT JOIN customers c ON d.customer_id = c.id
      LEFT JOIN users u ON d.salesperson_id = u.id
      ${where}
      ORDER BY d.created_at DESC
    `, params);
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/v1/approvals/:documentId/approve
router.post('/:documentId/approve', auth, roles('admin', 'manager'), async (req, res, next) => {
  try {
    const { comment } = req.body;
    await db.query(
      `UPDATE documents SET status = 'approved', approved_by = $1, approved_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [req.user.id, req.params.documentId]
    );
    await db.query(
      `INSERT INTO approval_logs (id, document_id, action, comment, acted_by, created_at)
       VALUES (gen_random_uuid(), $1, 'approved', $2, $3, NOW())`,
      [req.params.documentId, comment, req.user.id]
    );
    notifyCreatorDecision({
      documentId: req.params.documentId,
      decision: 'approved',
      approverName: req.user.name,
      comment
    });
    res.json({ message: 'Document approved' });
  } catch (err) { next(err); }
});

// POST /api/v1/approvals/:documentId/reject
router.post('/:documentId/reject', auth, roles('admin', 'manager'), async (req, res, next) => {
  try {
    const { comment } = req.body;
    await db.query(
      `UPDATE documents SET status = 'rejected', updated_at = NOW() WHERE id = $1`,
      [req.params.documentId]
    );
    await db.query(
      `INSERT INTO approval_logs (id, document_id, action, comment, acted_by, created_at)
       VALUES (gen_random_uuid(), $1, 'rejected', $2, $3, NOW())`,
      [req.params.documentId, comment, req.user.id]
    );
    notifyCreatorDecision({
      documentId: req.params.documentId,
      decision: 'rejected',
      approverName: req.user.name,
      comment
    });
    res.json({ message: 'Document rejected' });
  } catch (err) { next(err); }
});

// GET /api/v1/approvals/:documentId/history
router.get('/:documentId/history', auth, async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT al.*, u.name as acted_by_name
      FROM approval_logs al
      LEFT JOIN users u ON al.acted_by = u.id
      WHERE al.document_id = $1
      ORDER BY al.created_at DESC
    `, [req.params.documentId]);
    res.json(result.rows);
  } catch (err) { next(err); }
});

module.exports = router;
