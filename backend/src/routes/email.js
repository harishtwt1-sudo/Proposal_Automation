const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');
const emailService = require('../services/emailService');

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;

router.post('/send', auth, async (req, res, next) => {
  try {
    const { documentId, to, cc, subject, html, text, attachPdf } = req.body;

    if (!to || (Array.isArray(to) && to.length === 0)) {
      return res.status(400).json({ success: false, error: 'Recipient (to) is required' });
    }
    if (!subject) {
      return res.status(400).json({ success: false, error: 'Subject is required' });
    }

    const attachments = [];
    if (attachPdf && documentId) {
      const docRes = await db.query('SELECT id, document_number, pdf_path FROM documents WHERE id = $1', [documentId]);
      const doc = docRes.rows[0];
      if (!doc || !doc.pdf_path) {
        return res.status(400).json({
          success: false,
          error: 'PDF not generated yet for this document. Generate it first.'
        });
      }
      const fileOnDisk = path.join(__dirname, '..', '..', doc.pdf_path.replace(/^\//, ''));
      if (!fs.existsSync(fileOnDisk)) {
        return res.status(400).json({ success: false, error: 'PDF file missing on server' });
      }
      const stat = fs.statSync(fileOnDisk);
      if (stat.size > MAX_ATTACHMENT_BYTES) {
        return res.status(400).json({ success: false, error: 'PDF exceeds 10 MB limit' });
      }
      attachments.push({
        filename: path.basename(fileOnDisk),
        content: fs.readFileSync(fileOnDisk),
        contentType: 'application/pdf'
      });
    }

    const result = await emailService.sendEmail({
      to, cc, subject, html, text, attachments,
      meta: { documentId: documentId || null, userId: req.user.id, category: 'document' }
    });

    return res.json(result);
  } catch (err) { next(err); }
});

router.post('/test', auth, roles('admin'), async (req, res, next) => {
  try {
    const { to } = req.body;
    if (!to) return res.status(400).json({ success: false, error: 'Recipient (to) is required' });

    const result = await emailService.sendEmail({
      to,
      subject: 'Touchworld email test',
      html: '<p>This is a test email from Touchworld Proposal Automation.</p>',
      meta: { userId: req.user.id, category: 'test' }
    });
    res.json(result);
  } catch (err) { next(err); }
});

router.get('/documents/:id', auth, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT id, to_address, cc_address, subject, body_preview, attachment_names,
              provider, status, error_message, category, created_at
       FROM email_log
       WHERE document_id = $1
       ORDER BY created_at DESC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

module.exports = router;
