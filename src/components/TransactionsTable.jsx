import React, { useState, useMemo } from 'react';
import { Download, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { exportRowsToCsv, exportRowsToExcel } from '../utils/dataEngine';

export default function TransactionsTable({ rows }) {
  const [sortBy, setSortBy] = useState({ key: 'date', dir: 'desc' });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const sorted = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortBy.key];
      const bv = b[sortBy.key];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortBy.dir === 'asc' ? av - bv : bv - av;
      }
      return sortBy.dir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
    return copy;
  }, [rows, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key) => {
    setPage(1);
    setSortBy((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'desc' }
    );
  };

  const columns = [
    { key: 'id', label: 'Order ID' },
    { key: 'date', label: 'Date' },
    { key: 'product', label: 'Product' },
    { key: 'category', label: 'Category' },
    { key: 'region', label: 'Region' },
    { key: 'channel', label: 'Channel' },
    { key: 'quantity', label: 'Qty', numeric: true },
    { key: 'revenue', label: 'Revenue', numeric: true },
    { key: 'profit', label: 'Profit', numeric: true },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Transaction Explorer</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Inspect or export the currently filtered dataset ({rows.length.toLocaleString()} rows)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            disabled={rows.length === 0}
            onClick={() => exportRowsToCsv(sorted)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            disabled={rows.length === 0}
            onClick={() => exportRowsToExcel(sorted)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-medium text-white transition disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              {columns.map((col) => (
                <th key={col.key} className={`px-4 py-2.5 font-semibold whitespace-nowrap ${col.numeric ? 'text-right' : ''}`}>
                  <button
                    onClick={() => toggleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-slate-900 ${
                      col.numeric ? 'flex-row-reverse' : ''
                    }`}
                  >
                    {col.label}
                    <ArrowUpDown className="w-3 h-3 opacity-50" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-slate-400">
                  No matching transactions found.
                </td>
              </tr>
            ) : (
              pageRows.map((row, idx) => (
                <tr key={`${row.id}-${idx}`} className="hover:bg-slate-50/70 transition">
                  <td className="px-4 py-2.5 font-mono-num text-slate-500 whitespace-nowrap">{row.id}</td>
                  <td className="px-4 py-2.5 font-mono-num text-slate-700 whitespace-nowrap">{row.date}</td>
                  <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">{row.product}</td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">{row.category}</span>
                  </td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{row.region}</td>
                  <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{row.channel}</td>
                  <td className="px-4 py-2.5 font-mono-num text-right text-slate-700">{row.quantity}</td>
                  <td className="px-4 py-2.5 font-mono-num text-right font-semibold text-slate-900">
                    ${row.revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-2.5 font-mono-num text-right text-emerald-700">
                    ${row.profit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
        <span>
          Page <strong className="text-slate-800">{safePage}</strong> of{' '}
          <strong className="text-slate-800">{totalPages}</strong>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

