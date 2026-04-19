const router = require('express').Router();
const db = require('../config/db');
const auth = require('../middleware/auth');
const roles = require('../middleware/roles');
const { SECRET_KEYS } = require('../services/emailService');

// GET /api/v1/settings
router.get('/', auth, async (req, res, next) => {
  try {
    const result = await db.query('SELECT key, value FROM settings ORDER BY key');
    const settings = {};
    result.rows.forEach(r => {
      if (SECRET_KEYS.has(r.key)) {
        settings[r.key] = r.value ? '****' : '';
      } else {
        settings[r.key] = r.value;
      }
    });
    res.json(settings);
  } catch (err) { next(err); }
});

// PUT /api/v1/settings
router.put('/', auth, roles('admin'), async (req, res, next) => {
  try {
    const entries = Object.entries(req.body);
    for (const [key, value] of entries) {
      if (SECRET_KEYS.has(key) && value === '****') continue;
      await db.query(
        `INSERT INTO settings (id, key, value, updated_by, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, NOW())
         ON CONFLICT (key) DO UPDATE SET value = $2, updated_by = $3, updated_at = NOW()`,
        [key, value, req.user.id]
      );
    }
    res.json({ message: 'Settings updated' });
  } catch (err) { next(err); }
});

module.exports = router;
