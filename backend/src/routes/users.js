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
    if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const emailCheck = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (emailCheck.rows.length > 0) return res.status(400).json({ error: 'Email already exists' });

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

// GET /api/v1/users/:id
router.get('/:id', auth, roles('admin'), async (req, res, next) => {
  try {
    const result = await db.query('SELECT id, name, email, role, phone, is_active, created_at FROM users WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

// POST /api/v1/users/:id/reset-password
router.post('/:id/reset-password', auth, roles('admin'), async (req, res, next) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
    const hash = await bcrypt.hash(password, 10);
    await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, req.params.id]);
    res.json({ message: 'Password reset successful' });
  } catch (err) { next(err); }
});

// PUT /api/v1/users/me/password
router.put('/me/password', auth, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });
    
    const userRes = await db.query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
    if (userRes.rows.length === 0) return res.status(404).json({ error: 'User not found' });
    
    const isValid = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
    if (!isValid) return res.status(400).json({ error: 'Invalid current password' });
    
    const hash = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, req.user.id]);
    res.json({ message: 'Password changed successfully' });
  } catch (err) { next(err); }
});

// PUT /api/v1/users/me/profile
router.put('/me/profile', auth, async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const result = await db.query(
      'UPDATE users SET name = $1, phone = $2, updated_at = NOW() WHERE id = $3 RETURNING id, name, email, role, phone',
      [name, phone, req.user.id]
    );
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

module.exports = router;
