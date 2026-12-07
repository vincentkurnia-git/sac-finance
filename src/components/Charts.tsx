import { useState } from 'react';
import type { CategorySummary, DailySpendPoint, HistoricalMonthPoint } from '../types/finance';
import { formatDateId, formatPercent, formatRupiah } from '../utils/format';

export function CategoryDonutChart({
  categories,
  totalSpent,
  selectedCategory,
  onSelectCategory,
}: {
  categories: CategorySummary[];
  totalSpent: number;
  selectedCategory: string | null;
  onSelectCategory: (cat: string) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  if (categories.length === 0 || totalSpent <= 0) {
    return (
      <div className="py-10 text-center text-sm text-[#64748B] dark:text-slate-400">
        Belum ada pengeluaran pada periode ini untuk ditampilkan di grafik.
      </div>
    );
  }

  const size = 164;
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;
  const activeCat = hovered || selectedCategory;
  const activeSummary = categories.find((c) => c.category === activeCat);

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative shrink-0">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Distribusi pengeluaran per kategori">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            className="text-slate-100 dark:text-slate-800"
            strokeWidth={stroke}
          />
          {categories.map((cat) => {
            const frac = totalSpent > 0 ? cat.totalSpent / totalSpent : 0;
            const dash = frac * circumference;
            const gap = circumference - dash;
            const offset = -cumulative * circumference;
            cumulative += frac;
            const isSelected = selectedCategory === cat.category;
            const isDimmed = Boolean(activeCat && activeCat !== cat.category);

            return (
              <circle
                key={cat.category}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={cat.color}
                strokeWidth={isSelected || hovered === cat.category ? stroke + 4 : stroke}
                strokeDasharray={`${Math.max(0, dash - 1.5)} ${gap + 1.5}`}
                strokeDashoffset={offset}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                className="cursor-pointer transition-opacity duration-150"
                style={{ opacity: isDimmed ? 0.35 : 1 }}
                onMouseEnter={() => setHovered(cat.category)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelectCategory(cat.category)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-5">
          <span className="text-[11px] text-[#64748B] dark:text-slate-400 truncate max-w-[96px]">
            {activeSummary ? activeSummary.category : 'Total Keluar'}
          </span>
          <span className="text-xs font-semibold text-[#1E293B] dark:text-slate-100 font-mono-num mt-0.5">
            {formatRupiah(activeSummary ? activeSummary.totalSpent : totalSpent)}
          </span>
          {activeSummary && (
            <span className="text-[10px] text-[#64748B] dark:text-slate-400 font-mono-num">
              {formatPercent(activeSummary.percentage)}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full divide-y divide-slate-100 dark:divide-slate-800/80">
        {categories.map((cat) => {
          const active = selectedCategory === cat.category;
          return (
            <button
              key={cat.category}
              type="button"
              onClick={() => onSelectCategory(cat.category)}
              onMouseEnter={() => setHovered(cat.category)}
              onMouseLeave={() => setHovered(null)}
              className={`w-full flex items-center justify-between gap-2 py-1.5 px-2 text-left text-xs transition-colors rounded-md ${
                active
                  ? 'bg-blue-50/80 dark:bg-blue-950/40 text-[#1E293B] dark:text-white'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: cat.color }}
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-[#1E293B] dark:text-slate-100">
                  {cat.category}
                </span>
              </span>
              <span className="flex items-center gap-2.5 shrink-0 font-mono-num text-xs">
                <span className="text-[#64748B] dark:text-slate-400">
                  {formatPercent(cat.percentage)}
                </span>
                <span className="font-semibold text-[#1E293B] dark:text-slate-100 min-w-[88px] text-right">
                  {formatRupiah(cat.totalSpent)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function CategoryHorizontalBars({
  categories,
  selectedCategory,
  onSelectCategory,
}: {
  categories: CategorySummary[];
  selectedCategory: string | null;
  onSelectCategory: (cat: string) => void;
}) {
  if (categories.length === 0) {
    return (
      <div className="py-8 text-center text-sm text-[#64748B] dark:text-slate-400">
        Belum ada pengeluaran kategori untuk dibandingkan.
      </div>
    );
  }

  const maxVal = Math.max(1, ...categories.map((c) => c.totalSpent));

  return (
    <div className="space-y-1.5">
      {categories.map((cat) => {
        const widthPct = Math.max(3, (cat.totalSpent / maxVal) * 100);
        const active = selectedCategory === cat.category;
        return (
          <button
            key={cat.category}
            type="button"
            onClick={() => onSelectCategory(cat.category)}
            className={`w-full text-left px-2 py-1.5 rounded-lg transition-colors ${
              active
                ? 'bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-blue-500/30'
                : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-[#1E293B] dark:text-slate-100 truncate">
                {cat.category}
                <span className="text-[11px] font-normal text-[#64748B] dark:text-slate-400 ml-1.5">
                  · {cat.transactionCount}x
                </span>
              </span>
              <span className="font-mono-num text-xs font-semibold text-[#1E293B] dark:text-slate-100 shrink-0">
                {formatRupiah(cat.totalSpent)} ({formatPercent(cat.percentage)})
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
              <div
                className="h-full rounded-sm transition-all duration-200"
                style={{ width: `${widthPct}%`, backgroundColor: cat.color }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function DailySpendingChart({
  series,
  selectedDate,
  onSelectDate,
}: {
  series: DailySpendPoint[];
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}) {
  const [hoveredDay, setHoveredDay] = useState<DailySpendPoint | null>(null);
  const maxExp = Math.max(1, ...series.map((d) => d.expense));

  if (series.every((d) => d.expense === 0)) {
    return (
      <div className="py-10 text-center text-sm text-[#64748B] dark:text-slate-400">
        Belum ada pengeluaran harian tercatat pada bulan ini.
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 mb-2 min-h-[18px]">
        <span>
          {hoveredDay
            ? `${formatDateId(hoveredDay.date)}: ${formatRupiah(hoveredDay.expense)} (${hoveredDay.transactionCount}x)`
            : 'Klik tanggal untuk lihat transaksi'}
        </span>
        <span className="font-mono-num shrink-0">Puncak: {formatRupiah(maxExp)}</span>
      </div>

      <div className="flex items-end gap-1 h-28 pt-1 border-b border-slate-200 dark:border-slate-800">
        {series.map((point) => {
          const heightPct = point.expense > 0 ? Math.max(6, (point.expense / maxExp) * 100) : 2;
          const isSelected = selectedDate === point.date;
          return (
            <button
              key={point.date}
              type="button"
              onClick={() => onSelectDate(point.date)}
              onMouseEnter={() => setHoveredDay(point)}
              onMouseLeave={() => setHoveredDay(null)}
              aria-label={`Tanggal ${point.day}: ${formatRupiah(point.expense)}`}
              className="flex-1 h-full flex flex-col justify-end items-center group focus:outline-none"
            >
              <div
                className={`w-full rounded-t-sm transition-colors ${
                  isSelected
                    ? 'bg-[#2563EB]'
                    : point.expense === 0
                    ? 'bg-slate-200/70 dark:bg-slate-800'
                    : point.intensity === 4
                    ? 'bg-[#DC2626]/85 group-hover:bg-[#DC2626]'
                    : 'bg-[#2563EB]/65 group-hover:bg-[#2563EB]'
                }`}
                style={{ height: `${heightPct}%` }}
              />
            </button>
          );
        })}
      </div>

      <div className="flex justify-between text-[11px] text-[#64748B] dark:text-slate-400 font-mono-num mt-1.5">
        <span>Tgl 1</span>
        <span>Tgl 10</span>
        <span>Tgl 20</span>
        <span>Tgl {series.length}</span>
      </div>
    </div>
  );
}

export function SpendingCalendarHeatmap({
  series,
  selectedMonth,
  selectedDate,
  onSelectDate,
}: {
  series: DailySpendPoint[];
  selectedMonth: string;
  selectedDate: string | null;
  onSelectDate: (date: string) => void;
}) {
  const [y, m] = selectedMonth.split('-').map(Number);
  // Monday-first weekday index (0 = Sen ... 6 = Min)
  const firstDayRaw = new Date(y, m - 1, 1).getDay();
  const leadingEmpty = (firstDayRaw + 6) % 7;

  const intensityClasses: Record<0 | 1 | 2 | 3 | 4, string> = {
    0: 'bg-slate-50 dark:bg-slate-900 text-[#64748B] dark:text-slate-500 border-slate-200 dark:border-slate-800',
    1: 'bg-blue-50 dark:bg-blue-950/40 text-[#1E293B] dark:text-blue-200 border-blue-200 dark:border-blue-900',
    2: 'bg-blue-100 dark:bg-blue-900/50 text-[#1E293B] dark:text-blue-100 border-blue-300 dark:border-blue-800',
    3: 'bg-amber-100 dark:bg-amber-900/50 text-[#1E293B] dark:text-amber-100 border-amber-300 dark:border-amber-800',
    4: 'bg-red-100 dark:bg-red-900/50 text-[#991B1B] dark:text-red-100 border-red-300 dark:border-red-800',
  };

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#64748B] dark:text-slate-400 mb-1">
        <span>Sen</span>
        <span>Sel</span>
        <span>Rab</span>
        <span>Kam</span>
        <span>Jum</span>
        <span>Sab</span>
        <span>Min</span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: leadingEmpty }).map((_, i) => (
          <div key={`empty-${i}`} className="h-8" />
        ))}
        {series.map((point) => {
          const isSelected = selectedDate === point.date;
          return (
            <button
              key={point.date}
              type="button"
              onClick={() => onSelectDate(point.date)}
              title={`${formatDateId(point.date)}: ${formatRupiah(point.expense)}`}
              className={`h-8 rounded border flex flex-col items-center justify-center text-[11px] font-mono-num transition-transform ${
                intensityClasses[point.intensity]
              } ${isSelected ? 'ring-2 ring-[#2563EB] ring-offset-1 dark:ring-offset-[#131C2E]' : ''}`}
            >
              <span className="font-medium leading-none">{point.day}</span>
              {point.expense > 0 && (
                <span className="text-[9px] leading-none mt-0.5 opacity-80">
                  {point.expense >= 1000000
                    ? `${(point.expense / 1000000).toFixed(1)}jt`
                    : `${Math.round(point.expense / 1000)}rb`}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] text-[#64748B] dark:text-slate-400">
        <span>Intensitas harian:</span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700" />
            Rp 0
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-blue-100 dark:bg-blue-900/50 border border-blue-300 dark:border-blue-800" />
            Rendah
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-amber-100 dark:bg-amber-900/50 border border-amber-300 dark:border-amber-800" />
            Sedang
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded-sm bg-red-100 dark:bg-red-900/50 border border-red-300 dark:border-red-800" />
            Tinggi
          </span>
        </div>
      </div>
    </div>
  );
}

export function HistoricalComparisonBars({ points }: { points: HistoricalMonthPoint[] }) {
  const maxVal = Math.max(1, ...points.map((p) => p.expenses));
  if (points.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-[#64748B] dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" /> Pengeluaran Bulanan
        </span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 items-end pt-1">
        {points.map((p) => {
          const expH = p.expenses > 0 ? Math.max(6, (p.expenses / maxVal) * 100) : 2;
          return (
            <div key={p.month} className="flex flex-col">
              <div className="h-24 flex items-end justify-center px-2 border-b border-slate-200 dark:border-slate-800 pb-1">
                <div
                  className="w-6 rounded-t-sm bg-[#2563EB]/85"
                  style={{ height: `${expH}%` }}
                  title={`Pengeluaran ${p.label}: ${formatRupiah(p.expenses)}`}
                />
              </div>
              <div className="mt-2 text-center">
                <div className="text-xs font-medium text-[#1E293B] dark:text-slate-100">{p.label}</div>
                <div className="text-[11px] font-mono-num font-semibold text-[#1E293B] dark:text-slate-200">
                  {formatRupiah(p.expenses)}
                </div>
                {p.budgetTotal && (
                  <div
                    className={`text-[11px] font-mono-num ${
                      (p.budgetUsedPct ?? 0) > 100
                        ? 'text-[#DC2626] dark:text-red-400'
                        : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {formatPercent(p.budgetUsedPct)} batas
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatCompactRupiah(amount: number): string {
  if (amount === 0) return 'Rp 0';
  if (amount >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(amount >= 10_000_000 ? 1 : 2).replace('.', ',');
    return `${val} jt`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)} rb`;
  }
  return formatRupiah(amount);
}

export function MonthlyExpenseBarChart({
  points,
  selectedMonth,
  onSelectMonth,
}: {
  points: HistoricalMonthPoint[];
  selectedMonth: string;
  onSelectMonth?: (month: string) => void;
}) {
  if (!points || points.length === 0) return null;

  const selectedIdx = points.findIndex((p) => p.month === selectedMonth);
  const prevMonth = selectedIdx > 0 ? points[selectedIdx - 1].month : null;

  const relevant = points.filter(
    (p) => p.expenses > 0 || p.month === selectedMonth || p.month === prevMonth
  );
  const visible = (relevant.length > 0 ? relevant : points).slice(-6);

  const currentPoint = visible.find((p) => p.month === selectedMonth) ?? visible[visible.length - 1];
  const currentVisibleIdx = visible.findIndex((p) => p.month === currentPoint.month);
  const previousPoint = currentVisibleIdx > 0 ? visible[currentVisibleIdx - 1] : null;

  const maxVal = Math.max(1, ...visible.map((p) => p.expenses));
  const diffPct =
    previousPoint && previousPoint.expenses > 0
      ? ((currentPoint.expenses - previousPoint.expenses) / previousPoint.expenses) * 100
      : null;

  return (
    <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-slate-100 truncate">
            Perbandingan Pengeluaran Bulanan
          </h3>
        </div>
        {previousPoint && (
          <div className="text-[11px] font-mono-num flex items-center gap-1.5 shrink-0">
            <span className="text-[#64748B] dark:text-slate-400">
              vs {previousPoint.label.split(' ')[0]}:
            </span>
            {diffPct !== null ? (
              <span
                className={`font-semibold ${
                  diffPct > 0
                    ? 'text-[#DC2626] dark:text-red-400'
                    : diffPct < 0
                    ? 'text-[#16A34A] dark:text-emerald-400'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {diffPct > 0 ? '+' : ''}
                {diffPct.toFixed(1).replace('.', ',')}%
              </span>
            ) : (
              <span className="text-[#64748B] dark:text-slate-400">
                {formatCompactRupiah(previousPoint.expenses)}
              </span>
            )}
          </div>
        )}
      </div>

      <div
        className="grid gap-2 items-end pt-1"
        style={{ gridTemplateColumns: `repeat(${visible.length}, minmax(0, 1fr))` }}
      >
        {visible.map((p) => {
          const isSelected = p.month === selectedMonth;
          const isPrevious = previousPoint?.month === p.month;
          const heightPct = p.expenses > 0 ? Math.max(10, (p.expenses / maxVal) * 100) : 4;
          const shortMonth = p.label.split(' ')[0];
          const shortYear = p.month.slice(2, 4);

          return (
            <button
              key={p.month}
              type="button"
              onClick={() => onSelectMonth?.(p.month)}
              title={`${p.label}: ${formatRupiah(p.expenses)}`}
              className="flex flex-col items-center group focus:outline-none"
            >
              <span
                className={`text-[10px] font-mono-num mb-1 whitespace-nowrap ${
                  isSelected
                    ? 'font-semibold text-[#2563EB] dark:text-blue-400'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {formatCompactRupiah(p.expenses)}
              </span>
              <div className="w-full h-20 flex items-end justify-center border-b border-slate-200 dark:border-slate-800 pb-0.5">
                <div
                  className={`w-full max-w-[34px] rounded-t transition-colors ${
                    isSelected
                      ? 'bg-[#2563EB]'
                      : isPrevious
                      ? 'bg-slate-400 dark:bg-slate-500 group-hover:bg-slate-500'
                      : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-slate-300 dark:group-hover:bg-slate-600'
                  }`}
                  style={{ height: `${heightPct}%` }}
                />
              </div>
              <span
                className={`mt-1 text-[11px] leading-tight whitespace-nowrap ${
                  isSelected
                    ? 'font-semibold text-[#2563EB] dark:text-blue-400'
                    : isPrevious
                    ? 'font-medium text-[#1E293B] dark:text-slate-200'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {shortMonth} '{shortYear}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

