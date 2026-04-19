function replacePlaceholders(text, data) {
  if (!text) return '';
  return text.replace(/\{\{(\w+)\}\}/g, (match, key) => data[key] ?? match);
}

function generateDocumentHtml({ doc, items, customer, settings, isProposal = true, totals }) {
  const typeLabel = doc.type === 'quotation' ? 'Quotation' : doc.type === 'proposal' ? 'Proposal' : 'Renewal';

  // Extract custom heading from notes if stored as JSON (to match frontend logic)
  let customHeading = typeLabel;
  if (doc.notes) {
    try {
      const parsed = JSON.parse(doc.notes);
      if (parsed.heading) customHeading = parsed.heading;
    } catch (e) {
      // ignore
    }
  }

  const document_date = doc.document_date
    ? new Date(doc.document_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';
  const validity_date = doc.validity_date
    ? new Date(doc.validity_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';
  const today = new Date();

  const ph = {
    company_name: customer?.company_name || doc.company_name || '',
    contact_person: customer?.contact_person || doc.contact_person || '',
    customer_email: customer?.email || doc.customer_email || '',
    customer_mobile: customer?.mobile || doc.customer_mobile || '',
    customer_address: customer?.address || doc.customer_address || '',
    emirate: customer?.emirate || doc.emirate || '',
    vat_trn: customer?.vat_trn || doc.vat_trn || '',
    document_number: doc.document_number || '',
    document_date: document_date,
    validity_date: validity_date,
    prepared_by: doc.prepared_by || '',
    salesperson_name: doc.salesperson_name || '',
    reference_number: doc.reference_number || '',
    subtotal: totals?.subtotal?.toFixed(2) || '0.00',
    vat_total: totals?.vat_total?.toFixed(2) || '0.00',
    grand_total: totals?.grand_total?.toFixed(2) || '0.00',
    renewal_total: totals?.renewal_total?.toFixed(2) || '0.00',
    items_count: String((items || []).length),
    today: today.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
    year: String(today.getFullYear())
  };

  const sections = Array.isArray(doc.sections)
    ? doc.sections
    : typeof doc.sections === 'string'
    ? (() => { try { return JSON.parse(doc.sections); } catch(e) { return []; } })()
    : [];

  const activeItems = items || [];
  const standardItems = activeItems;
  const renewalItems = activeItems.filter(i => (parseFloat(i.renewal_price) || 0) > 0);

  let html = `
    <div style="background: #fff; padding: 10px 5px; min-height: 800px; color: #333; font-family: 'Inter', Arial, sans-serif;">
      
      <!-- Preview Header Logo matching web preview, though hidden in PDF via pdfService CSS if puppeteer adds its own -->
      ${settings.header_logo ? `
      <div class="no-print" style="margin-bottom: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px;">
        <img src="${settings.header_logo}" alt="Header" style="height: 60px; object-fit: contain;" />
      </div>` : ''}

      <div style="display: flex; justify-content: space-between; align-items: flex-start;">
        <div>
          <h2 style="color: #1a56db; font-size: 24px; margin-bottom: 2px; text-transform: uppercase;">${customHeading}</h2>
        </div>
        <div style="background: #1a56db; color: #fff; padding: 8px 20px; border-radius: 6px; font-weight: 700; font-size: 14px;">
          ${typeLabel.toUpperCase()}
        </div>
      </div>

      <div style="border-top: 2px solid #1a56db; margin-top: 12px; padding-top: 12px; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 13px;">
        <div><span style="color: #64748b;">Doc No:</span> <strong>${ph.document_number}</strong></div>
        <div><span style="color: #64748b;">Date:</span> <strong>${ph.document_date}</strong></div>
        <div><span style="color: #64748b;">Valid Until:</span> <strong>${ph.validity_date}</strong></div>
        <div><span style="color: #64748b;">Prepared By:</span> <strong>${ph.prepared_by}</strong></div>
      </div>
      
      <div style="background: #f0f7ff; border-radius: 8px; padding: 14px; margin-top: 14px; border: 1px solid #bfdbfe; page-break-inside: avoid;">
        <div style="font-size: 10px; font-weight: 700; color: #1a56db; margin-bottom: 3px;">BILL TO</div>
        <strong style="font-size: 14px;">${ph.company_name}</strong>
        <div style="font-size: 12px; color: #555; margin-top: 3px;">${ph.contact_person} ${ph.customer_mobile ? '| ' + ph.customer_mobile : ''} ${ph.customer_email ? '| ' + ph.customer_email : ''}</div>
        ${ph.vat_trn ? `<div style="font-size: 12px; margin-top: 3px;"><strong>TRN:</strong> ${ph.vat_trn}</div>` : ''}
      </div>

      <!-- Sections Preview BEFORE items -->
      ${sections.map(s => `
        <div style="margin-top: 24px; padding-bottom: 12px;">
          <h3 style="color: #1a56db; margin-bottom: 8px; font-size: 15px; page-break-after: avoid;">${s.title}</h3>
          <div class="quill-content" style="color: #333; font-size: 13px; line-height: 1.7;">${replacePlaceholders(s.content, ph)}</div>
        </div>
      `).join('')}

      <!-- Initial Items Preview -->
      ${standardItems.length > 0 ? `
        <div style="margin-top: 24px;">
          <h3 style="color: #1a56db; margin-bottom: 12px; font-size: 15px; page-break-after: avoid;">Items & Investment</h3>
          <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
            <thead><tr style="background: #0f172a; color: #fff;">
              <th style="padding: 8px 10px; text-align: left;">#</th>
              <th style="padding: 8px 10px; text-align: left;">Description</th>
              <th style="padding: 8px 10px; text-align: center;">Qty</th>
              <th style="padding: 8px 10px; text-align: right;">Unit Price</th>
              <th style="padding: 8px 10px; text-align: right;">Total</th>
            </tr></thead>
            <tbody>
              ${standardItems.map((item, idx) => `
                <tr style="border-bottom: 1px solid #f1f5f9; background: ${idx % 2 === 0 ? '#fff' : '#f8fafc'}; page-break-inside: avoid; vertical-align: top;">
                  <td style="padding: 8px 10px;">${idx + 1}</td>
                  <td style="padding: 8px 10px;">
                    <strong>${item.product_name}</strong>
                    <div style="font-size: 11px; color: #555; margin-top: 4px; white-space: pre-wrap;">${item.description || ''}</div>
                  </td>
                  <td style="padding: 8px 10px; text-align: center;">${item.quantity}</td>
                  <td style="padding: 8px 10px; text-align: right;">${Number(item.unit_price).toFixed(2)}</td>
                  <td style="padding: 8px 10px; text-align: right; font-weight: 600;">${Number((item.quantity * item.unit_price) * (1 - (item.discount_pct || 0)/100)).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          
          <div style="display: flex; justify-content: flex-end; margin-top: 12px; page-break-inside: avoid;">
            <div style="min-width: 200px;">
              <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px;"><span>Subtotal:</span><span>AED ${ph.subtotal}</span></div>
              <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 4px;"><span>VAT (5%):</span><span>AED ${ph.vat_total}</span></div>
              <div style="display: flex; justify-content: space-between; border-top: 2px solid #1a56db; padding-top: 6px; font-size: 16px; font-weight: 700; color: #1a56db;"><span>TOTAL INVESTMENT:</span><span>AED ${ph.grand_total}</span></div>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Renewal Items Preview -->
      ${renewalItems.length > 0 ? `
        <div style="margin-top: 32px;">
          <h3 style="color: #06b6d4; margin-bottom: 12px; font-size: 15px; page-break-after: avoid;">Annual Renewals & Subscriptions</h3>
          <p style="font-size: 12px; color: #64748b; margin-bottom: 10px;">The following items represent recurring annual charges commencing after the first year.</p>
          <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
            <thead><tr style="background: #f8fafc; color: #0f172a; border-bottom: 2px solid #06b6d4;">
              <th style="padding: 8px 10px; text-align: left;">#</th>
              <th style="padding: 8px 10px; text-align: left;">Description</th>
              <th style="padding: 8px 10px; text-align: center;">Qty</th>
              <th style="padding: 8px 10px; text-align: right;">Renewal Price</th>
              <th style="padding: 8px 10px; text-align: right;">Annual Total</th>
            </tr></thead>
            <tbody>
              ${renewalItems.map((item, idx) => `
                <tr style="border-bottom: 1px solid #f1f5f9; page-break-inside: avoid; vertical-align: top;">
                  <td style="padding: 8px 10px;">${idx + 1}</td>
                  <td style="padding: 8px 10px;">
                    <strong>${item.product_name}</strong>
                  </td>
                  <td style="padding: 8px 10px; text-align: center;">${item.quantity}</td>
                  <td style="padding: 8px 10px; text-align: right;">${Number(item.renewal_price).toFixed(2)}</td>
                  <td style="padding: 8px 10px; text-align: right; font-weight: 600;">${Number(item.quantity * item.renewal_price).toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div style="display: flex; justify-content: flex-end; margin-top: 12px; page-break-inside: avoid;">
            <div style="min-width: 200px;">
              <div style="display: flex; justify-content: space-between; border-top: 2px solid #06b6d4; padding-top: 6px; font-size: 15px; font-weight: 700; color: #06b6d4;"><span>RENEWAL TOTAL:</span><span>AED ${ph.renewal_total}</span></div>
            </div>
          </div>
        </div>
      ` : ''}

      <!-- Terms Preview -->
      ${doc.terms ? `
        <div style="margin-top: 24px; page-break-inside: avoid;">
          <h3 style="color: #1a56db; margin-bottom: 8px; font-size: 14px;">Terms & Conditions</h3>
          <div class="quill-content" style="color: #555; font-size: 12px; line-height: 1.6;">${replacePlaceholders(doc.terms, ph).replace(/\n/g, '<br/>')}</div>
        </div>
      ` : ''}
      ${doc.payment_terms ? `
        <div style="margin-top: 24px; page-break-inside: avoid;">
          <h3 style="color: #1a56db; margin-bottom: 8px; font-size: 14px;">Payment Terms</h3>
          <div class="quill-content" style="color: #555; font-size: 12px; line-height: 1.6;">${replacePlaceholders(doc.payment_terms, ph).replace(/\n/g, '<br/>')}</div>
        </div>
      ` : ''}

      <!-- Signature Preview -->
      <div style="margin-top: 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; page-break-inside: avoid;">
        <div>
          <strong style="font-size: 12px;">For ${settings.company_name || 'Touchworld Technology LLC'}</strong>
          <div style="border-bottom: 1px solid #ccc; height: 50px; margin-top: 20px;"></div>
          <div style="font-size: 11px; color: #888; margin-top: 4px;">Authorized Signature</div>
        </div>
        <div>
          <strong style="font-size: 12px;">Customer Acceptance</strong>
          <div style="border-bottom: 1px solid #ccc; height: 50px; margin-top: 20px;"></div>
          <div style="font-size: 11px; color: #888; margin-top: 4px;">Signature & Stamp</div>
        </div>
      </div>

      <!-- Preview Footer Logo -->
      ${settings.footer_logo ? `
        <div class="no-print" style="margin-top: 40px; padding-top: 16px; border-top: 1px solid #e2e8f0;">
          <img src="${settings.footer_logo}" alt="Footer" style="height: 40px; object-fit: contain;" />
        </div>
      ` : ''}

    </div>
  `;

  return html;
}

module.exports = { generateDocumentHtml, replacePlaceholders };
