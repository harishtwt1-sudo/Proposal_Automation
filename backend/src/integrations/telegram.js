// Telegram Bot Integration - Scaffolded for future implementation
// Set TELEGRAM_BOT_TOKEN in .env to activate

const env = require('../config/env');

let bot = null;

function initBot() {
  if (!env.telegramBotToken) {
    console.log('ℹ️  Telegram bot token not set. Skipping bot initialization.');
    return;
  }

  try {
    const TelegramBot = require('node-telegram-bot-api');
    bot = new TelegramBot(env.telegramBotToken, { polling: true });

    bot.onText(/\/start/, (msg) => {
      const chatId = msg.chat.id;
      bot.sendMessage(chatId, `👋 Welcome to Touchworld Proposal Bot!

Available commands:
/quote - Create a new quotation
/proposal - Create a new proposal
/renewal - Create a renewal quotation
/search - Search customers
/help - Show help

This bot helps you create and manage quotations and proposals on the go.`);
    });

    bot.onText(/\/help/, (msg) => {
      bot.sendMessage(msg.chat.id, `📋 Touchworld Bot Commands:

/quote - Start creating a quotation
/proposal - Start creating a proposal
/renewal - Create renewal from existing
/search <name> - Search customers
/recent - View recent documents
/status <doc_number> - Check document status

Full functionality coming soon!`);
    });

    bot.onText(/\/quote/, (msg) => {
      bot.sendMessage(msg.chat.id, '🚧 Quotation creation via Telegram is coming soon! Please use the web app for now: ' + env.frontendUrl);
    });

    bot.onText(/\/proposal/, (msg) => {
      bot.sendMessage(msg.chat.id, '🚧 Proposal creation via Telegram is coming soon! Please use the web app for now: ' + env.frontendUrl);
    });

    bot.onText(/\/renewal/, (msg) => {
      bot.sendMessage(msg.chat.id, '🚧 Renewal quotation via Telegram is coming soon! Please use the web app for now: ' + env.frontendUrl);
    });

    console.log('✅ Telegram bot initialized');
  } catch (err) {
    console.error('❌ Telegram bot error:', err.message);
  }
}

module.exports = { initBot, getBot: () => bot };
