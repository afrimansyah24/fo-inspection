var Config_ = (function () {
  const TZ = 'Asia/Makassar';
  const SESSION_TTL_SEC = 60 * 60 * 12;
  const SHEETS = {
    META: 'Meta',
    USERS: 'Users',
    REPORTS: 'Reports',
    DRAFT_VERSIONS: 'DraftVersions',
    FINDINGS: 'Findings',
    TICKETS: 'Tickets',
    SHUTDOWN: 'Shutdown',
    AUDIT: 'Audit',
  };
  function spreadsheetId() {
    const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!id) throw new Error('SPREADSHEET_ID belum diset. Jalankan setupDatabase() dari editor Apps Script.');
    return id;
  }
  return { TZ: TZ, SESSION_TTL_SEC: SESSION_TTL_SEC, SHEETS: SHEETS, spreadsheetId: spreadsheetId };
})();

