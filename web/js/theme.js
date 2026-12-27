// Loaded in the <head>, not deferred: it must run before anything is drawn.
// colour theme, before anything is drawn: "auto" (follow the device), "light" or "dark",
// remembered in this browser. common.js draws the button; runtime.js redraws the charts
// on "dr-themechange".
(function () {
  if (!window.matchMedia) return;   // (test environments) the page stays light
  var KEY = 'dr-theme', mq = window.matchMedia('(prefers-color-scheme: dark)');
  var choice = function () { try { var v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : 'auto'; } catch (e) { return 'auto'; } };
  var apply = function () {
    var c = choice(), t = c === 'auto' ? (mq.matches ? 'dark' : 'light') : c, h = document.documentElement;
    h.dataset.themeChoice = c;
    if (h.dataset.theme !== t) { h.dataset.theme = t; document.dispatchEvent(new Event('dr-themechange')); }
  };
  window.drTheme = {
    choice: choice,
    set: function (c) { try { if (c === 'auto') localStorage.removeItem(KEY); else localStorage.setItem(KEY, c); } catch (e) {} apply(); document.dispatchEvent(new Event('dr-themechoice')); },
  };
  mq.addEventListener('change', apply);
  apply();
})();
