// The skill book: shows two pages at a time (one on phones), turns them with the version's animation
// (flip, slide or fade), and keeps the edge tabs in step. Pages come from <template id="pages">.
(function () {
  var wrap = document.querySelector('.book-wrap');
  if (!wrap) return;
  var book = wrap.querySelector('.book');
  var turnKind = wrap.getAttribute('data-turn');
  var pages = Array.prototype.slice.call(document.getElementById('pages').content.children);
  var L = book.querySelector('.page.left'), R = book.querySelector('.page.right');
  var leaf = book.querySelector('.leaf');
  var tabs = Array.prototype.slice.call(wrap.querySelectorAll('.tabs a'));
  var prev = book.querySelectorAll('.prev, .mob-prev'), next = book.querySelectorAll('.next, .mob-next');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var phone = window.matchMedia('(max-width: 767.98px)');
  // cur is the spread on show; want is where the reader last asked to go. A click or key during a turn
  // updates want, and the next turn starts from there, so fast clicking never drops a request.
  var cur = 0, want = 0, busy = false;

  function single() { return phone.matches; }
  function chapter(i) { return pages[i] ? pages[i].getAttribute('data-ch') : null; }
  // #p12 is a page; #mining is the first page of that chapter
  function fromHash(h) {
    var m = /^#p(\d+)$/.exec(h);
    if (m) return Math.min(pages.length - 1, +m[1] - 1);
    var slug = h.slice(1);
    for (var i = 0; slug && i < pages.length; i++) if (chapter(i) === slug) return i;
    return 0;
  }
  function step() { return single() ? 1 : 2; }
  function norm(i) { return single() ? i : i - (i % 2); }
  function html(i) { return pages[i] ? pages[i].outerHTML : '<section class="pg"></section>'; }
  function put(el, i) { el.innerHTML = html(i); }

  function paint() {
    put(L, cur);
    if (single()) { R.innerHTML = ''; R.classList.add('hidden-1'); }
    else { put(R, cur + 1); R.classList.remove('hidden-1'); }
    // only the open chapter's tabs show (none on the contents); a tab is lit while any page of its topic is open
    var shown = single() ? [cur] : [cur, cur + 1], ch = chapter(cur);
    tabs.forEach(function (t) {
      var a = +t.getAttribute('data-page'), z = t.hasAttribute('data-end') ? +t.getAttribute('data-end') : a;
      var on = !t.classList.contains('toc-tab') && shown.some(function (p) { return p >= a && p <= z; });
      t.classList.toggle('off', t.hasAttribute('data-ch') && t.getAttribute('data-ch') !== ch);
      t.classList.toggle('cur', on);
      if (on) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
    });
    Array.prototype.forEach.call(prev, function (b) { b.disabled = cur <= 0; });
    Array.prototype.forEach.call(next, function (b) { b.disabled = cur + step() >= pages.length; });
    if (history.replaceState) history.replaceState(null, '', '#p' + (cur + 1));
  }

  // run fn once the animation ends, or after a timeout if it never reports (background tab, display change)
  function after(el, cls, fn) {
    var done = false;
    function h(e) {
      if (done || (e && e.target !== el)) return;
      done = true; el.removeEventListener('animationend', h); el.classList.remove(cls); fn();
    }
    el.classList.add(cls);
    el.addEventListener('animationend', h);
    setTimeout(h, 1200);
  }

  function settle() { busy = false; if (want !== cur) go(want); }

  function go(target) {
    target = norm(Math.max(0, Math.min(pages.length - 1, target)));
    want = target;
    if (busy || target === cur) return;
    var fwd = target > cur, from = cur;
    if (reduce.matches || single()) { cur = target; paint(); return; }
    busy = true;
    if (turnKind === 'flip') {
      // the leaf lifts off one side, carrying the old page on its front and the new facing page on its back
      leaf.className = 'leaf on ' + (fwd ? 'on-right' : 'on-left');
      leaf.innerHTML = fwd
        ? '<div class="face r front">' + html(from + 1) + '</div><div class="face l back">' + html(target) + '</div>'
        : '<div class="face l front">' + html(from) + '</div><div class="face r back">' + html(target + 1) + '</div>';
      if (fwd) put(R, target + 1); else put(L, target);
      void leaf.offsetWidth;
      after(leaf, fwd ? 'fwd' : 'bwd', function () { cur = target; paint(); leaf.className = 'leaf'; leaf.innerHTML = ''; settle(); });
      return;
    }
    var outs = [L.firstChild, R.firstChild], left = 2;
    var outCls = turnKind === 'slide' ? (fwd ? 'out-l' : 'out-r') : 'fade-out';
    var inCls = turnKind === 'slide' ? (fwd ? 'in-r' : 'in-l') : 'fade-in';
    outs.forEach(function (pg) {
      after(pg, outCls, function () {
        if (--left) return;
        cur = target; paint();
        [L.firstChild, R.firstChild].forEach(function (p) { if (p) after(p, inCls, function () {}); });
        settle();
      });
    });
  }

  tabs.forEach(function (t) { t.addEventListener('click', function (e) { e.preventDefault(); go(+t.getAttribute('data-page')); }); });
  Array.prototype.forEach.call(prev, function (b) { b.addEventListener('click', function () { go(want - step()); }); });
  Array.prototype.forEach.call(next, function (b) { b.addEventListener('click', function () { go(want + step()); }); });
  book.addEventListener('click', function (e) {
    var a = e.target.closest('[data-goto]');
    if (a) { e.preventDefault(); go(+a.getAttribute('data-goto')); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target.closest('input,textarea')) return;
    if (e.key === 'ArrowRight') go(want + step());
    if (e.key === 'ArrowLeft') go(want - step());
  });
  phone.addEventListener('change', function () { cur = want = norm(cur); paint(); });
  cur = want = norm(fromHash(location.hash));
  paint();
})();
