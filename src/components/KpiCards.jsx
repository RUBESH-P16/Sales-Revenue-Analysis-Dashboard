import React from 'react';
import {
  DollarSign,
  ShoppingBag,
  TrendingUp,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';

function formatCurrency(val) {
  if (Math.abs(val) >= 1_000_000) return `$${(val / 1_000_000).toFixed(2)}M`;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: val >= 1000 ? 0 : 2,
  }).format(val);
}

function Sparkline({ data, color }) {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 88;
  const h = 28;
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={w} height={h} className="overflow-visible shrink-0" aria-hidden="true">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

export default function KpiCards({ kpis, timeSeries }) {
  const revSeries = timeSeries.map((d) => d.revenue);
  const profitSeries = timeSeries.map((d) => d.profit);
  const orderSeries = timeSeries.map((d) => d.orders);
  const aovSeries = timeSeries.map((d) => (d.orders > 0 ? d.revenue / d.orders : 0));

  const cards = [
    {
      label: 'Total Revenue',
      value: formatCurrency(kpis.totalRevenue),
      sub: `${kpis.totalUnits.toLocaleString()} units sold`,
      delta: kpis.deltas.revenue,
      icon: DollarSign,
      accent: 'bg-indigo-50 text-indigo-600',
      sparkColor: '#4f46e5',
      sparkData: revSeries,
    },
    {
      label: 'Total Sales / Orders',
      value: kpis.totalOrders.toLocaleString(),
      sub: `${(kpis.totalUnits / Math.max(1, kpis.totalOrders)).toFixed(1)} avg units/order`,
      delta: kpis.deltas.orders,
      icon: ShoppingBag,
      accent: 'bg-sky-50 text-sky-600',
      sparkColor: '#0284c7',
      sparkData: orderSeries,
    },
    {
      label: 'Avg Order Value (AOV)',
      value: formatCurrency(kpis.aov),
      sub: 'Revenue per transaction',
      delta: kpis.deltas.aov,
      icon: TrendingUp,
      accent: 'bg-amber-50 text-amber-600',
      sparkColor: '#d97706',
      sparkData: aovSeries,
    },
    {
      label: kpis.estimatedProfit ? 'Gross Profit (Est.)' : 'Gross Profit & Margin',
      value: formatCurrency(kpis.totalProfit),
      sub: `${kpis.marginPct.toFixed(1)}% gross margin`,
      delta: kpis.deltas.profit,
      icon: Percent,
      accent: 'bg-emerald-50 text-emerald-600',
      sparkColor: '#059669',
      sparkData: profitSeries,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon;
        const hasDelta = card.delta !== null && Number.isFinite(card.delta);
        const positive = card.delta >= 0;

        return (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
              </div>
              {hasDelta && (
                <span
                  title={`Change: ${kpis.comparisonLabel}`}
                  className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono-num ${
                    positive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-rose-50 text-rose-700'
                  }`}
                >
                  {positive ? (
                    <ArrowUpRight className="w-3 h-3" />
                  ) : (
                    <ArrowDownRight className="w-3 h-3" />
                  )}
                  {Math.abs(card.delta).toFixed(1)}%
                </span>
              )}
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div className="text-2xl font-bold text-slate-900 font-mono-num tracking-tight">
                  {card.value}
                </div>
                <p className="text-xs text-slate-500 mt-1">{card.sub}</p>
              </div>
              <Sparkline data={card.sparkData} color={card.sparkColor} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

