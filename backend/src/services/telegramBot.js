const TelegramBot = require('node-telegram-bot-api');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const env = require('../config/env');
const { generateDocNumber } = require('../utils/docNumber');
const { calcDocumentTotals, calcLineTotal } = require('../utils/calculations');
const pdfService = require('./pdfService');
const fs = require('fs');
const path = require('path');

let bot = null;
const userStates = {};

const STATES = {
  SEARCH_CUST: 'SEARCH_CUST',
  NEW_CUST_PERSON: 'NEW_CUST_PERSON',
  NEW_CUST_MOBILE: 'NEW_CUST_MOBILE',
  ENTER_QTY: 'ENTER_QTY',
};

async function initTelegramBot() {
  if (!env.telegramBotToken) {
    console.log('⚠️ TELEGRAM_BOT_TOKEN not provided, bot service disabled.');
    return null;
  }

  // Use polling for local/development robustness
  bot = new TelegramBot(env.telegramBotToken, { polling: true });
  console.log('🤖 Telegram Bot started in Polling Mode');

  // Helper to get a default system user for DB constraints
  const getSystemUser = async () => {
    try {
      const res = await db.query('SELECT * FROM users WHERE is_active = true LIMIT 1');
      if (res.rows.length > 0) return res.rows[0];
    } catch (e) {
      console.error('System user fetch error:', e.message);
    }
    return { id: null, name: 'Telegram Bot' };
  };

  // 1. /start command
  bot.onText(/^\/start$/, async (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, `👋 Welcome to the Touchworld Sales Bot!\n\nJust type /quote to assemble a brand new proposal instantly.`);
  });

  // Logout removed as no auth needed


  // 4. /quote - Start Quick Quote
  bot.onText(/^\/quote$/, async (msg) => {
    const chatId = msg.chat.id;
    try {
        const user = await getSystemUser();

        userStates[chatId] = { step: STATES.SEARCH_CUST, doc: { items: [], user }, msgContext: null };
        bot.sendMessage(chatId, '🏢 Quick Quote Started.\n\nPlease type the name of the *Customer* to search:', { parse_mode: 'Markdown' }).catch(e=>console.error(e));
    } catch (err) {
        console.error('Quote Error:', err);
        bot.sendMessage(chatId, '⚠️ Error initializing quote.', { parse_mode: 'Markdown' }).catch(e=>console.error(e));
    }
  });

  // 5. Handle Global Text Messages (State Machine)
  bot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;
    if (!text || text.startsWith('/')) return;

    const state = userStates[chatId];
    if (!state) return;

    try {
      if (state.step === STATES.SEARCH_CUST) {
        const res = await db.query(`SELECT id, company_name FROM customers WHERE company_name LIKE $1 LIMIT 10`, [`%${text}%`]);
        
        const keyboard = res.rows.map(c => ([{ text: c.company_name, callback_data: `C_${c.id}` }]));
        state.msgContext = { tempCompanyName: text };
        keyboard.push([{ text: `➕ Create New: "${text}"`, callback_data: `NEW_CUST_QUICK` }]);
        keyboard.push([{ text: '❌ Cancel', callback_data: 'CANCEL' }]);
        
        if (res.rows.length === 0) {
            bot.sendMessage(chatId, `❌ No customers found for "${text}".\n\nWould you like to instantly register this customer?`, { reply_markup: { inline_keyboard: keyboard } });
        } else {
            bot.sendMessage(chatId, 'Select a Customer:', { reply_markup: { inline_keyboard: keyboard } });
        }
      }

      else if (state.step === STATES.NEW_CUST_PERSON) {
        state.msgContext.tempContact = text.toLowerCase() === 'skip' ? '' : text;
        state.step = STATES.NEW_CUST_MOBILE;
        bot.sendMessage(chatId, `📱 Enter *Mobile Number* (or type 'skip'):`, { parse_mode: 'Markdown' }).catch(e=>console.error(e));
      }

      else if (state.step === STATES.NEW_CUST_MOBILE) {
        const mobile = text.toLowerCase() === 'skip' ? '' : text;
        try {
          // Insert Customer
          const insRes = await db.query(
            `INSERT INTO customers (id, company_name, contact_person, mobile, is_active, created_at, updated_at)
             VALUES (gen_random_uuid(), $1, $2, $3, 1, NOW(), NOW()) RETURNING id`,
             [state.msgContext.tempCompanyName, state.msgContext.tempContact, mobile]
          );
          
          state.doc.customer_id = insRes.rows[0].id;
          
          // Fetch ALL Quotation/Renewal Templates
          const tplres = await db.query('SELECT id, name, document_type, pdf_title FROM templates ORDER BY name LIMIT 15');
          const keyboard = tplres.rows.map(t => ([{ text: t.name, callback_data: `T_${t.id}` }]));
          
          bot.sendMessage(chatId, `✅ *Customer Created!*\n\nNow, select a Template from the list:`, {
            parse_mode: 'Markdown', reply_markup: { inline_keyboard: keyboard }
          }).catch(e=>console.error(e));
        } catch (err) {
            console.error(err);
            bot.sendMessage(chatId, '⚠️ Error creating customer. Try `/quote` again.', { parse_mode: 'Markdown' });
        }
      }

      else if (state.step === STATES.ENTER_QTY) {
        const qty = parseInt(text);
        if (isNaN(qty) || qty < 1) return bot.sendMessage(chatId, 'Please enter a valid number (e.g., 5):');
        
        // Add to items
        const item = state.msgContext.selectedProduct;
        state.doc.items.push({
          product_id: item.id,
          product_name: item.name,
          description: item.description,
          quantity: qty,
          unit_price: item.default_price || 0,
          discount_pct: 0,
          vat_rate: 5,
          renewal_price: item.renewal_price || 0
        });

        bot.sendMessage(chatId, `✅ Added ${qty}x ${item.name}.\n\nDo you want to add another product?`, {
          reply_markup: {
            inline_keyboard: [
              [{ text: '➕ Add Another Product', callback_data: 'AGAIN_YES' }],
              [{ text: '✅ Finish & Generate PDF', callback_data: 'AGAIN_NO' }]
            ]
          }
        });
      }
    } catch (err) {
      console.error('Bot Message Error:', err);
      bot.sendMessage(chatId, '⚠️ Error processing request.');
    }
  });

  // 6. Handle Global Button Clicks
  bot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;
    const state = userStates[chatId];

    if (data === 'CANCEL') {
      delete userStates[chatId];
      bot.answerCallbackQuery(query.id, { text: 'Cancelled.' }).catch(e => {});
      return bot.sendMessage(chatId, '❌ Cancelled. Type /quote to start again.');
    }

    if (!state) return bot.answerCallbackQuery(query.id, { text: 'Session expired.' }).catch(e => {});

    try {
      if (data === 'NEW_CUST_QUICK') {
        state.step = STATES.NEW_CUST_PERSON;
        bot.editMessageText(`🏢 Company: *${state.msgContext.tempCompanyName}*\n\n👤 Enter *Contact Person Name* (or type 'skip'):`, {
          chat_id: chatId, message_id: query.message.message_id, parse_mode: 'Markdown'
        });
        return;
      }

      if (data.startsWith('C_')) {
        state.doc.customer_id = data.replace('C_', '');
        
        // Fetch ALL Quotation/Renewal Templates
        const tplres = await db.query('SELECT id, name, document_type, pdf_title FROM templates ORDER BY name LIMIT 15');
        const keyboard = tplres.rows.map(t => ([{ text: t.name, callback_data: `T_${t.id}` }]));
        bot.editMessageText('✅ Customer Selected.\n\nNow, Select a Template from the list:', {
          chat_id: chatId, message_id: query.message.message_id, reply_markup: { inline_keyboard: keyboard }
        });
      }

      else if (data.startsWith('T_')) {
        const tId = data.replace('T_', '');
        state.doc.template_id = tId;
        
        // Output ALL Active Products directly
        const pRes = await db.query('SELECT id, product_code, name, default_price as unit_price FROM products WHERE is_active = 1 ORDER BY name LIMIT 90');
        const keyboard = pRes.rows.map(p => ([{ text: `${p.product_code}: ${p.name}`, callback_data: `P_${p.id}` }]));
        
        state.step = STATES.ENTER_QTY; // It waits for a P_ click before triggering quantity
        bot.editMessageText('✅ Template Selected.\n\nPlease select a *Product* from the entire catalog below:', {
          chat_id: chatId, message_id: query.message.message_id, parse_mode: 'Markdown', reply_markup: { inline_keyboard: keyboard }
        });
      }

      else if (data.startsWith('P_')) {
        const pId = data.replace('P_', '');
        const pRes = await db.query('SELECT * FROM products WHERE id = $1', [pId]);
        state.msgContext = { selectedProduct: pRes.rows[0] };
        state.step = STATES.ENTER_QTY;
        
        // Just send a new message so the huge product list remains visible but doesn't get awkward
        bot.editMessageText(`✅ Selected: *${pRes.rows[0].name}* (AED ${pRes.rows[0].default_price})`, {
            chat_id: chatId, message_id: query.message.message_id, parse_mode: 'Markdown'
        });
        bot.sendMessage(chatId, `Enter the *Quantity* (number) for ${pRes.rows[0].name}:`, { parse_mode: 'Markdown' });
      }

      else if (data === 'AGAIN_YES') {
        const pRes = await db.query('SELECT id, product_code, name, default_price as unit_price FROM products WHERE is_active = 1 ORDER BY name LIMIT 90');
        const keyboard = pRes.rows.map(p => ([{ text: `${p.product_code}: ${p.name}`, callback_data: `P_${p.id}` }]));
        
        bot.editMessageText('Please select the next *Product* to add:', {
          chat_id: chatId, message_id: query.message.message_id, parse_mode: 'Markdown', reply_markup: { inline_keyboard: keyboard }
        });
      }

      else if (data === 'AGAIN_NO') {
        bot.editMessageText('⏳ Generating your PDF Document...', { chat_id: chatId, message_id: query.message.message_id });
        await generateAndSendDocument(chatId, state);
        delete userStates[chatId];
      }

      bot.answerCallbackQuery(query.id).catch(e => console.error('Silent answer discard:', e.message));
    } catch (err) {
      console.error('Callback error', err);
      bot.answerCallbackQuery(query.id, { text: 'Error processing action.' }).catch(e => console.error('Silent answer error discard'));
    }
  });

}

