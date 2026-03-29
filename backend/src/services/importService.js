const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');
const { parse } = require('csv-parse/sync');
const db = require('../config/db');

async function importProducts(file, mode = 'append') {
  const rows = parseFile(file);
  const errors = [];
  let imported = 0;

  if (mode === 'overwrite') {
    await db.query('DELETE FROM products');
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      if (!row.product_code || !row.name) {
        errors.push({ row: i + 2, error: 'product_code and name are required' });
        continue;
      }

      // Find or create category
      let categoryId = null;
      if (row.category) {
        const cat = await db.query('SELECT id FROM categories WHERE name = $1', [row.category]);
        if (cat.rows.length > 0) {
          categoryId = cat.rows[0].id;
        } else {
          const newCat = await db.query(
            'INSERT INTO categories (id, name) VALUES (gen_random_uuid(), $1) RETURNING id',
            [row.category]
          );
          categoryId = newCat.rows[0].id;
        }
      }

      await db.query(
        `INSERT INTO products (id, product_code, name, category_id, description, default_price, standard_ref_price, vat_rate, unit, contract_type, first_year_price, renewal_price, is_addon, notes, is_active, created_at, updated_at)
         VALUES (gen_random_uuid(), $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, true, NOW(), NOW())
         ON CONFLICT (product_code) DO UPDATE SET
           name=$2, category_id=$3, description=$4, default_price=$5, standard_ref_price=$6,
           vat_rate=$7, unit=$8, contract_type=$9, first_year_price=$10, renewal_price=$11,
           is_addon=$12, notes=$13, updated_at=NOW()`,
        [
          row.product_code, row.name, categoryId, row.description || '',
          parseFloat(row.default_price) || 0, parseFloat(row.standard_ref_price || row.default_price) || 0,
          parseFloat(row.vat_rate) || 5, row.unit || 'Unit', row.contract_type || '',
          parseFloat(row.first_year_price || row.default_price) || 0, parseFloat(row.renewal_price) || 0,
          row.is_addon === 'true' || row.is_addon === true, row.notes || ''
        ]
      );
      imported++;
    } catch (err) {
      errors.push({ row: i + 2, error: err.message });
    }
  }

  // Cleanup uploaded file
  if (file && file.path) fs.unlinkSync(file.path);

  return { imported, errors, total: rows.length };
}

async function importPriceLists(file, mode = 'append', userId) {
  const rows = parseFile(file);
  const errors = [];
  let imported = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      if (!row.product_code) {
        errors.push({ row: i + 2, error: 'product_code is required' });
        continue;
      }

      const product = await db.query('SELECT id FROM products WHERE product_code = $1', [row.product_code]);
      if (product.rows.length === 0) {
        errors.push({ row: i + 2, error: `Product ${row.product_code} not found` });
        continue;
      }

      const productId = product.rows[0].id;
      const vResult = await db.query('SELECT COALESCE(MAX(version), 0) + 1 as next_ver FROM price_lists WHERE product_id = $1', [productId]);

      await db.query(
        `INSERT INTO price_lists (id, product_id, effective_date, standard_price, renewal_price, discount_threshold, approval_trigger_price, notes, version, created_by, created_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
        [
          productId,
          row.effective_date || new Date().toISOString().split('T')[0],
          parseFloat(row.standard_price) || 0,
          parseFloat(row.renewal_price) || 0,
          parseFloat(row.discount_threshold) || 0,
          parseFloat(row.approval_trigger_price) || 0,
          row.notes || '',
          vResult.rows[0].next_ver,
          userId
        ]
      );
      imported++;
    } catch (err) {
      errors.push({ row: i + 2, error: err.message });
    }
  }

  if (file && file.path) fs.unlinkSync(file.path);
  return { imported, errors, total: rows.length };
}

function parseFile(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  const filePath = file.path;

  if (ext === '.csv') {
    const content = fs.readFileSync(filePath, 'utf-8');
    return parse(content, { columns: true, skip_empty_lines: true, trim: true });
  } else if (ext === '.xlsx' || ext === '.xls') {
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sheet);
  } else {
    throw new Error('Unsupported file format. Use CSV or Excel (.xlsx/.xls)');
  }
}

module.exports = { importProducts, importPriceLists };
