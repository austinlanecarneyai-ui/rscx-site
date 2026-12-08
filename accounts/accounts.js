// Shared by every account page (LCH-015..024). No styling on purpose: this is
// the wireframe, proven to work before any design is applied.
'use strict';

// LCH-063: never inside another site's frame, where a page laid over the forms
// could trick a click. GitHub Pages cannot send X-Frame-Options, so it is done here.
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location = window.self.location.href; } catch (e) { /* the page stays hidden */ }
}

// LCH-024: an error in this code is shown on the page, never swallowed.
function showError(text) {
  var box = document.getElementById('errors');
  if (!box) {
    box = document.createElement('pre');
    box.id = 'errors';
    document.body.appendChild(box);
  }
  box.hidden = false;
  box.textContent += 'Page error: ' + text + '\n';
}
window.addEventListener('error', function (e) { showError(e.message); });
window.addEventListener('unhandledrejection', function (e) {
  showError(e.reason && e.reason.message ? e.reason.message : String(e.reason));
});

var Accounts = {
  base: function () { return window.ACCOUNTS_API || ''; },

  // False while the live site cannot send mail yet (config.js ACCOUNTS_MAIL; SES
  // production access pending, 2026-11-01): resets go through support instead.
  mail: function () { return window.ACCOUNTS_MAIL !== false; },

  // One call to the API. Always resolves: {status, body}. A network failure is
  // status 0 with words a person can act on.
  call: function (method, path, body, auth) {
    var headers = {};
    if (body !== undefined) { headers['Content-Type'] = 'application/json'; }
    var token = auth ? Accounts.token() : null;
    if (token) { headers['Authorization'] = 'Bearer ' + token; }
    return fetch(Accounts.base() + path, {
      method: method,
      headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        return { status: r.status, body: j };
      });
    }, function () {
      return { status: 0, body: { error: 'Could not reach the server. Check your connection and try again.' } };
    });
  },

  // The session token: sessionStorage normally, localStorage when "stay signed
  // in" was ticked. Storage can be blocked; then the session lasts the page.
  memory: null,
  token: function () {
    try {
      return sessionStorage.getItem('rscx-session') || localStorage.getItem('rscx-session') || Accounts.memory;
    } catch (e) { return Accounts.memory; }
  },
  keep: function (token, stay) {
    Accounts.memory = token;
    try {
      (stay ? localStorage : sessionStorage).setItem('rscx-session', token);
    } catch (e) { /* kept in memory only */ }
  },
  forget: function () {
    Accounts.memory = null;
    try { sessionStorage.removeItem('rscx-session'); } catch (e) { /* nothing to do */ }
    try { localStorage.removeItem('rscx-session'); } catch (e) { /* nothing to do */ }
    Accounts.menu();
  },

  // Where the core site is: one level above /accounts wherever the pages sit in that folder (the live site and
  // its test copy). Only the dev server, which serves them at its root, uses the demo's static server.
  site: function () {
    var dev = /^(127\.0\.0\.1|localhost)$/.test(window.location.hostname) && !/\/accounts\//.test(window.location.pathname);
    return dev ? 'http://127.0.0.1:43680/' : '../';
  },

  // The logo plate goes to the core site's home, on every page (2026-12-08). The static href
  // (../index.html) is right on the live site without script; this makes dev right too.
  plate: function () {
    var a = document.querySelector('.plate a');
    if (a) { a.href = Accounts.site() + 'index.html'; }
  },

  // The core site's links, above the account links, on every page with a menu (owner 2026-11-08).
  siteRow: function (top) {
    if (document.getElementById('site')) { return; }
    var nav = document.createElement('nav');
    nav.id = 'site';
    nav.setAttribute('aria-label', 'RS Classic Continuum');
    [['Home', 'index.html'], ['Features', 'features/index.html'], ['Skills', 'skills.html'],
      ['Bestiary', 'bestiary.html'], ['Quests', 'quests.html'], ['Estates', 'estates.html']].forEach(function (l) {
      var a = document.createElement('a');
      a.href = Accounts.site() + l[1];
      a.textContent = l[0];
      nav.appendChild(a);
    });
    top.parentNode.insertBefore(nav, top);
  },

  // The menu is the same three links signed in or out: My account, Inbox, Support (owner 2026-12-08).
  // The ways in (sign in, create account, forgot password) live on the sign-in page instead.
  // Signed in, My account says so (owner 2026-11-08).
  menu: function () {
    var top = document.getElementById('top');
    if (!top) { return; }
    Accounts.siteRow(top);
    var signedIn = !!Accounts.token();
    var shown = [];
    Array.prototype.forEach.call(top.querySelectorAll('a'), function (a) {
      var href = a.getAttribute('href');
      if (href === 'account.html') { a.textContent = signedIn ? 'My account (Signed In)' : 'My account'; }
      a.classList.remove('span2', 'span3');
      if (!a.hidden) { shown.push(a); }
    });
    // A short last row is closed up by its last link spanning the spare columns.
    var spare = shown.length % 3;
    if (spare && shown.length) { shown[shown.length - 1].classList.add(spare === 2 ? 'span2' : 'span3'); }
  },

  // A page that needs a signed-in character, opened signed out (or whose session has ended), goes
  // straight to sign-in (owner 2026-12-08). replace() keeps the signed-out page out of Back. Sign-in
  // then lands on account.html; nothing about where the visitor was heading goes in the address.
  toSignIn: function () {
    Accounts.forget();
    window.location.replace('signin.html');
  },

  // A token from a mail link: read once, then taken out of the address bar so
  // it is not left in history or shown over a shoulder.
  linkToken: function () {
    var m = /[?&]token=([A-Za-z0-9_-]+)/.exec(window.location.search);
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    return m ? m[1] : null;
  },

  say: function (id, text) {
    document.getElementById(id).textContent = text;
  },

  value: function (id) {
    return document.getElementById(id).value;
  },

  date: function (secs) {
    if (!secs) { return 'never'; }
    return new Date(secs * 1000).toLocaleString();
  },

  // Runs fn when the form is submitted, with the button disabled until done.
  onSubmit: function (formId, fn) {
    var form = document.getElementById(formId);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var button = form.querySelector('button[type=submit]');
      if (button) { button.disabled = true; }
      Promise.resolve(fn()).then(function () {
        if (button) { button.disabled = false; }
      }, function (err) {
        if (button) { button.disabled = false; }
        showError(err && err.message ? err.message : String(err));
      });
    });
  }
};

document.addEventListener('DOMContentLoaded', Accounts.menu);
document.addEventListener('DOMContentLoaded', Accounts.plate);
