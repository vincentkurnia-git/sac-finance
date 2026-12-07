import express from 'express';
import {
  clearAllData,
  copyPreviousMonthBudgets,
  createCategory,
  createSavingsGoal,
  createTransaction,
  deleteBudget,
  deleteCategory,
  deleteSavingsGoal,
  exportFullBackup,
  getTransactionById,
  getUserSettings,
  listAllTransactions,
  listBudgets,
  listCategories,
  listSavingsGoals,
  recordImportHistory,
  restoreFromBackup,
  restoreTransaction,
  seedSampleIndonesianData,
  setSetting,
  softDeleteTransaction,
  touchLastUpdated,
  updateCategory,
  updateSavingsGoal,
  updateTransaction,
  upsertBudget,
  upsertRecurringOverride,
} from './db.ts';
import { buildDashboardSummary } from './calculationEngine.ts';
import { categorizeTransactionDeterministic } from './skills/transactionCategorizer.ts';
import { validateImportRows } from './skills/dataValidator.ts';
import { askFinancialAssistant } from './skills/financialAssistant.ts';
import { HERMES_AGENT_SKILLS } from './skills/hermesRegistry.ts';
import type {
  PaymentMethod,
  TransactionNature,
  TransactionStatus,
  TransactionType,
} from '../src/types/finance.ts';

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'sac-kasflow-finance-api' });
  });

  router.get('/hermes/skills', (_req, res) => {
    res.json({ skills: HERMES_AGENT_SKILLS });
  });

  router.get('/dashboard', (req, res) => {
    try {
      const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month)
        ? req.query.month
        : undefined;
      const summary = buildDashboardSummary(month);
      const categories = listCategories();
      const transactions = listAllTransactions(true);
      res.json({ summary, categories, transactions });
    } catch (err) {
      console.error('Dashboard error:', err);
      res.status(500).json({ error: 'Gagal memuat ringkasan dasbor keuangan.' });
    }
  });

  router.get('/transactions', (req, res) => {
    try {
      const includeDeleted = req.query.includeDeleted === 'true';
      let rows = listAllTransactions(includeDeleted);

      const {
        month,
        startDate,
        endDate,
        category,
        subcategory,
        nature,
        merchant,
        minAmount,
        maxAmount,
        paymentMethod,
        type,
        search,
        sortBy,
        sortDir,
      } = req.query;

      if (typeof month === 'string' && /^\d{4}-\d{2}$/.test(month)) {
        rows = rows.filter((t) => t.date.startsWith(month));
      }
      if (typeof startDate === 'string' && startDate) {
        rows = rows.filter((t) => t.date >= startDate);
      }
      if (typeof endDate === 'string' && endDate) {
        rows = rows.filter((t) => t.date <= endDate);
      }
      if (typeof category === 'string' && category && category !== 'ALL') {
        rows = rows.filter((t) => t.category === category);
      }
      if (typeof subcategory === 'string' && subcategory) {
        const subLower = subcategory.toLowerCase();
        rows = rows.filter((t) => t.subcategory.toLowerCase().includes(subLower));
      }
      if (typeof nature === 'string' && nature && nature !== 'ALL') {
        rows = rows.filter((t) => t.nature === nature);
      }
      if (typeof merchant === 'string' && merchant) {
        const mLower = merchant.toLowerCase();
        rows = rows.filter((t) => t.merchant.toLowerCase().includes(mLower));
      }
      if (typeof minAmount === 'string' && minAmount !== '') {
        const min = Number(minAmount);
        if (Number.isFinite(min)) rows = rows.filter((t) => t.amount >= min);
      }
      if (typeof maxAmount === 'string' && maxAmount !== '') {
        const max = Number(maxAmount);
        if (Number.isFinite(max)) rows = rows.filter((t) => t.amount <= max);
      }
      if (typeof paymentMethod === 'string' && paymentMethod && paymentMethod !== 'ALL') {
        rows = rows.filter((t) => t.paymentMethod === paymentMethod);
      }
      if (typeof type === 'string' && type && type !== 'ALL') {
        rows = rows.filter((t) => t.type === type);
      }
      if (typeof search === 'string' && search.trim()) {
        const q = search.trim().toLowerCase();
        rows = rows.filter(
          (t) =>
            t.merchant.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q) ||
            t.subcategory.toLowerCase().includes(q) ||
            t.description.toLowerCase().includes(q)
        );
      }

      const dir = sortDir === 'asc' ? 1 : -1;
      rows.sort((a, b) => {
        if (sortBy === 'amount') return (a.amount - b.amount) * dir;
        const cmp = a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
        return cmp * dir;
      });

      res.json({ transactions: rows });
    } catch (err) {
      console.error('List transactions error:', err);
      res.status(500).json({ error: 'Gagal memuat daftar transaksi.' });
    }
  });

  router.post('/transactions/suggest', (req, res) => {
    const merchant = typeof req.body?.merchant === 'string' ? req.body.merchant : '';
    const description = typeof req.body?.description === 'string' ? req.body.description : '';
    const type = (req.body?.type as TransactionType) || 'expense';
    res.json(categorizeTransactionDeterministic({ merchant, description, type }));
  });

  router.post('/transactions', (req, res) => {
    try {
      const body = req.body ?? {};
      const date = typeof body.date === 'string' ? body.date.trim() : '';
      const merchant = typeof body.merchant === 'string' ? body.merchant.trim() : '';
      const amount = Number(body.amount);

      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({ error: 'Format tanggal harus YYYY-MM-DD.' });
        return;
      }
      if (!merchant) {
        res.status(400).json({ error: 'Nama merchant atau tujuan transaksi wajib diisi.' });
        return;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        res.status(400).json({ error: 'Nominal transaksi harus lebih besar dari Rp 0.' });
        return;
      }

      const txType: TransactionType = ['expense', 'transfer', 'refund'].includes(body.type)
        ? body.type
        : 'expense';

      const suggestion = categorizeTransactionDeterministic({
        merchant,
        description: typeof body.description === 'string' ? body.description : '',
        type: txType,
      });

      const created = createTransaction({
        date,
        time: typeof body.time === 'string' && /^\d{2}:\d{2}$/.test(body.time) ? body.time : '12:00',
        merchant,
        amount,
        type: txType,
        category: typeof body.category === 'string' && body.category.trim() ? body.category.trim() : suggestion.category,
        subcategory: typeof body.subcategory === 'string' ? body.subcategory : suggestion.subcategory,
        nature: (['need', 'want', 'unclassified'].includes(body.nature)
          ? body.nature
          : suggestion.nature) as TransactionNature,
        description: typeof body.description === 'string' ? body.description : '',
        paymentMethod: (body.paymentMethod || 'Transfer Bank') as PaymentMethod,
        account: typeof body.account === 'string' ? body.account : 'BCA Utama',
        source: 'manual',
        confidence: typeof body.category === 'string' && body.category.trim() ? 1 : suggestion.confidence,
        status: (['active', 'cancelled'].includes(body.status) ? body.status : 'active') as TransactionStatus,
        refundOfId: typeof body.refundOfId === 'string' ? body.refundOfId : null,
      });

      res.status(201).json({ transaction: created });
    } catch (err) {
      console.error('Create transaction error:', err);
      res.status(500).json({ error: 'Gagal menyimpan transaksi baru.' });
    }
  });

  router.patch('/transactions/:id', (req, res) => {
    try {
      const id = req.params.id;
      const existing = getTransactionById(id);
      if (!existing) {
        res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
        return;
      }

      const body = req.body ?? {};
      if (body.amount !== undefined && (!Number.isFinite(Number(body.amount)) || Number(body.amount) <= 0)) {
        res.status(400).json({ error: 'Nominal transaksi harus lebih besar dari Rp 0.' });
        return;
      }

      const updated = updateTransaction(id, {
        date: typeof body.date === 'string' ? body.date : existing.date,
        time: typeof body.time === 'string' ? body.time : existing.time,
        merchant: typeof body.merchant === 'string' && body.merchant.trim() ? body.merchant.trim() : existing.merchant,
        amount: body.amount !== undefined ? Number(body.amount) : existing.amount,
        type: ['expense', 'transfer', 'refund'].includes(body.type) ? body.type : existing.type,
        category: typeof body.category === 'string' ? body.category : existing.category,
        subcategory: typeof body.subcategory === 'string' ? body.subcategory : existing.subcategory,
        nature: ['need', 'want', 'unclassified'].includes(body.nature) ? body.nature : existing.nature,
        description: typeof body.description === 'string' ? body.description : existing.description,
        paymentMethod: body.paymentMethod ?? existing.paymentMethod,
        account: typeof body.account === 'string' ? body.account : existing.account,
        status: ['active', 'cancelled', 'deleted'].includes(body.status) ? body.status : existing.status,
      });

      res.json({ transaction: updated });
    } catch (err) {
      console.error('Update transaction error:', err);
      res.status(500).json({ error: 'Gagal memperbarui transaksi.' });
    }
  });

  router.delete('/transactions/:id', (req, res) => {
    const deleted = softDeleteTransaction(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      return;
    }
    res.json({ transaction: deleted });
  });

  router.post('/transactions/:id/restore', (req, res) => {
    const restored = restoreTransaction(req.params.id);
    if (!restored) {
      res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
      return;
    }
    res.json({ transaction: restored });
  });

  router.post('/transactions/batch-update', (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
    const patch = req.body?.patch ?? {};
    let updatedCount = 0;
    for (const id of ids) {
      if (typeof id !== 'string') continue;
      const resTx = updateTransaction(id, {
        ...(patch.nature ? { nature: patch.nature } : {}),
        ...(patch.category ? { category: patch.category } : {}),
        ...(patch.status ? { status: patch.status } : {}),
      });
      if (resTx) updatedCount++;
    }
    res.json({ updatedCount });
  });

  router.post('/import/preview', (req, res) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rows.length === 0) {
        res.status(400).json({ error: 'Berkas tidak berisi baris data transaksi.' });
        return;
      }
      if (rows.length > 2000) {
        res.status(400).json({ error: 'Maksimal 2.000 baris transaksi per sekali impor.' });
        return;
      }
      const existing = listAllTransactions(false);
      const validCats = listCategories().map((c) => c.name);
      const validated = validateImportRows(rows, existing, validCats);
      res.json({
        preview: validated,
        stats: {
          total: validated.length,
          valid: validated.filter((r) => r.valid && !r.isDuplicate).length,
          duplicates: validated.filter((r) => r.isDuplicate).length,
          invalid: validated.filter((r) => !r.valid).length,
        },
      });
    } catch (err) {
      console.error('Import preview error:', err);
      res.status(500).json({ error: 'Gagal memvalidasi berkas impor.' });
    }
  });

  router.post('/import/confirm', (req, res) => {
    try {
      const filename = typeof req.body?.filename === 'string' ? req.body.filename : 'impor-data';
      const format = req.body?.format === 'xlsx' ? 'xlsx' : 'csv';
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      const totalRows = Number(req.body?.totalRows ?? rows.length);
      const duplicateRows = Number(req.body?.duplicateRows ?? 0);
      const invalidRows = Number(req.body?.invalidRows ?? 0);

      let importedCount = 0;
      for (const r of rows) {
        if (!r || !r.date || !r.merchant || !r.amount || Number(r.amount) <= 0) continue;
        createTransaction(
          {
            date: String(r.date),
            time: String(r.time || '12:00'),
            merchant: String(r.merchant),
            amount: Number(r.amount),
            type: r.type || 'expense',
            category: String(r.category || 'Lainnya'),
            subcategory: String(r.subcategory || ''),
            nature: r.nature || 'unclassified',
            description: String(r.description || ''),
            paymentMethod: r.paymentMethod || 'Transfer Bank',
            account: String(r.account || 'BCA Utama'),
            source: 'imported',
            confidence: typeof r.confidence === 'number' ? r.confidence : 0.85,
          },
          'Impor Berkas'
        );
        importedCount++;
      }

      const history = recordImportHistory({
        filename,
        format,
        totalRows,
        importedRows: importedCount,
        duplicateRows,
        invalidRows,
        status: importedCount > 0 ? 'Berhasil disimpan' : 'Tidak ada baris baru disimpan',
      });
      touchLastUpdated('Data terbaru');

      res.status(201).json({ importedCount, history });
    } catch (err) {
      console.error('Import confirm error:', err);
      touchLastUpdated('Pembaruan gagal');
      res.status(500).json({ error: 'Gagal menyimpan data impor.' });
    }
  });

  router.get('/categories', (_req, res) => {
    res.json({ categories: listCategories() });
  });

  router.post('/categories', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const color = typeof req.body?.color === 'string' ? req.body.color.trim() : '#2563EB';
    if (!name) {
      res.status(400).json({ error: 'Nama kategori wajib diisi.' });
      return;
    }
    try {
      const cat = createCategory(name, color);
      res.status(201).json({ category: cat });
    } catch {
      res.status(400).json({ error: 'Kategori dengan nama tersebut sudah ada.' });
    }
  });

  router.put('/categories/:id', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const color = typeof req.body?.color === 'string' ? req.body.color.trim() : '#2563EB';
    if (!name) {
      res.status(400).json({ error: 'Nama kategori wajib diisi.' });
      return;
    }
    const updated = updateCategory(req.params.id, name, color);
    if (!updated) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    res.json({ category: updated });
  });

  router.delete('/categories/:id', (req, res) => {
    const ok = deleteCategory(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Kategori tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  router.get('/budgets', (req, res) => {
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    res.json({ budgets: listBudgets(month) });
  });

  router.post('/budgets', (req, res) => {
    const month = typeof req.body?.month === 'string' ? req.body.month : '';
    const category = typeof req.body?.category === 'string' ? req.body.category : '';
    const limitAmount = Number(req.body?.limitAmount);
    if (!/^\d{4}-\d{2}$/.test(month) || !category || !Number.isFinite(limitAmount) || limitAmount <= 0) {
      res.status(400).json({ error: 'Bulan, kategori, dan batas anggaran (> Rp 0) wajib diisi.' });
      return;
    }
    const budget = upsertBudget({
      month,
      category,
      limitAmount,
      warnThreshold: req.body?.warnThreshold !== undefined ? Number(req.body.warnThreshold) : 70,
      nearThreshold: req.body?.nearThreshold !== undefined ? Number(req.body.nearThreshold) : 90,
    });
    res.status(201).json({ budget });
  });

  router.delete('/budgets/:id', (req, res) => {
    const ok = deleteBudget(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Anggaran tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/budgets/copy', (req, res) => {
    const targetMonth = typeof req.body?.targetMonth === 'string' ? req.body.targetMonth : '';
    const sourceMonth = typeof req.body?.sourceMonth === 'string' ? req.body.sourceMonth : '';
    if (!/^\d{4}-\d{2}$/.test(targetMonth) || !/^\d{4}-\d{2}$/.test(sourceMonth)) {
      res.status(400).json({ error: 'Format bulan sumber dan tujuan tidak valid.' });
      return;
    }
    const copiedCount = copyPreviousMonthBudgets(targetMonth, sourceMonth);
    res.json({ copiedCount });
  });

  router.get('/goals', (_req, res) => {
    res.json({ goals: listSavingsGoals() });
  });

  router.post('/goals', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const targetAmount = Number(req.body?.targetAmount);
    const currentAmount = Number(req.body?.currentAmount ?? 0);
    const targetDate = typeof req.body?.targetDate === 'string' ? req.body.targetDate : '';
    if (!name || !Number.isFinite(targetAmount) || targetAmount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      res.status(400).json({ error: 'Nama target, nominal target, dan tanggal target wajib diisi dengan benar.' });
      return;
    }
    const goal = createSavingsGoal({
      name,
      targetAmount,
      currentAmount: Number.isFinite(currentAmount) ? currentAmount : 0,
      targetDate,
      note: typeof req.body?.note === 'string' ? req.body.note : '',
    });
    res.status(201).json({ goal });
  });

  router.patch('/goals/:id', (req, res) => {
    const updated = updateSavingsGoal(req.params.id, {
      name: typeof req.body?.name === 'string' ? req.body.name : undefined,
      targetAmount: req.body?.targetAmount !== undefined ? Number(req.body.targetAmount) : undefined,
      currentAmount: req.body?.currentAmount !== undefined ? Number(req.body.currentAmount) : undefined,
      targetDate: typeof req.body?.targetDate === 'string' ? req.body.targetDate : undefined,
      note: typeof req.body?.note === 'string' ? req.body.note : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
      return;
    }
    res.json({ goal: updated });
  });

  router.delete('/goals/:id', (req, res) => {
    const ok = deleteSavingsGoal(req.params.id);
    if (!ok) {
      res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
      return;
    }
    res.json({ ok: true });
  });

  router.post('/recurring/status', (req, res) => {
    const { merchantKey, merchantDisplay, category, frequency, averageAmount, status } = req.body ?? {};
    if (!merchantKey || !merchantDisplay || !['detected', 'confirmed', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'Data konfirmasi pengeluaran berulang tidak valid.' });
      return;
    }
    const saved = upsertRecurringOverride({
      merchantKey: String(merchantKey),
      merchantDisplay: String(merchantDisplay),
      category: String(category || 'Lainnya'),
      frequency: ['daily', 'weekly', 'monthly'].includes(frequency) ? frequency : 'monthly',
      averageAmount: Number(averageAmount) || 0,
      status,
    });
    res.json({ recurringOverride: saved });
  });

  router.post('/assistant/ask', async (req, res) => {
    try {
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const month = typeof req.body?.month === 'string' ? req.body.month : undefined;
      const history = Array.isArray(req.body?.history) ? req.body.history : [];
      if (!question) {
        res.status(400).json({ error: 'Tuliskan pertanyaan Anda terlebih dahulu.' });
        return;
      }

      const summary = buildDashboardSummary(month);
      const txs = listAllTransactions(false)
        .filter((t) => t.status === 'active' && t.date.startsWith(summary.selectedMonth))
        .map((t) => ({
          date: t.date,
          merchant: t.merchant,
          amount: t.amount,
          type: t.type,
          category: t.category,
          nature: t.nature,
          description: t.description,
        }));

      const result = await askFinancialAssistant({
        question,
        history,
        summary,
        transactionsContext: txs,
      });

      res.json(result);
    } catch (err) {
      console.error('Assistant route error:', err);
      res.status(500).json({ error: 'Gagal memproses pertanyaan ke asisten keuangan.' });
    }
  });

  router.get('/settings', (_req, res) => {
    res.json({ settings: getUserSettings() });
  });

  router.patch('/settings', (req, res) => {
    const body = req.body ?? {};
    if (body.onboardingCompleted !== undefined) {
      setSetting('onboardingCompleted', body.onboardingCompleted ? 'true' : 'false');
    }
    if (body.defaultWarnThreshold !== undefined) {
      setSetting('defaultWarnThreshold', String(Math.min(95, Math.max(10, Number(body.defaultWarnThreshold) || 70))));
    }
    if (body.defaultNearThreshold !== undefined) {
      setSetting('defaultNearThreshold', String(Math.min(99, Math.max(20, Number(body.defaultNearThreshold) || 90))));
    }
    if (body.theme === 'light' || body.theme === 'dark') {
      setSetting('theme', body.theme);
    }
    if (body.updateStatus) {
      touchLastUpdated(body.updateStatus);
    }
    res.json({ settings: getUserSettings() });
  });

  router.get('/backup/export', (_req, res) => {
    const backup = exportFullBackup();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="sac-kasflow-backup-${new Date().toISOString().slice(0, 10)}.json"`);
    res.send(JSON.stringify(backup, null, 2));
  });

  router.post('/backup/restore', (req, res) => {
    try {
      const payload = req.body;
      if (!payload || !Array.isArray(payload.transactions)) {
        res.status(400).json({ error: 'Format berkas cadangan JSON tidak valid.' });
        return;
      }
      const result = restoreFromBackup(payload);
      res.json({ ok: true, ...result });
    } catch (err) {
      console.error('Restore error:', err);
      res.status(500).json({ error: 'Gagal memulihkan data cadangan.' });
    }
  });

  router.post('/system/reset-sample', (_req, res) => {
    seedSampleIndonesianData(true);
    res.json({ ok: true });
  });

  router.post('/system/clear-all', (_req, res) => {
    clearAllData();
    res.json({ ok: true });
  });

  return router;
}
