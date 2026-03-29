const db = require('../config/db');

const auditLog = (action, entityType) => {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = async (data) => {
      if (res.statusCode < 400 && req.user) {
        try {
          await db.query(
            `INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, ip_address, created_at)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, NOW())`,
            [
              req.user.id,
              action,
              entityType,
              req.params.id || data?.id || null,
              JSON.stringify({ method: req.method, path: req.path }),
              req.ip,
            ]
          );
        } catch (err) {
          console.error('Audit log error:', err.message);
        }
      }
      return originalJson(data);
    };
    next();
  };
};

module.exports = auditLog;
