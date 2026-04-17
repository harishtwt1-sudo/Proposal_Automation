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
