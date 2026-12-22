# PRD — Aplikasi FO Inspection (FSF · FCF · Gas Handling)

| Item | Keterangan |
|---|---|
| Nama produk | **AMMAN FO Inspection** (Double Flash Operation Report) |
| Versi dokumen | 1.1 — Draft untuk review (rev: tambah §10.4 Layout Adaptif) |
| Tanggal | 22 Desember 2026 |
| Pemilik produk | Field Operator (FO) Supervisor — Double Flash Smelter |
| Platform | Web app (PWA-ready) — Frontend di **GitHub** (statis), Backend di **Google Apps Script** + Google Sheets + Google Drive |
| Logo | PT Amman Mineral Nusa Tenggara (dipakai di halaman login & dashboard) |
| Sumber acuan | 3 PDF form: `Double Flash Operation Report-FSF`, `-FCF`, `-Gas Handling` |

---

## 1. Ringkasan Eksekutif

Aplikasi untuk menggantikan pengisian 3 form kertas/Excel **Double Flash Operation Report** (FSF, FCF, Gas Handling) oleh Field Operator. FO login dengan ID badge masing-masing, mengisi laporan inspeksi **2× per shift** (Awal Shift & Akhir Shift) untuk shift **Day** atau **Night**, melihat riwayat parameter dari shift sebelumnya, menyimpan draft yang bisa dilanjutkan, mencatat finding untuk maintenance, lalu menghasilkan **PDF dengan format tabel yang identik 100%** dengan form asli (satuan per area atau gabungan ketiganya).

Finding yang dicatat FO otomatis masuk ke **daftar kerja Maintenance** (status: Selesai / Postponed / Cancel, progress %, atau "Dikerjakan saat Shutdown"). Item yang ditandai dikerjakan saat shutdown otomatis masuk ke **menu Shutdown**. Setiap catatan & item shutdown mendukung **upload foto** yang bisa dilihat langsung, dengan foto update terakhir menggantikan tampilan foto sebelumnya.

---

## 2. Tujuan & Metrik Keberhasilan

| Tujuan | Metrik |
|---|---|
| Digitalisasi 3 form tanpa mengubah format | PDF yang dihasilkan identik (tata letak, kolom, header, warna kuning, penomoran, satuan) — diuji dengan 3 form sampel |
| Akuntabilitas pengisian per FO | 100% laporan punya `id_badge` + nama FO pengisi; PIC area terlihat di daftar laporan |
| Tidak ada data hilang saat shift belum selesai | 100% draft dapat dilanjutkan; riwayat draft & versi tersimpan |
| Handover antar shift terlihat | FO day shift melihat nilai Akhir Shift night shift pada setiap parameter |
| Finding → maintenance tanpa input ulang | 100% finding otomatis menjadi tiket maintenance |
| Progres maintenance transparan lintas grup (A/B/C) | Status, progress %, foto update terlihat oleh semua FO |

---

## 3. Ruang Lingkup

### 3.1 In Scope (MVP / Fase 1)
1. Login dengan username = **ID Badge**, password awal **trial/trial** (akun demo, wajib ganti password saat login pertama).
2. Manajemen data FO: nama, ID badge, crew (grup **A / B / C**), peran (FO, Supervisor, Maintenance, Admin), area PIC.
3. Form inspeksi dinamis untuk 3 area (FSF, FCF, Gas Handling) — 100% mengikuti struktur PDF asli.
4. Siklus pengisian: pilih **Shift (Day/Night)** + **Jenis (Awal Shift / Akhir Shift)**, tanggal, dan waktu.
5. Riwayat parameter & riwayat draft.
6. Draft & continue-edit dengan riwayat versi draft.
7. Finding per parameter → otomatis membuat tiket maintenance.
8. Menu Maintenance: list tiket, status, progress %, foto, riwayat update.
9. Menu Shutdown: list item "Dikerjakan saat Shutdown", status, progress %, foto.
10. Generate & download PDF per area (FSF saja / FCF saja / Gas Handling saja) dan **gabungan ketiganya**.
11. Dashboard ringkasan (compliance pengisian, status finding, status shutdown) dengan logo PT Amman Mineral.
12. Master data: definisi parameter (template form) per area — dapat diupdate admin bila form direvisi.

### 3.2 Out of Scope (Fase 1)
- Integrasi ERP/CMMS/WhatsApp/email otomatis (disiapkan sebagai hook Fase 2).
- Approval berjenjang / tanda tangan digital (disiapkan kolom di PDF; Fase 2).
- OCR / foto ke teks.
- Aplikasi native Android/iOS (web app responsif + PWA cukup).
- Multi-bahasa (UI Bahasa Indonesia, label form tetap Bahasa Inggris seperti PDF asli).

### 3.3 Fase Berikutnya (Roadmap)
- Approval & e-signature supervisor.
- Notifikasi WhatsApp/email untuk finding kritis & shutdown.
- Analitik tren parameter (grafik historis per tag).
- Mode offline penuh (queue sinkronisasi).

---

## 4. Pengguna & Peran (RBAC)

| Peran | Deskripsi | Hak akses utama |
|---|---|---|
| **FO** | Field Operator grup A/B/C | Login; membuat/mengisi draft; submit laporan; mencatat finding + foto; melihat riwayat inspeksi & draft miliknya; melihat status maintenance/shutdown (read-only); download PDF. Hanya bisa mengedit laporan miliknya sendiri yang masih berstatus Draft. |
| **Supervisor** | Pengawas area Double Flash | Semua akses FO (bisa melihat semua laporan semua FO); mereview laporan; bisa memberi catatan; mengelola jadwal shift & penugasan area; memakai/menutup laporan yang belum lengkap. |
| **Maintenance** | Tim maintenance | Melihat semua tiket finding (semua grup); mengubah status, progress %, PIC maintenance, estimasi; upload foto update; memindahkan tiket ke Shutdown atau sebaliknya; mengisi progress shutdown. |
| **Admin** | Administrator sistem | CRUD pengguna FO (nama, badge, grup, area PIC, atur/reset password); CRUD master area & template parameter; pengaturan shift (jam mulai/selesai Day & Night); audit log. |

**Aturan akses:**
- Setiap FO hanya bisa mengisi area yang menjadi **PIC area**-nya (ditentukan admin lewat mapping `pengguna ↔ area`). Satu FO bisa PIC lebih dari satu area; satu area bisa punya beberapa FO (per shift).
- Maintenance & Supervisor bisa melihat lintas grup A/B/C; FO bisa melihat status maintenance/shutdown lintas grup (read-only) — sesuai kebutuhan "dari grup lain bisa tahu status progress".
- Semua aksi tulis dicatat di audit log (siapa, kapan, aksi, data sebelum/sesudah).

### 4.1 Akun Demo
| Username (ID Badge) | Password | Peran | Crew |
|---|---|---|---|
| `trial` | `trial` | Admin (dapat membuat akun FO) | — |
| `trial.fo` | `trial` | FO (PIC FSF) | A |
| `trial.maint` | `trial` | Maintenance | — |

> Akun trial dibuat di Google Sheets (`Users`) dan password disimpan dalam bentuk hash (SHA-256 + salt) — bukan plaintext.

---

## 5. Struktur Form Asli (Hasil Ekstraksi PDF)

Ketiga form memakai layout yang sama:

**Header (blok kuning):**
| Field | Keterangan |
|---|---|
| Shift | **Day** (nilai tetap sesuai shift yang dipilih; di PDF asli tertulis "Day") |
| Date | `dd-MMM-yy` (contoh `22-Dec-26`) |
| FO Name | **5 baris nama FO** (diisi dari daftar FO yang bertugas; baris kosong cukup dibiarkan) |
| ID Badge | 5 baris ID Badge pasangannya |
| Logo | Logo Amman (strip kuning di kiri dengan tulisan vertikal "AMMAN") |

**Kolom tabel parameter (header kuning):**
`No` | `Equipment` | `Items` | `Start Shift` | `End Shift` | `Unit` | `Note`

- Baris section di-merge full-width: mis. **`1. MD01 - Steam Dryer`**.
- Setiap baris parameter: No (mis. `2.1`), Equipment (nama alat + **tag number merah** mis. `(111-PS01-FA1001 A/B)`), Items (teks pemeriksaan), Unit (mis. `MPa`, `⁰C`, `%`, `kPa`, `bar`, `cm`, `mm`, `V`, `A`, `m3`, `L/h`), Note (catatan / instruksi khusus).
- Sel berwarna kuning di kolom Note pada beberapa baris adalah instruksi, mis. "running FA1001A", "Auto by dosing pump", "Patroling UC01-CV1001B elbow", "low pressure".
- Beberapa baris punya **sub-kolom** di dalam `Items` (mis. `A1/A2`, `B1/B2`, `Front/Rear`, `Tin/Tout`, `Voltage/Current`, `PG001A/B/C`, `ΔT HX1001A/B/C`) — sub-kolom ini adalah baris sub-item (bukan kolom input terpisah di PDF; di aplikasi tampil sebagai baris anak).
- Beberapa baris memiliki **checkbox** (☐) pada kolom Start Shift — mis. FSF `2.3 Furnace Maintenance` (Cleaning Burner, Cleaning O2 sulfation hole, Clean bath level box), GH `4.8–4.10` (isolasi/feed/discharge valve lever arm per valve `CV1003A…CV1006B` untuk Start & End Shift).
- Dokumen ditutup blok **Note** (kotak kosong lebar) di halaman terakhir.

### 5.1 Struktur Section per Area

