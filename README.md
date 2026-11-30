# MinSora ERP — Sistem Manajemen UMKM

Aplikasi manajemen operasional UMKM multi-user (multi-tenant) berbasis **React + Vite + TypeScript + Firebase (Authentication & Cloud Firestore)**. Setiap pelaku usaha memiliki akun terisolasi untuk mengelola produk, bahan baku, produksi & cetak label, pembelian, HPP, penjualan/invoice, keuangan, arus kas, pajak UMKM, hingga audit internal.

---

## Fitur Utama

1. **Multi-User & Isolasi Data per Usaha**
   - Pendaftaran dan login menggunakan **Email & Password**, **Lupa Password**, atau **Akun Google**.
   - Setiap akun memiliki profil usaha (`users/{uid}`) dan seluruh data operasional otomatis terfilter berdasarkan `userId`.
2. **Master Produk & Bahan Baku**
   - Manajemen produk jadi, formula, kemasan, masa simpan (*shelf life*), stok bahan baku, serta import/ekspor Excel & PDF.
3. **Produksi, Batch & Cetak Label Stiker**
   - Pencatatan batch produksi dan tanggal kedaluwarsa (ED), dilengkapi preview 1:1, cetak thermal, dan ekspor PDF (termasuk ukuran `2.5×5 cm` hingga `10×15 cm` Portrait/Landscape).
4. **Pembelian Bahan & Kalkulator HPP**
   - Pencatatan pembelian bahan (termasuk unggah bukti struk) yang otomatis menambah stok, serta kalkulator HPP + rekomendasi harga jual.
5. **Penjualan, Keuangan, Arus Kas & Pajak UMKM**
   - Pencatatan penjualan, generator invoice PDF, laporan Laba Rugi, Arus Kas otomatis/manual, dan kalkulasi PPh Final UMKM 0,5% (PP 20/2026).
6. **Pengaturan Profil, Logo & Backup JSON**
   - Pengaturan profil usaha, unggah logo terkompresi otomatis, ubah password akun, serta backup & restore data usaha dalam format `.json`.

---

## Keamanan Password & Penyimpanan Data

- **Password Tidak Pernah Disimpan di Database/Browser:** Autentikasi, hashing password, reset password, dan ubah password ditangani langsung oleh **Firebase Authentication** melalui HTTPS. Password tidak disimpan di Firestore maupun `localStorage`.
- **Isolasi Database Server-Side (`firestore.rules`):** Setiap koleksi (`products`, `ingredients`, `productions`, `purchases`, `sales`, `expenses`, `cash_transactions`, `hppHistory`, `audits`, serta `users/{uid}`) memverifikasi `request.auth.uid == resource.data.userId` di server Firestore.
- **Pembersihan Cache Lokal saat Logout:** Cache offline browser memakai kunci berbasis `uid` dan otomatis dibersihkan saat pengguna menekan tombol Keluar.

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js v20+** dan **npm**.

```bash
npm install
npm run dev      # Menjalankan dev server di http://localhost:3000
npm run lint     # Pemeriksaan TypeScript (tsc --noEmit)
npm run build    # Build produksi ke folder dist/
```

---

## Persiapan Push ke GitHub

File `.gitignore` sudah dikonfigurasi untuk mengecualikan `node_modules/`, `dist/`, `.env*`, dan folder sementara internal.

```bash
git init
git add .
git commit -m "chore: prepare MinSora UMKM multi-tenant for GitHub and Netlify deploy"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<NAMA_REPO>.git
git push -u origin main
```

---

## Panduan Deploy ke Netlify

Repositori ini sudah dilengkapi file **`netlify.toml`** dan **`public/_redirects`** sehingga routing SPA React/Vite dan header keamanan langsung aktif:

1. Buka [Netlify](https://app.netlify.com) dan pilih **Add new site → Import an existing project → GitHub**.
2. Pilih repositori MinSora Anda. Netlify otomatis membaca `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Node version:** `20`
3. Klik **Deploy site**.

### Pengaturan Wajib di Firebase Console Setelah Deploy ke Netlify
Agar login **Email/Password** dan **Google Sign-In** berjalan di domain Netlify Anda:
1. Buka **Firebase Console** → pilih project `gen-lang-client-0802900970`.
2. Masuk ke **Authentication → Sign-in method**, pastikan provider **Email/Password** dan **Google** berstatus **Enabled**.
3. Masuk ke **Authentication → Settings → Authorized domains → Add domain**, lalu tambahkan domain Netlify Anda (misalnya `nama-aplikasi.netlify.app` atau custom domain Anda).
4. Pastikan aturan `firestore.rules` sudah ter-deploy ke database Firestore Anda (`ai-studio-remixremixremixm-4257b154-d884-4710-9d21-e075fb826a96`).
