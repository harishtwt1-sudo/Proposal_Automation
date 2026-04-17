const { v4: uuid } = require('uuid');
const db = require('../config/db');

const SECRET_KEYS = new Set([
  'email_smtp_pass',
  'email_sendgrid_api_key',
  'email_resend_api_key'
]);

async function loadSettings() {
  const res = await db.query('SELECT key, value FROM settings');
  const out = {};
  res.rows.forEach(r => { out[r.key] = r.value; });
  return out;
}

function stripHtml(html = '') {
  return String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 500);
}

async function writeLog({ meta, to, cc, subject, html, attachmentNames, provider, status, errorMessage, messageId }) {
  try {
    await db.query(
      `INSERT INTO email_log
       (id, document_id, user_id, to_address, cc_address, subject, body_preview,
        attachment_names, provider, status, error_message, message_id, category, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, NOW())`,
      [
        uuid(),
        meta?.documentId || null,
        meta?.userId || null,
        Array.isArray(to) ? to.join(',') : to,
        Array.isArray(cc) ? cc.join(',') : (cc || null),
        subject || null,
        stripHtml(html),
        attachmentNames && attachmentNames.length ? attachmentNames.join(',') : null,
        provider || null,
        status,
        errorMessage || null,
        messageId || null,
        meta?.category || 'document'
      ]
    );
  } catch (e) {
    console.error('email_log insert failed:', e.message);
  }
}

async function buildTransport(settings) {
  const provider = settings.email_provider;
  if (provider === 'smtp') {
    const nodemailer = require('nodemailer');
    if (!settings.email_smtp_host || !settings.email_smtp_port) {
      throw new Error('SMTP host/port not configured');
    }
    return {
      provider: 'smtp',
      send: async (msg) => {
        const transporter = nodemailer.createTransport({
          host: settings.email_smtp_host,
          port: Number(settings.email_smtp_port),
          secure: String(settings.email_smtp_secure) === 'true',
          auth: settings.email_smtp_user
            ? { user: settings.email_smtp_user, pass: settings.email_smtp_pass }
            : undefined
        });
        const info = await transporter.sendMail(msg);
        return info.messageId;
      }
    };
  }
  throw new Error(`Unsupported email provider: ${provider || '(unset)'}`);
}

async function sendEmail({ to, cc, subject, html, text, attachments = [], meta = {} }) {
  const attachmentNames = attachments.map(a => a.filename).filter(Boolean);

  let settings;
  try {
    settings = await loadSettings();
  } catch (e) {
    await writeLog({ meta, to, cc, subject, html, attachmentNames,
      provider: null, status: 'failed',
      errorMessage: `Failed to load settings: ${e.message}` });
    return { success: false, error: 'Email not configured. Set it up in Settings.' };
  }

  if (!settings.email_provider) {
    await writeLog({ meta, to, cc, subject, html, attachmentNames,
      provider: null, status: 'failed',
      errorMessage: 'email_provider not set' });
    return { success: false, error: 'Email not configured. Set it up in Settings.' };
  }

  const fromAddress = settings.email_from_address;
  const fromName = settings.email_from_name || 'Touchworld';
  if (!fromAddress) {
    await writeLog({ meta, to, cc, subject, html, attachmentNames,
      provider: settings.email_provider, status: 'failed',
      errorMessage: 'email_from_address not set' });
    return { success: false, error: 'Email not configured. Set it up in Settings.' };
  }

  let transport;
  try {
    transport = await buildTransport(settings);
  } catch (e) {
    await writeLog({ meta, to, cc, subject, html, attachmentNames,
      provider: settings.email_provider, status: 'failed', errorMessage: e.message });
    return { success: false, error: 'Email not configured. Set it up in Settings.' };
  }

  try {
    const messageId = await transport.send({
      from: `"${fromName}" <${fromAddress}>`,
      to, cc, subject, html, text, attachments
    });
    await writeLog({ meta, to, cc, subject, html, attachmentNames,
      provider: transport.provider, status: 'sent', messageId });
    return { success: true, messageId };
  } catch (e) {
    await writeLog({ meta, to, cc, subject, html, attachmentNames,
      provider: transport.provider, status: 'failed', errorMessage: e.message });
    return { success: false, error: e.message };
  }
}

module.exports = { sendEmail, SECRET_KEYS };