#### A. FSF — 3 halaman
| No | Kode — Nama Section | Sub-section (No · Equipment) |
|---|---|---|
| 1 | **MD01 — Steam Dryer** | 1.1 Steam Dryer — equipment group tanpa No: Drum; Drive Machinery (motor DR1001A/B, level oil); Steam Trap Station; Chain Conveyor (111-MD01-CV1001 A/B) |
| 2 | **PS01 — Flash Smelting Furnace** | 2.1 Combustion air fan (111-PS01-FA1001 A/B); 2.2 Furnace Temperature; 2.3 Furnace Maintenance; 2.4 Water Header; 2.5 Dry charge bin (BN1001) and Concentrate LIW (WE1001A/B); 2.6 Dust bin and Dust LIW (WE1002); 2.7 Clay Mixer (AG1001); **(tanpa No)** Natural Gas Burner (PS01-BU1101A…BU1105B — 16 burner, "Is the burner installed?") |
| 3 | **UC01 — Concentrate Conveying** | 3.1 Pneumatic conveyor (111-UC01-PV1001) Nitrogen receiver Tank; 3.2 Pneumatic conveyor (111-UC01-CV1001A/B) Pneumatic Bin; 3.3 Concentrate target bin (111-UC01-BN1001); 3.4 Concentrate Bag Filter (UC01-FL1001) |
| 4 | **UC04 — Dust Conveying** | 4.1 Dust Conveyor from WHB FSF Crusher (111-UC04-CV1003A/B); 4.2 Dust Conveyor from FSF ESP (111-UC04-CV1004A/B); 4.3/4.5 Compress Air Tank; 4.4/4.6 Pneumatic Bin; 4.7 Dust target bin (111-UC04-BN1003); 4.8 Dust Bag Filter (UC04-FL1001) |
| 5 | **CG01 — Matte Granulation** | 5.1 Overflow Bin (111-CG01-CO1001A~B); 5.2 Conveyor (111-CG01-CV1002); 5.3 General |
| 6 | **TC01 — Smelter Cooling Water** | 6.1 Thermal basin; 6.2 FSF Recirculation Water Pump (111-TC01-PU1002 A/B); **(tanpa No)** FSF Recirculation Plate Heat Exchanger (111-TC01-HX1001 A,B,C); **(tanpa No)** FSF Diesel Engine Recirculation Water Pump (111-TC01-PU1001); 6.5 FCF Recirculation Water Pump (111-TC01-PU1003 A/B); 6.6 FCF Recirculation Plate Heat Exchanger (111-TC01-HX1002 A,B,C); 6.7 FCF Diesel Engine Recirculation Water Pump (111-TC01-PU1004); 6.8 Compressor House Recirculation Water Pump (111-TC01-PU1005 A/B) *(baris 6.8 terpotong lintas halaman 2→3 di PDF asli)*; 6.9 Compressor House Recirculation Plate Heat Exchanger (111-TC01-HX1003 A,B) |
| 9 | **TC05 — Granulation Cooling Water** | 9.1 Water Quality; 9.2 Cooling Water Pump (111-TC05-PU1001 A/B/C/D); 9.3 Hot Water Pump (111-TC05-PU1002 A/B/C/D); 9.4 Dosing System (111-TC05-DS1001); 9.5 CT Bottom Flow Pump (111-TC05-PU1003 A/B); 9.6 Thickener Bottom Flow Pump (111-TC05-PU1004 A/B/C); 9.7 Thickener Hydraulic Pressure |
| 10 | **AG90 — Process Air Fan** | 10.1 FSF Process Air Fan (461-AG90-AB1001A/B) |

> Catatan anomali penomoran PDF asli (dipertahankan agar 100% mirip): FSF melompat dari **6 → 9 → 10** (tidak ada 7, 8); di section 6 tidak terdapat label 6.3 dan 6.4 (baris HX1001 & PU1001 ada tanpa No), dan **6.8 muncul dua kali** (PU1005 terpotong lintas halaman 2→3); section 1 hanya label "1.1 Steam dryer" (kelompok Drum, Drive Machinery, Steam Trap Station, Chain Conveyor tanpa No); baris Natural Gas Burner (section 2) juga tanpa No. Aplikasi mengikuti **persis** penomoran PDF, termasuk kelompongannya, dan admin dapat mengedit label No bila form direvisi.

#### B. FCF — 3 halaman
| No | Kode — Nama Section | Sub-section |
|---|---|---|
| 1 | **US03 — Matte Storage** | 1.1 Matte Stacker Conveyor #2 (111-US03-CV1001); 1.2 Matte belt conveyor #3 (111-US03-CV1002); 1.3 Matte belt conveyor #4 (111-US03-CV1003); 1.4 General |
| 2 | **ZG01 — Matte Mill** | 2.1 Feeding belt conveyor (111-ZG01-CV1001); 2.2 Chute feeder; 2.3 Matte grinding mill (ZG01-GM1001) |
| 3 | **PO01 — Flash Converting Furnace** | 3.1 Furnace Temperature; 3.2 Furnace Maintenance; 3.3 Water Header; 3.4 Dry charge bin (BN1001) and Matte LIW (WE1001); 3.5 Dust bin and Dust LIW (WE1002); 3.6 Lime bin and lime LIW (WE1003); 3.6(duplikat di PDF) Cooling fan (111-PO01-FA1001A/B) |
| 4 | **UC02 — Matte Conveying** | 4.1 Matte Grinding Exhaust Fan (111-UC02-FA1001); 4.2 Pneumatic conveyor (111-UC02-CV1003A/B) Compress Air Tank; 4.3 Pneumatic conveyor (111-UC02-CV1003A/B) Pneumatic Bin; 4.4 Matte target bin; 4.5 Matte Bag Filter (UC02-…) |
| 5 | **UC03 — Flux Conveying** | 5.1 Flux bin Bag Filter (UC03-FL1001); 5.2 Pneumatic conveyor (111-UC03-CV1001) Compress Air Tank; 5.3 Pneumatic conveyor (111-UC03-CV1001) Pneumatic Bin; 5.4 Flux target bin (111-UC03-BN1002); 5.5 Flux Bag Filter (UC03-FL1002) |
| 6 | **UC04 — Dust Conveying** | 6.7 Dust target bin (111-UC04-BN1007); 6.8 Dust Bag Filter (UC04-FL1002) *(PDF asli mulai dari 6.7 — tidak ada 6.1–6.6; dipertahankan)* |
| 7 | **CG02 — Slag Granulation** | 7.1 Slag bin (111-CG02-BN1001); 7.2 General |
| 8 | **AP04 — Wet Dust Removal** | 8.1 Combination tower cooler Heat Exchanger (111-AP04-HX1001 A,B,C) — PG005A..C, PG006A..C, TG001A..C, PG008A..C, PG009A..C, TG002A..C |
| 9 | **AG90 — Process Air Fan** | 9.1 FCF Process Air Fan (461-AG90-AB1002A/B) |

> Catatan: FCF PDF punya **nomor ganda 3.6** (Lime bin & Cooling fan) — dipertahankan. PDF FCF berukuran Letter (612×792), FSF & GH A4 (595×842) — PDF output mengikuti ukuran halaman masing-masing sumber.

#### C. Gas Handling — 3 halaman
| No | Kode — Nama Section | Sub-section |
|---|---|---|
| 1 | **AP02 — Ventilation Gas Handling** | 1.1? — di PDF No.kolom kosong untuk baris Fugitive Gas Variable Frequency Exhaust Fan (111-AP02-FA1001, FA1002); label section "1. AP02 - Ventilation Gas Handling" |
| 2 | **TS01 — FSF WHB** | 2.1 FSF Circulating Pump (111-TS01-PU1001 A/B); 2.2 FSF Diesel Engine Circulating Pump (111-TS01-PU1003); 0.5 Steam Drum; 2.4 Blowdown pit |
| 3 | **TS02 — FCF WHB** | 3.1 FCF Circulating Pump (111-TS02-PU1001A/B); 3.2 FCF Diesel Engine Circulating Pump (111-TS01-PU1003); 3.3 Steam Drum; 3.4 Blowdown pit; 3.4(duplikat) Acetylene |
| 4 | **UC04 — Dust Conveying** | 4.1 Dust crusher (111-UC04-CR1001A~D); 4.2 Dust Conveyor from WHB FCF Crusher (111-UC04-CV1005A/B); 4.3 Dust Conveyor from FCF ESP (111-UC04-CV1006A/B); 4.4 Compress Air Tank CV1005A/B; 4.5 Pneumatic Bin CV1005A/B; 4.6 Compress Air Tank CV1006A/B; 4.7 Pneumatic Bin CV1006A/B; 4.8 Is isolation valve lever arm fully closed? (CV1003A~CV1006B, 16 valve, checkbox Start/End); 4.9 Is feed valve lever arm fully closed?; 4.10 Is discharge valve lever arm fully closed? |
| 5 | **SG01 — FSF Gas Handling** | 5.1 Dust Chamber; 5.2 ESP; 5.3 Top hot air fan & Cathode air fan |
| 6 | **SG03 — FCF Gas Handling** | 6.1 Dust Chamber; 6.2 ESP; 6.3 Top hot air fan & Cathode air fan |
| 7 | **AP03 — Fugitive Gas Desulphurization** | 7.1 Venturi Scrubber (AP03-SC1001); 7.2 Gas Cooling Tower (AP03-CT1001); 7.3 Tower Cooler Plate Heat Exchanger (AP03-HX1001A/B); 7.4 Gas Scrubbing Tower (AP03-SC1002); 7.5 Desulfurization Tower (AP03-SC1003); 7.6 Waste Acid Buffer Tank (AP03-TK1001); 7.7 Mechanical Seal Water Collection Tank (AP03-TK1003); 7.8 Hydrogen Peroxide Tank (AP03-TK1002A/B); 7.9 Desulfurization Relay Blower (AP03-FA1001) |

