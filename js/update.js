// New version on the server: GitHub Pages lets browsers keep files up to 10 minutes, so a visitor may still see the old game.
// When publishing, the workflow writes the commit into <meta name="build"> of index.html, appends ?v=<commit> to every script
// and style sheet (so old and new files never mix), and puts version.txt with the same commit next to it.
// TF.watchUpdates(idle) compares the two and reloads as soon as idle() says yes (main menu, no flight, no multiplayer):
// a running game is never interrupted. From file:// or a local server (no build meta) nothing happens.
(function (g) {
  'use strict';
  const TF = g.TF = g.TF || {};
  const EVERY = 5 * 60000, KEY = 'sandboxwar.update';
  TF.watchUpdates = function (idle) {
    const meta = g.document && g.document.querySelector('meta[name="build"]'), mine = meta && meta.content;
    if (!mine || !/^[0-9a-f]{7,40}$/.test(mine)) return;
    let next = '';
    const check = () => fetch('version.txt', { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((t) => { t = t.trim(); if (/^[0-9a-f]{7,40}$/.test(t) && t !== mine) next = t; }, () => {});
    check();
    setInterval(check, EVERY);
    g.document.addEventListener('visibilitychange', () => { if (!g.document.hidden) check(); });
    setInterval(() => {
      if (!next || !idle()) return;
      try { // at most one try per new version, in case the cache still hands out the old page
        if (sessionStorage.getItem(KEY) === next) return;
        sessionStorage.setItem(KEY, next);
      } catch (e) { return; }
      fetch(location.href, { cache: 'reload' }).finally(() => location.reload()); // fetch the start page past the cache
    }, 1000);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
