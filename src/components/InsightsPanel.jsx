import React from 'react';
import { Lightbulb, TrendingUp, Award, Layers, Globe } from 'lucide-react';

const ICON_MAP = {
  product: Award,
  trend: TrendingUp,
  margin: Layers,
  channel: Globe,
};

export default function InsightsPanel({ insights }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Lightbulb className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Automated Business Insights
            </h3>
            <p className="text-xs text-slate-500">
              Live analytical takeaways generated from your active slicers &amp; KPIs
            </p>
          </div>
        </div>
      </div>

      {insights.length === 0 ? (
        <p className="text-sm text-slate-400 py-4">
          Load or broaden filtered records to generate business insights.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {insights.map((ins) => {
            const Icon = ICON_MAP[ins.type] || Lightbulb;
            return (
              <div
                key={ins.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 flex gap-3"
              >
                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                      {ins.badge}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 font-medium">
                      {ins.metricTag}
                    </span>
                  </div>
                  <h4 className="text-sm font-semibold text-slate-900 leading-snug">
                    {ins.title}
                  </h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ins.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