> Catatan: GH memakai `0.5 Steam Drum` dan `2.4 Blowdown pit` serta nomor 3.4 ganda — dipertahankan sesuai PDF. "SHIFT" pada header GH bernilai "Day" di contoh PDF.

### 5.2 Jumlah Parameter (estimasi dari ekstraksi)
| Area | Halaman PDF | Perkiraan baris parameter (leaf) |
|---|---|---|
| FSF | 3 (A4) | ± 230 – 250 |
| FCF | 3 (Letter) | ± 180 – 200 |
| Gas Handling | 3 (A4) | ± 190 – 210 |

> Angka final ditetapkan saat templating (Fase desain detail) — dihitung per leaf parameter (termasuk sub-item seperti PG012A/B/C).

### 5.3 Daftar Nilai yang Terlihat di PDF (untuk validasi tampilan output)
PDF sampel sudah berisi nilai contoh (nol/kosong/kata "Normal", "Yes" dll.) yang **tidak** dianggap data aplikasi — aplikasi hanya mengisi nilai yang diinput FO. Hal-hal yang tampak seperti angka bawaan (mis. `0` pada ΔT HX1001A/B/C, atau `-` pada PG005C) adalah bagian dari form asli (teks baku) atau nilai contoh; **template harus memisahkan teks baku vs nilai input**.

### 5.4 Jenis Input & Validasi per Parameter
| Tipe | Contoh | Validasi |
|---|---|---|
| **Numeric + unit** | `Max motor temperature` (°C), `Discharge Pressure` (MPa), `Suction valve opening` (⁰ atau %), `Battery Voltage` (V) | Angka desimal/integer; rentang wajar opsional per parameter (admin-defined warning, bukan hard-block kecuali ditentukan); satuan tampil tetap dari template; tidak boleh kosong saat submit (kecuali ditandai opsional) |
| **Text pendek** | `Tower Condition (Normal/Leakage/etc)`, `*Please write if there anomaly` | Maks 120 karakter; bisa juga memilih chip "Normal" / "Leakage" / "etc" (nilai tetap dari template) sebagai shortcut |
| **Text bebas / catatan** | `Note` per baris, blok `Note` bawah | Maks 500 karakter |
| **Pilihan (Yes/No)** | `Is the conveyor swelling?`, `Is the rotary feeder running normal ?`, `Any leakage…?` | Dropdown: Yes / No (form asli menampilkan "Yes"/"No" di kolom Start Shift) |
| **Pilihan (Normal/Not Normal)** | `Screw conveyor greasing normal`, `Check spider coupling condition` | Dropdown: Normal / Not Normal |
| **Pilihan (Normal/OK/No)** | GH 7.8 `Dosing Pump Condition (OK/No)` | Dropdown: OK / No |
| **Pilihan (Normal/Leakage/etc)** | GH 7.1–7.7 `Tower Condition` | Dropdown: Normal / Leakage / etc + teks bebas |
| **Checkbox** | FSF 2.3 Furnace Maintenance; GH 4.8–4.10 Valve lever arm | Boolean per sub-item, 2 kotak (Start Shift & End Shift) |
| **Status instalasi** | FSF Natural Gas Burner `Is the burner installed?` (16 burner) | Dropdown: Installed / Not Installed |
| **Online Pump** | GH 7.1–7.6 `Online Pump (PU1001A/B)` | Dropdown: A / B / Both / Off (mengikuti form: baris nama pump dengan tanda "—" di unit) |
| **Dasbor otomatis** | `ΔT Hot Side` (3 baris A/B/C) | Dihitung otomatis = TG-in − TG-out (derajat), read-only, tetap dikirim ke PDF |

**Aturan finding:** setiap parameter (kecuali baris header/section) punya ikon 📎 "Catat Finding". Jika FO menandai nilai yang tidak normal (mis. "Not Normal", "No", "Leakage", angka di luar rentang wajar), aplikasi **menyarankan** membuat finding (wajib isi deskripsi minimal; bisa juga tetap simpan sebagai laporan normal bila FO memilih "tanpa finding" dengan alasan). Finding menyimpan: parameter, nilai saat itu, deskripsi, foto(-foto), waktu, oleh FO.

---

## 6. Alur Kerja Pengisian Inspeksi

### 6.1 Konsep Shift & 2× Inspeksi
- 1 hari kerja dibagi 2 shift: **Day** (mis. 07:00–19:00) dan **Night** (19:00–07:00). Jam dapat diatur Admin di `Settings` (`shift_day_start`, `shift_day_end`, `shift_night_start`, `shift_night_end`).
- Setiap shift punya **2 laporan per area**: **Awal Shift** (AWAL) dan **Akhir Shift** (AKHIR). Empat slot per hari per area: `Day-Awal`, `Day-Akhir`, `Night-Awal`, `Night-Akhir`.
- Penamaan slot ditampilkan sebagai badge; di PDF asli, kolom `Start Shift` diisi nilai inspeksi **Awal Shift**, kolom `End Shift` diisi nilai inspeksi **Akhir Shift**. (Jika area hanya diisi 1×, kolom yang sesuai tetap terisi dan kolom lain kosong — lihat aturan penggabungan 6.4.)

### 6.2 Alur FO Membuat Laporan
1. Login → Dashboard FO.
2. Pilih **Area** (hanya area yang menjadi PIC-nya) → **Shift** (Day/Night, default terdeteksi dari jam saat ini) → **Jenis Inspeksi** (Awal Shift / Akhir Shift) → **Tanggal** (default hari ini).
3. Sistem cek apakah slot (area+shift+tanggal+jenis) sudah ada laporan milik FO lain: jika sudah ada yang **Submitted**, tombol membuat laporan baru di-disable dan menampilkan info laporan tersebut (link "Lihat"); jika ada **Draft**, FO bisa lanjut atau buat draft baru hanya jika ia PIC area & shift yang sama (lihat 6.5).
4. Form terbuka dengan header otomatis (Shift = Day/Night, Date, FO Name = nama FO login + nama lain yang ditugaskan, ID Badge).
5. FO mengisi parameter per section. Setiap baris menampilkan **riwayat** janjinya (lihat 6.3). Menyimpan bisa dilakukan **kapan saja** → status **Draft** (auto-save setiap 20 detik & saat pindah section).
6. FO klik **Submit Laporan** → validasi kelengkapan → status **Submitted** → laporan terkunci (tidak bisa diedit FO; supervisor dapat "Reopen" dengan catatan; perubahan tercatat di audit log).
7. Setelah submit, finding yang dicatat otomatis terkirim ke Maintenance (di-create saat finding dibuat, bukan saat submit — agar maintenance bisa mulai lebih awal; finding draft disimpan sebagai `DRAFT`).

### 6.3 Riwayat Inspeksi per Parameter (Handover Antar Shift)
Setiap baris parameter menyimpan **badge riwayat** yang bisa dibuka (popover/drawer) dan juga **nilai ringkas di kolom referensi**:

| Urutan sebelumnya | Ditampilkan sebagai |
|---|---|
| Akhir Shift Night (hari sama, jika Day) | **"Night Akhir — nilai"** (primary reference untuk Day Awal) |
| Awal Shift Night (hari sama) | "Night Awal — nilai" |
| Akhir Shift Day (hari sebelumnya, jika Night) | "Day Akhir (kemarin) — nilai" |
| Awal Shift Day (hari sebelumnya) | "Day Awal (kemarin) — nilai" |

- Untuk **Awal Shift**, sistem otomatis menampilkan nilai **Akhir Shift dari shift sebelumnya** di tiap parameter (contoh: Day Awal → lihat Night Akhir; Night Awal → lihat Day Akhir hari itu sebelumnya bila ada, atau hari sebelumnya).
- Untuk **Akhir Shift**, sistem menampilkan nilai **Awal Shift shift yang sama** sebagai pembanding (terutama untuk ΔT, pressure, temperature).
- Klik badge riwayat → drawer "Riwayat Parameter" berisi timeline semua inspeksi sebelumnya yang pernah diisi untuk parameter itu (nilai, oleh FO siapa, waktu, catatan, foto finding bila ada) — lintas shift & hari, scrollable, filter 30 hari terakhir (default).
- Riwayat juga memperlihatkan **status finding** parameter tersebut (jika pernah ada finding: badge status maintenance terakhir).

### 6.4 Aturan Penggabungan ke Format PDF (Start Shift / End Shift)
Karena PDF asli hanya punya kolom `Start Shift` dan `End Shift`:
- **Start Shift** ← nilai laporan **Awal Shift** pada shift/tanggal yang dipilih.
- **End Shift** ← nilai laporan **Akhir Shift** pada shift/tanggal yang sama.
- Jika FO hanya mengisi salah satu (mis. hanya Awal Shift tersedia), kolom lainnya **kosong** di PDF (bukan diisi nilai Awal).
- Jika ada **lebih dari satu FO** yang mengisi area sama di slot sama: hanya 1 laporan Submitted per slot yang berlaku (yang pertama submit); FO lain bisa membuat draft terpisah dan supervisor memilih "jadi laporan resmi" (Fase 2) — MVP: satu laporan resmi per slot, FO lain hanya bisa melanjutkan draft yang sama bila supervisor meng-assign.
- Untuk PDF "gabungan", urutan: **FSF (3 hal.) → FCF (3 hal.) → Gas Handling (3 hal.)**, masing-masing memakai laporan resmi slot yang dipilih; bila satu area tidak ada laporannya, ditampilkan halaman form kosong (struktur tabel tetap) dengan tanda "(Belum diisi)".

