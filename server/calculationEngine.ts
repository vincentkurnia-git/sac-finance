import type {
  ActionableRecommendation,
  Budget,
  Category,
  CategoryBudgetStatus,
  CategoryIncreaseItem,
  CategorySummary,
  DailySpendPoint,
  DashboardSummary,
  FinancialHealthScore,
  HabitObservation,
  HealthScoreDimension,
  HistoricalMonthPoint,
  MerchantStat,
  MonthlyComparison,
  MonthlyForecast,
  RecurringItem,
  RecurringOverride,
  SavingsGoal,
  SavingsGoalComputed,
  Transaction,
  UserSettings,
} from '../src/types/finance.ts';
import {
  formatMonthOffset,
  listAllTransactions,
  listAuditLogs,
  listBudgets,
  listCategories,
  listImportHistory,
  listRecurringOverrides,
  listSavingsGoals,
  getUserSettings,
} from './db.ts';

const MONTH_NAMES_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function formatRupiahServer(amount: number): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString('id-ID');
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function getMonthDays(yearMonth: string): number {
  const [y, m] = yearMonth.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function getPreviousMonthStr(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function getMonthShortLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split('-').map(Number);
  return `${MONTH_NAMES_ID[(m - 1) % 12]} ${y}`;
}

export function normalizeMerchantKey(merchant: string): string {
  return merchant
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isFlexibleTransaction(tx: Transaction): boolean {
  if (tx.type !== 'expense' || tx.status !== 'active') return false;
  if (tx.nature === 'want') return true;
  const hay = `${tx.category} ${tx.subcategory} ${tx.merchant} ${tx.description}`.toLowerCase();
  const flexKeywords = [
    'kopi', 'coffee', 'jajan', 'snack', 'camilan', 'gofood', 'grabfood',
    'shopeefood', 'pesan antar', 'streaming', 'netflix', 'spotify', 'bioskop',
    'tokopedia', 'shopee', 'lazada', 'restoran', 'boba', 'martabak',
  ];
  return tx.nature !== 'need' && flexKeywords.some((kw) => hay.includes(kw));
}

function sumNetExpenses(txs: Transaction[]): {
  netTotal: number;
  grossExpense: number;
  refundTotal: number;
  transferTotal: number;
  incomeTotal: number;
} {
  let grossExpense = 0;
  let refundTotal = 0;
  let transferTotal = 0;
  let incomeTotal = 0;

  for (const tx of txs) {
    if (tx.status !== 'active') continue;
    if (tx.type === 'expense') grossExpense += tx.amount;
    else if (tx.type === 'refund') refundTotal += tx.amount;
    else if (tx.type === 'transfer') transferTotal += tx.amount;
    else if (tx.type === 'income') incomeTotal += tx.amount;
  }

  return {
    netTotal: Math.max(0, grossExpense - refundTotal),
    grossExpense,
    refundTotal,
    transferTotal,
    incomeTotal,
  };
}

function sumCategoryExpenses(txs: Transaction[]): Map<string, { net: number; count: number }> {
  const grossMap = new Map<string, number>();
  const refundMap = new Map<string, number>();
  const countMap = new Map<string, number>();

  for (const tx of txs) {
    if (tx.status !== 'active') continue;
    if (tx.type === 'expense') {
      grossMap.set(tx.category, (grossMap.get(tx.category) ?? 0) + tx.amount);
      countMap.set(tx.category, (countMap.get(tx.category) ?? 0) + 1);
    } else if (tx.type === 'refund') {
      refundMap.set(tx.category, (refundMap.get(tx.category) ?? 0) + tx.amount);
    }
  }

  const result = new Map<string, { net: number; count: number }>();
  const allCats = new Set([...grossMap.keys(), ...refundMap.keys()]);
  for (const cat of allCats) {
    const net = Math.max(0, (grossMap.get(cat) ?? 0) - (refundMap.get(cat) ?? 0));
    result.set(cat, { net, count: countMap.get(cat) ?? 0 });
  }
  return result;
}

export function detectRecurringExpenses(
  allActiveTransactions: Transaction[],
  overrides: RecurringOverride[]
): RecurringItem[] {
  const overrideMap = new Map<string, RecurringOverride>();
  for (const ov of overrides) {
    overrideMap.set(ov.merchantKey, ov);
  }

  const expenses = allActiveTransactions.filter((t) => t.type === 'expense' && t.status === 'active');
  const groups = new Map<string, Transaction[]>();

  for (const tx of expenses) {
    const key = normalizeMerchantKey(tx.merchant);
    if (!key) continue;
    const list = groups.get(key) ?? [];
    list.push(tx);
    groups.set(key, list);
  }

  const results: RecurringItem[] = [];

  for (const [key, list] of groups.entries()) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const ov = overrideMap.get(key);

    if (sorted.length < 2 && !ov) continue;

    // Check intervals in days between transactions
    const intervals: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      const d1 = new Date(sorted[i - 1].date).getTime();
      const d2 = new Date(sorted[i].date).getTime();
      const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0) intervals.push(diffDays);
    }

    const avgInterval =
      intervals.length > 0 ? intervals.reduce((a, b) => a + b, 0) / intervals.length : 30;
    const amounts = sorted.map((t) => t.amount);
    const avgAmount = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    const maxAmt = Math.max(...amounts);
    const minAmt = Math.min(...amounts);
    const amountStable = avgAmount > 0 ? (maxAmt - minAmt) / avgAmount <= 0.65 : false;

    const distinctMonths = new Set(sorted.map((t) => t.date.slice(0, 7))).size;

    let frequency: 'daily' | 'weekly' | 'monthly' | null = null;
    if (ov) {
      frequency = ov.frequency;
    } else if (sorted.length >= 3 && avgInterval <= 4.5 && amountStable) {
      frequency = 'daily';
    } else if (sorted.length >= 3 && avgInterval >= 5 && avgInterval <= 10.5 && amountStable) {
      frequency = 'weekly';
    } else if (
      distinctMonths >= 2 &&
      avgInterval >= 20 &&
      avgInterval <= 40 &&
      amountStable
    ) {
      frequency = 'monthly';
    } else if (sorted.length >= 4 && amountStable && avgAmount <= 100000) {
      // Frequent repeated small habit (e.g. weekday coffee 4+ times)
      frequency = avgInterval <= 5 ? 'daily' : 'weekly';
    }

    if (!frequency) continue;

    // For daily habits observed on workdays, estimate ~14 occurrences/month or actual monthly rate
    const latest = sorted[sorted.length - 1];
    let estimatedMonthly = avgAmount;
    let frequencyLabel = 'Bulanan';

    if (frequency === 'daily') {
      // Calculate observed monthly frequency across active months in data
      const perMonth = sorted.length / Math.max(1, distinctMonths);
      estimatedMonthly = Math.round(avgAmount * Math.max(perMonth, 4));
      frequencyLabel = 'Rutin harian / hari kerja';
    } else if (frequency === 'weekly') {
      estimatedMonthly = Math.round(avgAmount * 4);
      frequencyLabel = 'Mingguan';
    } else {
      estimatedMonthly = Math.round(avgAmount);
      frequencyLabel = 'Bulanan';
    }

    results.push({
      id: ov?.id ?? `REC-${key}`,
      merchantKey: key,
      merchant: ov?.merchantDisplay ?? latest.merchant,
      category: ov?.category ?? latest.category,
      frequency,
      frequencyLabel,
      occurrences: sorted.length,
      averageAmount: Math.round(avgAmount),
      estimatedMonthly,
      estimatedAnnual: Math.round(estimatedMonthly * 12),
      lastDate: latest.date,
      status: ov?.status ?? 'detected',
    });
  }

  return results.sort((a, b) => b.estimatedMonthly - a.estimatedMonthly);
}

