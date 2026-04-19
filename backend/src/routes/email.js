const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');
const emailService = require('../services/emailService');
const { getOwnershipFilter } = require('../middleware/ownership');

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

router.post('/bulk', auth, async (req, res, next) => {
  try {
    const { customerIds, subject, body } = req.body;
    if (!customerIds || !Array.isArray(customerIds) || customerIds.length === 0) {
      return res.status(400).json({ success: false, error: 'No customers selected' });
    }

    const placeholders = customerIds.map((_, i) => `$${i + 1}`).join(',');
    const params = [...customerIds];
    const ownFilter = getOwnershipFilter(req.user);
    let query = `SELECT id, company_name, email FROM customers WHERE id IN (${placeholders}) AND email IS NOT NULL AND email != ''`;
    
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}${params.length}`;
    }

    const custRes = await db.query(query, params);
    const customers = custRes.rows;

    if (customers.length === 0) {
      return res.status(400).json({ success: false, error: 'No valid customers found with emails' });
    }

    let sentCount = 0;
    let failedCount = 0;
    const errors = [];

    const sendPromises = customers.map(async (c) => {
      const personalizedSubject = (subject || '').replace(/\{\{company\}\}/g, c.company_name);
      
      // Basic formatting to convert newlines to <br/> if not already HTML
      let htmlBody = body || '';
      if (!htmlBody.includes('<p>') && !htmlBody.includes('<br>')) {
        htmlBody = htmlBody.replace(/\n/g, '<br/>');
      }
      const personalizedBody = htmlBody.replace(/\{\{company\}\}/g, c.company_name);

      const result = await emailService.sendEmail({
        to: c.email,
        subject: personalizedSubject,
        html: personalizedBody,
        text: (body || '').replace(/\{\{company\}\}/g, c.company_name),
        meta: { userId: req.user.id, category: 'bulk' }
      });
      
      if (result.success) {
        sentCount++;
      } else {
        failedCount++;
        errors.push({ company: c.company_name, error: result.error });
      }
    });

    await Promise.all(sendPromises);

    res.json({
      success: true,
      sent: sentCount,
      failed: failedCount,
      errors
    });

  } catch (err) { next(err); }
});

module.exports = router;
