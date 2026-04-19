const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');

// GET /api/v1/employees (Can be accessed by sales staff to populate dropdowns)
router.get('/', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT id, name, designation, mobile, email, is_active FROM employees WHERE is_active = 1 ORDER BY name');
    res.json(result.rows);
  } catch (err) { next(err); }
});

// GET /api/v1/employees/all (For Admin Management)
router.get('/all', auth, roles('admin'), async (req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM employees ORDER BY name');
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/v1/employees
router.post('/', auth, roles('admin'), async (req, res, next) => {
  try {
    const { name, designation, mobile, email } = req.body;
    const result = await db.query(
      `INSERT INTO employees (id, name, designation, mobile, email, is_active, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, 1, NOW(), NOW()) RETURNING id, name, designation`,
      [name, designation || '', mobile || '', email || '']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/employees/:id
router.put('/:id', auth, roles('admin'), async (req, res, next) => {
  try {
    const { name, designation, mobile, email, is_active } = req.body;
    const result = await db.query(
      `UPDATE employees SET name=$1, designation=$2, mobile=$3, email=$4, is_active=$5, updated_at=NOW()
       WHERE id=$6 RETURNING id, name, designation`,
      [name, designation || '', mobile || '', email || '', is_active !== undefined ? is_active : 1, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Employee not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// DELETE /api/v1/employees/:id
router.delete('/:id', auth, roles('admin'), async (req, res, next) => {
  try {
    await db.query('UPDATE employees SET is_active = 0, updated_at = NOW() WHERE id = $1', [req.params.id]);
    res.json({ message: 'Employee deactivated' });
  } catch (err) { next(err); }
});

module.exports = router;