### 6.5 Draft & Kelanjutan
- Status: `DRAFT` (editable, auto-save) → `SUBMITTED` (terkunci) → `REOPENED` (editable lagi oleh supervisor/FO pemilik dengan catatan) → `SUBMITTED`.
- Draft menyimpan: semua nilai parameter yang sudah diisi, posisi terakhir (section/scroll), waktu terakhir disimpan, **riwayat versi draft** (snapshot setiap autosave manual/submit — minimal tiap perubahan signifikan; simpan 20 versi terakhir per laporan).
- Draft muncul di tab **"Lanjutkan Draft"** di dashboard FO (juga di menu "Laporan Saya"). Riwayat draft **tidak hilang** setelah submit — tersimpan di detail laporan (tab Riwayat: Draft v1, v2, …, Submit).
- Draft dapat dihapus oleh pembuatnya (soft delete, tercatat di audit log) — hanya status Draft.
- **Aturan lintas shift:** draft Milik FO A yang belum selesai — jika FO A tidak hadir di shift berikutnya, **Supervisor** bisa reassign draft ke FO B (PIC area yang sama/shift berikut) atau membiarkan draft tetap milik FO A untuk dilanjutkan di shift berikutnya. Draft tidak otomatis "kedaluwarsa"; datanya tetap ada. Sistem memberi label slot aslinya dan mencatat apakah dilanjutkan Oleh Siapa (all: `last_edited_by`).
- Saat melanjutkan draft, aplikasi menampilkan banner: "Draft [Area] · [Shift] · [Tanggal] · terakhir disimpan [waktu] oleh [FO]"; nilai yang belum terisi ditandai highlight.

### 6.6 Peran Supervisor (MVP ringkas)
- Melihat semua laporan (filter area, shift, tanggal, FO, status).
- Assign area PIC dan tugsakan FO per shift (roster) — di MVP cukup mapping PIC area per FO (static/CRUD admin) + rekomendasi "FO bertugas shift ini" berdasarkan crew (Day: crew X, Night: crew Y — dapat diatur).
- Reopen laporan Submitted dengan alasan.
- Catatan supervisor pada laporan (field tambahan, tampil di PDF bagian Note bila ada — Fase 2 boleh).

---

## 7. Finding → Maintenance

### 7.1 Alur End-to-End
```
FO mengisi parameter → (tidak normal / FO klik "Catat Finding")
   → form finding: deskripsi, foto (maks 5, 5 MB/foto), severitas (Low/Medium/High/Critical), 
       parameter & nilai terkait (auto)
   → tersimpan sebagai Finding (status DRAFT bila laporan masih draft; NEW saat laporan submit)
   → OTOMATIS membuat tiket Maintenance (status: OPEN) dengan referensi finding/laporan
        ↓
Maintenance membuka menu "Findings / Maintenance"
   → update: status (Open → In Progress → Done / Postponed / Cancel / Shutdown), progress %, 
       PIC maintenance, deskripsi tindak lanjut, foto update (menggantikan tampilan foto terakhir; riwayat foto tetap)
   → bila status = "Dikerjakan saat Shutdown" → otomatis muncul di menu Shutdown
        ↓
Menu Shutdown (dikelola Maintenance, terlihat semua grup A/B/C)
   → item dengan status, progress %, target tanggal shutdown, PIC, foto terakhir & riwayat foto
   → maintenance dapat update status di menu Shutdown langsung (sinkron 2 arah dengan menu Maintenance)
```

### 7.2 Status Maintenance
| Status | Dipakai di | Warna | Arti |
|---|---|---|---|
| **OPEN** | Maintenance | Merah/oranye | Tiket baru dari finding, belum dikerjakan |
| **IN PROGRESS** | Maintenance | Biru | Sedang dikerjakan (progress 0–99%) |
| **DONE** | Maintenance | Hijau | Selesai (progress 100%) |
| **POSTPONED** | Maintenance | Kuning | Ditunda dengan alasan & rencana tanggal |
| **CANCELLED** | Maintenance | Abu | Dibatalkan dengan alasan (mis. false alarm / duplikat) |
| **SHUTDOWN** | Maintenance → Shutdown | Ungu | Dikerjakan saat shutdown; item tampil di menu Shutdown |

- **Progress %**: slider/input 0–100. Aturan: pindah ke DONE → otomatis 100%; pindah ke OPEN → 0%; In Progress bebas. Progress boleh diisi juga pada SHUTDOWN.
- Setiap perubahan status/progress/foto mencatat **riwayat update** (waktu, oleh siapa, status/%, catatan, foto) — tampil di detail tiket sebagai timeline.
- **Foto**: setiap finding & item shutdown dapat punya banyak foto. Aturan tampilan: **"foto terakhir"** (foto yang diupload paling baru oleh Maintenance/FO saat update) ditampilkan sebagai foto utama menggantikan foto sebelumnya, namun semua foto tetap tersimpan di galeri riwayat. Di daftar/tabel ditampilkan **thumbnail foto terakhir**; klik → viewer besar dengan galeri.
- File foto disimpan di **Google Drive** (folder per tiket `Findings/{tiket_id}/` ), metadata di Sheets. Upload dari HP menggunakan kamera/galeri; gambar dikompresikan di sisi klien (maks sisi terpanjang 1600 px, JPEG ~80%) sebelum upload.
- **Visibilitas lintas grup**: semua FO grup A/B/C bisa melihat daftar finding & status progress (read-only) beserta foto terakhir, — tanpa hak mengubah. Kolom "Grup" (A/B/C) menunjukkan FO pengisi/pemilik temuan.
- Bila ada beberapa finding dari satu parameter sama di beberapa shift, tiket tetap terpisah (per finding) tetapi dikelompokkan dengan badge "parameter sama" dan bisa di-link.

### 7.3 Menu Maintenance (UI)
- Halaman **Findings / Maintenance**:
  - KPI cards: Open, In Progress, Done, Postponed, Cancelled, Shutdown count.
  - Filter: area (FSF/FCF/GH), grup (A/B/C), status, severitas, tanggal, pencarian teks.
  - Tabel: ID, Tanggal & Shift, Area, Section/Parameter, Deskripsi, Severitas, Pelapor (FO+grup), Foto terakhir (thumb), Status (badge), Progress (bar + %), Update terakhir, aksi "Detail".
  - Detail tiket: info lengkap, foto before/after, timeline update, form update status/progress/foto, tombol "Pindahkan ke Shutdown".
- Halaman **Shutdown**:
  - Daftar item dengan status SHUTDOWN (dari Maintenance atau ditambah langsung?), progress, target shutdown, catatan, foto terakhir, timeline update.
  - Update status di sini (In Progress/Done/Postponed/Cancelled) akan **sinkron** ke tiket maintenance asal (status kembali berubah di menu Maintenance dengan flag `source: shutdown`).
  - KPI: total item shutdown, selesai, progress rata-rata.

### 7.4 Data Maintenance
`Maintenance_Tickets` (lihat skema di §9.2) dengan relasi 1:1 ke Finding. Setiap tiket = 1 finding. `Finding` disimpan di sheet `Findings`; `Maintenance_Tickets` berisi status & progress; `Shutdown_Items` adalah view/filter status SHUTDOWN atau sheet tersendiri `Shutdown_Items` yang juga menampung `target_shutdown_date`, `shutdown_window`, dll.

---

## 8. PDF Generation (Output Identik)

### 8.1 Persyaratan
- PDF yang dihasilkan harus **100% mirip** dengan form asli: ukuran halaman, orientasi, header kuning dengan logo Amman, judul section, struktur kolom, teks item, tag equipment merah, satuan, checkbox, highlight kuning pada note instruksi, blok Note di akhir.
- Nilai input FO muncul di kolom **Start Shift** (Awal) dan **End Shift** (Akhir). Checkbox ☐/☑ dirender untuk parameter checkbox.
- Blok header: Shift (Day/Night), Date (`dd-MMM-yy`), FO Name (maks 5 baris; bila lebih dari 5 FO mengisi? satu laporan satu FO — nama FO pengisi di baris pertama, dan FO lain yang ditugaskan di laporan gabungan?), ID Badge pasangannya.
  - **MVP:** FO Name = nama FO yang login (1 baris) dan ID Badge-nya. Baris ke-2..5 kosong. (Bila supervisor mengisi roster FO yang bertugas di slot itu, baris berikutnya terisi sesuai roster — opsional Fase 2.)
- **Mode download:**
  - FSF saja (3 hal. A4)
  - FCF saja (3 hal. Letter)
  - Gas Handling saja (3 hal. A4)
  - **Gabungan semua**: FSF + FCF + Gas Handling = 9 halaman dalam satu PDF (ukuran halaman per bagian mengikuti sumber masing-masing, seperti PDF asli).
