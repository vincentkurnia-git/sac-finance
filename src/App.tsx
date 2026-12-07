import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Database,
  LayoutDashboard,
  ListOrdered,
  Moon,
  PiggyBank,
  Plus,
  RefreshCw,
  Sun,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {
  Category,
  DashboardSummary,
  Transaction,
  TransactionNature,
} from './types/finance';
import { EMPTY_FILTERS, SpendingSection, CategoryManagerModal, type GlobalFilterState } from './components/SpendingSection';
import { OverviewSection } from './components/OverviewSection';
import { NeedsWantsSection } from './components/NeedsWantsSection';
import { BudgetsSection } from './components/BudgetsSection';
import { DataQualitySection } from './components/DataQualitySection';
import {
  ImportModal,
  TransactionFormModal,
  TransactionsWorkspace,
} from './components/TransactionsWorkspace';
import { GoalsAndAnalysisSection } from './components/GoalsAndAnalysisSection';
import { MonthlyExpenseBarChart } from './components/Charts';
import { getAvailableMonths } from './utils/format';

type NavTab = 'overview' | 'transactions' | 'budgets' | 'goals' | 'data';

export default function App() {
  const availableMonths = getAvailableMonths(12);
  const [selectedMonth, setSelectedMonth] = useState<string>(availableMonths[0].value);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [filters, setFilters] = useState<GlobalFilterState>(EMPTY_FILTERS);

  // Modals
  const [editingTx, setEditingTx] = useState<Transaction | null | 'new'>(null);
  const [showImport, setShowImport] = useState(false);
  const [showCatManager, setShowCatManager] = useState(false);
  const [showUpdateMenu, setShowUpdateMenu] = useState(false);

  const loadDashboard = useCallback(async (month: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/dashboard?month=${encodeURIComponent(month)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memuat data keuangan.');
      setSummary(json.summary);
      setCategories(json.categories);
      setTransactions(json.transactions);
      const serverTheme = json.summary?.dataQuality?.settings?.theme === 'dark' ? 'dark' : 'light';
      setTheme(serverTheme);
      document.documentElement.classList.toggle('dark', serverTheme === 'dark');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan memuat dasbor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(selectedMonth);
  }, [selectedMonth, loadDashboard]);

  const toggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: next }),
    }).catch(() => {});
  };

  const handleSaveTransaction = async (payload: {
    id?: string;
    date: string;
    time: string;
    merchant: string;
    amount: number;
    type: Transaction['type'];
    category: string;
    subcategory: string;
    nature: TransactionNature;
    description: string;
    paymentMethod: Transaction['paymentMethod'];
    account: string;
    status: Transaction['status'];
  }) => {
    const url = payload.id ? `/api/transactions/${payload.id}` : '/api/transactions';
    const method = payload.id ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Gagal menyimpan transaksi.');
    await loadDashboard(selectedMonth);
  };

  const handleUpdateNature = async (txId: string, nature: TransactionNature) => {
    await fetch(`/api/transactions/${txId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nature }),
    });
    await loadDashboard(selectedMonth);
  };

  const handleDeleteTx = async (id: string) => {
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
    await loadDashboard(selectedMonth);
  };

  const handleRestoreTx = async (id: string) => {
    await fetch(`/api/transactions/${id}/restore`, { method: 'POST' });
    await loadDashboard(selectedMonth);
  };

  const handleBatchNature = async (ids: string[], nature: TransactionNature) => {
    await fetch('/api/transactions/batch-update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids, patch: { nature } }),
    });
    await loadDashboard(selectedMonth);
  };


  const handleExportCsv = () => {
    const active = transactions.filter((t) => t.status !== 'deleted');
    const header = 'id,tanggal,jam,merchant,nominal,jenis,kategori,subkategori,sifat,metode,rekening,catatan';
    const lines = active.map((t) =>
      [
        t.id,
        t.date,
        t.time,
        `"${t.merchant.replace(/"/g, '""')}"`,
        t.amount,
        t.type,
        `"${t.category.replace(/"/g, '""')}"`,
        `"${t.subcategory.replace(/"/g, '""')}"`,
        t.nature,
        `"${t.paymentMethod}"`,
        `"${t.account.replace(/"/g, '""')}"`,
        `"${t.description.replace(/"/g, '""')}"`,
      ].join(',')
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sac-kasflow-transaksi-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: 'Ringkasan Utama', shortLabel: 'Ringkasan', icon: LayoutDashboard },
    { id: 'transactions', label: 'Semua Transaksi', shortLabel: 'Transaksi', icon: ListOrdered },
    { id: 'budgets', label: 'Anggaran & Hemat', shortLabel: 'Anggaran', icon: Wallet },
    { id: 'goals', label: 'Tabungan & Tren', shortLabel: 'Tabungan', icon: PiggyBank },
    { id: 'data', label: 'Kualitas Data', shortLabel: 'Data', icon: Database },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row overflow-x-hidden bg-[#F8FAFC] dark:bg-[#0B1120] text-[#1E293B] dark:text-slate-100">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-52 md:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] sticky top-0 h-screen">
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <span className="text-base font-bold tracking-tight text-[#1E293B] dark:text-white font-display">
            SAC Kasflow
          </span>
        </div>

        <nav className="flex-1 p-2 space-y-0.5" aria-label="Navigasi utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors text-left ${
                  active
                    ? 'bg-blue-50 dark:bg-blue-950/50 text-[#2563EB] dark:text-blue-400'
                    : 'text-[#64748B] dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-[#1E293B] dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#64748B] dark:text-slate-400 hover:text-[#1E293B] dark:hover:text-white rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-6">
        {/* Top Bar Contract: Context title — Month selector — Single Primary CTA */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="md:hidden text-base font-bold text-[#1E293B] dark:text-white font-display whitespace-nowrap">
              SAC Kasflow
            </span>
            <span className="hidden md:inline text-xs font-medium text-[#64748B] dark:text-slate-400 truncate">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Pilih bulan laporan"
              className="h-8 px-2.5 py-1 text-xs leading-normal bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#1E293B] dark:text-slate-100"
            >
              {availableMonths.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Ubah tema terang atau gelap"
              className="md:hidden p-1.5 border border-slate-200 dark:border-slate-700 rounded-lg text-[#64748B] dark:text-slate-300"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowUpdateMenu(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Perbarui Data
            </button>
          </div>
        </header>

        {/* Main Container */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-3 sm:px-5 py-3 space-y-4">
          {error && (
            <div className="p-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 text-xs text-[#DC2626] dark:text-red-400">
              {error}
            </div>
          )}

          {loading && !summary ? (
            <div className="space-y-3">
              <div className="h-28 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
              <div className="h-52 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
            </div>
          ) : summary ? (
            <>
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  {/* Monthly Expense Comparison Bar Chart at the very top */}
                  {summary.historical.length > 0 && (
                    <MonthlyExpenseBarChart
                      points={summary.historical}
                      selectedMonth={selectedMonth}
                      onSelectMonth={setSelectedMonth}
                    />
                  )}

                  {/* SECTION 1: Monthly Overview */}
                  <OverviewSection
                    summary={summary}
                    onNavigateBudgets={() => setActiveTab('budgets')}
                    onOpenAddTransaction={() => setEditingTx('new')}
                  />

                  {/* Quick Summary Strip for Mobile / 30-second Navigation */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('budgets')}
                      className="px-3.5 py-2.5 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl text-left hover:border-[#2563EB] transition-colors"
                    >
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400">Anggaran &amp; Simulasi</div>
                      <div className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white mt-0.5">
                        {summary.budgetManagement.alerts.length > 0
                          ? `${summary.budgetManagement.alerts.length} kategori perlu perhatian`
                          : 'Semua anggaran masih aman'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('goals')}
                      className="px-3.5 py-2.5 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl text-left hover:border-[#2563EB] transition-colors"
                    >
                      <div className="text-[11px] text-[#64748B] dark:text-slate-400">Kesehatan Keuangan</div>
                      <div className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white mt-0.5">
                        {summary.healthScore.hasEnoughData
                          ? `Skor ${summary.healthScore.overallScore}/100 · ${summary.healthScore.label}`
                          : 'Data belum cukup'}
                      </div>
                    </button>
                  </div>

                  {/* SECTION 2: Spending Analysis */}
                  <SpendingSection
                    summary={summary}
                    transactions={transactions}
                    categories={categories}
                    filters={filters}
                    onChangeFilters={setFilters}
                    onEditTransaction={(tx) => setEditingTx(tx)}
                    onManageCategories={() => setShowCatManager(true)}
                  />

                  {/* SECTION 3: Needs vs Wants */}
                  <NeedsWantsSection
                    summary={summary}
                    onUpdateNature={handleUpdateNature}
                  />
                </div>
              )}

              {activeTab === 'transactions' && (
                <TransactionsWorkspace
                  transactions={transactions}
                  categories={categories}
                  selectedMonth={selectedMonth}
                  onOpenCreate={() => setEditingTx('new')}
                  onOpenImport={() => setShowImport(true)}
                  onEdit={(tx) => setEditingTx(tx)}
                  onDelete={handleDeleteTx}
                  onRestore={handleRestoreTx}
                  onBatchNature={handleBatchNature}
                />
              )}

              {activeTab === 'budgets' && (
                <BudgetsSection
                  summary={summary}
                  onSaveBudget={async (input) => {
                    await fetch('/api/budgets', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(input),
                    });
                    await loadDashboard(selectedMonth);
                  }}
                  onDeleteBudget={async (id) => {
                    await fetch(`/api/budgets/${id}`, { method: 'DELETE' });
                    await loadDashboard(selectedMonth);
                  }}
                  onCopyPreviousMonth={async () => {
                    const [y, m] = selectedMonth.split('-').map(Number);
                    const prev = new Date(y, m - 2, 1);
                    const sourceMonth = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
                    await fetch('/api/budgets/copy', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ targetMonth: selectedMonth, sourceMonth }),
                    });
                    await loadDashboard(selectedMonth);
                  }}
                />
              )}

              {activeTab === 'goals' && (
                <GoalsAndAnalysisSection
                  summary={summary}
                  onCreateGoal={async (input) => {
                    await fetch('/api/goals', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(input),
                    });
                    await loadDashboard(selectedMonth);
                  }}
                  onUpdateGoal={async (id, currentAmount) => {
                    await fetch(`/api/goals/${id}`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ currentAmount }),
                    });
                    await loadDashboard(selectedMonth);
                  }}
                  onDeleteGoal={async (id) => {
                    await fetch(`/api/goals/${id}`, { method: 'DELETE' });
                    await loadDashboard(selectedMonth);
                  }}
                />
              )}

              {activeTab === 'data' && (
                <DataQualitySection
                  summary={summary}
                  onOpenUpdateData={() => setShowUpdateMenu(true)}
                  onDownloadBackup={() => {
                    window.location.href = '/api/backup/export';
                  }}
                  onRestoreBackup={async (file) => {
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    const res = await fetch('/api/backup/restore', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(parsed),
                    });
                    if (!res.ok) throw new Error('Berkas cadangan tidak valid.');
                    await loadDashboard(selectedMonth);
                  }}
                  onResetSample={async () => {
                    await fetch('/api/system/reset-sample', { method: 'POST' });
                    await loadDashboard(selectedMonth);
                  }}
                  onClearAll={async () => {
                    await fetch('/api/system/clear-all', { method: 'POST' });
                    await loadDashboard(selectedMonth);
                  }}
                  onExportCsv={handleExportCsv}
                />
              )}
            </>
          ) : null}
        </main>
      </div>

      {/* Mobile Bottom Navigation (compact, <= 15% mobile viewport height, 44px+ touch targets) */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 px-1 py-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium rounded-md ${
                active
                  ? 'text-[#2563EB] dark:text-blue-400'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-full px-0.5">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Update Data Action Modal */}
      {showUpdateMenu && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="update-data-title">
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="update-data-title" className="text-base font-semibold text-[#1E293B] dark:text-white">
                Perbarui Data Keuangan
              </h3>
              <button type="button" onClick={() => setShowUpdateMenu(false)} className="text-[#64748B]">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowUpdateMenu(false);
                  setEditingTx('new');
                }}
                className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] flex items-center gap-3 text-left"
              >
                <Plus className="w-5 h-5 text-[#2563EB] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
                    Catat Transaksi Manual
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400">
                    Tambah pengeluaran, transfer, atau pengembalian dana.
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUpdateMenu(false);
                  setShowImport(true);
                }}
                className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] flex items-center gap-3 text-left"
              >
                <Upload className="w-5 h-5 text-[#16A34A] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
                    Impor Berkas CSV / Excel
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400">
                    Unggah mutasi dengan pengecekan duplikat dan pratinjau kategori.
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowUpdateMenu(false);
                  setActiveTab('data');
                }}
                className="w-full p-3.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#2563EB] flex items-center gap-3 text-left"
              >
                <BarChart3 className="w-5 h-5 text-[#64748B] shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-[#1E293B] dark:text-white">
                    Cek Kualitas Data &amp; Cadangan
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400">
                    Lihat riwayat impor, koreksi, ekspor CSV, atau pulihkan cadangan.
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction Create / Edit Modal */}
      {editingTx !== null && (
        <TransactionFormModal
          initialTx={editingTx === 'new' ? null : editingTx}
          categories={categories}
          onClose={() => setEditingTx(null)}
          onSave={handleSaveTransaction}
        />
      )}

      {/* CSV / Excel Import Modal */}
      {showImport && (
        <ImportModal
          categories={categories}
          onClose={() => setShowImport(false)}
          onImported={() => loadDashboard(selectedMonth)}
        />
      )}

      {/* Category Manager Modal */}
      {showCatManager && (
        <CategoryManagerModal
          categories={categories}
          onClose={() => setShowCatManager(false)}
          onCreate={async (name, color) => {
            const res = await fetch('/api/categories', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, color }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error);
            await loadDashboard(selectedMonth);
          }}
          onUpdate={async (id, name, color) => {
            await fetch(`/api/categories/${id}`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ name, color }),
            });
            await loadDashboard(selectedMonth);
          }}
          onDelete={async (id) => {
            await fetch(`/api/categories/${id}`, { method: 'DELETE' });
            await loadDashboard(selectedMonth);
          }}
        />
      )}
    </div>
  );
}
