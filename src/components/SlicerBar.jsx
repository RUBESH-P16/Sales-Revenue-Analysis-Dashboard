import React, { useState, useRef, useEffect } from 'react';
import { Filter, Search, RotateCcw, Calendar, ChevronDown, X } from 'lucide-react';

function MultiSlicer({ label, options, selected, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const toggle = (val) => {
    if (selected.includes(val)) {
      onChange(selected.filter((x) => x !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
          selected.length > 0
            ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
        }`}
      >
        <span>{label}</span>
        {selected.length > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-indigo-600 text-white text-[10px] font-semibold">
            {selected.length}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 opacity-60" />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 w-56 rounded-xl bg-white border border-slate-200 shadow-xl z-30 p-1.5">
          <div className="flex items-center justify-between px-2 py-1 border-b border-slate-100 mb-1">
            <span className="text-[11px] font-semibold text-slate-500 uppercase">{label}</span>
            {selected.length > 0 && (
              <button
                onClick={() => onChange([])}
                className="text-[11px] text-indigo-600 hover:underline font-medium"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-52 overflow-y-auto space-y-0.5">
            {options.map((opt) => {
              const checked = selected.includes(opt);
              return (
                <label
                  key={opt}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-xs text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(opt)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="truncate">{opt}</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SlicerBar({
  filters,
  setFilters,
  options,
  dateBounds,
  activeProductFilter,
  onClearProductFilter,
  filteredCount,
  totalCount,
}) {
  const applyDatePreset = (preset) => {
    if (!dateBounds.max) return;
    const maxDate = new Date(`${dateBounds.max}T00:00:00Z`);
    if (preset === 'all') {
      setFilters((f) => ({ ...f, startDate: dateBounds.min, endDate: dateBounds.max }));
      return;
    }
    if (preset === '30d' || preset === '90d') {
      const days = preset === '30d' ? 30 : 90;
      const start = new Date(maxDate);
      start.setUTCDate(start.getUTCDate() - days);
      const isoStart = start.toISOString().slice(0, 10);
      setFilters((f) => ({
        ...f,
        startDate: isoStart < dateBounds.min ? dateBounds.min : isoStart,
        endDate: dateBounds.max,
      }));
      return;
    }
    if (preset === 'ytd') {
      const yearStart = `${dateBounds.max.slice(0, 4)}-01-01`;
      setFilters((f) => ({
        ...f,
        startDate: yearStart < dateBounds.min ? dateBounds.min : yearStart,
        endDate: dateBounds.max,
      }));
    }
  };

  const hasAnyFilter =
    filters.categories.length > 0 ||
    filters.regions.length > 0 ||
    filters.channels.length > 0 ||
    filters.segments.length > 0 ||
    filters.search.trim() !== '' ||
    Boolean(activeProductFilter) ||
    (dateBounds.min && filters.startDate !== dateBounds.min) ||
    (dateBounds.max && filters.endDate !== dateBounds.max);

  const resetAll = () => {
    setFilters({
      startDate: dateBounds.min,
      endDate: dateBounds.max,
      categories: [],
      regions: [],
      channels: [],
      segments: [],
      search: '',
    });
    onClearProductFilter();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Left: Slicers */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 mr-1">
            <Filter className="w-3.5 h-3.5 text-indigo-600" />
            Slicers:
          </div>

          <MultiSlicer
            label="Category"
            options={options.categories}
            selected={filters.categories}
            onChange={(categories) => setFilters((f) => ({ ...f, categories }))}
          />
          <MultiSlicer
            label="Region"
            options={options.regions}
            selected={filters.regions}
            onChange={(regions) => setFilters((f) => ({ ...f, regions }))}
          />
          <MultiSlicer
            label="Channel"
            options={options.channels}
            selected={filters.channels}
            onChange={(channels) => setFilters((f) => ({ ...f, channels }))}
          />
          {options.segments.length > 1 && (
            <MultiSlicer
              label="Segment"
              options={options.segments}
              selected={filters.segments}
              onChange={(segments) => setFilters((f) => ({ ...f, segments }))}
            />
          )}

          {/* Product/Order Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Filter product or order..."
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44 sm:w-52"
            />
          </div>
        </div>

        {/* Right: Date Range & Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={filters.startDate}
              min={dateBounds.min}
              max={filters.endDate || dateBounds.max}
              onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              className="bg-transparent text-xs text-slate-700 focus:outline-none font-mono-num"
            />
            <span className="text-slate-400 text-xs">–</span>
            <input
              type="date"
              value={filters.endDate}
              min={filters.startDate || dateBounds.min}
              max={dateBounds.max}
              onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
              className="bg-transparent text-xs text-slate-700 focus:outline-none font-mono-num"
            />
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-medium">
            {[
              { id: '30d', label: '30D' },
              { id: '90d', label: '90D' },
              { id: 'ytd', label: 'YTD' },
              { id: 'all', label: 'All' },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => applyDatePreset(p.id)}
                className="px-2.5 py-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-white transition"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active cross-filter chips + record count */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-slate-500">
            Showing <strong className="text-slate-800 font-mono-num">{filteredCount.toLocaleString()}</strong> of{' '}
            <span className="font-mono-num">{totalCount.toLocaleString()}</span> records
          </span>

          {activeProductFilter && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 font-medium">
              Product: {activeProductFilter}
              <button onClick={onClearProductFilter} className="hover:text-indigo-950">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {filters.categories.map((c) => (
            <span
              key={`cat-${c}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700"
            >
              {c}
              <button
                onClick={() =>
                  setFilters((f) => ({ ...f, categories: f.categories.filter((x) => x !== c) }))
                }
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {filters.regions.map((r) => (
            <span
              key={`reg-${r}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700"
            >
              {r}
              <button
                onClick={() =>
                  setFilters((f) => ({ ...f, regions: f.regions.filter((x) => x !== r) }))
                }
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>

        {hasAnyFilter && (
          <button
            onClick={resetAll}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-800 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset all filters
          </button>
        )}
      </div>
    </div>
  );
}

