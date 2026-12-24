var Photos_ = (function () {
  function folder() {
    const props = PropertiesService.getScriptProperties();
    let id = props.getProperty('PHOTOS_FOLDER_ID');
    if (id) {
      try { return DriveApp.getFolderById(id); } catch (e) {}
    }
    const f = DriveApp.createFolder('FO Inspection Photos');
    props.setProperty('PHOTOS_FOLDER_ID', f.getId());
    return f;
  }
  function driveThumbUrl(fileId) {
    return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1200';
  }
  function driveIdFromUrl(url) {
    if (!url) return '';
    var m = /[?&]id=([^&]+)/.exec(url);
    if (m) return m[1];
    m = /\/d\/([a-zA-Z0-9_-]+)/.exec(url);
    return m ? m[1] : '';
  }
  function normalize(photo, byName) {
    if (!photo) return null;
    var raw = photo.url || photo.data_url || photo.dataUrl || '';
    var m = /^data:([^;]+);base64,(.+)$/.exec(raw);
    if (m) {
      var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], photo.caption || 'photo.jpg');
      var file = folder().createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      var fid = file.getId();
      return {
        photo_id: photo.photo_id || ('PH-' + Date.now()),
        url: driveThumbUrl(fid),
        drive_file_id: fid,
        uploaded_by: photo.uploaded_by || byName,
        uploaded_at: photo.uploaded_at || new Date().toISOString(),
        caption: photo.caption || '',
      };
    }
    var fid = photo.drive_file_id || driveIdFromUrl(raw);
    if (fid) {
      return {
        photo_id: photo.photo_id,
        url: driveThumbUrl(fid),
        drive_file_id: fid,
        uploaded_by: photo.uploaded_by || byName,
        uploaded_at: photo.uploaded_at || new Date().toISOString(),
        caption: photo.caption || '',
      };
    }
    if (raw) return photo;
    return null;
  }
  function normalizeList(list, byName) {
  if (!list || !list.length) return list || [];
    return list.map(function (p) { return normalize(p, byName); });
  }
  return { normalize: normalize, normalizeList: normalizeList };
})();

