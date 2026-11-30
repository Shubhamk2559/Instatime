// Display-only countdown. The server enforces the real wait before it accepts "Continue".
(function () {
  var btn = document.getElementById('nb');
  var out = document.getElementById('ns');
  var hint = document.getElementById('nh');
  if (!btn) return;
  var left = (parseInt(btn.getAttribute('data-wait'), 10) || 0) + 1;   // +1s so we never enable before the server does
  function tick() {
    if (left <= 0) { btn.disabled = false; if (hint) hint.textContent = 'You can continue now.'; return; }
    if (out) out.textContent = left;
    left -= 1;
    setTimeout(tick, 1000);
  }
  tick();
})();
