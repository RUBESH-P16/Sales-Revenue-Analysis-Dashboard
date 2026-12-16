import * as XLSX from 'xlsx';
import Papa from 'papaparse';

export const CANONICAL_FIELDS = [
  { key: 'date', label: 'Order / Transaction Date', required: true, type: 'date' },
  { key: 'revenue', label: 'Revenue / Sales Amount', required: true, type: 'number' },
  { key: 'product', label: 'Product / Item Name', required: false, type: 'string' },
  { key: 'category', label: 'Category / Tier', required: false, type: 'string' },
  { key: 'region', label: 'Region / Country', required: false, type: 'string' },
  { key: 'channel', label: 'Sales Channel', required: false, type: 'string' },
  { key: 'segment', label: 'Customer Segment', required: false, type: 'string' },
  { key: 'quantity', label: 'Quantity / Units', required: false, type: 'number' },
  { key: 'cost', label: 'Cost / COGS', required: false, type: 'number' },
  { key: 'profit', label: 'Profit / Margin', required: false, type: 'number' },
  { key: 'orderId', label: 'Order / Invoice ID', required: false, type: 'string' },
  { key: 'salesRep', label: 'Sales Rep / Owner', required: false, type: 'string' },
];

const FIELD_PATTERNS = {
  date: [/^order_?date$/i, /^billing_?date$/i, /^invoice_?date$/i, /^date$/i, /^trans.*date$/i, /^sale_?date$/i, /date/i, /created_at/i, /month/i],
  revenue: [/^revenue$/i, /^total_?sales$/i, /^sales$/i, /^mrr_?total$/i, /^amount$/i, /^total$/i, /revenue/i, /sales_?amt/i, /gross/i, /price/i],
  product: [/^product(_?name)?$/i, /^plan(_?name)?$/i, /^item(_?name)?$/i, /^sku$/i, /product/i, /item/i, /plan/i],
  category: [/^category$/i, /^product_?line$/i, /^tier$/i, /^department$/i, /categ/i, /group/i],
  region: [/^region$/i, /^geography$/i, /^territory$/i, /^country$/i, /^market$/i, /^state$/i, /region/i, /geo/i],
  channel: [/^channel$/i, /^acquisition_?channel$/i, /^source$/i, /^platform$/i, /channel/i],
  segment: [/^segment$/i, /^customer_?segment$/i, /^customer_?type$/i, /segment/i],
  quantity: [/^quantity$/i, /^qty$/i, /^units(_?sold)?$/i, /^seats(_?sold)?$/i, /quant/i, /units/i, /seats/i],
  cost: [/^cost$/i, /^cogs$/i, /^infra_?cost$/i, /^expense$/i, /cost/i],
  profit: [/^profit$/i, /^net_?margin$/i, /^gross_?profit$/i, /^net_?income$/i, /profit/i, /margin$/i],
  orderId: [/^order_?id$/i, /^invoice_?id$/i, /^transaction_?id$/i, /^id$/i, /order.*no/i],
  salesRep: [/^sales_?rep$/i, /^rep$/i, /^owner$/i, /^account_?exec/i, /rep$/i],
};

export function autoDetectMapping(columns = []) {
  const mapping = {};
  const usedCols = new Set();

  for (const field of CANONICAL_FIELDS) {
    const patterns = FIELD_PATTERNS[field.key] || [];
    let matched = null;
    for (const pat of patterns) {
      const candidate = columns.find((c) => !usedCols.has(c) && pat.test(String(c).trim()));
      if (candidate) {
        matched = candidate;
        break;
      }
    }
    if (matched) {
      mapping[field.key] = matched;
      usedCols.add(matched);
    } else {
      mapping[field.key] = '';
    }
  }
  return mapping;
}

