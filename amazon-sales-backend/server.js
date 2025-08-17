// server.js
require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());


const PORT = process.env.PORT || 4000;

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'amazon_sales',
  port: Number(process.env.DB_PORT) || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

/* ---------- Utility cleaning functions ---------- */

function toNumberPrice(val) {
  if (val == null) return null;
  const s = String(val).trim();
  if (!s) return null;
  // remove any non-digit except dot
  const cleaned = s.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toPercentage(val) {
  if (val == null) return null;
  const cleaned = String(val).replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toFloatSafe(val) {
  if (val == null) return null;
  const m = String(val).match(/[\d.]+/);
  if (!m) return null;
  const n = parseFloat(m[0]);
  return Number.isFinite(n) ? n : null;
}

function toIntSafe(val) {
  if (val == null) return null;
  const cleaned = String(val).replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : null;
}

function stripHtml(s) {
  if (s == null) return null;
  return String(s).replace(/<[^>]*>/g, '').trim();
}

function safeUrl(u) {
  if (!u) return null;
  try {
    const url = new URL(String(u));
    return url.href;
  } catch (e) {
    return null;
  }
}

function cleanRow(row) {
  return {
    product_id: row.product_id,
    product_name: row.product_name ? String(row.product_name).trim() : null,
    category: row.category ? String(row.category).trim() : null,
    discounted_price_raw: row.discounted_price,
    discounted_price: toNumberPrice(row.discounted_price),
    actual_price_raw: row.actual_price,
    actual_price: toNumberPrice(row.actual_price),
    discount_percentage_raw: row.discount_percentage,
    discount_percentage: toPercentage(row.discount_percentage),
    rating_raw: row.rating,
    rating: toFloatSafe(row.rating),
    rating_count_raw: row.rating_count,
    rating_count: toIntSafe(row.rating_count),
    about_product_raw: row.about_product,
    about_product: stripHtml(row.about_product),
    user_id: row.user_id,
    user_name: row.user_name,
    review_id: row.review_id,
    review_title: row.review_title,
    review_content_raw: row.review_content,
    review_content: stripHtml(row.review_content),
    img_link: safeUrl(row.img_link),
    product_link: safeUrl(row.product_link)
  };
}

/* ---------- API endpoints ---------- */

/**
 * GET /api/raw-sales
 * query params: page (1-based), perPage, search
 */
app.get('/api/raw-sales', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const perPage = Math.max(1, parseInt(req.query.perPage || '25', 10));
  const search = (req.query.search || '').trim();
  const offset = (page - 1) * perPage;
  const like = `%${search}%`;

  try {
    const connection = pool;
    let where = '1';
    const paramsCount = [];
    if (search) {
      // search across product_name, category, review_content, review_title
      where = '(product_name LIKE ? OR category LIKE ? OR review_content LIKE ? OR review_title LIKE ?)';
      paramsCount.push(like, like, like, like);
    }

    const countQuery = `SELECT COUNT(*) as cnt FROM amazon_data_raw WHERE ${where}`;
    const [countRows] = await connection.execute(countQuery, paramsCount);
    const total = countRows[0].cnt;

    const dataQuery = `SELECT * FROM amazon_data_raw WHERE ${where} ORDER BY product_name LIMIT ? OFFSET ?`;
    const params = search ? [like, like, like, like, perPage, offset] : [perPage, offset];
    const [rows] = await connection.execute(dataQuery, params);

    return res.json({
      page,
      perPage,
      total,
      data: rows
    });
  } catch (err) {
    console.error('raw-sales error', err);
    return res.status(500).json({ error: 'Database error' });
  }
});

/**
 * GET /api/clean-sales
 * same params as /api/raw-sales but returns cleaned rows
 */
app.get('/api/clean-sales', async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const perPage = Math.max(1, parseInt(req.query.perPage || '25', 10));
  const search = (req.query.search || '').trim();
  const offset = (page - 1) * perPage;
  const like = `%${search}%`;

  try {
    const connection = pool;
    let where = '1';
    if (search) {
      where = '(product_name LIKE ? OR category LIKE ? OR review_content LIKE ? OR review_title LIKE ?)';
    }

    const countQuery = `SELECT COUNT(*) as cnt FROM amazon_data_raw WHERE ${where}`;
    const [countRows] = await connection.execute(countQuery, search ? [like, like, like, like] : []);
    const total = countRows[0].cnt;

    const dataQuery = `SELECT * FROM amazon_data_raw WHERE ${where} ORDER BY product_name LIMIT ? OFFSET ?`;
    const params = search ? [like, like, like, like, perPage, offset] : [perPage, offset];
    const [rows] = await connection.execute(dataQuery, params);

    // apply cleaning map
    const cleaned = rows.map(cleanRow);

    return res.json({
      page,
      perPage,
      total,
      data: cleaned
    });
  } catch (err) {
    console.error('clean-sales error', err);
    return res.status(500).json({ error: 'Database error' });
  }
});

/* optional: endpoint to fetch list of categories for a filter */
app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await pool.execute('SELECT DISTINCT category FROM amazon_data_raw WHERE category IS NOT NULL LIMIT 1000');
    const categories = rows.map(r => r.category).filter(Boolean);
    res.json({ categories });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
