const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');

// GET /api/v1/users
router.get('/', auth, roles('admin'), async (req, res, next) => {
  try {
    const result = await db.query('SELECT id, name, email, role, phone, is_active, created_at FROM users ORDER BY name');
    res.json(result.rows);
  } catch (err) { next(err); }
});

// POST /api/v1/users
router.post('/', auth, roles('admin'), async (req, res, next) => {
  try {
    const { name, email, password, role, phone } = req.body;
    const hash = await bcrypt.hash(password, 10);
    const result = await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, phone, is_active, created_at, updated_at)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, true, NOW(), NOW()) RETURNING id, name, email, role`,
      [name, email, hash, role || 'sales', phone]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

// PUT /api/v1/users/:id
router.put('/:id', auth, roles('admin'), async (req, res, next) => {
  try {
    const { name, email, role, phone, is_active } = req.body;
    const result = await db.query(
      `UPDATE users SET name=$1, email=$2, role=$3, phone=$4, is_active=$5, updated_at=NOW()
       WHERE id=$6 RETURNING id, name, email, role, is_active`,
      [name, email, role, phone, is_active, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// DELETE /api/v1/users/:id
router.delete('/:id', auth, roles('admin'), async (req, res, next) => {
  try {
    await db.query('UPDATE users SET is_active = false, updated_at = NOW() WHERE id = $1', [req.params.id]);
    res.json({ message: 'User deactivated' });
  } catch (err) { next(err); }
});

module.exports = router;
