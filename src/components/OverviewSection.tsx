import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { DashboardSummary } from '../types/finance';
import { formatDateId, formatPercent, formatRupiah, getMonthLabel } from '../utils/format';

export function OverviewSection({
  summary,
  onNavigateBudgets,
  onOpenAddTransaction,
}: {
  summary: DashboardSummary;
  onNavigateBudgets: () => void;
  onOpenAddTransaction: () => void;
}) {
  const { overview } = summary;
  const cmp = overview.comparison;

  const diffAbs = Math.abs(cmp.difference);
  const cmpSentence =
    cmp.previousSpent === 0 && cmp.currentSpent === 0
      ? 'Belum ada data bulan ini maupun bulan lalu.'
      : cmp.previousSpent === 0
      ? 'Bulan lalu Rp 0 (belum bisa dibandingkan).'
      : cmp.direction === 'up'
      ? `Lebih boros ${formatRupiah(diffAbs)} dari bulan lalu`
      : cmp.direction === 'down'
      ? `Lebih hemat ${formatRupiah(diffAbs)} dari bulan lalu`
      : 'Sama dengan bulan lalu';

  return (
    <section aria-labelledby="sec-overview-heading" className="space-y-3">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-1.5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
            Ringkasan Bulanan · {getMonthLabel(summary.selectedMonth)}
          </p>
          <h2 id="sec-overview-heading" className="text-lg font-semibold text-[#1E293B] dark:text-slate-100">
            Berapa uang yang sudah keluar bulan ini?
          </h2>
        </div>
        <div className="text-xs text-[#64748B] dark:text-slate-400 lg:text-right shrink-0">
          {cmp.comparisonLabel}
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* A. Total Pengeluaran Bulan Ini */}
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                Total Pengeluaran
              </span>
              {cmp.percentageChange !== null ? (
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-semibold font-mono-num whitespace-nowrap shrink-0 ${
                    cmp.direction === 'up'
                      ? 'text-[#DC2626] dark:text-red-400'
                      : cmp.direction === 'down'
                      ? 'text-[#16A34A] dark:text-emerald-400'
                      : 'text-[#64748B] dark:text-slate-400'
                  }`}
                >
                  {cmp.direction === 'up' ? (
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : cmp.direction === 'down' ? (
                    <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {cmp.direction === 'up' ? '+' : cmp.direction === 'down' ? '-' : ''}
                  {formatPercent(Math.abs(cmp.percentageChange))}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAddTransaction}
                  className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                >
                  + Catat pengeluaran
                </button>
              )}
            </div>
            <p className="text-xl xl:text-2xl font-bold text-[#1E293B] dark:text-white font-kpi-num mt-1 whitespace-nowrap">
              {formatRupiah(overview.totalExpenses)}
            </p>
            <p
              className={`text-xs sm:text-[13px] mt-1 font-medium ${
                cmp.direction === 'up'
                  ? 'text-[#DC2626] dark:text-red-400'
                  : cmp.direction === 'down'
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              {cmpSentence}
            </p>
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-[#64748B] dark:text-slate-400 flex flex-wrap gap-x-2 gap-y-0.5">
            <span className="whitespace-nowrap">
              Bulan lalu ({cmp.previousElapsedDays} hr):{' '}
              <strong className="font-mono-num text-[#1E293B] dark:text-slate-200">
                {formatRupiah(cmp.previousSpent)}
              </strong>
            </span>
            {overview.refundAdjustedTotal > 0 && (
              <span className="whitespace-nowrap">· Refund: -{formatRupiah(overview.refundAdjustedTotal)}</span>
            )}
            {overview.transferExcludedTotal > 0 && (
              <span className="whitespace-nowrap">· Transfer (dikecualikan): {formatRupiah(overview.transferExcludedTotal)}</span>
            )}
          </div>
        </div>

        {/* B. Ringkasan Anggaran Bulanan */}
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between min-w-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                Anggaran Bulanan
              </span>
              <button
                type="button"
                onClick={onNavigateBudgets}
                className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                Atur anggaran
              </button>
            </div>
            {overview.totalBudget ? (
              <>
                <p className="text-xl xl:text-2xl font-bold text-[#1E293B] dark:text-white font-kpi-num mt-1 whitespace-nowrap">
                  {formatRupiah(Math.abs(overview.budgetRemaining ?? 0))}
                </p>
                <p
                  className={`text-xs sm:text-[13px] mt-1 font-medium ${
                    (overview.budgetRemaining ?? 0) >= 0
                      ? 'text-[#16A34A] dark:text-emerald-400'
                      : 'text-[#DC2626] dark:text-red-400'
                  }`}
                >
                  {overview.budgetRemaining !== null && overview.budgetRemaining >= 0
                    ? `Sisa anggaran · Terpakai ${formatPercent(overview.budgetUsedPct)}`
                    : `Melewati batas · Terpakai ${formatPercent(overview.budgetUsedPct)}`}
                </p>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden mt-2">
                  <div
                    className={`h-full transition-all ${
                      (overview.budgetUsedPct ?? 0) >= 100
                        ? 'bg-[#DC2626]'
                        : (overview.budgetUsedPct ?? 0) >= 90
                        ? 'bg-orange-500'
                        : (overview.budgetUsedPct ?? 0) >= 70
                        ? 'bg-[#EAB308]'
                        : 'bg-[#16A34A]'
                    }`}
                    style={{ width: `${Math.min(100, overview.budgetUsedPct ?? 0)}%` }}
                  />
                </div>
              </>
            ) : (
              <div className="mt-2">
                <p className="text-sm font-medium text-[#1E293B] dark:text-slate-100">
                  Belum diisi — isi di sini.
                </p>
                <button
                  type="button"
                  onClick={onNavigateBudgets}
                  className="mt-2 px-3 py-1 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Atur Batas Bulanan
                </button>
              </div>
            )}
          </div>
          <p className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-[#64748B] dark:text-slate-400">
            {overview.totalBudget ? (
              <>
                Batas <strong className="font-mono-num text-[#1E293B] dark:text-slate-200">{formatRupiah(overview.totalBudget.limitAmount)}</strong> (bukan saldo rekening)
              </>
            ) : (
              'Batas rencana belanja (bukan saldo rekening).'
            )}
          </p>
        </div>
      </div>

      {/* Rata-rata Pengeluaran Harian */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-[#64748B] dark:text-slate-400">
              Rata-rata Harian
            </h3>
            <span className="text-[11px] text-[#64748B] dark:text-slate-400">
              {cmp.elapsedDays} hari berjalan
            </span>
          </div>
          <p className="text-lg font-bold text-[#1E293B] dark:text-white font-kpi-num mt-1 whitespace-nowrap">
            {formatRupiah(overview.dailyAverage)}<span className="text-xs font-normal text-[#64748B] dark:text-slate-400"> / hari</span>
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          <div>
            <span className="text-[#64748B] dark:text-slate-400 block">Tertinggi</span>
            <span className="font-mono-num font-semibold text-[#1E293B] dark:text-slate-100 mt-0.5 block">
              {overview.highestDay
                ? `${formatRupiah(overview.highestDay.amount)} (${formatDateId(overview.highestDay.date)})`
                : '-'}
            </span>
          </div>
          <div>
            <span className="text-[#64748B] dark:text-slate-400 block">Terendah (aktif)</span>
            <span className="font-mono-num font-semibold text-[#1E293B] dark:text-slate-100 mt-0.5 block">
              {overview.lowestDay
                ? `${formatRupiah(overview.lowestDay.amount)} (${formatDateId(overview.lowestDay.date)})`
                : '-'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
