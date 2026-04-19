const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const { customerValidator } = require('../validators');
const validate = require('../middleware/validate');
const { getOwnershipFilter } = require('../middleware/ownership');

// GET /api/v1/customers?search=&page=&limit=
router.get('/', auth, async (req, res, next) => {
  try {
    const { search, page = 1, limit = 50 } = req.query;
    const offset = (page - 1) * limit;
    let query = 'SELECT * FROM customers';
    let countQuery = 'SELECT COUNT(*) FROM customers';
    const params = [];
    const countParams = [];

    if (search) {
      const where = ` WHERE (company_name ILIKE $1 OR contact_person ILIKE $1 OR email ILIKE $1 OR mobile ILIKE $1)`;
      query += where;
      countQuery += where;
      params.push(`%${search}%`);
      countParams.push(`%${search}%`);
    }

    const ownFilter = getOwnershipFilter(req.user);
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      countParams.push(ownFilter.param);
      const condition = `${ownFilter.sql}${params.length}`;
      query += params.length === 1 ? ` WHERE ${condition}` : ` AND ${condition}`;
      countQuery += countParams.length === 1 ? ` WHERE ${condition}` : ` AND ${condition}`;
    }

    query += ` ORDER BY company_name LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const [data, count] = await Promise.all([
      db.query(query, params),
      db.query(countQuery, countParams),
    ]);

    res.json({
      data: data.rows,
      total: parseInt(count.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) { next(err); }
});

// GET /api/v1/customers/:id
router.get('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    const params = [req.params.id];
    let query = 'SELECT * FROM customers WHERE id = $1';
    
    if (ownFilter.sql) {
      params.push(ownFilter.param);
      query += ` AND ${ownFilter.sql}2`;
    }

    const result = await db.query(query, params);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/customers
router.post('/', auth, customerValidator, validate, async (req, res, next) => {
  try {
    const { company_name, contact_person, mobile, email, office_phone, address, emirate, country, vat_trn, notes } = req.body;
    const result = await db.query(
      `INSERT INTO customers (id, company_name, contact_person, mobile, email, office_phone, address, emirate, country, vat_trn, notes, created_by, created_at, updated_at)
       VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, NOW(), NOW())
       RETURNING *`,
      [company_name, contact_person, mobile, email, office_phone, address, emirate, country || 'UAE', vat_trn, notes, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/customers/:id
router.put('/:id', auth, customerValidator, validate, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    const checkParams = [req.params.id];
    let checkQuery = 'SELECT id FROM customers WHERE id = $1';
    if (ownFilter.sql) {
      checkParams.push(ownFilter.param);
      checkQuery += ` AND ${ownFilter.sql}2`;
    }
    const checkResult = await db.query(checkQuery, checkParams);
    if (checkResult.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });

    const { company_name, contact_person, mobile, email, office_phone, address, emirate, country, vat_trn, notes } = req.body;
    const result = await db.query(
      `UPDATE customers SET company_name=$1, contact_person=$2, mobile=$3, email=$4, office_phone=$5,
       address=$6, emirate=$7, country=$8, vat_trn=$9, notes=$10, updated_at=NOW()
       WHERE id=$11 RETURNING *`,
      [company_name, contact_person, mobile, email, office_phone, address, emirate, country, vat_trn, notes, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// DELETE /api/v1/customers/:id
router.delete('/:id', auth, async (req, res, next) => {
  try {
    const ownFilter = getOwnershipFilter(req.user);
    const checkParams = [req.params.id];
    let checkQuery = 'SELECT id FROM customers WHERE id = $1';
    if (ownFilter.sql) {
      checkParams.push(ownFilter.param);
      checkQuery += ` AND ${ownFilter.sql}2`;
    }
    const checkResult = await db.query(checkQuery, checkParams);
    if (checkResult.rows.length === 0) return res.status(404).json({ error: 'Customer not found' });

    await db.query('DELETE FROM customers WHERE id = $1', [req.params.id]);
    res.json({ message: 'Customer deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
