# Email Features — Design

**Date:** 2026-04-17
**Status:** Approved, ready for implementation planning

## Goal

Add a general-purpose email capability to the Touchworld Proposal Automation system, serving two use cases:

1. **Customer-facing:** send generated proposals/quotes as PDF email attachments from the document page, with user-editable subject and body.
2. **Internal notifications:** automatic emails when a document is submitted for approval, and when it is approved or rejected.

Email delivery is configurable at runtime via Settings (SMTP, SendGrid, or Resend). A minimal per-document email log provides send history.

## Non-goals (v1)

- Open/click tracking or provider webhooks
- Reusable email template library (editable-in-modal only)
- Job queue / retries / bulk send
- Notifications for events other than approval submit / approve / reject

## Architecture

### Backend

**`backend/src/services/emailService.js`** — single entry point.

- Exports `sendEmail({ to, cc, subject, html, text, attachments, meta })`.
- Reads provider config from the `settings` table on each call (short in-memory cache acceptable).
- Instantiates the right transport based on `email_provider` setting:
  - `smtp` → Nodemailer SMTP transport
  - `sendgrid` → `@sendgrid/mail`
  - `resend` → `resend` SDK
- Always returns `{ success: boolean, messageId?: string, error?: string }`; never throws to callers.
- `meta` carries `{ documentId?, userId?, category }` so the service can write the `email_log` row itself after every attempt (success or failure).

**`backend/src/routes/email.js`** — new route file, mounted in `app.js`.

- `POST /api/email/send` — generic send. Body: `{ documentId?, to, cc?, subject, html, attachPdf?: boolean }`. If `attachPdf` and `documentId` given, backend generates the PDF via `pdfService` and attaches it. Auth required.
- `POST /api/email/test` — admin-only. Body: `{ to }`. Sends a fixed test message using current Settings; useful from the Settings UI to verify config.
- `GET /api/documents/:id/emails` — returns `email_log` rows for that document, newest first.

**Approval notification hooks** — wired into existing `backend/src/routes/approvals.js`:

- Document submitted for approval → email to approver.
- Document approved/rejected → email to creator.
- Both use built-in HTML snippets in `emailService` (no Settings UI for these templates in v1). Failures log to `email_log` with `category='approval'` but MUST NOT block the approval action itself.

**Settings extension** — new keys, stored in existing `settings` table:

| Key | Notes |
|---|---|
| `email_provider` | `smtp` / `sendgrid` / `resend` |
| `email_from_name` | display name |
| `email_from_address` | envelope from |
| `email_smtp_host` | SMTP only |
| `email_smtp_port` | SMTP only |
| `email_smtp_user` | SMTP only |
| `email_smtp_pass` | SMTP only, secret |
| `email_smtp_secure` | boolean |
| `email_sendgrid_api_key` | secret |
| `email_resend_api_key` | secret |

Secret keys are never returned by `GET /api/settings`; responses show `"****"` for populated secrets. Writes only update secrets when a non-masked value is sent. If project settings already support encryption-at-rest, reuse it; otherwise at-rest encryption is out of scope for v1 (document this explicitly on the Settings UI).

### Data model

New table **`email_log`**, added via migration in `backend/src/db/migrate.js`:

| Column | Type | Notes |
|---|---|---|
| `id` | PK (serial / integer) | |
| `document_id` | FK `documents(id)`, nullable | null for non-document emails |
| `user_id` | FK `users(id)`, nullable | triggering user, null for system (approval notifications may have a user context) |
| `to_address` | text | comma-separated if multiple |
| `cc_address` | text, nullable | |
| `subject` | text | |
| `body_preview` | text | first ~500 chars of stripped HTML, for list view |
| `attachment_names` | text, nullable | comma-separated filenames |
| `provider` | text | `smtp` / `sendgrid` / `resend` |
| `status` | text | `sent` / `failed` |
| `error_message` | text, nullable | provider error on failure |
| `message_id` | text, nullable | provider-supplied id |
| `category` | text | `document` / `approval` / `test` |
| `created_at` | timestamp | default now() |

Indexes: `(document_id)`, `(created_at DESC)`.

### Frontend

**A. Document send flow** — in `frontend/src/app/documents/[id]/page.js`:

- New **Send Email** button beside existing actions → opens a modal.
- Modal pre-fills:
  - `to` = `customer.email` (editable)
  - `subject` = `"{DocType} {doc_number} from Touchworld"` (editable)
  - `body` = short HTML greeting referencing customer name and doc number (editable, plain textarea or minimal rich editor — plain textarea acceptable for v1)
  - `Attach PDF` checkbox, default on
- On **Send**: `POST /api/email/send` with `{ documentId, to, subject, html, attachPdf }`. Show toast on success/failure.
- New **Email history** section on the same page: lists rows from `GET /api/documents/:id/emails` (to, subject, status, timestamp, error if failed).

**B. Settings UI** — new "Email" tab in `frontend/src/app/settings` (or existing settings page structure):

- Provider dropdown (SMTP / SendGrid / Resend). Dynamic fields per provider:
  - SMTP → host, port, user, pass, secure
  - SendGrid → API key
  - Resend → API key
- From name, from address.
- **Send test email** button (admin only): prompts for recipient, calls `POST /api/email/test`, shows result inline.

**C. Approval notifications** — server-side only, no UI.

## Error handling

- `emailService.sendEmail` never throws. All paths (including misconfigured provider) return `{ success: false, error }` and write an `email_log` row with `status='failed'`.
- If provider config is missing/invalid, the error returned to the client is a friendly `"Email not configured. Set it up in Settings."` — do not leak raw provider errors to the user-facing toast, but DO store the raw message in `email_log.error_message` for debugging.
- Approval notification failures are logged but do not surface to the user performing the approval action.
- Enforce a 10 MB attachment size cap; reject with a clear message before calling the provider.

## Testing

- **Unit:** `emailService` with a mock transport, covering provider selection, payload shape, and error paths (missing config, provider error, oversized attachment).
- **Integration:** `POST /api/email/send` happy path and misconfigured-provider path, asserting an `email_log` row is created with the correct status and category.
- **Manual smoke:** use the Settings → Send test email flow against a real SMTP account (e.g., Gmail app password) before shipping.

## Scope recap

**In v1:**
- Configurable provider (SMTP / SendGrid / Resend) via Settings
- Send document as PDF email with editable modal
- Approval submit / approve / reject notifications
- Per-document email history (minimal log)

**Deferred:**
- Open/click tracking, template library, queuing, bulk send
