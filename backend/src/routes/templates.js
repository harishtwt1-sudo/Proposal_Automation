const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const { templateValidator } = require('../validators');
const validate = require('../middleware/validate');
const { getOwnershipFilter } = require('../middleware/ownership');

// GET /api/v1/templates?type=&category=
router.get('/', auth, async (req, res, next) => {
  try {
    const { type, category } = req.query;
    let where = [];
    let params = [];
    let idx = 1;
    if (type) { where.push(`document_type = $${idx++}`); params.push(type); }
    if (category) { where.push(`category = $${idx++}`); params.push(category); }

    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      where.push(`${ownFilter.sql}${idx++}`);
      params.push(ownFilter.param);
    }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const result = await db.query(`SELECT * FROM templates ${whereClause} ORDER BY is_favorite DESC, name`, params);
    res.json(result.rows);
  } catch (err) { next(err); }
});

// GET /api/v1/templates/:id
router.get('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    const params = [req.params.id];
    let query = 'SELECT * FROM templates WHERE id = $1';
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}2`;
    }

    const result = await db.query(query, params);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/templates
router.post('/', auth, templateValidator, validate, async (req, res, next) => {
  try {
    const { name, document_type, pdf_title, category, sections, default_terms, default_payment_terms, default_validity_days, is_default, is_favorite } = req.body;
    const result = await db.query(
      `INSERT INTO templates (id, name, document_type, pdf_title, category, sections, default_terms, default_payment_terms, default_validity_days, is_default, is_favorite, created_by, created_at, updated_at)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, NOW(), NOW()) RETURNING *`,
      [name, document_type, pdf_title || null, category, JSON.stringify(sections || []), default_terms, default_payment_terms, default_validity_days || 30, is_default || false, is_favorite || false, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/templates/:id
router.put('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      const checkRes = await db.query(`SELECT id FROM templates WHERE id = $1 AND ${ownFilter.sql}2`, [req.params.id, ownFilter.param]);
      if (checkRes.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    }

    const { name, document_type, pdf_title, category, sections, default_terms, default_payment_terms, default_validity_days, is_default, is_favorite } = req.body;
    const result = await db.query(
      `UPDATE templates SET name=$1, document_type=$2, pdf_title=$3, category=$4, sections=$5, default_terms=$6,
       default_payment_terms=$7, default_validity_days=$8, is_default=$9, is_favorite=$10, updated_at=NOW()
       WHERE id=$11 RETURNING *`,
      [name, document_type, pdf_title || null, category, JSON.stringify(sections || []), default_terms, default_payment_terms, default_validity_days, is_default, is_favorite, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/templates/:id/clone
router.post('/:id/clone', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    const params = [req.params.id];
    let query = 'SELECT * FROM templates WHERE id = $1';
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}2`;
    }

    const src = await db.query(query, params);
    if (src.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    const t = src.rows[0];
    const result = await db.query(
      `INSERT INTO templates (id, name, document_type, pdf_title, category, sections, default_terms, default_payment_terms, default_validity_days, is_default, is_favorite, created_by, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, false, false, $9, NOW(), NOW()) RETURNING *`,
      [t.name + ' (Copy)', t.document_type, t.pdf_title, t.category, JSON.stringify(t.sections), t.default_terms, t.default_payment_terms, t.default_validity_days, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// DELETE /api/v1/templates/:id
router.delete('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      const checkRes = await db.query(`SELECT id FROM templates WHERE id = $1 AND ${ownFilter.sql}2`, [req.params.id, ownFilter.param]);
      if (checkRes.rows.length === 0) return res.status(404).json({ error: 'Template not found' });
    }

    await db.query('DELETE FROM templates WHERE id = $1', [req.params.id]);
    res.json({ message: 'Template deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