export function findPotentialDuplicateIds(transactions: Transaction[]): Set<string> {
  const active = transactions.filter((t) => t.status === 'active');
  const seen = new Map<string, string>();
  const duplicates = new Set<string>();

  for (const tx of active) {
    const key = `${tx.date}|${normalizeMerchantKey(tx.merchant)}|${tx.amount}|${tx.type}`;
    const firstId = seen.get(key);
    if (firstId) {
      duplicates.add(firstId);
      duplicates.add(tx.id);
    } else {
      seen.set(key, tx.id);
    }
  }
  return duplicates;
}

export function computeMonthlyComparison(
  allActiveTransactions: Transaction[],
  selectedMonth: string,
  today = new Date()
): MonthlyComparison {
  const currentSystemMonth = formatMonthOffset(0, today);
  const prevMonth = getPreviousMonthStr(selectedMonth);
  const totalDaysSelected = getMonthDays(selectedMonth);
  const totalDaysPrev = getMonthDays(prevMonth);

  const isCurrentMonth = selectedMonth === currentSystemMonth;
  const elapsedDays = isCurrentMonth ? today.getDate() : totalDaysSelected;
  const previousElapsedDays = isCurrentMonth
    ? Math.min(elapsedDays, totalDaysPrev)
    : totalDaysPrev;

  const curPeriodTxs = allActiveTransactions.filter(
    (t) =>
      t.date.startsWith(selectedMonth) &&
      Number(t.date.slice(8, 10)) <= elapsedDays
  );
  const prevPeriodTxs = allActiveTransactions.filter(
    (t) =>
      t.date.startsWith(prevMonth) &&
      Number(t.date.slice(8, 10)) <= previousElapsedDays
  );

  const currentSpent = sumNetExpenses(curPeriodTxs).netTotal;
  const previousSpent = sumNetExpenses(prevPeriodTxs).netTotal;
  const difference = currentSpent - previousSpent;
  const percentageChange =
    previousSpent > 0 ? Number(((difference / previousSpent) * 100).toFixed(2)) : null;

  const direction = difference > 0 ? 'up' : difference < 0 ? 'down' : 'same';
  const curLabel = getMonthShortLabel(selectedMonth);
  const prevLabel = getMonthShortLabel(prevMonth);

  const comparisonLabel = isCurrentMonth
    ? `Periode setara: tanggal 1–${elapsedDays} ${curLabel} dibanding 1–${previousElapsedDays} ${prevLabel}`
    : `Perbandingan bulan penuh: ${curLabel} dibanding ${prevLabel}`;

  return {
    currentMonth: selectedMonth,
    previousMonth: prevMonth,
    elapsedDays,
    previousElapsedDays,
    isCompleteMonth: !isCurrentMonth,
    currentSpent,
    previousSpent,
    difference,
    percentageChange,
    direction,
    comparisonLabel,
  };
}

