import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';

export default function TopProductsChart({ products, activeProduct, onSelectProduct }) {
  const [metric, setMetric] = useState('revenue'); // 'revenue' | 'profit' | 'units'
  const [topN, setTopN] = useState(8);

  const sorted = [...products]
    .sort((a, b) => b[metric] - a[metric])
    .slice(0, topN);

  const formatVal = (val) => {
    if (metric === 'units') return val.toLocaleString();
    if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(1)}M`;
    if (Math.abs(val) >= 1_000) return `$${(val / 1_000).toFixed(0)}k`;
    return `$${val}`;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Top-Performing Products</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Click a bar to cross-filter the dashboard
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-xs font-medium">
            {[
              { id: 'revenue', label: 'Revenue' },
              { id: 'profit', label: 'Profit' },
              { id: 'units', label: 'Units' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMetric(m.id)}
                className={`px-2.5 py-1 rounded-lg transition ${
                  metric === m.id
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <select
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
          >
            <option value={5}>Top 5</option>
            <option value={8}>Top 8</option>
            <option value={12}>Top 12</option>
          </select>
        </div>
      </div>

      <div className="h-72 w-full">
        {sorted.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            No products available for current filters.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={sorted}
              layout="vertical"
              margin={{ top: 4, right: 18, left: 4, bottom: 4 }}
            >
              <XAxis
                type="number"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={formatVal}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={155}
                tick={{ fontSize: 11, fill: '#334155' }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => (v.length > 22 ? `${v.slice(0, 21)}…` : v)}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                formatter={(val) =>
                  metric === 'units'
                    ? [`${Number(val).toLocaleString()} units`, 'Units Sold']
                    : [`$${Number(val).toLocaleString()}`, metric === 'revenue' ? 'Revenue' : 'Gross Profit']
                }
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey={metric}
                radius={[0, 6, 6, 0]}
                barSize={18}
                className="cursor-pointer"
                onClick={(entry) => {
                  if (entry?.name) {
                    onSelectProduct(activeProduct === entry.name ? '' : entry.name);
                  }
                }}
              >
                {sorted.map((entry) => {
                  const isActive = !activeProduct || activeProduct === entry.name;
                  return (
                    <Cell
                      key={entry.name}
                      fill={
                        activeProduct === entry.name
                          ? '#4338ca'
                          : isActive
                            ? '#6366f1'
                            : '#cbd5e1'
                      }
                    />
                  );
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

