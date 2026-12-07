import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type {
  AuditLog,
  Budget,
  Category,
  ImportHistoryRecord,
  PaymentMethod,
  RecurringOverride,
  SavingsGoal,
  Transaction,
  TransactionNature,
  TransactionSource,
  TransactionStatus,
  TransactionType,
  UserSettings,
} from '../src/types/finance.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'finance.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    color TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    merchant TEXT NOT NULL,
    amount INTEGER NOT NULL,
    type TEXT NOT NULL,
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL DEFAULT '',
    nature TEXT NOT NULL DEFAULT 'unclassified',
    description TEXT NOT NULL DEFAULT '',
    payment_method TEXT NOT NULL DEFAULT 'Transfer Bank',
    account TEXT NOT NULL DEFAULT 'BCA Utama',
    source TEXT NOT NULL DEFAULT 'manual',
    confidence REAL NOT NULL DEFAULT 1.0,
    status TEXT NOT NULL DEFAULT 'active',
    refund_of_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);
  CREATE INDEX IF NOT EXISTS idx_tx_status ON transactions(status);
  CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category);

  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    limit_amount INTEGER NOT NULL,
    warn_threshold INTEGER NOT NULL DEFAULT 70,
    near_threshold INTEGER NOT NULL DEFAULT 90,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(month, category)
  );

  CREATE TABLE IF NOT EXISTS savings_goals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    target_amount INTEGER NOT NULL,
    current_amount INTEGER NOT NULL DEFAULT 0,
    target_date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS recurring_overrides (
    id TEXT PRIMARY KEY,
    merchant_key TEXT NOT NULL UNIQUE,
    merchant_display TEXT NOT NULL,
    category TEXT NOT NULL,
    frequency TEXT NOT NULL,
    average_amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'detected',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS import_history (
    id TEXT PRIMARY KEY,
    filename TEXT NOT NULL,
    format TEXT NOT NULL,
    total_rows INTEGER NOT NULL,
    imported_rows INTEGER NOT NULL,
    duplicate_rows INTEGER NOT NULL,
    invalid_rows INTEGER NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    field_name TEXT NOT NULL,
    old_value TEXT NOT NULL,
    new_value TEXT NOT NULL,
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

export const DEFAULT_CATEGORIES: Array<{ name: string; color: string }> = [
  { name: 'Makan & Minum', color: '#2563EB' },
  { name: 'Transportasi', color: '#0891B2' },
  { name: 'Belanja Online', color: '#7C3AED' },
  { name: 'Tagihan & Pulsa', color: '#D97706' },
  { name: 'Kesehatan', color: '#16A34A' },
  { name: 'Hiburan', color: '#DB2777' },
  { name: 'Rumah Tangga', color: '#4F46E5' },
  { name: 'Pendidikan', color: '#0D9488' },
  { name: 'Langganan', color: '#EA580C' },
  { name: 'Lainnya', color: '#64748B' },
];

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function formatMonthOffset(offsetMonths: number, refDate = new Date()): string {
  const d = new Date(refDate.getFullYear(), refDate.getMonth() + offsetMonths, 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function padDay(yearMonth: string, day: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const maxDay = new Date(y, m, 0).getDate();
  const safeDay = Math.max(1, Math.min(day, maxDay));
  return `${yearMonth}-${String(safeDay).padStart(2, '0')}`;
}

export function ensureDefaultCategories(): void {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO categories (id, name, color, is_default, created_at)
    VALUES (?, ?, ?, 1, ?)
  `);
  const ts = nowIso();
  for (const cat of DEFAULT_CATEGORIES) {
    insert.run(makeId('CAT'), cat.name, cat.color, ts);
  }
}

export function getSetting(key: string, fallback: string): string {
  const row = db.prepare('SELECT value FROM user_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  db.prepare(`
    INSERT INTO user_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `).run(key, value, nowIso());
}

export function getUserSettings(): UserSettings {
  return {
    lastUpdatedAt: getSetting('lastUpdatedAt', nowIso()),
    updateStatus: getSetting('updateStatus', 'Data terbaru') as UserSettings['updateStatus'],
    onboardingCompleted: getSetting('onboardingCompleted', 'false') === 'true',
    defaultWarnThreshold: Number(getSetting('defaultWarnThreshold', '70')),
    defaultNearThreshold: Number(getSetting('defaultNearThreshold', '90')),
    theme: (getSetting('theme', 'light') === 'dark' ? 'dark' : 'light'),
  };
}

export function touchLastUpdated(status: UserSettings['updateStatus'] = 'Data terbaru'): void {
  setSetting('lastUpdatedAt', nowIso());
  setSetting('updateStatus', status);
}

export function addAuditLog(entry: {
  entityType: string;
  entityId: string;
  actor: string;
  action: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  summary: string;
}): void {
  db.prepare(`
    INSERT INTO audit_logs (id, entity_type, entity_id, actor, action, field_name, old_value, new_value, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    makeId('AUD'),
    entry.entityType,
    entry.entityId,
    entry.actor,
    entry.action,
    entry.fieldName,
    entry.oldValue,
    entry.newValue,
    entry.summary,
    nowIso()
  );
}

function mapTransactionRow(row: Record<string, unknown>): Transaction {
  return {
    id: String(row.id),
    date: String(row.date),
    time: String(row.time),
    merchant: String(row.merchant),
    amount: Number(row.amount),
    type: String(row.type) as TransactionType,
    category: String(row.category),
    subcategory: String(row.subcategory ?? ''),
    nature: String(row.nature) as TransactionNature,
    description: String(row.description ?? ''),
    paymentMethod: String(row.payment_method) as PaymentMethod,
    account: String(row.account ?? ''),
    source: String(row.source) as TransactionSource,
    confidence: Number(row.confidence ?? 1),
    status: String(row.status) as TransactionStatus,
    refundOfId: row.refund_of_id ? String(row.refund_of_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listAllTransactions(includeDeleted = false): Transaction[] {
  const sql = includeDeleted
    ? 'SELECT * FROM transactions ORDER BY date DESC, time DESC, created_at DESC'
    : "SELECT * FROM transactions WHERE status != 'deleted' ORDER BY date DESC, time DESC, created_at DESC";
  const rows = db.prepare(sql).all() as Array<Record<string, unknown>>;
  return rows.map(mapTransactionRow);
}

export function getTransactionById(id: string): Transaction | null {
  const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? mapTransactionRow(row) : null;
}

export function createTransaction(input: {
  id?: string;
  date: string;
  time: string;
  merchant: string;
  amount: number;
  type: TransactionType;
  category: string;
  subcategory?: string;
  nature?: TransactionNature;
  description?: string;
  paymentMethod?: PaymentMethod;
  account?: string;
  source?: TransactionSource;
  confidence?: number;
  status?: TransactionStatus;
  refundOfId?: string | null;
}, actor = 'Pengguna'): Transaction {
  const ts = nowIso();
  const id = input.id || makeId('TX');
  const cleanAmount = Math.max(0, Math.round(Number(input.amount) || 0));
  const row = {
    id,
    date: input.date,
    time: input.time || '12:00',
    merchant: input.merchant.trim(),
    amount: cleanAmount,
    type: input.type,
    category: input.category || 'Lainnya',
    subcategory: (input.subcategory || '').trim(),
    nature: input.nature || 'unclassified',
    description: (input.description || '').trim(),
    paymentMethod: input.paymentMethod || 'Transfer Bank',
    account: (input.account || 'BCA Utama').trim(),
    source: input.source || 'manual',
    confidence: typeof input.confidence === 'number' ? input.confidence : 1,
    status: input.status || 'active',
    refundOfId: input.refundOfId ?? null,
  };

  db.prepare(`
    INSERT INTO transactions (
      id, date, time, merchant, amount, type, category, subcategory,
      nature, description, payment_method, account, source, confidence,
      status, refund_of_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    row.id,
    row.date,
    row.time,
    row.merchant,
    row.amount,
    row.type,
    row.category,
    row.subcategory,
    row.nature,
    row.description,
    row.paymentMethod,
    row.account,
    row.source,
    row.confidence,
    row.status,
    row.refundOfId,
    ts,
    ts
  );

  addAuditLog({
    entityType: 'transaction',
    entityId: id,
    actor,
    action: 'create',
    fieldName: 'transaksi',
    oldValue: '-',
    newValue: `${row.merchant} (Rp ${cleanAmount.toLocaleString('id-ID')})`,
    summary: `Transaksi baru ditambahkan: ${row.merchant} sebesar Rp ${cleanAmount.toLocaleString('id-ID')}.`,
  });
  touchLastUpdated('Data terbaru');
  return getTransactionById(id)!;
}

export function updateTransaction(
  id: string,
  patch: Partial<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>,
  actor = 'Pengguna'
): Transaction | null {
  const existing = getTransactionById(id);
  if (!existing) return null;

  const updated: Transaction = {
    ...existing,
    ...patch,
    amount: patch.amount !== undefined ? Math.max(0, Math.round(Number(patch.amount) || 0)) : existing.amount,
    updatedAt: nowIso(),
  };

  db.prepare(`
    UPDATE transactions SET
      date = ?, time = ?, merchant = ?, amount = ?, type = ?,
      category = ?, subcategory = ?, nature = ?, description = ?,
      payment_method = ?, account = ?, source = ?, confidence = ?,
      status = ?, refund_of_id = ?, updated_at = ?
    WHERE id = ?
  `).run(
    updated.date,
    updated.time,
    updated.merchant,
    updated.amount,
    updated.type,
    updated.category,
    updated.subcategory,
    updated.nature,
    updated.description,
    updated.paymentMethod,
    updated.account,
    updated.source,
    updated.confidence,
    updated.status,
    updated.refundOfId,
    updated.updatedAt,
    id
  );

  const trackedFields: Array<{ key: keyof Transaction; label: string }> = [
    { key: 'category', label: 'Kategori transaksi' },
    { key: 'nature', label: 'Sifat transaksi' },
    { key: 'amount', label: 'Nominal transaksi' },
    { key: 'merchant', label: 'Merchant' },
    { key: 'description', label: 'Catatan transaksi' },
    { key: 'type', label: 'Jenis transaksi' },
    { key: 'status', label: 'Status transaksi' },
    { key: 'date', label: 'Tanggal transaksi' },
  ];

  const natureLabel = (n: string) =>
    n === 'need' ? 'Kebutuhan' : n === 'want' ? 'Keinginan' : 'Belum jelas';

  for (const field of trackedFields) {
    const prev = String(existing[field.key] ?? '');
    const next = String(updated[field.key] ?? '');
    if (prev !== next) {
      const displayPrev =
        field.key === 'nature'
          ? natureLabel(prev)
          : field.key === 'amount'
          ? `Rp ${Number(prev).toLocaleString('id-ID')}`
          : prev || '-';
      const displayNext =
        field.key === 'nature'
          ? natureLabel(next)
          : field.key === 'amount'
          ? `Rp ${Number(next).toLocaleString('id-ID')}`
          : next || '-';

      addAuditLog({
        entityType: 'transaction',
        entityId: id,
        actor,
        action: 'update',
        fieldName: field.label,
        oldValue: displayPrev,
        newValue: displayNext,
        summary: `${field.label} (${updated.merchant}) diubah dari ${displayPrev} menjadi ${displayNext}.`,
      });
    }
  }

  touchLastUpdated('Data terbaru');
  return getTransactionById(id);
}

export function softDeleteTransaction(id: string, actor = 'Pengguna'): Transaction | null {
  return updateTransaction(id, { status: 'deleted' }, actor);
}

export function restoreTransaction(id: string, actor = 'Pengguna'): Transaction | null {
  return updateTransaction(id, { status: 'active' }, actor);
}

export function listCategories(): Category[] {
  const rows = db.prepare('SELECT * FROM categories ORDER BY is_default DESC, name ASC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    color: String(r.color),
    isDefault: Number(r.is_default) === 1,
    createdAt: String(r.created_at),
  }));
}

export function createCategory(name: string, color: string): Category {
  const id = makeId('CAT');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO categories (id, name, color, is_default, created_at)
    VALUES (?, ?, ?, 0, ?)
  `).run(id, name.trim(), color || '#2563EB', ts);
  addAuditLog({
    entityType: 'category',
    entityId: id,
    actor: 'Pengguna',
    action: 'create',
    fieldName: 'Kategori',
    oldValue: '-',
    newValue: name.trim(),
    summary: `Kategori baru ditambahkan: ${name.trim()}.`,
  });
  return { id, name: name.trim(), color: color || '#2563EB', isDefault: false, createdAt: ts };
}

export function updateCategory(id: string, name: string, color: string): Category | null {
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const oldName = String(row.name);
  const newName = name.trim();
  db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ?').run(newName, color, id);
  if (oldName !== newName) {
    db.prepare('UPDATE transactions SET category = ? WHERE category = ?').run(newName, oldName);
    db.prepare('UPDATE budgets SET category = ? WHERE category = ?').run(newName, oldName);
    addAuditLog({
      entityType: 'category',
      entityId: id,
      actor: 'Pengguna',
      action: 'update',
      fieldName: 'Nama kategori',
      oldValue: oldName,
      newValue: newName,
      summary: `Kategori diubah dari ${oldName} menjadi ${newName}.`,
    });
  }
  return {
    id,
    name: newName,
    color,
    isDefault: Number(row.is_default) === 1,
    createdAt: String(row.created_at),
  };
}

export function deleteCategory(id: string): boolean {
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!row) return false;
  const oldName = String(row.name);
  db.prepare("UPDATE transactions SET category = 'Lainnya' WHERE category = ?").run(oldName);
  db.prepare('DELETE FROM budgets WHERE category = ?').run(oldName);
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  addAuditLog({
    entityType: 'category',
    entityId: id,
    actor: 'Pengguna',
    action: 'delete',
    fieldName: 'Kategori',
    oldValue: oldName,
    newValue: 'Lainnya',
    summary: `Kategori ${oldName} dihapus; transaksi terkait dipindahkan ke Lainnya.`,
  });
  return true;
}

export function listBudgets(month?: string): Budget[] {
  const rows = month
    ? (db.prepare('SELECT * FROM budgets WHERE month = ? ORDER BY category ASC').all(month) as Array<
        Record<string, unknown>
      >)
    : (db.prepare('SELECT * FROM budgets ORDER BY month DESC, category ASC').all() as Array<
        Record<string, unknown>
      >);
  return rows.map((r) => ({
    id: String(r.id),
    month: String(r.month),
    category: String(r.category),
    limitAmount: Number(r.limit_amount),
    warnThreshold: Number(r.warn_threshold),
    nearThreshold: Number(r.near_threshold),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function upsertBudget(input: {
  month: string;
  category: string;
  limitAmount: number;
  warnThreshold?: number;
  nearThreshold?: number;
}): Budget {
  const ts = nowIso();
  const limitAmount = Math.max(0, Math.round(Number(input.limitAmount) || 0));
  const warn = input.warnThreshold ?? 70;
  const near = input.nearThreshold ?? 90;
  const existing = db
    .prepare('SELECT * FROM budgets WHERE month = ? AND category = ?')
    .get(input.month, input.category) as Record<string, unknown> | undefined;

  if (existing) {
    db.prepare(`
      UPDATE budgets SET limit_amount = ?, warn_threshold = ?, near_threshold = ?, updated_at = ?
      WHERE id = ?
    `).run(limitAmount, warn, near, ts, String(existing.id));

    addAuditLog({
      entityType: 'budget',
      entityId: String(existing.id),
      actor: 'Pengguna',
      action: 'update',
      fieldName: 'Batas anggaran',
      oldValue: `Rp ${Number(existing.limit_amount).toLocaleString('id-ID')}`,
      newValue: `Rp ${limitAmount.toLocaleString('id-ID')}`,
      summary: `Anggaran ${input.category === '__TOTAL__' ? 'Bulanan Total' : input.category} (${input.month}) diubah menjadi Rp ${limitAmount.toLocaleString('id-ID')}.`,
    });

    return listBudgets(input.month).find((b) => b.id === String(existing.id))!;
  }

  const id = makeId('BGT');
  db.prepare(`
    INSERT INTO budgets (id, month, category, limit_amount, warn_threshold, near_threshold, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, input.month, input.category, limitAmount, warn, near, ts, ts);

  addAuditLog({
    entityType: 'budget',
    entityId: id,
    actor: 'Pengguna',
    action: 'create',
    fieldName: 'Batas anggaran',
    oldValue: 'Belum diisi',
    newValue: `Rp ${limitAmount.toLocaleString('id-ID')}`,
    summary: `Anggaran ${input.category === '__TOTAL__' ? 'Bulanan Total' : input.category} (${input.month}) ditetapkan sebesar Rp ${limitAmount.toLocaleString('id-ID')}.`,
  });

  return listBudgets(input.month).find((b) => b.id === id)!;
}

export function deleteBudget(id: string): boolean {
  const existing = db.prepare('SELECT * FROM budgets WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) return false;
  db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
  addAuditLog({
    entityType: 'budget',
    entityId: id,
    actor: 'Pengguna',
    action: 'delete',
    fieldName: 'Anggaran',
    oldValue: `${String(existing.category)} Rp ${Number(existing.limit_amount).toLocaleString('id-ID')}`,
    newValue: 'Dihapus',
    summary: `Anggaran ${String(existing.category)} (${String(existing.month)}) dihapus.`,
  });
  return true;
}

export function copyPreviousMonthBudgets(targetMonth: string, sourceMonth: string): number {
  const source = listBudgets(sourceMonth);
  let count = 0;
  for (const b of source) {
    upsertBudget({
      month: targetMonth,
      category: b.category,
      limitAmount: b.limitAmount,
      warnThreshold: b.warnThreshold,
      nearThreshold: b.nearThreshold,
    });
    count++;
  }
  return count;
}

export function listSavingsGoals(): SavingsGoal[] {
  const rows = db.prepare('SELECT * FROM savings_goals ORDER BY target_date ASC').all() as Array<
    Record<string, unknown>
  >;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    targetAmount: Number(r.target_amount),
    currentAmount: Number(r.current_amount),
    targetDate: String(r.target_date),
    note: String(r.note ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function createSavingsGoal(input: {
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  note?: string;
}): SavingsGoal {
  const id = makeId('GOL');
  const ts = nowIso();
  const targetAmount = Math.max(1, Math.round(Number(input.targetAmount) || 0));
  const currentAmount = Math.max(0, Math.round(Number(input.currentAmount) || 0));
  db.prepare(`
    INSERT INTO savings_goals (id, name, target_amount, current_amount, target_date, note, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, input.name.trim(), targetAmount, currentAmount, input.targetDate, (input.note || '').trim(), ts, ts);
  return listSavingsGoals().find((g) => g.id === id)!;
}

export function updateSavingsGoal(
  id: string,
  patch: Partial<Omit<SavingsGoal, 'id' | 'createdAt' | 'updatedAt'>>
): SavingsGoal | null {
  const existing = listSavingsGoals().find((g) => g.id === id);
  if (!existing) return null;
  const next = {
    ...existing,
    ...patch,
    targetAmount:
      patch.targetAmount !== undefined
        ? Math.max(1, Math.round(Number(patch.targetAmount) || 0))
        : existing.targetAmount,
    currentAmount:
      patch.currentAmount !== undefined
        ? Math.max(0, Math.round(Number(patch.currentAmount) || 0))
        : existing.currentAmount,
    updatedAt: nowIso(),
  };
  db.prepare(`
    UPDATE savings_goals SET name = ?, target_amount = ?, current_amount = ?, target_date = ?, note = ?, updated_at = ?
    WHERE id = ?
  `).run(next.name, next.targetAmount, next.currentAmount, next.targetDate, next.note, next.updatedAt, id);
  return listSavingsGoals().find((g) => g.id === id)!;
}

export function deleteSavingsGoal(id: string): boolean {
  const res = db.prepare('DELETE FROM savings_goals WHERE id = ?').run(id);
  return res.changes > 0;
}

export function listRecurringOverrides(): RecurringOverride[] {
  const rows = db.prepare('SELECT * FROM recurring_overrides').all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    merchantKey: String(r.merchant_key),
    merchantDisplay: String(r.merchant_display),
    category: String(r.category),
    frequency: String(r.frequency) as RecurringOverride['frequency'],
    averageAmount: Number(r.average_amount),
    status: String(r.status) as RecurringOverride['status'],
    updatedAt: String(r.updated_at),
  }));
}

export function upsertRecurringOverride(input: {
  merchantKey: string;
  merchantDisplay: string;
  category: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  averageAmount: number;
  status: 'detected' | 'confirmed' | 'rejected';
}): RecurringOverride {
  const ts = nowIso();
  const id = makeId('REC');
  db.prepare(`
    INSERT INTO recurring_overrides (id, merchant_key, merchant_display, category, frequency, average_amount, status, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(merchant_key) DO UPDATE SET
      merchant_display = excluded.merchant_display,
      category = excluded.category,
      frequency = excluded.frequency,
      average_amount = excluded.average_amount,
      status = excluded.status,
      updated_at = excluded.updated_at
  `).run(
    id,
    input.merchantKey,
    input.merchantDisplay,
    input.category,
    input.frequency,
    Math.round(input.averageAmount),
    input.status,
    ts
  );
  addAuditLog({
    entityType: 'recurring',
    entityId: input.merchantKey,
    actor: 'Pengguna',
    action: 'update',
    fieldName: 'Status pengeluaran berulang',
    oldValue: 'terdeteksi',
    newValue: input.status === 'confirmed' ? 'Dikonfirmasi' : input.status === 'rejected' ? 'Ditolak' : 'Terdeteksi',
    summary: `Pengeluaran berulang "${input.merchantDisplay}" ditandai sebagai ${input.status === 'confirmed' ? 'Dikonfirmasi' : input.status === 'rejected' ? 'Ditolak' : 'Terdeteksi'}.`,
  });
  return listRecurringOverrides().find((r) => r.merchantKey === input.merchantKey)!;
}

export function recordImportHistory(input: {
  filename: string;
  format: 'csv' | 'xlsx';
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  invalidRows: number;
  status: string;
}): ImportHistoryRecord {
  const id = makeId('IMP');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO import_history (id, filename, format, total_rows, imported_rows, duplicate_rows, invalid_rows, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.filename,
    input.format,
    input.totalRows,
    input.importedRows,
    input.duplicateRows,
    input.invalidRows,
    input.status,
    ts
  );
  return { id, ...input, createdAt: ts };
}

export function listImportHistory(limit = 20): ImportHistoryRecord[] {
  const rows = db
    .prepare('SELECT * FROM import_history ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    filename: String(r.filename),
    format: String(r.format) as 'csv' | 'xlsx',
    totalRows: Number(r.total_rows),
    importedRows: Number(r.imported_rows),
    duplicateRows: Number(r.duplicate_rows),
    invalidRows: Number(r.invalid_rows),
    status: String(r.status),
    createdAt: String(r.created_at),
  }));
}

export function listAuditLogs(limit = 40): AuditLog[] {
  const rows = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    entityType: String(r.entity_type),
    entityId: String(r.entity_id),
    actor: String(r.actor),
    action: String(r.action),
    fieldName: String(r.field_name),
    oldValue: String(r.old_value),
    newValue: String(r.new_value),
    summary: String(r.summary),
    createdAt: String(r.created_at),
  }));
}

export function exportFullBackup() {
  return {
    exportedAt: nowIso(),
    version: '1.0',
    categories: listCategories(),
    transactions: listAllTransactions(true),
    budgets: listBudgets(),
    savingsGoals: listSavingsGoals(),
    recurringOverrides: listRecurringOverrides(),
    importHistory: listImportHistory(100),
    settings: getUserSettings(),
  };
}

export function clearAllData(): void {
  db.exec(`
    DELETE FROM transactions;
    DELETE FROM budgets;
    DELETE FROM savings_goals;
    DELETE FROM recurring_overrides;
    DELETE FROM import_history;
    DELETE FROM audit_logs;
  `);
  ensureDefaultCategories();
  touchLastUpdated('Data terbaru');
}

export function restoreFromBackup(payload: {
  transactions?: Transaction[];
  budgets?: Budget[];
  savingsGoals?: SavingsGoal[];
  categories?: Category[];
}): { restoredTransactions: number; restoredBudgets: number; restoredGoals: number } {
  clearAllData();
  if (Array.isArray(payload.categories)) {
    const insCat = db.prepare(`
      INSERT OR IGNORE INTO categories (id, name, color, is_default, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const c of payload.categories) {
      insCat.run(c.id || makeId('CAT'), c.name, c.color || '#64748B', c.isDefault ? 1 : 0, c.createdAt || nowIso());
    }
  }
  let txCount = 0;
  if (Array.isArray(payload.transactions)) {
    const insTx = db.prepare(`
      INSERT OR REPLACE INTO transactions (
        id, date, time, merchant, amount, type, category, subcategory,
        nature, description, payment_method, account, source, confidence,
        status, refund_of_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of payload.transactions) {
      insTx.run(
        t.id || makeId('TX'),
        t.date,
        t.time || '12:00',
        t.merchant,
        Math.round(Number(t.amount) || 0),
        t.type,
        t.category || 'Lainnya',
        t.subcategory || '',
        t.nature || 'unclassified',
        t.description || '',
        t.paymentMethod || 'Transfer Bank',
        t.account || 'BCA Utama',
        t.source || 'imported',
        t.confidence ?? 1,
        t.status || 'active',
        t.refundOfId ?? null,
        t.createdAt || nowIso(),
        t.updatedAt || nowIso()
      );
      txCount++;
    }
  }
  let bCount = 0;
  if (Array.isArray(payload.budgets)) {
    for (const b of payload.budgets) {
      upsertBudget({
        month: b.month,
        category: b.category,
        limitAmount: b.limitAmount,
        warnThreshold: b.warnThreshold,
        nearThreshold: b.nearThreshold,
      });
      bCount++;
    }
  }
  let gCount = 0;
  if (Array.isArray(payload.savingsGoals)) {
    for (const g of payload.savingsGoals) {
      createSavingsGoal({
        name: g.name,
        targetAmount: g.targetAmount,
        currentAmount: g.currentAmount,
        targetDate: g.targetDate,
        note: g.note,
      });
      gCount++;
    }
  }
  addAuditLog({
    entityType: 'system',
    entityId: 'backup-restore',
    actor: 'Pengguna',
    action: 'restore',
    fieldName: 'Cadangan data',
    oldValue: '-',
    newValue: `${txCount} transaksi`,
    summary: `Pemulihan data berhasil: ${txCount} transaksi, ${bCount} anggaran, ${gCount} target tabungan.`,
  });
  touchLastUpdated('Data terbaru');
  return { restoredTransactions: txCount, restoredBudgets: bCount, restoredGoals: gCount };
}

export function seedSampleIndonesianData(force = false): void {
  ensureDefaultCategories();
  const countRow = db.prepare('SELECT COUNT(*) as cnt FROM transactions').get() as { cnt: number };
  const alreadySeeded = getSetting('initialSeedDone', 'false') === 'true';
  if (!force && (countRow.cnt > 0 || alreadySeeded)) {
    return;
  }

  if (force) {
    clearAllData();
  }

  const now = new Date();
  const curDay = now.getDate();
  const m0 = formatMonthOffset(0, now);
  const m1 = formatMonthOffset(-1, now);
  const m2 = formatMonthOffset(-2, now);
  const m3 = formatMonthOffset(-3, now);

  const rawTx: Array<{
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
  }> = [];

  const pushIfElapsed = (day: number, item: Omit<(typeof rawTx)[number], 'date'>) => {
    if (day <= curDay) {
      rawTx.push({ ...item, date: padDay(m0, day) });
    }
  };

  // Current month (m0) up to curDay so equivalent elapsed comparison is super crisp
  pushIfElapsed(1, {
    time: '09:15',
    merchant: 'PLN Pascabayar',
    amount: 345000,
    type: 'expense',
    category: 'Tagihan & Pulsa',
    subcategory: 'Listrik',
    nature: 'need',
    description: 'Tagihan listrik rumah bulanan',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });
  pushIfElapsed(1, {
    time: '12:20',
    merchant: 'Warteg Bahari',
    amount: 28000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Makan Siang',
    nature: 'need',
    description: 'Makan siang harian',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(2, {
    time: '07:45',
    merchant: 'Kopi Kenangan',
    amount: 24000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Kopi',
    nature: 'want',
    description: 'Kopi susu pagi hari kerja',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(2, {
    time: '18:10',
    merchant: 'Gojek Ride',
    amount: 32000,
    type: 'expense',
    category: 'Transportasi',
    subcategory: 'Ojek Online',
    nature: 'need',
    description: 'Pulang kerja',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(2, {
    time: '20:00',
    merchant: 'Transfer ke GoPay',
    amount: 500000,
    type: 'transfer',
    category: 'Lainnya',
    subcategory: 'Top Up',
    nature: 'need',
    description: 'Isi saldo GoPay dari BCA Utama (bukan pengeluaran)',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });
  pushIfElapsed(3, {
    time: '10:00',
    merchant: 'Indihome Telkom',
    amount: 385000,
    type: 'expense',
    category: 'Tagihan & Pulsa',
    subcategory: 'Internet Rumah',
    nature: 'need',
    description: 'Internet kerja dari rumah',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });
  pushIfElapsed(3, {
    time: '13:15',
    merchant: 'Kopi Kenangan',
    amount: 24000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Kopi',
    nature: 'want',
    description: 'Es kopi siang',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(4, {
    time: '19:30',
    merchant: 'GoFood Ayam Geprek',
    amount: 58000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Pesan Antar',
    nature: 'want',
    description: 'Pesan makan malam lembur',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(5, {
    time: '09:00',
    merchant: 'Netflix Indonesia',
    amount: 186000,
    type: 'expense',
    category: 'Langganan',
    subcategory: 'Streaming',
    nature: 'want',
    description: 'Langganan bulanan keluarga',
    paymentMethod: 'Kartu Debit/Kredit',
    account: 'BCA Utama',
  });
  pushIfElapsed(5, {
    time: '14:20',
    merchant: 'Tokopedia',
    amount: 645000,
    type: 'expense',
    category: 'Belanja Online',
    subcategory: 'Elektronik & Aksesoris',
    nature: 'want',
    description: 'Beli mouse wireless dan kabel charger',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });
  pushIfElapsed(6, {
    time: '11:45',
    merchant: 'Indomaret',
    amount: 142000,
    type: 'expense',
    category: 'Rumah Tangga',
    subcategory: 'Kebutuhan Harian',
    nature: 'need',
    description: 'Sabun, tisu, air galon, dan bahan dapur',
    paymentMethod: 'Tunai',
    account: 'Dompet Tunai',
  });
  pushIfElapsed(6, {
    time: '16:15',
    merchant: 'Tokopedia Refund',
    amount: 120000,
    type: 'refund',
    category: 'Belanja Online',
    subcategory: 'Pengembalian Dana',
    nature: 'want',
    description: 'Pengembalian dana sebagian karena stok kabel habis',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });
  pushIfElapsed(7, {
    time: '08:10',
    merchant: 'Kopi Kenangan',
    amount: 24000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Kopi',
    nature: 'want',
    description: 'Kopi pagi hari kerja',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(7, {
    time: '17:40',
    merchant: 'Pertamina SPBU',
    amount: 110000,
    type: 'expense',
    category: 'Transportasi',
    subcategory: 'BBM',
    nature: 'need',
    description: 'Isi bensin motor & mobil mingguan',
    paymentMethod: 'Dompet Digital',
    account: 'OVO',
  });
  pushIfElapsed(8, {
    time: '12:30',
    merchant: 'Apotek K-24',
    amount: 95000,
    type: 'expense',
    category: 'Kesehatan',
    subcategory: 'Obat & Vitamin',
    nature: 'need',
    description: 'Vitamin harian dan obat flu',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(9, {
    time: '19:45',
    merchant: 'Sushi Tei',
    amount: 285000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Restoran',
    nature: 'want',
    description: 'Makan malam bersama teman akhir pekan',
    paymentMethod: 'Kartu Debit/Kredit',
    account: 'BCA Utama',
  });
  pushIfElapsed(10, {
    time: '15:00',
    merchant: 'Spotify Premium',
    amount: 54990,
    type: 'expense',
    category: 'Langganan',
    subcategory: 'Musik',
    nature: 'want',
    description: 'Langganan musik bulanan',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(12, {
    time: '12:15',
    merchant: 'Shopee Mall',
    amount: 320000,
    type: 'expense',
    category: 'Belanja Online',
    subcategory: 'Pakaian',
    nature: 'unclassified',
    description: 'Beli kemeja kerja & kaos santai',
    paymentMethod: 'Dompet Digital',
    account: 'OVO',
  });
  pushIfElapsed(14, {
    time: '20:10',
    merchant: 'Bioskop XXI',
    amount: 130000,
    type: 'expense',
    category: 'Hiburan',
    subcategory: 'Film',
    nature: 'want',
    description: 'Tiket nonton & popcorn',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(15, {
    time: '08:15',
    merchant: 'Kopi Kenangan',
    amount: 24000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Kopi',
    nature: 'want',
    description: 'Kopi pagi',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(16, {
    time: '13:05',
    merchant: 'Gramedia',
    amount: 165000,
    type: 'expense',
    category: 'Pendidikan',
    subcategory: 'Buku',
    nature: 'unclassified',
    description: 'Buku pengembangan karier dan catatan',
    paymentMethod: 'Kartu Debit/Kredit',
    account: 'BCA Utama',
  });
  pushIfElapsed(18, {
    time: '18:25',
    merchant: 'GoFood Martabak',
    amount: 82000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Pesan Antar',
    nature: 'want',
    description: 'Camilan malam',
    paymentMethod: 'Dompet Digital',
    account: 'GoPay',
  });
  pushIfElapsed(20, {
    time: '11:00',
    merchant: 'Superindo',
    amount: 295000,
    type: 'expense',
    category: 'Rumah Tangga',
    subcategory: 'Belanja Bulanan',
    nature: 'need',
    description: 'Beras, minyak goreng, telur, dan sayur',
    paymentMethod: 'Kartu Debit/Kredit',
    account: 'BCA Utama',
  });
  pushIfElapsed(22, {
    time: '09:30',
    merchant: 'Telkomsel Halo',
    amount: 165000,
    type: 'expense',
    category: 'Tagihan & Pulsa',
    subcategory: 'Paket Data',
    nature: 'need',
    description: 'Paket data seluler bulanan',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });
  pushIfElapsed(24, {
    time: '19:15',
    merchant: 'GrabFood Bakmi',
    amount: 64000,
    type: 'expense',
    category: 'Makan & Minum',
    subcategory: 'Pesan Antar',
    nature: 'want',
    description: 'Makan malam praktis',
    paymentMethod: 'Dompet Digital',
    account: 'OVO',
  });
  pushIfElapsed(26, {
    time: '14:10',
    merchant: 'Tokopedia',
    amount: 215000,
    type: 'expense',
    category: 'Belanja Online',
    subcategory: 'Perlengkapan Rumah',
    nature: 'unclassified',
    description: 'Rak penyimpanan meja kerja',
    paymentMethod: 'Transfer Bank',
    account: 'BCA Utama',
  });

  // Historical complete months (m1, m2, m3)
  const pastMonths = [
    { month: m1, foodScale: 0.85, shopScale: 0.8 },
    { month: m2, foodScale: 0.9, shopScale: 1.1 },
    { month: m3, foodScale: 0.82, shopScale: 0.75 },
  ];

  for (const pm of pastMonths) {
    rawTx.push(
      {
        date: padDay(pm.month, 1),
        time: '09:20',
        merchant: 'PLN Pascabayar',
        amount: 330000,
        type: 'expense',
        category: 'Tagihan & Pulsa',
        subcategory: 'Listrik',
        nature: 'need',
        description: 'Tagihan listrik rumah',
        paymentMethod: 'Transfer Bank',
        account: 'BCA Utama',
      },
      {
        date: padDay(pm.month, 2),
        time: '07:50',
        merchant: 'Kopi Kenangan',
        amount: 24000,
        type: 'expense',
        category: 'Makan & Minum',
        subcategory: 'Kopi',
        nature: 'want',
        description: 'Kopi pagi',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      },
      {
        date: padDay(pm.month, 3),
        time: '10:05',
        merchant: 'Indihome Telkom',
        amount: 385000,
        type: 'expense',
        category: 'Tagihan & Pulsa',
        subcategory: 'Internet Rumah',
        nature: 'need',
        description: 'Internet bulanan',
        paymentMethod: 'Transfer Bank',
        account: 'BCA Utama',
      },
      {
        date: padDay(pm.month, 5),
        time: '09:00',
        merchant: 'Netflix Indonesia',
        amount: 186000,
        type: 'expense',
        category: 'Langganan',
        subcategory: 'Streaming',
        nature: 'want',
        description: 'Langganan bulanan',
        paymentMethod: 'Kartu Debit/Kredit',
        account: 'BCA Utama',
      },
      {
        date: padDay(pm.month, 6),
        time: '12:30',
        merchant: 'Warteg Bahari',
        amount: Math.round(180000 * pm.foodScale),
        type: 'expense',
        category: 'Makan & Minum',
        subcategory: 'Makan Harian',
        nature: 'need',
        description: 'Makan siang minggu pertama',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      },
      {
        date: padDay(pm.month, 7),
        time: '17:30',
        merchant: 'Pertamina SPBU',
        amount: 105000,
        type: 'expense',
        category: 'Transportasi',
        subcategory: 'BBM',
        nature: 'need',
        description: 'Bensin kendaraan',
        paymentMethod: 'Dompet Digital',
        account: 'OVO',
      },
      {
        date: padDay(pm.month, 10),
        time: '15:00',
        merchant: 'Spotify Premium',
        amount: 54990,
        type: 'expense',
        category: 'Langganan',
        subcategory: 'Musik',
        nature: 'want',
        description: 'Langganan musik',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      },
      {
        date: padDay(pm.month, 12),
        time: '13:00',
        merchant: 'Tokopedia',
        amount: Math.round(420000 * pm.shopScale),
        type: 'expense',
        category: 'Belanja Online',
        subcategory: 'Kebutuhan Kerja',
        nature: 'want',
        description: 'Belanja kebutuhan bulanan online',
        paymentMethod: 'Transfer Bank',
        account: 'BCA Utama',
      },
      {
        date: padDay(pm.month, 14),
        time: '18:20',
        merchant: 'Superindo',
        amount: 460000,
        type: 'expense',
        category: 'Rumah Tangga',
        subcategory: 'Belanja Bulanan',
        nature: 'need',
        description: 'Kebutuhan dapur dan rumah tangga',
        paymentMethod: 'Kartu Debit/Kredit',
        account: 'BCA Utama',
      },
      {
        date: padDay(pm.month, 18),
        time: '19:00',
        merchant: 'GoFood Ayam Geprek',
        amount: Math.round(145000 * pm.foodScale),
        type: 'expense',
        category: 'Makan & Minum',
        subcategory: 'Pesan Antar',
        nature: 'want',
        description: 'Pesan makan malam',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      },
      {
        date: padDay(pm.month, 20),
        time: '08:05',
        merchant: 'Kopi Kenangan',
        amount: 24000,
        type: 'expense',
        category: 'Makan & Minum',
        subcategory: 'Kopi',
        nature: 'want',
        description: 'Kopi susu pagi',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      },
      {
        date: padDay(pm.month, 22),
        time: '09:30',
        merchant: 'Telkomsel Halo',
        amount: 165000,
        type: 'expense',
        category: 'Tagihan & Pulsa',
        subcategory: 'Paket Data',
        nature: 'need',
        description: 'Paket data bulanan',
        paymentMethod: 'Transfer Bank',
        account: 'BCA Utama',
      },
      {
        date: padDay(pm.month, 25),
        time: '19:40',
        merchant: 'Bioskop XXI',
        amount: 110000,
        type: 'expense',
        category: 'Hiburan',
        subcategory: 'Film',
        nature: 'want',
        description: 'Nonton akhir pekan',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      },
      {
        date: padDay(pm.month, 27),
        time: '16:10',
        merchant: 'Gojek Ride',
        amount: 95000,
        type: 'expense',
        category: 'Transportasi',
        subcategory: 'Ojek Online',
        nature: 'need',
        description: 'Transportasi harian',
        paymentMethod: 'Dompet Digital',
        account: 'GoPay',
      }
    );
  }

  const insTx = db.prepare(`
    INSERT INTO transactions (
      id, date, time, merchant, amount, type, category, subcategory,
      nature, description, payment_method, account, source, confidence,
      status, refund_of_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', 0.95, 'active', NULL, ?, ?)
  `);
  const ts = nowIso();
  for (const t of rawTx) {
    insTx.run(
      makeId('TX'),
      t.date,
      t.time,
      t.merchant,
      t.amount,
      t.type,
      t.category,
      t.subcategory,
      t.nature,
      t.description,
      t.paymentMethod,
      t.account,
      ts,
      ts
    );
  }

  // Budgets for m0 and m1 (leaving Kesehatan & Pendidikan unbudgeted so "Belum diisi — isi di sini." appears naturally)
  const budgetSeeds = [
    { category: '__TOTAL__', limit: 5000000 },
    { category: 'Makan & Minum', limit: 1200000 },
    { category: 'Transportasi', limit: 450000 },
    { category: 'Belanja Online', limit: 700000 },
    { category: 'Tagihan & Pulsa', limit: 950000 },
    { category: 'Hiburan', limit: 300000 },
    { category: 'Rumah Tangga', limit: 600000 },
    { category: 'Langganan', limit: 250000 },
  ];
  for (const m of [m0, m1]) {
    for (const b of budgetSeeds) {
      db.prepare(`
        INSERT OR IGNORE INTO budgets (id, month, category, limit_amount, warn_threshold, near_threshold, created_at, updated_at)
        VALUES (?, ?, ?, ?, 70, 90, ?, ?)
      `).run(makeId('BGT'), m, b.category, b.limit, ts, ts);
    }
  }

  // Savings Goals
  const future6m = new Date(now.getFullYear(), now.getMonth() + 6, 1).toISOString().slice(0, 10);
  const future10m = new Date(now.getFullYear(), now.getMonth() + 10, 1).toISOString().slice(0, 10);
  createSavingsGoal({
    name: 'Dana Darurat 6 Bulan',
    targetAmount: 24000000,
    currentAmount: 14500000,
    targetDate: future10m,
    note: 'Saldo tabungan terpisah yang dicatat manual oleh pengguna',
  });
  createSavingsGoal({
    name: 'Laptop Kerja Baru',
    targetAmount: 12000000,
    currentAmount: 5500000,
    targetDate: future6m,
    note: 'Untuk menunjang produktivitas kerja',
  });

  addAuditLog({
    entityType: 'system',
    entityId: 'initial-seed',
    actor: 'Sistem',
    action: 'create',
    fieldName: 'Data awal',
    oldValue: '-',
    newValue: `${rawTx.length} transaksi`,
    summary: `Data contoh keuangan Indonesia dimuat (${rawTx.length} transaksi across 4 bulan) agar langsung bisa dijelajahi.`,
  });

  setSetting('initialSeedDone', 'true');
  touchLastUpdated('Data terbaru');
}

seedSampleIndonesianData(false);
db.prepare("DELETE FROM transactions WHERE type = 'income'").run();
