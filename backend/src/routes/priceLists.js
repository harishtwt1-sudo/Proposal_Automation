const router = require('express').Router();
const multer = require('multer');
const db = require('../config/db');
const auth = require('../middleware/auth');
const importService = require('../services/importService');

const upload = multer({ dest: 'uploads/' });

// GET /api/v1/price-lists?product_id=
router.get('/', auth, async (req, res, next) => {
  try {
    const { product_id } = req.query;
    let query = `
      SELECT pl.*, p.name as product_name, p.product_code
      FROM price_lists pl
      JOIN products p ON pl.product_id = p.id
    `;
    const params = [];
    if (product_id) {
      query += ' WHERE pl.product_id = $1';
      params.push(product_id);
    }
    query += ' ORDER BY pl.effective_date DESC, p.name';
    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/v1/price-lists
router.post('/', auth, async (req, res, next) => {
  try {
    const { product_id, effective_date, standard_price, renewal_price, discount_threshold, approval_trigger_price, notes } = req.body;

    // Auto-increment version
    const vResult = await db.query('SELECT COALESCE(MAX(version), 0) + 1 as next_ver FROM price_lists WHERE product_id = $1', [product_id]);
    const version = vResult.rows[0].next_ver;

    const result = await db.query(
      `INSERT INTO price_lists (id, product_id, effective_date, standard_price, renewal_price, discount_threshold, approval_trigger_price, notes, version, created_by, created_at)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9, NOW()) RETURNING *`,
      [product_id, effective_date, standard_price, renewal_price, discount_threshold, approval_trigger_price, notes, version, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/price-lists/:id
router.put('/:id', auth, async (req, res, next) => {
  try {
    const { standard_price, renewal_price, discount_threshold, approval_trigger_price, notes } = req.body;
    const result = await db.query(
      `UPDATE price_lists SET standard_price=$1, renewal_price=$2, discount_threshold=$3, approval_trigger_price=$4, notes=$5
       WHERE id=$6 RETURNING *`,
      [standard_price, renewal_price, discount_threshold, approval_trigger_price, notes, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Price list not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/price-lists/import
router.post('/import', auth, upload.single('file'), async (req, res, next) => {
  try {
    const mode = req.body.mode || 'append';
    const result = await importService.importPriceLists(req.file, mode, req.user.id);
    res.json(result);
  } catch (err) { next(err); }
});

module.exports = router;
