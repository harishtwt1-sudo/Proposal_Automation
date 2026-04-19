# Email Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a general-purpose email capability used both to send generated proposals/quotes (PDF attached) to customers and to notify approvers/creators on approval events, with provider configurable at runtime via Settings and a minimal per-document send log.

**Architecture:** Single backend `emailService` with a pluggable transport chosen from Settings (`smtp` / `sendgrid` / `resend`). Service always returns `{ success, messageId?, error? }`, writes an `email_log` row for every attempt, and never throws. Three new HTTP routes (`/email/send`, `/email/test`, `/documents/:id/emails`), server-side hooks in the document-submit and approve/reject paths, and three frontend touchpoints (Send Email modal on the document page, Email history list, Settings "Email" tab).

**Tech Stack:** Node.js / Express, PostgreSQL via `pg` (with `db.query`), Nodemailer, `@sendgrid/mail`, `resend` SDK, Jest + supertest for backend tests, Next.js (App Router) on the frontend.

**Spec:** [docs/superpowers/specs/2026-04-17-email-features-design.md](../specs/2026-04-17-email-features-design.md)

---

## File Structure

**New backend files:**
- `backend/src/services/emailService.js` — transport selection, send, log-writing, `{ success, error }` contract
- `backend/src/services/emailTemplates.js` — small pure helpers producing HTML bodies for approval-submit, approved, rejected
- `backend/src/routes/email.js` — `POST /send`, `POST /test`, and the document-scoped `GET /documents/:id/emails`
- `backend/tests/emailService.test.js`
- `backend/tests/emailRoutes.test.js`
- `backend/jest.config.js`

**Modified backend files:**
- `backend/src/db/migrate.js` — add `email_log` table and its indexes
- `backend/src/app.js` — mount `/api/v1/email`
- `backend/src/routes/documents.js` — call `emailService.sendApprovalRequest` next to the existing Telegram call when a doc enters `approval_required`
- `backend/src/routes/approvals.js` — call `emailService.sendApprovalDecision` after approve/reject
- `backend/package.json` — add `nodemailer`, `@sendgrid/mail`, `resend`, and dev-deps `jest`, `supertest`

**New frontend files:**
- `frontend/src/app/documents/[id]/SendEmailModal.js`
- `frontend/src/app/documents/[id]/EmailHistory.js`
- `frontend/src/app/settings/EmailSettings.js` (or inline inside existing Settings page — see Task 9)

**Modified frontend files:**
- `frontend/src/app/documents/[id]/page.js` — add "Send Email" button, render `SendEmailModal` and `EmailHistory`
- `frontend/src/app/settings/page.js` (or wherever Settings currently lives) — add Email tab

---

## Task 1: Install dependencies and set up Jest

**Files:**
- Modify: `backend/package.json`
- Create: `backend/jest.config.js`
- Create: `backend/tests/.gitkeep`

- [ ] **Step 1: Install runtime dependencies**

Run from `backend/`:
```
npm install nodemailer @sendgrid/mail resend
```

- [ ] **Step 2: Install dev dependencies**

Run from `backend/`:
```
npm install -D jest supertest
```

- [ ] **Step 3: Add `test` script to `backend/package.json`**

In the `"scripts"` block, add:
```json
"test": "jest --runInBand"
```

- [ ] **Step 4: Create `backend/jest.config.js`**

```js
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/tests/**/*.test.js'],
  clearMocks: true,
  verbose: true
};
```

- [ ] **Step 5: Create `backend/tests/.gitkeep`** (empty file) so the directory is tracked.

- [ ] **Step 6: Verify Jest runs with zero tests**

Run from `backend/`:
```
npm test
```
Expected: Jest exits with "No tests found" warning, non-zero exit acceptable for this bootstrap — do NOT fail the task on that.

- [ ] **Step 7: Commit**

```
git add backend/package.json backend/package-lock.json backend/jest.config.js backend/tests/.gitkeep
git commit -m "chore(email): add email deps and jest setup"
```

---

## Task 2: Add `email_log` migration

**Files:**
- Modify: `backend/src/db/migrate.js`

- [ ] **Step 1: Add the `email_log` table statement**

In `backend/src/db/migrate.js`, inside the `statements` array immediately after the Settings table and before the `// Indexes` comment, add:

```js
// Email Log
`CREATE TABLE IF NOT EXISTS email_log (
  id TEXT PRIMARY KEY,
  document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id),
  to_address TEXT NOT NULL,
  cc_address TEXT,
  subject TEXT,
  body_preview TEXT,
  attachment_names TEXT,
  provider TEXT,
  status TEXT NOT NULL,
  error_message TEXT,
  message_id TEXT,
  category TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
)`,
```

