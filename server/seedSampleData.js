import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import * as XLSX from 'xlsx';

// Deterministic PRNG so sample datasets are reproducible
function createRng(seed = 20261216) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const PRODUCTS = [
  { id: 'PRD-101', name: 'Apex Pro Workstation', category: 'Hardware & Devices', price: 1899, margin: 0.34 },
  { id: 'PRD-102', name: 'Nova Ultrabook 14"', category: 'Hardware & Devices', price: 1299, margin: 0.31 },
  { id: 'PRD-103', name: 'Pulse Studio Monitor 32"', category: 'Hardware & Devices', price: 749, margin: 0.38 },
  { id: 'PRD-201', name: 'Thirnax Cloud Suite (Annual)', category: 'Cloud & SaaS', price: 1440, margin: 0.82 },
  { id: 'PRD-202', name: 'DataFlow Analytics Pro', category: 'Cloud & SaaS', price: 890, margin: 0.85 },
  { id: 'PRD-203', name: 'VaultSync Team Plan', category: 'Cloud & SaaS', price: 480, margin: 0.80 },
  { id: 'PRD-301', name: 'ErgoDock USB-C Hub', category: 'Accessories', price: 149, margin: 0.54 },
  { id: 'PRD-302', name: 'KeyChronos Mechanical Pro', category: 'Accessories', price: 189, margin: 0.49 },
  { id: 'PRD-303', name: 'Acoustic ANC Headset', category: 'Accessories', price: 279, margin: 0.52 },
  { id: 'PRD-401', name: 'Enterprise SLA Gold', category: 'Enterprise Services', price: 2400, margin: 0.68 },
  { id: 'PRD-402', name: 'Onboarding & Migration Pack', category: 'Enterprise Services', price: 1650, margin: 0.62 },
  { id: 'PRD-403', name: 'Security Audit Add-on', category: 'Enterprise Services', price: 950, margin: 0.71 },
];

const REGIONS = [
  { name: 'North America', weight: 0.38 },
  { name: 'Europe', weight: 0.29 },
  { name: 'Asia Pacific', weight: 0.22 },
  { name: 'Latin America', weight: 0.11 },
];

const CHANNELS = [
  { name: 'Direct Sales', weight: 0.34 },
  { name: 'Online Store', weight: 0.36 },
  { name: 'Partner Network', weight: 0.19 },
  { name: 'Marketplace', weight: 0.11 },
];

const SEGMENTS = ['Enterprise', 'Mid-Market', 'SMB', 'Consumer'];

const REPS = [
  'Maya Lin',
  'Carlos Rivera',
  'Elena Rostova',
  'Marcus Vance',
  'Priya Nair',
  'Liam O’Connor',
];

function pickWeighted(rng, items) {
  const r = rng();
  let acc = 0;
  for (const item of items) {
    acc += item.weight;
    if (r <= acc) return item;
  }
  return items[items.length - 1];
}

export function generateRetailRows(count = 960) {
  const rng = createRng(42026);
  const start = new Date('2025-01-01T00:00:00Z').getTime();
  const end = new Date('2026-12-15T00:00:00Z').getTime();
  const rows = [];

  for (let i = 0; i < count; i++) {
    // Slight upward growth trend + Q4 seasonal boost
    const u = Math.pow(rng(), 0.9);
    const ts = start + Math.floor(u * (end - start));
    const d = new Date(ts);
    const month = d.getUTCMonth(); // 0..11
    const q4Boost = month >= 9 ? 1.25 : 1.0;

    const product = PRODUCTS[Math.floor(rng() * PRODUCTS.length)];
    const region = pickWeighted(rng, REGIONS).name;
    const channel = pickWeighted(rng, CHANNELS).name;
    const segment = SEGMENTS[Math.floor(rng() * SEGMENTS.length)];
    const rep = channel === 'Online Store' || channel === 'Marketplace'
      ? 'Self-Serve'
      : REPS[Math.floor(rng() * REPS.length)];

    const baseQty =
      product.category === 'Accessories'
        ? 1 + Math.floor(rng() * 8)
        : product.category === 'Cloud & SaaS'
          ? 1 + Math.floor(rng() * 5)
          : 1 + Math.floor(rng() * 3);
    const quantity = Math.max(1, Math.round(baseQty * (rng() < 0.25 * q4Boost ? 1.5 : 1)));

    const discountPct = rng() < 0.3 ? Number((0.05 + rng() * 0.15).toFixed(2)) : 0;
    const gross = product.price * quantity;
    const revenue = Number((gross * (1 - discountPct)).toFixed(2));
    const unitCost = product.price * (1 - product.margin);
    const cost = Number((unitCost * quantity * (0.96 + rng() * 0.08)).toFixed(2));
    const profit = Number((revenue - cost).toFixed(2));

    rows.push({
      order_id: `ORD-${String(10001 + i)}`,
      order_date: d.toISOString().slice(0, 10),
      product: product.name,
      category: product.category,
      region,
      channel,
      segment,
      sales_rep: rep,
      quantity,
      unit_price: product.price,
      discount_pct: Number((discountPct * 100).toFixed(1)),
      revenue,
      cost,
      profit,
    });
  }

  rows.sort((a, b) => a.order_date.localeCompare(b.order_date));
  return rows;
}

