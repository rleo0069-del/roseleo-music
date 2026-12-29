/* Odyssey of Music albums — swipeable deck of album covers (2026-12-27).
   One cover in front, the next covers peeking behind on the right. Swipe (or the arrows) to change album.
   Tap the front cover to open the album: song list with Play all album and a Play button per song.
   Playback uses the site's existing player (window.load / window.setPlaylist). */
(function () {
  'use strict';
  var root = document.getElementById('oomAlbums');
  if (!root) return;

  var albums = [], songs = [], front = 0, openIdx = -1, startedId = null;
  var deck, stage, cards = [], pos, openView, live;

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function assetUrl(u) { if (!u) return ''; if (/^(https?:|data:|\/\/)/i.test(u)) return u; return u.charAt(0) === '/' ? u : '/' + u; }
  function ytId(u) { if (!u) return ''; var m = String(u).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/); return m ? m[1] : (/^[\w-]{11}$/.test(u) ? u : ''); }
  function songById(id) { for (var i = 0; i < songs.length; i++) if (String(songs[i].id) === String(id)) return i; return -1; }
  function playableSong(s) { return !!s && (!!s.audio || !!ytId(s.youtube)); }
  function songArt(s, album) {
    if (s && s.cover) return assetUrl(s.cover);
    var y = s && ytId(s.youtube);
    if (y) return 'https://i.ytimg.com/vi/' + y + '/hqdefault.jpg';
    return assetUrl(album.cover);
  }

  function build() {
    root.innerHTML =
      '<div class="oa-deck" id="oaDeck">' +
        '<div class="oa-head"><h3 class="oa-title">Albums</h3><span class="oa-hint">Swipe for the next album · tap a cover to open it</span></div>' +
        '<div class="oa-stagewrap">' +
          '<button type="button" class="oa-arrow oa-arrow-left" id="oaPrev" aria-label="Previous album">&#8249;</button>' +
          '<div class="oa-stage" id="oaStage" tabindex="0" role="group" aria-roledescription="album deck" aria-label="Album covers. Swipe or use the arrow keys to see the next album."></div>' +
          '<button type="button" class="oa-arrow oa-arrow-right" id="oaNext" aria-label="Next album">&#8250;</button>' +
        '</div>' +
        '<div class="oa-nav">' +
          '<span class="oa-pos" id="oaPos" aria-live="polite"></span>' +
        '</div>' +
      '</div>' +
      '<div class="oa-open" id="oaOpen" hidden></div>' +
      '<p class="oa-live" id="oaLive" aria-live="polite"></p>';
    deck = root.querySelector('#oaDeck');
    stage = root.querySelector('#oaStage');
    pos = root.querySelector('#oaPos');
    openView = root.querySelector('#oaOpen');
    live = root.querySelector('#oaLive');

    albums.forEach(function (a, k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'oa-card';
      b.dataset.k = String(k);
      b.innerHTML = '<img src="' + esc(assetUrl(a.cover)) + '" width="1000" height="1315" alt="' + esc(a.title) + ' album cover" draggable="false" loading="' + (k < 3 ? 'eager' : 'lazy') + '" decoding="async">';
      stage.appendChild(b);
      cards.push(b);
    });

    root.querySelector('#oaPrev').addEventListener('click', function () { go(-1); });
    root.querySelector('#oaNext').addEventListener('click', function () { go(1); });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openAlbum(front); }
    });
    stage.addEventListener('click', function (e) {
      if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
      var c = e.target.closest('.oa-card');
      if (!c) return;
      var k = +c.dataset.k;
      if (k === front) openAlbum(k);
      else { front = k; layout(); }
    });
    bindSwipe(stage);
    openView.addEventListener('click', onOpenClick);
    var audio = document.getElementById('audio');
    if (audio) ['play', 'pause', 'ended', 'emptied'].forEach(function (ev) { audio.addEventListener(ev, function () { setTimeout(refreshPlaying, 30); }); });
    var pb = document.getElementById('play');
    if (pb) pb.addEventListener('click', function () { setTimeout(refreshPlaying, 250); });
    setInterval(function () { if (openIdx >= 0) refreshPlaying(); }, 1200);
    layout();
  }

  function layout() {
    var n = albums.length;
    cards.forEach(function (c, k) {
      var d = (k - front + n) % n; // 0 = front
      c.classList.remove('oa-d0', 'oa-d1', 'oa-d2', 'oa-d3', 'oa-back');
      if (d === 0) c.classList.add('oa-d0');
      else if (d === 1) c.classList.add('oa-d1');
      else if (d === 2) c.classList.add('oa-d2');
      else if (d === n - 1) c.classList.add('oa-back'); // previous album waits just behind on the left
      else c.classList.add('oa-d3');
      c.style.zIndex = String(d === 0 ? 50 : d === n - 1 ? 10 : 40 - d);
      c.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
      c.tabIndex = d === 0 ? 0 : -1;
      c.setAttribute('aria-label', d === 0 ? 'Open the ' + albums[k].title + ' album' : albums[k].title);
    });
    pos.textContent = albums[front].title + ' · ' + (front + 1) + ' / ' + n;
  }

  function go(dir) {
    var n = albums.length;
    front = (front + dir + n) % n;
    layout();
  }

  var suppressClick = false;
  function bindSwipe(el) {
    var x0 = 0, y0 = 0, t0 = 0, active = false, horiz = false, pid = null;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      active = true; horiz = false; x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); pid = e.pointerId;
    });
    el.addEventListener('pointermove', function (e) {
      if (!active || e.pointerId !== pid) return;
      var dx = e.clientX - x0, dy = e.clientY - y0;
      if (!horiz && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        horiz = true;
        try { el.setPointerCapture(pid); } catch (_) {}
        var f = cards[front];
        f.classList.add('oa-drag');
      }
      if (horiz) {
        var f2 = cards[front];
        f2.style.transform = 'translateX(' + (dx * 0.6).toFixed(1) + 'px) rotate(' + (dx * 0.02).toFixed(2) + 'deg)';
      }
    });
    function end(e) {
      if (!active || (pid != null && e.pointerId !== pid)) return;
      active = false;
      var dx = e.clientX - x0, dy = e.clientY - y0, dt = Date.now() - t0;
      var f = cards[front];
      f.classList.remove('oa-drag');
      f.style.transform = '';
      if (horiz) {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 350);
        var far = Math.abs(dx) > 40 || (Math.abs(dx) > 18 && dt < 300);
        if (far && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      }
      horiz = false; pid = null;
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', function (e) { if (active) { active = false; var f = cards[front]; f.classList.remove('oa-drag'); f.style.transform = ''; horiz = false; pid = null; } });
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }

  function albumSongs(a) {
    return a.songs.map(function (t) { var i = songById(t.id); return { title: t.title, id: t.id, i: i, s: i >= 0 ? songs[i] : null }; });
  }

  function openAlbum(k) {
    openIdx = k;
    front = k;
    var a = albums[k];
    var list = albumSongs(a);
    var rows = list.map(function (x, n) {
      var ok = playableSong(x.s);
      var meta = x.s ? [x.s.duration].filter(Boolean).join('') : '';
      return '<li class="oa-song" data-id="' + esc(x.id) + '">' +
        '<button type="button" class="oa-songbtn" data-song="' + esc(x.id) + '"' + (ok ? '' : ' disabled') + ' aria-label="Play ' + esc(x.title) + '">' +
          '<span class="oa-num">' + (n + 1) + '</span>' +
          '<img class="oa-thumb" src="' + esc(songArt(x.s, a)) + '" alt="" loading="lazy" decoding="async">' +
          '<span class="oa-stitle">' + esc(x.title) + (ok ? '' : ' <small>(not available)</small>') + '</span>' +
          (meta ? '<span class="oa-dur">' + esc(meta) + '</span>' : '') +
          '<span class="oa-splay" aria-hidden="true">&#9654;</span>' +
        '</button>' +
        '<button type="button" class="oa-share" data-share="' + esc(x.id) + '" aria-label="Share ' + esc(x.title) + '">Share</button>' +
        '</li>';
    }).join('');
    openView.innerHTML =
      '<div class="oa-obar">' +
        '<button type="button" class="oa-close" id="oaClose">&#8592; Albums</button>' +
        '<span class="oa-oname">' + esc(a.title) + '</span>' +
      '</div>' +
      '<div class="oa-otop">' +
        '<img class="oa-ocover" src="' + esc(assetUrl(a.cover)) + '" width="1000" height="1315" alt="' + esc(a.title) + ' album cover">' +
        '<div class="oa-oinfo">' +
          '<h3 class="oa-otitle">' + esc(a.title) + '</h3>' +
          '<p class="oa-ocount">' + list.length + ' songs</p>' +
          '<button type="button" class="oa-playall" id="oaPlayAll">&#9654; Play all album</button>' +
        '</div>' +
      '</div>' +
      '<p class="oa-pick">Tap a song to play it</p>' +
      '<ol class="oa-songs">' + rows + '</ol>' +
      '<button type="button" class="oa-close oa-close-bottom" data-close="1">&#8592; Back to albums</button>';
    deck.hidden = true;
    openView.hidden = false;
    refreshPlaying();
    try { root.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
    var c = openView.querySelector('#oaClose');
    if (c) c.focus({ preventScroll: true });
  }

  function closeAlbum() {
    openIdx = -1;
    openView.hidden = true;
    openView.innerHTML = '';
    deck.hidden = false;
    layout();
    try { root.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (_) {}
    var f = cards[front];
    if (f) f.focus({ preventScroll: true });
  }

  function setAlbumPlaylist() {
    var a = albums[openIdx];
    if (!a || typeof window.setPlaylist !== 'function') return;
    var refs = albumSongs(a).filter(function (x) { return playableSong(x.s); }).map(function (x) { return String(x.s.slug || x.s.id); });
    window.setPlaylist(refs);
  }

  function playSong(id) {
    var i = songById(id);
    if (i < 0 || typeof window.load !== 'function') return;
    setAlbumPlaylist();
    var audio = document.getElementById('audio');
    if (startedId === String(id) && isCurrent(i)) {
      var pb = document.getElementById('play');
      if (pb) pb.click(); else window.load(i, true);
    } else {
      startedId = String(id);
      window.load(i, true);
    }
    setTimeout(refreshPlaying, 200);
  }

  function isCurrent(i) {
    var s = songs[i];
    if (!s) return false;
    var t = document.getElementById('pTitle');
    return !!t && t.textContent.trim() === String(s.title || '').trim();
  }

  function isPlayingNow() {
    var audio = document.getElementById('audio');
    if (audio && audio.getAttribute('src') && !audio.paused && !audio.ended) return true;
    var pb = document.getElementById('play');
    return !!pb && pb.getAttribute('aria-label') === 'Pause';
  }

  function refreshPlaying() {
    if (openIdx < 0) return;
    var playing = isPlayingNow();
    openView.querySelectorAll('.oa-song').forEach(function (li) {
      var i = songById(li.dataset.id);
      var on = i >= 0 && isCurrent(i);
      li.classList.toggle('oa-current', on);
      li.classList.toggle('oa-playing', on && playing);
      var ic = li.querySelector('.oa-splay');
      if (ic) ic.innerHTML = on && playing ? '&#10074;&#10074;' : '&#9654;';
      var b = li.querySelector('.oa-songbtn');
      if (b) b.setAttribute('aria-pressed', on && playing ? 'true' : 'false');
    });
  }


  var SHARE_BASE = 'https://odysseyofmusic.com/song/';
  function slugify(t) {
    return String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'song';
  }
  function ensureSlugs(list) {
    var used = {}, i, s, sl, base, n;
    for (i = 0; i < list.length; i++) {
      s = list[i];
      sl = (s.slug && String(s.slug).trim()) || slugify(s.title);
      base = sl; n = 2;
      while (used[sl]) sl = base + '-' + (n++);
      used[sl] = true;
      s.slug = sl;
    }
  }
  function songShareUrl(song) {
    return SHARE_BASE + encodeURIComponent(song.slug || song.id) + '/';
  }
  function flashCopied(btn) {
    btn.textContent = 'Copied!';
    btn.classList.add('oa-copied');
    clearTimeout(btn._oaCopyTimer);
    btn._oaCopyTimer = setTimeout(function () {
      btn.textContent = 'Share';
      btn.classList.remove('oa-copied');
    }, 1500);
  }
  function copyShareUrl(url, btn) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { flashCopied(btn); }).catch(function () { prompt('Copy this link', url); });
    } else {
      prompt('Copy this link', url);
    }
  }
  function shareSong(id, btn) {
    var i = songById(id);
    var song = i >= 0 ? songs[i] : null;
    if (!song) return;
    var url = songShareUrl(song);
    var title = (song.title || 'Song') + ' — Odyssey of Music';
    if (navigator.share) {
      navigator.share({ title: title, url: url }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        copyShareUrl(url, btn);
      });
      return;
    }
    copyShareUrl(url, btn);
  }

  function onOpenClick(e) {
    var shareBtn = e.target.closest('[data-share]');
    if (shareBtn) {
      e.preventDefault();
      e.stopPropagation();
      shareSong(shareBtn.getAttribute('data-share'), shareBtn);
      return;
    }
    if (e.target.closest('#oaClose, [data-close]')) { closeAlbum(); return; }
    if (e.target.closest('#oaPlayAll')) {
      var a = albums[openIdx];
      var first = albumSongs(a).filter(function (x) { return playableSong(x.s); })[0];
      if (!first) return;
      setAlbumPlaylist();
      startedId = String(first.id);
      window.load(first.i, true);
      if (live) live.textContent = 'Playing ' + a.title;
      setTimeout(refreshPlaying, 250);
      return;
    }
    var b = e.target.closest('[data-song]');
    if (b && !b.disabled) playSong(b.dataset.song);
  }

  function start() {
    Promise.all([
      fetch('data/albums.json?v=20261228nr').then(function (r) { return r.json(); }),
      (window.songs && window.songs.length ? Promise.resolve(window.songs) : fetch('data/songs.json?v=20261229sol').then(function (r) { return r.json(); }))
    ]).then(function (res) {
      albums = res[0] || [];
      songs = res[1] || [];
      ensureSlugs(songs);
      if (!albums.length) { root.hidden = true; return; }
      build();
    }).catch(function (e) { root.hidden = true; console.error(e); });
  }
  var newReleasePlay = document.getElementById('oomNewReleasePlay');
  if (newReleasePlay) {
    newReleasePlay.addEventListener('click', function () {
      function attempt(tries) {
        if (!window.songs || !window.songs.length) {
          if (tries < 20) setTimeout(function () { attempt(tries + 1); }, 150);
          else window.location.href = '/song/the-speed-of-light/';
          return;
        }
        var i = window.songs.findIndex(function (s) { return s.id === 'the-speed-of-light'; });
        if (i < 0 || typeof window.load !== 'function') {
          window.location.href = '/song/the-speed-of-light/';
          return;
        }
        if (typeof window.setPlaylist === 'function') window.setPlaylist(['the-speed-of-light']);
        startedId = 'the-speed-of-light';
        window.load(i, true);
      }
      attempt(0);
    });
  }

  start();
})();