- [ ] **Step 2: Add the indexes**

In the same `statements` array, inside the `// Indexes` block at the bottom, append:

```js
`CREATE INDEX IF NOT EXISTS idx_email_log_document ON email_log(document_id)`,
`CREATE INDEX IF NOT EXISTS idx_email_log_created ON email_log(created_at DESC)`
```

- [ ] **Step 3: Run the migration**

From `backend/`:
```
npm run migrate
```
Expected output: `✅ All tables created successfully` and no errors.

- [ ] **Step 4: Commit**

```
git add backend/src/db/migrate.js
git commit -m "feat(db): add email_log table and indexes"
```

---

## Task 3: Write the failing test for `emailService.sendEmail` happy path

**Files:**
- Create: `backend/tests/emailService.test.js`

- [ ] **Step 1: Create the test file with a single failing test**

```js
// backend/tests/emailService.test.js
jest.mock('../src/config/db', () => ({
  query: jest.fn()
}));

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: jest.fn(async () => ({ messageId: 'mock-msg-1' }))
  }))
}));

const db = require('../src/config/db');

function mockSettings(map) {
  db.query.mockImplementation(async (sql) => {
    if (/FROM settings/i.test(sql)) {
      return { rows: Object.entries(map).map(([key, value]) => ({ key, value })) };
    }
    return { rows: [] };
  });
}

describe('emailService.sendEmail — SMTP happy path', () => {
  beforeEach(() => {
    jest.resetModules();
    db.query.mockReset();
  });

  test('sends via SMTP and returns success with messageId', async () => {
    mockSettings({
      email_provider: 'smtp',
      email_from_name: 'Touchworld',
      email_from_address: 'noreply@touchworld.ae',
      email_smtp_host: 'smtp.example.com',
      email_smtp_port: '587',
      email_smtp_user: 'u',
      email_smtp_pass: 'p',
      email_smtp_secure: 'false'
    });

    const emailService = require('../src/services/emailService');
    const result = await emailService.sendEmail({
      to: 'customer@acme.com',
      subject: 'Hi',
      html: '<p>hello</p>',
      meta: { category: 'test' }
    });

    expect(result.success).toBe(true);
    expect(result.messageId).toBe('mock-msg-1');
  });
});
```

- [ ] **Step 2: Run the test and confirm it fails**

```
npm test -- emailService
```
Expected: FAIL — `Cannot find module '../src/services/emailService'`.

- [ ] **Step 3: Commit the failing test**

```
git add backend/tests/emailService.test.js
git commit -m "test(email): add failing test for emailService SMTP happy path"
```

---

## Task 4: Implement minimal `emailService` to pass the SMTP happy-path test

**Files:**
- Create: `backend/src/services/emailService.js`

- [ ] **Step 1: Create `backend/src/services/emailService.js`**

```js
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
```

- [ ] **Step 2: Run the test and confirm it passes**

```
npm test -- emailService
```
Expected: PASS — 1 test.

- [ ] **Step 3: Commit**

```
git add backend/src/services/emailService.js
git commit -m "feat(email): add emailService with SMTP transport and email_log writes"
```

---

## Task 5: Add failing tests for the error paths, then verify they pass

The implementation from Task 4 already handles these cases — this task simply locks them in with tests. Follow TDD: write, run (expect pass because impl exists), commit. If any fails, that indicates a real gap in Task 4's implementation and must be fixed before moving on.

**Files:**
- Modify: `backend/tests/emailService.test.js`

- [ ] **Step 1: Append three tests to `backend/tests/emailService.test.js`** (inside the same `describe` block or a new one):

```js
describe('emailService.sendEmail — error paths', () => {
  beforeEach(() => {
    jest.resetModules();
    db.query.mockReset();
  });

  test('returns friendly error when provider not configured', async () => {
    mockSettings({}); // nothing set
    const emailService = require('../src/services/emailService');
    const r = await emailService.sendEmail({
      to: 'x@y.com', subject: 's', html: '<p/>', meta: { category: 'test' }
    });
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/not configured/i);
  });

  test('returns friendly error when from address missing', async () => {
    mockSettings({ email_provider: 'smtp' });
    const emailService = require('../src/services/emailService');
    const r = await emailService.sendEmail({
      to: 'x@y.com', subject: 's', html: '<p/>', meta: { category: 'test' }
    });
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/not configured/i);
  });

  test('records failed send when transport.send throws', async () => {
    jest.resetModules();
    jest.doMock('nodemailer', () => ({
      createTransport: () => ({ sendMail: async () => { throw new Error('boom'); } })
    }));
    mockSettings({
      email_provider: 'smtp',
      email_from_address: 'a@b.com',
      email_smtp_host: 'h', email_smtp_port: '25'
    });
    const emailService = require('../src/services/emailService');
    const r = await emailService.sendEmail({
      to: 'x@y.com', subject: 's', html: '<p/>', meta: { category: 'test' }
    });
    expect(r.success).toBe(false);
    expect(r.error).toMatch(/boom/);

    const logCalls = db.query.mock.calls.filter(c => /INSERT INTO email_log/i.test(c[0]));
    expect(logCalls.length).toBe(1);
    expect(logCalls[0][1][9]).toBe('failed'); // status column position in the INSERT
  });
});
```

