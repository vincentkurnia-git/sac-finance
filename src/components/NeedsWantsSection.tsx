import type { DashboardSummary, TransactionNature } from '../types/finance';
import { formatDateId, formatPercent, formatRupiah } from '../utils/format';

export function NeedsWantsSection({
  summary,
  onUpdateNature,
}: {
  summary: DashboardSummary;
  onUpdateNature: (txId: string, nature: TransactionNature) => Promise<void>;
}) {
  const { needsVsWants } = summary;
  const total = needsVsWants.needTotal + needsVsWants.wantTotal + needsVsWants.unclassifiedTotal;

  return (
    <section aria-labelledby="sec-needswants-heading" className="space-y-3">
      <div>
        <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
          Kebutuhan vs Keinginan
        </p>
        <h2 id="sec-needswants-heading" className="text-lg font-semibold text-[#1E293B] dark:text-slate-100">
          Ini kebutuhan apa keinginan sih?
        </h2>
      </div>

      {/* Summary Bar & Three Pillars */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        {total > 0 ? (
          <>
            <div className="h-2.5 w-full rounded-sm overflow-hidden flex bg-slate-100 dark:bg-slate-800">
              <div
                className="bg-[#16A34A] h-full"
                style={{ width: `${needsVsWants.needPct}%` }}
                title={`Kebutuhan: ${formatPercent(needsVsWants.needPct)}`}
              />
              <div
                className="bg-[#EAB308] h-full"
                style={{ width: `${needsVsWants.wantPct}%` }}
                title={`Keinginan: ${formatPercent(needsVsWants.wantPct)}`}
              />
              <div
                className="bg-slate-400 h-full"
                style={{ width: `${needsVsWants.unclassifiedPct}%` }}
                title={`Belum jelas: ${formatPercent(needsVsWants.unclassifiedPct)}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <div className="text-xs font-medium text-[#16A34A] dark:text-emerald-400">
                  Kebutuhan
                </div>
                <div className="text-lg font-bold font-kpi-num text-[#1E293B] dark:text-white mt-0.5">
                  {formatRupiah(needsVsWants.needTotal)}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {formatPercent(needsVsWants.needPct)} · Pokok &amp; tagihan wajib
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Keinginan
                </div>
                <div className="text-lg font-bold font-kpi-num text-[#1E293B] dark:text-white mt-0.5">
                  {formatRupiah(needsVsWants.wantTotal)}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {formatPercent(needsVsWants.wantPct)} · Gaya hidup &amp; hiburan
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
                  Belum Jelas
                </div>
                <div className="text-lg font-bold font-kpi-num text-[#1E293B] dark:text-white mt-0.5">
                  {formatRupiah(needsVsWants.unclassifiedTotal)}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                  {formatPercent(needsVsWants.unclassifiedPct)} · {needsVsWants.unclassifiedTransactions.length} perlu dipilih
                </div>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Belum ada transaksi pengeluaran pada bulan ini.
          </p>
        )}
      </div>

      {/* Interactive Review: Unclassified + Flexible Spend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100 mb-2">
            Perlu Dikelompokkan ({needsVsWants.unclassifiedTransactions.length})
          </h3>

          {needsVsWants.unclassifiedTransactions.length === 0 ? (
            <p className="text-xs text-[#16A34A] dark:text-emerald-400 py-2">
              Semua transaksi bulan ini sudah dikelompokkan.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {needsVsWants.unclassifiedTransactions.map((tx) => (
                <div key={tx.id} className="py-2 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs sm:text-sm font-medium text-[#1E293B] dark:text-slate-100">
                        {tx.merchant}
                      </div>
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                        {formatDateId(tx.date)} · {tx.category}
                        {tx.description ? ` · ${tx.description}` : ''}
                      </div>
                    </div>
                    <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white shrink-0">
                      {formatRupiah(tx.amount)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onUpdateNature(tx.id, 'need')}
                      className="px-2.5 py-0.5 text-[11px] font-medium rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[#16A34A] dark:text-emerald-300 hover:bg-emerald-100"
                    >
                      Tandai Kebutuhan
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateNature(tx.id, 'want')}
                      className="px-2.5 py-0.5 text-[11px] font-medium rounded border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100"
                    >
                      Tandai Keinginan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
              Pengeluaran Fleksibel
            </h3>
            <span className="font-mono-num text-xs sm:text-sm font-semibold text-[#2563EB] dark:text-blue-400 shrink-0">
              {formatRupiah(needsVsWants.flexibleTotal)}
            </span>
          </div>

          {needsVsWants.flexibleTransactions.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-2">
              Belum ada pengeluaran fleksibel pada bulan ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[240px] overflow-y-auto pr-1">
              {needsVsWants.flexibleTransactions.slice(0, 10).map((tx) => (
                <div key={tx.id} className="py-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-[#1E293B] dark:text-slate-100 truncate">
                      {tx.merchant}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                      {formatDateId(tx.date)} · {tx.subcategory || tx.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num text-xs sm:text-sm font-medium text-[#1E293B] dark:text-slate-100">
                      {formatRupiah(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateNature(tx.id, tx.nature === 'need' ? 'want' : 'need')}
                      className="text-[11px] text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap"
                    >
                      Ubah ke {tx.nature === 'need' ? 'Keinginan' : 'Kebutuhan'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
