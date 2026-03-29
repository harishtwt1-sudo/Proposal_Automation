const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const { migrate } = require('../migrate');

function uuid() { return crypto.randomUUID(); }

async function seed() {
  console.log('🌱 Seeding database...');
  await migrate();

  const dbPath = path.join(__dirname, '..', '..', '..', 'touchworld.db');
  const sqlite = new Database(dbPath);
  sqlite.pragma('foreign_keys = ON');

  // Check if already seeded
  const existing = sqlite.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existing.count > 0) {
    console.log('⚠️  Database already has data. Skipping seed.');
    return;
  }

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const salesHash = await bcrypt.hash('Sales@123', 10);

  // Users
  const adminId = uuid();
  const managerId = uuid();
  const ahmed = uuid();
  const sara = uuid();

  const insertUser = sqlite.prepare('INSERT INTO users (id, name, email, password_hash, role, phone, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)');
  insertUser.run(adminId, 'Admin User', 'admin@touchworld.ae', adminHash, 'admin', '+971501234567');
  insertUser.run(managerId, 'Sales Manager', 'manager@touchworld.ae', salesHash, 'manager', '+971502345678');
  insertUser.run(ahmed, 'Ahmed Sales', 'ahmed@touchworld.ae', salesHash, 'sales', '+971503456789');
  insertUser.run(sara, 'Sara Sales', 'sara@touchworld.ae', salesHash, 'sales', '+971504567890');

  // Categories
  const catGPS = uuid(), catDash = uuid(), catMDVR = uuid(), catWeb = uuid(), catSoft = uuid(), catAcc = uuid();
  const insertCat = sqlite.prepare('INSERT INTO categories (id, name, description) VALUES (?, ?, ?)');
  insertCat.run(catGPS, 'GPS Tracking', 'Vehicle GPS tracking devices and subscriptions');
  insertCat.run(catDash, 'Dash Cameras', 'Dashboard cameras for fleet monitoring');
  insertCat.run(catMDVR, 'MDVR', 'Mobile Digital Video Recorders');
  insertCat.run(catWeb, 'Website Development', 'Website design and development services');
  insertCat.run(catSoft, 'Software', 'Software licenses and subscriptions');
  insertCat.run(catAcc, 'Accessories', 'Additional accessories and add-ons');

  // Products
  const insertProd = sqlite.prepare(`INSERT INTO products (id, product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`);

  // GPS products
  insertProd.run(uuid(), 'GPS-001', 'GT06N GPS Tracker', catGPS, 'Basic vehicle GPS tracker with real-time tracking, geo-fencing, and speed alerts', 350, 350, 5, 'Unit', 'Annual', 350, 200, 0, 'Most popular basic tracker');
  insertProd.run(uuid(), 'GPS-002', 'GV20 Advanced GPS Tracker', catGPS, 'Advanced GPS tracker with fuel monitoring and driver behavior', 550, 550, 5, 'Unit', 'Annual', 550, 300, 0, 'Best for fleet management');
  insertProd.run(uuid(), 'GPS-003', 'JC400 AI Dash GPS', catGPS, 'AI-powered GPS tracker with dual camera, driver fatigue detection', 1200, 1200, 5, 'Unit', 'Annual', 1200, 600, 0, 'Premium AI tracker');
  insertProd.run(uuid(), 'GPS-004', 'GPS Platform License', catGPS, 'Annual tracking platform subscription per vehicle', 200, 200, 5, 'License', 'Annual', 200, 200, 0, 'Includes web + mobile app access');
  insertProd.run(uuid(), 'GPS-005', 'GPS Installation', catGPS, 'Professional installation with wiring and testing', 150, 150, 5, 'Service', 'One-time', 150, 0, 0, '');
  insertProd.run(uuid(), 'GPS-006', 'OBD GPS Tracker', catGPS, 'Plug-and-play OBD GPS tracker, no wiring needed', 400, 400, 5, 'Unit', 'Annual', 400, 250, 0, 'Easy self-install');
  insertProd.run(uuid(), 'GPS-007', 'Personal GPS Tracker', catGPS, 'Compact personal/asset tracker with SOS button', 300, 300, 5, 'Unit', 'Annual', 300, 150, 0, 'For personal or asset tracking');
  insertProd.run(uuid(), 'GPS-008', 'SIM Card (Annual)', catGPS, 'M2M SIM card with data plan for GPS tracking', 120, 120, 5, 'Unit', 'Annual', 120, 120, 1, 'Required for all GPS devices');

  // Dash Cameras
  insertProd.run(uuid(), 'DSH-001', 'Single Lens Dash Camera', catDash, 'Full HD 1080p forward-facing dash camera with night vision', 450, 450, 5, 'Unit', 'Annual', 450, 200, 0, '');
  insertProd.run(uuid(), 'DSH-002', 'Dual Lens Dash Camera', catDash, 'Dual HD cameras (front + cabin) with infrared night vision', 750, 750, 5, 'Unit', 'Annual', 750, 350, 0, 'Driver monitoring capable');
  insertProd.run(uuid(), 'DSH-003', 'AI Dash Camera', catDash, 'AI-powered camera with ADAS and driver fatigue detection', 1500, 1500, 5, 'Unit', 'Annual', 1500, 700, 0, 'Top-of-line safety camera');
  insertProd.run(uuid(), 'DSH-004', 'Cloud Storage License', catDash, 'Cloud video storage subscription per camera (annual)', 300, 300, 5, 'License', 'Annual', 300, 300, 1, '30 days cloud storage');

  // MDVR
  insertProd.run(uuid(), 'MDVR-001', '4-Channel MDVR System', catMDVR, '4-channel mobile DVR with GPS, 4G, and Wi-Fi', 3500, 3500, 5, 'System', 'Annual', 3500, 1500, 0, 'For buses and trucks');
  insertProd.run(uuid(), 'MDVR-002', '8-Channel MDVR System', catMDVR, '8-channel mobile DVR for large vehicles', 5500, 5500, 5, 'System', 'Annual', 5500, 2500, 0, 'For large fleet vehicles');
  insertProd.run(uuid(), 'MDVR-003', 'MDVR Camera Module', catMDVR, 'Additional AHD camera for MDVR system', 350, 350, 5, 'Unit', 'One-time', 350, 0, 1, 'Compatible with MDVR-001/002');

  // Website Development
  insertProd.run(uuid(), 'WEB-001', 'Business Website (5 Pages)', catWeb, 'Professional 5-page responsive business website with SEO', 3500, 3500, 5, 'Project', 'One-time', 3500, 1000, 0, 'Includes 1 year hosting');
  insertProd.run(uuid(), 'WEB-002', 'E-commerce Website', catWeb, 'Full e-commerce website with payment gateway, 50 products', 8000, 8000, 5, 'Project', 'One-time', 8000, 2000, 0, 'WooCommerce/Shopify');
  insertProd.run(uuid(), 'WEB-003', 'Web Hosting & Maintenance', catWeb, 'Annual website hosting, SSL, and maintenance', 1200, 1200, 5, 'License', 'Annual', 1200, 1200, 0, 'Renewal service');

  // Customers
  const insertCust = sqlite.prepare('INSERT INTO customers (id, company_name, contact_person, mobile, email, office_phone, address, emirate, country, vat_trn, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  insertCust.run(uuid(), 'Al Futtaim Group', 'Mohamed Al Futtaim', '+971501112233', 'mohamed@alfuttaim.ae', '+97142223344', 'Dubai Festival City, Dubai', 'Dubai', 'UAE', '100234567890003', 'Major fleet client', adminId);
  insertCust.run(uuid(), 'Emirates Transport', 'Khalid Ibrahim', '+971502223344', 'khalid@emtransport.ae', '+97143334455', 'Al Quoz, Dubai', 'Dubai', 'UAE', '100345678901234', 'Government transport company', adminId);
  insertCust.run(uuid(), 'Aramex LLC', 'Fatima Hassan', '+971503334455', 'fatima@aramex.com', '+97144445566', 'Internet City, Dubai', 'Dubai', 'UAE', '100456789012345', 'Logistics company', adminId);
  insertCust.run(uuid(), 'Gulf Navigation', 'Saeed Ahmad', '+971504445566', 'saeed@gulfnav.ae', '+97145556677', 'Jebel Ali, Dubai', 'Dubai', 'UAE', '100567890123456', 'Maritime and logistics', adminId);
  insertCust.run(uuid(), 'Fresh Express Foods', 'Rania Khalil', '+971505556677', 'rania@freshexpress.ae', '+97146667788', 'Al Ain, Abu Dhabi', 'Abu Dhabi', 'UAE', '', 'Food delivery fleet', adminId);

  // Templates
  const defaultTerms = `1. All prices are in AED and exclusive of VAT unless stated otherwise.
2. This quotation is valid for 30 days from the date of issue.
3. Payment terms: 50% advance, 50% upon completion.
4. Installation will be completed within 3-5 business days after payment confirmation.
5. Hardware warranty: 1 year from installation date.
6. Software/platform subscription is billed annually.
7. Cancellation must be notified 30 days before renewal date.
8. Touchworld Technology LLC reserves the right to modify pricing with 30 days notice.`;

  const defaultPaymentTerms = `Payment Methods:
- Bank Transfer (preferred)
- Cheque (payable to Touchworld Technology LLC)
- Credit Card (additional 3% processing fee applies)

Bank Details:
Bank: Emirates NBD
Account Name: Touchworld Technology LLC
Account No: 1234567890
IBAN: AE12 3456 7890 1234 5678 90`;

  const insertTpl = sqlite.prepare('INSERT INTO templates (id, name, document_type, category, sections, default_terms, default_payment_terms, default_validity_days, is_default, is_favorite, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');

  const gpsSections = JSON.stringify([
    { title: 'Executive Summary', content: 'Touchworld Technology LLC proposes a comprehensive GPS fleet tracking solution to optimize your fleet operations, reduce costs, and improve driver safety.' },
    { title: 'Proposed Solution', content: 'Our GPS tracking platform provides real-time vehicle location, route optimization, geo-fencing, speed monitoring, fuel monitoring, and comprehensive reporting.' },
    { title: 'Features & Benefits', content: '• Real-time tracking on web and mobile\n• Geo-fence alerts\n• Speed violation alerts\n• Trip reports and history\n• Fuel consumption monitoring\n• Driver behavior scoring\n• 24/7 technical support' },
    { title: 'Scope of Work', content: '1. Supply and install GPS tracking devices\n2. Configure tracking platform\n3. User training (2 hours)\n4. 12 months platform subscription\n5. 12 months technical support' },
  ]);

  const dashSections = JSON.stringify([
    { title: 'Executive Summary', content: 'We propose advanced dash camera solutions to enhance fleet safety, reduce accident liability, and monitor driver behavior.' },
    { title: 'Proposed Solution', content: 'AI-powered dash cameras with real-time alerts, cloud storage, and integration with your fleet management platform.' },
  ]);

  const webSections = JSON.stringify([
    { title: 'Project Overview', content: 'We will design and develop a modern, responsive website that represents your brand professionally online.' },
    { title: 'Scope of Work', content: '1. UI/UX Design\n2. Responsive Development\n3. Content Integration\n4. SEO Optimization\n5. Testing & QA\n6. Deployment & Training' },
    { title: 'Timeline', content: 'Design: 1 week\nDevelopment: 2 weeks\nTesting: 3 days\nLaunch: 1 day\nTotal: ~3-4 weeks' },
  ]);

  const generalSections = JSON.stringify([
    { title: 'Introduction', content: '' },
    { title: 'Proposed Solution', content: '' },
    { title: 'Scope of Work', content: '' },
    { title: 'Terms & Conditions', content: '' },
  ]);

  insertTpl.run(uuid(), 'GPS Tracking Quotation', 'quotation', 'GPS Tracking', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 1, adminId);
  insertTpl.run(uuid(), 'GPS Fleet Proposal', 'proposal', 'GPS Tracking', gpsSections, defaultTerms, defaultPaymentTerms, 30, 0, 1, adminId);
  insertTpl.run(uuid(), 'Dash Camera Quotation', 'quotation', 'Dash Cameras', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 0, adminId);
  insertTpl.run(uuid(), 'Dash Camera Proposal', 'proposal', 'Dash Cameras', dashSections, defaultTerms, defaultPaymentTerms, 30, 0, 0, adminId);
  insertTpl.run(uuid(), 'MDVR System Quotation', 'quotation', 'MDVR', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 0, adminId);
  insertTpl.run(uuid(), 'Website Development Proposal', 'proposal', 'Website Development', webSections, defaultTerms, defaultPaymentTerms, 15, 0, 0, adminId);
  insertTpl.run(uuid(), 'Renewal Quotation', 'renewal', 'GPS Tracking', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 1, adminId);
  insertTpl.run(uuid(), 'General Proposal', 'proposal', 'General', generalSections, defaultTerms, defaultPaymentTerms, 30, 0, 0, adminId);

  // Settings
  const insertSetting = sqlite.prepare('INSERT INTO settings (id, key, value, updated_by) VALUES (?, ?, ?, ?)');
  insertSetting.run(uuid(), 'company_name', 'Touchworld Technology LLC', adminId);
  insertSetting.run(uuid(), 'company_address', 'Dubai, United Arab Emirates', adminId);
  insertSetting.run(uuid(), 'company_phone', '+971 4 XXX XXXX', adminId);
  insertSetting.run(uuid(), 'company_email', 'info@touchworld.ae', adminId);
  insertSetting.run(uuid(), 'company_website', 'www.touchworld.ae', adminId);
  insertSetting.run(uuid(), 'default_vat_rate', '5', adminId);
  insertSetting.run(uuid(), 'default_currency', 'AED', adminId);
  insertSetting.run(uuid(), 'default_validity_days', '30', adminId);

  console.log('✅ Seed data inserted successfully');
  console.log('');
  console.log('📧 Admin Login: admin@touchworld.ae / Admin@123');
  console.log('📧 Manager Login: manager@touchworld.ae / Sales@123');
  console.log('📧 Sales Login: ahmed@touchworld.ae / Sales@123');
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(err => { console.error(err); process.exit(1); });
}

module.exports = { seed };
