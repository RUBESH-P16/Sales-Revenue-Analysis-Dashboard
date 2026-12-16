import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express from 'express';
import multer from 'multer';
import { ensureSampleDataFiles } from './seedSampleData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SAMPLE_DIR = path.join(ROOT_DIR, 'sample-data');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const { dbPath: BUILTIN_DB_PATH, csvPath: SAMPLE_CSV_PATH, xlsxPath: SAMPLE_XLSX_PATH } =
  ensureSampleDataFiles(SAMPLE_DIR);

const app = express();
app.use(express.json({ limit: '10mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

// Active uploaded SQLite sessions (maps sessionId -> { filePath, originalName, createdAt })
const dbSessions = new Map();

function cleanOldSessions() {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, info] of dbSessions.entries()) {
    if (info.createdAt < cutoff) {
      try {
        if (fs.existsSync(info.filePath)) fs.unlinkSync(info.filePath);
      } catch {
        // ignore cleanup errors
      }
      dbSessions.delete(id);
    }
  }
}

function inspectSqliteDatabase(filePath) {
  const db = new DatabaseSync(filePath, { readOnly: true });
  try {
    const tableRows = db
      .prepare(
        "SELECT name, type FROM sqlite_master WHERE type IN ('table', 'view') AND name NOT LIKE 'sqlite_%' ORDER BY name"
      )
      .all();

    const tables = tableRows.map((t) => {
      const safeIdent = `"${String(t.name).replace(/"/g, '""')}"`;
      const countRow = db.prepare(`SELECT COUNT(*) AS cnt FROM ${safeIdent}`).get();
      const colInfo = db.prepare(`PRAGMA table_info(${safeIdent})`).all();
      return {
        name: t.name,
        type: t.type,
        rowCount: Number(countRow?.cnt ?? 0),
        columns: colInfo.map((c) => ({
          name: c.name,
          type: c.type || 'TEXT',
        })),
      };
    });

    return tables;
  } finally {
    db.close();
  }
}

function isReadOnlySql(sql) {
  const cleaned = sql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();
  if (!cleaned) return false;
  // Reject multiple statements separated by semicolons (allow optional trailing semicolon)
  const withoutTrailing = cleaned.replace(/;\s*$/, '');
  if (withoutTrailing.includes(';')) return false;
  return /^(select|with|pragma\s+table_info)\b/i.test(withoutTrailing);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, sqlite: true });
});

app.get('/api/sample-datasets', (_req, res) => {
  res.json({
    datasets: [
      {
        id: 'retail_csv',
        name: 'Retail & Cloud Sales (CSV)',
        filename: 'retail_sales_2025_2026.csv',
        format: 'CSV',
        rows: 960,
        description: '24 months of multi-channel sales orders across hardware, cloud, and services.',
        downloadUrl: '/api/sample-datasets/retail_sales_2025_2026.csv',
      },
      {
        id: 'saas_xlsx',
        name: 'SaaS & Enterprise Workbook (Excel)',
        filename: 'saas_and_enterprise_sales.xlsx',
        format: 'XLSX',
        rows: 670,
        description: 'Multi-sheet Excel workbook with SaaS_Invoices and Recent_Retail_Q4.',
        downloadUrl: '/api/sample-datasets/saas_and_enterprise_sales.xlsx',
      },
      {
        id: 'warehouse_db',
        name: 'Sales Data Warehouse (SQLite DB)',
        filename: 'sales_warehouse.db',
        format: 'SQLite',
        rows: 960,
        description: 'Relational SQLite database with sales_orders and product_catalog tables.',
        downloadUrl: '/api/sample-datasets/sales_warehouse.db',
      },
    ],
  });
});

app.get('/api/sample-datasets/:filename', (req, res) => {
  const allowed = {
    'retail_sales_2025_2026.csv': SAMPLE_CSV_PATH,
    'saas_and_enterprise_sales.xlsx': SAMPLE_XLSX_PATH,
    'sales_warehouse.db': BUILTIN_DB_PATH,
  };
  const target = allowed[req.params.filename];
  if (!target || !fs.existsSync(target)) {
    return res.status(404).json({ error: 'Sample dataset not found' });
  }
  res.download(target, req.params.filename);
});

