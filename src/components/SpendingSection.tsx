import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Plus, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Category, DashboardSummary, Transaction } from '../types/finance';
import {
  formatDateId,
  formatRupiah,
  getNatureLabel,
  getTypeLabel,
} from '../utils/format';
import {
  CategoryDonutChart,
  CategoryHorizontalBars,
  DailySpendingChart,
  SpendingCalendarHeatmap,
} from './Charts';

export interface GlobalFilterState {
  search: string;
  startDate: string;
  endDate: string;
  category: string;
  subcategory: string;
  nature: string;
  merchant: string;
  minAmount: string;
  maxAmount: string;
  paymentMethod: string;
  type: string;
}

export const EMPTY_FILTERS: GlobalFilterState = {
  search: '',
  startDate: '',
  endDate: '',
  category: 'ALL',
  subcategory: '',
  nature: 'ALL',
  merchant: '',
  minAmount: '',
  maxAmount: '',
  paymentMethod: 'ALL',
  type: 'ALL',
};

export function SpendingSection({
  summary,
  transactions,
  categories,
  filters,
  onChangeFilters,
  onEditTransaction,
  onManageCategories,
}: {
  summary: DashboardSummary;
  transactions: Transaction[];
  categories: Category[];
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  onEditTransaction: (tx: Transaction) => void;
  onManageCategories: () => void;
}) {
  const [chartView, setChartView] = useState<'donut' | 'bar'>('donut');
  const [merchantView, setMerchantView] = useState<'frequent' | 'highest'>('frequent');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Drill-down pagination state (10 per page)
  const [catPage, setCatPage] = useState(1);
  const [catSortBy, setCatSortBy] = useState<'date' | 'amount'>('date');
  const [catSortDir, setCatSortDir] = useState<'desc' | 'asc'>('desc');
  const [catSearch, setCatSearch] = useState('');

  const { spendingAnalysis } = summary;

  const activeMonthTxs = useMemo(
    () =>
      transactions.filter(
        (t) => t.status === 'active' && t.date.startsWith(summary.selectedMonth)
      ),
    [transactions, summary.selectedMonth]
  );

  // Filtered global transactions matching active filters
  const filteredMonthTxs = useMemo(() => {
    return activeMonthTxs.filter((t) => {
      if (filters.startDate && t.date < filters.startDate) return false;
      if (filters.endDate && t.date > filters.endDate) return false;
      if (filters.category !== 'ALL' && t.category !== filters.category) return false;
      if (
        filters.subcategory &&
        !t.subcategory.toLowerCase().includes(filters.subcategory.toLowerCase())
      )
        return false;
      if (filters.nature !== 'ALL' && t.nature !== filters.nature) return false;
      if (
        filters.merchant &&
        !t.merchant.toLowerCase().includes(filters.merchant.toLowerCase())
      )
        return false;
      if (filters.minAmount && t.amount < Number(filters.minAmount)) return false;
      if (filters.maxAmount && t.amount > Number(filters.maxAmount)) return false;
      if (filters.paymentMethod !== 'ALL' && t.paymentMethod !== filters.paymentMethod)
        return false;
      if (filters.type !== 'ALL' && t.type !== filters.type) return false;
      if (filters.search.trim()) {
        const q = filters.search.trim().toLowerCase();
        if (
          !t.merchant.toLowerCase().includes(q) &&
          !t.category.toLowerCase().includes(q) &&
          !t.subcategory.toLowerCase().includes(q) &&
          !t.description.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [activeMonthTxs, filters]);

  const hasActiveFilters = useMemo(
    () =>
      Object.entries(filters).some(([k, v]) =>
        ['category', 'nature', 'paymentMethod', 'type'].includes(k) ? v !== 'ALL' : v !== ''
      ),
    [filters]
  );

  // Selected category drill-down transactions (with 10/page pagination)
  const categoryDrilldown = useMemo(() => {
    if (!selectedCategory) return [];
    let list = filteredMonthTxs.filter(
      (t) => t.category === selectedCategory && (t.type === 'expense' || t.type === 'refund')
    );
    if (catSearch.trim()) {
      const q = catSearch.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.merchant.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.subcategory.toLowerCase().includes(q)
      );
    }
    const dir = catSortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (catSortBy === 'amount') return (a.amount - b.amount) * dir;
      return (a.date.localeCompare(b.date) || a.time.localeCompare(b.time)) * dir;
    });
    return list;
  }, [filteredMonthTxs, selectedCategory, catSearch, catSortBy, catSortDir]);

  const pageSize = 10;
  const totalCatPages = Math.max(1, Math.ceil(categoryDrilldown.length / pageSize));
  const safeCatPage = Math.min(catPage, totalCatPages);
  const pagedCatTxs = categoryDrilldown.slice(
    (safeCatPage - 1) * pageSize,
    safeCatPage * pageSize
  );

  const selectedDateTxs = useMemo(() => {
    if (!selectedDate) return [];
    return filteredMonthTxs.filter((t) => t.date === selectedDate);
  }, [filteredMonthTxs, selectedDate]);

  const handleSelectCategory = (cat: string) => {
    if (selectedCategory === cat) {
      setSelectedCategory(null);
    } else {
      setSelectedCategory(cat);
      setCatPage(1);
      setCatSearch('');
    }
  };

  const merchantRows =
    merchantView === 'frequent'
      ? spendingAnalysis.frequentMerchants
      : spendingAnalysis.highestSpendMerchants;

  return (
    <section aria-labelledby="sec-spending-heading" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
            Analisis Pengeluaran
          </p>
          <h2 id="sec-spending-heading" className="text-lg font-semibold text-[#1E293B] dark:text-slate-100">
            Uangnya habis ke mana saja?
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onManageCategories}
            className="px-2.5 py-1 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C2E] text-[#1E293B] dark:text-slate-200 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Kelola Kategori
          </button>
        </div>
      </div>

      {/* Global Search & Filters */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
              placeholder="Cari merchant, kategori, atau catatan..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#1E293B] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={filters.category}
              onChange={(e) => onChangeFilters({ ...filters, category: e.target.value })}
              aria-label="Filter kategori"
              className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#1E293B] dark:text-slate-100"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={filters.nature}
              onChange={(e) => onChangeFilters({ ...filters, nature: e.target.value })}
              aria-label="Filter sifat transaksi"
              className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#1E293B] dark:text-slate-100"
            >
              <option value="ALL">Semua Sifat</option>
              <option value="need">Kebutuhan</option>
              <option value="want">Keinginan</option>
              <option value="unclassified">Belum jelas</option>
            </select>
            <button
              type="button"
              onClick={() => setShowAdvancedFilters((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-[#1E293B] dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Filter Lanjutan
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => onChangeFilters(EMPTY_FILTERS)}
                className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-[#DC2626] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg whitespace-nowrap shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
                Atur Ulang Filter
              </button>
            )}
          </div>
        </div>

        {showAdvancedFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Dari Tanggal</label>
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => onChangeFilters({ ...filters, startDate: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Sampai Tanggal</label>
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => onChangeFilters({ ...filters, endDate: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Subkategori</label>
              <input
                type="text"
                value={filters.subcategory}
                onChange={(e) => onChangeFilters({ ...filters, subcategory: e.target.value })}
                placeholder="Contoh: Kopi, BBM..."
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Merchant</label>
              <input
                type="text"
                value={filters.merchant}
                onChange={(e) => onChangeFilters({ ...filters, merchant: e.target.value })}
                placeholder="Nama toko / tujuan"
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Nominal Minimal (Rp)</label>
              <input
                type="number"
                value={filters.minAmount}
                onChange={(e) => onChangeFilters({ ...filters, minAmount: e.target.value })}
                placeholder="0"
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md font-mono-num"
              />
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Nominal Maksimal (Rp)</label>
              <input
                type="number"
                value={filters.maxAmount}
                onChange={(e) => onChangeFilters({ ...filters, maxAmount: e.target.value })}
                placeholder="10000000"
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md font-mono-num"
              />
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Metode Pembayaran</label>
              <select
                value={filters.paymentMethod}
                onChange={(e) => onChangeFilters({ ...filters, paymentMethod: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              >
                <option value="ALL">Semua Metode</option>
                <option value="Tunai">Tunai</option>
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Dompet Digital">Dompet Digital</option>
                <option value="Kartu Debit/Kredit">Kartu Debit/Kredit</option>
              </select>
            </div>
            <div>
              <label className="block text-[#64748B] dark:text-slate-400 mb-1">Jenis Transaksi</label>
              <select
                value={filters.type}
                onChange={(e) => onChangeFilters({ ...filters, type: e.target.value })}
                className="w-full px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
              >
                <option value="ALL">Semua Jenis</option>
                <option value="expense">Pengeluaran</option>
                <option value="transfer">Transfer Rekening</option>
                <option value="refund">Pengembalian Dana</option>
              </select>
            </div>
          </div>
        )}

        {hasActiveFilters && (
          <div className="text-xs text-[#64748B] dark:text-slate-400">
            Menampilkan <strong className="text-[#1E293B] dark:text-slate-100 font-mono-num">{filteredMonthTxs.length}</strong> transaksi yang cocok dengan filter di bulan ini.
          </div>
        )}
      </div>

      {/* Category Distribution + Clickable Drill-down */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
          <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
            Kategori Pengeluaran
          </h3>
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setChartView('donut')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartView === 'donut'
                  ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E293B]'
              }`}
            >
              Diagram Donat
            </button>
            <button
              type="button"
              onClick={() => setChartView('bar')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                chartView === 'bar'
                  ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400 hover:text-[#1E293B]'
              }`}
            >
              Perbandingan Batang
            </button>
          </div>
        </div>

        {chartView === 'donut' ? (
          <CategoryDonutChart
            categories={spendingAnalysis.categories}
            totalSpent={summary.overview.totalExpenses}
            selectedCategory={selectedCategory}
            onSelectCategory={handleSelectCategory}
          />
        ) : (
          <CategoryHorizontalBars
            categories={spendingAnalysis.categories}
            selectedCategory={selectedCategory}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {/* Progressive Disclosure: Category Transaction Drilldown */}
        {selectedCategory && (
          <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h4 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
                  Transaksi Kategori: {selectedCategory}
                </h4>
                <p className="text-xs text-[#64748B] dark:text-slate-400">
                  Total {categoryDrilldown.length} transaksi ditemukan · 10 per halaman
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={catSearch}
                  onChange={(e) => {
                    setCatSearch(e.target.value);
                    setCatPage(1);
                  }}
                  placeholder="Cari di kategori ini..."
                  className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                />
                <select
                  value={`${catSortBy}-${catSortDir}`}
                  onChange={(e) => {
                    const [by, dir] = e.target.value.split('-') as ['date' | 'amount', 'desc' | 'asc'];
                    setCatSortBy(by);
                    setCatSortDir(dir);
                    setCatPage(1);
                  }}
                  aria-label="Urutkan transaksi kategori"
                  className="px-2.5 py-1.5 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                >
                  <option value="date-desc">Tanggal Terbaru</option>
                  <option value="date-asc">Tanggal Terlama</option>
                  <option value="amount-desc">Nominal Terbesar</option>
                  <option value="amount-asc">Nominal Terkecil</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSelectedCategory(null)}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#64748B] hover:text-[#1E293B] dark:hover:text-white"
                >
                  Tutup
                </button>
              </div>
            </div>

            {pagedCatTxs.length === 0 ? (
              <p className="text-sm text-[#64748B] dark:text-slate-400 py-4">
                Tidak ada transaksi yang cocok dalam kategori ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-400 text-left">
                      <th className="py-2 pr-3 font-medium">Tanggal &amp; Jam</th>
                      <th className="py-2 pr-3 font-medium">Merchant</th>
                      <th className="py-2 pr-3 font-medium">Sifat &amp; Metode</th>
                      <th className="py-2 pr-3 font-medium">Catatan</th>
                      <th className="py-2 text-right font-medium">Nominal</th>
                      <th className="py-2 pl-2 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {pagedCatTxs.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 pr-3 font-mono-num text-xs text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                          {formatDateId(tx.date)} · {tx.time}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-[#1E293B] dark:text-slate-100">
                          {tx.merchant}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-[#64748B] dark:text-slate-400">
                          {getNatureLabel(tx.nature)} · {tx.paymentMethod}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-[#64748B] dark:text-slate-400 max-w-[220px] truncate">
                          {tx.description || '-'}
                        </td>
                        <td className="py-2.5 text-right font-mono-num font-semibold text-[#1E293B] dark:text-slate-100 whitespace-nowrap">
                          {tx.type === 'refund' ? `-${formatRupiah(tx.amount)}` : formatRupiah(tx.amount)}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="p-1.5 text-[#64748B] hover:text-[#2563EB] dark:hover:text-blue-400 rounded"
                            aria-label={`Ubah transaksi ${tx.merchant}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalCatPages > 1 && (
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-[#64748B] dark:text-slate-400">
                  Halaman {safeCatPage} dari {totalCatPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeCatPage <= 1}
                    onClick={() => setCatPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded-md disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
                  </button>
                  <button
                    type="button"
                    disabled={safeCatPage >= totalCatPages}
                    onClick={() => setCatPage((p) => Math.min(totalCatPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-200 dark:border-slate-700 rounded-md disabled:opacity-40"
                  >
                    Berikutnya <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top 5 Largest + Merchants */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Top 5 Transaksi Terbesar */}
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100 mb-2">
            5 Pengeluaran Terbesar
          </h3>
          {spendingAnalysis.top5Largest.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-4">
              Belum ada pengeluaran tercatat pada bulan ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {spendingAnalysis.top5Largest.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full py-1.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1.5 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-[#1E293B] dark:text-slate-100 truncate">
                      {tx.merchant}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                      {formatDateId(tx.date)} · {tx.category}
                      {tx.description ? ` · ${tx.description}` : ''}
                    </div>
                  </div>
                  <div className="font-mono-num text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white shrink-0">
                    {formatRupiah(tx.amount)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Merchant Paling Sering vs Pengeluaran Terbesar */}
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
            <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
              Analisis Merchant
            </h3>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setMerchantView('frequent')}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  merchantView === 'frequent'
                    ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                Paling Sering
              </button>
              <button
                type="button"
                onClick={() => setMerchantView('highest')}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  merchantView === 'highest'
                    ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                Total Terbesar
              </button>
            </div>
          </div>

          {merchantRows.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-4">
              Belum ada data merchant pada bulan ini.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {merchantRows.map((m) => (
                <div key={m.merchant} className="py-1.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-[#1E293B] dark:text-slate-100 truncate">
                      {m.merchant}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {m.count}x transaksi · Rata-rata {formatRupiah(m.averageSpent)}
                    </div>
                  </div>
                  <div className="text-right shrink-0 font-mono-num">
                    <div className="text-xs sm:text-sm font-semibold text-[#1E293B] dark:text-white">
                      {formatRupiah(m.totalSpent)}
                    </div>
                    <div className="text-[11px] text-[#64748B] dark:text-slate-400">
                      {m.topCategory}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Daily Trend & Spending Calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100 mb-1">
            Tren Pengeluaran Harian
          </h3>
          <DailySpendingChart
            series={spendingAnalysis.dailySeries}
            selectedDate={selectedDate}
            onSelectDate={(d) => setSelectedDate(selectedDate === d ? null : d)}
          />
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <h3 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100 mb-2">
            Kalender Intensitas Pengeluaran
          </h3>
          <SpendingCalendarHeatmap
            series={spendingAnalysis.dailySeries}
            selectedMonth={summary.selectedMonth}
            selectedDate={selectedDate}
            onSelectDate={(d) => setSelectedDate(selectedDate === d ? null : d)}
          />
        </div>
      </div>

      {/* Date Click Inspection Drawer/Card */}
      {selectedDate && (
        <div className="bg-white dark:bg-[#131C2E] border border-blue-200 dark:border-blue-900 rounded-xl p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h4 className="text-sm font-semibold text-[#1E293B] dark:text-slate-100">
                Rincian Transaksi Tanggal {formatDateId(selectedDate)}
              </h4>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                {selectedDateTxs.length} transaksi tercatat pada tanggal ini
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="text-xs font-medium text-[#64748B] hover:text-[#1E293B] dark:hover:text-white"
            >
              Tutup
            </button>
          </div>
          {selectedDateTxs.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Tidak ada transaksi pada tanggal {formatDateId(selectedDate)}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedDateTxs.map((tx) => (
                <div key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#1E293B] dark:text-slate-100">
                      {tx.merchant}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400">
                      {tx.time} · {getTypeLabel(tx.type)} · {tx.category} · {getNatureLabel(tx.nature)}
                      {tx.description ? ` · ${tx.description}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-num text-sm font-semibold text-[#1E293B] dark:text-white">
                      {formatRupiah(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="text-xs text-[#2563EB] dark:text-blue-400 hover:underline"
                    >
                      Ubah
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function CategoryManagerModal({
  categories,
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}: {
  categories: Category[];
  onClose: () => void;
  onCreate: (name: string, color: string) => Promise<void>;
  onUpdate: (id: string, name: string, color: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('#2563EB');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('#2563EB');
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!newName.trim()) {
      setError('Nama kategori wajib diisi.');
      return;
    }
    try {
      await onCreate(newName.trim(), newColor);
      setNewName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="cat-mgr-title">
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 id="cat-mgr-title" className="text-base font-semibold text-[#1E293B] dark:text-white">
            Kelola Kategori Pengeluaran
          </h3>
          <button type="button" onClick={onClose} className="text-[#64748B] hover:text-[#1E293B] dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="color"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              aria-label="Warna kategori baru"
              className="w-10 h-9 p-0.5 rounded border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
            />
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama kategori baru..."
              className="flex-1 px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" /> Tambah
            </button>
          </form>
          {error && <p className="text-xs text-[#DC2626] dark:text-red-400">{error}</p>}

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => (
              <div key={cat.id} className="py-2.5 flex items-center justify-between gap-2">
                {editingId === cat.id ? (
                  <div className="flex-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={editColor}
                      onChange={(e) => setEditColor(e.target.value)}
                      className="w-8 h-8 rounded border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 px-2.5 py-1 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await onUpdate(cat.id, editName, editColor);
                        setEditingId(null);
                      }}
                      className="px-2.5 py-1 text-xs font-medium bg-[#16A34A] text-white rounded"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-2 py-1 text-xs text-[#64748B]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: cat.color }} />
                      <span className="text-sm font-medium text-[#1E293B] dark:text-slate-100 truncate">
                        {cat.name}
                      </span>
                      {cat.isDefault && (
                        <span className="text-[11px] text-[#64748B] dark:text-slate-400">· Bawaan</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(cat.id);
                          setEditName(cat.name);
                          setEditColor(cat.color);
                        }}
                        className="p-1.5 text-[#64748B] hover:text-[#2563EB]"
                        aria-label={`Ubah kategori ${cat.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {!cat.isDefault && (
                        <button
                          type="button"
                          onClick={() => onDelete(cat.id)}
                          className="p-1.5 text-[#64748B] hover:text-[#DC2626]"
                          aria-label={`Hapus kategori ${cat.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
