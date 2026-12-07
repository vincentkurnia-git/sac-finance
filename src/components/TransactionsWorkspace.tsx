import { useMemo, useState } from 'react';
import Papa from 'papaparse';
import { readSheet } from 'read-excel-file/browser';
import {
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Category,
  PaymentMethod,
  Transaction,
  TransactionNature,
  TransactionStatus,
  TransactionType,
} from '../types/finance';
import {
  formatDateId,
  formatRupiah,
  getNatureLabel,
  getTypeLabel,
} from '../utils/format';

export function TransactionsWorkspace({
  transactions,
  categories,
  selectedMonth,
  onOpenCreate,
  onOpenImport,
  onEdit,
  onDelete,
  onRestore,
  onBatchNature,
}: {
  transactions: Transaction[];
  categories: Category[];
  selectedMonth: string;
  onOpenCreate: () => void;
  onOpenImport: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => Promise<void>;
  onRestore: (id: string) => Promise<void>;
  onBatchNature: (ids: string[], nature: TransactionNature) => Promise<void>;
}) {
  const [scope, setScope] = useState<'month' | 'all' | 'deleted'>('month');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    let list = transactions.filter((t) => {
      if (scope === 'deleted') return t.status === 'deleted';
      if (t.status === 'deleted') return false;
      if (scope === 'month' && !t.date.startsWith(selectedMonth)) return false;
      return true;
    });

    if (catFilter !== 'ALL') list = list.filter((t) => t.category === catFilter);
    if (typeFilter !== 'ALL') list = list.filter((t) => t.type === typeFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.merchant.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          t.subcategory.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      );
    }

    const dir = sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      if (sortBy === 'amount') return (a.amount - b.amount) * dir;
      return (a.date.localeCompare(b.date) || a.time.localeCompare(b.time)) * dir;
    });
    return list;
  }, [transactions, scope, selectedMonth, catFilter, typeFilter, search, sortBy, sortDir]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <section className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-semibold text-[#1E293B] dark:text-slate-100">
          Semua Transaksi
        </h2>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C2E] rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" /> Impor
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah
          </button>
        </div>
      </div>

      {/* Controls & List */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 sm:p-3 space-y-2">
        <div className="flex flex-col lg:flex-row gap-2 justify-between">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
            <button
              type="button"
              onClick={() => {
                setScope('month');
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                scope === 'month'
                  ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              Bulan Ini
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('all');
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                scope === 'all'
                  ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => {
                setScope('deleted');
                setPage(1);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                scope === 'deleted'
                  ? 'bg-white dark:bg-slate-900 text-[#1E293B] dark:text-white shadow-sm'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              Terhapus ({transactions.filter((t) => t.status === 'deleted').length})
            </button>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 flex-1 lg:justify-end">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari merchant atau catatan..."
              className="col-span-2 sm:col-span-1 h-8 px-2.5 py-1 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg sm:min-w-[180px]"
            />
            <select
              value={catFilter}
              onChange={(e) => {
                setCatFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 px-2 py-1 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 px-2 py-1 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="ALL">Semua Jenis</option>
              <option value="expense">Pengeluaran</option>
              <option value="transfer">Transfer Rekening</option>
              <option value="refund">Pengembalian Dana</option>
            </select>
            <select
              value={`${sortBy}-${sortDir}`}
              onChange={(e) => {
                const [by, dir] = e.target.value.split('-') as ['date' | 'amount', 'desc' | 'asc'];
                setSortBy(by);
                setSortDir(dir);
              }}
              className="col-span-2 sm:col-span-1 h-8 px-2 py-1 text-xs bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            >
              <option value="date-desc">Tanggal Terbaru</option>
              <option value="date-asc">Tanggal Terlama</option>
              <option value="amount-desc">Nominal Terbesar</option>
              <option value="amount-asc">Nominal Terkecil</option>
            </select>
          </div>
        </div>

        {selectedIds.length > 0 && scope !== 'deleted' && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs">
            <span className="font-medium text-[#1E293B] dark:text-slate-100 inline-flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[#2563EB]" /> {selectedIds.length} dipilih
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={async () => {
                  await onBatchNature(selectedIds, 'need');
                  setSelectedIds([]);
                }}
                className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
              >
                Kebutuhan
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onBatchNature(selectedIds, 'want');
                  setSelectedIds([]);
                }}
                className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
              >
                Keinginan
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-1.5 py-1 text-[#64748B]"
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {paged.length === 0 ? (
          <div className="py-6 text-center space-y-2.5">
            <p className="text-xs sm:text-sm text-[#64748B] dark:text-slate-400">
              {scope === 'deleted'
                ? 'Tidak ada transaksi terhapus.'
                : 'Belum ada transaksi.'}
            </p>
            {scope !== 'deleted' && (
              <button
                type="button"
                onClick={onOpenCreate}
                className="px-3.5 py-1.5 text-xs font-medium bg-[#2563EB] text-white rounded-lg"
              >
                Tambah Transaksi
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Compact Mobile List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
              {paged.map((tx) => (
                <div key={tx.id} className="py-2 flex items-start gap-2">
                  {scope !== 'deleted' && (
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(tx.id)}
                      onChange={() => toggleSelect(tx.id)}
                      aria-label={`Pilih ${tx.merchant}`}
                      className="mt-1 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-semibold text-[#1E293B] dark:text-slate-100 truncate">
                        {tx.merchant}
                        {tx.status === 'cancelled' && (
                          <span className="ml-1.5 text-[11px] font-normal text-[#DC2626] dark:text-red-400">· Batal</span>
                        )}
                      </span>
                      <span
                        className={`text-xs font-kpi-num font-semibold whitespace-nowrap shrink-0 ${
                          tx.type === 'transfer'
                            ? 'text-[#64748B] dark:text-slate-400'
                            : 'text-[#1E293B] dark:text-white'
                        }`}
                      >
                        {tx.type === 'refund' ? '-' : ''}
                        {formatRupiah(tx.amount)}
                      </span>
                    </div>

                    {tx.description && (
                      <p className="text-[11px] text-[#64748B] dark:text-slate-400 truncate leading-snug">
                        {tx.description}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span className="text-[11px] text-[#64748B] dark:text-slate-400 truncate">
                        <span className="font-mono-num">{formatDateId(tx.date)}</span> · {tx.category} · {getNatureLabel(tx.nature)}
                      </span>
                      <div className="shrink-0">
                        {scope === 'deleted' ? (
                          <button
                            type="button"
                            onClick={() => onRestore(tx.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] dark:text-blue-400"
                          >
                            <RotateCcw className="w-3 h-3" /> Pulihkan
                          </button>
                        ) : confirmDeleteId === tx.id ? (
                          <div className="inline-flex items-center gap-1 text-[11px]">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDelete(tx.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-1.5 py-0.5 bg-[#DC2626] text-white rounded"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1 py-0.5 text-[#64748B]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              className="p-1 text-[#64748B] hover:text-[#2563EB]"
                              aria-label={`Ubah ${tx.merchant}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              className="p-1 text-[#64748B] hover:text-[#DC2626]"
                              aria-label={`Hapus ${tx.merchant}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-[#64748B] dark:text-slate-400 text-left">
                    {scope !== 'deleted' && <th className="py-1.5 pr-2 w-7">Pilih</th>}
                    <th className="py-1.5 pr-3 font-medium">Tanggal</th>
                    <th className="py-1.5 pr-3 font-medium">Merchant &amp; Catatan</th>
                    <th className="py-1.5 pr-3 font-medium">Kategori &amp; Sifat</th>
                    <th className="py-1.5 pr-3 font-medium">Jenis &amp; Metode</th>
                    <th className="py-1.5 text-right font-medium">Nominal</th>
                    <th className="py-1.5 pl-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {paged.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      {scope !== 'deleted' && (
                        <td className="py-1.5 pr-2">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(tx.id)}
                            onChange={() => toggleSelect(tx.id)}
                            aria-label={`Pilih ${tx.merchant}`}
                          />
                        </td>
                      )}
                      <td className="py-1.5 pr-3 font-mono-num text-xs text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                        {formatDateId(tx.date)} <span className="text-[11px]">· {tx.time}</span>
                      </td>
                      <td className="py-1.5 pr-3">
                        <div className="font-medium text-[#1E293B] dark:text-slate-100">
                          {tx.merchant}
                          {tx.status === 'cancelled' && (
                            <span className="ml-1.5 text-[11px] text-[#DC2626] dark:text-red-400">· Dibatalkan</span>
                          )}
                        </div>
                        {tx.description && (
                          <div className="text-[11px] text-[#64748B] dark:text-slate-400 max-w-[260px] truncate">
                            {tx.description}
                          </div>
                        )}
                      </td>
                      <td className="py-1.5 pr-3 text-xs">
                        <span className="font-medium text-[#1E293B] dark:text-slate-200">{tx.category}</span>
                        <span className="text-[#64748B] dark:text-slate-400">
                          {' '}· {getNatureLabel(tx.nature)}
                        </span>
                      </td>
                      <td className="py-1.5 pr-3 text-xs text-[#64748B] dark:text-slate-400 whitespace-nowrap">
                        {getTypeLabel(tx.type)} · {tx.account}
                      </td>
                      <td
                        className={`py-1.5 text-right font-mono-num font-semibold whitespace-nowrap ${
                          tx.type === 'transfer'
                            ? 'text-[#64748B] dark:text-slate-400'
                            : 'text-[#1E293B] dark:text-white'
                        }`}
                      >
                        {tx.type === 'refund' ? '-' : ''}
                        {formatRupiah(tx.amount)}
                      </td>
                      <td className="py-1.5 pl-3 text-right whitespace-nowrap">
                        {scope === 'deleted' ? (
                          <button
                            type="button"
                            onClick={() => onRestore(tx.id)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Pulihkan
                          </button>
                        ) : confirmDeleteId === tx.id ? (
                          <div className="inline-flex items-center gap-1 text-xs">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDelete(tx.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-0.5 bg-[#DC2626] text-white rounded"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-1.5 py-0.5 text-[#64748B]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              className="p-1 text-[#64748B] hover:text-[#2563EB]"
                              aria-label={`Ubah ${tx.merchant}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              className="p-1 text-[#64748B] hover:text-[#DC2626]"
                              aria-label={`Hapus ${tx.merchant}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] sm:text-xs">
          <span className="text-[#64748B] dark:text-slate-400">
            {paged.length}/{filtered.length} transaksi · Hal {safePage}/{totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2 py-1 border border-slate-200 dark:border-slate-700 rounded-md disabled:opacity-40"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Sebelumnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2 py-1 border border-slate-200 dark:border-slate-700 rounded-md disabled:opacity-40"
            >
              Berikutnya <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

export function TransactionFormModal({
  initialTx,
  categories,
  onClose,
  onSave,
}: {
  initialTx: Transaction | null;
  categories: Category[];
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    date: string;
    time: string;
    merchant: string;
    amount: number;
    type: TransactionType;
    category: string;
    subcategory: string;
    nature: TransactionNature;
    description: string;
    paymentMethod: PaymentMethod;
    account: string;
    status: TransactionStatus;
  }) => Promise<void>;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(initialTx?.date ?? todayStr);
  const [time, setTime] = useState(initialTx?.time ?? '12:00');
  const [merchant, setMerchant] = useState(initialTx?.merchant ?? '');
  const [amount, setAmount] = useState(initialTx ? String(initialTx.amount) : '');
  const [type, setType] = useState<TransactionType>(initialTx?.type ?? 'expense');
  const [category, setCategory] = useState(initialTx?.category ?? 'Makan & Minum');
  const [subcategory, setSubcategory] = useState(initialTx?.subcategory ?? '');
  const [nature, setNature] = useState<TransactionNature>(initialTx?.nature ?? 'unclassified');
  const [description, setDescription] = useState(initialTx?.description ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialTx?.paymentMethod ?? 'Dompet Digital'
  );
  const [account, setAccount] = useState(initialTx?.account ?? 'GoPay');
  const [status, setStatus] = useState<TransactionStatus>(initialTx?.status ?? 'active');
  const [userEditedCategory, setUserEditedCategory] = useState(Boolean(initialTx));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleMerchantBlur = async () => {
    if (userEditedCategory || !merchant.trim()) return;
    try {
      const res = await fetch('/api/transactions/suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ merchant, description, type }),
      });
      if (!res.ok) return;
      const s = await res.json();
      if (s.category) setCategory(s.category);
      if (s.subcategory) setSubcategory(s.subcategory);
      if (s.nature) setNature(s.nature);
    } catch {
      // Ignore suggestion errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amt = Number(amount);
    if (!merchant.trim()) {
      setError('Nama merchant atau tujuan transaksi wajib diisi.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setError('Nominal transaksi harus lebih dari Rp 0.');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: initialTx?.id,
        date,
        time,
        merchant: merchant.trim(),
        amount: amt,
        type,
        category,
        subcategory,
        nature,
        description,
        paymentMethod,
        account,
        status,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan transaksi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="tx-modal-title">
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 id="tx-modal-title" className="text-base font-semibold text-[#1E293B] dark:text-white">
            {initialTx ? 'Ubah Rincian Transaksi' : 'Tambah Transaksi Baru'}
          </h3>
          <button type="button" onClick={onClose} className="text-[#64748B] hover:text-[#1E293B] dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Jenis Transaksi</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as TransactionType)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="expense">Pengeluaran</option>
                <option value="transfer">Transfer Antar Rekening (Tidak dihitung belanja)</option>
                <option value="refund">Pengembalian Dana / Refund</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Nominal (Rp)</label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="50000"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono-num"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Merchant / Tujuan Pengeluaran</label>
              <input
                type="text"
                required
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                onBlur={handleMerchantBlur}
                placeholder="Contoh: Kopi Kenangan, PLN, Indomaret"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Tanggal</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Jam</label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full px-2.5 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg font-mono-num"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Kategori</label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setUserEditedCategory(true);
                }}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Kebutuhan / Keinginan</label>
              <select
                value={nature}
                onChange={(e) => {
                  setNature(e.target.value as TransactionNature);
                  setUserEditedCategory(true);
                }}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="need">Kebutuhan</option>
                <option value="want">Keinginan</option>
                <option value="unclassified">Belum jelas</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Subkategori</label>
              <input
                type="text"
                value={subcategory}
                onChange={(e) => setSubcategory(e.target.value)}
                placeholder="Opsional (mis. Kopi)"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Metode Bayar</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="Dompet Digital">Dompet Digital</option>
                <option value="Transfer Bank">Transfer Bank</option>
                <option value="Tunai">Tunai</option>
                <option value="Kartu Debit/Kredit">Kartu Debit/Kredit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Rekening / Sumber</label>
              <input
                type="text"
                value={account}
                onChange={(e) => setAccount(e.target.value)}
                placeholder="BCA Utama / GoPay"
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Catatan</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Penjelasan singkat agar mudah diingat nanti"
              className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
            />
          </div>

          {initialTx && (
            <div>
              <label className="block text-xs text-[#64748B] dark:text-slate-400 mb-1">Status Transaksi</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TransactionStatus)}
                className="w-full px-3 py-2 bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg"
              >
                <option value="active">Aktif (Dihitung normal)</option>
                <option value="cancelled">Dibatalkan (Tidak dihitung sebagai pengeluaran)</option>
              </select>
            </div>
          )}

          {error && <p className="text-xs text-[#DC2626] dark:text-red-400">{error}</p>}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#64748B] hover:text-[#1E293B]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : initialTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface PreviewRow {
  rowIndex: number;
  valid: boolean;
  isDuplicate: boolean;
  errors: string[];
  include: boolean;
  data: {
    date: string;
    time: string;
    merchant: string;
    amount: number;
    type: TransactionType;
    category: string;
    subcategory: string;
    nature: TransactionNature;
    description: string;
    paymentMethod: PaymentMethod;
    account: string;
    confidence: number;
  };
}

export function ImportModal({
  categories,
  onClose,
  onImported,
}: {
  categories: Category[];
  onClose: () => void;
  onImported: () => Promise<void>;
}) {
  const [filename, setFilename] = useState('');
  const [format, setFormat] = useState<'csv' | 'xlsx'>('csv');
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFile = async (file: File) => {
    setError(null);
    setLoading(true);
    setFilename(file.name);
    const isExcel = /\.xlsx$/i.test(file.name);
    setFormat(isExcel ? 'xlsx' : 'csv');

    try {
      let rawRows: Array<Record<string, unknown>> = [];
      if (/\.xls$/i.test(file.name)) {
        throw new Error('Format .xls lama tidak didukung; silakan simpan ulang sebagai .xlsx atau .csv.');
      } else if (isExcel) {
        const sheetRows = await readSheet(file);
        if (!sheetRows || sheetRows.length < 2) {
          throw new Error('Lembar kerja Excel kosong atau tidak memiliki baris data.');
        }
        const headers = sheetRows[0].map((h) => String(h ?? '').trim());
        rawRows = sheetRows.slice(1).map((row) => {
          const obj: Record<string, unknown> = {};
          headers.forEach((key, idx) => {
            if (!key) return;
            const cell = row[idx];
            obj[key] = cell instanceof Date ? cell.toISOString().slice(0, 10) : cell;
          });
          return obj;
        });
      } else {
        const text = await file.text();
        const parsed = Papa.parse<Record<string, unknown>>(text, {
          header: true,
          skipEmptyLines: true,
        });
        rawRows = parsed.data;
      }

      if (!rawRows || rawRows.length === 0) {
        throw new Error('Tidak ada baris data yang terbaca dari berkas tersebut.');
      }

      const res = await fetch('/api/import/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: rawRows }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal memeriksa struktur berkas.');

      const withInclude: PreviewRow[] = (json.preview as Omit<PreviewRow, 'include'>[]).map((r) => ({
        ...r,
        include: r.valid && !r.isDuplicate,
      }));
      setPreviewRows(withInclude);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca berkas.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    setLoading(true);
    setError(null);
    try {
      const toSave = previewRows.filter((r) => r.include && r.valid).map((r) => r.data);
      const res = await fetch('/api/import/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename,
          format,
          rows: toSave,
          totalRows: previewRows.length,
          duplicateRows: previewRows.filter((r) => r.isDuplicate).length,
          invalidRows: previewRows.filter((r) => !r.valid).length,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal menyimpan transaksi impor.');
      await onImported();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengonfirmasi impor.');
    } finally {
      setLoading(false);
    }
  };

  const downloadSampleCsv = () => {
    const sample = [
      'tanggal,merchant,nominal,jenis,kategori,sifat,metode,catatan',
      `${new Date().toISOString().slice(0, 10)},Warung Padang Sederhana,35000,Pengeluaran,Makan & Minum,Kebutuhan,Dompet Digital,Makan siang`,
      `${new Date().toISOString().slice(0, 10)},Tokopedia,150000,Pengeluaran,Belanja Online,Keinginan,Transfer Bank,Aksesoris meja`,
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contoh-impor-sac-kasflow.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="imp-modal-title">
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 id="imp-modal-title" className="text-base font-semibold text-[#1E293B] dark:text-white">
              Impor Data Transaksi (CSV &amp; Excel)
            </h3>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Pratinjau, cek duplikasi, dan periksa kategori sebelum disimpan ke database.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-[#64748B] hover:text-[#1E293B] dark:hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-[#F8FAFC] dark:bg-slate-900/50">
            <div>
              <p className="text-sm font-medium text-[#1E293B] dark:text-slate-100">
                Pilih berkas `.csv` atau `.xlsx`
              </p>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Kolom yang didukung: tanggal, merchant, nominal, jenis, kategori, sifat, metode, catatan.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-[#131C2E]"
              >
                Unduh Contoh CSV
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Pilih Berkas
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
              </label>
            </div>
          </div>

          {error && <p className="text-xs text-[#DC2626] dark:text-red-400">{error}</p>}

          {previewRows.length > 0 && (
            <>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span>Berkas: <strong>{filename}</strong></span>
                <span className="text-[#16A34A] dark:text-emerald-400">
                  Siap disimpan: {previewRows.filter((r) => r.include && r.valid).length}
                </span>
                <span className="text-amber-700 dark:text-amber-400">
                  Potensi duplikat: {previewRows.filter((r) => r.isDuplicate).length}
                </span>
                <span className="text-[#DC2626] dark:text-red-400">
                  Tidak valid: {previewRows.filter((r) => !r.valid).length}
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-left text-[#64748B]">
                      <th className="p-2">Impor</th>
                      <th className="p-2">Tanggal</th>
                      <th className="p-2">Merchant</th>
                      <th className="p-2">Kategori</th>
                      <th className="p-2">Sifat</th>
                      <th className="p-2 text-right">Nominal</th>
                      <th className="p-2">Status Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewRows.map((row, idx) => (
                      <tr key={row.rowIndex}>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            disabled={!row.valid}
                            checked={row.include}
                            onChange={(e) => {
                              const next = [...previewRows];
                              next[idx] = { ...row, include: e.target.checked };
                              setPreviewRows(next);
                            }}
                          />
                        </td>
                        <td className="p-2 font-mono-num whitespace-nowrap">{row.data.date}</td>
                        <td className="p-2 font-medium text-[#1E293B] dark:text-slate-100">{row.data.merchant}</td>
                        <td className="p-2">
                          <select
                            value={row.data.category}
                            onChange={(e) => {
                              const next = [...previewRows];
                              next[idx] = {
                                ...row,
                                data: { ...row.data, category: e.target.value },
                              };
                              setPreviewRows(next);
                            }}
                            className="px-1.5 py-1 bg-transparent border border-slate-200 dark:border-slate-700 rounded"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-2">
                          <select
                            value={row.data.nature}
                            onChange={(e) => {
                              const next = [...previewRows];
                              next[idx] = {
                                ...row,
                                data: { ...row.data, nature: e.target.value as TransactionNature },
                              };
                              setPreviewRows(next);
                            }}
                            className="px-1.5 py-1 bg-transparent border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="need">Kebutuhan</option>
                            <option value="want">Keinginan</option>
                            <option value="unclassified">Belum jelas</option>
                          </select>
                        </td>
                        <td className="p-2 text-right font-mono-num font-semibold">
                          {formatRupiah(row.data.amount)}
                        </td>
                        <td className="p-2">
                          {!row.valid ? (
                            <span className="text-[#DC2626]">{row.errors.join(' ')}</span>
                          ) : row.isDuplicate ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              Mirip transaksi yang sudah ada (dilewati otomatis)
                            </span>
                          ) : (
                            <span className="text-[#16A34A]">Valid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#64748B]">
            Batal
          </button>
          <button
            type="button"
            disabled={loading || previewRows.filter((r) => r.include && r.valid).length === 0}
            onClick={handleConfirm}
            className="px-4 py-2 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 disabled:opacity-40"
          >
            {loading ? 'Memproses...' : `Simpan ${previewRows.filter((r) => r.include && r.valid).length} Transaksi`}
          </button>
        </div>
      </div>
    </div>
  );
}
