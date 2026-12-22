var Auth_ = (function () {
  function cache() { return CacheService.getScriptCache(); }
  function mkToken(userId) {
    const tok = Utilities.getUuid();
    cache().put('sess_' + tok, userId, Config_.SESSION_TTL_SEC);
    return tok;
  }
  function revoke(token) { if (token) cache().remove('sess_' + token); }
  function userIdFromToken(token) {
    if (!token) return null;
    return cache().get('sess_' + token);
  }
  function pubUser(u) {
    const c = JSON.parse(JSON.stringify(u));
    delete c.password;
    return c;
  }
  function curUser(db, token) {
    const uid = userIdFromToken(token);
    if (!uid) throw new Error('Sesi berakhir. Silakan login kembali.');
    const u = db.users.find(function (x) { return x.user_id === uid && x.active !== false; });
    if (!u) throw new Error('Sesi tidak valid. Silakan login kembali.');
    return u;
  }
  function optionalUser(db, token) {
    try { return curUser(db, token); } catch (e) { return null; }
  }
  function needRole(u) {
    const roles = Array.prototype.slice.call(arguments, 1);
    if (roles.indexOf(u.role) >= 0 || u.role === 'ADMIN') return u;
    throw new Error('Akses ditolak untuk peran ' + u.role);
  }
  return { mkToken: mkToken, revoke: revoke, userIdFromToken: userIdFromToken, pubUser: pubUser, curUser: curUser, optionalUser: optionalUser, needRole: needRole };
})();

