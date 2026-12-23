/* Top Tip Hat: rabbit pop-out + Web Audio fanfare. Preview build, Dec 23 2026. */
(function () {
  var card = document.getElementById('top-tip-hat');
  if (!card) return;
  var fx = card.querySelector('.tiphat-fx');
  var rabbit = card.querySelector('.tiphat-rabbit');
  var HOLD = 4600, OUT = 450;
  var hideTimer = null, goneTimer = null, ctx = null;

  function buildFx() {
    if (!fx || fx.childNodes.length) return;
    var notes = ['\u266A', '\u266B', '\uD834\uDD1E', '\u266C', '\u266A', '\u266B', '\u266A'];
    var spots = [
      { l: 20, t: 44, dx: -60, dy: -520 }, { l: 70, t: 42, dx: 70, dy: -560 },
      { l: 30, t: 40, dx: -30, dy: -640 }, { l: 62, t: 38, dx: 40, dy: -600 },
      { l: 14, t: 50, dx: -90, dy: -380 }, { l: 80, t: 50, dx: 90, dy: -400 },
      { l: 48, t: 34, dx: 10, dy: -700 }
    ];
    notes.forEach(function (n, i) {
      var s = spots[i];
      var el = document.createElement('span');
      el.className = 'tiphat-note';
      el.textContent = n;
      el.style.left = s.l + '%';
      el.style.top = s.t + '%';
      el.style.fontSize = 'calc(var(--tiphat-u, 3px) * ' + (7 + (i % 3) * 2.2) + ')';
      el.style.setProperty('--dx', s.dx + '%');
      el.style.setProperty('--dy', s.dy + '%');
      el.style.setProperty('--rot', (i % 2 ? -22 : 20) + 'deg');
      el.style.setProperty('--delay', (0.15 + i * 0.22) + 's');
      el.style.setProperty('--d', (2.6 + (i % 3) * 0.4) + 's');
      fx.appendChild(el);
    });
    for (var k = 0; k < 14; k++) {
      var sp = document.createElement('span');
      sp.className = 'tiphat-spark';
      sp.style.left = (12 + ((k * 37) % 76)) + '%';
      sp.style.top = (22 + ((k * 23) % 34)) + '%';
      sp.style.fontSize = 'calc(var(--tiphat-u, 3px) * ' + (5 + (k % 3) * 1.6) + ')';
      sp.style.setProperty('--delay', (0.1 + (k % 7) * 0.28) + 's');
      sp.style.setProperty('--d', (1.3 + (k % 4) * 0.3) + 's');
      fx.appendChild(sp);
    }
  }

  function pop() {
    buildFx();
    clearTimeout(hideTimer); clearTimeout(goneTimer);
    card.classList.remove('leaving');
    card.classList.remove('pop');
    void card.offsetWidth; // restart animations on repeat clicks
    card.classList.add('pop');
    hideTimer = setTimeout(function () {
      card.classList.remove('pop');
      card.classList.add('leaving');
      goneTimer = setTimeout(function () { card.classList.remove('leaving'); }, OUT);
    }, HOLD);
  }

  function fanfare() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      var t0 = ctx.currentTime + 0.01;
      var master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);

      // warm bell / harp voice: fundamental + soft partials, quick attack, gentle decay
      function bell(freq, at, dur, vol, type) {
        [[1, 1], [2, 0.28], [3, 0.08], [4.2, 0.04]].forEach(function (p) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          o.type = p[0] === 1 ? (type || 'triangle') : 'sine';
          o.frequency.value = freq * p[0];
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(vol * p[1], at + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
          o.connect(g); g.connect(master);
          o.start(at); o.stop(at + dur + 0.05);
        });
      }
      // bright ascending major arpeggio C5 E5 G5 C6 E6
      var arp = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      arp.forEach(function (f, i) { bell(f, t0 + i * 0.085, 0.9, 0.16, 'triangle'); });
      // resolving major chord flourish C6 E6 G6
      var chordAt = t0 + 0.085 * arp.length + 0.04;
      [1046.5, 1318.5, 1567.98, 2093].forEach(function (f) { bell(f, chordAt, 1.8, 0.09, 'sine'); });
      // gentle sparkle: tiny high bells sprinkled after the chord
      [2637, 3136, 2794, 3520, 2349, 3951, 2960].forEach(function (f, i) {
        bell(f, chordAt + 0.08 + i * 0.11, 0.45, 0.035, 'sine');
      });
    } catch (e) { /* audio is optional */ }
  }

  function trigger() { pop(); fanfare(); }

  card.querySelectorAll('.tiphat-art, .tiphat-btn').forEach(function (a) {
    a.addEventListener('click', trigger); // link still opens X in a new tab
  });
  var pv = card.querySelector('.tiphat-preview');
  if (pv) pv.addEventListener('click', function (e) { e.preventDefault(); trigger(); });
})();
