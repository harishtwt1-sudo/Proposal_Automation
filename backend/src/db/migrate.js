const db = require('../config/db');

async function migrate() {
  console.log('🔄 Running migrations...');

  const statements = [
    // Users
    `CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'sales',
      phone TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Employees
    `CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      designation TEXT,
      mobile TEXT,
      email TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Categories
    `CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT
    )`,

    // Customers
    `CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      company_name TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      mobile TEXT,
      email TEXT,
      office_phone TEXT,
      address TEXT,
      emirate TEXT,
      country TEXT DEFAULT 'UAE',
      vat_trn TEXT,
      notes TEXT,
      created_by TEXT REFERENCES users(id),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Products
    `CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      product_code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id),
      description TEXT,
      default_price REAL DEFAULT 0,
      standard_ref_price REAL DEFAULT 0,
      vat_rate REAL DEFAULT 5,
      unit TEXT DEFAULT 'Unit',
      contract_type TEXT,
      first_year_price REAL DEFAULT 0,
      renewal_price REAL DEFAULT 0,
      is_addon INTEGER DEFAULT 0,
      notes TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Price Lists
    `CREATE TABLE IF NOT EXISTS price_lists (
      id TEXT PRIMARY KEY,
      product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
      effective_date TEXT NOT NULL,
      standard_price REAL DEFAULT 0,
      renewal_price REAL DEFAULT 0,
      discount_threshold REAL DEFAULT 0,
      approval_trigger_price REAL DEFAULT 0,
      notes TEXT,
      version INTEGER DEFAULT 1,
      created_by TEXT REFERENCES users(id),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Templates
    `CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      document_type TEXT NOT NULL,
      category TEXT,
      sections TEXT DEFAULT '[]',
      default_terms TEXT,
      default_payment_terms TEXT,
      default_validity_days INTEGER DEFAULT 30,
      is_default INTEGER DEFAULT 0,
      is_favorite INTEGER DEFAULT 0,
      created_by TEXT REFERENCES users(id),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Documents
    `CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      document_number TEXT UNIQUE NOT NULL,
      reference_number TEXT,
      type TEXT NOT NULL,
      customer_id TEXT REFERENCES customers(id),
      template_id TEXT REFERENCES templates(id),
      created_by TEXT REFERENCES users(id),
      prepared_by TEXT,
      salesperson_id TEXT REFERENCES users(id),
      document_date TEXT DEFAULT CURRENT_DATE,
      validity_date TEXT,
      status TEXT DEFAULT 'draft',
      subtotal REAL DEFAULT 0,
      vat_total REAL DEFAULT 0,
      grand_total REAL DEFAULT 0,
      renewal_total REAL DEFAULT 0,
      terms TEXT,
      payment_terms TEXT,
      sections TEXT DEFAULT '[]',
      notes TEXT,
      pdf_path TEXT,
      parent_document_id TEXT REFERENCES documents(id),
      approved_by TEXT REFERENCES users(id),
      approved_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Document Items
    `CREATE TABLE IF NOT EXISTS document_items (
      id TEXT PRIMARY KEY,
      document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
      product_id TEXT REFERENCES products(id),
      description TEXT,
      quantity INTEGER DEFAULT 1,
      unit_price REAL DEFAULT 0,
      discount_pct REAL DEFAULT 0,
      vat_rate REAL DEFAULT 5,
      line_total REAL DEFAULT 0,
      renewal_price REAL DEFAULT 0,
      sort_order INTEGER DEFAULT 0
    )`,

    // Approval Logs
    `CREATE TABLE IF NOT EXISTS approval_logs (
      id TEXT PRIMARY KEY,
      document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
      action TEXT NOT NULL,
      comment TEXT,
      acted_by TEXT REFERENCES users(id),
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Audit Logs
    `CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id),
      action TEXT,
      entity_type TEXT,
      entity_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Settings
    `CREATE TABLE IF NOT EXISTS settings (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE NOT NULL,
      value TEXT,
      updated_by TEXT REFERENCES users(id),
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )`,

    // Email Log
    `CREATE TABLE IF NOT EXISTS email_log (
      id TEXT PRIMARY KEY,
      document_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
      user_id TEXT REFERENCES users(id),
      to_address TEXT NOT NULL,
      cc_address TEXT,
      subject TEXT,
      body_preview TEXT,
      attachment_names TEXT,
      provider TEXT,
      status TEXT NOT NULL,
      error_message TEXT,
      message_id TEXT,
      category TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    )`,

    // Indexes
    `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id)`,
    `CREATE INDEX IF NOT EXISTS idx_products_code ON products(product_code)`,
    `CREATE INDEX IF NOT EXISTS idx_documents_customer ON documents(customer_id)`,
    `CREATE INDEX IF NOT EXISTS idx_documents_type ON documents(type)`,
    `CREATE INDEX IF NOT EXISTS idx_documents_status ON documents(status)`,
    `CREATE INDEX IF NOT EXISTS idx_documents_date ON documents(document_date)`,
    `CREATE INDEX IF NOT EXISTS idx_document_items_doc ON document_items(document_id)`,
    `CREATE INDEX IF NOT EXISTS idx_customers_company ON customers(company_name)`,
    `CREATE INDEX IF NOT EXISTS idx_audit_logs_user ON audit_logs(user_id)`,
    `CREATE INDEX IF NOT EXISTS idx_price_lists_product ON price_lists(product_id)`,
    `CREATE INDEX IF NOT EXISTS idx_email_log_document ON email_log(document_id)`,
    `CREATE INDEX IF NOT EXISTS idx_email_log_created ON email_log(created_at DESC)`
  ];

  try {
    for (const sql of statements) {
      try {
        await db.query(sql);
      } catch (e) {
        console.error('Failed SQL:', sql);
        throw e;
      }
    }
    console.log('✅ All tables created successfully');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    throw err;
  }
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { migrate };
