export type TransactionType = 'income' | 'expense' | 'transfer' | 'refund';
export type TransactionNature = 'need' | 'want' | 'unclassified';
export type PaymentMethod = 'Tunai' | 'Transfer Bank' | 'Dompet Digital' | 'Kartu Debit/Kredit';
export type TransactionSource = 'manual' | 'imported';
export type TransactionStatus = 'active' | 'cancelled' | 'deleted';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  merchant: string;
  amount: number;
  type: TransactionType;
  category: string;
  subcategory: string;
  nature: TransactionNature;
  description: string;
  paymentMethod: PaymentMethod;
  account: string;
  source: TransactionSource;
  confidence: number;
  status: TransactionStatus;
  refundOfId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Budget {
  id: string;
  month: string; // YYYY-MM
  category: string; // '__TOTAL__' or category name
  limitAmount: number;
  warnThreshold: number;
  nearThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string; // YYYY-MM-DD
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringOverride {
  id: string;
  merchantKey: string;
  merchantDisplay: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  averageAmount: number;
  status: 'detected' | 'confirmed' | 'rejected';
  updatedAt: string;
}

export interface ImportHistoryRecord {
  id: string;
  filename: string;
  format: 'csv' | 'xlsx';
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  invalidRows: number;
  status: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  actor: string;
  action: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  summary: string;
  createdAt: string;
}

export interface UserSettings {
  lastUpdatedAt: string;
  updateStatus: 'Data terbaru' | 'Data sedang diperbarui' | 'Data sudah lama, minta diperbarui' | 'Pembaruan gagal';
  onboardingCompleted: boolean;
  defaultWarnThreshold: number;
  defaultNearThreshold: number;
  theme: 'light' | 'dark';
}

export interface CategorySummary {
  category: string;
  color: string;
  totalSpent: number;
  percentage: number;
  transactionCount: number;
}

export interface MonthlyComparison {
  currentMonth: string;
  previousMonth: string;
  elapsedDays: number;
  previousElapsedDays: number;
  isCompleteMonth: boolean;
  currentSpent: number;
  previousSpent: number;
  difference: number;
  percentageChange: number | null;
  direction: 'up' | 'down' | 'same';
  comparisonLabel: string;
}

export interface MonthlyForecast {
  hasEnoughData: boolean;
  estimatedTotal: number | null;
  currentSpent: number;
  elapsedDays: number;
  totalDaysInMonth: number;
  remainingDays: number;
  recurringRemainingEstimate: number;
  explanation: string;
  disclaimer: string;
}

export interface CategoryBudgetStatus {
  category: string;
  budgetId: string | null;
  limitAmount: number | null;
  spentAmount: number;
  remainingAmount: number | null;
  percentageUsed: number | null;
  warnThreshold: number;
  nearThreshold: number;
  statusKey: 'unbudgeted' | 'safe' | 'approaching' | 'near_limit' | 'exceeded';
  statusLabel: string;
  alertMessage: string | null;
  suggestedAction: string | null;
}

export interface CategoryIncreaseItem {
  category: string;
  currentSpent: number;
  previousSpent: number;
  difference: number;
  percentageChange: number | null;
  note: string;
}

export interface HabitObservation {
  id: string;
  title: string;
  detail: string;
  category: string;
  metricValue: number;
  type: 'habit' | 'spike' | 'merchant';
}

export interface ActionableRecommendation {
  id: string;
  observation: string;
  explanation: string;
  recommendation: string;
  potentialSavingsMonthly: number;
  category: string;
  actionLabel: string;
  actionTarget: string;
}

export interface RecurringItem {
  id: string;
  merchantKey: string;
  merchant: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  frequencyLabel: string;
  occurrences: number;
  averageAmount: number;
  estimatedMonthly: number;
  estimatedAnnual: number;
  lastDate: string;
  status: 'detected' | 'confirmed' | 'rejected';
}

export interface MerchantStat {
  merchant: string;
  count: number;
  totalSpent: number;
  averageSpent: number;
  topCategory: string;
}

export interface DailySpendPoint {
  date: string;
  day: number;
  expense: number;
  income: number;
  transactionCount: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface SavingsGoalComputed extends SavingsGoal {
  remainingAmount: number;
  progressPercentage: number;
  monthsRemaining: number;
  monthlyContributionTarget: number;
  isAchieved: boolean;
}

export interface HealthScoreDimension {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  explanation: string;
  rule?: string;
}

export interface FinancialHealthScore {
  hasEnoughData: boolean;
  overallScore: number | null;
  label: string;
  dimensions: HealthScoreDimension[];
  methodology: string;
  recommendations: string[];
  disclaimer: string;
}

export interface HistoricalMonthPoint {
  month: string;
  label: string;
  income: number;
  expenses: number;
  netCashFlow: number;
  recurringEstimated: number;
  budgetTotal: number | null;
  budgetUsedPct: number | null;
  categoryTotals: Record<string, number>;
}

export interface DashboardSummary {
  selectedMonth: string;
  overview: {
    totalExpenses: number;
    totalIncome: number;
    netCashFlow: number;
    cashFlowStatus: 'positive' | 'negative' | 'neutral';
    comparison: MonthlyComparison;
    forecast: MonthlyForecast;
    dailyAverage: number;
    highestDay: { date: string; amount: number } | null;
    lowestDay: { date: string; amount: number } | null;
    activeExpenseDays: number;
    totalBudget: Budget | null;
    budgetUsed: number;
    budgetRemaining: number | null;
    budgetUsedPct: number | null;
    transferExcludedTotal: number;
    refundAdjustedTotal: number;
  };
  spendingAnalysis: {
    categories: CategorySummary[];
    top5Largest: Transaction[];
    frequentMerchants: MerchantStat[];
    highestSpendMerchants: MerchantStat[];
    dailySeries: DailySpendPoint[];
  };
  needsVsWants: {
    needTotal: number;
    wantTotal: number;
    unclassifiedTotal: number;
    needPct: number;
    wantPct: number;
    unclassifiedPct: number;
    unclassifiedTransactions: Transaction[];
    flexibleTotal: number;
    flexibleTransactions: Transaction[];
  };
  insights: {
    topIncreases: CategoryIncreaseItem[];
    habits: HabitObservation[];
    recurringItems: RecurringItem[];
    totalRecurringMonthly: number;
    recurringSharePct: number;
    recommendations: ActionableRecommendation[];
  };
  budgetManagement: {
    totalBudgetStatus: CategoryBudgetStatus;
    categoryBudgets: CategoryBudgetStatus[];
    alerts: CategoryBudgetStatus[];
  };
  dataQuality: {
    settings: UserSettings;
    totalRecorded: number;
    activeCount: number;
    unclassifiedCount: number;
    reviewNeededCount: number;
    potentialDuplicateCount: number;
    cancelledCount: number;
    deletedCount: number;
    importHistory: ImportHistoryRecord[];
    recentCorrections: AuditLog[];
  };
  goals: SavingsGoalComputed[];
  healthScore: FinancialHealthScore;
  historical: HistoricalMonthPoint[];
}
