var Config_ = (function () {
  const TZ = 'Asia/Makassar';
  // CacheService maksimum 21600 detik (6 jam) — jangan lebih.
  const SESSION_TTL_SEC = 21600;
  const SHEETS = {
    META: 'Meta',
    USERS: 'Users',
    REPORTS: 'Reports',
    DRAFT_VERSIONS: 'DraftVersions',
    FINDINGS: 'Findings',
    TICKETS: 'Tickets',
    SHUTDOWN: 'Shutdown',
    AUDIT: 'Audit',
    LOGSHEET_AREAS: 'LogsheetAreas',
    LOGSHEET_EQUIPMENT: 'LogsheetEquipment',
    DATABASE_FILES: 'DatabaseFiles',
    INSPECTION_LOG: 'InspectionLog',
  };
  function spreadsheetId() {
    const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!id) throw new Error('SPREADSHEET_ID belum diset. Jalankan setupDatabase() dari editor Apps Script.');
    return id;
  }
  return { TZ: TZ, SESSION_TTL_SEC: SESSION_TTL_SEC, SHEETS: SHEETS, spreadsheetId: spreadsheetId };
})();