- Nama file: `DoubleFlash_OperationReport_{FSF|FCF|GasHandling|All}_{Day|Night}_{AWAL|AKHIR}_{yyyy-MM-dd}.pdf`.
- PDF dibangkitkan di **backend Apps Script** (HtmlService lalu `getBlob()` / library PDF) atau di **frontend** (html2canvas + jsPDF / pdfmake) — keputusan arsitektur di §10. Output diunduh langsung (tanpa disimpan permanen; opsional simpan arsip di Drive `Reports/`).
- Halaman tanpa laporan: tetap ter-render struktur form dengan nilai kosong + watermark kecil "BELUM DIISI" di header (untuk mode gabungan) — sesuai kebutuhan "form kosong terlihat".
- Print-friendly: PDF dapat dicetak langsung dari viewer.

### 8.2 Strategi Implementasi Templating (untuk fase build)
1. **Ekstrak layout asli** dari PDF sumber (posisi tabel, tinggi baris, lebar kolom, font) menjadi **template JSON** per area: daftar section/sub-section/leaf parameter + koordinat/row-height + merge cell.
2. Render HTML/CSS tabel (persis seperti form) → konversi ke PDF. Alternatif: **fill-by-coordinate** ke PDF asli menggunakan overlay teks (pdf-lib) sehingga tampilan 100% identik dengan aslinya — hanya nilai yang ditimpa. **Rekomendasi: overlay PDF asli** (pdf-lib di frontend atau PdfService di Apps Script) untuk jaminan 100% kemiripan.
3. Uji: isi sampel untuk 3 area lalu bandingkan pixel-diff dengan PDF asli (target selisih hanya pada sel nilai).

### 8.3 Keterbatasan yang Disadari
- PDF asli bersifat statis (bukan AcroForm) → overlay teks adalah pendekatan paling aman untuk kemiripan 100%.
- Jika FO Name > 5 baris tidak applicable (1 laporan = 1 FO).
- Kolom `Note` per baris diisi dari catatan FO bila ada (jika tidak ada, tampil highlight kuning instruksi asli).

---

## 9. Arsitektur & Data Model

### 9.1 Arsitektur
```
┌──────────────────────────────────────────────────────┐
│  FRONTEND (GitHub Pages) — repo: fo-inspection-ui    │
│  SPA statis (Vanilla JS / React+Vite / Vue)           │
│  - Login page (logo Amman), Dashboard, Form Inspeksi  │
│  - Riwayat, Draft, Finding, Maintenance, Shutdown     │
│  - PDF download (overlay pdf-lib / viewer)            │
│  - PWA manifest + service worker (cache statis)       │
└───────────────▲──────────────────────────────────────┘
                │ HTTPS JSON API (fetch, Bearer token)
┌───────────────┴──────────────────────────────────────┐
│  BACKEND (Google Apps Script Web App)                 │
│  - doGet/doPost router → AuthService, ReportService,  │
│    FindingService, MaintenanceService, ShutdownService│
│  - Token sesi (SHA-256, expiry 8 jam), RBAC guard     │
│  - Google Sheets = database (sheet per entitas)       │
│  - Google Drive = penyimpanan foto finding/shutdown   │
│  - PDF overlay service (opsional di server)           │
└───────────────┬──────────────────────────────────────┘
        Google Sheets (DB)        Google Drive (foto, arsip)
```

**Alasan Apps Script + Sheets:** sesuai permintaan; tanpa biaya server; mudah deploy (clasp); cukup untuk volume 3 area × 4 slot/hari × ~200 parameter = ~2.400 sel/hari → ~0,9 juta sel/tahun, masih dalam kuota Sheets (10 juta sel). Untuk performa, laporan disimpan sebagai **satu baris per laporan dengan JSON `values`** (kolom besar) + tabel turunan untuk query (findings, maintenance) — menghindari satu baris per parameter.

**Frontend di GitHub:** repo GitHub Pages; deploy via `git push` (auto-deploy) atau upload dari terminal dengan `git`/`gh`. (Instruksi deploy diberikan saat fase build.)

### 9.2 Skema Data (Google Sheets)

**Sheet `Users`**
| Kolom | Tipe | Keterangan |
|---|---|---|
| user_id | string | UUID |
| username | string | = ID badge (lowercase, unik) |
| name | string | Nama lengkap FO |
| id_badge | string | ID badge (unik) |
| crew | enum | A / B / C |
| role | enum | FO / SUPERVISOR / MAINTENANCE / ADMIN |
| area_pic | string[] (CSV) | FSF, FCF, GH (boleh lebih dari satu) |
| password_hash | string | SHA-256(salt + pwd) |
| password_salt | string | random |
| must_change_password | bool | true untuk akun trial / akun baru |
| active | bool | nonaktifkan akun |
| created_at, updated_at | datetime | |

**Sheet `Settings`** (key-value): shift jam, versi template, batas upload, dll.

**Sheet `Reports`** (1 baris = 1 laporan)
| Kolom | Tipe | Keterangan |
|---|---|---|
| report_id | string | `RPT-{area}-{yyyymmdd}-{shift}-{awal/akhir}-{seq}` |
| area | enum | FSF / FCF / GH |
| report_date | date | tanggal kerja (YYYY-MM-DD) |
| shift | enum | DAY / NIGHT |
| inspection_type | enum | AWAL / AKHIR |
| slot_key | string | `{area}|{date}|{shift}|{AWAL/AKHIR}` — unik |
| status | enum | DRAFT / SUBMITTED / REOPENED |
| fo_user_id, fo_name, fo_badge, fo_crew | | pembuat laporan |
| assigned_fo_ids | CSV | FO yang bertugas di slot (roster; opsional) |
| values_json | JSON text | `{ "P-2.1-03": {"start":..., "end":...} }` atau `{param_id: value}` — nilai per parameter |
| notes_json | JSON text | catatan per baris + blok Note bawah |
| last_section_id, scroll_y | | untuk lanjut draft |
| current_version | int | versi draft |
| created_at, updated_at, submitted_at | datetime | |
| submitted_by, reopened_by, reopen_reason | | audit |
| linked_maintenance_ids | CSV | tiket yang berasal dari laporan ini |

**Sheet `Report_Draft_Versions`**
| report_id | version | saved_at | saved_by | snapshot_json (nilai + catatan) | note |
|---|---|---|---|---|---|

**Sheet `Findings`**
| Kolom | Keterangan |
|---|---|
| finding_id | `FND-{yyyymmdd}-{seq}` |
| report_id, area, section_id, param_id, param_label, param_unit | relasi ke parameter |
| value_at_finding | nilai saat finding |
| description | deskripsi temuan |
| severity | LOW / MEDIUM / HIGH / CRITICAL |
| reporter_user_id, reporter_name, reporter_crew | FO pelapor |
| found_at | datetime |
| status | DRAFT / SUBMITTED (mengikuti laporan) |
| photo_ids | CSV → Drive file IDs (foto awal) |
| created_at, updated_at | |

**Sheet `Maintenance_Tickets`** (1:1 finding)
| Kolom | Keterangan |
|---|---|
| ticket_id | `MT-{yyyymmdd}-{seq}` |
| finding_id | FK |
| status | OPEN / IN_PROGRESS / DONE / POSTPONED / CANCELLED / SHUTDOWN |
| progress | 0–100 |
| pic_maintenance | nama/ID |
| action_plan / notes | tindak lanjut |
| postpone_reason, postpone_until | jika postponed |
| cancel_reason | jika cancelled |
| latest_photo_id | foto update terakhir (tampil utama) |
| shutdown_flag | bool (= status SHUTDOWN) |
| source | FO / MAINTENANCE |
| created_at, updated_at, updated_by | |

**Sheet `Maintenance_Updates`** (timeline)
| update_id | ticket_id | at | by_user | by_name | old_status | new_status | progress | note | photo_id | source (maintenance/shutdown) |

**Sheet `Shutdown_Items`**
| Kolom | Keterangan |
|---|---|
| shutdown_id | `SHD-{yyyy}-{seq}` |
| ticket_id | FK ke Maintenance_Tickets |
| title / finding_id / area | snapshot referensi |
| status | IN_PROGRESS / DONE / POSTPONED / CANCELLED (sub-status saat shutdown) |
| progress | 0–100 |
| target_shutdown_date / shutdown_window | jadwal shutdown |
| pic_maintenance | |
| latest_photo_id | foto update terakhir |
| created_at, updated_at | |

**Sheet `Maintenance_Photos` / `Shutdown_Photos`** (metadata foto)
| photo_id | owner_type (FINDING/MAINTENANCE/SHUTDOWN) | owner_id | drive_file_id | url | uploaded_by | uploaded_at | caption | is_latest |

**Sheet `Form_Templates`** (master parameter)
| area | template_version | section_json (list section → sub-section → leaf: `param_id`, `no`, `equipment`, `equipment_tag`, `item`, `unit`, `input_type`, `options`, `default_value`, `is_required`, `note`, `highlight_note`, `sub_items`, `row_order`, `min/max_warn`, `formula`) | updated_at |

**Sheet `Audit_Log`**: `at, user, action, entity, entity_id, detail_json`.

### 9.3 API Endpoints (Apps Script `doPost` action-based)
Contoh (JSON body `{action, token, payload}`; respons `{ok, data, error}`):