export function parseNumber(val) {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (val === null || val === undefined || val === '') return 0;
  const cleaned = String(val).replace(/[$,%\s]/g, '').replace(/,/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

export function parseDateToIso(val) {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  // Excel serial date number
  if (typeof val === 'number' && val > 20000 && val < 80000) {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const str = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  // Handle YYYY-MM
  if (/^\d{4}-\d{2}$/.test(str)) {
    return `${str}-01`;
  }
  // Handle MM/DD/YYYY or DD/MM/YYYY best-effort
  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashMatch) {
    let [, p1, p2, y] = slashMatch;
    if (y.length === 2) y = `20${y}`;
    let m = Number(p1);
    let d = Number(p2);
    if (m > 12 && d <= 12) {
      [m, d] = [d, m];
    }
    const dt = new Date(Date.UTC(Number(y), m - 1, d));
    if (!Number.isNaN(dt.getTime())) return dt.toISOString().slice(0, 10);
  }
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function normalizeRows(rawRows, mapping) {
  const normalized = [];
  for (let i = 0; i < rawRows.length; i++) {
    const r = rawRows[i];
    const isoDate = mapping.date ? parseDateToIso(r[mapping.date]) : null;
    if (!isoDate) continue;

    const revenue = mapping.revenue ? parseNumber(r[mapping.revenue]) : 0;
    const quantity = mapping.quantity ? Math.max(1, Math.round(parseNumber(r[mapping.quantity]))) : 1;
    const hasCost = Boolean(mapping.cost && r[mapping.cost] !== undefined && r[mapping.cost] !== '');
    const hasProfit = Boolean(mapping.profit && r[mapping.profit] !== undefined && r[mapping.profit] !== '');

    let cost = hasCost ? parseNumber(r[mapping.cost]) : 0;
    let profit = hasProfit ? parseNumber(r[mapping.profit]) : 0;

    if (hasCost && !hasProfit) {
      profit = Number((revenue - cost).toFixed(2));
    } else if (hasProfit && !hasCost) {
      cost = Number((revenue - profit).toFixed(2));
    } else if (!hasCost && !hasProfit) {
      // Estimate 35% margin fallback when neither cost nor profit exists in source
      cost = Number((revenue * 0.65).toFixed(2));
      profit = Number((revenue - cost).toFixed(2));
    }

    normalized.push({
      id: mapping.orderId && r[mapping.orderId] ? String(r[mapping.orderId]) : `ROW-${i + 1}`,
      date: isoDate,
      product: mapping.product && r[mapping.product] ? String(r[mapping.product]).trim() : 'General Item',
      category: mapping.category && r[mapping.category] ? String(r[mapping.category]).trim() : 'Uncategorized',
      region: mapping.region && r[mapping.region] ? String(r[mapping.region]).trim() : 'Global',
      channel: mapping.channel && r[mapping.channel] ? String(r[mapping.channel]).trim() : 'Direct',
      segment: mapping.segment && r[mapping.segment] ? String(r[mapping.segment]).trim() : 'Standard',
      salesRep: mapping.salesRep && r[mapping.salesRep] ? String(r[mapping.salesRep]).trim() : '—',
      quantity,
      revenue: Number(revenue.toFixed(2)),
      cost: Number(cost.toFixed(2)),
      profit: Number(profit.toFixed(2)),
      estimatedProfit: !hasCost && !hasProfit,
    });
  }

  normalized.sort((a, b) => a.date.localeCompare(b.date));
  return normalized;
}

export async function parseUploadedFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.tsv') || name.endsWith('.txt')) {
    const text = await file.text();
    const res = Papa.parse(text, { header: true, skipEmptyLines: true, dynamicTyping: true });
    const rows = res.data || [];
    const columns = res.meta?.fields || (rows[0] ? Object.keys(rows[0]) : []);
    return {
      kind: 'tabular',
      sheets: [{ name: file.name, columns, rows }],
    };
  }

  if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: true });
    const sheets = wb.SheetNames.map((sheetName) => {
      const ws = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
      const columns = rows[0] ? Object.keys(rows[0]) : [];
      return { name: sheetName, columns, rows };
    }).filter((s) => s.rows.length > 0);
    return { kind: 'excel', sheets };
  }

  if (name.endsWith('.json')) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const rows = Array.isArray(parsed) ? parsed : Array.isArray(parsed.data) ? parsed.data : [];
    const columns = rows[0] ? Object.keys(rows[0]) : [];
    return {
      kind: 'tabular',
      sheets: [{ name: file.name, columns, rows }],
    };
  }

  throw new Error('Unsupported file type. Please upload .xlsx, .xls, .csv, .json, or .sqlite/.db.');
}