function generateSaasRows(count = 420) {
  const rng = createRng(99102);
  const plans = [
    { name: 'Starter Monthly', category: 'Self-Serve SaaS', price: 49, margin: 0.84 },
    { name: 'Growth Team', category: 'Self-Serve SaaS', price: 199, margin: 0.86 },
    { name: 'Business Scale', category: 'Mid-Market SaaS', price: 699, margin: 0.83 },
    { name: 'Enterprise Core', category: 'Enterprise SaaS', price: 2499, margin: 0.79 },
    { name: 'AI Insights Add-on', category: 'Add-ons', price: 299, margin: 0.88 },
    { name: 'Dedicated VPC Node', category: 'Enterprise SaaS', price: 3800, margin: 0.72 },
  ];
  const regions = ['North America', 'Europe', 'Asia Pacific', 'Latin America'];
  const channels = ['Product-Led Web', 'Inside Sales', 'Enterprise AE', 'AWS Marketplace'];
  const start = new Date('2025-07-01T00:00:00Z').getTime();
  const end = new Date('2026-12-15T00:00:00Z').getTime();
  const rows = [];

  for (let i = 0; i < count; i++) {
    const ts = start + Math.floor(Math.pow(rng(), 0.82) * (end - start));
    const d = new Date(ts);
    const plan = plans[Math.floor(rng() * plans.length)];
    const seats = 1 + Math.floor(rng() * 6);
    const revenue = Number((plan.price * seats * (0.9 + rng() * 0.2)).toFixed(2));
    const cost = Number((revenue * (1 - plan.margin)).toFixed(2));
    const profit = Number((revenue - cost).toFixed(2));
    rows.push({
      Invoice_ID: `INV-${2001 + i}`,
      Billing_Date: d.toISOString().slice(0, 10),
      Plan_Name: plan.name,
      Tier: plan.category,
      Geography: regions[Math.floor(rng() * regions.length)],
      Acquisition_Channel: channels[Math.floor(rng() * channels.length)],
      Seats_Sold: seats,
      MRR_Total: revenue,
      Infra_Cost: cost,
      Net_Margin: profit,
    });
  }
  rows.sort((a, b) => a.Billing_Date.localeCompare(b.Billing_Date));
  return rows;
}

export function ensureSampleDataFiles(sampleDir) {
  fs.mkdirSync(sampleDir, { recursive: true });

  const dbPath = path.join(sampleDir, 'sales_warehouse.db');
  const csvPath = path.join(sampleDir, 'retail_sales_2025_2026.csv');
  const xlsxPath = path.join(sampleDir, 'saas_and_enterprise_sales.xlsx');

  const retailRows = generateRetailRows(960);

  if (!fs.existsSync(csvPath)) {
    const headers = Object.keys(retailRows[0]);
    const lines = [
      headers.join(','),
      ...retailRows.map((row) =>
        headers
          .map((h) => {
            const val = String(row[h] ?? '');
            return val.includes(',') || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;
          })
          .join(',')
      ),
    ];
    fs.writeFileSync(csvPath, lines.join('\n'), 'utf8');
  }

  if (!fs.existsSync(xlsxPath)) {
    const saasRows = generateSaasRows(420);
    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(saasRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'SaaS_Invoices');

    // Second sheet to showcase multi-sheet Excel selection
    const ws2 = XLSX.utils.json_to_sheet(retailRows.slice(-250));
    XLSX.utils.book_append_sheet(wb, ws2, 'Recent_Retail_Q4');
    XLSX.writeFile(wb, xlsxPath);
  }

  if (!fs.existsSync(dbPath)) {
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE sales_orders (
        order_id TEXT PRIMARY KEY,
        order_date TEXT NOT NULL,
        product TEXT NOT NULL,
        category TEXT NOT NULL,
        region TEXT NOT NULL,
        channel TEXT NOT NULL,
        segment TEXT NOT NULL,
        sales_rep TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        discount_pct REAL NOT NULL,
        revenue REAL NOT NULL,
        cost REAL NOT NULL,
        profit REAL NOT NULL
      );

      CREATE TABLE product_catalog (
        product_id TEXT PRIMARY KEY,
        product TEXT NOT NULL,
        category TEXT NOT NULL,
        unit_price REAL NOT NULL,
        target_margin_pct REAL NOT NULL
      );
    `);

    const insertOrder = db.prepare(`
      INSERT INTO sales_orders (
        order_id, order_date, product, category, region, channel, segment,
        sales_rep, quantity, unit_price, discount_pct, revenue, cost, profit
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN');
    for (const r of retailRows) {
      insertOrder.run(
        r.order_id,
        r.order_date,
        r.product,
        r.category,
        r.region,
        r.channel,
        r.segment,
        r.sales_rep,
        r.quantity,
        r.unit_price,
        r.discount_pct,
        r.revenue,
        r.cost,
        r.profit
      );
    }
    db.exec('COMMIT');

    const insertProd = db.prepare(`
      INSERT INTO product_catalog (product_id, product, category, unit_price, target_margin_pct)
      VALUES (?, ?, ?, ?, ?)
    `);
    db.exec('BEGIN');
    for (const p of PRODUCTS) {
      insertProd.run(p.id, p.name, p.category, p.price, Number((p.margin * 100).toFixed(1)));
    }
    db.exec('COMMIT');
    db.close();
  }

  return { dbPath, csvPath, xlsxPath };
}

