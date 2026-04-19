const path = require('path');
const crypto = require('crypto');

let db;

if (process.env.DATABASE_URL && process.env.NODE_ENV === 'production') {
  // Use PostgreSQL for production in cloud
  const { Pool } = require('pg');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false }
  });

  db = {
    query: async (text, params) => {
      try {
        const result = await pool.query(text, params);
        return { rows: result.rows, rowCount: result.rowCount };
      } catch (err) {
        console.error('PG DB Error:', err.message);
        console.error('SQL:', text.substring(0, 300));
        throw err;
      }
    },
    pool
  };
} else {
  // Use SQLite for local development
  const Database = require('better-sqlite3');
  const dbPath = path.join(__dirname, '..', '..', 'touchworld.db');
  const sqlite = new Database(dbPath);

  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');

  function genUUID() {
    return crypto.randomUUID();
  }

  // Sanitize params: booleans→0/1, undefined→null, objects→JSON
  function sanitizeParams(params) {
    return params.map(p => {
      if (p === undefined || p === null) return null;
      if (typeof p === 'boolean') return p ? 1 : 0;
      if (typeof p === 'object' && !(p instanceof Buffer)) return JSON.stringify(p);
      return p;
    });
  }

  // Convert PG $1,$2,... params to SQLite ?,?,...
  // Critical: if $1 is used multiple times, duplicate the param value for each occurrence
  function convertParamsAndSQL(text, params) {
    if (!text) return { sql: text, params: [] };

    let sql = text;

    // Skip unsupported
    if (sql.trim().startsWith('CREATE EXTENSION')) return { sql: null, params: [] };

    // Replace PG functions/types FIRST
    const uuidsNeeded = (sql.match(/gen_random_uuid\(\)/g) || []).length;
    const uuidValues = [];
    sql = sql.replace(/gen_random_uuid\(\)/g, () => {
      const id = genUUID();
      uuidValues.push(id);
      return '?';
    });

    sql = sql.replace(/NOW\(\)/gi, "(datetime('now'))");
    sql = sql.replace(/CURRENT_DATE/gi, "(date('now'))");
    sql = sql.replace(/ILIKE/gi, 'LIKE');
    sql = sql.replace(/::text/gi, '');
    sql = sql.replace(/INTERVAL\s+'(\d+)\s+days'/gi, "'$1 days'");
    sql = sql.replace(/\(?date\('now'\)\)?\s*\+\s*'(\d+)\s+days'/gi, "date('now', '+$1 days')");

    // Now convert $N params → ? while preserving value order
    // Find all $N references in order of appearance
    const newParams = [...uuidValues]; // UUID values first
    const paramRegex = /\$(\d+)/g;
    let match;
    const replacements = [];

    while ((match = paramRegex.exec(sql)) !== null) {
      replacements.push({
        index: match.index,
        length: match[0].length,
        paramIdx: parseInt(match[1]) - 1, // Convert to 0-based
      });
    }

    // Build new SQL and params by replacing $N with ? and duplicating param values
    let newSql = '';
    let lastIdx = 0;
    for (const r of replacements) {
      newSql += sql.substring(lastIdx, r.index) + '?';
      if (r.paramIdx >= 0 && r.paramIdx < params.length) {
        newParams.push(params[r.paramIdx]);
      } else {
        newParams.push(null);
      }
      lastIdx = r.index + r.length;
    }
    newSql += sql.substring(lastIdx);

    return { sql: newSql, params: sanitizeParams(newParams) };
  }

  // Parse JSON string columns
  function parseRow(row) {
    if (!row) return row;
    const jsonCols = ['sections'];
    for (const col of jsonCols) {
      if (row[col] && typeof row[col] === 'string') {
        try { row[col] = JSON.parse(row[col]); } catch {}
      }
    }
    // Normalize COUNT(*) → count
    if ('COUNT(*)' in row) { row.count = row['COUNT(*)']; }
    return row;
  }

  // Main query interface (matches pg Pool.query)
  db = {
    query: (text, rawParams = []) => {
      const { sql, params } = convertParamsAndSQL(text, rawParams);
      if (sql === null) return { rows: [] };

      const trimmed = sql.trim();
      const upper = trimmed.toUpperCase();

      try {
        // SELECT
        if (upper.startsWith('SELECT')) {
          const rows = sqlite.prepare(trimmed).all(...params);
          return { rows: rows.map(parseRow) };
        }

        // INSERT ... RETURNING
        if (upper.startsWith('INSERT') && upper.includes('RETURNING')) {
          const insertSql = trimmed.replace(/\s+RETURNING\s+.+$/i, '');
          const info = sqlite.prepare(insertSql).run(...params);
          const tableName = trimmed.match(/INSERT\s+INTO\s+(\w+)/i)?.[1];
          if (tableName) {
            const row = sqlite.prepare(`SELECT * FROM ${tableName} WHERE rowid = ?`).get(info.lastInsertRowid);
            return { rows: row ? [parseRow(row)] : [] };
          }
          return { rows: [] };
        }

        // UPDATE ... RETURNING
        if (upper.startsWith('UPDATE') && upper.includes('RETURNING')) {
          const updateSql = trimmed.replace(/\s+RETURNING\s+.+$/i, '');
          sqlite.prepare(updateSql).run(...params);
          const tableName = trimmed.match(/UPDATE\s+(\w+)/i)?.[1];
          // Find the WHERE id = ? param (scan for'WHERE.*id.*=' pattern in SQL)
          const whereMatch = updateSql.match(/WHERE\s+\w*id\s*=\s*\?/i);
          if (tableName && whereMatch) {
            // The id value is the last param typically
            const idParam = params[params.length - 1];
            const row = sqlite.prepare(`SELECT * FROM ${tableName} WHERE id = ?`).get(idParam);
            return { rows: row ? [parseRow(row)] : [] };
          }
          return { rows: [] };
        }

        // DELETE
        if (upper.startsWith('DELETE')) {
          const delSql = trimmed.replace(/\s+RETURNING\s+.+$/i, '');
          const info = sqlite.prepare(delSql).run(...params);
          return { rows: [], rowCount: info.changes };
        }

        // Other (CREATE, ALTER, etc.)
        const info = sqlite.prepare(trimmed).run(...params);
        return { rows: [], rowCount: info.changes };

      } catch (err) {
        // Handle multi-statement SQL
        if (err.message.includes('only one statement')) {
          const stmts = trimmed.split(';').filter(s => s.trim());
          for (const stmt of stmts) {
            try { sqlite.prepare(stmt.trim()).run(); } catch (e) {
              if (!e.message.includes('already exists')) {
                console.error('Multi-stmt error:', e.message);
              }
            }
          }
          return { rows: [] };
        }

        console.error('DB Error:', err.message);
        console.error('SQL:', trimmed.substring(0, 300));
        console.error('Params count:', params.length);
        throw err;
      }
    },
    pool: sqlite,
  };
}

module.exports = db;
