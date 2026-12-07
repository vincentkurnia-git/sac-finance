import { useState } from 'react';
import { Copy, Edit3, Plus, Trash2 } from 'lucide-react';
import type { CategoryBudgetStatus, DashboardSummary } from '../types/finance';
import { formatPercent, formatRupiah, getMonthLabel } from '../utils/format';

export function BudgetsSection({
  summary,
  onSaveBudget,
  onDeleteBudget,
  onCopyPreviousMonth,
}: {
  summary: DashboardSummary;
  onSaveBudget: (input: {
    month: string;
    category: string;
    limitAmount: number;
    warnThreshold: number;
    nearThreshold: number;
  }) => Promise<void>;
  onDeleteBudget: (id: string) => Promise<void>;
  onCopyPreviousMonth: () => Promise<void>;
}) {
  const { budgetManagement, spendingAnalysis, needsVsWants } = summary;
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [limitInput, setLimitInput] = useState('');
  const [warnInput, setWarnInput] = useState('70');
  const [nearInput, setNearInput] = useState('90');
  const [saving, setSaving] = useState(false);

  // Savings simulation state
  const [simTarget, setSimTarget] = useState<string>('FLEXIBLE');
  const [simPct, setSimPct] = useState<number>(20);
  const [customPct, setCustomPct] = useState<string>('20');

  const openEditor = (item: CategoryBudgetStatus) => {
    setEditingCat(item.category);
    setLimitInput(item.limitAmount ? String(item.limitAmount) : '');
    setWarnInput(String(item.warnThreshold || 70));
    setNearInput(String(item.nearThreshold || 90));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    const limit = Number(limitInput);
    if (!Number.isFinite(limit) || limit <= 0) return;
    setSaving(true);
    try {
      await onSaveBudget({
        month: summary.selectedMonth,
        category: editingCat,
        limitAmount: limit,
        warnThreshold: Math.min(95, Math.max(10, Number(warnInput) || 70)),
        nearThreshold: Math.min(99, Math.max(20, Number(nearInput) || 90)),
      });
      setEditingCat(null);
    } finally {
      setSaving(false);
    }
  };

  const statusVisual = (key: CategoryBudgetStatus['statusKey']) => {
    if (key === 'exceeded') {
      return {
        bar: 'bg-[#DC2626]',
        text: 'text-[#DC2626] dark:text-red-400',
      };
    }
    if (key === 'near_limit') {
      return {
        bar: 'bg-orange-500',
        text: 'text-orange-700 dark:text-orange-400',
      };
    }
    if (key === 'approaching') {
      return {
        bar: 'bg-[#EAB308]',
        text: 'text-amber-700 dark:text-amber-400',
      };
    }
    if (key === 'safe') {
      return {
        bar: 'bg-[#16A34A]',
        text: 'text-[#16A34A] dark:text-emerald-400',
      };
    }
    return {
      bar: 'bg-slate-300 dark:bg-slate-700',
      text: 'text-[#64748B] dark:text-slate-400',
    };
  };

  // Savings simulation base calculation using real historical data
  const eligibleBase =
    simTarget === 'FLEXIBLE'
      ? needsVsWants.flexibleTotal
      : simTarget === 'WANTS'
      ? needsVsWants.wantTotal
      : spendingAnalysis.categories.find((c) => c.category === simTarget)?.totalSpent ?? 0;

  const simTargetLabel =
    simTarget === 'FLEXIBLE'
      ? 'pengeluaran fleksibel / jajan'
      : simTarget === 'WANTS'
      ? 'seluruh pengeluaran keinginan'
      : `kategori ${simTarget}`;

  const potentialMonthlySavings = Math.round(eligibleBase * (simPct / 100));

  return (
    <section id="section-budgets" aria-labelledby="sec-budgets-heading" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
            Pengelolaan Anggaran · {getMonthLabel(summary.selectedMonth)}
          </p>
          <h2 id="sec-budgets-heading" className="text-lg font-semibold text-[#1E293B] dark:text-slate-100">
            Sesuai rencana nggak?
          </h2>
        </div>
        <button
          type="button"
          onClick={onCopyPreviousMonth}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C2E] text-[#1E293B] dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Copy className="w-3.5 h-3.5" />
          Salin Anggaran Bulan Lalu
        </button>
      </div>

      {/* Budget Alerts */}
      {budgetManagement.alerts.length > 0 && (
        <div className="bg-white dark:bg-[#131C2E] border border-amber-300 dark:border-amber-800 rounded-xl p-3 space-y-2">
          <h3 className="text-xs font-semibold text-[#1E293B] dark:text-white">
            Peringatan Anggaran ({budgetManagement.alerts.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {budgetManagement.alerts.map((al) => {
              const vis = statusVisual(al.statusKey);
              const isExceeded = (al.remainingAmount ?? 0) < 0;
              return (
                <div key={al.category} className="py-2 first:pt-0.5 last:pb-0.5 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1E293B] dark:text-white truncate">
                        {al.category === '__TOTAL__' ? 'Total Bulanan' : al.category}
                      </span>
                      <span className={`font-medium shrink-0 ${vis.text}`}>
                        {al.statusLabel} · {formatPercent(al.percentageUsed)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${vis.bar}`}
                        style={{ width: `${Math.min(100, al.percentageUsed ?? 0)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num text-[#64748B] dark:text-slate-400">
                      <span className={isExceeded ? 'text-[#DC2626] dark:text-red-400 font-medium' : 'text-[#1E293B] dark:text-slate-200 font-medium'}>
                        {isExceeded
                          ? `Lewat ${formatRupiah(Math.abs(al.remainingAmount ?? 0))}`
                          : `Sisa ${formatRupiah(al.remainingAmount)}`}
                      </span>
                      <span className="whitespace-nowrap">
                        {formatRupiah(al.spentAmount)} / {formatRupiah(al.limitAmount)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditor(al)}
                    className="px-2.5 py-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/30 shrink-0"
                  >
                    Ubah
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Total Monthly Budget Card */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
            Anggaran Bulanan Total
          </h3>
          <button
            type="button"
            onClick={() => openEditor(budgetManagement.totalBudgetStatus)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 self-start"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {budgetManagement.totalBudgetStatus.limitAmount ? 'Ubah Batas' : 'Atur Batas'}
          </button>
        </div>

        {budgetManagement.totalBudgetStatus.limitAmount ? (
          <div className="mt-2.5 space-y-1.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs sm:text-sm">
              <span className={`font-semibold ${statusVisual(budgetManagement.totalBudgetStatus.statusKey).text}`}>
                {budgetManagement.totalBudgetStatus.statusLabel} · {formatPercent(budgetManagement.totalBudgetStatus.percentageUsed)}
              </span>
              <span className="font-mono-num text-[#1E293B] dark:text-slate-100">
                {formatRupiah(budgetManagement.totalBudgetStatus.spentAmount)} / {formatRupiah(budgetManagement.totalBudgetStatus.limitAmount)}
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
              <div
                className={`h-full ${statusVisual(budgetManagement.totalBudgetStatus.statusKey).bar}`}
                style={{ width: `${Math.min(100, budgetManagement.totalBudgetStatus.percentageUsed ?? 0)}%` }}
              />
            </div>
            <p className="text-[11px] font-mono-num text-[#64748B] dark:text-slate-400">
              {(budgetManagement.totalBudgetStatus.remainingAmount ?? 0) >= 0
                ? `Sisa anggaran bulan ini: ${formatRupiah(budgetManagement.totalBudgetStatus.remainingAmount)}`
                : `Lewat batas sebesar ${formatRupiah(Math.abs(budgetManagement.totalBudgetStatus.remainingAmount ?? 0))}`}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#64748B] dark:text-slate-400">
            Belum diatur.
          </p>
        )}
      </div>

      {/* Category Budgets Grid */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
        <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100 mb-2.5">
          Anggaran per Kategori
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {budgetManagement.categoryBudgets.map((item) => {
            const vis = statusVisual(item.statusKey);
            const isEditing = editingCat === item.category;
            return (
              <div
                key={item.category}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/40 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
                      {item.category}
                    </div>
                    <div className={`text-xs font-medium mt-0.5 ${vis.text}`}>
                      {item.statusLabel}
                      {item.percentageUsed !== null ? ` · ${formatPercent(item.percentageUsed)} terpakai` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="p-1.5 text-[#64748B] hover:text-[#2563EB] dark:hover:text-blue-400"
                      aria-label={`Atur anggaran ${item.category}`}
                    >
                      {item.limitAmount ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </button>
                    {item.budgetId && (
                      <button
                        type="button"
                        onClick={() => onDeleteBudget(item.budgetId!)}
                        className="p-1.5 text-[#64748B] hover:text-[#DC2626]"
                        aria-label={`Hapus anggaran ${item.category}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {item.limitAmount ? (
                  <>
                    <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${vis.bar}`}
                        style={{ width: `${Math.min(100, item.percentageUsed ?? 0)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-mono-num text-[#64748B] dark:text-slate-400">
                      <span>Terpakai: {formatRupiah(item.spentAmount)}</span>
                      <span>Batas: {formatRupiah(item.limitAmount)}</span>
                    </div>
                    <div className="text-xs text-[#1E293B] dark:text-slate-300 font-mono-num">
                      {(item.remainingAmount ?? 0) >= 0
                        ? `Sisa anggaran: ${formatRupiah(item.remainingAmount)}`
                        : `Melewati batas: ${formatRupiah(Math.abs(item.remainingAmount ?? 0))}`}
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-slate-400 pt-1">
                    <span>Terpakai bulan ini: <strong className="font-mono-num text-[#1E293B] dark:text-slate-200">{formatRupiah(item.spentAmount)}</strong></span>
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      className="text-[#2563EB] dark:text-blue-400 font-medium hover:underline"
                    >
                      Isi anggaran
                    </button>
                  </div>
                )}

                {isEditing && (
                  <form onSubmit={handleSave} className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="col-span-3 sm:col-span-1">
                        <label className="block text-[#64748B] mb-1">Batas (Rp)</label>
                        <input
                          type="number"
                          required
                          min={1000}
                          value={limitInput}
                          onChange={(e) => setLimitInput(e.target.value)}
                          placeholder="1000000"
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[#64748B] mb-1">Peringatan %</label>
                        <input
                          type="number"
                          min={10}
                          max={95}
                          value={warnInput}
                          onChange={(e) => setWarnInput(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="block text-[#64748B] mb-1">Hampir Batas %</label>
                        <input
                          type="number"
                          min={20}
                          max={99}
                          value={nearInput}
                          onChange={(e) => setNearInput(e.target.value)}
                          className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded font-mono-num"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-3 py-1.5 text-xs font-medium bg-[#2563EB] text-white rounded hover:bg-blue-700 disabled:opacity-50"
                      >
                        {saving ? 'Menyimpan...' : 'Simpan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCat(null)}
                        className="px-2.5 py-1.5 text-xs text-[#64748B]"
                      >
                        Batal
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Editor for Total Monthly Budget if selected */}
        {editingCat === '__TOTAL__' && (
          <form onSubmit={handleSave} className="mt-4 p-4 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 space-y-3">
            <h4 className="text-sm font-semibold text-[#1E293B] dark:text-white">
              Atur Batas Pengeluaran Bulanan Keseluruhan
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#64748B] mb-1">Batas Bulanan (Rp)</label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={limitInput}
                  onChange={(e) => setLimitInput(e.target.value)}
                  placeholder="5000000"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">Mulai Mendekati Batas (%)</label>
                <input
                  type="number"
                  min={10}
                  max={95}
                  value={warnInput}
                  onChange={(e) => setWarnInput(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md font-mono-num"
                />
              </div>
              <div>
                <label className="block text-[#64748B] mb-1">Hampir Mencapai Batas (%)</label>
                <input
                  type="number"
                  min={20}
                  max={99}
                  value={nearInput}
                  onChange={(e) => setNearInput(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md font-mono-num"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700"
              >
                Simpan Batas Bulanan
              </button>
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="px-3 py-2 text-xs text-[#64748B]"
              >
                Batal
              </button>
            </div>
          </form>
        )}
      </div>

      {/* D. Savings Simulations */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
          Simulasi Penghematan
        </h3>

        <div className="flex flex-col md:flex-row gap-3 items-start md:items-end">
          <div className="w-full md:w-64">
            <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">
              Pos yang Ingin Dikurangi
            </label>
            <select
              value={simTarget}
              onChange={(e) => setSimTarget(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs sm:text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="FLEXIBLE">Pengeluaran Fleksibel / Jajan ({formatRupiah(needsVsWants.flexibleTotal)})</option>
              <option value="WANTS">Semua Pengeluaran Keinginan ({formatRupiah(needsVsWants.wantTotal)})</option>
              {spendingAnalysis.categories.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category} ({formatRupiah(c.totalSpent)})
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1">
            <span className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">
              Persentase Pengurangan
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[10, 15, 20, 25].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setSimPct(pct);
                    setCustomPct(String(pct));
                  }}
                  className={`px-2.5 py-1.5 text-xs font-mono-num font-medium rounded-lg border transition-colors ${
                    simPct === pct
                      ? 'bg-[#2563EB] text-white border-[#2563EB]'
                      : 'bg-[#F8FAFC] dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-[#1E293B] dark:text-slate-200'
                  }`}
                >
                  {pct}%
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={customPct}
                  onChange={(e) => {
                    setCustomPct(e.target.value);
                    const n = Number(e.target.value);
                    if (Number.isFinite(n) && n >= 1 && n <= 100) setSimPct(n);
                  }}
                  aria-label="Persentase kustom simulasi"
                  className="w-14 px-2 py-1.5 text-xs font-mono-num bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
                <span className="text-xs text-[#64748B]">%</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20">
          {eligibleBase > 0 ? (
            <>
              <p className="text-sm sm:text-base font-semibold text-[#1E293B] dark:text-white">
                Jika {simTargetLabel} dikurangi <span className="font-mono-num">{simPct}%</span>, kamu berpotensi menghemat{' '}
                <span className="font-mono-num text-[#16A34A] dark:text-emerald-400">
                  {formatRupiah(potentialMonthlySavings)}
                </span>{' '}
                per bulan (sekitar {formatRupiah(potentialMonthlySavings * 12)} per tahun).
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                Estimasi dari pengeluaran aktual {formatRupiah(eligibleBase)}.
              </p>
            </>
          ) : (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Belum ada pengeluaran tercatat pada pos yang dipilih untuk disimulasikan.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