- [ ] **Step 2: Run the tests**

```
npm test -- emailService
```
Expected: PASS — 4 tests total.

- [ ] **Step 3: Commit**

```
git add backend/tests/emailService.test.js
git commit -m "test(email): cover misconfig and transport-error paths"
```

---

## Task 6: Add SendGrid and Resend transports

**Files:**
- Modify: `backend/src/services/emailService.js`
- Modify: `backend/tests/emailService.test.js`

- [ ] **Step 1: Write failing test for SendGrid branch**

Append to `backend/tests/emailService.test.js`:

```js
describe('emailService.sendEmail — SendGrid', () => {
  beforeEach(() => {
    jest.resetModules();
    db.query.mockReset();
  });

  test('sends via sendgrid when provider is sendgrid', async () => {
    const sendMock = jest.fn(async () => [{ headers: { 'x-message-id': 'sg-1' } }]);
    jest.doMock('@sendgrid/mail', () => ({
      setApiKey: jest.fn(),
      send: sendMock
    }));
    mockSettings({
      email_provider: 'sendgrid',
      email_from_address: 'a@b.com',
      email_sendgrid_api_key: 'SG.xxx'
    });
    const emailService = require('../src/services/emailService');
    const r = await emailService.sendEmail({
      to: 'x@y.com', subject: 's', html: '<p/>', meta: { category: 'test' }
    });
    expect(r.success).toBe(true);
    expect(sendMock).toHaveBeenCalled();
  });
});

describe('emailService.sendEmail — Resend', () => {
  beforeEach(() => {
    jest.resetModules();
    db.query.mockReset();
  });

  test('sends via resend when provider is resend', async () => {
    const sendMock = jest.fn(async () => ({ data: { id: 'res-1' }, error: null }));
    jest.doMock('resend', () => ({
      Resend: jest.fn().mockImplementation(() => ({ emails: { send: sendMock } }))
    }));
    mockSettings({
      email_provider: 'resend',
      email_from_address: 'a@b.com',
      email_resend_api_key: 're_xxx'
    });
    const emailService = require('../src/services/emailService');
    const r = await emailService.sendEmail({
      to: 'x@y.com', subject: 's', html: '<p/>', meta: { category: 'test' }
    });
    expect(r.success).toBe(true);
    expect(r.messageId).toBe('res-1');
  });
});
```

- [ ] **Step 2: Run, expect failure**

```
npm test -- emailService
```
Expected: FAIL — `Unsupported email provider: sendgrid` and similar for resend.

- [ ] **Step 3: Extend `buildTransport` in `backend/src/services/emailService.js`**

Replace the body of `buildTransport` with:

```js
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

  if (provider === 'sendgrid') {
    const sg = require('@sendgrid/mail');
    if (!settings.email_sendgrid_api_key) throw new Error('SendGrid API key not set');
    sg.setApiKey(settings.email_sendgrid_api_key);
    return {
      provider: 'sendgrid',
      send: async (msg) => {
        const [response] = await sg.send({
          from: msg.from, to: msg.to, cc: msg.cc,
          subject: msg.subject, html: msg.html, text: msg.text,
          attachments: (msg.attachments || []).map(a => ({
            content: Buffer.isBuffer(a.content) ? a.content.toString('base64') : a.content,
            filename: a.filename,
            type: a.contentType || 'application/octet-stream',
            disposition: 'attachment'
          }))
        });
        return response?.headers?.['x-message-id'] || null;
      }
    };
  }

  if (provider === 'resend') {
    const { Resend } = require('resend');
    if (!settings.email_resend_api_key) throw new Error('Resend API key not set');
    const client = new Resend(settings.email_resend_api_key);
    return {
      provider: 'resend',
      send: async (msg) => {
        const { data, error } = await client.emails.send({
          from: msg.from, to: msg.to, cc: msg.cc,
          subject: msg.subject, html: msg.html, text: msg.text,
          attachments: (msg.attachments || []).map(a => ({
            filename: a.filename,
            content: Buffer.isBuffer(a.content) ? a.content : Buffer.from(a.content)
          }))
        });
        if (error) throw new Error(error.message || 'Resend failed');
        return data?.id || null;
      }
    };
  }

  throw new Error(`Unsupported email provider: ${provider || '(unset)'}`);
}
```

