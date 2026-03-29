const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const db = require('../config/db');

async function generateDocumentPdf(doc) {
  // New approach: The frontend will send the exact HTML to render.
  // This function is kept for backward compatibility if called internally without HTML,
  // but the new API route will predominantly use `generatePdfFromHtml`.
  throw new Error("PDFKit is deprecated. Please use POST /api/v1/documents/:id/generate-pdf with HTML.");
}

/**
 * Generates a PDF from an exact HTML string using Puppeteer.
 * @param {string} htmlBody The HTML payload from the frontend.
 * @param {object} doc The document object for metadata and naming.
 * @returns {string} The URL to access the PDF.
 */
async function generatePdfFromHtml(htmlBody, doc) {
  const filename = `${doc.document_number.replace(/\//g, '-')}.pdf`;
  const pdfDir = path.join(__dirname, '..', '..', 'pdfs');
  
  if (!fs.existsSync(pdfDir)) {
    fs.mkdirSync(pdfDir, { recursive: true });
  }

  const outputPath = path.join(pdfDir, filename);

  // Fetch Settings for Logos
  const settingsRes = await db.query('SELECT key, value FROM settings');
  const settings = {};
  settingsRes.rows.forEach(r => { settings[r.key] = r.value; });

  const headerLogo = settings.header_logo;
  const footerLogo = settings.footer_logo;
  const companyName = settings.company_name || 'Touchworld Technology LLC';

  // Build header & footer HTML for Puppeteer
  // Puppeteer templates must have specifically tiny fonts and distinct styling
  let headerTemplate = '<div></div>';
  if (headerLogo) {
      headerTemplate = `
      <div style="width: 100%; font-size: 10px; padding: 0 10mm; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; margin-top: 5mm;">
          <img src="${headerLogo}" style="height: 70px; max-width: 250px; object-fit: contain;" />
          <div style="color: #64748b; font-family: Arial, sans-serif;">${companyName}</div>
      </div>`;
  } else {
      headerTemplate = `
      <div style="width: 100%; font-size: 10px; padding: 0 20mm; display: flex; justify-content: flex-end; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px;">
          <strong style="color: #1a56db; font-size: 14px; font-family: Arial, sans-serif;">${companyName}</strong>
      </div>`;
  }

  let footerTemplate = `
    <div style="width: 100%; font-size: 9px; padding: 0 20mm; display: flex; justify-content: space-between; color: #94a3b8; font-family: Arial, sans-serif;">
        <span class="pageNumber"></span> / <span class="totalPages"></span>
    </div>`;
  
  if (footerLogo) {
      footerTemplate = `
      <div style="width: 100%; font-size: 9px; padding: 0 10mm; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #e2e8f0; padding-top: 10px; color: #94a3b8; font-family: Arial, sans-serif;">
          <img src="${footerLogo}" style="height: 40px; max-width: 200px; object-fit: contain;" />
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
      </div>`;
  } else if (settings.company_address) {
      footerTemplate = `
      <div style="width: 100%; font-size: 9px; padding: 0 20mm; display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #e2e8f0; padding-top: 10px; color: #94a3b8; font-family: Arial, sans-serif;">
          <div>${settings.company_address} | ${settings.company_email}</div>
          <div>Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>
      </div>`;
  }

  // Wrap the HTML body with necessary global styles for printing
  const fullHtml = `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
            body { 
                font-family: 'Inter', Arial, sans-serif; 
                -webkit-print-color-adjust: exact !important; 
                print-color-adjust: exact !important; 
                color: #0f172a;
                margin: 0;
                padding: 0;
            }
            * { box-sizing: border-box; }
            /* Hide the "live preview" subtitles when printing */
            .no-print { display: none !important; }
            /* Ensure images in sections don't break pages badly */
            img { max-width: 100%; height: auto; }
            /* Protect tables from splitting if possible */
            tr { page-break-inside: avoid; }
            h2, h3, h4 { page-break-after: avoid; }
            
            /* Quill Editor Formats */
            .quill-content {
                font-family: inherit;
                font-size: 14px;
                line-height: 1.6;
                word-wrap: break-word;
                white-space: normal;
            }
            .quill-content p {
                margin-bottom: 0.8em;
                text-align: justify;
                word-break: break-word;
            }
            .quill-content ul, .quill-content ol {
                padding-left: 1.5em;
                margin-bottom: 1em;
            }
        </style>
    </head>
    <body style="padding: 0; margin: 0;">
        ${htmlBody}
    </body>
    </html>
  `;

  // Launch Puppeteer
  const browser = await puppeteer.launch({
    headless: "new",
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    // Wait until network is idle to ensure images within HTML are loaded
    await page.setContent(fullHtml, { waitUntil: 'networkidle0' });

    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: headerLogo ? '38mm' : '25mm',
        right: '12mm',
        bottom: '25mm',
        left: '12mm'
      },
      displayHeaderFooter: true,
      headerTemplate,
      footerTemplate
    });

  } finally {
    await browser.close();
  }

  // Update DB with URL
  const fileUrl = `/pdfs/${filename}`;
  await db.query('UPDATE documents SET pdf_path = $1 WHERE id = $2', [fileUrl, doc.id]);

  return fileUrl;
}

module.exports = {
  generateDocumentPdf,
  generatePdfFromHtml
};
