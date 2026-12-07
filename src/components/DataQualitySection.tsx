import { useState } from 'react';
import { Download, RefreshCw, RotateCcw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import type { DashboardSummary } from '../types/finance';
import { formatDateTimeId } from '../utils/format';

export function DataQualitySection({
  summary,
  onOpenUpdateData,
  onDownloadBackup,
  onRestoreBackup,
  onResetSample,
  onClearAll,
  onExportCsv,
}: {
  summary: DashboardSummary;
  onOpenUpdateData: () => void;
  onDownloadBackup: () => void;
  onRestoreBackup: (file: File) => Promise<void>;
  onResetSample: () => Promise<void>;
  onClearAll: () => Promise<void>;
  onExportCsv: () => void;
}) {
  const { dataQuality } = summary;
  const { settings } = dataQuality;
  const [confirmClear, setConfirmClear] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);

  const statusTone =
    settings.updateStatus === 'Data terbaru'
      ? 'text-[#16A34A] dark:text-emerald-400'
      : settings.updateStatus === 'Pembaruan gagal'
      ? 'text-[#DC2626] dark:text-red-400'
      : 'text-amber-700 dark:text-amber-400';

  return (
    <section aria-labelledby="sec-dataquality-heading" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
            Kualitas &amp; Pembaruan Data
          </p>
          <h2 id="sec-dataquality-heading" className="text-lg font-semibold text-[#1E293B] dark:text-slate-100">
            Apakah datanya masih baru?
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenUpdateData}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#2563EB] text-white rounded-lg hover:bg-blue-700 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Perbarui Data
        </button>
      </div>

      {/* Status + Processing Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-medium text-[#64748B] dark:text-slate-400">
              Status Pembaruan Terakhir
            </span>
            <p className={`text-base font-bold mt-1 ${statusTone}`}>{settings.updateStatus}</p>
            <p className="text-[11px] text-[#64748B] dark:text-slate-400 mt-0.5 font-mono-num">
              Terakhir diperbarui: {formatDateTimeId(settings.lastUpdatedAt)}
            </p>
          </div>
          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-[11px] text-[#64748B] dark:text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
            <span>Tersimpan di database lokal SQLite.</span>
          </div>
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 lg:col-span-2">
          <h3 className="text-xs font-semibold text-[#1E293B] dark:text-slate-100 mb-2">
            Ringkasan Pemrosesan Data
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Total Transaksi</span>
              <span className="text-base font-bold font-kpi-num text-[#1E293B] dark:text-white">
                {dataQuality.totalRecorded}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Berhasil (Aktif)</span>
              <span className="text-base font-bold font-kpi-num text-[#16A34A] dark:text-emerald-400">
                {dataQuality.activeCount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Belum Dikelompokkan</span>
              <span className="text-base font-bold font-kpi-num text-amber-700 dark:text-amber-400">
                {dataQuality.unclassifiedCount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Perlu Tinjauan</span>
              <span className="text-base font-bold font-kpi-num text-[#1E293B] dark:text-white">
                {dataQuality.reviewNeededCount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Potensi Duplikat</span>
              <span className="text-base font-bold font-kpi-num text-[#DC2626] dark:text-red-400">
                {dataQuality.potentialDuplicateCount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-[#64748B] dark:text-slate-400 block">Dibatalkan / Terhapus</span>
              <span className="text-base font-bold font-kpi-num text-[#64748B] dark:text-slate-300">
                {dataQuality.cancelledCount} / {dataQuality.deletedCount}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Backup, Export & Data Controls */}
      <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-2.5">
        <h3 className="text-xs font-semibold text-[#1E293B] dark:text-slate-100">
          Cadangan, Ekspor &amp; Pemulihan Data
        </h3>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" /> Unduh Transaksi CSV
          </button>
          <button
            type="button"
            onClick={onDownloadBackup}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Download className="w-3.5 h-3.5" /> Unduh Cadangan Lengkap (JSON)
          </button>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Pulihkan dari Cadangan JSON
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setBusyMsg('Memulihkan cadangan...');
                try {
                  await onRestoreBackup(file);
                  setBusyMsg('Data cadangan berhasil dipulihkan.');
                } catch (err) {
                  setBusyMsg(err instanceof Error ? err.message : 'Gagal memulihkan cadangan.');
                } finally {
                  e.target.value = '';
                }
              }}
            />
          </label>
          <button
            type="button"
            onClick={async () => {
              setBusyMsg('Memuat ulang data contoh...');
              await onResetSample();
              setBusyMsg('Data contoh berhasil dimuat ulang.');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Muat Data Contoh
          </button>
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#DC2626] dark:text-red-400 border border-red-200 dark:border-red-900 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="w-3.5 h-3.5" /> Kosongkan Semua Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onClearAll();
                  setConfirmClear(false);
                  setBusyMsg('Semua data dikosongkan. Anda siap mencatat transaksi pribadi dari awal.');
                }}
                className="px-3 py-2 text-xs font-medium bg-[#DC2626] text-white rounded-lg"
              >
                Ya, Hapus Semua Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-2 text-xs text-[#64748B]"
              >
                Batal
              </button>
            </div>
          )}
        </div>
        {busyMsg && <p className="text-xs text-[#2563EB] dark:text-blue-400">{busyMsg}</p>}
      </div>

      {/* Import History & Correction History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <h3 className="text-xs font-semibold text-[#1E293B] dark:text-slate-100 mb-2">
            Riwayat Impor Data
          </h3>
          {dataQuality.importHistory.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-2">
              Belum ada riwayat impor berkas CSV atau Excel.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[220px] overflow-y-auto">
              {dataQuality.importHistory.map((imp) => (
                <div key={imp.id} className="py-2 text-xs">
                  <div className="flex items-center justify-between gap-2 font-medium text-[#1E293B] dark:text-slate-100">
                    <span className="truncate">{imp.filename}</span>
                    <span className="text-[#16A34A] dark:text-emerald-400 shrink-0">{imp.status}</span>
                  </div>
                  <div className="text-[#64748B] dark:text-slate-400 mt-0.5 font-mono-num">
                    {formatDateTimeId(imp.createdAt)} · Masuk {imp.importedRows}/{imp.totalRows} · Duplikat {imp.duplicateRows} · Tidak valid {imp.invalidRows}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 sm:p-4">
          <h3 className="text-xs font-semibold text-[#1E293B] dark:text-slate-100 mb-2">
            Riwayat Koreksi &amp; Perubahan
          </h3>
          {dataQuality.recentCorrections.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-slate-400 py-2">
              Belum ada catatan perubahan data.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[220px] overflow-y-auto">
              {dataQuality.recentCorrections.map((log) => (
                <div key={log.id} className="py-2 text-xs">
                  <div className="text-[#1E293B] dark:text-slate-100">{log.summary}</div>
                  <div className="text-[#64748B] dark:text-slate-400 mt-0.5 font-mono-num">
                    Oleh {log.actor} · {formatDateTimeId(log.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
