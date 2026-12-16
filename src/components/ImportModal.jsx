import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Database,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Play,
  Download,
  Table as TableIcon,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import {
  CANONICAL_FIELDS,
  autoDetectMapping,
  normalizeRows,
  parseUploadedFile,
} from '../utils/dataEngine';

export default function ImportModal({ isOpen, onClose, onImportDataset, currentSourceName }) {
  const [activeTab, setActiveTab] = useState('file'); // 'file' | 'database' | 'samples'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Staged tabular data before mapping confirmation
  const [stagedSheets, setStagedSheets] = useState(null);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState(0);
  const [sourceMeta, setSourceMeta] = useState({ name: '', format: '' });
  const [mapping, setMapping] = useState({});
  const [step, setStep] = useState('select'); // 'select' | 'map'

  // Database explorer state
  const [dbSession, setDbSession] = useState(null); // { sessionId, databaseName, tables }
  const [selectedTable, setSelectedTable] = useState('');
  const [sqlMode, setSqlMode] = useState(false);
  const [sqlQuery, setSqlQuery] = useState('SELECT * FROM sales_orders LIMIT 2000');

  const fileInputRef = useRef(null);
  const dbFileInputRef = useRef(null);

  if (!isOpen) return null;

  const resetModalState = () => {
    setError('');
    setStep('select');
    setStagedSheets(null);
    setSelectedSheetIdx(0);
  };

  const prepareMappingStage = (sheets, name, format) => {
    if (!sheets || sheets.length === 0 || sheets[0].rows.length === 0) {
      setError('No non-empty rows were found in the selected data source.');
      return;
    }
    const first = sheets[0];
    setStagedSheets(sheets);
    setSelectedSheetIdx(0);
    setSourceMeta({ name, format });
    setMapping(autoDetectMapping(first.columns));
    setStep('map');
    setError('');
  };

  const handleSheetChange = (idx) => {
    setSelectedSheetIdx(idx);
    const sheet = stagedSheets[idx];
    if (sheet) {
      setMapping(autoDetectMapping(sheet.columns));
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setError('');
    setLoading(true);
    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.db') || lower.endsWith('.sqlite') || lower.endsWith('.sqlite3')) {
        await handleSqliteUpload(file);
        setActiveTab('database');
        return;
      }
      const parsed = await parseUploadedFile(file);
      const format = lower.endsWith('.csv')
        ? 'CSV'
        : lower.endsWith('.json')
          ? 'JSON'
          : 'Excel';
      prepareMappingStage(parsed.sheets, file.name, format);
    } catch (err) {
      setError(err.message || 'Could not parse uploaded file.');
    } finally {
      setLoading(false);
    }
  };

  const handleSqliteUpload = async (file) => {
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/db/inspect', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to inspect SQLite database.');
      setDbSession(data);
      const firstTable = data.tables?.[0]?.name || '';
      setSelectedTable(firstTable);
      if (firstTable) {
        setSqlQuery(`SELECT * FROM "${firstTable}" LIMIT 5000`);
      }
    } catch (err) {
      setError(err.message || 'Database upload failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectBuiltinDb = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/db/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'builtin' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to connect to built-in SQLite database.');
      setDbSession(data);
      const defaultTable = data.tables.find((t) => t.name === 'sales_orders')?.name || data.tables[0]?.name || '';
      setSelectedTable(defaultTable);
      setSqlQuery(
        `SELECT o.*, p.target_margin_pct\nFROM sales_orders o\nLEFT JOIN product_catalog p ON o.product = p.product\nORDER BY o.order_date`
      );
    } catch (err) {
      setError(err.message || 'Failed to inspect built-in database.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadFromDatabase = async () => {
    if (!dbSession) return;
    setError('');
    setLoading(true);
    try {
      const payload = sqlMode
        ? { sessionId: dbSession.sessionId, sql: sqlQuery }
        : { sessionId: dbSession.sessionId, table: selectedTable };
      const res = await fetch('/api/db/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to query database.');
      const label = sqlMode
        ? `${dbSession.databaseName} (SQL Query)`
        : `${dbSession.databaseName} · ${selectedTable}`;
      prepareMappingStage(
        [{ name: selectedTable || 'QueryResult', columns: data.columns, rows: data.rows }],
        label,
        'SQLite DB'
      );
    } catch (err) {
      setError(err.message || 'Database query failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadSampleFile = async (filename, label, format) => {
    setError('');
    setLoading(true);
    try {
      if (format === 'SQLite') {
        setActiveTab('database');
        await handleConnectBuiltinDb();
        return;
      }
      const res = await fetch(`/api/sample-datasets/${filename}`);
      if (!res.ok) throw new Error('Could not fetch sample dataset from backend.');
      const blob = await res.blob();
      const file = new File([blob], filename, { type: blob.type });
      const parsed = await parseUploadedFile(file);
      prepareMappingStage(parsed.sheets, label, format);
    } catch (err) {
      setError(err.message || 'Could not load sample dataset.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmMapping = () => {
    const activeSheet = stagedSheets[selectedSheetIdx];
    if (!mapping.date || !mapping.revenue) {
      setError('Please map both a Date column and a Revenue / Sales Amount column.');
      return;
    }
    const normalized = normalizeRows(activeSheet.rows, mapping);
    if (normalized.length === 0) {
      setError('No valid rows could be parsed with the selected Date/Revenue columns.');
      return;
    }
    const sheetSuffix = stagedSheets.length > 1 ? ` (${activeSheet.name})` : '';
    onImportDataset({
      rows: normalized,
      sourceName: `${sourceMeta.name}${sheetSuffix}`,
      sourceFormat: sourceMeta.format,
      rawCount: activeSheet.rows.length,
    });
    resetModalState();
    onClose();
  };

  const activeSheet = stagedSheets?.[selectedSheetIdx];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/70">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Upload className="w-5 h-5 text-indigo-600" />
              Import Sales &amp; Revenue Data
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Active source: <span className="font-medium text-slate-700">{currentSourceName}</span>
            </p>
          </div>
          <button
            onClick={() => {
              resetModalState();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
            aria-label="Close import modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {step === 'select' ? (
            <>
              {/* Source Tabs */}
              <div className="flex flex-wrap gap-2 mb-6 border-b border-slate-200 pb-3">
                <button
                  onClick={() => { setActiveTab('file'); setError(''); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                    activeTab === 'file'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Excel / CSV / JSON
                </button>
                <button
                  onClick={() => { setActiveTab('database'); setError(''); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                    activeTab === 'database'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Database className="w-4 h-4" />
                  SQLite Database &amp; SQL
                </button>
                <button
                  onClick={() => { setActiveTab('samples'); setError(''); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
                    activeTab === 'samples'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  Sample Datasets
                </button>
              </div>

              {activeTab === 'file' && (
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) handleFileUpload(f);
                  }}
                  className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-2xl p-10 text-center bg-slate-50/50 transition"
                >
                  <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                    <FileSpreadsheet className="w-7 h-7" />
                  </div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Drop your Excel, CSV, or JSON file here
                  </h3>
                  <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                    Supports multi-sheet <code className="text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">.xlsx</code> /{' '}
                    <code className="text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">.xls</code>,{' '}
                    <code className="text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">.csv</code>,{' '}
                    <code className="text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">.json</code>, and{' '}
                    <code className="text-xs bg-slate-200/70 px-1.5 py-0.5 rounded">.sqlite/.db</code>.
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".xlsx,.xls,.csv,.tsv,.json,.db,.sqlite,.sqlite3"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                  <button
                    disabled={loading}
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-xs transition disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4" />
                    {loading ? 'Parsing File...' : 'Browse Files'}
                  </button>
                </div>
              )}

              {activeTab === 'database' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">
                        Connect to a SQLite Database
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Inspect tables and execute read-only SELECT queries directly against your database.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        ref={dbFileInputRef}
                        type="file"
                        accept=".db,.sqlite,.sqlite3"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleSqliteUpload(f);
                        }}
                      />
                      <button
                        disabled={loading}
                        onClick={() => dbFileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload .db / .sqlite
                      </button>
                      <button
                        disabled={loading}
                        onClick={handleConnectBuiltinDb}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white transition"
                      >
                        <Database className="w-3.5 h-3.5" />
                        Connect Sample Warehouse DB
                      </button>
                    </div>
                  </div>

                  {dbSession && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* Table List */}
                      <div className="md:col-span-5 border border-slate-200 rounded-xl overflow-hidden">
                        <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                            {dbSession.databaseName}
                          </span>
                          <span className="text-xs text-slate-500">
                            {dbSession.tables.length} tables
                          </span>
                        </div>
                        <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                          {dbSession.tables.map((tbl) => (
                            <button
                              key={tbl.name}
                              onClick={() => {
                                setSelectedTable(tbl.name);
                                setSqlMode(false);
                                setSqlQuery(`SELECT * FROM "${tbl.name}" LIMIT 5000`);
                              }}
                              className={`w-full text-left px-3.5 py-2.5 transition ${
                                selectedTable === tbl.name && !sqlMode
                                  ? 'bg-indigo-50/80 border-l-4 border-indigo-600'
                                  : 'hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
                                  <TableIcon className="w-3.5 h-3.5 text-slate-400" />
                                  {tbl.name}
                                </span>
                                <span className="text-xs font-mono-num text-slate-500">
                                  {tbl.rowCount.toLocaleString()} rows
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-1 truncate">
                                {tbl.columns.map((c) => c.name).join(', ')}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Query / Table Load Panel */}
                      <div className="md:col-span-7 border border-slate-200 rounded-xl p-4 flex flex-col justify-between bg-white">
                        <div>
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex gap-2">
                              <button
                                onClick={() => setSqlMode(false)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                  !sqlMode
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                Full Table
                              </button>
                              <button
                                onClick={() => setSqlMode(true)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                  sqlMode
                                    ? 'bg-slate-900 text-white'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              >
                                Custom SQL Query
                              </button>
                            </div>
                          </div>

                          {!sqlMode ? (
                            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600">
                              Selected table: <strong className="text-slate-900">{selectedTable || 'None'}</strong>
                              <p className="mt-1 text-slate-500">
                                Click <strong>Query &amp; Map Columns</strong> to extract rows from this table and inspect the field mapping.
                              </p>
                            </div>
                          ) : (
                            <div>
                              <textarea
                                value={sqlQuery}
                                onChange={(e) => setSqlQuery(e.target.value)}
                                rows={5}
                                className="w-full rounded-lg border border-slate-300 p-3 font-mono-num text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                placeholder="SELECT * FROM sales_orders"
                              />
                              <p className="text-[11px] text-slate-400 mt-1">
                                Read-only SELECT or WITH queries only.
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="mt-4 flex justify-end">
                          <button
                            disabled={loading || (!sqlMode && !selectedTable)}
                            onClick={handleLoadFromDatabase}
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition disabled:opacity-50"
                          >
                            <Play className="w-4 h-4" />
                            {loading ? 'Querying...' : 'Query & Map Columns'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'samples' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    {
                      title: 'Retail & Cloud Sales',
                      format: 'CSV',
                      filename: 'retail_sales_2025_2026.csv',
                      rows: '960 orders',
                      desc: '24 months of multi-channel sales across Hardware, Cloud & SaaS, Accessories, and Enterprise Services.',
                    },
                    {
                      title: 'SaaS & Enterprise Workbook',
                      format: 'Excel',
                      filename: 'saas_and_enterprise_sales.xlsx',
                      rows: '2 sheets · 670 rows',
                      desc: 'Multi-sheet Excel workbook with SaaS_Invoices (custom column names) and Recent_Retail_Q4.',
                    },
                    {
                      title: 'Sales Data Warehouse',
                      format: 'SQLite',
                      filename: 'sales_warehouse.db',
                      rows: '2 relational tables',
                      desc: 'SQLite database with sales_orders and product_catalog tables ready for SQL joins and slicing.',
                    },
                  ].map((item) => (
                    <div
                      key={item.filename}
                      className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between hover:border-indigo-300 transition bg-slate-50/40"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-100">
                            {item.format}
                          </span>
                          <span className="text-xs text-slate-500">{item.rows}</span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900">{item.title}</h4>
                        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{item.desc}</p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center gap-2">
                        <button
                          disabled={loading}
                          onClick={() => handleLoadSampleFile(item.filename, item.title, item.format)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition"
                        >
                          Load Data
                        </button>
                        <a
                          href={`/api/sample-datasets/${item.filename}`}
                          download={item.filename}
                          className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 transition"
                          title={`Download ${item.filename}`}
                        >
                          <Download className="w-4 h-4" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* Mapping Review Step */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    Verify Column Mapping ({activeSheet?.rows.length.toLocaleString()} rows)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    We auto-detected your columns. Adjust any field below before loading into the dashboard.
                  </p>
                </div>

                {stagedSheets.length > 1 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-600">Excel Sheet:</span>
                    <select
                      value={selectedSheetIdx}
                      onChange={(e) => handleSheetChange(Number(e.target.value))}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                    >
                      {stagedSheets.map((s, idx) => (
                        <option key={s.name} value={idx}>
                          {s.name} ({s.rows.length} rows)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {CANONICAL_FIELDS.map((field) => (
                  <div
                    key={field.key}
                    className="rounded-xl border border-slate-200 p-3 bg-slate-50/50"
                  >
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-1">*</span>}
                    </label>
                    <select
                      value={mapping[field.key] || ''}
                      onChange={(e) =>
                        setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">— Not mapped —</option>
                      {(activeSheet?.columns || []).map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {/* Sample Preview */}
              {activeSheet && (
                <div>
                  <h4 className="text-xs font-semibold text-slate-600 uppercase tracking-wider mb-2">
                    Source Preview (First 3 Rows)
                  </h4>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="min-w-full text-xs text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          {activeSheet.columns.slice(0, 8).map((col) => (
                            <th key={col} className="px-3 py-2 font-medium whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeSheet.rows.slice(0, 3).map((row, idx) => (
                          <tr key={idx} className="bg-white">
                            {activeSheet.columns.slice(0, 8).map((col) => (
                              <td key={col} className="px-3 py-2 text-slate-700 whitespace-nowrap">
                                {String(row[col] ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setStep('select')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </button>
                <button
                  onClick={handleConfirmMapping}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-xs transition"
                >
                  Load into Dashboard
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