- [ ] **Step 4: Run the tests**

```
npm test -- emailService
```
Expected: PASS — all 6 tests.

- [ ] **Step 5: Commit**

```
git add backend/src/services/emailService.js backend/tests/emailService.test.js
git commit -m "feat(email): support SendGrid and Resend transports"
```

---

## Task 7: Add approval-notification helpers

Built-in HTML snippets for approval-submit, approved, rejected. Keep them short and inline — no Settings UI for templates in v1.

**Files:**
- Create: `backend/src/services/emailTemplates.js`

- [ ] **Step 1: Create `backend/src/services/emailTemplates.js`**

```js
function escape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function approvalRequestEmail({ documentNumber, preparedBy, grandTotal, appUrl }) {
  const total = Number(grandTotal || 0).toFixed(2);
  const link = appUrl ? `<p><a href="${escape(appUrl)}">Open document</a></p>` : '';
  return {
    subject: `Approval requested: ${documentNumber}`,
    html: `
      <p>A document is awaiting your approval.</p>
      <ul>
        <li><strong>Document:</strong> ${escape(documentNumber)}</li>
        <li><strong>Prepared by:</strong> ${escape(preparedBy)}</li>
        <li><strong>Grand total:</strong> ${total}</li>
      </ul>
      ${link}
    `.trim()
  };
}

function approvalDecisionEmail({ documentNumber, decision, approverName, comment, appUrl }) {
  const verb = decision === 'approved' ? 'approved' : 'rejected';
  const link = appUrl ? `<p><a href="${escape(appUrl)}">Open document</a></p>` : '';
  return {
    subject: `Document ${verb}: ${documentNumber}`,
    html: `
      <p>Your document <strong>${escape(documentNumber)}</strong> has been
      <strong>${verb}</strong> by ${escape(approverName)}.</p>
      ${comment ? `<p><em>Comment:</em> ${escape(comment)}</p>` : ''}
      ${link}
    `.trim()
  };
}

module.exports = { approvalRequestEmail, approvalDecisionEmail };
```

- [ ] **Step 2: Commit**

```
git add backend/src/services/emailTemplates.js
git commit -m "feat(email): add approval notification HTML helpers"
```

---

## Task 8: Add email routes (`/send`, `/test`, `/documents/:id/emails`)

**Files:**
- Create: `backend/src/routes/email.js`
- Modify: `backend/src/app.js`
- Create: `backend/tests/emailRoutes.test.js`

- [ ] **Step 1: Write failing test for `POST /api/v1/email/send`**

```js
// backend/tests/emailRoutes.test.js
jest.mock('../src/config/db', () => ({ query: jest.fn() }));
jest.mock('../src/services/emailService', () => ({
  sendEmail: jest.fn(async () => ({ success: true, messageId: 'm1' }))
}));
jest.mock('../src/middleware/auth', () => (req, _res, next) => {
  req.user = { id: 'u1', name: 'Tester', role: 'admin' };
  next();
});
jest.mock('../src/middleware/roles', () => () => (_req, _res, next) => next());
jest.mock('../src/services/pdfService', () => ({
  generatePdfFromHtml: jest.fn()
}));

const request = require('supertest');
const emailService = require('../src/services/emailService');

function loadApp() {
  jest.resetModules();
  return require('../src/app');
}

describe('POST /api/v1/email/send', () => {
  beforeEach(() => emailService.sendEmail.mockClear());

  test('returns 200 and forwards to emailService', async () => {
    const app = loadApp();
    const res = await request(app)
      .post('/api/v1/email/send')
      .send({ to: 'x@y.com', subject: 'Hi', html: '<p>hi</p>' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(emailService.sendEmail).toHaveBeenCalled();
  });

  test('returns 400 if recipient missing', async () => {
    const app = loadApp();
    const res = await request(app)
      .post('/api/v1/email/send')
      .send({ subject: 'Hi', html: '<p/>' });
    expect(res.status).toBe(400);
  });
});
```

- [ ] **Step 2: Run, confirm failure**

