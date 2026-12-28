/* Added to every app page by prepare-pages.mjs. Moves an open app to the newest release by itself, so nobody has to reinstall
   or restart: when the page opens, and later whenever nobody is using it. The store APK (WebUpdate.java) sends
   'dawadash:release' when it has downloaded a release. */
(function () {
  // Never during a sign-in return: its code works only once.
  if (!window.fetch || /[?&#](code|access_token|error)=/.test(location.search + location.hash)) return;
  var IDLE_MS = 10 * 60000, CHECK_MS = 5 * 60000;
  var files = function (html) { return (html.match(/_expo\/static\/js\/web\/[\w.-]+\.js/g) || []).join(); };
  var mine = files(document.documentElement.outerHTML); // now, before the app adds scripts of its own
  if (!mine) return;
  var newest = '', lastUse = 0;
  ['pointerdown', 'keydown'].forEach(function (type) {
    addEventListener(type, function () { lastUse = Date.now(); }, true);
  });
  // Half-filled forms and an open payment are never thrown away.
  var inUse = function () {
    return document.hidden || Date.now() - lastUse < IDLE_MS || document.querySelector('iframe[src*="razorpay"]')
      || lastUse && [].some.call(document.querySelectorAll('input,textarea'), function (i) { return !/^(checkbox|radio|hidden|file)$/.test(i.type) && i.value; });
  };
  var move = function () {
    if (!newest || newest === mine || inUse() || sessionStorage.getItem('newest_version') === newest) return;
    sessionStorage.setItem('newest_version', newest); // at most one reload per version
    location.reload();
  };
  var check = function () {
    fetch(location.pathname, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
      newest = files(html) || newest;
      move();
    }).catch(function () {}); // offline: keep the copy that is open
  };
  check();
  addEventListener('dawadash:release', check);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  setInterval(function () { if (!document.hidden) check(); }, CHECK_MS);
})();
