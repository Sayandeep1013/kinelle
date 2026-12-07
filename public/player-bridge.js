/*
 * Kinelle player bridge.
 *
 * Injected at document start into EVERY frame by the Android app
 * (WebViewCompat.addDocumentStartJavaScript) and the desktop app (Tauri
 * initialization script for all frames). A web page cannot do this to a
 * cross-origin player, so in a plain browser this file is never run.
 *
 * In the app's own page it only announces itself. Inside player frames it
 * finds the <video>, reports its state to the app, and carries out the app's
 * commands: play, seek, speed, volume, subtitles, picture. Commands travel
 * down through every frame; state goes straight to the top window.
 */
(function () {
  'use strict';
  if (window.__kinelleBridgeLoaded) return;
  window.__kinelleBridgeLoaded = true;

  var NS = 'kinelle-bridge';
  var TOKEN = '__KINELLE_TOKEN__';
  var isTop = window === window.top;

  if (isTop) {
    // The app checks for this to know the controls can work
    window.__KINELLE_BRIDGE__ = { token: TOKEN, version: 1 };
    return;
  }

  var fid = Math.random().toString(36).slice(2, 10);
  var depth = 0;
  try {
    for (var w = window; w !== window.top && depth < 10; w = w.parent) depth++;
  } catch (e) {
    depth = 1;
  }

  // ---------- messaging ----------

  function send(msg) {
    msg.ns = NS;
    msg.token = TOKEN;
    msg.fid = fid;
    msg.depth = depth;
    try {
      msg.origin = location.origin;
    } catch (e) {
      msg.origin = '';
    }
    try {
      window.top.postMessage(msg, '*');
    } catch (e) {
      /* top went away */
    }
  }

  function relayDown(data) {
    for (var i = 0; i < window.frames.length; i++) {
      try {
        window.frames[i].postMessage(data, '*');
      } catch (e) {
        /* frame went away */
      }
    }
  }

  // ---------- finding the video ----------

  // Players built on web components keep the <video> in a shadow root;
  // record every root, open or closed, as it is made.
  var shadowRoots = [];
  try {
    var attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function () {
      var root = attach.apply(this, arguments);
      shadowRoots.push(root);
      return root;
    };
  } catch (e) {
    /* not patchable here */
  }

  var allCalls = 0;
  function allVideos() {
    // Now and then forget shadow roots whose host left the page for good
    if (++allCalls % 20 === 0 && shadowRoots.length > 50) {
      shadowRoots = shadowRoots.filter(function (r) { return r.host && r.host.isConnected; });
    }
    var list = Array.prototype.slice.call(document.getElementsByTagName('video'));
    for (var i = 0; i < shadowRoots.length; i++) {
      try {
        var found = shadowRoots[i].querySelectorAll('video');
        for (var j = 0; j < found.length; j++) list.push(found[j]);
      } catch (e) {
        /* root detached */
      }
    }
    return list;
  }

  function score(v) {
    var r = v.getBoundingClientRect();
    var area = Math.max(0, r.width) * Math.max(0, r.height);
    var d = isFinite(v.duration) ? v.duration : 0;
    return (v.readyState > 0 ? 2 : 0) + (d > 120 ? 6 : d > 0 ? 1 : 0) + area / 1e6;
  }

  var current = null;

  function best() {
    var vids = allVideos();
    var top = null;
    var topScore = -1;
    for (var i = 0; i < vids.length; i++) {
      var s = score(vids[i]);
      if (s > topScore) {
        topScore = s;
        top = vids[i];
      }
    }
    if (top && top !== current) {
      current = top;
      watch(top);
      applyPicture();
      subShown = '';
    }
    return current && current.isConnected ? current : top;
  }

  // ---------- settings the app has asked for ----------

  var cfg = { keys: false };
  var picture = { fit: '', zoom: 1, brightness: 1, contrast: 1, saturate: 1, hue: 0 };
  var cueStyle = null;
  var subDelay = 0;
  var loop = null;
  var probeMuted = false;
  var audio = null;
  var wantedRate = 0;

  function applyPicture() {
    var v = current;
    if (!v) return;
    var f = [];
    if (picture.brightness !== 1) f.push('brightness(' + picture.brightness + ')');
    if (picture.contrast !== 1) f.push('contrast(' + picture.contrast + ')');
    if (picture.saturate !== 1) f.push('saturate(' + picture.saturate + ')');
    if (picture.hue) f.push('hue-rotate(' + picture.hue + 'deg)');
    v.style.setProperty('filter', f.join(' ') || 'none', 'important');
    if (picture.fit) v.style.setProperty('object-fit', picture.fit, 'important');
    else v.style.removeProperty('object-fit');
    if (picture.zoom !== 1) v.style.setProperty('transform', 'scale(' + picture.zoom + ')', 'important');
    else v.style.removeProperty('transform');
  }

  // ---------- subtitles, drawn by the bridge ----------
  //
  // Players keep their own say over the video's text tracks (Videasy turns
  // off any track the moment another script turns it on), so the bridge
  // draws the chosen subtitles itself, in an overlay over the video. The
  // cues come from one of the player's tracks (kept "hidden" so they load)
  // or from a file the viewer loaded. Delay, size, colour and position then
  // work the same on every server.

  var sub = null; // { kind: 'track', index, cues } | { kind: 'file', cues: [[s, e, text]], label }
  // The viewer chose "Off": the player's own captions go too (its controls,
  // where it could be switched off, are hidden)
  var captionsOff = false;
  var subBox = null;
  var subShown = '';

  function subTrack(v) {
    if (!sub || sub.kind !== 'track' || !v.textTracks) return null;
    return v.textTracks[sub.index] || null;
  }

  // Keep the chosen track loading; players that switch it off get it back
  // (at most a few times a second, so a player that insists can't loop us)
  var lastKeep = 0;
  function keepTrackLoaded(v) {
    var tr = subTrack(v);
    if (!tr || tr.mode !== 'disabled') return;
    var now = Date.now();
    if (now - lastKeep < 300) return;
    lastKeep = now;
    try {
      tr.mode = 'hidden';
    } catch (e) {
      /* read-only */
    }
  }

  // Cues of the chosen track, copied as they load: players may switch the
  // track off again, and a switched-off track has no cues to read
  function copyCues(v) {
    var tr = subTrack(v);
    var list = tr && tr.cues;
    if (!list || list.length <= sub.cues.length) return;
    var out = [];
    for (var j = 0; j < list.length; j++) out.push([list[j].startTime, list[j].endTime, list[j].text || '']);
    out.sort(function (x, y) { return x[0] - y[0]; });
    sub.cues = out;
  }

  function activeText(v) {
    if (!sub) return '';
    if (sub.kind === 'track') copyCues(v);
    var t = v.currentTime - subDelay;
    var cues = sub.cues;
    var lines = [];
    var lo = 0;
    var hi = cues.length - 1;
    // last cue starting at or before t
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (cues[mid][0] <= t) lo = mid + 1;
      else hi = mid - 1;
    }
    for (var i = Math.max(0, hi - 4); i <= hi; i++) {
      if (cues[i][0] <= t && t < cues[i][1]) lines.push(cues[i][2]);
    }
    return lines.join('\n').replace(/<[^>]+>/g, '');
  }

  // While the bridge draws subtitles, hide the player's own caption layer
  var HIDE_CAPTIONS =
    '.vjs-text-track-display,.jw-captions,.plyr__captions,.art-subtitle,.dplayer-subtitle,.shaka-text-container,' +
    'media-captions,[data-media-captions],.vds-captions,[class*="_captions_"],[class^="captions"],[class*=" captions"]' +
    '{visibility:hidden !important}video::cue{opacity:0 !important}';
  var hideStyle = null;
  function hidePlayerCaptions(on) {
    if (on && !hideStyle) {
      hideStyle = document.createElement('style');
      hideStyle.setAttribute('data-kinelle-hide-captions', '');
      hideStyle.textContent = HIDE_CAPTIONS;
      (document.head || document.documentElement).appendChild(hideStyle);
    } else if (!on && hideStyle) {
      hideStyle.remove();
      hideStyle = null;
    }
  }

  function ensureSubBox() {
    var host = document.fullscreenElement || document.webkitFullscreenElement || document.body;
    if (!host) return null;
    if (!subBox) {
      subBox = document.createElement('div');
      subBox.setAttribute('data-kinelle-subs', '');
      subBox.style.cssText = 'position:fixed;left:0;top:0;width:0;pointer-events:none;z-index:2147483647;text-align:center;display:none;';
    }
    if (subBox.parentNode !== host) host.appendChild(subBox);
    return subBox;
  }

  function renderSubs() {
    var v = current;
    var text = v && sub ? activeText(v) : '';
    if (!text) {
      if (subBox && subBox.style.display !== 'none') subBox.style.display = 'none';
      subShown = '';
      return;
    }
    var box = ensureSubBox();
    if (!box) return;
    var r = v.getBoundingClientRect();
    var st = cueStyle || { size: 100, color: '#FFFFFF', bg: 0.5, line: 88 };
    var px = Math.max(13, r.height * 0.052) * (st.size / 100);
    box.style.left = r.left + 'px';
    box.style.width = r.width + 'px';
    // Above the app's controls while they show (cfg.subLift, in this frame's px)
    var bottom = Math.min(r.top + (r.height * st.line) / 100, window.innerHeight - (Number(cfg.subLift) || 0) - 8);
    box.style.top = bottom + 'px';
    box.style.transform = 'translateY(-100%)';
    box.style.display = 'block';
    var key = text + '|' + px + '|' + st.color + '|' + st.bg;
    if (key === subShown) return;
    subShown = key;
    box.textContent = '';
    var span = document.createElement('span');
    span.textContent = text;
    span.style.cssText =
      'display:inline;white-space:pre-line;font:600 ' + px.toFixed(1) + 'px/1.3 Inter,Roboto,Arial,sans-serif;color:' + st.color +
      ';background:rgba(0,0,0,' + st.bg + ');padding:0.08em 0.35em;-webkit-box-decoration-break:clone;box-decoration-break:clone;' +
      'text-shadow:0 0 3px #000,0 1px 2px #000;';
    box.appendChild(span);
  }

  setInterval(function () {
    if (!sub) return;
    if (current) keepTrackLoaded(current);
    renderSubs();
  }, 150);

  // Volume above 100% needs Web Audio. Only safe for video the frame itself
  // fetched (blob: from HLS/DASH players), and once the frame has been used,
  // otherwise the audio context starts suspended and the sound would stop.
  function canBoost(v) {
    var src = v.currentSrc || v.src || '';
    var active = !navigator.userActivation || navigator.userActivation.hasBeenActive;
    return active && (src.indexOf('blob:') === 0 || src.indexOf(location.origin) === 0);
  }

  function setVolume(v, level) {
    level = Math.max(0, Math.min(2, level));
    if (level > 1 && !audio && canBoost(v)) {
      try {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        var ctx = new Ctx();
        var src = ctx.createMediaElementSource(v);
        var gain = ctx.createGain();
        src.connect(gain);
        gain.connect(ctx.destination);
        audio = { ctx: ctx, gain: gain, video: v };
        ctx.resume();
      } catch (e) {
        audio = null;
      }
    }
    if (audio && audio.video === v) {
      v.volume = Math.min(1, level);
      audio.gain.gain.value = level > 1 ? level : 1;
    } else {
      v.volume = Math.min(1, level);
    }
    if (level > 0 && v.muted && !probeMuted) v.muted = false;
  }

  function volumeOf(v) {
    if (audio && audio.video === v && audio.gain.gain.value > 1) return audio.gain.gain.value;
    return v.volume;
  }

  // ---------- one set of controls: the app's ----------
  //
  // Once the app shows its own controls, the player's are hidden: every
  // element stacked over the video (control bars, big play buttons, spinners,
  // title overlays) gets visibility:hidden, again as the player redraws.
  // Turned off, everything comes back as it was.

  var hideNative = false;
  var hiddenEls = [];

  // A page that only wraps the player (Viduki's multi-embed page, with its
  // server picker over the frame) has no <video> of its own. Its bridge learns
  // from below which of its frames holds the video, and hides what covers that.
  var playerFrame = null;
  var playerFrameSeen = 0;

  function frameOf(win) {
    var list = document.getElementsByTagName('iframe');
    for (var i = 0; i < list.length; i++) {
      try {
        if (list[i].contentWindow === win) return list[i];
      } catch (e) {
        /* frame went away */
      }
    }
    return null;
  }

  function tellParent() {
    try {
      window.parent.postMessage({ ns: NS, token: TOKEN, t: 'below' }, '*');
    } catch (e) {
      /* parent went away */
    }
  }

  // What the app's controls stand in for: this frame's video, or the frame
  // a video plays in below
  function target() {
    if (current && current.isConnected) return current;
    if (playerFrame && playerFrame.isConnected && Date.now() - playerFrameSeen < 5000) return playerFrame;
    return null;
  }

  // An element's painted box. Players put their controls in a wrapper of zero
  // height whose children overflow it (Vidfast), so such a box counts as the
  // union of its children's
  function boxOf(el, depth) {
    var r = el.getBoundingClientRect();
    if ((r.width >= 1 && r.height >= 1) || depth > 3) return r;
    var u = null;
    for (var i = 0; i < el.children.length && i < 60; i++) {
      var k = boxOf(el.children[i], depth + 1);
      if (k.width < 1 || k.height < 1) continue;
      if (!u) u = { left: k.left, top: k.top, right: k.right, bottom: k.bottom };
      else {
        u.left = Math.min(u.left, k.left);
        u.top = Math.min(u.top, k.top);
        u.right = Math.max(u.right, k.right);
        u.bottom = Math.max(u.bottom, k.bottom);
      }
    }
    if (!u) return r;
    u.width = u.right - u.left;
    u.height = u.bottom - u.top;
    return u;
  }

  function overlapShare(a, b) {
    var w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w <= 0 || h <= 0) return 0;
    // Share of the smaller box: catches full-player layers (bigger than a
    // letterboxed video) and small buttons over it alike
    return (w * h) / Math.max(1, Math.min(a.width * a.height, b.width * b.height));
  }

  function hideOverlays() {
    var v = target();
    if (current && current.isConnected) tellParent();
    if (!hideNative || !v) return;
    if (v === current) {
      try {
        if (v.__kinelleControls === undefined) v.__kinelleControls = v.controls;
        v.controls = false;
      } catch (e) {
        /* read-only */
      }
    }
    var vr = v.getBoundingClientRect();
    if (vr.width < 60 || vr.height < 40) return;
    // A video as wide as its frame is the frame's player, letterboxed or not:
    // the whole frame counts, so a title drawn in the band above the picture
    // (Vidsrc, phone portrait) goes too
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    if (vr.width >= vw * 0.9) vr = { left: 0, top: 0, right: vw, bottom: vh, width: vw, height: vh };
    var node = v;
    for (var guard = 0; node && guard < 30; guard++) {
      var parent = node.parentElement;
      if (!parent) {
        var root = node.getRootNode && node.getRootNode();
        parent = root && root.host ? root.host : null;
        if (!parent) break;
        node = parent;
        continue;
      }
      if (parent === document.documentElement) break;
      var kids = parent.children;
      for (var i = 0; i < kids.length; i++) {
        var c = kids[i];
        if (c === node || c === subBox || c.contains(v) || /^(STYLE|SCRIPT|LINK|META|TEMPLATE)$/.test(c.tagName)) continue;
        // The player's own subtitle layer stays, unless the bridge draws subtitles
        // or the viewer turned subtitles off
        if (!sub && !captionsOff && isCaptionLayer(c)) continue;
        if (c.getAttribute('data-kinelle-hidden') !== null) continue;
        var r = boxOf(c, 0);
        if (r.width < 1 || r.height < 1) continue;
        if (overlapShare(r, vr) < 0.6) continue;
        // Opacity too: a child that sets visibility:visible itself would
        // otherwise show through its hidden parent
        c.setAttribute(
          'data-kinelle-hidden',
          JSON.stringify([
            c.style.getPropertyValue('visibility'),
            c.style.getPropertyPriority('visibility'),
            c.style.getPropertyValue('opacity'),
            c.style.getPropertyPriority('opacity'),
          ]),
        );
        c.style.setProperty('visibility', 'hidden', 'important');
        c.style.setProperty('opacity', '0', 'important');
        hiddenEls.push(c);
      }
      node = parent;
    }
  }

  var CAPTION_LAYER = /(^|[\s_-])(captions?|subtitles?|text-track|cue)([\s_-]|$)|jw-captions|plyr__captions|vjs-text-track|shaka-text|art-subtitle|dplayer-subtitle|vds-captions/i;
  function isCaptionLayer(el) {
    var name = el.tagName === 'MEDIA-CAPTIONS' ? 'captions' : String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '');
    return CAPTION_LAYER.test(name) || el.hasAttribute('data-media-captions');
  }

  function showOverlays() {
    var v = current;
    if (v && v.__kinelleControls !== undefined) {
      try {
        v.controls = v.__kinelleControls;
      } catch (e) {
        /* read-only */
      }
      v.__kinelleControls = undefined;
    }
    for (var i = 0; i < hiddenEls.length; i++) {
      var c = hiddenEls[i];
      var was = ['', '', '', ''];
      try {
        was = JSON.parse(c.getAttribute('data-kinelle-hidden')) || was;
      } catch (e) {
        /* attribute changed by the player */
      }
      if (was[0]) c.style.setProperty('visibility', was[0], was[1]);
      else c.style.removeProperty('visibility');
      if (was[2]) c.style.setProperty('opacity', was[2], was[3]);
      else c.style.removeProperty('opacity');
      c.removeAttribute('data-kinelle-hidden');
    }
    hiddenEls = [];
  }

  function setHideNative(on) {
    if (on === hideNative) return;
    hideNative = on;
    if (on) hideOverlays();
    else showOverlays();
  }

  setInterval(hideOverlays, 1000);

  // ---------- picture quality, from the stream's playlist ----------
  //
  // HLS players fetch a master playlist listing every rendition. The bridge
  // reads it (the app's quality menu) and, when the viewer picked a height,
  // hands the player a copy listing only that rendition. Switching reloads
  // the player, which then starts at that quality.

  var QKEY = 'kinelle-quality';
  var qualities = [];

  function wantedHeight() {
    try {
      return Number(localStorage.getItem(QKEY)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function rewriteMaster(text) {
    if (typeof text !== 'string' || text.indexOf('#EXTM3U') < 0 || text.indexOf('#EXT-X-STREAM-INF') < 0) return text;
    var lines = text.split(/\r?\n/);
    var keep = [];
    var variants = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.indexOf('#EXT-X-STREAM-INF') === 0) {
        var j = i + 1;
        while (j < lines.length && (lines[j].trim() === '' || lines[j].charAt(0) === '#')) j++;
        var res = line.match(/RESOLUTION=(\d+)x(\d+)/i);
        variants.push({ inf: line, uri: lines[j] || '', h: res ? Number(res[2]) : 0 });
        i = j;
      } else {
        keep.push(line);
      }
    }
    var heights = [];
    for (var k = 0; k < variants.length; k++) if (variants[k].h && heights.indexOf(variants[k].h) < 0) heights.push(variants[k].h);
    heights.sort(function (a, b) { return b - a; });
    if (heights.length) {
      qualities = heights;
      lastReport = '';
    }
    var want = wantedHeight();
    if (!want || heights.length < 2) return text;
    // The tallest at or under the wish, else the smallest there is
    var pick = 0;
    for (var m = 0; m < heights.length; m++) if (heights[m] <= want) { pick = heights[m]; break; }
    if (!pick) pick = heights[heights.length - 1];
    var out = keep.slice();
    for (var n = 0; n < variants.length; n++) if (variants[n].h === pick) out.push(variants[n].inf, variants[n].uri);
    return out.join('\n');
  }

  try {
    var xhrText = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText');
    var xhrResponse = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'response');
    var xhrSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function () {
      var xhr = this;
      var cache = null;
      var rewritten = function (raw) {
        if (xhr.readyState !== 4) return raw;
        if (cache === null || cache.raw !== raw) cache = { raw: raw, out: rewriteMaster(raw) };
        return cache.out;
      };
      try {
        Object.defineProperty(xhr, 'responseText', {
          configurable: true,
          get: function () { return rewritten(xhrText.get.call(xhr)); },
        });
        Object.defineProperty(xhr, 'response', {
          configurable: true,
          get: function () {
            var r = xhrResponse.get.call(xhr);
            return typeof r === 'string' ? rewritten(r) : r;
          },
        });
      } catch (e) {
        /* leave this request alone */
      }
      return xhrSend.apply(this, arguments);
    };
  } catch (e) {
    /* no XHR here */
  }

  try {
    var realFetch = window.fetch;
    if (realFetch) {
      window.fetch = function () {
        return realFetch.apply(this, arguments).then(function (res) {
          try {
            // Only playlists: proxies often put "m3u8" in every segment's URL
            var type = res.headers.get('content-type') || '';
            var pathname = '';
            try {
              pathname = new URL(res.url).pathname;
            } catch (e) {
              pathname = '';
            }
            if (/video\/|audio\/|mp2t|octet-stream|image\//i.test(type)) return res;
            if (!/mpegurl/i.test(type) && !/\.m3u8$/i.test(pathname)) return res;
            return res.clone().text().then(function (t) {
              var out = rewriteMaster(t);
              if (out === t) return res;
              var copy = new Response(out, { status: res.status, statusText: res.statusText, headers: res.headers });
              try {
                Object.defineProperty(copy, 'url', { value: res.url });
              } catch (e) {
                /* url stays empty */
              }
              return copy;
            });
          } catch (e) {
            return res;
          }
        });
      };
    }
  } catch (e) {
    /* no fetch here */
  }

  // ---------- reporting ----------

  var watched = typeof WeakSet === 'function' ? new WeakSet() : null;
  var EVENTS = ['play', 'pause', 'ratechange', 'volumechange', 'loadedmetadata', 'durationchange', 'seeked', 'playing', 'waiting', 'ended', 'emptied'];

  function watch(v) {
    if (!watched || watched.has(v)) return;
    watched.add(v);
    for (var i = 0; i < EVENTS.length; i++) {
      v.addEventListener(EVENTS[i], onVideoEvent, true);
    }
    v.addEventListener('timeupdate', onTime, true);
    if (v.textTracks && v.textTracks.addEventListener) {
      v.textTracks.addEventListener('addtrack', function () {
        report();
      });
      v.textTracks.addEventListener('change', function () {
        keepTrackLoaded(v);
      });
    }
  }

  function onVideoEvent(e) {
    var v = e.target;
    if (v !== current) return;
    // Some players reset the speed when a new source loads
    if ((e.type === 'loadedmetadata' || e.type === 'playing') && wantedRate && v.playbackRate !== wantedRate) {
      v.playbackRate = wantedRate;
    }
    if (e.type === 'ended' && v.duration > 120) send({ t: 'event', name: 'ended' });
    if (e.type === 'playing' && v.duration > 120) send({ t: 'event', name: 'playing' });
    report();
  }

  function onTime(e) {
    var v = e.target;
    if (v !== current || !loop) return;
    if (v.currentTime >= loop.b || v.currentTime < loop.a - 0.5) v.currentTime = loop.a;
  }

  function tracksOf(v) {
    var out = [];
    if (!v.textTracks) return out;
    for (var i = 0; i < v.textTracks.length; i++) {
      var tr = v.textTracks[i];
      if (tr.kind !== 'subtitles' && tr.kind !== 'captions') continue;
      var chosen = !!sub && sub.kind === 'track' && sub.index === i;
      out.push({ i: i, label: tr.label || '', lang: tr.language || '', mode: chosen ? 'showing' : 'disabled', ours: false });
    }
    return out;
  }

  function bufferedEnd(v) {
    try {
      for (var i = v.buffered.length - 1; i >= 0; i--) {
        if (v.buffered.start(i) <= v.currentTime + 1) return v.buffered.end(i);
      }
    } catch (e) {
      /* no ranges */
    }
    return 0;
  }

  var lastReport = '';
  function report() {
    var v = best();
    if (!v) return;
    var d = isFinite(v.duration) ? v.duration : 0;
    var state = {
      paused: v.paused,
      ended: v.ended,
      time: v.currentTime || 0,
      duration: d,
      buffered: bufferedEnd(v),
      rate: v.playbackRate,
      volume: volumeOf(v),
      muted: v.muted && !probeMuted,
      ready: v.readyState,
      waiting: v.readyState < 3 && !v.paused,
      width: v.videoWidth,
      height: v.videoHeight,
      tracks: tracksOf(v),
      // -1 none, -2 a loaded file, else the track index
      sub: !sub ? (captionsOff ? -1 : -3) : sub.kind === 'file' ? -2 : sub.index,
      subLabel: sub && sub.kind === 'file' ? sub.label : '',
      boost: canBoost(v),
      loop: loop,
      area: Math.round(v.getBoundingClientRect().width * v.getBoundingClientRect().height),
      qualities: qualities,
      quality: wantedHeight(),
      hidingControls: hideNative,
    };
    var key = JSON.stringify(state);
    if (key === lastReport) return;
    lastReport = key;
    send({ t: 'state', v: state });
  }

  setInterval(report, 500);
  // A heartbeat, so the app can tell a player frame that went away from a paused one
  setInterval(function () {
    if (current) {
      lastReport = '';
      report();
    }
  }, 3000);
  window.addEventListener('pagehide', function () {
    send({ t: 'bye' });
  });

  // ---------- "does this page have the title?" ----------

  var NOT_FOUND = /(not\s+found|no\s+(sources?|streams?|links?|servers?|results?|video)\s+(were\s+)?(found|available)|(media|video|movie|episode|content|title|file)\s+(is\s+)?(not\s+available|unavailable|not\s+exist|does\s+not\s+exist|has\s+been\s+removed)|couldn'?t\s+find|could\s+not\s+find|unable\s+to\s+(find|load)|we\s+couldn'?t|coming\s+soon|error\s+404|404\s*[-:|]|page\s+not\s+found)/i;

  function pageReport() {
    var status = 0;
    try {
      var nav = performance.getEntriesByType('navigation')[0];
      status = (nav && nav.responseStatus) || 0;
    } catch (e) {
      /* old engine */
    }
    var text = '';
    try {
      text = ((document.body && document.body.innerText) || '').slice(0, 3000);
    } catch (e) {
      /* no body */
    }
    var hasVideo = allVideos().length > 0;
    send({
      t: 'page',
      status: status,
      notFound: !hasVideo && NOT_FOUND.test(text) && text.length < 2000,
      textLength: text.length,
      hasVideo: hasVideo,
      title: (document.title || '').slice(0, 120),
      snippet: text.slice(0, 160).replace(/\s+/g, ' '),
    });
  }

  function onReady() {
    pageReport();
    setTimeout(pageReport, 2500);
    setTimeout(pageReport, 6000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
  else onReady();

  // ---------- starting a player that waits for a click (server scan) ----------

  var PLAY_SELECTORS = [
    '.vjs-big-play-button', '.jw-display-icon-display', '.jw-icon-display', '.jw-display-icon-container',
    '.plyr__control--overlaid', '.art-state', '.dplayer-mobile-play', '.mejs__overlay-button', '.fp-play',
    '.shaka-play-button', 'media-play-button', '.vds-play-button', '[data-media-play-button]',
    '#pl_but', '.play-button', '.playButton', '.play-btn', '.btn-play', '#play-button', '#playbtn',
    'button[aria-label="Play"]', 'button[aria-label="play"]', '[title="Play"]', 'button.play',
  ];

  function visible(el) {
    var r = el.getBoundingClientRect();
    return r.width > 8 && r.height > 8 && getComputedStyle(el).visibility !== 'hidden';
  }

  function probe() {
    var v = best();
    if (v && (v.currentSrc || v.src || v.querySelector('source'))) {
      if (v.paused) {
        probeMuted = true;
        v.muted = true;
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      }
      return 'played';
    }
    for (var i = 0; i < PLAY_SELECTORS.length; i++) {
      var el = null;
      try {
        el = document.querySelector(PLAY_SELECTORS[i]);
      } catch (e) {
        el = null;
      }
      if (el && visible(el)) {
        el.click();
        return 'clicked';
      }
    }
    return 'none';
  }

  // ---------- commands ----------

  function run(cmd, arg) {
    var v = best();
    if (cmd === 'probe') return probe();
    if (!v) return 'no-video';
    switch (cmd) {
      case 'found':
        // The scan found this player: undo the muted probe and carry on
        if (probeMuted) {
          probeMuted = false;
          v.muted = false;
        }
        if (arg && arg.startAt > 0 && v.currentTime < 5 && v.duration > arg.startAt) v.currentTime = arg.startAt;
        if (arg && arg.pause) v.pause();
        else if (v.paused) {
          var pp = v.play();
          if (pp && pp.catch) pp.catch(function () {});
        }
        break;
      case 'play':
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
        break;
      case 'pause':
        v.pause();
        break;
      case 'toggle':
        if (v.paused) run('play');
        else v.pause();
        break;
      case 'seek':
        v.currentTime = Math.max(0, Math.min(v.duration || Infinity, Number(arg) || 0));
        break;
      case 'seekBy':
        v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + (Number(arg) || 0)));
        break;
      case 'frame':
        v.pause();
        v.currentTime = Math.max(0, v.currentTime + (Number(arg) || 1) / 24);
        break;
      case 'rate':
        wantedRate = Math.max(0.1, Math.min(4, Number(arg) || 1));
        v.playbackRate = wantedRate;
        break;
      case 'volume':
        setVolume(v, Number(arg));
        break;
      case 'mute':
        probeMuted = false;
        v.muted = !!arg;
        break;
      case 'track':
        // -1 off (the player's own too), -3 back to the player's own captions
        captionsOff = arg === -1;
        if (typeof arg !== 'number' || arg < 0 || !v.textTracks[arg]) {
          sub = null;
          if (!captionsOff) showOverlays();
        } else {
          sub = { kind: 'track', index: arg, cues: [] };
          try {
            if (v.textTracks[arg].mode === 'disabled') v.textTracks[arg].mode = 'hidden';
          } catch (e) {
            /* read-only */
          }
        }
        hidePlayerCaptions(!!sub || captionsOff);
        subShown = '';
        renderSubs();
        break;
      case 'addTrack':
        captionsOff = false;
        sub = { kind: 'file', cues: (arg.cues || []).slice().sort(function (x, y) { return x[0] - y[0]; }), label: arg.label || 'Loaded file' };
        hidePlayerCaptions(true);
        subShown = '';
        renderSubs();
        break;
      case 'subDelay':
        subDelay = Number(arg) || 0;
        subShown = '';
        renderSubs();
        break;
      case 'subStyle':
        cueStyle = arg;
        subShown = '';
        renderSubs();
        break;
      case 'picture':
        for (var key in arg) if (Object.prototype.hasOwnProperty.call(arg, key)) picture[key] = arg[key];
        applyPicture();
        break;
      case 'unprobe':
        // The viewer settled on this player: give the sound back
        if (probeMuted) {
          probeMuted = false;
          v.muted = false;
        }
        break;
      case 'quality':
        try {
          if (Number(arg) > 0) localStorage.setItem(QKEY, String(Number(arg)));
          else localStorage.removeItem(QKEY);
        } catch (e) {
          /* storage off: the next load plays at the player's own choice */
        }
        break;
      case 'loop':
        loop = arg && arg.b > arg.a ? { a: arg.a, b: arg.b } : null;
        break;
      default:
        return 'unknown';
    }
    lastReport = '';
    report();
    return 'ok';
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.ns !== NS || d.token !== TOKEN) return;
    if (d.t === 'below') {
      // A frame of ours has the video (in it or further down): pass it up
      var el = frameOf(e.source);
      if (!el) return;
      playerFrame = el;
      playerFrameSeen = Date.now();
      tellParent();
      return;
    }
    if (d.t !== 'cmd' && d.t !== 'config') return;
    // Only from above: the app, or a frame relaying for it
    if (e.source !== window.parent) return;
    relayDown(d);
    if (d.t === 'config') {
      for (var key in d.cfg) if (Object.prototype.hasOwnProperty.call(d.cfg, key)) cfg[key] = d.cfg[key];
      if ('hideNative' in d.cfg) setHideNative(!!d.cfg.hideNative && !!(best() || target()));
      if ('subLift' in d.cfg) subShown = '';
      // The app's quality choice, for the next time this player loads
      if ('quality' in d.cfg) {
        try {
          if (Number(d.cfg.quality) > 0) localStorage.setItem(QKEY, String(Number(d.cfg.quality)));
          else localStorage.removeItem(QKEY);
        } catch (e) {
          /* storage off */
        }
      }
      return;
    }
    if (d.fid !== '*' && d.fid !== fid) return;
    if (d.cmd !== 'probe' && !best()) return;
    var out;
    try {
      out = run(d.cmd, d.arg);
    } catch (err) {
      out = 'error: ' + (err && err.message);
    }
    if (d.id) send({ t: 'result', id: d.id, cmd: d.cmd, out: out });
  });

  // ---------- keys and activity, for the app's controls ----------

  var KEYS = /^( |k|j|l|m|f|n|p|v|e|g|h|Escape|\[|\]|=|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|MediaPlayPause|MediaTrackNext|MediaTrackPrevious|MediaFastForward|MediaRewind)$/;

  window.addEventListener(
    'keydown',
    function (e) {
      if (!cfg.keys || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      var tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      var key = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!KEYS.test(key) || !best()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      send({ t: 'key', key: key, shift: e.shiftKey, alt: e.altKey });
    },
    true,
  );

  var lastActivity = 0;
  function activity(press) {
    var now = Date.now();
    if (!press && now - lastActivity < 400) return;
    lastActivity = now;
    send({ t: 'activity', press: !!press });
  }
  window.addEventListener('pointermove', function () { activity(false); }, true);
  window.addEventListener('pointerdown', function () { activity(true); }, true);
  window.addEventListener('touchstart', function () { activity(true); }, { capture: true, passive: true });

  send({ t: 'hello' });
})();
