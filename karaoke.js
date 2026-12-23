// karaoke.js — renders the data-driven Karaoke section from data/karaoke.json.
// To add a track: drop its instrumental MP3 and .srt into assets/karaoke/, then add one entry to data/karaoke.json.
(function () {
  const section = document.getElementById('karaoke');
  const list = document.getElementById('karaokeList');
  if (!section || !list) return;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Encode each path segment (spaces -> %20, etc.) while keeping the folder slashes.
  const encPath = p => String(p || '').split('/').map(encodeURIComponent).join('/');
  const fileName = p => { const n = String(p || '').split('/').pop(); try { return decodeURIComponent(n); } catch (e) { return n; } };
  const fmt = t => { if (!isFinite(t)) return ''; t = Math.round(t); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

  function pauseOthers(current) {
    document.querySelectorAll('#karaokeList audio').forEach(a => { if (a !== current && !a.paused) a.pause(); });
    const main = document.getElementById('audio');
    if (main && !main.paused) main.pause();
  }

  function card(t, i) {
    const mp3 = encPath(t.instrumental), srt = encPath(t.srt);
    const title = esc(t.title || 'Untitled');
    const dlName = esc(t.srtDownload ? t.srtDownload : (t.title || 'lyrics').replace(/[\\/:*?"<>|]+/g, '') + ' (Karaoke Lyrics).srt');
    return '<article class="kcard" data-kid="' + esc(t.id || i) + '">' +
      '<div class="khead"><span class="knum">' + (i + 1) + '</span><div><h3 class="ktitle">' + title + '</h3>' +
      (t.subtitle ? '<p class="ksub">' + esc(t.subtitle) + '</p>' : '') + '</div>' +
      '<span class="kdur" aria-hidden="true"></span></div>' +
      (t.instrumental
        ? '<div class="kplayer"><button type="button" class="kplay" aria-label="Play ' + title + ' instrumental" aria-pressed="false"><span aria-hidden="true">&#9654;</span></button>' +
          '<audio controls preload="metadata" src="' + esc(mp3) + '" aria-label="' + title + ' instrumental"></audio></div>' +
          '<p class="kmeta">Instrumental track</p>'
        : '<p class="kmeta">Instrumental coming soon</p>') +
      '<div class="kactions">' +
      (t.srt ? '<a class="kbtn kdl" href="' + esc(srt) + '" download="' + dlName + '">&#11015; Download lyrics (.srt)</a>' : '') +
      (t.instrumental ? '<a class="kbtn" href="' + esc(mp3) + '" download="' + esc(fileName(t.instrumental)) + '">&#11015; Download instrumental</a>' : '') +
      '</div></article>';
  }

  function bind() {
    list.querySelectorAll('.kcard').forEach(c => {
      const a = c.querySelector('audio'), b = c.querySelector('.kplay'), d = c.querySelector('.kdur');
      if (!a) return;
      const sync = () => {
        const playing = !a.paused && !a.ended;
        c.classList.toggle('playing', playing);
        if (b) { b.innerHTML = '<span aria-hidden="true">' + (playing ? '&#10074;&#10074;' : '&#9654;') + '</span>'; b.setAttribute('aria-pressed', playing); b.setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + (c.querySelector('.ktitle') || {}).textContent + ' instrumental'); }
      };
      if (b) b.addEventListener('click', () => { if (a.paused) { pauseOthers(a); a.play().catch(() => {}); } else a.pause(); });
      a.addEventListener('play', () => { pauseOthers(a); sync(); });
      a.addEventListener('pause', sync);
      a.addEventListener('ended', () => {
        sync();
        const all = [...list.querySelectorAll('.kcard audio')];
        const idx = all.indexOf(a);
        if (all.length > 1 && idx >= 0) {
          const next = all[(idx + 1) % all.length];
          pauseOthers(next);
          next.currentTime = 0;
          next.play().catch(() => {});
        }
      });
      a.addEventListener('loadedmetadata', () => { if (d) d.textContent = fmt(a.duration); });
      a.addEventListener('error', () => { c.classList.add('kerr'); if (b) b.disabled = true; });
    });
  }

  fetch('data/karaoke.json?v=20261219k').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(data => {
    const tracks = (Array.isArray(data) ? data : (data.tracks || [])).filter(t => t && t.title && (t.instrumental || t.srt));
    const intro = document.getElementById('karaokeIntro');
    if (intro && data.intro) intro.textContent = data.intro;
    list.innerHTML = tracks.length ? tracks.map(card).join('') : '<p class="kmeta">Karaoke tracks are coming soon.</p>';
    document.querySelectorAll('[data-kc]').forEach(b => { b.textContent = tracks.length; });
    bind();
    if (location.hash === '#karaoke') section.scrollIntoView();
  }).catch(e => { list.innerHTML = '<p class="kmeta">Could not load karaoke tracks.</p>'; console.error('karaoke:', e); });
})();
