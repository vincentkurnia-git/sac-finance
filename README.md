# SAC Kasflow — Dasbor Kecerdasan Keuangan Pribadi

Aplikasi web kecerdasan keuangan pribadi berbahasa Indonesia yang dirancang untuk membantu pengguna awam memahami kondisi keuangan mereka dalam waktu kurang dari 30 detik, memantau anggaran, memisahkan kebutuhan vs keinginan, mendeteksi pengeluaran berulang, mengelola target tabungan, dan berkonsultasi dengan Asisten Keuangan berbasis data nyata.

## Arsitektur & Integrasi Hermes Agent

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, visualisasi SVG interaktif (Donut, Batang Horizontal, Grafik Harian, Kalender Intensitas Pengeluaran), responsif untuk desktop, tablet, dan mobile.
- **Backend**: Express + TypeScript (`server.ts`, port `3000`).
- **Database**: SQLite persisten (`node:sqlite` bawaan Node.js 22+) disimpan di `./data/finance.db` lengkap dengan jejak audit (`audit_logs`) dan cadangan JSON.
- **Mesin Hitung Deterministik**: `server/calculationEngine.ts` memastikan seluruh perhitungan Rupiah, perbandingan periode setara, deteksi berulang, simulasi hemat, dan skor kesehatan keuangan dilakukan oleh kode deterministik — bukan oleh AI.
- **Skill Modular Hermes Agent**: `server/skills/` menyediakan 12 skill terpisah dengan batas izin jelas, dapat dipantau melalui `GET /api/hermes/skills`.

## Cara Menjalankan di Hermes Agent / Lokal

1. Pastikan Node.js `>= 22.14` terpasang.
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. (Opsional) Salin `.env.example` menjadi `.env` dan isi `GEMINI_API_KEY` jika ingin mengaktifkan asisten percakapan AI Gemini. Tanpa kunci AI pun seluruh dasbor, kalkulasi, rekomendasi deterministik, dan impor data tetap berjalan normal.
4. Jalankan mode pengembangan:
   ```bash
   npm run dev
   ```
5. Atau bangun dan jalankan mode produksi:
   ```bash
   npm run build
   npm start
   ```