export function computeMonthlyForecast(
  monthTransactions: Transaction[],
  recurringItems: RecurringItem[],
  selectedMonth: string,
  today = new Date()
): MonthlyForecast {
  const currentSystemMonth = formatMonthOffset(0, today);
  const totalDaysInMonth = getMonthDays(selectedMonth);
  const isCurrentMonth = selectedMonth === currentSystemMonth;
  const elapsedDays = isCurrentMonth ? today.getDate() : totalDaysInMonth;
  const remainingDays = Math.max(0, totalDaysInMonth - elapsedDays);

  const activeExpenses = monthTransactions.filter(
    (t) => t.type === 'expense' && t.status === 'active'
  );
  const currentSpent = sumNetExpenses(monthTransactions).netTotal;

  const disclaimer = 'Ini perkiraan berdasarkan pola pengeluaran saat ini, bukan angka pasti.';

  if (!isCurrentMonth) {
    return {
      hasEnoughData: activeExpenses.length > 0,
      estimatedTotal: currentSpent,
      currentSpent,
      elapsedDays,
      totalDaysInMonth,
      remainingDays: 0,
      recurringRemainingEstimate: 0,
      explanation: `Bulan ${getMonthShortLabel(selectedMonth)} sudah selesai, sehingga angka di atas adalah total pengeluaran aktual.`,
      disclaimer,
    };
  }

  if (elapsedDays < 3 || activeExpenses.length < 2) {
    return {
      hasEnoughData: false,
      estimatedTotal: null,
      currentSpent,
      elapsedDays,
      totalDaysInMonth,
      remainingDays,
      recurringRemainingEstimate: 0,
      explanation: 'Data belum cukup untuk membuat perkiraan yang akurat (minimal 3 hari berjalan dan 2 transaksi pengeluaran).',
      disclaimer,
    };
  }

  // Separate monthly recurring bills already paid this month vs still upcoming
  const paidRecurringKeys = new Set(
    activeExpenses.map((t) => normalizeMerchantKey(t.merchant))
  );

  let recurringRemainingEstimate = 0;
  for (const rec of recurringItems) {
    if (rec.status === 'rejected') continue;
    if (rec.frequency === 'monthly' && !paidRecurringKeys.has(rec.merchantKey)) {
      recurringRemainingEstimate += rec.averageAmount;
    }
  }

  // Exclude large one-off monthly bills/spikes from daily variable run-rate so bills on day 1 don't inflate 30x
  const sortedAmounts = activeExpenses.map((t) => t.amount).sort((a, b) => a - b);
  const median = sortedAmounts[Math.floor(sortedAmounts.length / 2)] || 0;
  const spikeThreshold = Math.max(median * 3, 500000);

  let variableSpendSoFar = 0;
  for (const tx of activeExpenses) {
    const isMonthlyRec = recurringItems.some(
      (r) => r.merchantKey === normalizeMerchantKey(tx.merchant) && r.frequency === 'monthly' && r.status !== 'rejected'
    );
    if (!isMonthlyRec && tx.amount <= spikeThreshold) {
      variableSpendSoFar += tx.amount;
    }
  }

  // Fallback if all expenses were large/recurring
  const variableDailyRate =
    variableSpendSoFar > 0
      ? variableSpendSoFar / elapsedDays
      : (currentSpent * 0.5) / elapsedDays;

  const projectedAdditionalVariable = Math.round(variableDailyRate * remainingDays);
  const estimatedTotal = Math.round(
    currentSpent + projectedAdditionalVariable + recurringRemainingEstimate
  );

  return {
    hasEnoughData: true,
    estimatedTotal,
    currentSpent,
    elapsedDays,
    totalDaysInMonth,
    remainingDays,
    recurringRemainingEstimate: Math.round(recurringRemainingEstimate),
    explanation: `Dihitung dari pengeluaran harian berjalan (${formatRupiahServer(variableDailyRate)}/hari) untuk ${remainingDays} hari tersisa${recurringRemainingEstimate > 0 ? ` ditambah perkiraan tagihan rutin belum terbayar (${formatRupiahServer(recurringRemainingEstimate)})` : ''}.`,
    disclaimer,
  };
}

export function computeBudgetStatus(
  category: string,
  spentAmount: number,
  budget: Budget | undefined,
  defaultWarn = 70,
  defaultNear = 90
): CategoryBudgetStatus {
  if (!budget || budget.limitAmount <= 0) {
    return {
      category,
      budgetId: budget?.id ?? null,
      limitAmount: null,
      spentAmount,
      remainingAmount: null,
      percentageUsed: null,
      warnThreshold: defaultWarn,
      nearThreshold: defaultNear,
      statusKey: 'unbudgeted',
      statusLabel: 'Belum diisi — isi di sini.',
      alertMessage: null,
      suggestedAction: 'Atur batas belanja kategori ini agar lebih terkendali.',
    };
  }

  const pct = Number(((spentAmount / budget.limitAmount) * 100).toFixed(2));
  const remaining = budget.limitAmount - spentAmount;
  const warn = budget.warnThreshold || defaultWarn;
  const near = budget.nearThreshold || defaultNear;

  if (pct >= 100) {
    return {
      category,
      budgetId: budget.id,
      limitAmount: budget.limitAmount,
      spentAmount,
      remainingAmount: remaining,
      percentageUsed: pct,
      warnThreshold: warn,
      nearThreshold: near,
      statusKey: 'exceeded',
      statusLabel: 'Lewat batas',
      alertMessage: `Lewat batas ${formatRupiahServer(Math.abs(remaining))}.`,
      suggestedAction: 'Kurangi belanja kategori ini hingga akhir bulan.',
    };
  }

  if (pct >= near) {
    return {
      category,
      budgetId: budget.id,
      limitAmount: budget.limitAmount,
      spentAmount,
      remainingAmount: remaining,
      percentageUsed: pct,
      warnThreshold: warn,
      nearThreshold: near,
      statusKey: 'near_limit',
      statusLabel: 'Hampir habis',
      alertMessage: `Terpakai ${pct.toFixed(2).replace('.', ',')}%, sisa ${formatRupiahServer(remaining)}.`,
      suggestedAction: 'Tahan transaksi tambahan di kategori ini.',
    };
  }

  if (pct >= warn) {
    return {
      category,
      budgetId: budget.id,
      limitAmount: budget.limitAmount,
      spentAmount,
      remainingAmount: remaining,
      percentageUsed: pct,
      warnThreshold: warn,
      nearThreshold: near,
      statusKey: 'approaching',
      statusLabel: 'Mendekati batas',
      alertMessage: `Terpakai ${pct.toFixed(2).replace('.', ',')}%, sisa ${formatRupiahServer(remaining)}.`,
      suggestedAction: 'Jaga ritme belanja agar tidak lewat batas.',
    };
  }

  return {
    category,
    budgetId: budget.id,
    limitAmount: budget.limitAmount,
    spentAmount,
    remainingAmount: remaining,
    percentageUsed: pct,
    warnThreshold: warn,
    nearThreshold: near,
    statusKey: 'safe',
    statusLabel: 'Aman',
    alertMessage: null,
    suggestedAction: null,
  };
}

