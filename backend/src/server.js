const app = require('./app');
const env = require('./config/env');
const { initTelegramBot } = require('./services/telegramBot');

const PORT = env.port;

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`✅ Touchworld Backend running on port ${PORT}`);
  console.log(`   Environment: ${env.nodeEnv}`);
  console.log(`   Frontend URL: ${env.frontendUrl}`);
  
  // Start Telegram Bot
  await initTelegramBot();
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
