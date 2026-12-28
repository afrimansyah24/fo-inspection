/* AMMAN FO Inspection — i18n: Bahasa Indonesia (default) / English.
   Terjemahan diterapkan ke DOM secara otomatis (text node + placeholder/title/aria-label),
   sehingga seluruh view/modal yang sudah ada ikut berubah bahasa tanpa harus ditulis ulang. */
(function () {
  'use strict';
  const KEY = 'fo_lang';
  let lang = 'id';
  try { const v = localStorage.getItem(KEY); if (v === 'en' || v === 'id') lang = v; } catch (e) {}

  const DICT = {
    /* shell & nav */
    'Beranda': 'Home', 'Mulai Inspeksi': 'Start Inspection', 'Laporan & Draft': 'Reports & Drafts',
    'Download PDF': 'Download PDF', 'Pengaturan': 'Settings', 'Kelola Logsheet': 'Manage Logsheet',
    'Kelola Logsheet (Area & Equipment)': 'Manage Logsheet (Area & Equipment)',
    'Kelola Akun FO': 'Manage FO Accounts', 'Kelola Akun FO/CRO': 'Manage FO/CRO Accounts',
    'Kelola Akun FO / CRO': 'Manage FO / CRO Accounts', 'Keluar': 'Log out', 'Keluar dari Akun': 'Sign out of Account',
    'Double Flash Smelter': 'Double Flash Smelter', '● Online': '● Online', '● Tersimpan': '● Saved',
    /* login */
    'Username (ID Badge)': 'Username (ID Badge)', 'Password': 'Password',
    'ID Badge / username Anda': 'Your ID Badge / username', 'Masukkan password': 'Enter password',
    'Tampilkan password': 'Show password', 'Masuk': 'Sign in', 'Memeriksa…': 'Checking…',
    'Sesi berakhir saat tab ditutup': 'Session ends when the tab is closed',
    'Bahasa / Language': 'Language / Bahasa', 'Bahasa Indonesia': 'Bahasa Indonesia', 'English': 'English',
    'Pilih bahasa tampilan aplikasi.': 'Choose the application display language.',
    /* common */
    'Kembali': 'Back', 'Tutup': 'Close', 'Batal': 'Cancel', 'Simpan': 'Save', 'Ubah': 'Edit', 'Hapus': 'Delete',
    'Filter': 'Filter', 'Semua': 'All', 'Status': 'Status', 'Area': 'Area', 'Equipment': 'Equipment',
    'Tanggal': 'Date', 'Shift': 'Shift', 'Day': 'Day', 'Night': 'Night', 'Submitted': 'Submitted', 'Draft': 'Draft',
    'Reopen': 'Reopen', 'Progress': 'Progress', 'No': 'No', 'ID': 'ID', 'Judul': 'Title', 'Foto': 'Photo',
    'Parameter': 'Parameter', 'Nilai': 'Value', 'Unit': 'Unit', 'Aksi': 'Action', 'Nama': 'Name', 'Tipe': 'Type',
    'Menu': 'Menu', 'Semua': 'All', 'Maintenance': 'Maintenance', 'Shutdown': 'Shutdown', 'WhatsApp': 'WhatsApp',
    'Template Form': 'Form Templates', 'Template Form (read-only)': 'Form Templates (read-only)',
    'Discipline': 'Discipline', 'Mechanic': 'Mechanic', 'Instrument': 'Instrument', 'Electric': 'Electric',
    'FO': 'FO', 'CRO': 'CRO', 'Aktif': 'Active', 'Nonaktif': 'Inactive', 'Grup': 'Crew', 'Grup / Crew': 'Crew / Group',
    'Peran': 'Role', 'Area PIC': 'PIC Area', 'Area PIC (Field Operator)': 'PIC Area (Field Operator)',
    'ID Badge': 'ID Badge', 'ID Badge (username)': 'ID Badge (username)', 'ID Badge / Username': 'ID Badge / Username',
    'Tutup': 'Close', 'Kembali': 'Back', 'Lihat': 'View', 'Detail': 'Detail', 'Progress': 'Progress',
    'Lanjutkan': 'Continue', 'Mulai': 'Start', 'Lihat Semua': 'View All', 'Cari': 'Search',
    'Halaman tidak ditemukan.': 'Page not found.', 'Belum ada foto.': 'No photos yet.',
    'Belum ada nilai.': 'No values yet.', 'Belum ada versi.': 'No versions yet.', 'Belum ada update.': 'No updates yet.',
    'Belum ada laporan.': 'No reports yet.', 'Belum ada tiket.': 'No tickets yet.',
    'Belum ada tiket maintenance.': 'No maintenance tickets yet.', 'Belum ada item shutdown.': 'No shutdown items yet.',
    'Belum ada data sesuai filter.': 'No data matches the filter.', 'Tidak ada data sesuai filter.': 'No data matches the filter.',
    'Tidak ada tiket sesuai filter.': 'No tickets match the filter.',
    /* dashboard */
    'Beranda Admin': 'Admin Home',
    'Pantau kepatuhan inspeksi hari ini, progres maintenance & shutdown seluruh site.': "Monitor today's inspection compliance and site-wide maintenance & shutdown progress.",
    'Laporan Hari Ini': "Today's Reports", 'Kepatuhan Shift': 'Shift Compliance', 'Tiket Maintenance': 'Maintenance Tickets',
    'belum selesai ·': 'not finished ·', 'Status Inspeksi per Area': 'Inspection Status by Area',
    'Slot submitted & draft aktif — hari ini.': 'Submitted slots & active drafts — today.',
    'Tiket Maintenance Terbaru': 'Latest Maintenance Tickets', 'Tiket belum selesai': 'Unfinished tickets',
    'Selesai / Total': 'Done / Total', 'Tiket terbaru': 'Latest tickets',
    'Slot hari ini lengkap': "Today's slots complete",
    'Pindai QR di lokasi untuk mulai inspeksi baru': 'Scan the QR at the location to start a new inspection',
    'Lanjutkan Draft': 'Continue Draft', 'Belum ada draft aktif': 'No active draft',
    'Mulai inspeksi dengan': 'Start inspection by', 'memindai barcode/QR': 'scanning the barcode/QR',
    'di area atau peralatan. Nilai handover': 'at the area or equipment. Handover values',
    'tampil di form setelah scan.': 'appear in the form after scanning.',
    'Draft tersimpan otomatis': 'Draft saved automatically', 'Status Area PIC Anda': 'Your PIC Area Status',
    'Lanjutkan draft yang ada, atau buka': 'Continue an existing draft, or open', 'untuk scan QR.': 'to scan a QR.',
    'Laporan Gabungan (9 Hal.)': 'Combined Report (9 Pages)', 'FSF + FCF + GH · Format Asli': 'FSF + FCF + GH · Official Format',
    'Finding & Tiket Maintenance Terbaru': 'Latest Findings & Maintenance Tickets',
    'Progres Maintenance': 'Maintenance Progress', 'Progres Shutdown': 'Shutdown Progress',
    'Draft Menunggu': 'Drafts Pending', 'Tidak ada draft': 'No draft',
    'Selesai': 'Done', 'Postponed': 'Postponed', 'Cancelled': 'Cancelled', 'Open': 'Open', 'In Progress': 'In Progress',
    'Rata-rata': 'Average', 'progres': 'progress', 'Item': 'Item', 'Tiket': 'Ticket',
    /* start / scan */
    'Pindai atau masukkan token QR, lalu pilih shift dan jenis inspeksi.': 'Scan or enter the QR token, then select shift and inspection type.',
    'Token QR (manual)': 'QR Token (manual)', 'Langkah 1:': 'Step 1:', 'pindai QR': 'scan the QR',
    'di label area atau peralatan. Setelah lokasi dikonfirmasi, baru atur': 'on the area or equipment label. After the location is confirmed, set the',
    'sesi kerja': 'work session', 'lalu mulai atau lanjutkan inspeksi.': 'then start or continue the inspection.',
    'Lokasi inspeksi': 'Inspection location', 'Sesi kerja': 'Work session', 'Jenis Inspeksi': 'Inspection Type',
    'Tanggal Kerja': 'Work Date', 'Nilai referensi tampil di kolom riwayat pada form setelah inspeksi dimulai.': 'Reference values appear in the history column once the inspection starts.',
    'Pastikan barcode yang terbaca sesuai lokasi Anda berada.': 'Make sure the scanned barcode matches your location.',
    'FOI|area|… atau FOI|eq|…': 'FOI|area|… or FOI|eq|…',
    'Lokasi dikonfirmasi': 'Location confirmed', 'Silakan pindai ulang QR': 'Please scan the QR again',
    'Masukkan atau pindai token QR': 'Enter or scan the QR token', 'Konfirmasi lokasi QR terlebih dahulu': 'Confirm the QR location first',
    'Stop': 'Stop', 'Scan QR': 'Scan QR', 'Start Shift': 'Start Shift', 'End Shift': 'End Shift',
    'Token QR': 'QR Token', 'Menunggu…': 'Waiting…',
    /* maintenance / shutdown */
    'Maintenance & Shutdown': 'Maintenance & Shutdown',
    'Temuan dari inspeksi FO otomatis masuk di sini (lintas shift & tanggal). FO lihat nomor SAP setelah diisi CRO.': 'Findings from FO inspections automatically appear here (across shifts & dates). FO sees the SAP number once CRO fills it.',
    'Temuan & Equipment': 'Finding & Equipment', 'Pelapor (Grup)': 'Reporter (Crew)', 'Foto Terakhir': 'Latest Photo',
    'ID Tiket': 'Ticket ID', 'Temuan': 'Finding', 'Area / Pelapor': 'Area / Reporter', 'No. SAP': 'SAP No.',
    'Maintenance (lihat saja)': 'Maintenance (read-only)',
    'Antrean Shutdown': 'Shutdown Queue', 'Shutdown (lihat saja)': 'Shutdown (read-only)',
    'Item maintenance dikerjakan saat shutdown — lintas grup A / B / C.': 'Maintenance items handled during shutdown — across crews A / B / C.',
    'Daftar item shutdown — filter area, tanggal, status. Hanya baca; update progress oleh FO tim Maintenance.': 'Shutdown item list — filter area, date, status. Read-only; progress updates by Maintenance team FO.',
    'Tambah manual': 'Add manual', 'Semua Tiket': 'All Tickets', 'Pindah ke Shutdown': 'Move to Shutdown',
    'Pindah ke Antrean Shutdown': 'Move to Shutdown Queue', 'Item shutdown tidak ditemukan.': 'Shutdown item not found.',
    'Tiket dipindah ke Shutdown': 'Ticket moved to Shutdown',
    'Pindahkan tiket ini ke antrean Shutdown? Tiket tidak lagi muncul di daftar maintenance (kecuali filter Shutdown).': 'Move this ticket to the Shutdown queue? It will no longer appear in the maintenance list (except Shutdown filter).',
    'Temuan dari temuan Anda — ubah progress, catatan, dan foto opsional.': 'Tickets from your findings — update progress, notes, and optional photos.',
    'Update Progress (FO)': 'Update Progress (FO)', 'Update Tiket': 'Update Ticket', 'Update Tiket (CRO)': 'Update Ticket (CRO)',
    'Update Item Shutdown': 'Update Shutdown Item', 'Catatan / tindak lanjut': 'Notes / follow-up',
    'Foto update (opsional)': 'Update photo (optional)', 'PIC Maintenance': 'Maintenance PIC',
    'Tindak lanjut / catatan': 'Follow-up / notes', 'Pilih Galeri': 'Choose Gallery', 'Ambil Foto': 'Take Photo',
    'Pilih Galeri': 'Choose Gallery', 'Kamera': 'Camera', 'Galeri': 'Gallery', 'Simpan Progress': 'Save Progress',
    'Simpan Update': 'Save Update', 'Simpan Tiket': 'Save Ticket', 'Simpan ke Shutdown': 'Save to Shutdown',
    'Salin deskripsi finding': 'Copy finding description', 'Buka WhatsApp': 'Open WhatsApp',
    'No. notifikasi SAP': 'SAP notification no.', 'Pesan disalin otomatis. Di HP: foto bisa ikut lewat menu Bagikan ke WhatsApp. Desktop: buka grup/link WA lalu tempel pesan.': 'Message copied automatically. On mobile: photos can be shared via WhatsApp share menu. Desktop: open the WA group/link then paste the message.',
    'Hanya tim Maintenance, CRO, atau FO pelapor yang dapat memperbarui tiket ini.': 'Only Maintenance, CRO, or the reporting FO can update this ticket.',
    'Akses Read-only': 'Read-only Access', 'Pelapor': 'Reporter', 'Slot inspeksi': 'Inspection slot',
    'Tindak lanjut': 'Follow-up', 'Terakhir disorot': 'Latest highlighted', 'Timeline Update': 'Update Timeline',
    'Jika Postponed — alasan': 'If Postponed — reason', 'Jika Postponed — target tanggal': 'If Postponed — target date',
    'Jika Cancelled — alasan': 'If Cancelled — reason',
    'Jika Dikerjakan saat Shutdown — target tanggal shutdown': 'If done during Shutdown — shutdown target date',
    'Shutdown window': 'Shutdown window', 'Update terakhir': 'Last update', 'Target tanggal': 'Target date',
    'Catatan update': 'Update notes',
    'Status, progress, dan foto terakhir item shutdown dapat dilihat oleh semua grup A / B / C. Perubahan hanya oleh tim Maintenance.': 'Status, progress, and latest photo of shutdown items are visible to all crews A / B / C. Changes are by Maintenance only.',
    'Shutdown Queue': 'Shutdown Queue', 'Info shutdown': 'Shutdown info',
    'Progres pekerjaan saat shutdown…': 'Shutdown work progress…', 'Shutdown #12': 'Shutdown #12',
    'Lihat di Antrean Shutdown': 'View in Shutdown Queue', 'Item shutdown diupdate': 'Shutdown item updated',
    'Item shutdown ditambahkan': 'Shutdown item added', 'Item shutdown belum ada': 'Shutdown item does not exist yet',
    'Item shutdown ditambahkan': 'Shutdown item added',
    /* manual modal */
    'Plant smelter': 'Smelter plant', 'Memfilter daftar area & equipment': 'Filters the area & equipment list',
    'Area (kode section)': 'Area (section code)', '— Pilih —': '— Select —', '+ Tambah baru…': '+ Add new…',
    'Tiket baru tanpa logsheet — pilih area section & equipment dari master, atau tambah baru.': 'New ticket without logsheet — pick area section & equipment from master, or add new.',
    'Deskripsi temuan': 'Finding description', 'Severitas': 'Severity', 'Foto (opsional, maks. 5)': 'Photos (optional, max 5)',
    'Langsung masuk antrean shutdown — pilih area section & equipment dari master, atau tambah baru.': 'Goes straight to the shutdown queue — pick area section & equipment from master, or add new.',
    'Deskripsi pekerjaan': 'Work description', 'Target tanggal shutdown': 'Shutdown target date',
    'Tambah Temuan Manual': 'Add Manual Finding', 'Tambah Item Shutdown Manual': 'Add Manual Shutdown Item',
    'Tiket manual dibuat': 'Manual ticket created', 'Jelaskan kondisi…': 'Describe the condition…',
    'Jelaskan pekerjaan shutdown…': 'Describe the shutdown work…',
    'Kode area baru, mis. PS01': 'New area code, e.g. PS01', 'Kode equipment baru, mis. DR1001': 'New equipment code, e.g. DR1001',
    'Area (section) wajib dipilih atau diisi': 'Area (section) is required',
    'Equipment wajib dipilih atau diisi': 'Equipment is required', 'Deskripsi wajib diisi': 'Description is required',
    /* reports */
    'Draft dan riwayat pengisian logsheet tersimpan di server per akun — tetap ada setelah logout (login ulang untuk melanjutkan).': 'Drafts and logsheet history are stored on the server per account — they remain after logout (log in again to continue).',
    'ID Laporan': 'Report ID', 'Area / Slot': 'Area / Slot', 'FO Pengisi (PIC)': 'FO In Charge (PIC)',
    'Update Terakhir': 'Last Update', 'Shift & Tanggal': 'Shift & Date', 'Nilai Terisi': 'Filled Values',
    'Riwayat Draft': 'Draft History', 'Catatan Umum': 'General Notes', 'Detail Laporan': 'Report Detail',
    'Gabungan 3 Area (9 hal.)': 'Combined 3 Areas (9 pages)', 'Draft yang belum selesai': 'Unfinished drafts',
    'Lanjutkan Draft': 'Continue Draft', 'Lihat Laporan': 'View Report', 'Lanjutkan Draft': 'Continue Draft',
    /* PDF */
    'Generate & Download PDF': 'Generate & Download PDF',
    'Gabungkan laporan Awal Shift dan Akhir Shift menjadi PDF Double Flash Operation Report per area atau gabungan 3 area.': 'Combine Start Shift and End Shift reports into a Double Flash Operation Report PDF per area or all 3 areas combined.',
    '100% Template Resmi': '100% Official Template', 'Format Output PDF': 'PDF Output Format',
    'Per Area (3 Hal.)': 'Per Area (3 Pages)', 'Gabungan (9 Hal.)': 'Combined (9 Pages)',
    'Pilih Area Smelter': 'Select Smelter Area', 'Area Digabung': 'Combined Areas',
    'Urutan halaman: FSF (3) → FCF (3) → Gas Handling (3). Area tanpa laporan tetap dirender sebagai form kosong.': 'Page order: FSF (3) → FCF (3) → Gas Handling (3). Areas without reports are still rendered as blank forms.',
    'Sumber Penggabungan Kolom PDF': 'PDF Column Merge Source', 'Tekan': 'Press', 'Pratinjau PDF': 'PDF Preview',
    'untuk melihat hasil overlay pada template resmi — semua nilai Start/End terisi otomatis.': 'to view the overlay on the official template — all Start/End values fill in automatically.',
    'Cari riwayat': 'Search history', 'Cari riwayat inspeksi': 'Search inspection history',
    'Pilih tanggal & shift lalu tekan': 'Select date & shift then press',
    '— lintas grup A / B / C.': '— across crews A / B / C.',
    'Tidak ada laporan submitted untuk tanggal/shift ini.': 'No submitted reports for this date/shift.',
    'Generate & Unduh PDF': 'Generate & Download PDF', 'Unduh Excel (format resmi)': 'Download Excel (official format)',
    'Unduh Excel': 'Download Excel', 'Pratinjau PDF': 'PDF Preview', 'Unduh': 'Download',
    'PDF berhasil diunduh': 'PDF downloaded', 'Excel berhasil diunduh': 'Excel downloaded',
    /* settings */
    'Profil & Password': 'Profile & Password', 'Profil Pengguna': 'User Profile', 'Wajib ganti password saat login pertama.': 'Password change required on first login.',
    'Ganti Password': 'Change Password', 'Password lama': 'Old password', 'Password baru': 'New password',
    'Ulangi password baru': 'Repeat new password', 'Simpan Password': 'Save Password',
    'Grup WhatsApp CRO': 'CRO WhatsApp Group',
    'Link undangan grup (fallback desktop). Tombol': 'Group invite link (desktop fallback). The',
    'Link grup WhatsApp': 'WhatsApp group link',
    'Template dibangkitkan otomatis dari PDF resmi — perubahan struktur dilakukan oleh admin melalui tools/build_templates.py.': 'Templates are generated automatically from official PDFs — structural changes are done by admin via tools/build_templates.py.',
    'Pengaturan Shift': 'Shift Settings',
    'Day: 06:00–18:00 · Night: 18:00–06:00 (WITA, 12 jam). Shift Night sebelum pukul 06:00 tercatat pada tanggal kerja sebelumnya.': 'Day: 06:00–18:00 · Night: 18:00–06:00 (WITA, 12 hours). Night shift before 06:00 is recorded on the previous work date.',
    'Profil pengguna, ganti password, dan master data FO / crew / template.': 'User profile, change password, and FO / crew / template master data.',
    'Tambah, ubah, reset password, atau hapus akun Field Operator. Akun ini dipakai FO untuk login dan memindai QR inspeksi.': 'Add, edit, reset password, or delete Field Operator accounts. These accounts are used by FO to log in and scan inspection QRs.',
    'Nama lengkap': 'Full name', 'Akun aktif': 'Active account', 'Password awal:': 'Initial password:',
    '— pengguna wajib menggantinya saat login pertama.': '— user must change it on first login.',
    'Daftar akun Field Operator & CRO (username = ID badge). Akun admin tidak termasuk di sini dan akun FO trial default tidak dapat dihapus.': 'List of Field Operator & CRO accounts (username = ID badge). Admin accounts are excluded and the default FO trial account cannot be deleted.',
    'Tambah Akun FO': 'Add FO Account', 'Tambah Akun': 'Add Account', 'Ubah Akun': 'Edit Account',
    'Reset PW': 'Reset PW', 'Belum ada akun FO.': 'No FO accounts yet.',
    'Password baru tidak sama': 'New passwords do not match', 'Password diubah': 'Password changed',
    'Pengaturan WA disimpan': 'WA settings saved', 'Password direset ke trial': 'Password reset to trial',
    'Akun FO dihapus': 'FO account deleted', 'Akun disimpan': 'Account saved',
    'Reset password ke "trial" dan wajib ganti saat login?': 'Reset password to "trial" and require change at login?',
    'Hapus akun FO ini? Tindakan ini tidak dapat dibatalkan.': 'Delete this FO account? This action cannot be undone.',
    /* logsheet admin */
    'Kode area (unik)': 'Area code (unique)', 'Nama tampilan': 'Display name',
    'Legacy key (FSF, FCF, GH — opsional)': 'Legacy key (FSF, FCF, GH — optional)', 'Area aktif': 'Active area',
    'Label parameter': 'Parameter label', 'Sub / keterangan': 'Sub / description', 'Tipe input': 'Input type',
    'Opsi (pisahkan koma, untuk select/status)': 'Options (comma-separated, for select/status)',
    'Nama equipment / panel': 'Equipment / panel name', 'Kode section (opsional)': 'Section code (optional)',
    'Urutan': 'Order', 'Equipment aktif': 'Active equipment', 'Parameter inspeksi': 'Inspection parameters',
    'Tambah area/equipment, atur parameter inspeksi, dan cetak QR untuk FO memindai sebelum mengisi form.': 'Add area/equipment, set inspection parameters, and print QR codes for FO to scan before filling the form.',
    'Pilih area': 'Select area', '— belum ada area —': '— no area yet —', 'Ubah area': 'Edit area', 'QR area': 'Area QR',
    'Equipment di area ini': 'Equipment in this area',
    'Belum ada equipment — tambah satu per alat/panel.': 'No equipment yet — add one per tool/panel.',
    'Area, equipment, parameter inspeksi, dan cetak QR untuk Field Operator.': 'Area, equipment, inspection parameters, and QR printing for Field Operators.',
    'Hapus parameter': 'Delete parameter', 'Token disalin': 'Token copied', 'Area disimpan': 'Area saved',
    'Equipment disimpan': 'Equipment saved', 'Tambah Area baru': 'Add new Area', 'Tambah equipment': 'Add equipment',
    'Muat area legacy FSF/FCF/GH (jika belum ada)?': 'Load legacy areas FSF/FCF/GH (if not present)?',
    'Area baru': 'New Area', 'Tambah Area Logsheet': 'Add Logsheet Area', 'Tambah Equipment': 'Add Equipment',
    'Ubah Equipment': 'Edit Equipment', 'Ubah Area': 'Edit Area', 'QR Area': 'Area QR', 'QR Equipment': 'Equipment QR',
    /* form / findings */
    'Area & Form': 'Area & Form', 'FO Bertugas': 'On-duty FO', 'Note & Aksi': 'Note & Action',
    'Catatan Umum Laporan (blok Note di bagian bawah form)': 'General Report Notes (Note block at the bottom of the form)',
    'Catatan keseluruhan inspeksi, handover, atau kejadian penting…': 'Overall inspection notes, handover, or important events…',
    'instruksi form': 'form instructions', 'Selesai / OK': 'Done / OK', 'Konfirmasi Submit': 'Confirm Submit',
    'Ya, Submit': 'Yes, Submit', 'Submit Laporan': 'Submit Report', 'Lihat riwayat parameter': 'View parameter history',
    'Tulis…': 'Write…', 'Jelaskan kondisi equipment…': 'Describe equipment condition…',
    'Belum ada finding untuk equipment ini.': 'No findings for this equipment yet.',
    'Belum ada riwayat submitted untuk parameter ini.': 'No submitted history for this parameter yet.',
    'Foto temuan (opsional, max 5) — tanggal WITA otomatis di pojok kiri bawah': 'Finding photos (optional, max 5) — WITA date stamped automatically at bottom-left',
    'Draft tersimpan': 'Draft saved', 'Laporan berhasil di-submit': 'Report submitted successfully',
    'Maksimal 5 foto per finding': 'Maximum 5 photos per finding', 'Finding diperbarui': 'Finding updated',
    'Finding tersimpan → tiket Maintenance dibuat': 'Finding saved → Maintenance ticket created',
    'Hapus finding ini beserta tiket maintenance-nya?': 'Delete this finding along with its maintenance ticket?',
    'Finding dihapus': 'Finding deleted', 'Parameter laporan tidak lengkap.': 'Report parameters incomplete.',
    'Template logsheet tidak ditemukan. Hubungi admin.': 'Logsheet template not found. Contact admin.',
    'Shift tidak aktif (WITA).': 'Shift is not active (WITA).', 'Hapus draft ini? Riwayat versi draft akan hilang.': 'Delete this draft? Draft version history will be lost.',
    'Draft dihapus': 'Draft deleted', 'Laporan dibuka kembali': 'Report reopened', 'PDF gabungan diunduh': 'Combined PDF downloaded',
    'Maksimal 5 foto': 'Maximum 5 photos', 'Gagal menyalin': 'Copy failed', 'Unduh foto': 'Download photo',
    'Foto update (opsional)': 'Update photo (optional)', 'Tindak lanjut / catatan': 'Follow-up / notes',
    'Nomor SAP': 'SAP Number', 'PIC Maintenance': 'Maintenance PIC',
    'Contoh: sudah dilaporkan ke crew, menunggu spare part': 'Example: reported to crew, waiting for spare part',
    'Contoh: bearing diganti, uji getaran OK': 'Example: bearing replaced, vibration test OK',
    'Cari ID / pelapor / SAP…': 'Search ID / reporter / SAP…', 'Cari ID / pelapor…': 'Search ID / reporter…',
    'Pesan disalin — tempel di grup WhatsApp': 'Message copied — paste in the WhatsApp group',
    'Data tidak ditemukan. Tidak ada laporan submitted untuk tanggal dan shift yang dipilih.': 'Data not found. No submitted reports for the selected date and shift.',
    'Data ditemukan — Anda dapat mengunduh PDF atau pratinjau.': 'Data found — you can download the PDF or preview.',
    'Gagal:': 'Failed:', 'Pesan disalin · lampirkan foto dari panel Foto': 'Message copied · attach photos from the Photo panel',
    'Pesan disalin — WhatsApp dibuka': 'Message copied — WhatsApp opened',
    'Finding baru:': 'New finding:', 'Menu ini hanya untuk admin.': 'This menu is for admins only.',
    'Akun admin tidak mengerjakan inspeksi. Gunakan menu Kelola Logsheet / Kelola Akun FO.': 'Admin accounts do not perform inspections. Use Manage Logsheet / Manage FO Accounts.',
    'Temuan FO tampil di menu Maintenance.': 'FO findings appear in the Maintenance menu.',
    'Akun CRO tidak melakukan inspeksi. Gunakan menu Maintenance & Finding.': 'CRO accounts do not perform inspections. Use the Maintenance & Finding menu.',
    'Admin hanya dapat melihat daftar shutdown. Detail & edit hanya untuk FO Maintenance.': 'Admins can only view the shutdown list. Details & editing are for FO Maintenance only.',
    'Checkbox': 'Checkbox', 'checkbox': 'checkbox', 'Trial': 'Trial', 'trial': 'trial',
    'Site-wide · FSF · FCF · GH': 'Site-wide · FSF · FCF · GH',
    'di label area atau peralatan. Setelah lokasi dikonfirmasi, baru atur shift dan mulai form.': 'on the area or equipment label. Once the location is confirmed, set the shift and start the form.',
    'Lokasi dikonfirmasi — atur': 'Location confirmed — set',
    'PDF diunduh': 'PDF downloaded', 'Progress:': 'Progress:', 'Start:': 'Start:', 'End:': 'End:',
    'Area / Target': 'Area / Target', 'Preview PDF': 'Preview PDF', 'Items': 'Items',
    'Tiket dari temuan Anda — ubah progress, catatan, dan foto opsional.': 'Tickets from your findings — update progress, notes, and optional photos.',
    'kosongkan untuk area baru': 'leave blank for a new area', 'RUN, STOP': 'RUN, STOP',
    'Area / Equipment': 'Area / Equipment', 'Halaman tidak ditemukan.': 'Page not found.',
    'Semua Laporan': 'All Reports', 'Laporan Saya': 'My Reports', 'Draft & Riwayat': 'Drafts & History',
    'Riwayat & Draft': 'History & Drafts', 'Inspeksi': 'Inspection', 'Temuan & Tiket': 'Findings & Tickets',
    'Shutdown': 'Shutdown', 'Laporan': 'Reports', 'Beranda': 'Home',
    'Kosong': 'Empty', 'Siap': 'Ready', 'Parsial': 'Partial',
    'Pindai barcode / QR': 'Scan barcode / QR',
    'Seluruh area · template PDF lama': 'Whole area · legacy PDF template',
    'Inspeksi seluruh equipment di area ini': 'Inspect all equipment in this area',
    'Area (legacy)': 'Area (legacy)', 'Lokasi': 'Location', 'Verifikasi lokasi scan': 'Verify scan location',
    'Benar — lanjutkan': 'Correct — continue', 'Salah — kembali': 'Wrong — go back',
    'Benar — lanjutkan inspeksi': 'Correct — continue inspection', 'Salah — scan barcode lagi': 'Wrong — scan again',
    'Ganti lokasi / scan ulang': 'Change location / rescan',
    '— pilih —': '— select —', '— Pilih equipment —': '— Select equipment —', '— Pilih area —': '— Select area —',
    'Awal Shift': 'Start Shift', 'Akhir Shift': 'End Shift',
    'Day Akhir': 'Day End', 'Night Akhir': 'Night End',
    'Buka Kamera': 'Open Camera', 'Tutup Kamera': 'Close Camera',
    'Catatan Handover': 'Handover Notes', 'Nilai handover': 'Handover values',
    'memindai barcode/QR': 'scanning the barcode/QR',
    'Slot hari ini lengkap': "Today's slots complete",
    'Progres Maintenance': 'Maintenance Progress', 'Progres Shutdown': 'Shutdown Progress',
    'Tiket Maintenance': 'Maintenance Tickets', 'Tiket Aktif': 'Active Tickets', 'Tiket terbaru': 'Latest tickets',
    'Arahkan kamera ke QR di label area atau peralatan. Arahkan ke kotak tengah kamera.': 'Point the camera at the QR on the area or equipment label. Keep it inside the center box.',
    'Browser ini tidak mendukung pemindaian kamera otomatis. Tempel token QR di bawah (format FOI|area|… atau FOI|eq|…).': "This browser doesn't support automatic camera scanning. Paste the QR token below (format FOI|area|… or FOI|eq|…).",
    'Browser tidak mendukung pemindaian otomatis. Tempel token QR di kolom manual.': "This browser doesn't support automatic scanning. Paste the QR token in the manual field.",
    'Kamera tidak didukung di perangkat ini. Tempel kode QR manual.': "Camera not supported on this device. Paste the QR code manually.",
    'Kamera tidak ditemukan di perangkat ini. Tempel kode QR manual.': "Camera not found on this device. Paste the QR code manually.",
    'Belum ada lokasi terpilih': 'No location selected yet',
    'Slot pasangan belum submitted.': 'Paired slot not submitted yet.',
    'FSF · FCF · GH': 'FSF · FCF · GH',
  };

  // Dynamic patterns (regex → replacement), applied when exact lookup misses.
  const RULES = [
    [/^Grup (.+)$/, 'Crew $1'],
    [/^(\d+) Tiket$/, '$1 Tickets'],
    [/^(\d+) Item$/, '$1 Items'],
    [/^(\d+) Draft$/, '$1 Drafts'],
    [/^(\d+) Total$/, '$1 Total'],
    [/^(\d+) Slot$/, '$1 Slots'],
    [/^(\d+) slot$/, '$1 slots'],
    [/^Selesai (\d+) · Aktif (\d+)$/, 'Done $1 · Active $2'],
    [/^Selesai (\d+) · Total (\d+)$/, 'Done $1 · Total $2'],
    [/^Selesai (\d+) · Postponed (\d+)$/, 'Done $1 · Postponed $2'],
    [/^Rata-rata (.+)$/, 'Average $1'],
    [/^(\d+)\/4 slot submitted · (\d+) draft aktif$/, '$1/4 submitted slots · $2 active drafts'],
    [/^(\d+)\/(\d+) slot terisi hari ini$/, '$1/$2 slots filled today'],
    [/^(\d+)\/(\d+) Slot$/, '$1/$2 Slots'],
    [/^(\d+) parameter$/, '$1 parameters'],
    [/^(\d+) halaman (.+)$/, '$1 pages $2'],
    [/^(\d+) section · (\d+) grup alat · (\d+) parameter · (.+)$/, '$1 sections · $2 equipment groups · $3 parameters · $4'],
    [/^Shift ([A-Za-z]+) · (.+)$/, 'Shift $1 · $2'],
    [/^(\d+) item antrian$/, '$1 queue items'],
    [/^(\d+) tiket total$/, '$1 total tickets'],
    [/^Terakhir (.+)$/, 'Last $1'],
    [/^Tambah (.+)$/, 'Add $1'],
    [/^Open \((\d+) Tiket\)$/, 'Open ($1 Tickets)'],
    [/^In Progress \((\d+) Tiket\)$/, 'In Progress ($1 Tickets)'],
    [/^Selesai \((\d+) Tiket\)$/, 'Done ($1 Tickets)'],
    [/^Shutdown \/ Postponed \((\d+) Tiket\)$/, 'Shutdown / Postponed ($1 Tickets)'],
    [/^Aktif \/ In Progress \((\d+) Item\)$/, 'Active / In Progress ($1 Items)'],
    [/^Postponed \((\d+) Item\)$/, 'Postponed ($1 Items)'],
    [/^Selesai \((\d+) Item\)$/, 'Done ($1 Items)'],
    [/^Selesai \((\d+) · Aktif \((\d+)\)$/, 'Done $1 · Active $2'],
    [/^(\d+) \/ (\d+) Slot$/, '$1 / $2 Slots'],
    [/^(\d+) Open$/, '$1 Open'],
    [/^(\d+) Item$/, '$1 Items'],
    [/^(\d+) Tiket$/, '$1 Tickets'],
    [/^(\d+) Halaman$/, '$1 Pages'],
    [/^3 Halaman$/, '3 Pages'], [/^9 Halaman$/, '9 Pages'],
    [/^Item Shutdown$/, 'Shutdown Items'],
    [/^Pelapor: (.+)$/, 'Reporter: $1'],
    [/^© (.+)$/, '© $1'],
    [/^Day Shift · (.+)$/, 'Day Shift · $1'],
    [/^Night Shift · (.+)$/, 'Night Shift · $1'],
    [/^Mulai inspeksi (.+) — Awal atau Akhir Shift\.$/, 'Start a $1 inspection — Start or End Shift.'],
    [/^Shift (.+) — Awal atau Akhir Shift\.$/, 'Shift $1 — Start or End Shift.'],
    [/^(\d+) item antrian$/, '$1 queue items'],
    [/^(\d+) tiket total$/, '$1 total tickets'],
    [/^(\d+)\/(\d+) slot submitted hari ini · (\d+) draft aktif$/, '$1/$2 submitted slots today · $3 active drafts'],
    [/^Slot pasangan sudah submitted oleh (.+)\.$/, 'Paired slot already submitted by $1.'],
    [/^Draft milik (.+) · terakhir (.+)$/, 'Draft by $1 · last $2'],
    [/^✓ Sudah submitted oleh (.+)$/, '✓ Already submitted by $1'],
    [/^Start Kosong & End Kosong$/, 'Start Empty & End Empty'],
    [/^A4 · Start (.+) & End (.+)$/, (m, a, b) => `A4 · Start ${a.replace('Kosong', 'Empty')} & End ${b.replace('Kosong', 'Empty')}`],
    [/^Letter · Start (.+) & End (.+)$/, (m, a, b) => `Letter · Start ${a.replace('Kosong', 'Empty')} & End ${b.replace('Kosong', 'Empty')}`],
    [/^(\d+)% progres$/, '$1% progress'],
    [/^Average (\d+)% progres$/, 'Average $1% progress'],
    [/^Average progres queue \((\d+) Item\)$/, 'Average queue progress ($1 Items)'],
    [/^Handover Notes \(Night Akhir\) — (.+)$/, 'Handover Notes (Night End) — $1'],
    [/^Handover Notes \(Day Akhir\) — (.+)$/, 'Handover Notes (Day End) — $1'],
    [/^([A-Za-z0-9]+) · Start Kosong & End Kosong$/, '$1 · Start Empty & End Empty'],
    [/^([A-Za-z0-9]+) · Start Submitted & End Kosong$/, '$1 · Start Submitted & End Empty'],
    [/^([A-Za-z0-9]+) · Start Kosong & End Submitted$/, '$1 · Start Empty & End Submitted'],    [/^Catatan Handover \((.+)\) — nilai referensi tiap parameter tampil di kolom riwayat form\.$/, 'Handover Notes ($1) — reference values for each parameter appear in the form history column.'],
    [/^PIC Area: (.+) · Grup (.+)$/, 'PIC Area: $1 · Crew $2'],
    [/^(.+) · (.+) · Pelapor: (.+) \(Grup (.+)\)$/, '$1 · $2 · Reporter: $3 (Crew $4)'],
    [/(\d{1,2}) (Jan|Feb|Mar|Apr|Mei|Agu|Okt|Des) (\d{4})/, (m, d, mon, y) => `${d} ${{ Jan: 'Jan', Feb: 'Feb', Mar: 'Mar', Apr: 'Apr', Mei: 'May', Agu: 'Aug', Okt: 'Oct', Des: 'Dec' }[mon]} ${y}`],
  ];

  function trText(s, depth) {
    depth = depth || 0;
    if (lang !== 'en') return s;
    const trimmed = String(s == null ? '' : s).trim();
    if (!trimmed) return s;
    if (Object.prototype.hasOwnProperty.call(DICT, trimmed)) return s.replace(trimmed, () => DICT[trimmed]);
    for (const [re, rep] of RULES) {
      if (re.test(trimmed)) {
        const out = s.replace(trimmed, () => trimmed.replace(re, rep));
        // hasil aturan bisa ancora memuat frasa Indonesia (mis. "… · Reporter: …") — terjemahkan lagi
        if (depth < 3 && out !== s) return trText(out, depth + 1);
        return out;
      }
    }
    return s;
  }

  function tr(s) { return lang === 'en' ? trText(s) : s; }

  // ---------- DOM translation ----------
  const SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, PRE: 1, TEXTAREA: 1 };
  const textSrc = new WeakMap();
  const textOut = new WeakMap();
  const attrSrc = new WeakMap();
  const attrOut = new WeakMap();
  const ATTRS = ['placeholder', 'title', 'aria-label'];

  function translateTextNode(node) {
    const cur = node.nodeValue;
    if (!cur || !/[A-Za-z]/.test(cur)) return;
    let src = textSrc.get(node);
    // If the DOM value changed since we last wrote it, the code authored new text: adopt it as source.
    if (src === undefined || textOut.get(node) !== cur) { src = cur; textSrc.set(node, src); }
    const out = lang === 'en' ? trText(src) : src;
    textOut.set(node, out);
    if (out !== cur) node.nodeValue = out;
  }
  function translateAttr(el, attr) {
    if (!el.getAttribute) return;
    const cur = el.getAttribute(attr);
    if (cur == null) return;
    let map = attrSrc.get(el);
    if (!map) { map = {}; attrSrc.set(el, map); }
    let outs = attrOut.get(el);
    if (!outs) { outs = {}; attrOut.set(el, outs); }
    let src = map[attr];
    if (src === undefined || outs[attr] !== cur) { src = cur; map[attr] = src; }
    const out = lang === 'en' ? trText(src) : src;
    outs[attr] = out;
    if (out !== cur) el.setAttribute(attr, out);
  }
  function isSkipped(el) {
    let p = el;
    while (p && p.nodeType === 1) { if (SKIP[p.tagName]) return true; p = p.parentElement; }
    return false;
  }
  function apply(root) {
    root = root || document.body;
    if (!root) return;
    if (root.nodeType === 3) { translateTextNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    const el = root.nodeType === 1 ? root : (root.body || document.body);
    if (!el || isSkipped(el)) return;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(translateTextNode);
    if (el.querySelectorAll) {
      ATTRS.forEach((a) => el.querySelectorAll(`[${a}]`).forEach((x) => translateAttr(x, a)));
      if (el.getAttribute) ATTRS.forEach((a) => { if (el.hasAttribute(a)) translateAttr(el, a); });
    }
  }

  let observer = null;
  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((nd) => {
            if (nd.nodeType === 3) translateTextNode(nd);
            else if (nd.nodeType === 1) apply(nd);
          });
        } else if (m.type === 'characterData') {
          translateTextNode(m.target);
        } else if (m.type === 'attributes' && ATTRS.indexOf(m.attributeName) >= 0) {
          translateAttr(m.target, m.attributeName);
        }
      }
    });
    observer.observe(document.body, {
      childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ATTRS,
    });
  }

  function setLang(next) {
    next = next === 'en' ? 'en' : 'id';
    lang = next;
    try { localStorage.setItem(KEY, next); } catch (e) {}
    document.documentElement.setAttribute('lang', next === 'en' ? 'en' : 'id');
    apply(document.body);
    try { window.dispatchEvent(new CustomEvent('i18n:change', { detail: { lang: next } })); } catch (e) {}
  }

  // Native dialogs (confirm/alert) also translated.
  const _confirm = window.confirm ? window.confirm.bind(window) : null;
  if (_confirm) window.confirm = (msg) => _confirm(tr(msg));
  const _alert = window.alert ? window.alert.bind(window) : null;
  if (_alert) window.alert = (msg) => _alert(tr(msg));

  document.documentElement.setAttribute('lang', lang === 'en' ? 'en' : 'id');
  window.I18n = {
    get lang() { return lang; },
    t: tr,
    setLang,
    apply,
    dict: DICT,
  };
  window.t = tr;

  if (document.body) {
    startObserver();
    apply(document.body);
    if (lang === 'en') {
      // observer akan menangkap render berikutnya; translate sekarang juga
    }
  } else {
    window.addEventListener('DOMContentLoaded', () => { startObserver(); apply(document.body); });
  }
})();
