'use strict';

/**
 * Merender halaman ke dalam layout tanpa menambah dependensi.
 * EJS tidak punya layout bawaan; fungsi ini merender view lebih dulu,
 * lalu menyisipkan hasilnya sebagai body ke layout.ejs.
 */
const navTheme = require('./gas/nav-theme');
const store = require('./gas/store');

function renderPage(res, view, data) {
  const req = res.req;
  const accent = (data && data.accent)
    || navTheme.cleanAccent(req && req.user && req.user.ui_accent)
    || store.defaultAccent();
  const ctx = { ...(data || {}), accent };
  res.render(view, ctx, (err, html) => {
    if (err) {
      console.error(JSON.stringify({ ev: 'render_fail', view, message: String(err.message || err) }));
      return res.status(500).send('Gagal merender halaman.');
    }
    res.render('layout', { ...ctx, body: html });
  });
}

module.exports = { renderPage };
