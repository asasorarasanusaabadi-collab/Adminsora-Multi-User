import {
  Product,
  Ingredient,
  ProductionBatch,
  Purchase,
  Sale,
  HPPHistoryItem,
  Expense,
  Activity,
  AuditSection,
  AuditRecord,
  CompanyProfile,
  CashTransaction,
  CashSettings
} from '../types';

export const INITIAL_PRODUCTS: Product[] = [];

export const INITIAL_INGREDIENTS: Ingredient[] = [];

export const INITIAL_PRODUCTIONS: ProductionBatch[] = [];

export const INITIAL_PURCHASES: Purchase[] = [];

export const INITIAL_SALES: Sale[] = [];

export const INITIAL_CASH_SETTINGS: CashSettings = {
  initialBalanceDate: '2026-01-01',
  initialBalanceAmount: 0,
  initialBalanceNotes: 'Saldo awal kas operasional'
};

export const INITIAL_CASH_TRANSACTIONS: CashTransaction[] = [];

export const INITIAL_HPP_HISTORY: HPPHistoryItem[] = [];

export const INITIAL_EXPENSES: Expense[] = [];

export const INITIAL_ACTIVITIES: Activity[] = [];

// Full 60 Halal Assurance System (SJPH) Audit Checklist Questions grouped by standard clauses
export const AUDIT_CHECKLIST_SECTIONS: AuditSection[] = [
  {
    code: 'A',
    title: 'A. Komitmen dan Kebijakan Halal',
    items: [
      { no: 1, question: 'Apakah perusahaan memiliki Kebijakan Halal tertulis yang disahkan oleh manajemen puncak?' },
      { no: 2, question: 'Apakah Kebijakan Halal disosialisasikan dan dapat dipahami oleh seluruh personil operasional?' },
      { no: 3, question: 'Apakah Kebijakan Halal dipajang di area produksi/kantor yang mudah dibaca?' },
      { no: 4, question: 'Apakah manajemen menyediakan sumber daya yang cukup untuk implementasi SJPH?' },
      { no: 5, question: 'Apakah dilakukan evaluasi tahunan terhadap efektivitas Kebijakan Halal?' }
    ]
  },
  {
    code: 'B',
    title: 'B. Tim Manajemen Halal & Penyelia Halal',
    items: [
      { no: 6, question: 'Apakah Tim Manajemen Halal (TMH) telah ditetapkan melalui Surat Keputusan (SK) resmi?' },
      { no: 7, question: 'Apakah tugas, fungsi, dan wewenang masing-masing anggota TMH telah didefinisikan secara tertulis?' },
      { no: 8, question: 'Apakah Penyelia Halal beragama Islam dan memiliki sertifikat pelatihan/kompetensi yang berlaku?' },
      { no: 9, question: 'Apakah Penyelia Halal memiliki akses langsung ke pimpinan puncak untuk pelaporan status halal?' },
      { no: 10, question: 'Apakah terdapat struktur organisasi yang menggambarkan posisi Tim Manajemen Halal?' }
    ]
  },
  {
    code: 'C',
    title: 'C. Pelatihan dan Edukasi Halal',
    items: [
      { no: 11, question: 'Apakah terdapat program pelatihan internal maupun eksternal mengenai SJPH minimal 1x per tahun?' },
      { no: 12, question: 'Apakah tersedia daftar hadir, materi, dan evaluasi pemahaman (pre/post-test) pelatihan halal?' },
      { no: 13, question: 'Apakah karyawan baru mendapatkan pengenalan (induksi) prinsip halal sebelum bekerja?' },
      { no: 14, question: 'Apakah penyelia halal rutin memperbarui pengetahuan terkait regulasi BPJPH/MUI terbaru?' },
      { no: 15, question: 'Apakah dokumentasi seluruh pelatihan halal tersimpan rapi dan mudah ditelusuri?' }
    ]
  },
  {
    code: 'D',
    title: 'D. Bahan Baku, Bahan Tambahan & Bahan Penolong',
    items: [
      { no: 16, question: 'Apakah seluruh bahan baku yang digunakan tercantum dalam Daftar Bahan Halal yang telah disetujui?' },
      { no: 17, question: 'Apakah setiap bahan hewani (ayam/sapi) memiliki Sertifikat Halal yang masih aktif dan valid?' },
      { no: 18, question: 'Apakah bahan non-sertifikasi termasuk kategori bahan tidak kritis (positive list) resmi?' },
      { no: 19, question: 'Apakah dilakukan pemeriksaan dokumen halal saat penerimaan bahan dari supplier/pembelian?' },
      { no: 20, question: 'Apakah bahan kritis dilengkapi dokumen spesifikasi teknis dan diagram alir proses produsen?' },
      { no: 21, question: 'Apakah setiap pengajuan bahan baru melalui prosedur persetujuan tertulis Penyelia Halal?' },
      { no: 22, question: 'Apakah bahan baku disimpan dengan identitas label halal yang jelas dan tidak berbaur barang non-halal?' },
      { no: 23, question: 'Apakah kemasan primer yang bersentuhan langsung dengan produk terbuat dari bahan yang halal dan aman (food grade)?' },
      { no: 24, question: 'Apakah terdapat rekap tanggal kedaluwarsa dokumen sertifikat halal seluruh supplier?' },
      { no: 25, question: 'Apakah tidak ada bahan terlarang seperti khamr, gelatin babi, atau turunannya di lingkungan pabrik?' }
    ]
  },
  {
    code: 'E',
    title: 'E. Produk & Formula',
    items: [
      { no: 26, question: 'Apakah seluruh nama produk tidak mengarah pada sesuatu yang diharamkan atau bertentangan syariat?' },
      { no: 27, question: 'Apakah profil sensori (rasa/aroma) produk tidak meniru produk haram (seperti rasa babi, bir, rum)?' },
      { no: 28, question: 'Apakah formula produk (Master Formula) terdokumentasi dan menjadi acuan mutlak tim produksi?' },
      { no: 29, question: 'Apakah setiap perubahan formula atau gramasi bahan disetujui terlebih dahulu oleh Penyelia Halal?' },
      { no: 30, question: 'Apakah desain kemasan mencantumkan nomor sertifikat halal / logo halal resmi setelah diterbitkan?' }
    ]
  },
  {
    code: 'F',
    title: 'F. Fasilitas & Jalur Produksi',
    items: [
      { no: 31, question: 'Apakah lini produksi, wadah, dan peralatan bebas dari kontaminasi najis dan bahan babi?' },
      { no: 32, question: 'Apakah fasilitas produksi halal tidak dipakai bergantian dengan pengolahan produk non-halal?' },
      { no: 33, question: 'Apakah peralatan pencucian menggunakan air bersih mengalir dan bahan pembersih yang bebas najis?' },
      { no: 34, question: 'Apakah pelumas/grease mesin yang berpotensi kontak dengan produk bersertifikat Food Grade Halal?' },
      { no: 35, question: 'Apakah terdapat layout pembagian zona bersih, zona basah, dan area penyimpanan produk jadi?' },
      { no: 36, question: 'Apakah karyawan tidak membawa makanan/minuman non-halal dari luar ke area ruang produksi?' },
      { no: 37, question: 'Apakah tersedia fasilitas sanitasi cuci tangan yang memadai sebelum memasuki ruang produksi?' },
      { no: 38, question: 'Apakah pest control dilakukan secara berkala untuk mencegah kontaminasi hama atau bangkai hewan?' }
    ]
  },
  {
    code: 'G',
    title: 'G. Prosedur Tertulis Aktivitas Kritis',
    items: [
      { no: 39, question: 'Apakah ada SOP Seleksi & Pembelian Bahan Baku yang mewajibkan kejelasan status halal?' },
      { no: 40, question: 'Apakah ada SOP Pemeriksaan Bahan Datang (incoming goods) oleh tim gudang/QC?' },
      { no: 41, question: 'Apakah ada SOP Formulasi & Penimbangan Bahan yang diawasi agar sesuai resep terverifikasi?' },
      { no: 42, question: 'Apakah ada SOP Produksi yang memastikan tidak ada kontaminasi silang selama proses olah?' },
      { no: 43, question: 'Apakah ada SOP Pencucian & Sanitasi Fasilitas yang terbukti membersihkan potensi sisa najis?' },
      { no: 44, question: 'Apakah ada SOP Penyimpanan Bahan dan Produk Jadi dengan suhu dan kelembaban terpantau?' },
      { no: 45, question: 'Apakah ada SOP Transportasi & Distribusi yang menjaga produk tidak tercampur barang najis?' }
    ]
  },
  {
    code: 'H',
    title: 'H. Kemampuan Telusur (Traceability)',
    items: [
      { no: 46, question: 'Apakah setiap batch produk jadi memiliki kode batch unik yang tercetak pada kemasan/label?' },
      { no: 47, question: 'Apakah dari kode batch dapat ditelusuri asal bahan baku, tanggal produksi, dan personel yang bertugas?' },
      { no: 48, question: 'Apakah dari nota pembelian bahan dapat dilacak produk akhir yang menggunakan bahan tersebut?' },
      { no: 49, question: 'Apakah pencatatan stok kartu gudang akurat dan sesuai dengan fisik bahan baku?' },
      { no: 50, question: 'Apakah sistem mock-recall (uji coba penelusuran balik) pernah dilakukan minimal 1 tahun sekali?' }
    ]
  },
  {
    code: 'I',
    title: 'I. Penanganan Produk Tidak Memenuhi Kriteria (PTMK)',
    items: [
      { no: 51, question: 'Apakah ada SOP tertulis mengenai penanganan produk yang terkontaminasi atau tidak memenuhi kriteria halal?' },
      { no: 52, question: 'Apakah produk yang tidak memenuhi kriteria segera diisolasi, diberi tanda merah, dan dicegah beredar?' },
      { no: 53, question: 'Apakah jika produk terlanjur terdistribusi, ada prosedur penarikan produk (recall) yang efektif?' },
      { no: 54, question: 'Apakah dilakukan investigasi akar masalah untuk setiap insiden ketidaksesuaian halal?' },
      { no: 55, question: 'Apakah berita acara pemusnahan atau tindakan koreksi terdokumentasi lengkap?' }
    ]
  },
  {
    code: 'J',
    title: 'J. Audit Internal & Kaji Ulang Manajemen',
    items: [
      { no: 56, question: 'Apakah audit internal halal dilakukan secara mandiri minimal 2 kali dalam satu tahun (per semester)?' },
      { no: 57, question: 'Apakah auditor internal independen dari bagian yang sedang diaudit?' },
      { no: 58, question: 'Apakah temuan audit internal ditindaklanjuti dengan tindakan perbaikan dengan batas waktu jelas?' },
      { no: 59, question: 'Apakah hasil audit internal dilaporkan kepada pimpinan puncak dan BPJPH/LPPOM saat sertifikasi?' },
      { no: 60, question: 'Apakah Rapat Kaji Ulang Manajemen (Management Review) rutin diadakan untuk meninjau keberlanjutan SJPH?' }
    ]
  }
];

