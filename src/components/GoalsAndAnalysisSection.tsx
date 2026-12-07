import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DashboardSummary, SavingsGoalComputed } from '../types/finance';
import { formatDateId, formatPercent, formatRupiah } from '../utils/format';
import { HistoricalComparisonBars } from './Charts';

export function GoalsAndAnalysisSection({
  summary,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
}: {
  summary: DashboardSummary;
  onCreateGoal: (input: {
    name: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: string;
    note: string;
  }) => Promise<void>;
  onUpdateGoal: (id: string, currentAmount: number) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
}) {
  const { goals, healthScore, historical } = summary;

  const [showAddGoal, setShowAddGoal] = useState(false);
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [targetDate, setTargetDate] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth() + 6, 1).toISOString().slice(0, 10)
  );
  const [note, setNote] = useState('');
  const [topUpGoal, setTopUpGoal] = useState<SavingsGoalComputed | null>(null);
  const [topUpVal, setTopUpVal] = useState('');

  const [histRange, setHistRange] = useState<3 | 6 | 12>(6);
  const histSlice = historical.slice(-histRange);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || Number(targetAmount) <= 0) return;
    await onCreateGoal({
      name: name.trim(),
      targetAmount: Number(targetAmount),
      currentAmount: Number(currentAmount) || 0,
      targetDate,
      note,
    });
    setName('');
    setTargetAmount('');
    setCurrentAmount('0');
    setNote('');
    setShowAddGoal(false);
  };

  return (
    <div className="space-y-5">
      {/* 4.1 Savings Goals */}
      <section aria-labelledby="sec-goals-heading" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
              Target Tabungan
            </p>
            <h2 id="sec-goals-heading" className="text-lg font-semibold text-[#1E293B] dark:text-slate-100">
              Sudah dekat ke tujuan tabunganmu?
            </h2>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400">
              Catat saldo simpananmu secara manual (terpisah dari catatan pengeluaran).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddGoal((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" /> Buat Target Tabungan
          </button>
        </div>

        {showAddGoal && (
          <form
            onSubmit={handleAddGoal}
            className="bg-white dark:bg-[#131C2E] border border-blue-200 dark:border-blue-900 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm"
          >
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Nama Target</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dana Darurat / Liburan"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Target Nominal (Rp)</label>
              <input
                type="number"
                required
                min={10000}
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="10000000"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Sudah Terkumpul (Rp)</label>
              <input
                type="number"
                min={0}
                value={currentAmount}
                onChange={(e) => setCurrentAmount(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] mb-1">Tanggal Target</label>
              <input
                type="date"
                required
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono-num"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan sumber dana tabungan (opsional)"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-2 justify-end">
              <button type="button" onClick={() => setShowAddGoal(false)} className="px-3 py-2 text-xs text-[#64748B]">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-lg">
                Simpan Target
              </button>
            </div>
          </form>
        )}

        {goals.length === 0 ? (
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-4 text-center space-y-2">
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Belum ada target tabungan. Buat target pertamamu.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {goals.map((g) => (
              <div
                key={g.id}
                className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#1E293B] dark:text-white">{g.name}</h3>
                    <p className="text-[11px] text-[#64748B] dark:text-slate-400">
                      Target selesai {formatDateId(g.targetDate)} · {g.monthsRemaining} bulan lagi
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    className="p-1 text-[#64748B] hover:text-[#DC2626]"
                    aria-label={`Hapus target ${g.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-xs font-mono-num">
                    <span className="font-semibold text-[#1E293B] dark:text-slate-100">
                      {formatRupiah(g.currentAmount)} / {formatRupiah(g.targetAmount)}
                    </span>
                    <span className="font-semibold text-[#16A34A] dark:text-emerald-400">
                      {formatPercent(g.progressPercentage)}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-[#16A34A]"
                      style={{ width: `${Math.min(100, g.progressPercentage)}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                  <span className="text-[#1E293B] dark:text-slate-200 min-w-0">
                    {g.isAchieved ? (
                      <strong className="text-[#16A34A]">Target sudah tercapai!</strong>
                    ) : (
                      <>
                        Sisihkan{' '}
                        <strong className="font-mono-num text-[#2563EB] dark:text-blue-400 whitespace-nowrap">
                          {formatRupiah(g.monthlyContributionTarget)}/bln
                        </strong>
                      </>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTopUpGoal(g);
                      setTopUpVal(String(g.currentAmount));
                    }}
                    className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
                  >
                    Update Saldo
                  </button>
                </div>

                {topUpGoal?.id === g.id && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onUpdateGoal(g.id, Math.max(0, Number(topUpVal) || 0));
                      setTopUpGoal(null);
                    }}
                    className="flex items-center gap-2 pt-2"
                  >
                    <input
                      type="number"
                      min={0}
                      value={topUpVal}
                      onChange={(e) => setTopUpVal(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded font-mono-num"
                    />
                    <button type="submit" className="px-3 py-1.5 text-xs bg-[#16A34A] text-white rounded">
                      Simpan
                    </button>
                    <button type="button" onClick={() => setTopUpGoal(null)} className="text-xs text-[#64748B]">
                      Batal
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4.2 Financial Health Score */}
      <section aria-labelledby="sec-health-heading" className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
              Skor Perilaku Keuangan
            </p>
            <h2 id="sec-health-heading" className="text-base font-semibold text-[#1E293B] dark:text-white">
              Evaluasi kebiasaan belanjamu bulan ini
            </h2>
          </div>
          {healthScore.hasEnoughData && healthScore.overallScore !== null && (
            <div className="flex items-baseline gap-2 bg-[#F8FAFC] dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-1.5 shrink-0 self-start sm:self-auto">
              <span
                className={`text-xl font-bold font-kpi-num ${
                  healthScore.overallScore >= 80
                    ? 'text-[#16A34A] dark:text-emerald-400'
                    : healthScore.overallScore >= 70
                    ? 'text-[#2563EB] dark:text-blue-400'
                    : healthScore.overallScore >= 60
                    ? 'text-[#D97706] dark:text-amber-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                {healthScore.overallScore}
              </span>
              <span className="text-xs text-[#64748B] dark:text-slate-400 font-mono-num">/ 100</span>
              <span
                className={`text-xs font-semibold ml-1 ${
                  healthScore.overallScore >= 80
                    ? 'text-[#16A34A] dark:text-emerald-400'
                    : healthScore.overallScore >= 70
                    ? 'text-[#2563EB] dark:text-blue-400'
                    : healthScore.overallScore >= 60
                    ? 'text-[#D97706] dark:text-amber-400'
                    : 'text-[#DC2626] dark:text-red-400'
                }`}
              >
                · {healthScore.label}
              </span>
            </div>
          )}
        </div>

        {healthScore.hasEnoughData && healthScore.overallScore !== null ? (
          <>
            {/* Overall progress bar */}
            <div className="space-y-1">
              <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    healthScore.overallScore >= 80
                      ? 'bg-[#16A34A]'
                      : healthScore.overallScore >= 70
                      ? 'bg-[#2563EB]'
                      : healthScore.overallScore >= 60
                      ? 'bg-[#D97706]'
                      : 'bg-[#DC2626]'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, healthScore.overallScore))}%` }}
                />
              </div>
            </div>

            {/* 5 Dimensions minimalist grid (2 columns, 5th spans full width) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {healthScore.dimensions.map((d, idx) => {
                const ratio = d.maxScore > 0 ? (d.score / d.maxScore) * 100 : 0;
                const isStrong = d.score >= 80;
                const isGood = d.score >= 70 && d.score < 80;
                const isMid = d.score >= 60 && d.score < 70;
                const scoreTextColor = isStrong
                  ? 'text-[#16A34A] dark:text-emerald-400'
                  : isGood
                  ? 'text-[#2563EB] dark:text-blue-400'
                  : isMid
                  ? 'text-[#D97706] dark:text-amber-400'
                  : 'text-[#DC2626] dark:text-red-400';
                const barColor = isStrong
                  ? 'bg-[#16A34A]'
                  : isGood
                  ? 'bg-[#2563EB]'
                  : isMid
                  ? 'bg-[#D97706]'
                  : 'bg-[#DC2626]';

                const shortLabel = d.label.replace(/\s*\(\d+%\)/, '');
                const isLastAndOdd = idx === 4; // 5th item spans full width in sm:col-span-2

                return (
                  <div
                    key={d.key}
                    className={`p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/40 space-y-1.5 ${
                      isLastAndOdd ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1E293B] dark:text-slate-100 truncate">
                        {idx + 1}. {shortLabel}
                      </span>
                      <span className={`text-xs font-bold font-mono-num shrink-0 ${scoreTextColor}`}>
                        {d.score}/100
                      </span>
                    </div>

                    <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className={`h-full ${barColor}`}
                        style={{ width: `${Math.min(100, Math.max(4, ratio))}%` }}
                      />
                    </div>

                    <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-snug line-clamp-2">
                      {d.explanation}
                    </p>
                  </div>
                );
              })}
            </div>

            {healthScore.recommendations.length > 0 && (
              <div className="rounded-lg bg-blue-50/60 dark:bg-blue-950/25 border border-blue-100 dark:border-blue-900/50 px-3 py-2 text-[11px] text-[#1E293B] dark:text-slate-200">
                <span className="font-medium text-[#2563EB] dark:text-blue-400">Saran:</span>{' '}
                {healthScore.recommendations[0]}
              </div>
            )}
          </>
        ) : (
          <p className="text-xs text-[#64748B] dark:text-slate-400">{healthScore.recommendations[0]}</p>
        )}

        <p className="text-[11px] text-[#64748B] dark:text-slate-400 pt-1">
          {healthScore.disclaimer}
        </p>
      </section>

      {/* 4.3 Historical Financial Analysis */}
      <section aria-labelledby="sec-history-heading" className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
              Perkembangan Antar Bulan
            </p>
            <h2 id="sec-history-heading" className="text-base font-semibold text-[#1E293B] dark:text-white">
              Apakah kebiasaan keuanganku membaik?
            </h2>
          </div>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
            {([3, 6, 12] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setHistRange(r)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  histRange === r
                    ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {r} Bulan Terakhir
              </button>
            ))}
          </div>
        </div>

        <HistoricalComparisonBars points={histSlice} />

        <div className="overflow-x-auto pt-1">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[#64748B] dark:text-slate-400 text-left">
                <th className="py-2 pr-3 font-medium">Bulan</th>
                <th className="py-2 pr-3 text-right font-medium">Pengeluaran</th>
                <th className="py-2 pr-3 text-right font-medium">Selisih Bulan Sebelumnya</th>
                <th className="py-2 text-right font-medium">Realisasi Anggaran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {histSlice.map((h, idx) => {
                const prev = idx > 0 ? histSlice[idx - 1] : null;
                const diff = prev && prev.expenses > 0 ? h.expenses - prev.expenses : null;
                return (
                  <tr key={h.month}>
                    <td className="py-2 pr-3 font-medium text-[#1E293B] dark:text-slate-100">{h.label}</td>
                    <td className="py-2 pr-3 text-right font-mono-num font-semibold text-[#1E293B] dark:text-slate-100">
                      {formatRupiah(h.expenses)}
                    </td>
                    <td
                      className={`py-2 pr-3 text-right font-mono-num font-medium ${
                        diff === null
                          ? 'text-[#64748B] dark:text-slate-400'
                          : diff > 0
                          ? 'text-[#DC2626] dark:text-red-400'
                          : diff < 0
                          ? 'text-[#16A34A] dark:text-emerald-400'
                          : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      {diff === null ? '-' : `${diff > 0 ? '+' : ''}${formatRupiah(diff)}`}
                    </td>
                    <td className="py-2 text-right font-mono-num text-[#64748B] dark:text-slate-400">
                      {h.budgetTotal ? `${formatPercent(h.budgetUsedPct)} dari ${formatRupiah(h.budgetTotal)}` : 'Belum diisi'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
