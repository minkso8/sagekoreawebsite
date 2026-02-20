function requireAuth(req, res, next) {
  if (!req.session.user) {
    req.session.flash = {
      type: 'error',
      text: '로그인이 필요합니다.'
    };
    return res.redirect('/login');
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    req.session.flash = {
      type: 'error',
      text: '관리자 권한이 필요합니다.'
    };
    return res.redirect('/');
  }
  return next();
}

module.exports = {
  requireAuth,
  requireAdmin
};
