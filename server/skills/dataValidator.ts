import type {
  PaymentMethod,
  Transaction,
  TransactionNature,
  TransactionType,
} from '../../src/types/finance.ts';
import {
  categorizeTransactionDeterministic,
  isDuplicateCandidate,
  normalizePaymentMethod,
} from './transactionCategorizer.ts';
import { normalizeMerchantKey } from '../calculationEngine.ts';

export interface ValidatedImportRow {
  rowIndex: number;
  valid: boolean;
  isDuplicate: boolean;
  errors: string[];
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

export function parseIndonesianAmount(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? Math.round(Math.abs(raw)) : null;
  }
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Handle Rp 1.250.000 or 1,250,000 or 125000.00
  let cleaned = trimmed.replace(/rp/gi, '').replace(/\s+/g, '');
  // If ends with ,00 or .00 remove decimals
  cleaned = cleaned.replace(/[,.]00$/, '');
  // Remove thousand separators
  cleaned = cleaned.replace(/[.,]/g, '');
  const negative = cleaned.startsWith('-');
  cleaned = cleaned.replace(/[^0-9]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  return negative ? num : num;
}

export function parseFlexibleDate(raw: unknown): string | null {
  if (typeof raw === 'number' && raw > 20000 && raw < 80000) {
    // Excel serial date
    const utcDays = Math.floor(raw - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.slice(0, 10);
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const month = dmy[2].padStart(2, '0');
    const year = dmy[3];
    const iso = `${year}-${month}-${day}`;
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) return iso;
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function normalizeType(raw: unknown): TransactionType {
  const s = String(raw ?? '').toLowerCase().trim();
  if (s.includes('masuk') || s.includes('income') || s.includes('gaji') || s.includes('kredit') || s === 'cr') {
    return 'income';
  }
  if (s.includes('transfer') || s.includes('pindah')) return 'transfer';
  if (s.includes('refund') || s.includes('kembali') || s.includes('retur')) return 'refund';
  return 'expense';
}

function normalizeNature(raw: unknown, fallback: TransactionNature): TransactionNature {
  const s = String(raw ?? '').toLowerCase().trim();
  if (s === 'need' || s.includes('kebutuhan') || s === 'wajib') return 'need';
  if (s === 'want' || s.includes('keinginan') || s === 'gaya hidup') return 'want';
  if (s === 'unclassified' || s.includes('belum')) return 'unclassified';
  return fallback;
}

function pickField(row: Record<string, unknown>, keys: string[]): unknown {
  const entries = Object.entries(row);
  for (const key of keys) {
    const found = entries.find(([k]) => k.toLowerCase().trim() === key.toLowerCase());
    if (found && found[1] !== undefined && String(found[1]).trim() !== '') {
      return found[1];
    }
  }
  return undefined;
}

export function validateImportRows(
  rawRows: Array<Record<string, unknown>>,
  existingTransactions: Transaction[],
  validCategoryNames: string[]
): ValidatedImportRow[] {
  const seenBatchKeys = new Set<string>();
  const results: ValidatedImportRow[] = [];

  rawRows.forEach((raw, idx) => {
    const errors: string[] = [];
    const dateVal = parseFlexibleDate(
      pickField(raw, ['tanggal', 'date', 'tgl', 'waktu', 'transaction_date'])
    );
    const timeRaw = pickField(raw, ['jam', 'time', 'pukul']);
    const timeVal =
      typeof timeRaw === 'string' && /^\d{1,2}:\d{2}/.test(timeRaw.trim())
        ? timeRaw.trim().slice(0, 5)
        : '12:00';
    const merchantRaw = pickField(raw, [
      'merchant',
      'toko',
      'penerima',
      'tujuan',
      'keterangan',
      'uraian',
      'name',
      'description',
    ]);
    const merchantVal = merchantRaw ? String(merchantRaw).trim() : '';
    const amountVal = parseIndonesianAmount(
      pickField(raw, ['nominal', 'jumlah', 'amount', 'nilai', 'total', 'harga'])
    );
    const typeVal = normalizeType(pickField(raw, ['jenis', 'type', 'tipe', 'arus']));
    const descRaw = pickField(raw, ['catatan', 'deskripsi', 'description', 'note', 'memo']);
    const descVal = descRaw ? String(descRaw).trim() : '';

    if (!dateVal) errors.push('Format tanggal tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).');
    if (!merchantVal) errors.push('Nama merchant/tujuan transaksi kosong.');
    if (!amountVal || amountVal <= 0) errors.push('Nominal transaksi tidak valid atau 0.');

    const suggestion = categorizeTransactionDeterministic({
      merchant: merchantVal || 'Lainnya',
      description: descVal,
      type: typeVal,
    });

    const catRaw = pickField(raw, ['kategori', 'category']);
    const catStr = catRaw ? String(catRaw).trim() : '';
    const matchedCat =
      validCategoryNames.find((c) => c.toLowerCase() === catStr.toLowerCase()) ||
      suggestion.category;

    const subRaw = pickField(raw, ['subkategori', 'subcategory']);
    const subVal = subRaw ? String(subRaw).trim() : suggestion.subcategory;

    const natureVal = normalizeNature(
      pickField(raw, ['sifat', 'nature', 'kebutuhan/keinginan']),
      suggestion.nature
    );
    const paymentMethod = normalizePaymentMethod(
      String(pickField(raw, ['metode', 'metode pembayaran', 'payment_method', 'pembayaran']) ?? '')
    );
    const accountRaw = pickField(raw, ['rekening', 'akun', 'account', 'sumber']);
    const accountVal = accountRaw ? String(accountRaw).trim() : 'BCA Utama';

    const valid = errors.length === 0;
    let isDuplicate = false;

    if (valid && dateVal && amountVal) {
      const batchKey = `${dateVal}|${normalizeMerchantKey(merchantVal)}|${amountVal}|${typeVal}`;
      if (
        seenBatchKeys.has(batchKey) ||
        isDuplicateCandidate(
          { date: dateVal, merchant: merchantVal, amount: amountVal, type: typeVal },
          existingTransactions
        )
      ) {
        isDuplicate = true;
      }
      seenBatchKeys.add(batchKey);
    }

    results.push({
      rowIndex: idx + 1,
      valid,
      isDuplicate,
      errors,
      data: {
        date: dateVal || new Date().toISOString().slice(0, 10),
        time: timeVal,
        merchant: merchantVal || 'Tidak diketahui',
        amount: amountVal || 0,
        type: typeVal,
        category: matchedCat,
        subcategory: subVal,
        nature: natureVal,
        description: descVal,
        paymentMethod,
        account: accountVal,
        confidence: catStr ? 0.95 : suggestion.confidence,
      },
    });
  });

  return results;
}
