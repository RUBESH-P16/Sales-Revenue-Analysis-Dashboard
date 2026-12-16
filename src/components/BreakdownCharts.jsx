import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';

const PALETTE = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

export default function BreakdownCharts({
  categories,
  regions,
  channels,
  selectedCategories,
  selectedRegions,
  onToggleCategory,
  onToggleRegion,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Category Revenue Share Donut */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
        <div className="mb-3">
          <h3 className="text-base font-semibold text-slate-900">Revenue by Category</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Click a slice or legend item to filter by category
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-slate-400">
            No category data.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-3">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categories}
                    dataKey="revenue"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    onClick={(entry) => entry?.name && onToggleCategory(entry.name)}
                    className="cursor-pointer"
                  >
                    {categories.map((cat, i) => {
                      const dimmed =
                        selectedCategories.length > 0 && !selectedCategories.includes(cat.name);
                      return (
                        <Cell
                          key={cat.name}
                          fill={PALETTE[i % PALETTE.length]}
                          fillOpacity={dimmed ? 0.25 : 1}
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip
                    formatter={(val) => [`$${Number(val).toLocaleString()}`, 'Revenue']}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2">
              {categories.slice(0, 6).map((cat, i) => {
                const active =
                  selectedCategories.length === 0 || selectedCategories.includes(cat.name);
                return (
                  <button
                    key={cat.name}
                    onClick={() => onToggleCategory(cat.name)}
                    className={`w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-lg text-xs transition ${
                      active ? 'hover:bg-slate-50' : 'opacity-45 hover:opacity-80'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                      />
                      <span className="font-medium text-slate-700 truncate">{cat.name}</span>
                    </span>
                    <span className="font-mono-num text-slate-600 ml-2 shrink-0">
                      {cat.sharePct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Region & Channel Performance */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Regions */}
        <div>
          <div className="mb-3">
            <h3 className="text-base font-semibold text-slate-900">Regional Revenue</h3>
            <p className="text-xs text-slate-500 mt-0.5">Click a region bar to slice</p>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regions} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v.length > 10 ? `${v.slice(0, 9)}…` : v)}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                  tickFormatter={(v) =>
                    v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`
                  }
                />
                <Tooltip
                  formatter={(val) => [`$${Number(val).toLocaleString()}`, 'Revenue']}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="revenue"
                  radius={[6, 6, 0, 0]}
                  barSize={28}
                  className="cursor-pointer"
                  onClick={(entry) => entry?.name && onToggleRegion(entry.name)}
                >
                  {regions.map((r) => {
                    const dimmed =
                      selectedRegions.length > 0 && !selectedRegions.includes(r.name);
                    return (
                      <Cell
                        key={r.name}
                        fill="#0ea5e9"
                        fillOpacity={dimmed ? 0.28 : 1}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Channels Breakdown List */}
        <div>
          <div className="mb-3">
            <h3 className="text-base font-semibold text-slate-900">Sales Channels</h3>
            <p className="text-xs text-slate-500 mt-0.5">Revenue mix &amp; gross margin by channel</p>
          </div>
          <div className="space-y-3 mt-2">
            {channels.slice(0, 5).map((ch, idx) => (
              <div key={ch.name} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">{ch.name}</span>
                  <span className="font-mono-num text-slate-600">
                    ${ch.revenue.toLocaleString()}{' '}
                    <span className="text-slate-400">({ch.sharePct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(4, ch.sharePct)}%`,
                      backgroundColor: PALETTE[idx % PALETTE.length],
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-400 font-mono-num">
                  <span>{ch.orders.toLocaleString()} orders</span>
                  <span>{ch.marginPct}% margin</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

