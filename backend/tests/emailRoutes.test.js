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
