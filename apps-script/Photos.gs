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
  function normalize(photo, byName) {
    if (!photo) return null;
    const url = photo.url || '';
    const m = /^data:([^;]+);base64,(.+)$/.exec(url);
    if (!m) return photo;
    const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], photo.caption || 'photo.jpg');
    const file = folder().createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return {
      photo_id: photo.photo_id || ('PH-' + Date.now()),
      url: 'https://drive.google.com/uc?export=view&id=' + file.getId(),
      drive_file_id: file.getId(),
      uploaded_by: photo.uploaded_by || byName,
      uploaded_at: photo.uploaded_at || new Date().toISOString(),
      caption: photo.caption || '',
    };
  }
  function normalizeList(list, byName) {
  if (!list || !list.length) return list || [];
    return list.map(function (p) { return normalize(p, byName); });
  }
  return { normalize: normalize, normalizeList: normalizeList };
})();

