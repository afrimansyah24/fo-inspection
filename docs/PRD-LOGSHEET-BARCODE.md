# PRD Tambahan — Logsheet per Area/Alat, Admin vs FO, Barcode

**Tanggal:** 2025-12-23  
**Status:** Fondasi MVP (iterasi berikutnya: impor otomatis dari PDF legacy, PDF per-alat)

## 1. Tujuan

1. **Field Operator (FO)** hanya mengisi inspeksi setelah **memindai barcode/QR** di lokasi (area atau alat), bukan memilih satu form besar dari dashboard.
2. **Admin** mengelola **master logsheet**: area → equipment → parameter, serta **kelola akun FO**. FO **tidak** boleh mengelola akun.
3. Logsheet dapat **dipecah** per equipment; admin dapat menambah area baru, equipment baru, dan parameter (suhu, tekanan, status, pilihan, checkbox, dll.) mengikuti tipe yang sudah dipakai aplikasi.

## 2. Peran & hak akses

| Fitur | FO | Supervisor | Maintenance | Admin |
|-------|----|--------------|-------------|-------|
| Scan → isi logsheet | ✓ | ✓ (opsional) | — | ✓ |
| Dashboard / draft / finding (read) | ✓ | ✓ | ✓ | ✓ |
| Profil & ganti password | ✓ | ✓ | ✓ | ✓ |
| Kelola akun FO/crew | — | — | — | ✓ |
| Kelola master logsheet + cetak QR | — | — | — | ✓ |
| Download PDF area legacy | ✓ | ✓ | ✓ | ✓ |

**Catatan:** Akun **admin** bukan FO; admin bisa melakukan inspeksi (mirip FO) tetapi **tambahan** menu pengelolaan. Akun FO (`role: FO`) tidak melihat tab pengguna/logshet di pengaturan.

## 3. Model data (Spreadsheet)

### 3.1 `LogsheetAreas`

```json
{
  "area_id": "LA-FSF",
  "code": "FSF",
  "name": "Flash Smelting Furnace",
  "legacy_key": "FSF",
  "active": true,
  "qr_token": "FOI|area|LA-FSF"
}
```

- `legacy_key` (opsional): jika diisi (`FSF` / `FCF` / `GH`), scan QR **area** membuka template PDF legacy penuh untuk transisi.

### 3.2 `LogsheetEquipment`

```json
{
  "equipment_id": "LE-MD01-DRUM",
  "area_id": "LA-FSF",
  "name": "Steam Dryer — Drum",
  "section_code": "MD01",
  "sort": 10,
  "active": true,
  "parameters": [
    {
      "param_id": "P-001",
      "item": "Cleaning chute feeder",
      "sub": "",
      "unit": "",
      "inputType": "text",
      "options": [],
      "sort": 1
    }
  ],
  "qr_token": "FOI|eq|LE-MD01-DRUM"
}
```

**Tipe parameter (`inputType`):** `text`, `number`, `choice` (Yes/No, …), `checkbox`, `static` (label saja).

### 3.3 Laporan (`Reports`)

Field tambahan:

- `equipment_id` — jika inspeksi per-alat (wajib untuk FO lewat scan).
- `logsheet_area_id` — referensi area master.
- `slot_key` — mencakup equipment: `area|equipment_id|date|shift|AWAL|AKHIR`.

## 4. Format barcode / QR

Teks statis (encoding QR):

```
FOI|eq|<equipment_id>
FOI|area|<area_id>
```

FO memindai → `scan.resolve` → metadata area/alat + template form (grup + parameter).

## 5. Alur FO (inspeksi)

1. Login (username = ID badge).
2. Menu **Scan Logsheet** (menggantikan “pilih area lalu mulai” untuk FO).
3. Pindai QR di kotak label area/alat **atau** tempel/ketik token manual.
4. Konfirmasi tanggal kerja, shift (Day/Night), Awal/Akhir shift.
5. Sistem buat/lanjutkan **draft per slot** (area + equipment + tanggal + shift + tipe).
6. Form hanya menampilkan **parameter equipment** tersebut (atau template legacy penuh jika scan area + `legacy_key`).

## 6. Alur Admin (master logsheet)

1. **Pengaturan → Kelola Logsheet** (hanya Admin).
2. Daftar area → tambah area baru (kode unik) atau pilih area yang ada.
3. Di dalam area: daftar equipment → **Tambah equipment** → nama, kode section opsional.
4. Tambah parameter (tipe, label, unit, opsi pilihan).
5. Simpan → tampil **kartu QR** (cetak/stiker di kotak alat atau panel area).

Admin dapat tetap **melihat** template statis legacy (FSF/FCF/GH) sebagai referensi; migrasi per-grup equipment dapat dilakukan bertahap (fase 2: tombol impor dari `templates.js`).

## 7. API (Apps Script)

| Aksi | Peran | Keterangan |
|------|-------|------------|
| `logsheet.catalog` | login | Daftar area + equipment aktif |
| `scan.resolve` | login | Parse `qr_token` → template fragment |
| `logsheet.area.save` | ADMIN | Buat/update area |
| `logsheet.equipment.save` | ADMIN | Buat/update equipment + parameters |
| `logsheet.equipment.delete` | ADMIN | Nonaktif/hapus |
| `reports.create` | FO wajib `equipment_id` atau hasil scan area legacy | Slot per equipment |

## 8. Non-fungsional

- FO tidak memanggil `users.*` (hanya Admin); daftar user disembunyikan di UI.
- QR offline-capable (teks biasa; tidak butuh server saat cetak).
- Kamera: `BarcodeDetector` bila tersedia; fallback input manual token.

## 9. Roadmap

| Fase | Isi |
|------|-----|
| **MVP (ini)** | Model sheet, API, scan FO, admin CRUD + QR, form dinamis per equipment |
| **2** | Impor grup dari `FO_TEMPLATES` ke equipment; PDF export per-alat |
| **3** | Cetak batch QR, audit perubahan master logsheet |