| Action | Akses | Fungsi |
|---|---|---|
| `auth.login` | publik | login username+password → token + profil |
| `auth.changePassword` | login | ganti password |
| `auth.me` | login | profil sesi |
| `users.list` / `users.create` / `users.update` / `users.resetPassword` | ADMIN | CRUD FO & grup |
| `templates.get` | login | template parameter per area |
| `reports.list` | login (filter sesuai peran) | daftar laporan + status |
| `reports.get` | login | detail laporan + nilai + riwayat draft |
| `reports.saveDraft` | FO (pemilik) | simpan draft + snapshot versi |
| `reports.submit` | FO (pemilik) | validasi & submit; trigger create tiket dari findings |
| `reports.reopen` | SUPERVISOR/ADMIN | buka laporan submitted |
| `reports.history` | login | riwayat nilai satu parameter (lintas laporan) |
| `reports.slotInfo` | login | cek slot terisi + riwayat shift sebelumnya |
| `findings.list` / `findings.get` | login | daftar temuan (filter) |
| `findings.create` / `findings.update` | FO (pemilik laporan) | catat/ubah finding |
| `findings.uploadPhoto` | login | upload foto (base64 → Drive) |
| `maintenance.list` / `maintenance.get` | MAINTENANCE, SUPERVISOR, ADMIN (+FO read) | daftar tiket |
| `maintenance.update` | MAINTENANCE (ADMIN) | status/progress/PIC/catatan/foto |
| `shutdown.list` | login | daftar item shutdown |
| `shutdown.update` | MAINTENANCE | status/progress/foto/target |
| `pdf.generate` | login | generate PDF (mode single/gabungan) → base64/URL |
| `dashboard.summary` | login | ringkasan KPI |

**Keamanan:** token random 32-byte disimpan di `Sessions` (sheet/cache) dengan expiry; password di-hash; validasi role di server pada setiap action (bukan hanya UI); rate-limit login (5 percobaan/menit); file upload dicek MIME (image/jpeg, png, webp) & ukuran; URL Drive tidak publik (hanya lewat proxy/`file.get` dengan token).

### 9.4 Struktur Folder Repo Frontend (GitHub)
```
fo-inspection-ui/
├─ index.html                # shell SPA
├─ assets/logo-amman.svg     # logo header/login
├─ src/
│  ├─ app.js / router
│  ├─ api.js                 # wrapper fetch ke Apps Script
│  ├─ pages/ login, dashboard, report-form, history, draft,
│  │          findings, maintenance, shutdown, admin, users
│  ├─ components/ (table-header, param-row, history-popover, photo-gallery, progress, badge)
│  ├─ templates/ (fsf.json, fcf.json, gh.json)   # parameter template (mirror dari backend)
│  └─ pdf/ (pdf-overlay.js, templates pdf asli per area)
├─ docs/ (PRD, API.md, DEPLOY.md)
└─ .github/workflows/ deploy-not-needed (GitHub Pages from branch)
```

---

## 10. UI/UX Requirements

### 10.1 Gaya Visual
- Modern, profesional, bersih; **identitas PT Amman Mineral**: logo di halaman login & header dashboard, aksen kuning Amman dengan teks gelap; palet netral abu/putih untuk area kerja agar tabel form tetap terbaca.
- Tipografi: sans-serif modern (Inter/Plus Jakarta Sans/Segoe UI fallback) untuk UI; tabel PDF menggunakan font yang sama dengan form asli (Calibri-like).
- Komponen: card dengan radius 12–16px, shadow halus, status badge berwarna, progress bar, toast, modal, skeleton loading.
- Responsif adaptif untuk semua orientasi & ukuran layar: desktop/landscape (pengisian panjang), tablet, dan **mobile phone** (operator di lapangan) — detail di §10.4.
- Aksesibilitas: kontras cukup, label jelas, keyboard navigable; tabel form dirancang nyaman untuk ±200 baris dengan **section collapsible**, sticky header kolom, pencarian parameter, filter "Belum diisi", dan penanda progress ("124/210 terisi").

### 10.2 Halaman & Kebutuhan Fungsional UI
| Halaman | Elemen kunci |
|---|---|
| **Login** | Logo Amman; input Username (ID Badge) & Password; tombol Masuk; info "Akun trial: trial / trial" (hanya mode demo); pesan error jelas; lupa password → hubungi admin |
| **Dashboard** | Sapaan FO + nama, grup, area PIC; kartu KPI (laporan hari ini, draft menunggu, finding open, shutdown); tombol cepat "Mulai Inspeksi"; daftar "Tugas Shift Ini" (roster); riwayat singkat laporan terakhir; logo Amman di header |
| **Mulai Inspeksi** | Pilih Area (kartu dengan ikon & warna), Shift (Day/Night), Jenis (Awal/Akhir), Tanggal; info slot terisi/draft; preview riwayat shift sebelumnya; tombol "Mulai / Lanjutkan Draft" |
| **Form Inspeksi** | Header hijau/kuning seperti form (Shift, Date, FO Name, ID Badge); tabel 7 kolom persis PDF; section collapsible; sub-item; input sesuai tipe; tombol "📎 Finding" per baris; badge riwayat nilai sebelumnya di kolom referensi; autosave indicator; tombol Simpan Draft / Submit; progress bar kelengkapan; navigasi section cepat (side rail); konfirmasi submit |
| **Riwayat / Laporan Saya** | Daftar laporan & draft milik FO (semua area); filter; buka draft → lanjutkan; lihat laporan submitted; tab Riwayat Draft |
| **Detail Laporan (read-only)** | Tabel nilai Start/End; info pengisi, waktu submit; daftar finding terkait & status maintenance; tombol Download PDF (single area atau bagian dari gabungan); tombol Reopen (supervisor) |
| **Findings (FO view)** | Semua temuan lintas grup: filter; kolom foto terakhir; status maintenance & progress; read-only |
| **Maintenance** | KPI; filter; tabel; detail tiket dengan timeline, foto before/after, form update status/progress/foto; tombol "Dikerjakan saat Shutdown" |
| **Shutdown** | Daftar item shutdown; KPI; detail dengan timeline + foto; update status/progress/foto; filter area/grup |
| **Download PDF** | Pilih laporan (area + tanggal + shift); opsi "Area saja" vs "Gabungan (FSF+FCF+GH)"; preview/thumbnail 9 halaman; tombol Download |
| **Admin: Users** | CRUD FO (nama, badge, grup A/B/C, area PIC, peran, aktif/nonaktif, reset password); import CSV opsional |
| **Admin: Template & Settings** | Editor parameter (urutan, teks, tipe input, unit) — untuk revisi form; jam shift Day/Night; mapping crew ke shift |

### 10.3 Warna status (konsisten di semua menu)
| Status | Warna (indikatif) |
|---|---|
| Draft | Slate/abu-biru |
| Submitted | Hijau tua |
| OPEN / New | Merah |
| IN PROGRESS | Biru |
| DONE | Hijau |
| POSTPONED | Kuning/amber |
| CANCELLED | Abu |
| SHUTDOWN | Ungu |
| Severity: Low / Medium / High / Critical | Hijau / Kuning / Oranye / Merah |

### 10.4 Layout Adaptif — Landscape, Portrait & Mobile Phone
Aplikasi harus **responsif terhadap ukuran dan orientasi layar** (termasuk saat perangkat diputar). Layout menyesuaikan otomatis tanpa horizontal scroll halaman, dan seluruh fungsi inti (pengisian form, finding, foto, maintenance, shutdown, download PDF) tetap bisa dipakai di semua orientasi.

#### 10.4.1 Breakpoint
| Kategori | Lebar viewport | Orientasi | Perangkat contoh |
|---|---|---|---|
| **XS — Mobile Portrait** | < 480 px (360–479) | portrait | HP Android/iOS |
| **SM — Mobile Landscape / HP besar** | 480–767 px | landscape (HP) / portrait besar | HP diputar, phablet |
| **MD — Tablet Portrait** | 768–1023 px | portrait | tablet 768–834 |
| **LG — Tablet Landscape / Laptop kecil** | 1024–1439 px | landscape | iPad landscape, laptop 1280 |
| **XL — Desktop** | ≥ 1440 px | landscape | monitor 1440–1920+ |

Breakpoint berbasis **lebar + orientasi** (bukan device sniffing): CSS media queries + ukuran container; JS hanya untuk state (menu drawer, orientasi). `@media (orientation: landscape)` dipakai untuk aturan khusus orientation (mis. layout 2 kolom, tinggi baris lebih rapat, sticky bottom bar dikompakkan).

