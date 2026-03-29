const router = require('express').Router();
const multer = require('multer');
const db = require('../config/db');
const auth = require('../middleware/auth');
const { productValidator } = require('../validators');
const validate = require('../middleware/validate');
const importService = require('../services/importService');

const upload = multer({ dest: 'uploads/' });

// GET /api/v1/products?search=&category=&active=
router.get('/', auth, async (req, res, next) => {
  try {
    const { search, category, active, page = 1, limit = 100 } = req.query;
    const offset = (page - 1) * limit;
    let where = [];
    let params = [];
    let idx = 1;

    if (search) {
      where.push(`(p.name ILIKE $${idx} OR p.product_code ILIKE $${idx} OR p.description ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (category) {
      where.push(`c.name = $${idx}`);
      params.push(category);
      idx++;
    }
    if (active !== undefined) {
      where.push(`p.is_active = $${idx}`);
      params.push(active === 'true');
      idx++;
    }

    const whereClause = where.length > 0 ? 'WHERE ' + where.join(' AND ') : '';

    const query = `
      SELECT p.*, c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      ${whereClause}
      ORDER BY p.name
      LIMIT $${idx} OFFSET $${idx + 1}
    `;
    params.push(limit, offset);

    const countQuery = `SELECT COUNT(*) FROM products p LEFT JOIN categories c ON p.category_id = c.id ${whereClause}`;

    const [data, count] = await Promise.all([
      db.query(query, params),
      db.query(countQuery, params.slice(0, -2)),
    ]);

    res.json({ data: data.rows, total: parseInt(count.rows[0].count), page: parseInt(page) });
  } catch (err) { next(err); }
});

// GET /api/v1/products/categories
router.get('/categories', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM categories ORDER BY name');
    res.json(result.rows);
  } catch (err) { next(err); }
});

// GET /api/v1/products/export
router.get('/export', auth, async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT p.product_code, p.name, c.name as category, p.description, p.default_price,
             p.standard_ref_price, p.vat_rate, p.unit, p.contract_type,
             p.first_year_price, p.renewal_price, p.is_addon, p.notes, p.is_active
      FROM products p LEFT JOIN categories c ON p.category_id = c.id ORDER BY p.name
    `);
    res.json(result.rows);
  } catch (err) { next(err); }
});

// GET /api/v1/products/import/sample
router.get('/import/sample', auth, (req, res) => {
  const sample = [
    { product_code: 'GPS-001', name: 'GT06N GPS Tracker', category: 'GPS Tracking', description: 'Basic vehicle GPS tracker', default_price: 350, standard_ref_price: 350, vat_rate: 5, unit: 'Unit', contract_type: 'Annual', first_year_price: 350, renewal_price: 200, is_addon: false, notes: '' }
  ];
  res.json({ columns: Object.keys(sample[0]), sample });
});

// GET /api/v1/products/:id
router.get('/:id', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT p.*, c.name as category_name FROM products p LEFT JOIN categories c ON p.category_id = c.id WHERE p.id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/products
router.post('/', auth, productValidator, validate, async (req, res, next) => {
  try {
    const { product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes } = req.body;
    const result = await db.query(
      `INSERT INTO products (id, product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active, created_at, updated_at)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, true, NOW(), NOW()) RETURNING *`,
      [product_code, name, category_id, description, default_price, standard_ref_price || default_price, vat_rate || 5, unit || 'Unit', contract_type, first_year_price || default_price, renewal_price, is_addon || false, notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/products/:id
router.put('/:id', auth, async (req, res, next) => {
  try {
    const { product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active } = req.body;
    const result = await db.query(
      `UPDATE products SET product_code=$1, name=$2, category_id=$3, description=$4, default_price=$5,
       standard_ref_price=$6, vat_rate=$7, unit=$8, contract_type=$9, first_year_price=$10,
       renewal_price=$11, is_addon=$12, notes=$13, is_active=$14, updated_at=NOW()
       WHERE id=$15 RETURNING *`,
      [product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/products/:id/duplicate
router.post('/:id/duplicate', auth, async (req, res, next) => {
  try {
    const src = await db.query('SELECT * FROM products WHERE id = $1', [req.params.id]);
    if (src.rows.length === 0) return res.status(404).json({ error: 'Product not found' });
    const p = src.rows[0];
    const result = await db.query(
      `INSERT INTO products (id, product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, true, NOW(), NOW()) RETURNING *`,
      [p.product_code + '-COPY', p.name + ' (Copy)', p.category_id, p.description, p.default_price, p.standard_ref_price, p.vat_rate, p.unit, p.contract_type, p.first_year_price, p.renewal_price, p.is_addon, p.notes]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// DELETE /api/v1/products/:id
router.delete('/:id', auth, async (req, res, next) => {
  try {
    await db.query('UPDATE products SET is_active = false, updated_at = NOW() WHERE id = $1', [req.params.id]);
    res.json({ message: 'Product deactivated' });
  } catch (err) { next(err); }
});

// POST /api/v1/products/import
router.post('/import', auth, upload.single('file'), async (req, res, next) => {
  try {
    const mode = req.body.mode || 'append'; // append or overwrite
    const result = await importService.importProducts(req.file, mode);
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
