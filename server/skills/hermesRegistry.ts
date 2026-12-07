import {
  buildDashboardSummary,
  detectRecurringExpenses,
} from '../calculationEngine.ts';
import {
  listAllTransactions,
  listRecurringOverrides,
  listSavingsGoals,
  upsertBudget,
} from '../db.ts';
import { categorizeTransactionDeterministic } from './transactionCategorizer.ts';
import { validateImportRows } from './dataValidator.ts';
import { askFinancialAssistant } from './financialAssistant.ts';

export interface HermesSkillSpec {
  id: string;
  name: string;
  responsibility: string;
  permissions: 'read-only' | 'read-write-validated';
}

export const HERMES_AGENT_SKILLS: HermesSkillSpec[] = [
  {
    id: 'transaction-parser',
    name: 'Transaction Parser',
    responsibility: 'Mengurai baris CSV/Excel dan menormalisasi format tanggal serta nominal Rupiah.',
    permissions: 'read-only',
  },
  {
    id: 'transaction-categorizer',
    name: 'Transaction Categorizer',
    responsibility: 'Menyarankan kategori dan sifat (Kebutuhan/Keinginan) tanpa menimpa koreksi pengguna.',
    permissions: 'read-only',
  },
  {
    id: 'financial-calculator',
    name: 'Financial Calculator',
    responsibility: 'Menghitung total pengeluaran, rata-rata harian, dan perbandingan setara antar bulan.',
    permissions: 'read-only',
  },
  {
    id: 'spending-analyst',
    name: 'Spending Analyst',
    responsibility: 'Menganalisis distribusi kategori, 5 transaksi terbesar, merchant tersering, dan kebiasaan belanja.',
    permissions: 'read-only',
  },
  {
    id: 'budget-manager',
    name: 'Budget Manager',
    responsibility: 'Mengelola batas anggaran bulanan, status peringatan, dan simulasi penghematan.',
    permissions: 'read-write-validated',
  },
  {
    id: 'recurring-detector',
    name: 'Recurring Expense Detector',
    responsibility: 'Mendeteksi pola pengeluaran berulang harian, mingguan, atau bulanan untuk dikonfirmasi pengguna.',
    permissions: 'read-only',
  },
  {
    id: 'anomaly-detector',
    name: 'Anomaly Detector',
    responsibility: 'Mendeteksi lonjakan kategori dan transaksi di luar pola rutin.',
    permissions: 'read-only',
  },
  {
    id: 'recommendation-engine',
    name: 'Financial Recommendation Engine',
    responsibility: 'Menyusun rekomendasi hemat berbasis data dengan 4 elemen: pengamatan, penjelasan, saran, potensi hemat.',
    permissions: 'read-only',
  },
  {
    id: 'data-validator',
    name: 'Data Validator',
    responsibility: 'Memvalidasi integritas data impor dan mendeteksi potensi duplikasi sebelum penyimpanan.',
    permissions: 'read-only',
  },
  {
    id: 'dashboard-manager',
    name: 'Dashboard Manager',
    responsibility: 'Menyediakan ringkasan terpadu seluruh 6 bagian utama dasbor untuk periode terpilih.',
    permissions: 'read-only',
  },
  {
    id: 'savings-goal-manager',
    name: 'Savings Goal Manager',
    responsibility: 'Menghitung progres dan target setoran bulanan untuk setiap tujuan tabungan.',
    permissions: 'read-only',
  },
  {
    id: 'financial-assistant',
    name: 'Financial Assistant',
    responsibility: 'Menjawab pertanyaan bahasa Indonesia berdasarkan data nyata dan hasil mesin hitung.',
    permissions: 'read-only',
  },
];

export const hermesSkillHandlers = {
  categorize: categorizeTransactionDeterministic,
  validateImport: validateImportRows,
  getSummary: buildDashboardSummary,
  detectRecurring: () =>
    detectRecurringExpenses(
      listAllTransactions(false).filter((t) => t.status === 'active'),
      listRecurringOverrides()
    ),
  listGoals: listSavingsGoals,
  setBudget: upsertBudget,
  askAssistant: askFinancialAssistant,
};
