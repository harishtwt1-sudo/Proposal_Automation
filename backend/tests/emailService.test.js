const mockDb = { query: jest.fn() };

jest.mock('../src/config/db', () => mockDb);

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

describe('emailService.sendEmail — error paths', () => {
  beforeEach(() => {
    jest.resetModules();
    db.query.mockReset();
  });

  test('returns friendly error when provider not configured', async () => {
    mockSettings({});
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
    expect(logCalls[0][1][9]).toBe('failed');
  });
});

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