#### 10.4.2 Matriks Layout per Halaman
| Halaman / Komponen | XL & LG (landscape desktop/tablet) | MD (tablet portrait) | XS/SM (mobile phone, portrait & landscape) |
|---|---|---|---|
| **Shell / Navigasi** | Sidebar kiri lebar (240–280 px) + konten; header atas dengan logo Amman, nama FO, grup, tombol logout | Sidebar collapse jadi rail ikon (72 px) atau drawer tersembunyi; header tetap | **Top app bar** ringkas (logo + judul + avatar/menu) + **bottom tab bar** (Beranda, Inspeksi, Finding, Maintenance, Shutdown) — 5 tab; navigasi sekunder lewat drawer "☰" |
| **Login** | Kartu terpusat 2 kolom (logo/ilustrasi kiri, form kanan) | Kartu 1 kolom terpusat, logo di atas | Layar penuh 1 kolom; input & tombol full-width (min 48 px tinggi); keyboard tidak menutup tombol Masuk |
| **Dashboard** | Grid KPI 4 kolom + 2 kolom konten (Tugas Shift & Aktivitas) | Grid KPI 2 kolom; konten 1 kolom bertumpuk | KPI jadi kartu horizontal scroll atau 2 kolom rapat; tombol utama "Mulai Inspeksi" **sticky** di bottom bar; daftar vertikal |
| **Mulai Inspeksi** | Kartu area dalam grid 3 kolom; pilihan Shift/Jenis segmen horizontal | Kartu area 2–3 kolom; segmen Shift/Jenis satu baris | Kartu area 1 kolom (tap target besar); pilihan Shift & Jenis jadi **segmented button full-width** bertumpuk; tanggal pakai date picker native |
| **Form Inspeksi — tabel parameter** | Tabel 7 kolom penuh sesuai PDF (No · Equipment · Items · Start Shift · End Shift · Unit · Note) + kolom aksi Finding; **sticky header** kolom + sticky baris section; minimap/side rail navigasi section di kiri; tinggi baris nyaman; input inline di sel Start/End | Tabel 7 kolom tetap, font & padding dipadatkan (12–13 px); side rail section dilipat jadi dropdown anchor; kolom Note bisa dilipat (toggle) | **Bukan tabel 7 kolom sempit** — diubah menjadi **kartu parameter vertikal (card list)**: setiap baris parameter = satu kartu berisi: No + nama Equipment (tag merah) → Items → dua input besar berlabel **Start Shift** & **End Shift** (min 44 px, `inputmode="decimal"` untuk numerik) → Unit (suffix di input) → Note/riwayat ringkas → tombol "📎 Finding". Header section jadi **sticky accordion header** (No + nama section + progress "x/y"). Tetap tampil **pratinjau tampilan PDF** (tombol "Lihat sebagai tabel") yang bisa di-zoom/scroll 2 arah untuk pengguna yang ingin lihat grid asli |
| **Form Inspeksi — header** | Blok kuning header 4 kolom (Shift | Date | FO Name | ID Badge) sesuai form | Ringkas 2 baris (Shift+Date / FO+Badge) | Ditampilkan sebagai **info strip** 2 kolom kecil di atas accordion; tidak sticky agar hemat ruang |
| **Form Inspeksi — aksi** | Tombol Simpan Draft & Submit di top bar kanan + floating save indicator | Tombol di sticky bottom bar | **Sticky bottom bar** berisi progress kelengkapan + tombol "Simpan Draft" & "Submit" (selalu terlihat); autosave indicator di top bar |
| **Riwayat parameter (drawer)** | Popover/drawer samping kanan 360 px | Drawer samping 320 px | **Bottom sheet** full-width (swipe down untuk tutup) dengan timeline vertikal |
| **Finding form + foto** | Modal 640 px, upload drag-drop + galeri grid | Modal 90% lebar | **Full-screen modal / bottom sheet**; tombol kamera besar ("Ambil Foto") + pilih galeri; preview thumbnail 3 kolom; kamera native `capture="environment"` |
| **Daftar laporan, Findings, Maintenance, Shutdown** | Tabel multi-kolom (kolom: ID, tanggal, area, deskripsi, pelapor, foto, status, progress, aksi) | Tabel dengan kolom prioritas (kolom sekunder disembunyikan; baris bisa di-expand) | **Kartu list vertikal**: judul + badge status + progress bar + thumbnail foto terakhir; filter jadi chip horizontal scroll + tombol "Filter" (bottom sheet) |
| **Detail tiket (maintenance/shutdown)** | 2 kolom: info kiri, timeline & foto kanan | 1 kolom bertumpuk | 1 kolom; aksi update status/progress sebagai **sticky bottom action bar**; progress pakai slider besar; foto buka viewer fullscreen |
| **Download PDF** | Preview 2–3 thumbnail per baris; opsi radio "Area saja / Gabungan" | Thumbnail 2 per baris | Thumbnail 1–2 per baris; opsi radio vertikal full-width; tombol download full-width; PDF viewer tersedia fullscreen |
| **Admin Users / Template** | Tabel CRUD penuh + modal form | Tabel ringkas | Kartu list + form bottom sheet; edit template parameter dibatasi read-only di XS (disarankan desktop) |

#### 10.4.3 Prinsip Layout Adaptif
- **Mobile-first CSS**: base style XS → min-width media queries untuk SM/MD/LG/XL (progressive enhancement).
- **Satu sumber data, dua presentasi**: data form sama; di mobile dirender sebagai kartu parameter, di ≥ MD dirender sebagai tabel — memakai komponen & state yang sama (tidak ada duplikasi logika validasi/autosave).
- **Tidak ada horizontal scroll tak terkendali** di level halaman; tabel/grid yang lebar di mobile hanya muncul di dalam area scroll terisolasi (pratinjau PDF) atau diganti kartu.
- **Sticky elements** aman dari notch/gesture bar: `env(safe-area-inset-bottom)` untuk bottom bar & bottom sheet (mobile), `viewport-fit=cover`.
- **Target sentuh ≥ 44×44 px** untuk semua tombol/input di XS–SM; jarak antar kontrol ≥ 8 px.
- **Tipografi adaptif**: font base 16 px di mobile (mencegah auto-zoom iOS pada input), 14–15 px di desktop; `clamp()` untuk heading; input numerik `inputmode="decimal"`/`"numeric"`, `type="number"` dihindari bila perlu kontrol format bebas.
- **Orientasi**: saat HP diputar ke **landscape** (tinggi viewport kecil, mis. 360–430 px): top bar & bottom bar dikompakkan (tinggi 48 px), form kartu menampilkan 2 kolom input Start/End bersebelahan, section header sticky lebih tipis, modal full-screen tetap; **tidak mengunci orientasi** — pengguna bebas rotate. Jika perangkat dirotate saat mengisi, state input & scroll section dipertahankan (tidak reload/form reset).
- **Tablet hybrid**: di MD/LG layout mengikuti desktop yang dipadatkan (tabel tetap terlihat), sidebar rail ikon.
- **PWA & native feel**: `manifest.json` dengan `display: standalone`, `orientation: any`, ikon; theme-color kuning Amman; dukungan tombol back Android (history state untuk drawer/section/modal), pull-to-refresh dinonaktifkan pada form agar tidak memicu reload saat scroll ke atas.
- **Zona jempol (mobile)**: aksi utama (Simpan Draft, Submit, "Mulai Inspeksi", update status) ditempatkan di **bottom 1/3 layar** (sticky bottom bar), bukan hanya top-right.
- **Keyboard mobile**: saat input numerik fokus, bottom bar tetap dapat diakses (tidak tertutup keyboard virtual); pada `visualViewport` resize, sticky bar mengikuti tinggi viewport.
- **Performa di mobile**: daftar ±200 parameter dirender bertahap — **virtualisasi/lazy render** per section (hanya section yang terlihat + tetangganya yang ada di DOM); accordion collapsed secara default di XS kecuali section yang sudah terisi/dibuka.
- **Aksesibilitas & teks**: tidak ada teks lebih kecil dari 12 px; kontras WCAG AA; tombol ikon punya `aria-label`.

#### 10.4.4 Contoh Wireframe (ringkasan)
```
XL/LG (landscape)                        XS (mobile portrait)
┌────┬────────────────────────────────┐  ┌────────────────────────────────┐
│Logo│ Topbar: logo · FO · grup · ⎋   │  │ ☰  AMMAN FO Inspection      👤 │
│Side│ ┌ KPI ─ KPI ─ KPI ─ KPI ─────┐ │  ├────────────────────────────────┤
│bar │ │ Tabel Form: No|Equip|Items| │ │  │ ▼ 2. PS01 - Flash Smelting F...│
│    │ │ Start|End|Unit|Note  (sticky│ │  │   12/34 terisi                 │
│    │ │ header) · section sticky    │ │  ├────────────────────────────────┤
│    │ └─────────────────────────────┘ │  │ 2.1 Combustion air fan         │
└────┴────────────────────────────────┘  │     (111-PS01-FA1001 A/B)       │
                                         │ Discharge pressure             │
MD (tablet portrait)                     │ [ Start Shift ][ End Shift ] kPa│
┌──┬──────────────────────────────┐      │ 📎 Finding   ⟲ riwayat: 0.65   │
│▣ │ Tabel 7 kolom dipadatkan     │      ├────────────────────────────────┤
│  │ (sidebar jadi rail ikon)     │      │ …kartu parameter berikutnya    │
└──┴──────────────────────────────┘      ├────────────────────────────────┤
                                         │ 63/210 terisi  [Simpan Draft]  │
                                         │ [        Submit Laporan      ] │
                                         ├────┬────┬────┬────┬───────────┤
                                         │Ber │Insp│Find│Mnt │ Shutdown  │
                                         └────┴────┴────┴────┴───────────┘
```
#### 10.4.5 Acceptance Layout
- Di lebar 360 px, 390 px, 768 px, 1024 px, 1440 px, dan 1920 px (portrait & landscape) tidak ada horizontal scroll halaman; tombol utama tetap dapat diklik; konten tidak terpotong.
- Memutar perangkat (portrait ↔ landscape) saat berada di form atau modal tidak menghilangkan input yang sedang diketik maupun posisi section.
- Di mobile, setiap parameter dapat diisi lengkap (Awal & Akhir), finding dapat dibuat dengan foto kamera, dan PDF dapat diunduh — tanpa perlu membuka desktop.
- Bottom tab bar (XS) menyorot halaman aktif; tombol back Android menutup drawer/modal/bottom sheet terlebih dahulu sebelum keluar halaman.

---

## 11. Non-Functional Requirements