// Shared Document Generation Function
async function generateAndSendDocument(chatId, state) {
  try {
    const { doc } = state;
    const { user } = doc;

    // Fetch Template defaults
    const tplRes = await db.query('SELECT * FROM templates WHERE id = $1', [doc.template_id]);
    const tpl = tplRes.rows[0];

    const document_number = await generateDocNumber(tpl.document_type || 'quotation');
    const today = new Date();
    const validityDate = new Date();
    validityDate.setDate(validityDate.getDate() + (tpl.default_validity_days || 30));

    const totals = calcDocumentTotals(doc.items);
    
    // Notes stores heading
    const notesJson = JSON.stringify({ heading: tpl.pdf_title || 'QUOTATION' });

    const insRes = await db.query(
      `INSERT INTO documents (id, document_number, type, customer_id, template_id,
       created_by, prepared_by, salesperson_id, document_date, validity_date, status,
       subtotal, vat_total, grand_total, renewal_total, terms, payment_terms, sections, notes, created_at, updated_at)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18, NOW(), NOW()) RETURNING id`,
       [document_number, tpl.document_type || 'quotation', doc.customer_id, doc.template_id,
        user.id || 'system', user.name || 'Telegram Bot', user.id || null, today.toISOString().split('T')[0], validityDate.toISOString().split('T')[0],
        'draft', totals.subtotal, totals.vat_total, totals.grand_total, totals.renewal_total,
        tpl.default_terms || '', tpl.default_payment_terms || '', tpl.sections || '[]', notesJson]
    );

    const docId = insRes.rows[0].id;

    // 2. Insert Items
    for (let i = 0; i < doc.items.length; i++) {
        const item = doc.items[i];
        const lt = calcLineTotal(item.quantity, item.unit_price, item.discount_pct);
        await db.query(
          `INSERT INTO document_items (id, document_id, product_id, description, quantity, unit_price, discount_pct, vat_rate, line_total, renewal_price, sort_order)
           VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [docId, item.product_id, item.description, item.quantity, item.unit_price, item.discount_pct || 0, item.vat_rate || 5, lt, item.renewal_price || 0, i + 1]
        );
    }

    // Fetch full customer details
    const custRes = await db.query('SELECT * FROM customers WHERE id = $1', [doc.customer_id]);
    const cust = custRes.rows[0];

    // 3. Generate HTML Payload natively in the Bot
    const htmlBody = `
      <div style="background: #fff; padding: 10px 5px; color: #333; font-family: 'Inter', sans-serif;">
        <h1 style="color: #1a56db; font-size: 24px;">${tpl.pdf_title || 'QUOTATION'}</h1>
        
        <table style="width: 100%; margin-top: 12px; font-size: 13px;">
          <tr>
            <td><strong>Doc No:</strong> ${document_number}</td>
            <td><strong>Date:</strong> ${today.toLocaleDateString('en-GB')}</td>
          </tr>
        </table>
      
        <div style="background: #f0f7ff; padding: 14px; margin-top: 14px; border: 1px solid #bfdbfe; border-radius: 8px;">
          <div style="font-size: 10px; font-weight: 700; color: #1a56db;">BILL TO</div>
          <strong style="font-size: 14px;">${cust.company_name}</strong>
          <div style="font-size: 12px; color: #555; margin-top: 4px;">${cust.contact_person} | ${cust.mobile || ''}</div>
        </div>
      
        <div style="margin-top: 24px;">
          ${(function renderSections() {
             try {
               const secs = JSON.parse(tpl.sections || '[]');
               return secs.map(s => `
                 <div style="margin-top: 24px;">
                   <h3 style="color: #1a56db; font-size: 15px;">${s.title}</h3>
                   <div class="quill-content" style="font-size: 13px; line-height: 1.6;">${s.content}</div>
                 </div>`).join('');
             } catch(e) { return ''; }
          })()}
        </div>
      
        <div style="margin-top: 24px;">
          <h3 style="color: #1a56db; font-size: 15px;">Items & Investment</h3>
          <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
            <thead>
              <tr style="background: #0f172a; color: #fff;">
                <th style="padding: 8px 10px; text-align: left;">Product</th>
                <th style="padding: 8px 10px; text-align: center;">Qty</th>
                <th style="padding: 8px 10px; text-align: right;">Unit Price</th>
                <th style="padding: 8px 10px; text-align: right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${doc.items.map(i => `
                <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 10px;"><strong>${i.product_name}</strong></td>
                  <td style="padding: 8px 10px; text-align: center;">${i.quantity}</td>
                  <td style="padding: 8px 10px; text-align: right;">${Number(i.unit_price).toFixed(2)}</td>
                  <td style="padding: 8px 10px; text-align: right;"><strong>${Number(i.quantity * i.unit_price).toFixed(2)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          
          <div style="display: flex; justify-content: flex-end; margin-top: 12px;">
            <div style="min-width: 200px; text-align: right;">
              <div style="font-size: 13px; margin-bottom: 4px;">Subtotal: AED ${totals.subtotal}</div>
              <div style="font-size: 13px; margin-bottom: 4px;">VAT (5%): AED ${totals.vat_total}</div>
              <div style="border-top: 2px solid #1a56db; padding-top: 6px; font-size: 16px; font-weight: 700; color: #1a56db;">
                TOTAL: AED ${totals.grand_total}
              </div>
            </div>
          </div>
        </div>
        
        ${tpl.default_terms ? `
        <div style="margin-top: 24px;">
          <h3 style="color: #1a56db; font-size: 14px;">Terms & Conditions</h3>
          <div class="quill-content" style="font-size: 11px;">${tpl.default_terms}</div>
        </div>` : ''}
      </div>`;

    // 4. Generate PDF via HTML Engine
    const pdfUrl = await pdfService.generatePdfFromHtml(htmlBody, { id: docId, document_number });
    const absolutePdfPath = path.join(__dirname, '..', '..', pdfUrl);
    
    // 5. Send via Telegram
    const caption = `🎯 *Proposal Generation Complete!*\n\n*Target:* ${cust.company_name}\n*Doc No:* ${document_number}\n*Total Value:* AED ${totals.grand_total}\n\nThe polished PDF is attached.`;
    
    await bot.sendDocument(chatId, fs.createReadStream(absolutePdfPath), {
        caption: caption,
        parse_mode: 'Markdown'
    });

  } catch (err) {
    console.error('Doc Gen Err:', err);
    bot.sendMessage(chatId, '❌ Critical Error while generating PDF constraints. Contact Support.');
  }
}

// Function to broadcast approval requests to admins
async function sendAdminApprovalRequest(docId, docNumber, salesName, grandTotal, requestedDiscount) {
    if (!bot) return;
    try {
        const admins = await db.query("SELECT telegram_chat_id FROM users WHERE role = 'admin' AND telegram_chat_id IS NOT NULL");
        if (admins.rows.length === 0) return;

        const msg = `⚠️ *Approval Required*\n\n*Document:* ${docNumber}\n*Sales Rep:* ${salesName}\n*Total:* AED ${grandTotal}\n*High Discount Provided.*\n\nPlease review in dashboard.`;
        
        for (const admin of admins.rows) {
            bot.sendMessage(admin.telegram_chat_id, msg, { parse_mode: 'Markdown' });
        }
    } catch (e) {
        console.error('Bot admin broadcast error', e);
    }
}

module.exports = {
  initTelegramBot,
  sendAdminApprovalRequest
};
