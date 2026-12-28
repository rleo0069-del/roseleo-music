/* Left music-note menu: opens a scrolling sidebar list of pages. */
(function () {
  var btn = document.getElementById('oomMenuBtn');
  var side = document.getElementById('oomSideMenu');
  var back = document.getElementById('oomMenuBackdrop');
  var closeBtn = document.getElementById('oomMenuClose');
  var balloon = document.getElementById('oomMenuBalloon');
  if (!btn || !side) return;
  function setOpen(on) {
    side.hidden = !on;
    if (back) back.hidden = !on;
    btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    document.body.classList.toggle('oom-menu-open', on);
    if (balloon) balloon.hidden = true;
    if (on) { try { closeBtn && closeBtn.focus({ preventScroll: true }); } catch (e) {} }
    else { try { btn.focus({ preventScroll: true }); } catch (e) {} }
  }
  btn.addEventListener('click', function () { setOpen(side.hidden); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
  if (back) back.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !side.hidden) setOpen(false); });
  if (balloon) setTimeout(function () { if (side.hidden) balloon.hidden = true; }, 9000);
})();
