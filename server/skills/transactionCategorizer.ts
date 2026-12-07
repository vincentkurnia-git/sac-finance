import type {
  PaymentMethod,
  Transaction,
  TransactionNature,
  TransactionType,
} from '../../src/types/finance.ts';
import { normalizeMerchantKey } from '../calculationEngine.ts';

export interface CategorizationSuggestion {
  category: string;
  subcategory: string;
  nature: TransactionNature;
  confidence: number;
  reason: string;
}

const RULES: Array<{
  keywords: string[];
  category: string;
  subcategory: string;
  nature: TransactionNature;
}> = [
  {
    keywords: ['kopi', 'coffee', 'starbucks', 'kenangan', 'janji jiwa', 'fore', 'boba', 'mixue'],
    category: 'Makan & Minum',
    subcategory: 'Kopi & Minuman',
    nature: 'want',
  },
  {
    keywords: ['gofood', 'grabfood', 'shopeefood', 'sushi', 'restoran', 'cafe', 'kafe', 'martabak', 'pizza'],
    category: 'Makan & Minum',
    subcategory: 'Restoran & Pesan Antar',
    nature: 'want',
  },
  {
    keywords: ['warteg', 'nasi', 'makan', 'warung', 'kantin', 'sarapan', 'ayam', 'soto', 'bakso'],
    category: 'Makan & Minum',
    subcategory: 'Makan Harian',
    nature: 'need',
  },
  {
    keywords: ['gojek', 'grab', 'bluebird', 'transjakarta', 'mrt', 'krl', 'commuter', 'kai', 'bensin', 'pertamina', 'spbu', 'parkir', 'tol'],
    category: 'Transportasi',
    subcategory: 'Transportasi Harian',
    nature: 'need',
  },
  {
    keywords: ['tokopedia', 'shopee', 'lazada', 'blibli', 'tiktok shop', 'zalora'],
    category: 'Belanja Online',
    subcategory: 'Marketplace',
    nature: 'unclassified',
  },
  {
    keywords: ['pln', 'listrik', 'pdam', 'air', 'indihome', 'biznet', 'telkomsel', 'xl', 'indosat', 'pulsa', 'paket data', 'bpjs', 'iuran'],
    category: 'Tagihan & Pulsa',
    subcategory: 'Utilitas & Komunikasi',
    nature: 'need',
  },
  {
    keywords: ['apotek', 'kimia farma', 'k-24', 'klinik', 'rumah sakit', 'dokter', 'halodoc', 'vitamin', 'obat'],
    category: 'Kesehatan',
    subcategory: 'Medis & Obat',
    nature: 'need',
  },
  {
    keywords: ['bioskop', 'xxi', 'cgv', 'tiket', 'konser', 'game', 'steam', 'playstation', 'karaoke', 'liburan', 'hotel'],
    category: 'Hiburan',
    subcategory: 'Rekreasi',
    nature: 'want',
  },
  {
    keywords: ['indomaret', 'alfamart', 'superindo', 'hypermart', 'transmart', 'lotte', 'sabun', 'beras', 'galon', 'gas'],
    category: 'Rumah Tangga',
    subcategory: 'Kebutuhan Rumah',
    nature: 'need',
  },
  {
    keywords: ['gramedia', 'buku', 'kursus', 'udemy', 'coursera', 'sekolah', 'kuliah', 'seminar', 'pelatihan'],
    category: 'Pendidikan',
    subcategory: 'Belajar & Buku',
    nature: 'need',
  },
  {
    keywords: ['netflix', 'spotify', 'youtube', 'disney', 'icloud', 'google one', 'chatgpt', 'langganan'],
    category: 'Langganan',
    subcategory: 'Layanan Digital',
    nature: 'want',
  },
];

export function categorizeTransactionDeterministic(input: {
  merchant: string;
  description?: string;
  type?: TransactionType;
}): CategorizationSuggestion {
  if (input.type === 'income') {
    return {
      category: 'Lainnya',
      subcategory: 'Pemasukan',
      nature: 'need',
      confidence: 0.95,
      reason: 'Transaksi pemasukan',
    };
  }
  if (input.type === 'transfer') {
    return {
      category: 'Lainnya',
      subcategory: 'Transfer Rekening',
      nature: 'need',
      confidence: 0.98,
      reason: 'Perpindahan saldo antar rekening sendiri',
    };
  }

  const text = `${input.merchant} ${input.description ?? ''}`.toLowerCase();
  for (const rule of RULES) {
    if (rule.keywords.some((kw) => text.includes(kw))) {
      return {
        category: rule.category,
        subcategory: rule.subcategory,
        nature: rule.nature,
        confidence: 0.85,
        reason: `Cocok dengan pola merchant/deskripsi "${rule.subcategory}"`,
      };
    }
  }

  return {
    category: 'Lainnya',
    subcategory: '',
    nature: 'unclassified',
    confidence: 0.45,
    reason: 'Belum dikenali otomatis; silakan pilih kategori dan sifat transaksi.',
  };
}

export function normalizePaymentMethod(raw?: string): PaymentMethod {
  const s = (raw ?? '').toLowerCase();
  if (s.includes('tunai') || s.includes('cash')) return 'Tunai';
  if (s.includes('dompet') || s.includes('gopay') || s.includes('ovo') || s.includes('dana') || s.includes('shopeepay') || s.includes('qris') || s.includes('wallet')) {
    return 'Dompet Digital';
  }
  if (s.includes('kartu') || s.includes('debit') || s.includes('kredit') || s.includes('card') || s.includes('visa') || s.includes('master')) {
    return 'Kartu Debit/Kredit';
  }
  return 'Transfer Bank';
}

export function isDuplicateCandidate(
  candidate: { date: string; merchant: string; amount: number; type: string },
  existing: Transaction[]
): boolean {
  const key = `${candidate.date}|${normalizeMerchantKey(candidate.merchant)}|${Math.round(candidate.amount)}|${candidate.type}`;
  return existing.some(
    (t) =>
      t.status === 'active' &&
      `${t.date}|${normalizeMerchantKey(t.merchant)}|${t.amount}|${t.type}` === key
  );
}
