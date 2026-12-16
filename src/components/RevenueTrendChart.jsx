import React, { useState } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

function fmtShortCurrency(v) {
  if (Math.abs(v) >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `$${(v / 1_000).toFixed(0)}k`;
  return `$${v}`;
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl bg-slate-900 text-white px-3.5 py-2.5 shadow-xl border border-slate-700/80 text-xs space-y-1">
      <div className="font-semibold text-slate-200 border-b border-slate-700 pb-1">{label}</div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-indigo-300">Revenue</span>
        <span className="font-mono-num font-semibold">${point.revenue.toLocaleString()}</span>
      </div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-emerald-300">Gross Profit</span>
        <span className="font-mono-num font-semibold">${point.profit.toLocaleString()}</span>
      </div>
      <div className="flex items-center justify-between gap-6">
        <span className="text-slate-300">Margin</span>
        <span className="font-mono-num">{point.marginPct}%</span>
      </div>
      <div className="flex items-center justify-between gap-6 pt-1 border-t border-slate-700/70">
        <span className="text-sky-300">Orders / Units</span>
        <span className="font-mono-num">
          {point.orders.toLocaleString()} / {point.units.toLocaleString()}
        </span>
      </div>
    </div>
  );
}

export default function RevenueTrendChart({ timeSeries, granularity, onGranularityChange }) {
  const [viewMode, setViewMode] = useState('rev_profit'); // 'rev_profit' | 'orders_units'

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Revenue &amp; Sales Trends</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Track revenue momentum, profit margin, and order volume over time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-medium">
            <button
              onClick={() => setViewMode('rev_profit')}
              className={`px-2.5 py-1 rounded-lg transition ${
                viewMode === 'rev_profit'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Revenue &amp; Profit
            </button>
            <button
              onClick={() => setViewMode('orders_units')}
              className={`px-2.5 py-1 rounded-lg transition ${
                viewMode === 'orders_units'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Orders &amp; Units
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-medium">
            {[
              { id: 'day', label: 'D' },
              { id: 'week', label: 'W' },
              { id: 'month', label: 'M' },
              { id: 'quarter', label: 'Q' },
            ].map((g) => (
              <button
                key={g.id}
                onClick={() => onGranularityChange(g.id)}
                className={`px-2.5 py-1 rounded-lg transition ${
                  granularity === g.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title={`Group by ${g.id}`}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-72 w-full">
        {timeSeries.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            No data points match the active filters.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={timeSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.01} />
                </linearGradient>
                <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={viewMode === 'rev_profit' ? fmtShortCurrency : (v) => v.toLocaleString()}
                width={56}
              />
              <Tooltip content={<CustomTooltip />} />
              {viewMode === 'rev_profit' ? (
                <>
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Revenue"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    fill="url(#revGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="profit"
                    name="Gross Profit"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#profitGrad)"
                  />
                </>
              ) : (
                <>
                  <Bar
                    dataKey="units"
                    name="Units Sold"
                    fill="#38bdf8"
                    radius={[4, 4, 0, 0]}
                    barSize={22}
                  />
                  <Line
                    type="monotone"
                    dataKey="orders"
                    name="Orders"
                    stroke="#4f46e5"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: '#4f46e5' }}
                  />
                </>
              )}
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 mt-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
        {viewMode === 'rev_profit' ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
              Revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Gross Profit
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-400" />
              Units Sold
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
              Order Count
            </span>
          </>
        )}
      </div>
    </div>
  );
}