export function computeSavingsGoal(goal: SavingsGoal, today = new Date()): SavingsGoalComputed {
  const remainingAmount = Math.max(0, goal.targetAmount - goal.currentAmount);
  const progressPercentage =
    goal.targetAmount > 0
      ? Number(Math.min(100, (goal.currentAmount / goal.targetAmount) * 100).toFixed(2))
      : 0;

  const target = new Date(goal.targetDate);
  const diffMonthsRaw =
    (target.getFullYear() - today.getFullYear()) * 12 +
    (target.getMonth() - today.getMonth()) +
    (target.getDate() >= today.getDate() ? 0 : -1);
  const monthsRemaining = Math.max(1, diffMonthsRaw);
  const monthlyContributionTarget =
    remainingAmount === 0 ? 0 : Math.ceil(remainingAmount / monthsRemaining);

  return {
    ...goal,
    remainingAmount,
    progressPercentage,
    monthsRemaining,
    monthlyContributionTarget,
    isAchieved: remainingAmount === 0,
  };
}

export function computeHealthScore(params: {
  totalIncome: number;
  totalExpenses: number;
  wantTotal: number;
  needTotal: number;
  budgetStatuses: CategoryBudgetStatus[];
  totalBudgetStatus: CategoryBudgetStatus;
  goals: SavingsGoalComputed[];
  historical: HistoricalMonthPoint[];
  activeTxCount: number;
}): FinancialHealthScore {
  const disclaimer =
    'Catatan: Skor ini adalah evaluasi perilaku keuangan pribadi di aplikasi untuk membantu mengelola pengeluaran dan tabungan, bukan penilaian bank atau kredit resmi.';
  const methodology =
    'Skor PSS (Personal Spending Score) dihitung dari 5 dimensi utama (total bobot 100%): Disiplin Pengeluaran (25%), Kebutuhan vs Keinginan (20%), Pengelolaan Anggaran (20%), Efisiensi Investasi (20%), dan Kesadaran Finansial (15%). Setiap dimensi dinilai dari 0 hingga 100.';

  if (params.activeTxCount < 3 || params.totalExpenses === 0) {
    return {
      hasEnoughData: false,
      overallScore: null,
      label: 'Data belum cukup',
      dimensions: [],
      methodology,
      recommendations: [
        'Catat minimal 3 transaksi pengeluaran bulan ini agar sistem dapat mulai menghitung Skor Perilaku Keuangan (PSS).',
      ],
      disclaimer,
    };
  }

  // 1. Spending Discipline (SD) — 25%
  // Formula: SD = (I * 0.40) + (R * 0.20) + (P * 0.40)
  const classifiedTotal = params.needTotal + params.wantTotal;
  const wantShare = classifiedTotal > 0 ? params.wantTotal / classifiedTotal : 0.2;
  const I = wantShare <= 0.3 ? 90 : wantShare <= 0.5 ? 75 : 55; // Impulse control proxy
  const R = 85; // Record completeness
  const activeBudgets = [
    ...(params.totalBudgetStatus.statusKey !== 'unbudgeted' ? [params.totalBudgetStatus] : []),
    ...params.budgetStatuses.filter((b) => b.statusKey !== 'unbudgeted'),
  ];
  let P = 75;
  if (activeBudgets.length > 0) {
    const exceeded = activeBudgets.filter((b) => b.statusKey === 'exceeded').length;
    const near = activeBudgets.filter((b) => b.statusKey === 'near_limit').length;
    P = Math.max(30, 100 - exceeded * 35 - near * 15);
  }
  const sdScore = Math.max(0, Math.min(100, Math.round(I * 0.40 + R * 0.20 + P * 0.40)));

  // 2. Needs vs Wants (NW) — 20%
  // Formula: NW = (W * 0.40) + (N * 0.35) + (D * 0.25)
  const W = wantShare <= 0.25 ? 95 : wantShare <= 0.4 ? 80 : 60; // Wants control
  const N = params.needTotal > 0 ? 90 : 60; // Needs alignment
  const avgProgress = params.goals.length > 0
    ? params.goals.reduce((s, g) => s + g.progressPercentage, 0) / params.goals.length
    : 50;
  const D = Math.min(100, Math.max(40, Math.round(avgProgress))); // Ability to delay / savings consistency
  const nwScore = Math.max(0, Math.min(100, Math.round(W * 0.40 + N * 0.35 + D * 0.25)));

  // 3. Budget Management (BM) — 20%
  // Formula: BM = (B * 0.60) + (C * 0.40)
  let B = 80;
  if (activeBudgets.length > 0) {
    const exceeded = activeBudgets.filter((b) => b.statusKey === 'exceeded').length;
    B = Math.max(20, 100 - exceeded * 40);
  }
  const activeMonths = params.historical.filter((h) => h.expenses > 0);
  const C = activeMonths.length >= 2 ? 85 : 70;
  const bmScore = Math.max(0, Math.min(100, Math.round(B * 0.60 + C * 0.40)));

  // 4. Investment Efficiency (IE) — 20%
  // Formula: IE = (A * 0.50) + (C * 0.25) + (P * 0.25)
  const A = Math.min(100, Math.max(40, Math.round(avgProgress))); // Investment / savings allocation vs target
  const invConsistency = params.goals.length > 0 ? 85 : 60;
  const invPlanning = params.goals.length > 0 ? 90 : 50;
  const ieScore = Math.max(0, Math.min(100, Math.round(A * 0.50 + invConsistency * 0.25 + invPlanning * 0.25)));

  // 5. Spending Awareness (SA) — 15%
  // Formula: SA = (U * 0.35) + (E * 0.35) + (F * 0.30)
  const U = params.activeTxCount >= 5 ? 90 : 70; // Understanding patterns
  const E = activeMonths.length >= 2 ? 85 : 70; // Financial evaluation
  const F = params.goals.length > 0 ? 85 : 65; // Improvement action follow-through
  const saScore = Math.max(0, Math.min(100, Math.round(U * 0.35 + E * 0.35 + F * 0.30)));

  // Final PSS = (SD * 0.25) + (NW * 0.20) + (BM * 0.20) + (IE * 0.20) + (SA * 0.15)
  const overallScore = Math.max(0, Math.min(100, Math.round(
    sdScore * 0.25 + nwScore * 0.20 + bmScore * 0.20 + ieScore * 0.20 + saScore * 0.15
  )));

  const label =
    overallScore >= 90
      ? 'Sangat Baik'
      : overallScore >= 80
      ? 'Sangat Terkendali'
      : overallScore >= 70
      ? 'Baik'
      : overallScore >= 60
      ? 'Cukup'
      : 'Perlu Perbaikan';

  const dimensions: HealthScoreDimension[] = [
    {
      key: 'spending_discipline',
      label: 'Disiplin Pengeluaran (25%)',
      score: sdScore,
      maxScore: 100,
      explanation: `Kendali impuls dan kepatuhan rencana belanja bernilai ${sdScore}/100.`,
      rule: 'Dievaluasi dari kontrol belanja, kelengkapan catatan, dan kepatuhan anggaran.',
    },
    {
      key: 'needs_vs_wants',
      label: 'Kebutuhan vs Keinginan (20%)',
      score: nwScore,
      maxScore: 100,
      explanation: `Porsi belanja keinginan (jajan/hiburan) berada di kisaran ${(wantShare * 100).toFixed(1).replace('.', ',')}%.`,
      rule: 'Menilai keseimbangan belanja esensial dan non-esensial secara wajar.',
    },
    {
      key: 'budget_management',
      label: 'Pengelolaan Anggaran (20%)',
      score: bmScore,
      maxScore: 100,
      explanation: activeBudgets.length > 0 ? `${activeBudgets.length} anggaran aktif terpantau tertib.` : 'Belum ada anggaran khusus yang dibuat.',
      rule: 'Membandingkan pengeluaran aktual terhadap batas anggaran yang ditetapkan.',
    },
    {
      key: 'investment_efficiency',
      label: 'Efisiensi Investasi (20%)',
      score: ieScore,
      maxScore: 100,
      explanation: params.goals.length > 0 ? `Rata-rata progres target tabungan mencapai ${Math.round(avgProgress)}%.` : 'Belum ada target tabungan/investasi aktif.',
      rule: 'Menilai konsistensi alokasi dana masa depan dan pencapaian target.',
    },
    {
      key: 'spending_awareness',
      label: 'Kesadaran Finansial (15%)',
      score: saScore,
      maxScore: 100,
      explanation: 'Pemahaman pola transaksi dan evaluasi bulanan berjalan aktif.',
      rule: 'Mengukur pemahaman pola belanja dan tindak lanjut perbaikan kebiasaan.',
    },
  ];

  const recs: string[] = [];
  if (sdScore < 75) recs.push('Perketat kontrol belanja impulsif dan pastikan semua transaksi tercatat rapi.');
  if (nwScore < 75) recs.push('Batasi porsi pengeluaran keinginan (jajan/hiburan) agar lebih seimbang dengan kebutuhan pokok.');
  if (bmScore < 75) recs.push('Tinjau kembali kategori anggaran yang mendekati atau melewati batas.');
  if (ieScore < 75) recs.push('Tingkatkan konsistensi menyisihkan dana tabungan atau investasi secara berkala.');
  if (recs.length === 0) {
    recs.push('Pertahankan kebiasaan keuangan yang sudah sangat disiplin dan terarah ini!');
  }

  return {
    hasEnoughData: true,
    overallScore,
    label,
    dimensions,
    methodology,
    recommendations: recs,
    disclaimer,
  };
}