export function getPeriodKey(isoDate, granularity) {
  if (granularity === 'day') return isoDate;
  if (granularity === 'month') return isoDate.slice(0, 7);
  if (granularity === 'quarter') {
    const y = isoDate.slice(0, 4);
    const m = Number(isoDate.slice(5, 7));
    const q = Math.ceil(m / 3);
    return `${y}-Q${q}`;
  }
  // week: Monday of week
  const d = new Date(`${isoDate}T00:00:00Z`);
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function formatPeriodLabel(key, granularity) {
  if (granularity === 'month') {
    const [y, m] = key.split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${names[Number(m) - 1]} ${y.slice(2)}`;
  }
  if (granularity === 'quarter') return key;
  if (granularity === 'week') return `Wk ${key.slice(5)}`;
  return key.slice(5);
}

export function computeDashboardAnalytics(rows, granularity = 'month') {
  const totalRevenue = rows.reduce((s, r) => s + r.revenue, 0);
  const totalProfit = rows.reduce((s, r) => s + r.profit, 0);
  const totalUnits = rows.reduce((s, r) => s + r.quantity, 0);
  const totalOrders = rows.length;
  const aov = totalOrders > 0 ? totalRevenue / totalOrders : 0;
  const marginPct = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  // Period-over-period comparison: split sorted rows chronologically into 1st half vs 2nd half of date span
  let deltas = { revenue: null, orders: null, aov: null, profit: null };
  let comparisonLabel = '2nd half vs 1st half';
  if (rows.length >= 4) {
    const minTs = new Date(`${rows[0].date}T00:00:00Z`).getTime();
    const maxTs = new Date(`${rows[rows.length - 1].date}T00:00:00Z`).getTime();
    if (maxTs > minTs) {
      const midTs = minTs + (maxTs - minTs) / 2;
      const firstHalf = [];
      const secondHalf = [];
      for (const r of rows) {
        const ts = new Date(`${r.date}T00:00:00Z`).getTime();
        if (ts < midTs) firstHalf.push(r);
        else secondHalf.push(r);
      }
      if (firstHalf.length > 0 && secondHalf.length > 0) {
        const sum = (arr, fn) => arr.reduce((a, b) => a + fn(b), 0);
        const pct = (curr, prev) => (prev > 0 ? ((curr - prev) / prev) * 100 : null);
        const rev1 = sum(firstHalf, (r) => r.revenue);
        const rev2 = sum(secondHalf, (r) => r.revenue);
        const prof1 = sum(firstHalf, (r) => r.profit);
        const prof2 = sum(secondHalf, (r) => r.profit);
        const aov1 = rev1 / firstHalf.length;
        const aov2 = rev2 / secondHalf.length;
        deltas = {
          revenue: pct(rev2, rev1),
          orders: pct(secondHalf.length, firstHalf.length),
          aov: pct(aov2, aov1),
          profit: pct(prof2, prof1),
        };
      }
    }
  }

  // Time series
  const periodMap = new Map();
  for (const r of rows) {
    const key = getPeriodKey(r.date, granularity);
    let entry = periodMap.get(key);
    if (!entry) {
      entry = {
        key,
        label: formatPeriodLabel(key, granularity),
        revenue: 0,
        profit: 0,
        orders: 0,
        units: 0,
      };
      periodMap.set(key, entry);
    }
    entry.revenue += r.revenue;
    entry.profit += r.profit;
    entry.orders += 1;
    entry.units += r.quantity;
  }

  const timeSeries = Array.from(periodMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((p) => ({
      ...p,
      revenue: Number(p.revenue.toFixed(2)),
      profit: Number(p.profit.toFixed(2)),
      marginPct: p.revenue > 0 ? Number(((p.profit / p.revenue) * 100).toFixed(1)) : 0,
    }));

  // Groupings helper
  const groupBy = (field) => {
    const map = new Map();
    for (const r of rows) {
      const k = r[field] || 'Other';
      let item = map.get(k);
      if (!item) {
        item = { name: k, revenue: 0, profit: 0, units: 0, orders: 0 };
        map.set(k, item);
      }
      item.revenue += r.revenue;
      item.profit += r.profit;
      item.units += r.quantity;
      item.orders += 1;
    }
    return Array.from(map.values())
      .map((x) => ({
        ...x,
        revenue: Number(x.revenue.toFixed(2)),
        profit: Number(x.profit.toFixed(2)),
        sharePct: totalRevenue > 0 ? Number(((x.revenue / totalRevenue) * 100).toFixed(1)) : 0,
        marginPct: x.revenue > 0 ? Number(((x.profit / x.revenue) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  };

  const products = groupBy('product');
  const categories = groupBy('category');
  const regions = groupBy('region');
  const channels = groupBy('channel');
  const segments = groupBy('segment');

  // Business insights generation
  const insights = generateBusinessInsights({
    rows,
    totalRevenue,
    totalProfit,
    marginPct,
    deltas,
    timeSeries,
    products,
    categories,
    regions,
    channels,
  });

  return {
    kpis: {
      totalRevenue,
      totalProfit,
      totalUnits,
      totalOrders,
      aov,
      marginPct,
      deltas,
      comparisonLabel,
      estimatedProfit: rows.some((r) => r.estimatedProfit),
    },
    timeSeries,
    products,
    categories,
    regions,
    channels,
    segments,
    insights,
  };
}

function fmtMoney(n) {
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

function generateBusinessInsights({
  rows,
  totalRevenue,
  marginPct,
  deltas,
  timeSeries,
  products,
  categories,
  regions,
  channels,
}) {
  if (rows.length === 0) return [];
  const insights = [];

  // 1. Pareto / Top product concentration
  if (products.length >= 2) {
    const top = products[0];
    const top20Count = Math.max(1, Math.ceil(products.length * 0.2));
    const top20Rev = products.slice(0, top20Count).reduce((s, p) => s + p.revenue, 0);
    const paretoShare = totalRevenue > 0 ? (top20Rev / totalRevenue) * 100 : 0;

    insights.push({
      id: 'pareto',
      type: 'product',
      badge: 'Product Concentration',
      title: `${top.name} leads revenue at ${fmtMoney(top.revenue)} (${top.sharePct}%)`,
      detail: `Your top ${top20Count} product${top20Count > 1 ? 's' : ''} (20% of catalog) generate ${paretoShare.toFixed(1)}% of total revenue. Watch stock, pricing power, and churn on these core drivers.`,
      metricTag: 'Pareto Analysis',
    });
  }

  // 2. Growth momentum & Peak period
  if (timeSeries.length >= 2) {
    const peak = timeSeries.reduce((best, cur) => (cur.revenue > best.revenue ? cur : best), timeSeries[0]);
    const avgPeriod = totalRevenue / timeSeries.length;
    const peakLift = avgPeriod > 0 ? ((peak.revenue - avgPeriod) / avgPeriod) * 100 : 0;
    const trendWord =
      deltas.revenue !== null
        ? deltas.revenue >= 3
          ? `upward momentum (+${deltas.revenue.toFixed(1)}% in the second half)`
          : deltas.revenue <= -3
            ? `softening momentum (${deltas.revenue.toFixed(1)}% in the second half)`
            : `steady performance (${deltas.revenue >= 0 ? '+' : ''}${deltas.revenue.toFixed(1)}% period-over-period)`
        : 'active demand across the selected timeline';

    insights.push({
      id: 'trend',
      type: 'trend',
      badge: 'Revenue Trajectory',
      title: `Peak period ${peak.label} reached ${fmtMoney(peak.revenue)} (+${peakLift.toFixed(0)}% vs avg)`,
      detail: `Overall revenue shows ${trendWord}. Compare peak periods against promotional calendars or Q4 seasonality to forecast next-quarter capacity.`,
      metricTag: 'Time-Series KPI',
    });
  }

  // 3. Volume vs Margin Category comparison
  if (categories.length >= 2) {
    const byRev = categories[0];
    const byMargin = [...categories].sort((a, b) => b.marginPct - a.marginPct)[0];
    if (byRev.name !== byMargin.name) {
      insights.push({
        id: 'margin-mix',
        type: 'margin',
        badge: 'Profitability Mix',
        title: `${byMargin.name} yields highest margin (${byMargin.marginPct}%) vs ${byRev.name} volume`,
        detail: `While ${byRev.name} drives the largest top-line share (${byRev.sharePct}%), shifting upsells toward ${byMargin.name} expands blended gross margin (currently ${marginPct.toFixed(1)}%).`,
        metricTag: 'Margin Optimization',
      });
    } else {
      insights.push({
        id: 'margin-mix',
        type: 'margin',
        badge: 'Profitability Mix',
        title: `${byRev.name} leads both revenue (${byRev.sharePct}%) and margin (${byRev.marginPct}%)`,
        detail: `Blended gross margin stands at ${marginPct.toFixed(1)}%. Doubling down on ${byRev.name} strengthens both top-line growth and bottom-line profit.`,
        metricTag: 'Margin Optimization',
      });
    }
  }

  // 4. Regional & Channel leader
  if (regions.length >= 2 || channels.length >= 2) {
    const topReg = regions[0];
    const lowReg = regions[regions.length - 1];
    const topChan = channels[0];
    insights.push({
      id: 'geo-channel',
      type: 'channel',
      badge: 'Channel & Geo Balance',
      title: `${topReg.name} (${topReg.sharePct}%) & ${topChan.name} (${topChan.sharePct}%) anchor distribution`,
      detail: `${lowReg.name} currently accounts for ${lowReg.sharePct}% of revenue (${fmtMoney(lowReg.revenue)}). Use the region & channel slicers to test whether low-share markets have untapped high-AOV segments.`,
      metricTag: 'Segment Slicing',
    });
  }

  return insights;
}

export function exportRowsToCsv(rows, filename = 'sales_filtered_export.csv') {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

export function exportRowsToExcel(rows, filename = 'sales_filtered_export.xlsx') {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Filtered_Sales');
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, filename);
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