```
npm test -- emailRoutes
```
Expected: FAIL — route not mounted / file not found.

- [ ] **Step 3: Create `backend/src/routes/email.js`**

```js
const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');
const emailService = require('../services/emailService');

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB

// POST /api/v1/email/send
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

// POST /api/v1/email/test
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

// GET /api/v1/email/documents/:id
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
```

- [ ] **Step 4: Mount the route in `backend/src/app.js`**

Add near the other route requires:
```js
const emailRoutes = require('./routes/email');
```

And near the other `app.use` calls (after `settingsRoutes`):
```js
app.use('/api/v1/email', emailRoutes);
```

- [ ] **Step 5: Run the tests**

```
npm test -- emailRoutes
```
Expected: PASS — 2 tests.

- [ ] **Step 6: Commit**

```
git add backend/src/routes/email.js backend/src/app.js backend/tests/emailRoutes.test.js
git commit -m "feat(email): add /email/send, /email/test, and per-document email log route"
```

---

## Task 9: Hide secrets in `GET /api/v1/settings` and accept masked writes

Secrets (`email_smtp_pass`, `email_sendgrid_api_key`, `email_resend_api_key`) must never leave the server in plaintext, and sending `"****"` on update must not overwrite the stored value.

**Files:**
- Modify: `backend/src/routes/settings.js`

- [ ] **Step 1: Update `GET /` to mask secrets**

Replace the `router.get('/', ...)` handler in `backend/src/routes/settings.js` with:

```js
const { SECRET_KEYS } = require('../services/emailService');

router.get('/', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT key, value FROM settings ORDER BY key');
    const settings = {};
    result.rows.forEach(r => {
      if (SECRET_KEYS.has(r.key)) {
        settings[r.key] = r.value ? '****' : '';
      } else {
        settings[r.key] = r.value;
      }
    });
    res.json(settings);
  } catch (err) { next(err); }
});
```

- [ ] **Step 2: Update `PUT /` to skip masked values**

Replace the `router.put('/', ...)` handler with:

```js
router.put('/', auth, roles('admin'), async (req, res, next) => {
  try {
    const entries = Object.entries(req.body);
    for (const [key, value] of entries) {
      if (SECRET_KEYS.has(key) && value === '****') continue; // preserve existing secret
      await db.query(
        `INSERT INTO settings (id, key, value, updated_by, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, NOW())
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_by = $3, updated_at = NOW()`,
        [key, value, req.user.id]
      );
    }
    res.json({ message: 'Settings updated' });
  } catch (err) { next(err); }
});
```

- [ ] **Step 3: Restart the backend and exercise manually**

From `backend/`:
```
npm run dev
```
Then with an admin token, PUT an initial `email_smtp_pass` value, GET settings — expect `"****"` — then PUT again with `email_smtp_pass: "****"` and confirm the original value is still usable (inspect the `settings` table directly if needed).

- [ ] **Step 4: Commit**

```
git add backend/src/routes/settings.js
git commit -m "feat(settings): mask email secrets on GET, preserve on masked PUT"
```

---

## Task 10: Wire approval-request email into document submission

The existing `documents.js` POST and PUT handlers already detect when a doc enters `approval_required` and call `sendAdminApprovalRequest` (Telegram). Add a parallel email call.

**Files:**
- Modify: `backend/src/routes/documents.js`

- [ ] **Step 1: Import the email helpers at the top of `backend/src/routes/documents.js`**

Near the other requires, add:
```js
const emailService = require('../services/emailService');
const { approvalRequestEmail } = require('../services/emailTemplates');
```

- [ ] **Step 2: Add a helper at the bottom of the file (above `module.exports`)**

```js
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
```

- [ ] **Step 3: Call it in the POST handler**

In `backend/src/routes/documents.js` POST handler, immediately after the line `const docId = result.rows[0].id;` add:

```js
if (status === 'approval_required') {
  notifyApprovers({
    documentId: docId,
    documentNumber: document_number,
    preparedBy: prepared_by || req.user.name,
    grandTotal: totals.grand_total
  });
}
```

Placing the call after `docId` is known means the email can include a real link to the document. The existing `sendAdminApprovalRequest(...)` Telegram call stays where it is — do not remove or reorder it.

- [ ] **Step 4: Call it in the PUT handler**

In the PUT handler (around line ~155 where `status = 'approval_required'` is set), after the existing `sendAdminApprovalRequest(...)` call, add:
```js
notifyApprovers({
  documentId: req.params.id,
  documentNumber: reference_number || 'Update',
  preparedBy: prepared_by || req.user.name,
  grandTotal: totals.grand_total
});
```

