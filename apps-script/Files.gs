/**
 * Database File — PFD/PID dan gambar area, disimpan di Google Drive.
 * Sheet metadata dibuat otomatis (tidak perlu setupDatabase ulang).
 */
var Files_ = (function () {
  var MAX_BYTES = 12 * 1024 * 1024;
  var KIND = { PFD: true, PID: true, OTHER: true };
  var ALLOWED = {
    'application/pdf': 'pdf',
    'image/jpeg': 'image',
    'image/jpg': 'image',
    'image/png': 'image',
    'image/webp': 'image',
  };

  function rootFolder() {
    var props = PropertiesService.getScriptProperties();
    var id = props.getProperty('DBFILES_FOLDER_ID');
    if (id) {
      try { return DriveApp.getFolderById(id); } catch (e) {}
    }
    var f = DriveApp.createFolder('FO Inspection Database Files');
    props.setProperty('DBFILES_FOLDER_ID', f.getId());
    return f;
  }
  function child(parent, name) {
    var it = parent.getFoldersByName(name);
    if (it.hasNext()) return it.next();
    return parent.createFolder(name);
  }
  function folderFor(sectionCode, areaCode) {
    var sec = child(rootFolder(), String(sectionCode || 'SECTION').replace(/[\\/]/g, '-'));
    return child(sec, String(areaCode || 'AREA').replace(/[\\/]/g, '-'));
  }
  function thumbUrl(fileId, sz) {
    return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w' + (sz || 800);
  }
  function previewUrl(fileId, mime) {
    if (String(mime || '') === 'application/pdf') {
      return 'https://drive.google.com/file/d/' + fileId + '/preview';
    }
    return thumbUrl(fileId, 2400);
  }
  function mediaOf(mime) {
    return ALLOWED[mime] === 'pdf' ? 'pdf' : 'image';
  }
  function saveBlob(sectionCode, areaCode, name, mime, dataUrl) {
    var m = /^data:([^;]+);base64,(.+)$/.exec(String(dataUrl || ''));
    if (!m) throw new Error('File tidak valid — unggah ulang PDF atau gambar');
    mime = String(mime || m[1] || '').toLowerCase();
    if (mime === 'image/jpg') mime = 'image/jpeg';
    if (!ALLOWED[mime]) throw new Error('Hanya PDF, JPG, PNG, atau WEBP');
    var bytes = Utilities.base64Decode(m[2]);
    if (bytes.length > MAX_BYTES) throw new Error('Ukuran file maksimal 12 MB');
    var ext = ALLOWED[mime] === 'pdf' ? 'pdf' : (mime.split('/')[1] || 'jpg');
    var blob = Utilities.newBlob(bytes, mime, name || ('file.' + ext));
    var file = folderFor(sectionCode, areaCode).createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    var fid = file.getId();
    return {
      drive_file_id: fid,
      mime: mime,
      size_bytes: bytes.length,
      thumb_url: thumbUrl(fid, 800),
      preview_url: previewUrl(fid, mime),
      media: mediaOf(mime),
    };
  }
  function trash(fileId) {
    if (!fileId) return;
    try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) {}
  }
  function normalizeKind(k) {
    var v = String(k || 'OTHER').toUpperCase();
    return KIND[v] ? v : 'OTHER';
  }
  function removeMatching(db, pred) {
    var keep = [];
    var n = 0;
    (db.db_files || []).forEach(function (f) {
      if (pred(f)) {
        trash(f.drive_file_id);
        if (f.file_id && Config_.SHEETS.DATABASE_FILES) {
          try { Db_.deleteEntity(Config_.SHEETS.DATABASE_FILES, f.file_id); } catch (e) {}
        }
        n++;
      } else keep.push(f);
    });
    db.db_files = keep;
    return n;
  }
  return {
    saveBlob: saveBlob,
    trash: trash,
    thumbUrl: thumbUrl,
    previewUrl: previewUrl,
    normalizeKind: normalizeKind,
    removeMatching: removeMatching,
    MAX_BYTES: MAX_BYTES,
  };
})();
