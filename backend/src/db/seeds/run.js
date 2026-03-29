const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { migrate } = require('../migrate');
const db = require('../../config/db');

function uuid() { return crypto.randomUUID(); }

async function seed() {
  console.log('🌱 Seeding database...');
  await migrate();

  // Check if already seeded
  const existing = await db.query('SELECT COUNT(*) as count FROM users');
  if (existing.rows[0].count > 0) {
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

  const insertUser = async (id, name, email, hash, role, phone) => {
    await db.query('INSERT INTO users (id, name, email, password_hash, role, phone, is_active) VALUES ($1, $2, $3, $4, $5, $6, 1)',
      [id, name, email, hash, role, phone]
    );
  };
  await insertUser(adminId, 'Admin User', 'admin@touchworld.ae', adminHash, 'admin', '+971501234567');
  await insertUser(managerId, 'Sales Manager', 'manager@touchworld.ae', salesHash, 'manager', '+971502345678');
  await insertUser(ahmed, 'Ahmed Sales', 'ahmed@touchworld.ae', salesHash, 'sales', '+971503456789');
  await insertUser(sara, 'Sara Sales', 'sara@touchworld.ae', salesHash, 'sales', '+971504567890');

  // Categories
  const catGPS = uuid(), catDash = uuid(), catMDVR = uuid(), catWeb = uuid(), catSoft = uuid(), catAcc = uuid();
  const insertCat = async (id, name, desc) => {
    await db.query('INSERT INTO categories (id, name, description) VALUES ($1, $2, $3)', [id, name, desc]);
  };
  await insertCat(catGPS, 'GPS Tracking', 'Vehicle GPS tracking devices and subscriptions');
  await insertCat(catDash, 'Dash Cameras', 'Dashboard cameras for fleet monitoring');
  await insertCat(catMDVR, 'MDVR', 'Mobile Digital Video Recorders');
  await insertCat(catWeb, 'Website Development', 'Website design and development services');
  await insertCat(catSoft, 'Software', 'Software licenses and subscriptions');
  await insertCat(catAcc, 'Accessories', 'Additional accessories and add-ons');

  // Products
  const insertProd = async (id, code, name, catId, desc, price, vat, unit, ct, fy, rp, addon, notes) => {
    await db.query(
      `INSERT INTO products (id, product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active) 
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, $11, $12, $13, 1)`,
      [id, code, name, catId, desc, price, vat, unit, ct, fy, rp, addon, notes]
    );
  };

  await insertProd(uuid(), 'GPS-001', 'GT06N GPS Tracker', catGPS, 'Basic vehicle GPS tracker with real-time tracking, geo-fencing, and speed alerts', 350, 5, 'Unit', 'Annual', 350, 200, 0, 'Most popular basic tracker');
  await insertProd(uuid(), 'GPS-002', 'GV20 Advanced GPS Tracker', catGPS, 'Advanced GPS tracker with fuel monitoring and driver behavior', 550, 5, 'Unit', 'Annual', 550, 300, 0, 'Best for fleet management');
  await insertProd(uuid(), 'GPS-003', 'JC400 AI Dash GPS', catGPS, 'AI-powered GPS tracker with dual camera, driver fatigue detection', 1200, 5, 'Unit', 'Annual', 1200, 600, 0, 'Premium AI tracker');
  await insertProd(uuid(), 'GPS-004', 'GPS Platform License', catGPS, 'Annual tracking platform subscription per vehicle', 200, 5, 'License', 'Annual', 200, 200, 0, 'Includes web + mobile app access');
  await insertProd(uuid(), 'GPS-005', 'GPS Installation', catGPS, 'Professional installation with wiring and testing', 150, 5, 'Service', 'One-time', 150, 0, 0, '');
  await insertProd(uuid(), 'GPS-006', 'OBD GPS Tracker', catGPS, 'Plug-and-play OBD GPS tracker, no wiring needed', 400, 5, 'Unit', 'Annual', 400, 250, 0, 'Easy self-install');
  await insertProd(uuid(), 'GPS-007', 'Personal GPS Tracker', catGPS, 'Compact personal/asset tracker with SOS button', 300, 5, 'Unit', 'Annual', 300, 150, 0, 'For personal or asset tracking');
  await insertProd(uuid(), 'GPS-008', 'SIM Card (Annual)', catGPS, 'M2M SIM card with data plan for GPS tracking', 120, 5, 'Unit', 'Annual', 120, 120, 1, 'Required for all GPS devices');

  await insertProd(uuid(), 'DSH-001', 'Single Lens Dash Camera', catDash, 'Full HD 1080p forward-facing dash camera with night vision', 450, 5, 'Unit', 'Annual', 450, 200, 0, '');
  await insertProd(uuid(), 'DSH-002', 'Dual Lens Dash Camera', catDash, 'Dual HD cameras (front + cabin) with infrared night vision', 750, 5, 'Unit', 'Annual', 750, 350, 0, 'Driver monitoring capable');
  await insertProd(uuid(), 'DSH-003', 'AI Dash Camera', catDash, 'AI-powered camera with ADAS and driver fatigue detection', 1500, 5, 'Unit', 'Annual', 1500, 700, 0, 'Top-of-line safety camera');
  await insertProd(uuid(), 'DSH-004', 'Cloud Storage License', catDash, 'Cloud video storage subscription per camera (annual)', 300, 5, 'License', 'Annual', 300, 300, 1, '30 days cloud storage');

  await insertProd(uuid(), 'MDVR-001', '4-Channel MDVR System', catMDVR, '4-channel mobile DVR with GPS, 4G, and Wi-Fi', 3500, 5, 'System', 'Annual', 3500, 1500, 0, 'For buses and trucks');
  await insertProd(uuid(), 'MDVR-002', '8-Channel MDVR System', catMDVR, '8-channel mobile DVR for large vehicles', 5500, 5, 'System', 'Annual', 5500, 2500, 0, 'For large fleet vehicles');
  await insertProd(uuid(), 'MDVR-003', 'MDVR Camera Module', catMDVR, 'Additional AHD camera for MDVR system', 350, 5, 'Unit', 'One-time', 350, 0, 1, 'Compatible with MDVR-001/002');

  await insertProd(uuid(), 'WEB-001', 'Business Website (5 Pages)', catWeb, 'Professional 5-page responsive business website with SEO', 3500, 5, 'Project', 'One-time', 3500, 1000, 0, 'Includes 1 year hosting');
  await insertProd(uuid(), 'WEB-002', 'E-commerce Website', catWeb, 'Full e-commerce website with payment gateway, 50 products', 8000, 5, 'Project', 'One-time', 8000, 2000, 0, 'WooCommerce/Shopify');
  await insertProd(uuid(), 'WEB-003', 'Web Hosting & Maintenance', catWeb, 'Annual website hosting, SSL, and maintenance', 1200, 5, 'License', 'Annual', 1200, 1200, 0, 'Renewal service');

  // Customers
  const insertCust = async (id, company, contact, mobile, email, phone, addr, emirate, country, vat, notes, user) => {
    await db.query(
      `INSERT INTO customers (id, company_name, contact_person, mobile, email, office_phone, address, emirate, country, vat_trn, notes, created_by) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [id, company, contact, mobile, email, phone, addr, emirate, country, vat, notes, user]
    );
  };
  await insertCust(uuid(), 'Al Futtaim Group', 'Mohamed Al Futtaim', '+971501112233', 'mohamed@alfuttaim.ae', '+97142223344', 'Dubai Festival City, Dubai', 'Dubai', 'UAE', '100234567890003', 'Major fleet client', adminId);
  await insertCust(uuid(), 'Emirates Transport', 'Khalid Ibrahim', '+971502223344', 'khalid@emtransport.ae', '+97143334455', 'Al Quoz, Dubai', 'Dubai', 'UAE', '100345678901234', 'Government transport company', adminId);
  await insertCust(uuid(), 'Aramex LLC', 'Fatima Hassan', '+971503334455', 'fatima@aramex.com', '+97144445566', 'Internet City, Dubai', 'Dubai', 'UAE', '100456789012345', 'Logistics company', adminId);
  await insertCust(uuid(), 'Gulf Navigation', 'Saeed Ahmad', '+971504445566', 'saeed@gulfnav.ae', '+97145556677', 'Jebel Ali, Dubai', 'Dubai', 'UAE', '100567890123456', 'Maritime and logistics', adminId);
  await insertCust(uuid(), 'Fresh Express Foods', 'Rania Khalil', '+971505556677', 'rania@freshexpress.ae', '+97146667788', 'Al Ain, Abu Dhabi', 'Abu Dhabi', 'UAE', '', 'Food delivery fleet', adminId);

  // Templates
  const defaultTerms = `1. All prices are in AED and exclusive of VAT unless stated otherwise.\n2. This quotation is valid for 30 days from the date of issue.\n3. Touchworld Technology LLC reserves the right to modify pricing.`;
  const defaultPaymentTerms = `Payment Methods:\n- Bank Transfer\n- Cheque\n- Credit Card`;

  const insertTpl = async (id, name, type, cat, sections, dTerms, pTerms, val, isDef, isFav, user) => {
    await db.query(
      `INSERT INTO templates (id, name, document_type, category, sections, default_terms, default_payment_terms, default_validity_days, is_default, is_favorite, created_by) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [id, name, type, cat, sections, dTerms, pTerms, val, isDef, isFav, user]
    );
  };

  const gpsSections = JSON.stringify([
    { title: 'Executive Summary', content: 'Comprehensive GPS fleet tracking solution to optimize your fleet operations.' }
  ]);
  const dashSections = JSON.stringify([
    { title: 'Executive Summary', content: 'Advanced dash camera solutions to enhance fleet safety.' }
  ]);

  await insertTpl(uuid(), 'GPS Tracking Quotation', 'quotation', 'GPS Tracking', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 1, adminId);
  await insertTpl(uuid(), 'GPS Fleet Proposal', 'proposal', 'GPS Tracking', gpsSections, defaultTerms, defaultPaymentTerms, 30, 0, 1, adminId);
  await insertTpl(uuid(), 'Dash Camera Quotation', 'quotation', 'Dash Cameras', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 0, adminId);
  await insertTpl(uuid(), 'Dash Camera Proposal', 'proposal', 'Dash Cameras', dashSections, defaultTerms, defaultPaymentTerms, 30, 0, 0, adminId);
  await insertTpl(uuid(), 'Renewal Quotation', 'renewal', 'GPS Tracking', '[]', defaultTerms, defaultPaymentTerms, 30, 1, 1, adminId);
  await insertTpl(uuid(), 'General Proposal', 'proposal', 'General', '[]', defaultTerms, defaultPaymentTerms, 30, 0, 0, adminId);

  // Settings
  const insertSetting = async (key, val, user) => {
    await db.query(`INSERT INTO settings (id, key, value, updated_by) VALUES ($1, $2, $3, $4)`, [uuid(), key, val, user]);
  };
  await insertSetting('company_name', 'Touchworld Technology LLC', adminId);
  await insertSetting('company_phone', '+971 4 XXX XXXX', adminId);
  await insertSetting('company_email', 'info@touchworld.ae', adminId);
  await insertSetting('default_vat_rate', '5', adminId);
  await insertSetting('default_currency', 'AED', adminId);

  console.log('✅ Seed data inserted successfully');
}

if (require.main === module) {
  seed()
    .then(() => process.exit(0))
    .catch(err => { console.error(err); process.exit(1); });
}

module.exports = { seed };
