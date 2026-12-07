import type { TransactionNature, TransactionType } from '../types/finance';

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const MONTHS_SHORT_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Rp 0';
  }
  const rounded = Math.round(amount);
  const formatted = Math.abs(rounded).toLocaleString('id-ID');
  return rounded < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '0%';
  }
  return `${value.toFixed(2).replace('.', ',')}%`;
}

export function formatDateId(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return isoDate;
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${MONTHS_SHORT_ID[(m - 1) % 12]} ${y}`;
}

export function formatDateTimeId(isoString: string): string {
  if (!isoString) return '-';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  const day = d.getDate();
  const mon = MONTHS_SHORT_ID[d.getMonth()];
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${mon} ${year}, ${hh}:${mm}`;
}

export function getMonthLabel(yyyyMm: string): string {
  const [y, m] = yyyyMm.split('-').map(Number);
  if (!y || !m) return yyyyMm;
  return `${MONTHS_ID[(m - 1) % 12]} ${y}`;
}

export function getAvailableMonths(count = 12): Array<{ value: string; label: string }> {
  const now = new Date();
  const list: Array<{ value: string; label: string }> = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    list.push({ value: val, label: getMonthLabel(val) });
  }
  return list;
}

export function getNatureLabel(nature: TransactionNature): string {
  if (nature === 'need') return 'Kebutuhan';
  if (nature === 'want') return 'Keinginan';
  return 'Belum jelas';
}

export function getTypeLabel(type: TransactionType): string {
  if (type === 'income') return 'Pemasukan';
  if (type === 'transfer') return 'Transfer Rekening';
  if (type === 'refund') return 'Pengembalian Dana';
  return 'Pengeluaran';
}