export const INITIAL_AUDITS: AuditRecord[] = [];

export function createInitialCompanyProfile(
  businessName = 'Usaha Saya',
  ownerName = 'Pemilik Usaha',
  email = ''
): CompanyProfile {
  const safeName = businessName.trim() || 'Usaha Saya';
  const safeOwner = ownerName.trim() || 'Pemilik Usaha';
  return {
    name: safeName,
    nib: '',
    npwp: '',
    taxpayerType: 'Badan',
    taxIdKPP: '',
    khNumber: '',
    certNumber: '',
    validUntil: '2028-12-31',
    address: '',
    phone: '',
    email: email.trim(),
    bankName: '',
    bankAccountNo: '',
    bankAccountName: safeName,
    bankSwift: '',
    halalSupervisor: safeOwner,
    supervisorCert: '',
    halalPolicy: `${safeName} berkomitmen teguh menghasilkan produk yang bergizi, berkualitas, aman, dan senantiasa berpedoman pada Kriteria Sistem Jaminan Produk Halal (SJPH). Kami menjamin hanya menggunakan bahan baku, bahan tambahan, dan fasilitas yang suci, halal, serta bebas dari kontaminasi najis.`
  };
}

export const INITIAL_COMPANY_PROFILE: CompanyProfile = createInitialCompanyProfile(
  'Usaha Saya',
  'Pemilik Usaha',
  ''
);


