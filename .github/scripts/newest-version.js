/* Added to every page of the website by ec2-static.sh. Nginx sends pages without Cache-Control, so a browser may open an old
   saved copy after a release. This asks the server for the page and reloads once if its scripts have changed. */
(function () {
  // Never during a sign-in return: its code works only once.
  if (!window.fetch || /[?&#](code|access_token|error)=/.test(location.search + location.hash)) return;
  var files = function (html) { return (html.match(/_expo\/static\/js\/web\/[\w.-]+\.js/g) || []).join(); };
  var mine = files(document.documentElement.outerHTML); // now, before the app adds scripts of its own
  fetch(location.pathname, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
    var newest = files(html);
    if (!newest || !mine || newest === mine || sessionStorage.getItem('newest_version') === newest) return;
    sessionStorage.setItem('newest_version', newest); // at most one reload per version
    location.reload();
  }).catch(function () {}); // offline: keep the copy that is open
})();