app.post('/api/db/inspect', upload.single('file'), (req, res) => {
  cleanOldSessions();
  try {
    if (req.body?.source === 'builtin') {
      const tables = inspectSqliteDatabase(BUILTIN_DB_PATH);
      return res.json({
        sessionId: 'builtin',
        databaseName: 'sales_warehouse.db',
        tables,
      });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No SQLite database file uploaded' });
    }

    const header = req.file.buffer.subarray(0, 16).toString('utf8');
    if (!header.startsWith('SQLite format 3')) {
      return res.status(400).json({
        error: 'Invalid file format. Please upload a valid SQLite 3 (.db / .sqlite) database file.',
      });
    }

    const sessionId = crypto.randomUUID();
    const tmpFile = path.join(os.tmpdir(), `thirnax-db-${sessionId}.sqlite`);
    fs.writeFileSync(tmpFile, req.file.buffer);

    const tables = inspectSqliteDatabase(tmpFile);
    dbSessions.set(sessionId, {
      filePath: tmpFile,
      originalName: req.file.originalname || 'uploaded.sqlite',
      createdAt: Date.now(),
    });

    return res.json({
      sessionId,
      databaseName: req.file.originalname || 'uploaded.sqlite',
      tables,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to inspect SQLite database' });
  }
});

app.post('/api/db/query', (req, res) => {
  const { sessionId = 'builtin', table, sql, limit = 25000 } = req.body || {};

  let dbPath = null;
  if (sessionId === 'builtin') {
    dbPath = BUILTIN_DB_PATH;
  } else {
    const info = dbSessions.get(sessionId);
    if (!info || !fs.existsSync(info.filePath)) {
      return res.status(404).json({ error: 'Database session expired or not found. Please re-upload the file.' });
    }
    dbPath = info.filePath;
  }

  let db;
  try {
    db = new DatabaseSync(dbPath, { readOnly: true });
    let queryToRun = '';
    const safeLimit = Math.min(Math.max(Number(limit) || 25000, 1), 50000);

    if (sql && typeof sql === 'string' && sql.trim()) {
      if (!isReadOnlySql(sql)) {
        return res.status(400).json({
          error: 'Only single read-only SELECT or WITH queries are permitted.',
        });
      }
      queryToRun = sql.trim().replace(/;\s*$/, '');
    } else if (table && typeof table === 'string') {
      const exists = db
        .prepare("SELECT name FROM sqlite_master WHERE type IN ('table', 'view') AND name = ?")
        .get(table);
      if (!exists) {
        return res.status(404).json({ error: `Table "${table}" does not exist in database.` });
      }
      const safeIdent = `"${table.replace(/"/g, '""')}"`;
      queryToRun = `SELECT * FROM ${safeIdent} LIMIT ${safeLimit}`;
    } else {
      return res.status(400).json({ error: 'Provide either a table name or a SELECT SQL query.' });
    }

    const rows = db.prepare(queryToRun).all();
    const sliced = rows.slice(0, safeLimit);
    const columns = sliced.length > 0 ? Object.keys(sliced[0]) : [];
    return res.json({
      columns,
      rows: sliced,
      totalRows: sliced.length,
      truncated: rows.length > safeLimit,
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'SQL query execution failed' });
  } finally {
    if (db) db.close();
  }
});

app.delete('/api/db/session/:sessionId', (req, res) => {
  const { sessionId } = req.params;
  const info = dbSessions.get(sessionId);
  if (info) {
    try {
      if (fs.existsSync(info.filePath)) fs.unlinkSync(info.filePath);
    } catch {
      // ignore
    }
    dbSessions.delete(sessionId);
  }
  res.json({ ok: true });
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, () => {
  console.log(`Thirnax Sales & Revenue API running on http://localhost:${PORT}`);
});

