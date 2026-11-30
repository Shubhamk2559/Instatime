(function () {
  var box = document.getElementById('consent');
  if (!box) return;
  var saved = null;
  try { saved = localStorage.getItem('cc'); } catch (e) {}
  if (saved) return;
  box.hidden = false;
  box.addEventListener('click', function (e) {
    var v = e.target && e.target.getAttribute && e.target.getAttribute('data-c');
    if (!v) return;
    try { localStorage.setItem('cc', v); } catch (e2) {}
    box.hidden = true;
  });
})();
