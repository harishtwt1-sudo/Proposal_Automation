require('dotenv').config();

module.exports = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  jwtSecret: process.env.JWT_SECRET || 'secret123',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '24h',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  pdfDir: process.env.PDF_DIR || './pdfs',
  databaseUrl: process.env.DATABASE_URL,
};
