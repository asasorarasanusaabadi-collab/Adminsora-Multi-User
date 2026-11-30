# MinSora ERP & SJPH Management System
### PT. ASASORA BIO HEALTHORA

Aplikasi ERP (Enterprise Resource Planning) dan Sistem Jaminan Produk Halal (SJPH) komprehensif yang dirancang untuk operasional industri kuliner, katering sehat, dan manufaktur pangan.

---

## 🌟 Fitur Utama & Modul Sistem

1. **Dashboard Eksekutif**
   - Ringkasan omzet penjualan, pengeluaran bahan & operasional, estimasi laba bersih, dan status kepatuhan halal.
   - Grafik tren performa bulanan dan aktivitas batch terkini.

2. **Katalog & Master Produk**
   - Manajemen produk jadi, kode formula, kelompok kategori, subkategori, jenis kemasan, satuan, dan shelf life (masa simpan).
   - Fitur import CSV dan ekspor master data.

3. **Inventaris Bahan Baku & Sertifikasi Halal**
   - Pencatatan bahan baku, merek dagang, produsen/supplier, sisa stok, status halal, nomor sertifikat halal BPJPH/MUI, dan tanggal masa berlaku (expired date).
   - Pengingat masa berlaku dokumen halal otomatis.

4. **Operasional Batch Produksi & Labeling**
   - Pencatatan real-time pembuatan batch produksi per tanggal, jumlah porsi/pack, nomor lot/batch otomatis, dan target pembeli.
   - Generator & pencetakan label stiker siap tempel sesuai standar BPOM/Halal.

5. **Pengadaan & Pembelian Bahan (Purchasing)**
   - Pencatatan transaksi pembelian bahan baku dengan status pembayaran (Lunas / Tempo).
   - Fitur upload foto faktur / bukti struk pembayaran dan otomatis menambah stok bahan serta mencatat pengeluaran kas.

6. **Kalkulator HPP (Harga Pokok Produksi)**
   - Perhitungan otomatis biaya bahan baku, biaya kemasan, tenaga kerja langsung, dan overhead pabrik.
   - Simulasi margin keuntungan dan rekomendasi harga jual ke konsumen.

7. **Pencatatan Penjualan (Sales Order)**
   - Rekam penjualan produk, kuantitas, harga satuan, dan pelanggan/instansi.
   - Otomatis mencatat penerimaan omzet dan integrasi ke arus kas masuk.

8. **Keuangan & Laba Rugi + Submodul Arus Kas (Cash Flow)**
   - **Tab Laba Rugi**: Laporan omzet penjualan, HPP (COGS), laba kotor, rincian biaya operasional, dan laba bersih dengan filter tanggal, bulan, atau tahun.
   - **Tab Arus Kas**: Integrasi otomatis mutasi kas masuk (Penjualan, Modal) dan kas keluar (Pembelian Bahan, Biaya Operasional), mutasi manual, filter periode (Hari ini, Bulan ini, Tahun ini, Custom), rekapitulasi kategori, serta pengaturan Saldo Awal Kas.
   - Ekspor laporan ke PDF & Excel siap audit.

9. **Laporan Pajak UMKM (PP No. 20 Tahun 2026)**
   - Perhitungan tarif PPh Final 0,5% sesuai regulasi terbaru tahun 2026.
   - Fasilitas omzet tidak kena pajak hingga Rp500.000.000 untuk Wajib Pajak Orang Pribadi dan perlakuan untuk Wajib Pajak Badan.

10. **Audit Halal Internal SJPH (60 Butir Kriteria)**
    - Form evaluasi mandiri 60 butir checklist SJPH berdasarkan ketetapan BPJPH Kemenag RI.
    - Kesimpulan audit (Memenuhi, Dengan Catatan, Tidak Memenuhi) dan ekspor laporan CSV.

11. **Pusat Notifikasi & Kepatuhan**
    - Peringatan dini sertifikat halal yang mendekati tanggal kedaluwarsa.
    - Peringatan stok kritis bahan baku di bawah batas aman.

12. **Pengaturan & Sinkronisasi Cloud (Firebase Firestore)**
    - Profil legalitas perusahaan, nomor NIB, izin edar, sertifikat halal, dan NPWP.
    - Backup & restore database lokal dalam format JSON.
    - Sinkronisasi realtime ke Google Firebase Firestore.
    - Fitur satu klik: **Kosongkan Semua Data Dummy** untuk transisi cepat ke data operasional riil.

---

## 🚀 Panduan Instalasi & Menjalankan Lokal

### Prasyarat
- **Node.js**: v18.0.0 atau lebih baru
- **NPM**: v9.0.0 atau lebih baru

### Langkah-langkah

1. **Clone repositori:**
   ```bash
   git clone <URL_REPOSITORY_GITHUB_ANDA>
   cd minasora-erp
   ```

2. **Install dependensi:**
   ```bash
   npm install
   ```

3. **Jalankan development server:**
   ```bash
   npm run dev
   ```
   Aplikasi akan berjalan di `http://localhost:3000`.

4. **Pemeriksaan Type & Linting:**
   ```bash
   npm run lint
   ```

5. **Build untuk Produksi:**
   ```bash
   npm run build
   ```
   Hasil build siap saji akan berada di folder `dist/`.

6. **Preview hasil build lokal:**
   ```bash
   npm run preview
   ```

---

## 📦 Panduan Push ke GitHub

Jika Anda ingin mengunggah repositori ini ke akun GitHub Anda:

```bash
# 1. Inisialisasi git (jika belum ada)
git init

# 2. Tambahkan semua file yang telah bersih
git add .

# 3. Buat commit pertama
git commit -m "feat: initial release of MinSora ERP with clean production state and Cash Flow integration"

# 4. Ganti nama branch menjadi main
git branch -M main

# 5. Hubungkan ke repositori remote GitHub Anda
git remote add origin https://github.com/<USERNAME>/<NAMA_REPO>.git

# 6. Push kode ke GitHub
git push -u origin main
```

---

## 🌐 Panduan Deployment

Aplikasi MinSora adalah Single-Page Application (SPA) modern berbasis React & Vite. Anda dapat men-deploy-nya dengan mudah ke berbagai platform:

### 1. Vercel
1. Hubungkan akun GitHub Anda ke [Vercel](https://vercel.com).
2. Pilih repositori proyek MinSora.
3. Vercel akan secara otomatis mendeteksi konfigurasi **Vite**:
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Klik **Deploy**.

### 2. Netlify
1. Buka [Netlify](https://www.netlify.com).
2. Impor repositori dari GitHub.
3. Masukkan konfigurasi build:
   - **Build Command**: `npm run build`
   - **Publish directory**: `dist`
4. Klik **Deploy site**.

### 3. Firebase Hosting
```bash
npm install -g firebase-tools
firebase login
firebase init hosting
# Pilih build directory: dist
# Configure as a single-page app: Yes
npm run build
firebase deploy --only hosting
```

---

## 🛡️ Kebijakan Data Bersih (Zero Dummy Data)

Aplikasi ini telah dikonfigurasikan dalam status **Data Bersih (Production-Ready)**:
- Semua master data contoh (dummy) awal telah dikosongkan (`[]`).
- Aplikasi tidak akan melakukan re-seeding data tiruan saat database kosong.
- Pengguna dapat mulai menginput data riil produk, bahan baku, pembelian, penjualan, dan saldo awal kas operasional perusahaan secara langsung.

---

## 📄 Lisensi & Hak Cipta

© 2026 PT. ASASORA BIO HEALTHORA. Seluruh hak cipta dilindungi undang-undang.
