import React, { useState, useEffect, useMemo } from 'react';
import { BarChart3, Upload, Database, FileSpreadsheet } from 'lucide-react';
import Papa from 'papaparse';
import {
  autoDetectMapping,
  normalizeRows,
  computeDashboardAnalytics,
} from './utils/dataEngine';
import ImportModal from './components/ImportModal';
import SlicerBar from './components/SlicerBar';
import KpiCards from './components/KpiCards';
import RevenueTrendChart from './components/RevenueTrendChart';
import TopProductsChart from './components/TopProductsChart';
import BreakdownCharts from './components/BreakdownCharts';
import InsightsPanel from './components/InsightsPanel';
import TransactionsTable from './components/TransactionsTable';

export default function App() {
  const [rows, setRows] = useState([]);
  const [sourceInfo, setSourceInfo] = useState({
    name: 'Loading sample warehouse...',
    format: 'CSV',
  });
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [importOpen, setImportOpen] = useState(false);

  const [granularity, setGranularity] = useState('month');
  const [activeProductFilter, setActiveProductFilter] = useState('');
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    categories: [],
    regions: [],
    channels: [],
    segments: [],
    search: '',
  });

  // Load initial sample dataset from backend API on startup
  useEffect(() => {
    let cancelled = false;
    async function loadInitial() {
      try {
        const res = await fetch('/api/sample-datasets/retail_sales_2025_2026.csv');
        if (!res.ok) throw new Error('Failed to load sample CSV');
        const text = await res.text();
        const parsed = Papa.parse(text, {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
        });
        const cols = parsed.meta?.fields || [];
        const mapping = autoDetectMapping(cols);
        const normalized = normalizeRows(parsed.data, mapping);
        if (!cancelled && normalized.length > 0) {
          applyLoadedDataset({
            rows: normalized,
            sourceName: 'Retail & Cloud Sales (2025–2026)',
            sourceFormat: 'CSV',
          });
        }
      } catch (err) {
        console.error('Initial load failed:', err);
      } finally {
        if (!cancelled) setLoadingInitial(false);
      }
    }
    loadInitial();
    return () => {
      cancelled = true;
    };
  }, []);

  const applyLoadedDataset = ({ rows: newRows, sourceName, sourceFormat }) => {
    setRows(newRows);
    setSourceInfo({ name: sourceName, format: sourceFormat });
    setActiveProductFilter('');
    const minD = newRows[0]?.date || '';
    const maxD = newRows[newRows.length - 1]?.date || '';
    setFilters({
      startDate: minD,
      endDate: maxD,
      categories: [],
      regions: [],
      channels: [],
      segments: [],
      search: '',
    });

    // Choose smart default granularity based on date span
    if (minD && maxD) {
      const spanDays =
        (new Date(`${maxD}T00:00:00Z`) - new Date(`${minD}T00:00:00Z`)) / 86400000;
      if (spanDays <= 45) setGranularity('day');
      else if (spanDays <= 140) setGranularity('week');
      else setGranularity('month');
    }
  };

  const dateBounds = useMemo(() => {
    if (rows.length === 0) return { min: '', max: '' };
    return {
      min: rows[0].date,
      max: rows[rows.length - 1].date,
    };
  }, [rows]);

  const filterOptions = useMemo(() => {
    const uniq = (arr) => Array.from(new Set(arr)).sort();
    return {
      categories: uniq(rows.map((r) => r.category)),
      regions: uniq(rows.map((r) => r.region)),
      channels: uniq(rows.map((r) => r.channel)),
      segments: uniq(rows.map((r) => r.segment)),
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filters.startDate && r.date < filters.startDate) return false;
      if (filters.endDate && r.date > filters.endDate) return false;
      if (filters.categories.length > 0 && !filters.categories.includes(r.category)) return false;
      if (filters.regions.length > 0 && !filters.regions.includes(r.region)) return false;
      if (filters.channels.length > 0 && !filters.channels.includes(r.channel)) return false;
      if (filters.segments.length > 0 && !filters.segments.includes(r.segment)) return false;
      if (activeProductFilter && r.product !== activeProductFilter) return false;
      if (
        q &&
        !r.product.toLowerCase().includes(q) &&
        !r.id.toLowerCase().includes(q) &&
        !r.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, filters, activeProductFilter]);

  const analytics = useMemo(
    () => computeDashboardAnalytics(filteredRows, granularity),
    [filteredRows, granularity]
  );

  const toggleMultiFilter = (field, value) => {
    setFilters((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== value) : [...prev[field], value],
      };
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">
                Sales &amp; Revenue Analysis
              </h1>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                  {sourceInfo.format === 'SQLite DB' ? (
                    <Database className="w-3 h-3 text-indigo-600" />
                  ) : (
                    <FileSpreadsheet className="w-3 h-3 text-indigo-600" />
                  )}
                  {sourceInfo.format}
                </span>
                <span className="truncate max-w-xs sm:max-w-md">{sourceInfo.name}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-xs transition"
            >
              <Upload className="w-4 h-4" />
              Import Data (Excel / CSV / DB)
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {loadingInitial && rows.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
            Initializing sales warehouse &amp; computing analytics...
          </div>
        ) : (
          <>
            <SlicerBar
              filters={filters}
              setFilters={setFilters}
              options={filterOptions}
              dateBounds={dateBounds}
              activeProductFilter={activeProductFilter}
              onClearProductFilter={() => setActiveProductFilter('')}
              filteredCount={filteredRows.length}
              totalCount={rows.length}
            />

            <KpiCards kpis={analytics.kpis} timeSeries={analytics.timeSeries} />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <RevenueTrendChart
                  timeSeries={analytics.timeSeries}
                  granularity={granularity}
                  onGranularityChange={setGranularity}
                />
              </div>
              <div className="lg:col-span-5">
                <TopProductsChart
                  products={analytics.products}
                  activeProduct={activeProductFilter}
                  onSelectProduct={setActiveProductFilter}
                />
              </div>
            </div>

            <BreakdownCharts
              categories={analytics.categories}
              regions={analytics.regions}
              channels={analytics.channels}
              selectedCategories={filters.categories}
              selectedRegions={filters.regions}
              onToggleCategory={(cat) => toggleMultiFilter('categories', cat)}
              onToggleRegion={(reg) => toggleMultiFilter('regions', reg)}
            />

            <InsightsPanel insights={analytics.insights} />

            <TransactionsTable rows={filteredRows} />
          </>
        )}
      </main>

      <ImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportDataset={applyLoadedDataset}
        currentSourceName={sourceInfo.name}
      />
    </div>
  );
}