| Aspek | Kebutuhan |
|---|---|
| Performa | Form ~230 parameter ter-render < 1,5 detik; autosave tidak mengganggu mengetik (debounce); API response < 2 detik normal |
| Keandalan | Autosave lokal (localStorage) sebagai cadangan bila jaringan putus; retry sinkronisasi; draft tidak hilang walau tab tertutup |
| Kapasitas | 3 area × 4 slot/hari × 365 hari ≈ 4.380 laporan/tahun; finding & foto bertambah — Sheets tetap ringan karena JSON per laporan |
| Keamanan | Password hash + salt, token expiring, RBAC server-side, audit log, validasi upload, HTTPS (GitHub Pages + Apps Script) |
| Kompatibilitas | Chrome/Edge/Firefox/Safari terbaru, Android Chrome, Safari iOS; responsif adaptif 360 px+ untuk portrait & landscape; breakpoint di §10.4 |
| Bahasa | UI Bahasa Indonesia; label form & PDF Bahasa Inggris (sesuai asli) |
| Backup | Sheets version history + export mingguan (opsional Apps Script trigger) |
| Audit | Semua perubahan laporan/finding/maintenance/shutdown tercatat (siapa, kapan, apa) |

---

## 12. Acceptance Criteria (Ringkas & Terukur)

1. **Login & akun**: FO login dengan ID badge; akun trial `trial/trial` berhasil; password salah ditolak; FO hanya melihat area PIC-nya.
2. **Kelengkapan form**: ketiga area menampilkan seluruh section/sub-section/parameter sesuai PDF asli; label, nomor, tag, satuan, highlight kuning note, checkbox — sesuai.
3. **Siklus inspeksi**: FO dapat membuka slot Day/Night × Awal/Akhir, mengisi, simpan draft, menutup browser, login lagi, dan melanjutkan draft di posisi yang sama (nilai & catatan utuh) — draft tidak hilang.
4. **Riwayat shift**: Day Awal menampilkan nilai **Night Akhir** shift sebelumnya per parameter; drawer riwayat menampilkan semua inspeksi sebelumnya; semua data akurat per parameter.
5. **Finding**: FO mencatat finding dengan foto; tiket maintenance otomatis muncul di menu Maintenance dengan status OPEN; pelapor (FO + grup) terlihat.
6. **Maintenance**: update status (OPEN→IN PROGRESS→DONE / POSTPONED / CANCELLED / SHUTDOWN), progress % (bar & angka), foto update; foto terakhir menggantikan tampilan sebelumnya, riwayat foto tetap; perubahan tercatat di timeline.
7. **Shutdown**: item berstatus SHUTDOWN tampil di menu Shutdown; update status/progress/foto di menu Shutdown sinkron balik ke menu Maintenance; semua grup FO melihat status & progress (read-only).
8. **PDF**: Download "FSF saja", "FCF saja", "Gas Handling saja", dan "Gabungan (9 hal.)" — format header kuning, logo Amman, judul section, kolom, teks, warna, checkbox, satuan identik dengan PDF asli; nilai Start/End benar. Perbandingan side-by-side disetujui pemilik produk.
9. **PIC terlihat**: laporan menampilkan nama & ID badge FO pengisi; daftar laporan menampilkan PIC area; dashboard menampilkan grup FO.
10. **Grup A/B/C**: data FO (nama, ID badge, crew) tampil benar di UI admin, laporan, dan menu maintenance (kolom grup).
11. **Layout adaptif**: pada lebar 360 px, 390 px, 768 px, 1024 px, 1440 px & 1920 px (portrait dan landscape) tidak ada horizontal scroll halaman; di mobile phone form parameter tampil sebagai kartu (bukan tabel 7 kolom) dengan input Start/End, finding+foto kamera, dan unduh PDF berfungsi; memutar orientasi tidak menghilangkan input; bottom tab bar & sticky bottom action bar bekerja; tombol sentuh ≥ 44 px. (Detail §10.4.5.)

---

## 13. Risiko & Pertanyaan Terbuka (untuk dikonfirmasi sebelum build)

| # | Pertanyaan / Risiko | Default yang disarankan |
|---|---|---|
| 1 | **Jam shift** Day/Night — jam berapa mulai & selesai? | Day 07:00–19:00, Night 19:00–07:00 — dapat diatur admin |
| 2 | **FO Name 5 baris** di header PDF — apakah semua FO yang bertugas di shift itu ditulis? | MVP: 1 baris FO pengisi; opsional roster FO bertugas mengisi baris 2–5 |
| 3 | **Penomoran anomali** (FSF 6→9→10, FCF 6.7–6.8, GH 0.5/2.4, nomor ganda 3.6/3.4) — pertahankan apa adanya? | Pertahankan 100% sesuai PDF asli |
| 4 | **Nilai yang tampak terisi di PDF contoh** (mis. "Normal", "Yes", angka 0 pada ΔT) — dianggap teks baku atau contoh? | Teks baku tetap di template; angka 0 pada ΔT = dihitung otomatis (bukan bawaan) |
| 5 | **Satu area diisi berapa FO** per shift? | Boleh lebih dari satu; satu laporan resmi per slot (yang submit pertama) |
| 6 | **Draft lintas shift**: apakah draft FO yang tidak lanjut boleh dilanjutkan FO lain di shift berikutnya? | Default: tetap milik pembuat; Supervisor dapat reassign |
| 7 | **Foto**: berapa banyak & ukuran maksimum per finding? | Maks 5 foto, 5 MB/foto (dikompres di klien) |
| 8 | **Permission Apps Script / Google Workspace** — apakah deployment harus "Anyone" (domain access)? | Web app: "Anyone" dengan login aplikasi sendiri; bisa dibatasi domain bila pakai Workspace |
| 9 | **Siapa yang bisa akses menu Shutdown** untuk update? | Maintenance (update), FO/semua (read-only) |
| 10 | **Logo Amman** — file SVG/PNG resmi akan disediakan? | Sementara placeholder SVG sederhana, siap diganti |
| 11 | **Repositori GitHub** — nama repo & akun? | `fo-inspection-ui` di akun pribadi user; deploy GitHub Pages |
| 12 | **Supervisor saat ini belum punya akun di UI** — perlu dibuatkan akun? | Admin dapat membuat; seed dengan 1 akun supervisor demo |

---

## 14. Rencana Rilis (Tahapan)

| Tahap | Isi | Deliverable |
|---|---|---|
| **Tahap 0 — Persetujuan PRD** | Review dokumen ini, jawab pertanyaan §13 | PRD final |
| **Tahap 1 — Fondasi** | Repo GitHub, Apps Script project, Sheets schema, Auth, Users, template parameter (3 area) | Login + dashboard kosong + admin users |
| **Tahap 2 — Form & Draft** | Form dinamis (section collapsible, autosave, draft versioning), riwayat parameter, slot shift | Pengisian lengkap 3 area |
| **Tahap 3 — Template PDF** | Overlay PDF asli 3 area + gabungan; download | PDF identik 100% |
| **Tahap 4 — Finding → Maintenance → Shutdown** | Finding + foto, tiket otomatis, menu maintenance, shutdown, progress bar, foto terakhir | Alur lintas menu |
| **Tahap 5 — Polish & Uji** | Dashboard KPI, responsif mobile, acceptance test, deployment GitHub | UAT & rilis |

---

## 15. Lampiran

### 15.1 Referensi File Sumber
- `Double Flash Operation Report-FSFpdf.pdf` — 3 halaman A4 (595×842), 8 section (1–6, 9, 10), halaman 3 kosong di bawah ditutup blok Note.
- `Double Flash Operation Report-FCF.pdf` — 3 halaman Letter (612×792), 9 section (1–9). Halaman 2 berisi lanjutan section 4 (4.1–4.3) dan halaman 3 lanjutan 4.4–9.1.
- `Double Flash Operation Report-Gas Handling.pdf` — 3 halaman A4, 7 section (1–7). Halaman 1: section 1–3 (3.4 Acetylene); halaman 2: section 4 (4.1–4.10), 5, 6 (6.1–6.3); halaman 3: section 7 (7.1–7.9) + Note.

### 15.2 Prinsip "100% Mirip"
Yang wajib sama dengan PDF asli:
1. Urutan & penomoran section/sub-section (termasuk anomali).
2. Teks kolom Equipment, Items, Unit, Note (termasuk highlight kuning dan teks merah pada tag).
3. Header kuning (Shift, Date, FO Name, ID Badge, logo Amman) dan struktur 7 kolom.
4. Checkbox ☐, garis tabel, ukuran halaman per area (A4/Letter), dan blok Note di akhir.
5. Hanya **nilai** yang diisi FO (kolom Start Shift & End Shift) dan catatan yang berbeda dari form asli.

### 15.3 Catatan Implementasi Template
- Template parameter disimpan di `Form_Templates` (JSON) — versi awal dibuat otomatis dari ekstraksi PDF (pdfjs/dist + manual review) lalu diverifikasi baris per baris oleh FO/Supervisor.
- Setiap leaf parameter punya `param_id` stabil (mis. `FSF-2.1-01`) — dipakai untuk join `values_json`, riwayat, dan finding. Jika label No di PDF tidak unik (3.6 ganda), `param_id` tetap unik lewat urutan (`FSF-3.6a`, `FSF-3.6b`).
- File PDF asli disimpan sebagai aset statis frontend (`/assets/forms/{area}.pdf`) untuk overlay; versi template dicatat agar PDF lama tetap bisa di-regenerate.

---

*Dokumen ini adalah draft PRD v1.1 — menunggu review & jawaban pertanyaan §13 sebelum pengembangan dimulai.*

**Riwayat revisi**
- v1.0 (22 Des 2026) — Draft awal PRD lengkap.
- v1.1 (22 Des 2026) — Tambah §10.4 Layout Adaptif (landscape, portrait, mobile phone); pembaruan §10.1, NFR Kompatibilitas, Acceptance Criteria #11.