export function buildDashboardSummary(selectedMonthInput?: string): DashboardSummary {
  const today = new Date();
  const currentSystemMonth = formatMonthOffset(0, today);
  const selectedMonth = selectedMonthInput || currentSystemMonth;

  const allTransactions = listAllTransactions(true);
  const activeTransactions = allTransactions.filter((t) => t.status === 'active');
  const categories = listCategories();
  const categoryColorMap = new Map(categories.map((c) => [c.name, c.color]));

  const monthTransactions = activeTransactions.filter((t) => t.date.startsWith(selectedMonth));
  const settings: UserSettings = getUserSettings();
  const budgets = listBudgets(selectedMonth);
  const budgetMap = new Map(budgets.map((b) => [b.category, b]));
  const recurringOverrides = listRecurringOverrides();

  // Section 1: Overview
  const sums = sumNetExpenses(monthTransactions);
  const comparison = computeMonthlyComparison(activeTransactions, selectedMonth, today);
  const recurringItems = detectRecurringExpenses(activeTransactions, recurringOverrides);
  const forecast = computeMonthlyForecast(monthTransactions, recurringItems, selectedMonth, today);

  // Daily series & calendar
  const daysInMonth = getMonthDays(selectedMonth);
  const dailyExpenseMap = new Map<number, { expense: number; income: number; count: number }>();
  for (const tx of monthTransactions) {
    const dayNum = Number(tx.date.slice(8, 10));
    const cur = dailyExpenseMap.get(dayNum) ?? { expense: 0, income: 0, count: 0 };
    if (tx.type === 'expense') {
      cur.expense += tx.amount;
      cur.count += 1;
    } else if (tx.type === 'refund') {
      cur.expense = Math.max(0, cur.expense - tx.amount);
    } else if (tx.type === 'income') {
      cur.income += tx.amount;
    }
    dailyExpenseMap.set(dayNum, cur);
  }

  const maxDailyExpense = Math.max(
    1,
    ...Array.from(dailyExpenseMap.values()).map((d) => d.expense)
  );
  const dailySeries: DailySpendPoint[] = [];
  let highestDay: { date: string; amount: number } | null = null;
  let lowestDay: { date: string; amount: number } | null = null;

  const elapsedOrFull =
    selectedMonth === currentSystemMonth ? today.getDate() : daysInMonth;

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${selectedMonth}-${String(d).padStart(2, '0')}`;
    const rec = dailyExpenseMap.get(d) ?? { expense: 0, income: 0, count: 0 };
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (rec.expense > 0) {
      const ratio = rec.expense / maxDailyExpense;
      if (ratio >= 0.75) intensity = 4;
      else if (ratio >= 0.45) intensity = 3;
      else if (ratio >= 0.2) intensity = 2;
      else intensity = 1;

      if (d <= elapsedOrFull) {
        if (!highestDay || rec.expense > highestDay.amount) {
          highestDay = { date: dateStr, amount: rec.expense };
        }
        if (!lowestDay || rec.expense < lowestDay.amount) {
          lowestDay = { date: dateStr, amount: rec.expense };
        }
      }
    }
    dailySeries.push({
      date: dateStr,
      day: d,
      expense: rec.expense,
      income: rec.income,
      transactionCount: rec.count,
      intensity,
    });
  }

  const dailyAverage = elapsedOrFull > 0 ? Math.round(sums.netTotal / elapsedOrFull) : 0;
  const totalBudgetObj = budgetMap.get('__TOTAL__') ?? null;
  const budgetRemaining = totalBudgetObj ? totalBudgetObj.limitAmount - sums.netTotal : null;
  const budgetUsedPct =
    totalBudgetObj && totalBudgetObj.limitAmount > 0
      ? Number(((sums.netTotal / totalBudgetObj.limitAmount) * 100).toFixed(2))
      : null;
  const netCashFlow = sums.incomeTotal - sums.netTotal;

  // Section 2: Spending Analysis
  const catMap = sumCategoryExpenses(monthTransactions);
  const categorySummaries: CategorySummary[] = Array.from(catMap.entries())
    .map(([cat, val]) => ({
      category: cat,
      color: categoryColorMap.get(cat) ?? '#64748B',
      totalSpent: val.net,
      percentage:
        sums.netTotal > 0 ? Number(((val.net / sums.netTotal) * 100).toFixed(2)) : 0,
      transactionCount: val.count,
    }))
    .filter((c) => c.totalSpent > 0 || c.transactionCount > 0)
    .sort((a, b) => b.totalSpent - a.totalSpent);

  const monthExpensesOnly = monthTransactions.filter((t) => t.type === 'expense');
  const top5Largest = [...monthExpensesOnly]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const merchantMap = new Map<
    string,
    { display: string; count: number; total: number; catCounts: Map<string, number> }
  >();
  for (const tx of monthExpensesOnly) {
    const key = normalizeMerchantKey(tx.merchant);
    const cur = merchantMap.get(key) ?? {
      display: tx.merchant,
      count: 0,
      total: 0,
      catCounts: new Map(),
    };
    cur.count += 1;
    cur.total += tx.amount;
    cur.catCounts.set(tx.category, (cur.catCounts.get(tx.category) ?? 0) + 1);
    merchantMap.set(key, cur);
  }

  const merchantList: MerchantStat[] = Array.from(merchantMap.values()).map((m) => {
    const topCategory =
      Array.from(m.catCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Lainnya';
    return {
      merchant: m.display,
      count: m.count,
      totalSpent: m.total,
      averageSpent: Math.round(m.total / m.count),
      topCategory,
    };
  });

  const frequentMerchants = [...merchantList]
    .sort((a, b) => b.count - a.count || b.totalSpent - a.totalSpent)
    .slice(0, 6);
  const highestSpendMerchants = [...merchantList]
    .sort((a, b) => b.totalSpent - a.totalSpent)
    .slice(0, 6);

  // Section 3: Needs vs Wants
  let needTotal = 0;
  let wantTotal = 0;
  let unclassifiedTotal = 0;
  const unclassifiedTransactions: Transaction[] = [];
  const flexibleTransactions: Transaction[] = [];

  for (const tx of monthExpensesOnly) {
    if (tx.nature === 'need') needTotal += tx.amount;
    else if (tx.nature === 'want') wantTotal += tx.amount;
    else {
      unclassifiedTotal += tx.amount;
      unclassifiedTransactions.push(tx);
    }
    if (isFlexibleTransaction(tx)) {
      flexibleTransactions.push(tx);
    }
  }

  const nvwBase = needTotal + wantTotal + unclassifiedTotal;
  const flexibleTotal = flexibleTransactions.reduce((s, t) => s + t.amount, 0);

  // Section 4: Insights & Recommendations
  const prevMonth = getPreviousMonthStr(selectedMonth);
  const prevElapsedTxs = activeTransactions.filter(
    (t) =>
      t.date.startsWith(prevMonth) &&
      Number(t.date.slice(8, 10)) <= comparison.previousElapsedDays
  );
  const curElapsedTxs = activeTransactions.filter(
    (t) =>
      t.date.startsWith(selectedMonth) &&
      Number(t.date.slice(8, 10)) <= comparison.elapsedDays
  );
  const curCatElapsed = sumCategoryExpenses(curElapsedTxs);
  const prevCatElapsed = sumCategoryExpenses(prevElapsedTxs);

  const topIncreases: CategoryIncreaseItem[] = Array.from(curCatElapsed.entries())
    .map(([cat, curVal]) => {
      const prevVal = prevCatElapsed.get(cat)?.net ?? 0;
      const diff = curVal.net - prevVal;
      const pct = prevVal > 0 ? Number(((diff / prevVal) * 100).toFixed(2)) : null;
      const note =
        prevVal === 0
          ? 'Bulan lalu belum ada pengeluaran di kategori ini, sehingga persentase perbandingan belum bermakna.'
          : `${cat} naik ${formatRupiahServer(diff)} dibanding periode yang sama bulan lalu.`;
      return {
        category: cat,
        currentSpent: curVal.net,
        previousSpent: prevVal,
        difference: diff,
        percentageChange: pct,
        note,
      };
    })
    .filter((item) => item.difference > 0)
    .sort((a, b) => b.difference - a.difference)
    .slice(0, 3);

  const habits: HabitObservation[] = [];
  const coffeeTxs = monthExpensesOnly.filter((t) =>
    `${t.merchant} ${t.subcategory} ${t.description}`.toLowerCase().includes('kopi')
  );
  if (coffeeTxs.length >= 2) {
    const coffeeTotal = coffeeTxs.reduce((s, t) => s + t.amount, 0);
    habits.push({
      id: 'hab-coffee',
      title: `Kebiasaan beli kopi ${coffeeTxs.length} kali bulan ini`,
      detail: `Transaksi kopi kecil yang berulang sudah terkumpul menjadi ${formatRupiahServer(coffeeTotal)} bulan ini.`,
      category: 'Makan & Minum',
      metricValue: coffeeTotal,
      type: 'habit',
    });
  }

  const deliveryTxs = monthExpensesOnly.filter((t) => {
    const hay = `${t.merchant} ${t.subcategory} ${t.description}`.toLowerCase();
    return hay.includes('gofood') || hay.includes('grabfood') || hay.includes('pesan antar');
  });
  if (deliveryTxs.length >= 2) {
    const delivTotal = deliveryTxs.reduce((s, t) => s + t.amount, 0);
    habits.push({
      id: 'hab-delivery',
      title: `Pesan antar makanan ${deliveryTxs.length} kali`,
      detail: `Pengeluaran pesan antar makanan mencapai ${formatRupiahServer(delivTotal)} bulan ini.`,
      category: 'Makan & Minum',
      metricValue: delivTotal,
      type: 'habit',
    });
  }

  const smallFrequent = monthExpensesOnly.filter((t) => t.amount <= 50000);
  if (smallFrequent.length >= 4) {
    const smallSum = smallFrequent.reduce((s, t) => s + t.amount, 0);
    habits.push({
      id: 'hab-small',
      title: `${smallFrequent.length} transaksi nominal kecil (≤ Rp 50.000)`,
      detail: `Pengeluaran kecil harian terakumulasi menjadi ${formatRupiahServer(smallSum)} dari total pengeluaran bulan ini.`,
      category: 'Makan & Minum',
      metricValue: smallSum,
      type: 'habit',
    });
  }

  const onlineShopInc = topIncreases.find((i) => i.category === 'Belanja Online');
  if (onlineShopInc) {
    habits.push({
      id: 'hab-online',
      title: 'Belanja Online meningkat dibanding bulan lalu',
      detail: `Total Belanja Online periode ini ${formatRupiahServer(onlineShopInc.currentSpent)}, naik ${formatRupiahServer(onlineShopInc.difference)} dibanding periode setara bulan lalu.`,
      category: 'Belanja Online',
      metricValue: onlineShopInc.difference,
      type: 'spike',
    });
  }

  const activeRecurring = recurringItems.filter((r) => r.status !== 'rejected');
  const totalRecurringMonthly = activeRecurring.reduce((s, r) => s + r.estimatedMonthly, 0);
  const recurringSharePct =
    sums.netTotal > 0 ? Number(Math.min(100, (totalRecurringMonthly / sums.netTotal) * 100).toFixed(2)) : 0;

  const recommendations: ActionableRecommendation[] = [];
  if (topIncreases.length > 0) {
    const top = topIncreases[0];
    const saveEst = Math.round(top.currentSpent * 0.2);
    recommendations.push({
      id: 'rec-top-inc',
      observation: `${top.category} meningkat ${formatRupiahServer(top.difference)} dibanding periode yang sama bulan lalu.`,
      explanation: `Total pengeluaran kategori ini mencapai ${formatRupiahServer(top.currentSpent)} dalam ${comparison.elapsedDays} hari berjalan.`,
      recommendation: `Kurangi frekuensi transaksi non-mendesak di kategori ${top.category} sekitar 20% hingga akhir bulan.`,
      potentialSavingsMonthly: saveEst,
      category: top.category,
      actionLabel: 'Lihat transaksi',
      actionTarget: `category:${top.category}`,
    });
  }

  if (deliveryTxs.length >= 2) {
    const delivTotal = deliveryTxs.reduce((s, t) => s + t.amount, 0);
    const saveEst = Math.round(delivTotal * 0.4);
    recommendations.push({
      id: 'rec-delivery',
      observation: `Pengeluaran pesan antar makanan tercatat ${deliveryTxs.length} kali sebesar ${formatRupiahServer(delivTotal)}.`,
      explanation: 'Biaya ongkir dan harga menu pesan antar membuat biaya makan per porsi lebih tinggi dibanding masak atau beli langsung.',
      recommendation: 'Kurangi pesan antar makanan sebanyak 2 kali per minggu atau siapkan bekal sederhana.',
      potentialSavingsMonthly: saveEst,
      category: 'Makan & Minum',
      actionLabel: 'Lihat cara menghemat',
      actionTarget: 'tab:budgets',
    });
  }

  if (coffeeTxs.length >= 2) {
    const coffeeTotal = coffeeTxs.reduce((s, t) => s + t.amount, 0);
    const saveEst = Math.round(coffeeTotal * 0.5);
    recommendations.push({
      id: 'rec-coffee',
      observation: `Pembelian kopi tercatat ${coffeeTxs.length} kali dengan total ${formatRupiahServer(coffeeTotal)}.`,
      explanation: 'Pembelian kopi di luar secara rutin di hari kerja menjadi pengeluaran fleksibel yang mudah terlewat.',
      recommendation: 'Kurangi beli kopi di luar menjadi separuhnya dengan menyeduh kopi sendiri 2–3 hari seminggu.',
      potentialSavingsMonthly: saveEst,
      category: 'Makan & Minum',
      actionLabel: 'Periksa pengeluaran berulang',
      actionTarget: 'section:recurring',
    });
  }

  // Section 5: Budgets
  const totalBudgetStatus = computeBudgetStatus(
    '__TOTAL__',
    sums.netTotal,
    totalBudgetObj ?? undefined,
    settings.defaultWarnThreshold,
    settings.defaultNearThreshold
  );

  const categoryBudgets: CategoryBudgetStatus[] = categories.map((cat) => {
    const spent = catMap.get(cat.name)?.net ?? 0;
    const b = budgetMap.get(cat.name);
    return computeBudgetStatus(
      cat.name,
      spent,
      b,
      settings.defaultWarnThreshold,
      settings.defaultNearThreshold
    );
  });

  const alerts = [totalBudgetStatus, ...categoryBudgets].filter(
    (b) => b.statusKey === 'approaching' || b.statusKey === 'near_limit' || b.statusKey === 'exceeded'
  );

  // Section 6: Data Quality
  const duplicateIds = findPotentialDuplicateIds(allTransactions);
  const unclassifiedAllCount = activeTransactions.filter((t) => t.nature === 'unclassified').length;
  const lowConfidenceCount = activeTransactions.filter((t) => t.confidence < 0.7).length;

  // Goals & Historical & Health Score
  const goals = listSavingsGoals().map((g) => computeSavingsGoal(g, today));

  const historical: HistoricalMonthPoint[] = [];
  for (let offset = -11; offset <= 0; offset++) {
    const m = formatMonthOffset(offset, today);
    const mTxs = activeTransactions.filter((t) => t.date.startsWith(m));
    const mSum = sumNetExpenses(mTxs);
    const mCat = sumCategoryExpenses(mTxs);
    const catTotals: Record<string, number> = {};
    for (const [k, v] of mCat.entries()) catTotals[k] = v.net;
    const mBudgets = listBudgets(m);
    const mTotalBudget = mBudgets.find((b) => b.category === '__TOTAL__')?.limitAmount ?? null;
    historical.push({
      month: m,
      label: getMonthShortLabel(m),
      income: mSum.incomeTotal,
      expenses: mSum.netTotal,
      netCashFlow: mSum.incomeTotal - mSum.netTotal,
      recurringEstimated: totalRecurringMonthly,
      budgetTotal: mTotalBudget,
      budgetUsedPct:
        mTotalBudget && mTotalBudget > 0
          ? Number(((mSum.netTotal / mTotalBudget) * 100).toFixed(2))
          : null,
      categoryTotals: catTotals,
    });
  }

  const healthScore = computeHealthScore({
    totalIncome: sums.incomeTotal,
    totalExpenses: sums.netTotal,
    wantTotal,
    needTotal,
    budgetStatuses: categoryBudgets,
    totalBudgetStatus,
    goals,
    historical,
    activeTxCount: monthTransactions.length,
  });

  return {
    selectedMonth,
    overview: {
      totalExpenses: sums.netTotal,
      totalIncome: sums.incomeTotal,
      netCashFlow,
      cashFlowStatus: netCashFlow > 0 ? 'positive' : netCashFlow < 0 ? 'negative' : 'neutral',
      comparison,
      forecast,
      dailyAverage,
      highestDay,
      lowestDay,
      activeExpenseDays: Array.from(dailyExpenseMap.values()).filter((d) => d.expense > 0).length,
      totalBudget: totalBudgetObj,
      budgetUsed: sums.netTotal,
      budgetRemaining,
      budgetUsedPct,
      transferExcludedTotal: sums.transferTotal,
      refundAdjustedTotal: sums.refundTotal,
    },
    spendingAnalysis: {
      categories: categorySummaries,
      top5Largest,
      frequentMerchants,
      highestSpendMerchants,
      dailySeries,
    },
    needsVsWants: {
      needTotal,
      wantTotal,
      unclassifiedTotal,
      needPct: nvwBase > 0 ? Number(((needTotal / nvwBase) * 100).toFixed(2)) : 0,
      wantPct: nvwBase > 0 ? Number(((wantTotal / nvwBase) * 100).toFixed(2)) : 0,
      unclassifiedPct: nvwBase > 0 ? Number(((unclassifiedTotal / nvwBase) * 100).toFixed(2)) : 0,
      unclassifiedTransactions,
      flexibleTotal,
      flexibleTransactions,
    },
    insights: {
      topIncreases,
      habits,
      recurringItems,
      totalRecurringMonthly,
      recurringSharePct,
      recommendations,
    },
    budgetManagement: {
      totalBudgetStatus,
      categoryBudgets,
      alerts,
    },
    dataQuality: {
      settings,
      totalRecorded: allTransactions.length,
      activeCount: activeTransactions.length,
      unclassifiedCount: unclassifiedAllCount,
      reviewNeededCount: unclassifiedAllCount + lowConfidenceCount,
      potentialDuplicateCount: duplicateIds.size,
      cancelledCount: allTransactions.filter((t) => t.status === 'cancelled').length,
      deletedCount: allTransactions.filter((t) => t.status === 'deleted').length,
      importHistory: listImportHistory(15),
      recentCorrections: listAuditLogs(25),
    },
    goals,
    healthScore,
    historical,
  };
}