- [ ] **Step 5: Restart the backend**

```
cd backend && npm run dev
```

- [ ] **Step 6: Smoke test**

Create or update a document whose items trigger approval. Confirm (a) an `email_log` row with `category='approval'` and status `sent` or `failed` exists, (b) the approval flow still completes.

- [ ] **Step 7: Commit**

```
git add backend/src/routes/documents.js
git commit -m "feat(email): notify approvers via email when document enters approval_required"
```

---

## Task 11: Wire approve/reject notification emails to the document creator

**Files:**
- Modify: `backend/src/routes/approvals.js`

- [ ] **Step 1: Import helpers at top of `backend/src/routes/approvals.js`**

```js
const emailService = require('../services/emailService');
const { approvalDecisionEmail } = require('../services/emailTemplates');
```

- [ ] **Step 2: Add a helper above the `module.exports`**

```js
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
```

- [ ] **Step 3: Call it from the approve handler**

In the `POST /:documentId/approve` handler, immediately before `res.json(...)`, add:
```js
notifyCreatorDecision({
  documentId: req.params.documentId,
  decision: 'approved',
  approverName: req.user.name,
  comment
});
```

- [ ] **Step 4: Call it from the reject handler**

In the `POST /:documentId/reject` handler, immediately before `res.json(...)`, add:
```js
notifyCreatorDecision({
  documentId: req.params.documentId,
  decision: 'rejected',
  approverName: req.user.name,
  comment
});
```

- [ ] **Step 5: Smoke test**

Approve or reject a document via the existing UI; confirm an `email_log` row appears with `category='approval'` and the creator receives (or fails-to-receive, logged) the email.

- [ ] **Step 6: Commit**

```
git add backend/src/routes/approvals.js
git commit -m "feat(email): notify document creator on approve/reject"
```

---

## Task 12: Frontend — Send Email modal on the document page

**Files:**
- Create: `frontend/src/app/documents/[id]/SendEmailModal.js`
- Modify: `frontend/src/app/documents/[id]/page.js`

- [ ] **Step 1: Create the modal component**

```jsx
// frontend/src/app/documents/[id]/SendEmailModal.js
'use client';
import { useState, useEffect } from 'react';

export default function SendEmailModal({ open, onClose, document, customer, onSent }) {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attachPdf, setAttachPdf] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !document) return;
    setTo(customer?.email || '');
    setCc('');
    const typeLabel = document.type === 'quote' ? 'Quotation' : 'Proposal';
    setSubject(`${typeLabel} ${document.document_number} from Touchworld`);
    setBody(
      `<p>Dear ${customer?.contact_person || 'Customer'},</p>` +
      `<p>Please find attached ${typeLabel.toLowerCase()} <strong>${document.document_number}</strong> for your review.</p>` +
      `<p>Feel free to reach out with any questions.</p>` +
      `<p>Best regards,<br/>Touchworld</p>`
    );
    setAttachPdf(true);
    setError('');
  }, [open, document, customer]);

  async function handleSend() {
    setSending(true);
    setError('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/email/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          documentId: document.id,
          to, cc: cc || undefined,
          subject,
          html: body,
          attachPdf
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Send failed');
      } else {
        onSent?.();
        onClose();
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
      <div style={{ background: 'white', padding: 24, borderRadius: 8, width: 600, maxWidth: '90vw' }}>
        <h2 style={{ marginTop: 0 }}>Send document by email</h2>
        {error && <div style={{ color: 'red', marginBottom: 12 }}>{error}</div>}
        <label>To<br/>
          <input value={to} onChange={e => setTo(e.target.value)} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>CC<br/>
          <input value={cc} onChange={e => setCc(e.target.value)} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>Subject<br/>
          <input value={subject} onChange={e => setSubject(e.target.value)} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>Body (HTML)<br/>
          <textarea value={body} onChange={e => setBody(e.target.value)} rows={10} style={{ width: '100%' }} />
        </label>
        <br/><br/>
        <label>
          <input type="checkbox" checked={attachPdf} onChange={e => setAttachPdf(e.target.checked)} />
          {' '}Attach generated PDF
        </label>
        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button onClick={onClose} disabled={sending}>Cancel</button>
          <button onClick={handleSend} disabled={sending || !to || !subject}>
            {sending ? 'Sending…' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Wire it into `frontend/src/app/documents/[id]/page.js`**

Inside that file's component:
- Add `import SendEmailModal from './SendEmailModal';` at the top.
- Add state: `const [emailOpen, setEmailOpen] = useState(false);`
- Near the other action buttons (Download PDF etc.), add:
  ```jsx
  <button onClick={() => setEmailOpen(true)}>Send Email</button>
  ```
- Before the closing root element, render:
  ```jsx
  <SendEmailModal
    open={emailOpen}
    onClose={() => setEmailOpen(false)}
    document={document}
    customer={customer}
    onSent={() => { /* trigger email history refresh — see Task 13 */ }}
  />
  ```
  (Leave the `onSent` callback as a no-op for now; Task 13 replaces it.)

- [ ] **Step 3: Smoke test manually**

Start frontend and backend. Open a document that already has a generated PDF. Click **Send Email**, adjust the body, send. Expect a success toast/no error and a new row in `email_log` (`category='document'`, `status='sent'` or `failed`).

- [ ] **Step 4: Commit**

```
git add frontend/src/app/documents/[id]/SendEmailModal.js frontend/src/app/documents/[id]/page.js
git commit -m "feat(email): add Send Email modal to document page"
```

---

## Task 13: Frontend — Email history section on the document page

**Files:**
- Create: `frontend/src/app/documents/[id]/EmailHistory.js`
- Modify: `frontend/src/app/documents/[id]/page.js`

- [ ] **Step 1: Create `EmailHistory.js`**

```jsx
'use client';
import { useEffect, useState } from 'react';

