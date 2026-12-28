/* Odyssey of Music horizontal pop-out song player. Private preview / site add-on. */
(function () {
  "use strict";

  var CHILD_TITLE = /\b(big happy adventure|cloud imagination(?: song)?|teach children(?: about music)?|mr\.?\s*crabs)\b/i;
  var BANDS = [60, 170, 310, 600, 1000, 3000, 6000, 12000, 14000, 16000];
  var PRESETS = {
    Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "Bass boost": [2, 8, 6, 4, 1, 0, 0, 0, 0, 0, 0],
    "Treble boost": [0, 0, 0, 0, 0, 0, 1, 3, 5, 6, 7],
    Rock: [1, 5, 3, -1, -2, -1, 2, 4, 5, 5, 5],
    Pop: [-1, -1, 0, 2, 4, 4, 2, 0, -1, -1, -1],
    Classical: [0, 0, 0, 0, 0, 0, -2, -3, -3, -4, -5],
    Dance: [3, 6, 4, 0, 1, 3, 4, 4, 3, 2, 0]
  };

  var catalog = [];
  var playlist = []; // indices into catalog, current order, after removals
  var removed = [];
  var viewIdx = []; // playlist positions currently visible
  var current = -1; // index into catalog
  var selected = -1; // index into catalog
  var shuffle = false;
  var repeat = 0; // 0 off, 1 all, 2 one
  var remainMode = false;
  var eqOn = true;
  var eqAuto = false;
  var preamp = 0;
  var gains = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  var balance = 0;
  var showEq = true;
  var showPl = true;
  var audio = null;
  var ctx = null, srcNode = null, preNode = null, filters = [], panner = null, analyser = null, master = null;
  var graphReady = false;
  var raf = 0;
  var shuffleBag = [];

  function $(id) { return document.getElementById(id); }
  function fmt(t) {
    if (!isFinite(t) || t < 0) return "0:00";
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ":" + String(s).padStart(2, "0");
  }
  function parseDur(d) {
    if (!d) return 0;
    var p = String(d).split(":").map(Number);
    if (p.length === 2 && p.every(isFinite)) return p[0] * 60 + p[1];
    if (p.length === 3 && p.every(isFinite)) return p[0] * 3600 + p[1] * 60 + p[2];
    return 0;
  }
  function isAd(s) { return s.section === "ads" || s.genre === "Free ads"; }
  function secOf(s) {
    if (isAd(s)) return "ads";
    if (s.section === "books") return "books";
    return "music";
  }
  function isChild(s) {
    var title = [s.title, s.titlePlain, s.subtitle].join(" ");
    return CHILD_TITLE.test(title);
  }

  function buildCatalog(songs) {
    var numbered = songs.map(function (s, i) { return [s, i]; })
      .filter(function (pair) { return !isAd(pair[0]) && secOf(pair[0]) === "music"; })
      .sort(function (a, b) {
        return a[0].title.localeCompare(b[0].title, undefined, { sensitivity: "base" }) || a[1] - b[1];
      });
    var no = new Map();
    numbered.forEach(function (pair, k) { no.set(pair[0], k + 1); });
    catalog = numbered.map(function (pair) {
      var s = pair[0];
      return {
        id: s.id,
        title: s.titlePlain || s.title || "Untitled",
        num: no.get(s) || 0,
        audio: s.audio || "",
        duration: s.duration || "",
        secs: parseDur(s.duration),
        artist: s.artist || "Rose Marie Leo"
      };
    }).filter(function (s) {
      return s.audio && !isChild(s);
    });
    playlist = catalog.map(function (_, i) { return i; });
  }

  function pauseOthers() {
    document.querySelectorAll("audio, video").forEach(function (el) {
      if (el === audio) return;
      if (el.id === "oomLogo") return; // muted logo loop
      try { if (!el.paused) el.pause(); } catch (e) {}
    });
    try {
      if (window.YT) { /* site player pauses itself via its own controls */ }
    } catch (e) {}
  }

  function ensureGraph() {
    if (graphReady || !audio) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      srcNode = ctx.createMediaElementSource(audio);
      preNode = ctx.createGain();
      master = ctx.createGain();
      filters = BANDS.map(function (f, i) {
        var bq = ctx.createBiquadFilter();
        bq.type = i === 0 ? "lowshelf" : (i === BANDS.length - 1 ? "highshelf" : "peaking");
        bq.frequency.value = f;
        bq.Q.value = 1.1;
        bq.gain.value = 0;
        return bq;
      });
      if (ctx.createStereoPanner) panner = ctx.createStereoPanner();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      var node = srcNode;
      node.connect(preNode); node = preNode;
      filters.forEach(function (f) { node.connect(f); node = f; });
      if (panner) { node.connect(panner); node = panner; }
      node.connect(analyser);
      analyser.connect(master);
      master.connect(ctx.destination);
      graphReady = true;
      applyEq();
      applyBalance();
    } catch (e) {
      graphReady = false;
    }
  }
  function resumeCtx() {
    if (ctx && ctx.state === "suspended") ctx.resume().catch(function () {});
  }
  function dbToGain(db) { return Math.pow(10, db / 20); }
  function applyEq() {
    if (!graphReady) return;
    var on = eqOn;
    preNode.gain.value = on ? dbToGain(preamp) : 1;
    filters.forEach(function (f, i) { f.gain.value = on ? gains[i] : 0; });
    drawEqCurve();
  }
  function applyBalance() {
    if (panner) panner.pan.value = Math.max(-1, Math.min(1, balance));
  }

  function visibleCatalogIndexes() {
    var q = ($("waSearch").value || "").trim().toLowerCase();
    var num = null;
    var m = q.match(/^(?:#|no\.?|number|num\.?|song)?\s*#?\s*(\d{1,3})$/);
    if (m) num = +m[1];
    return playlist.filter(function (ci) {
      if (!q) return true;
      var s = catalog[ci];
      if (num != null && s.num === num) return true;
      return (s.num + ". " + s.title).toLowerCase().indexOf(q) !== -1 || String(s.num) === q;
    });
  }

  function renderList() {
    var list = $("waList");
    var vis = visibleCatalogIndexes();
    viewIdx = vis;
    list.innerHTML = "";
    vis.forEach(function (ci) {
      var s = catalog[ci];
      var li = document.createElement("li");
      li.dataset.i = String(ci);
      if (ci === selected) li.classList.add("sel");
      if (ci === current) li.classList.add("cur");
      li.innerHTML = '<span class="nm"></span><span class="du"></span>';
      li.querySelector(".nm").textContent = s.num + ". " + s.title;
      li.querySelector(".du").textContent = s.duration || "";
      list.appendChild(li);
    });
    if (!vis.length) {
      var empty = document.createElement("li");
      empty.textContent = "No songs match";
      empty.style.cursor = "default";
      list.appendChild(empty);
    }
    updateTotal();
    var curLi = list.querySelector("li.cur");
    if (curLi && curLi.scrollIntoView) curLi.scrollIntoView({ block: "nearest" });
  }

  function updateTotal() {
    var total = 0;
    playlist.forEach(function (ci) { total += catalog[ci].secs || 0; });
    var cur = current >= 0 ? (catalog[current].secs || 0) : 0;
    if (audio && isFinite(audio.duration) && audio.duration > 0) cur = audio.duration;
    $("waTotal").textContent = fmt(audio ? audio.currentTime : 0) + "/" + fmt(total);
    $("waCount").textContent = playlist.length + " songs";
  }

  function setTitle() {
    var el = $("waTitleText");
    if (current < 0) { el.textContent = "Odyssey of Music"; $("waMarq").classList.remove("scroll"); return; }
    var s = catalog[current];
    var text = s.num + ". " + s.title + "  ***  ";
    el.textContent = text + text;
    $("waMarq").classList.toggle("scroll", text.length > 22);
  }

  function orderForStep() {
    var vis = visibleCatalogIndexes();
    return vis.length ? vis : playlist.slice();
  }

  function loadSong(ci, play) {
    if (ci < 0 || ci >= catalog.length) return;
    current = ci;
    selected = ci;
    var s = catalog[ci];
    if (audio.getAttribute("src") !== s.audio) {
      audio.src = s.audio;
    }
    setTitle();
    renderList();
    if (play) startPlay();
    else updateTime();
  }

  function startPlay() {
    if (current < 0) {
      var ord = orderForStep();
      if (!ord.length) return;
      loadSong(ord[0], false);
    }
    ensureGraph();
    resumeCtx();
    if (eqAuto) { eqOn = true; syncEqButtons(); applyEq(); }
    pauseOthers();
    audio.play().catch(function () {});
  }

  function pausePlay() { audio.pause(); }
  function stopPlay() {
    audio.pause();
    try { audio.currentTime = 0; } catch (e) {}
    updateTime();
    $("waPlayState").textContent = "■";
  }

  function step(dir) {
    var ord = orderForStep();
    if (!ord.length) return;
    if (dir < 0 && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    var next;
    if (shuffle) {
      if (ord.length === 1) next = ord[0];
      else {
        do { next = ord[Math.floor(Math.random() * ord.length)]; } while (next === current && ord.length > 1);
      }
    } else {
      var pos = ord.indexOf(current);
      if (pos < 0) pos = dir > 0 ? -1 : 0;
      var np = pos + dir;
      if (np >= ord.length) np = repeat ? 0 : ord.length - 1;
      if (np < 0) np = repeat ? ord.length - 1 : 0;
      next = ord[np];
    }
    loadSong(next, true);
  }

  function onEnded() {
    if (repeat === 2) {
      audio.currentTime = 0;
      startPlay();
      return;
    }
    var ord = orderForStep();
    var pos = ord.indexOf(current);
    if (!shuffle && pos === ord.length - 1 && repeat === 0) {
      stopPlay();
      return;
    }
    step(1);
  }

  function updateTime() {
    var t = audio.currentTime || 0;
    var d = audio.duration;
    var shown = t;
    if (remainMode && isFinite(d)) shown = Math.max(0, d - t);
    var text = (remainMode ? "-" : "") + fmt(shown);
    $("waTime").textContent = text;
    if (isFinite(d) && d > 0) $("waSeek").value = String((t / d) * 1000);
    else $("waSeek").value = "0";
    $("waPlayState").textContent = audio.paused ? (t > 0 ? "❚❚" : "■") : "▶";
    updateTotal();
  }

  function drawViz() {
    var c = $("waViz");
    if (!c) return;
    var g = c.getContext("2d");
    var w = c.width, h = c.height;
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    var bars = 16;
    var data = null;
    if (graphReady && analyser && !audio.paused) {
      data = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(data);
    }
    for (var i = 0; i < bars; i++) {
      var v;
      if (data) v = data[i] / 255;
      else if (!audio.paused) v = 0.15 + 0.55 * Math.abs(Math.sin((performance.now() / 180) + i));
      else v = 0.04;
      var bh = Math.max(1, Math.round(v * (h - 1)));
      var x = 1 + i * 4.6;
      for (var y = 0; y < bh; y += 2) {
        var col = y > h * 0.7 ? "#f4f04a" : (y > h * 0.4 ? "#7CFF4a" : "#1cff5a");
        g.fillStyle = col;
        g.fillRect(x, h - y - 2, 3, 2);
      }
    }
    raf = requestAnimationFrame(drawViz);
  }

  function drawEqCurve() {
    var c = $("waEqGraph");
    if (!c) return;
    var g = c.getContext("2d");
    var w = c.width, h = c.height;
    g.fillStyle = "#050805";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#163016";
    g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    g.strokeStyle = eqOn ? "#1cff5a" : "#446644";
    g.beginPath();
    var vals = [preamp].concat(gains);
    vals.forEach(function (db, i) {
      var x = (i / (vals.length - 1)) * (w - 2) + 1;
      var y = h / 2 - (db / 12) * (h / 2 - 1);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    });
    g.stroke();
  }

  function syncEqButtons() {
    $("waEqOn").classList.toggle("on", eqOn);
    $("waEqOn").setAttribute("aria-pressed", eqOn ? "true" : "false");
    $("waEqAuto").classList.toggle("on", eqAuto);
    $("waEqToggle").classList.toggle("on", showEq);
    $("waPlToggle").classList.toggle("on", showPl);
    $("waShuffle").classList.toggle("on", shuffle);
    $("waRepeat").classList.toggle("on", repeat > 0);
    $("waRepeat").textContent = repeat === 2 ? "R1" : "REP";
    $("waShuffle").setAttribute("aria-pressed", shuffle ? "true" : "false");
  }

  function applyPanels() {
    $("waEq").hidden = !showEq;
    $("waPl").hidden = !showPl;
    var left = $("waLeft");
    left.hidden = false;
    var desk = $("waDesk");
    var w = 0;
    var h = 0;
    if (!showEq && !showPl) { w = 275; h = 116; }
    else if (!showEq && showPl) { w = 550; h = 232; }
    else if (showEq && !showPl) { w = 275; h = 232; }
    else { w = 550; h = 232; }
    if (!showEq && showPl) {
      // keep horizontal: player beside playlist, playlist stays full height
      $("waPl").style.height = "232px";
    } else {
      $("waPl").style.height = "";
    }
    desk.style.width = w + "px";
    desk.style.height = (showPl ? 232 : h) + "px";
    fit();
    syncEqButtons();
  }

  function fit() {
    var box = $("waScale");
    var desk = $("waDesk");
    var w = desk.offsetWidth || 550;
    var h = desk.offsetHeight || 232;
    // Double size (Rose, Dec 26 2026): draw the whole horizontal player, equalizer and playlist at 2x,
    // then shrink only as much as needed so it fits the screen width and height. Never stacks vertically.
    var base = 2;
    var availW = Math.max(200, window.innerWidth - 20);
    var availH = Math.max(120, window.innerHeight - 20);
    var scale = Math.min(base, availW / w, availH / h);
    // Phones (Rose, Dec 26 2026): keep the full doubled size and let people scroll sideways to see the rest.
    var phone = window.innerWidth <= 980 || (window.innerHeight <= 500 && window.innerWidth <= 1024);
    if (phone) scale = base;
    desk.style.transform = "scale(" + scale + ")";
    box.style.width = Math.round(w * scale) + "px";
    box.style.height = Math.round(h * scale) + "px";
  }

  function openPop() {
    $("waOverlay").hidden = false;
    $("waSongBtn").setAttribute("aria-expanded", "true");
    applyPanels();
    fit();
    if (!raf) drawViz();
    try { $("waClose").focus({ preventScroll: true }); } catch (_) { $("waClose").focus(); }
    // Phones show the doubled player wider than the screen: start at the left edge.
    $("waOverlay").scrollLeft = 0;
    $("waOverlay").scrollTop = 0;
  }
  function closePop() {
    $("waOverlay").hidden = true;
    $("waSongBtn").setAttribute("aria-expanded", "false");
    hideMenus();
  }

  function hideMenus() {
    document.querySelectorAll(".wa-menu").forEach(function (m) { m.hidden = true; });
  }

  function popupHtml() {
    return '' +
      '<div class="wa-overlay" id="waOverlay" hidden>' +
        '<div class="wa-scalebox" id="waScale">' +
          '<div class="wa-desk" id="waDesk" role="dialog" aria-modal="true" aria-label="Odyssey of Music song player">' +
            '<div class="wa-left" id="waLeft">' +
              '<section class="wa-win wa-main" id="waMain" aria-label="Player">' +
                '<div class="wa-title">ODYSSEY PLAYER' +
                  '<button type="button" class="wa-tb min" id="waShade" title="Shade" aria-label="Shade player">_</button>' +
                  '<button type="button" class="wa-tb close" id="waClose" title="Close" aria-label="Close song player">×</button>' +
                '</div>' +
                '<div class="wa-mainbody">' +
                  '<div class="wa-playstate" id="waPlayState" aria-hidden="true">■</div>' +
                  '<button type="button" class="wa-time" id="waTime" title="Toggle remaining time">0:00</button>' +
                  '<canvas class="wa-viz" id="waViz" width="76" height="18" aria-hidden="true"></canvas>' +
                  '<div class="wa-kbps"><span>128 kbps</span><span>44 kHz stereo</span></div>' +
                  '<div class="wa-marq" id="waMarq"><span id="waTitleText">Odyssey of Music</span></div>' +
                  '<div class="wa-seekwrap"><input class="wa-range" id="waSeek" type="range" min="0" max="1000" value="0" aria-label="Seek"></div>' +
                  '<div class="wa-volwrap"><input class="wa-range" id="waVol" type="range" min="0" max="1" step="0.01" value="0.9" aria-label="Volume"></div>' +
                  '<div class="wa-transport">' +
                    '<button type="button" class="wa-btn" id="waPrev" aria-label="Previous" title="Previous">⏮</button>' +
                    '<button type="button" class="wa-btn" id="waPlay" aria-label="Play" title="Play">▶</button>' +
                    '<button type="button" class="wa-btn" id="waPause" aria-label="Pause" title="Pause">❚❚</button>' +
                    '<button type="button" class="wa-btn" id="waStop" aria-label="Stop" title="Stop">■</button>' +
                    '<button type="button" class="wa-btn" id="waNext" aria-label="Next" title="Next">⏭</button>' +
                    '<button type="button" class="wa-btn" id="waEject" aria-label="Eject" title="Stop and return to start">⏏</button>' +
                  '</div>' +
                  '<div class="wa-toggles">' +
                    '<button type="button" class="wa-mini on" id="waEqToggle" aria-label="Show or hide equalizer" title="Equalizer">EQ</button>' +
                    '<button type="button" class="wa-mini on" id="waPlToggle" aria-label="Show or hide playlist" title="Playlist">PL</button>' +
                  '</div>' +
                  '<div class="wa-shufrep">' +
                    '<button type="button" class="wa-btn" id="waShuffle" aria-label="Shuffle" title="Shuffle">SHUF</button>' +
                    '<button type="button" class="wa-btn" id="waRepeat" aria-label="Repeat" title="Repeat">REP</button>' +
                  '</div>' +
                '</div>' +
              '</section>' +
              '<section class="wa-win wa-eq" id="waEq" aria-label="Equalizer">' +
                '<div class="wa-title">ODYSSEY EQUALIZER' +
                  '<button type="button" class="wa-tb close" id="waEqClose" title="Hide equalizer" aria-label="Hide equalizer">×</button>' +
                '</div>' +
                '<div class="wa-eqbody">' +
                  '<div class="wa-eqtop">' +
                    '<button type="button" class="wa-mini on" id="waEqOn" aria-pressed="true">ON</button>' +
                    '<button type="button" class="wa-mini" id="waEqAuto" aria-pressed="false">AUTO</button>' +
                    '<button type="button" class="wa-mini" id="waPresets" style="margin-left:auto">PRESETS</button>' +
                  '</div>' +
                  '<canvas class="wa-eqgraph" id="waEqGraph" width="113" height="16" aria-hidden="true"></canvas>' +
                  '<div class="wa-db"><span>+12</span><span>0</span><span>-12</span></div>' +
                  '<div class="wa-pre"><input id="waPre" type="range" min="-12" max="12" step="0.5" value="0" orient="vertical" aria-label="Preamp"><label>PRE</label></div>' +
                  '<div class="wa-bands" id="waBands"></div>' +
                  '<div class="wa-menu" id="waPresetMenu" hidden></div>' +
                '</div>' +
              '</section>' +
            '</div>' +
            '<section class="wa-win wa-pl" id="waPl" aria-label="Playlist">' +
              '<div class="wa-title">ODYSSEY PLAYLIST' +
                '<button type="button" class="wa-tb close" id="waPlClose" title="Hide playlist" aria-label="Hide playlist">×</button>' +
              '</div>' +
              '<div class="wa-pltools">' +
                '<input class="wa-search" id="waSearch" type="search" placeholder="Search title or #" aria-label="Search playlist by song title or number">' +
              '</div>' +
              '<div class="wa-listwrap">' +
                '<ol class="wa-list" id="waList"></ol>' +
                '<div class="wa-scrollbtns">' +
                  '<button type="button" id="waScrollUp" aria-label="Scroll playlist up">▲</button>' +
                  '<button type="button" id="waScrollDown" aria-label="Scroll playlist down">▼</button>' +
                '</div>' +
              '</div>' +
              '<div class="wa-plfoot">' +
                '<button type="button" class="wa-btn" id="waAdd" title="Restore removed songs">ADD</button>' +
                '<button type="button" class="wa-btn" id="waRem" title="Remove selected song">REM</button>' +
                '<button type="button" class="wa-btn" id="waSel" title="Select">SEL</button>' +
                '<button type="button" class="wa-btn" id="waMisc" title="Playlist options">MISC</button>' +
                '<span class="wa-total" id="waTotal">0:00/0:00</span>' +
                '<div class="wa-plmini">' +
                  '<button type="button" class="wa-btn" id="waPlPrev" aria-label="Previous">⏮</button>' +
                  '<button type="button" class="wa-btn" id="waPlPlay" aria-label="Play">▶</button>' +
                  '<button type="button" class="wa-btn" id="waPlPause" aria-label="Pause">❚❚</button>' +
                  '<button type="button" class="wa-btn" id="waPlNext" aria-label="Next">⏭</button>' +
                '</div>' +
              '</div>' +
              '<div class="wa-menu" id="waSelMenu" hidden></div>' +
              '<div class="wa-menu" id="waMiscMenu" hidden></div>' +
              '<span id="waCount" hidden></span>' +
            '</section>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<audio id="waAudio" preload="none"></audio>';
  }

  function placeButton() {
    if ($("waSongBtn")) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.id = "waSongBtn";
    btn.className = "oom-song-player-btn";
    btn.setAttribute("aria-haspopup", "dialog");
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = "Song Player";
    var controls = document.querySelector("#music .controls");
    if (controls) controls.appendChild(btn);
    else if (!document.body.classList.contains("oom-home")) document.body.appendChild(btn);
    btn.addEventListener("click", openPop);
  }

  function buildBands() {
    var wrap = $("waBands");
    BANDS.forEach(function (f, i) {
      var d = document.createElement("div");
      d.className = "wa-band";
      var label = f >= 1000 ? (f / 1000) + "K" : String(f);
      d.innerHTML = '<input type="range" min="-12" max="12" step="0.5" value="0" aria-label="Equalizer ' + label + '"><label>' + label + '</label>';
      var inp = d.querySelector("input");
      inp.dataset.band = String(i);
      inp.addEventListener("input", function () {
        gains[i] = +inp.value;
        applyEq();
      });
      wrap.appendChild(d);
    });
    var menu = $("waPresetMenu");
    Object.keys(PRESETS).forEach(function (name) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = name;
      b.addEventListener("click", function () {
        var p = PRESETS[name];
        preamp = p[0];
        $("waPre").value = String(preamp);
        gains = p.slice(1);
        wrap.querySelectorAll("input").forEach(function (inp, i) { inp.value = String(gains[i]); });
        eqOn = true;
        syncEqButtons();
        applyEq();
        menu.hidden = true;
      });
      menu.appendChild(b);
    });
    menu.style.right = "6px";
    menu.style.top = "20px";
  }

  function bind() {
    audio = $("waAudio");
    $("waClose").addEventListener("click", closePop);
    $("waOverlay").addEventListener("click", function (e) {
      if (e.target === $("waOverlay")) closePop();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !$("waOverlay").hidden) closePop();
    });
    $("waPlay").addEventListener("click", startPlay);
    $("waPause").addEventListener("click", pausePlay);
    $("waStop").addEventListener("click", stopPlay);
    $("waEject").addEventListener("click", stopPlay);
    $("waPrev").addEventListener("click", function () { step(-1); });
    $("waNext").addEventListener("click", function () { step(1); });
    $("waPlPrev").addEventListener("click", function () { step(-1); });
    $("waPlNext").addEventListener("click", function () { step(1); });
    $("waPlPlay").addEventListener("click", startPlay);
    $("waPlPause").addEventListener("click", pausePlay);
    $("waShuffle").addEventListener("click", function () { shuffle = !shuffle; syncEqButtons(); });
    $("waRepeat").addEventListener("click", function () { repeat = (repeat + 1) % 3; syncEqButtons(); });
    $("waSeek").addEventListener("input", function () {
      if (!isFinite(audio.duration) || audio.duration <= 0) return;
      audio.currentTime = (+$("waSeek").value / 1000) * audio.duration;
      updateTime();
    });
    $("waVol").addEventListener("input", function () { audio.volume = +$("waVol").value; });
    audio.volume = 0.9;
    $("waTime").addEventListener("click", function () { remainMode = !remainMode; updateTime(); });
    $("waEqToggle").addEventListener("click", function () { showEq = !showEq; applyPanels(); });
    $("waPlToggle").addEventListener("click", function () { showPl = !showPl; applyPanels(); });
    $("waEqClose").addEventListener("click", function () { showEq = false; applyPanels(); });
    $("waPlClose").addEventListener("click", function () { showPl = false; applyPanels(); });
    $("waEqOn").addEventListener("click", function () { eqOn = !eqOn; syncEqButtons(); applyEq(); });
    $("waEqAuto").addEventListener("click", function () { eqAuto = !eqAuto; if (eqAuto) eqOn = true; syncEqButtons(); applyEq(); });
    $("waPre").addEventListener("input", function () { preamp = +$("waPre").value; applyEq(); });
    $("waPresets").addEventListener("click", function (e) {
      e.stopPropagation();
      var m = $("waPresetMenu");
      var open = m.hidden;
      hideMenus();
      m.hidden = !open;
    });
    $("waSearch").addEventListener("input", renderList);
    $("waList").addEventListener("click", function (e) {
      var li = e.target.closest("li");
      if (!li || li.dataset.i == null) return;
      var ci = +li.dataset.i;
      selected = ci;
      loadSong(ci, true);
    });
    $("waList").addEventListener("dblclick", function (e) {
      var li = e.target.closest("li");
      if (!li || li.dataset.i == null) return;
      loadSong(+li.dataset.i, true);
    });
    $("waScrollUp").addEventListener("click", function () { $("waList").scrollTop -= 48; });
    $("waScrollDown").addEventListener("click", function () { $("waList").scrollTop += 48; });
    $("waAdd").addEventListener("click", function () {
      if (!removed.length) {
        playlist = catalog.map(function (_, i) { return i; });
      } else {
        removed.forEach(function (ci) { if (playlist.indexOf(ci) < 0) playlist.push(ci); });
        removed = [];
        playlist.sort(function (a, b) { return catalog[a].num - catalog[b].num; });
      }
      renderList();
    });
    $("waRem").addEventListener("click", function () {
      var ci = selected >= 0 ? selected : current;
      if (ci < 0) return;
      var at = playlist.indexOf(ci);
      if (at < 0) return;
      playlist.splice(at, 1);
      removed.push(ci);
      if (current === ci) stopPlay();
      selected = playlist.length ? playlist[Math.min(at, playlist.length - 1)] : -1;
      renderList();
    });
    function fillSel() {
      var m = $("waSelMenu");
      m.innerHTML = "";
      [["Select all", "all"], ["Select none", "none"], ["Invert selection", "inv"]].forEach(function (pair) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = pair[0];
        b.addEventListener("click", function () {
          var vis = visibleCatalogIndexes();
          if (pair[1] === "all") selected = vis.length ? vis[0] : -1;
          if (pair[1] === "none") selected = -1;
          if (pair[1] === "inv") selected = selected < 0 && vis.length ? vis[0] : -1;
          // mark all visible as selected visually if all
          renderList();
          if (pair[1] === "all") {
            $("waList").querySelectorAll("li[data-i]").forEach(function (li) { li.classList.add("sel"); });
          }
          m.hidden = true;
        });
        m.appendChild(b);
      });
      m.style.left = "4px";
      m.style.bottom = "24px";
    }
    function fillMisc() {
      var m = $("waMiscMenu");
      m.innerHTML = "";
      [["Sort by title", "title"], ["Sort by number", "num"], ["Reverse list", "rev"]].forEach(function (pair) {
        var b = document.createElement("button");
        b.type = "button";
        b.textContent = pair[0];
        b.addEventListener("click", function () {
          if (pair[1] === "title") playlist.sort(function (a, b) { return catalog[a].title.localeCompare(catalog[b].title, undefined, { sensitivity: "base" }); });
          if (pair[1] === "num") playlist.sort(function (a, b) { return catalog[a].num - catalog[b].num; });
          if (pair[1] === "rev") playlist.reverse();
          renderList();
          m.hidden = true;
        });
        m.appendChild(b);
      });
      m.style.left = "70px";
      m.style.bottom = "24px";
    }
    fillSel();
    fillMisc();
    $("waSel").addEventListener("click", function (e) {
      e.stopPropagation();
      var m = $("waSelMenu");
      var open = m.hidden;
      hideMenus();
      m.hidden = !open;
    });
    $("waMisc").addEventListener("click", function (e) {
      e.stopPropagation();
      var m = $("waMiscMenu");
      var open = m.hidden;
      hideMenus();
      m.hidden = !open;
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".wa-menu") && !e.target.closest("#waPresets") && !e.target.closest("#waSel") && !e.target.closest("#waMisc")) hideMenus();
    });
    $("waShade").addEventListener("click", function () {
      $("waMain").classList.toggle("wa-shaded");
    });
    ["timeupdate", "loadedmetadata", "durationchange", "seeked", "play", "pause"].forEach(function (ev) {
      audio.addEventListener(ev, updateTime);
    });
    audio.addEventListener("play", function () { pauseOthers(); });
    audio.addEventListener("ended", onEnded);
    window.addEventListener("hashchange", function () { if (wantsLinkedPlayer()) openPop(); });
    document.addEventListener("play", function (e) {
      var el = e.target;
      if (!el || el === audio) return;
      if (el.id === "oomLogo") return;
      if (el.tagName === "AUDIO" || el.tagName === "VIDEO") {
        if (!audio.paused) audio.pause();
      }
    }, true);
    window.addEventListener("resize", fit);
  }

  // Separate share link: /player/ sets window.__oomOpenSongPlayer; /?songplayer=1 or #songplayer also open the popup.
  function wantsLinkedPlayer() {
    if (window.__oomOpenSongPlayer) return true;
    if (/^\/player\/?$/.test(location.pathname)) return true;
    try { if (new URLSearchParams(location.search).get("songplayer") === "1") return true; } catch (_) {}
    return /^#songplayer$/i.test(location.hash);
  }

  function boot() {
    placeButton();
    var host = document.createElement("div");
    host.id = "waHost";
    host.innerHTML = popupHtml();
    document.body.appendChild(host);
    buildBands();
    bind();
    fetch("data/songs.json")
      .then(function (r) { return r.json(); })
      .then(function (songs) {
        buildCatalog(songs);
        renderList();
        drawEqCurve();
      })
      .catch(function () {
        $("waList").textContent = "Could not load songs.";
      });
    if (wantsLinkedPlayer()) openPop(); // opens the popup only; audio waits for Play
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