export default function EmailHistory({ documentId, refreshKey }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/email/documents/${documentId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!cancelled) setRows(Array.isArray(data) ? data : []);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    if (documentId) load();
    return () => { cancelled = true; };
  }, [documentId, refreshKey]);

  if (!documentId) return null;
  return (
    <section style={{ marginTop: 24 }}>
      <h3>Email history</h3>
      {loading && <div>Loading…</div>}
      {!loading && rows.length === 0 && <div>No emails sent yet.</div>}
      {rows.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th align="left">When</th>
              <th align="left">To</th>
              <th align="left">Subject</th>
              <th align="left">Status</th>
              <th align="left">Error</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td>{new Date(r.created_at).toLocaleString()}</td>
                <td>{r.to_address}</td>
                <td>{r.subject}</td>
                <td style={{ color: r.status === 'sent' ? 'green' : 'red' }}>{r.status}</td>
                <td>{r.error_message || ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Wire into `page.js`**

- Add `import EmailHistory from './EmailHistory';` at top.
- Add state: `const [emailRefreshKey, setEmailRefreshKey] = useState(0);`
- Replace the earlier `onSent={() => {}}` in the `SendEmailModal` usage with:
  ```jsx
  onSent={() => setEmailRefreshKey(k => k + 1)}
  ```
- Render below the main document details:
  ```jsx
  <EmailHistory documentId={document?.id} refreshKey={emailRefreshKey} />
  ```

- [ ] **Step 3: Smoke test**

Send a document email; confirm the history section refreshes and shows the new row with the correct status.

- [ ] **Step 4: Commit**

```
git add frontend/src/app/documents/[id]/EmailHistory.js frontend/src/app/documents/[id]/page.js
git commit -m "feat(email): show per-document email history on document page"
```

---

## Task 14: Frontend — Email settings tab

**Files:**
- Create: `frontend/src/app/settings/EmailSettings.js`
- Modify: `frontend/src/app/settings/page.js` (or wherever the Settings UI currently renders)

- [ ] **Step 1: Create `EmailSettings.js`**

```jsx
'use client';
import { useEffect, useState } from 'react';

const FIELDS_BY_PROVIDER = {
  smtp: ['email_smtp_host', 'email_smtp_port', 'email_smtp_user', 'email_smtp_pass', 'email_smtp_secure'],
  sendgrid: ['email_sendgrid_api_key'],
  resend: ['email_resend_api_key']
};

const LABELS = {
  email_smtp_host: 'SMTP host',
  email_smtp_port: 'SMTP port',
  email_smtp_user: 'SMTP username',
  email_smtp_pass: 'SMTP password',
  email_smtp_secure: 'SMTP secure (true/false)',
  email_sendgrid_api_key: 'SendGrid API key',
  email_resend_api_key: 'Resend API key'
};

export default function EmailSettings() {
  const [values, setValues] = useState({
    email_provider: 'smtp',
    email_from_name: '',
    email_from_address: ''
  });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [testTo, setTestTo] = useState('');

  const api = process.env.NEXT_PUBLIC_API_URL;
  const token = () => localStorage.getItem('token');

  useEffect(() => {
    (async () => {
      const res = await fetch(`${api}/api/v1/settings`, { headers: { Authorization: `Bearer ${token()}` } });
      const data = await res.json();
      setValues(v => ({ ...v, ...data }));
    })();
  }, [api]);

  function set(k, v) { setValues(s => ({ ...s, [k]: v })); }

  async function save() {
    setSaving(true); setStatus('');
    try {
      const provider = values.email_provider;
      const keysToSave = ['email_provider', 'email_from_name', 'email_from_address', ...FIELDS_BY_PROVIDER[provider]];
      const payload = {};
      keysToSave.forEach(k => { payload[k] = values[k] ?? ''; });
      const res = await fetch(`${api}/api/v1/settings`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error(await res.text());
      setStatus('Saved.');
    } catch (e) { setStatus('Save failed: ' + e.message); }
    finally { setSaving(false); }
  }

  async function sendTest() {
    setStatus('Sending test…');
    const res = await fetch(`${api}/api/v1/email/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` },
      body: JSON.stringify({ to: testTo })
    });
    const data = await res.json();
    setStatus(data.success ? 'Test email sent.' : 'Test failed: ' + (data.error || 'unknown'));
  }

  const providerFields = FIELDS_BY_PROVIDER[values.email_provider] || [];

  return (
    <div>
      <h3>Email</h3>
      <p style={{ color: '#666' }}>
        Note: secret fields (passwords and API keys) are masked after saving. Leave them as <code>****</code> to keep the stored value.
      </p>

      <label>Provider<br/>
        <select value={values.email_provider} onChange={e => set('email_provider', e.target.value)}>
          <option value="smtp">SMTP</option>
          <option value="sendgrid">SendGrid</option>
          <option value="resend">Resend</option>
        </select>
      </label>
      <br/><br/>

      <label>From name<br/>
        <input value={values.email_from_name || ''} onChange={e => set('email_from_name', e.target.value)} />
      </label>
      <br/><br/>

      <label>From address<br/>
        <input value={values.email_from_address || ''} onChange={e => set('email_from_address', e.target.value)} />
      </label>
      <br/><br/>

      {providerFields.map(f => (
        <div key={f} style={{ marginBottom: 8 }}>
          <label>{LABELS[f]}<br/>
            <input
              type={/pass|key/i.test(f) ? 'password' : 'text'}
              value={values[f] || ''}
              onChange={e => set(f, e.target.value)}
            />
          </label>
        </div>
      ))}

      <button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>

      <hr style={{ margin: '24px 0' }}/>

      <h4>Send test email</h4>
      <input placeholder="recipient@example.com" value={testTo} onChange={e => setTestTo(e.target.value)} />
      <button onClick={sendTest} disabled={!testTo}>Send test</button>

      {status && <div style={{ marginTop: 12 }}>{status}</div>}
    </div>
  );
}
```

- [ ] **Step 2: Add it to the Settings page**

Open `frontend/src/app/settings/page.js`. Import `EmailSettings` and render it inside a new tab / section labelled "Email" using whatever tab pattern the existing settings page uses. If there is no tabbing, simply render `<EmailSettings />` in its own `<section>`.

- [ ] **Step 3: Smoke test**

As an admin user: open Settings → Email, pick SMTP, fill in Gmail credentials (app password), save, then click **Send test**. Confirm the test email arrives and an `email_log` row with `category='test'` is present.

- [ ] **Step 4: Commit**

```
git add frontend/src/app/settings/EmailSettings.js frontend/src/app/settings/page.js
git commit -m "feat(email): add Email settings tab with provider config and test send"
```

---

## Task 15: Final verification

- [ ] **Step 1: Run the full backend test suite**

```
cd backend && npm test
```
Expected: all tests pass (≥ 8 tests across emailService and emailRoutes suites).

- [ ] **Step 2: End-to-end smoke**

Against a dev environment with a real SMTP config saved via the Settings tab:

1. Create a document that requires approval → confirm an `approval` `email_log` row appears for each admin/manager recipient.
2. Approve the document as a manager → confirm an `approval` `email_log` row appears for the creator.
3. Open the document page and send it to a customer email → confirm `document` `email_log` row appears with `status='sent'` and the PDF was attached.
4. Open the same document page → confirm the Email history section shows all three `document`-category entries for that doc.

- [ ] **Step 3: Close out**

If all smoke checks pass, the feature is complete. Merge following the usual project process.

---

## Not in scope (explicit — do NOT add)

- Open/click tracking, provider webhooks
- Reusable email template library (editable-in-modal only)
- Job queue, retries, bulk send
- Notifications for events other than document submit-for-approval / approve / reject
- At-rest encryption of existing Settings values (beyond the masking added in Task 9)
