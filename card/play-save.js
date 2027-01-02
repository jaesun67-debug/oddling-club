/* ============================================================
   Oddling 4버튼 놀이판 — 저장 (📸 사진 PNG · 🎬 동영상 7초)
   — 기존 /card/ 엔진의 저장 로직 그대로 이식:
       1순위 MediaRecorder 네이티브 MP4(H.264+AAC) → 실시간 7초 녹화
       2순위 WebCodecs VideoEncoder(H.264)+AudioEncoder(AAC)+로컬 mp4-muxer → 결정적 84프레임
       3순위 구형 브라우저용 WebM(MediaRecorder)
     + 오르골 멜로디(Web Audio 합성) · 전부 기기 안에서 · 외부 요청 0 · 0원
   ============================================================ */
(function () {
  'use strict';
  var PB = window.PB;
  if (!PB) { console.error('[play-save] PB missing'); return; }

  var EXPORT_W = PB.EXPORT_W, EXPORT_H = PB.EXPORT_H;
  var FPS = 12, VIDEO_MS = 7000;
  var VIDEO_W = 720, VIDEO_H = 540;
  var VIDEO_BITRATE = 1200000, AUDIO_BITRATE = 96000;
  var MP4_WC_W = VIDEO_W, MP4_WC_H = VIDEO_H;
  var MP4_REC_W = VIDEO_W, MP4_REC_H = VIDEO_H;
  var WEBM_W = VIDEO_W, WEBM_H = VIDEO_H;

  var busy = { photo: false };
  var videoInfo = {
    active: false, mode: '', engine: '', mime: '', ext: '', chunks: [], rec: null,
    startAt: 0, recT0: 0, timer: null, raf: null, progress: 0, elapsed: 0,
    count: 0, lastBlobSize: 0, lastFileName: '', lastEngine: '', lastMime: '', lastExt: '',
    lastDurationMs: 0, lastBlob: null
  };

  // 20270102r · 🌍 5개국어 — 저장 상태·토스트 문구는 i18n.js 사전(window.OC_I18N)에서 (없으면 키 그대로)
  function T(k, v) { return (window.OC_I18N && window.OC_I18N.t) ? window.OC_I18N.t(k, v) : k; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sleepMs(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function fmtT(s) { return s.toFixed(1); }

  // ============================================================
  // 오르골 (Web Audio API 합성 — 영상에 자동 믹스) — 기존 app.js 블록 그대로
  // ============================================================
  var NOTE_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteFreq(name) {
    var m = /^([A-G])([b#]?)(-?\d)$/.exec(name);
    var semi = NOTE_SEMI[m[1]] + (m[2] === 'b' ? -1 : (m[2] === '#' ? 1 : 0));
    var midi = 12 * (parseInt(m[3], 10) + 1) + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  var MELODIES = {
    cheer: { beat: 0.30, notes: [
      ['C5', .5], ['E5', .5], ['G5', .5], ['C6', .5], ['G5', .5], ['E5', .5], ['G5', 1],
      ['A4', .5], ['C5', .5], ['F5', .5], ['A5', .5], ['F5', .5], ['A5', .5], ['C6', 1],
      ['G4', .5], ['B4', .5], ['D5', .5], ['G5', .5], ['D5', .5], ['G5', .5], ['B5', 1],
      ['C6', .5], ['E5', .5], ['G5', .5], ['C6', 1.5], ['C6', 1]
    ] },
    spring: { beat: 0.36, notes: [
      ['E5', .5], ['G5', .5], ['C6', .5], ['B5', .5], ['G5', .5], ['E5', 1],
      ['D5', .5], ['G5', .5], ['B5', .5], ['A5', .5], ['G5', .5], ['D5', 1],
      ['C5', .5], ['E5', .5], ['A5', .5], ['G5', .5], ['E5', .5], ['C5', 1],
      ['F5', .5], ['A5', .5], ['C6', .5], ['B5', .5], ['A5', .5], ['G5', .5], ['C6', 1.5]
    ] }
  };
  var ac = null, gate = null, bus = null, recDest = null;

  function ensureAudio() {
    if (ac) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC();
      gate = ac.createGain(); gate.gain.value = 0;
      bus = ac.createGain(); bus.gain.value = 0.5;
      bus.connect(gate);
      gate.connect(ac.destination);
    } catch (e) { ac = null; return false; }
    return true;
  }
  function toneOn(ctx, dest, t, freq, dur, vel) {
    var o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    var o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2.004;
    var o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = freq * 4.02;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0004, t + Math.max(0.45, dur));
    var g2 = ctx.createGain(); g2.gain.value = 0.15;
    var g3 = ctx.createGain(); g3.gain.value = 0.045;
    o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
    g.connect(dest);
    var end = t + Math.max(0.45, dur) + 0.06;
    o1.start(t); o2.start(t); o3.start(t);
    o1.stop(end); o2.stop(end); o3.stop(end);
  }
  function scheduleMelodyOn(ctx, dest, mel, startAt) {
    var t = startAt;
    for (var i = 0; i < mel.notes.length; i++) {
      var n = mel.notes[i][0], b = mel.notes[i][1];
      var dur = b * mel.beat;
      toneOn(ctx, dest, t, noteFreq(n) * 2, Math.max(0.5, dur * 2.1), 0.2);
      t += dur;
    }
    return t - startAt;
  }
  function videoMelody() { return MELODIES.cheer; }

  function startRecAudio() {
    if (!ensureAudio()) return null;
    if (ac.state === 'suspended' && ac.resume) { try { ac.resume(); } catch (e) { /* noop */ } }
    try {
      if (!recDest) { recDest = ac.createMediaStreamDestination(); gate.connect(recDest); }
    } catch (e) { return null; }
    var mel = videoMelody();
    var start = ac.currentTime + 0.05;
    var end = start + VIDEO_MS / 1000 + 0.5;
    var t = start, guard = 0;
    while (t < end && guard < 8) { t += scheduleMelodyOn(ac, bus, mel, t) + 0.25; guard++; }
    gate.gain.cancelScheduledValues(ac.currentTime);
    gate.gain.setValueAtTime(1, ac.currentTime);
    return { stream: recDest.stream };
  }
  function stopRecAudio() {
    if (ac && gate) {
      try {
        gate.gain.cancelScheduledValues(ac.currentTime);
        gate.gain.setTargetAtTime(0, ac.currentTime, 0.03);
      } catch (e) { /* noop */ }
    }
  }
  function renderMelodyOffline(sampleRate, seconds) {
    return new Promise(function (resolve, reject) {
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) { reject(new Error('OfflineAudioContext unavailable')); return; }
      var oac;
      try { oac = new OAC(2, Math.round(sampleRate * seconds), sampleRate); }
      catch (e) { reject(e); return; }
      var obus = oac.createGain(); obus.gain.value = 0.5;
      var ogate = oac.createGain();
      ogate.gain.setValueAtTime(1, 0);
      obus.connect(ogate); ogate.connect(oac.destination);
      var mel = videoMelody();
      var t = 0.05, guard = 0;
      while (t < seconds - 0.05 && guard < 8) { t += scheduleMelodyOn(oac, obus, mel, t) + 0.25; guard++; }
      ogate.gain.setValueAtTime(1, Math.max(0, seconds - 0.12));
      ogate.gain.linearRampToValueAtTime(0.0001, seconds);
      var done = false;
      var finish = function (b) { if (done) return; done = true; resolve(b); };
      var fail = function (e) { if (done) return; done = true; reject(e); };
      oac.oncomplete = function (ev) { finish(ev.renderedBuffer); };
      try {
        var p = oac.startRendering();
        if (p && typeof p.then === 'function') p.then(finish, fail);
      } catch (e) { fail(e); }
    });
  }

  // ============================================================
  // 📸 사진 저장 (PNG 1280×960)
  // ============================================================
  function photo() {
    if (busy.photo || videoInfo.active) return;
    busy.photo = true;
    PB.setSaveStatus(T('svPhotoPreparing'));
    PB.setProgress(-1, '');
    PB.whenSceneReady().then(function () {
      var c = document.createElement('canvas');
      c.width = EXPORT_W; c.height = EXPORT_H;
      var x = c.getContext('2d');
      PB.renderAt(x, EXPORT_W, EXPORT_H, performance.now() - PB.state.t0, { 'export': true });
      c.toBlob(function (blob) {
        busy.photo = false;
        try { c.width = 0; c.height = 0; } catch (e) { /* noop */ }
        if (!blob || !blob.size) { PB.setSaveStatus(T('svPhotoFail'), true); return; }
        var name = 'oddling_card_' + PB.mainKey() + '.png';
        PB.downloadBlob(blob, name);
        PB.setSaveStatus(T('svSaved', { name: name, size: Math.round(blob.size / 1024) + 'KB' }));
        PB.toast(T('svPhotoDone'));
      }, 'image/png');
    });
  }

  // ============================================================
  // 🎬 동영상 저장 — 3단 폴백 (MP4 우선)
  // ============================================================
  function videoForceMode() {
    var m = '';
    try { m = (new URLSearchParams(location.search).get('wm') || '').toLowerCase(); } catch (e) { m = ''; }
    if (m === 'wc' || m === 'webcodecs') return 'webcodecs';
    if (m === 'rec' || m === 'mp4rec') return 'rec';
    if (m === 'webm') return 'webm';
    return 'auto';
  }
  function pickMp4RecordMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    var cands = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42001f,mp4a.40.2',
      'video/mp4;codecs=avc1.4d001f,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2'];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) { /* noop */ }
    }
    return '';
  }
  function pickWebmMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    var cands = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) { /* noop */ }
    }
    return '';
  }
  var wcCaps = { checked: false, result: null };
  function webCodecsBaseOk() {
    return typeof window.VideoEncoder === 'function' && typeof window.AudioEncoder === 'function' &&
      typeof window.VideoFrame === 'function' && typeof window.AudioData === 'function' &&
      !!(window.Mp4Muxer && typeof window.Mp4Muxer.Muxer === 'function' && typeof window.Mp4Muxer.ArrayBufferTarget === 'function');
  }
  function detectWebCodecsMp4() {
    if (wcCaps.checked) return Promise.resolve(wcCaps.result);
    wcCaps.checked = true;
    wcCaps.result = null;
    if (!webCodecsBaseOk()) return Promise.resolve(null);
    var vcands = [
      { codec: 'avc1.42001e', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } },
      { codec: 'avc1.42E01E', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } },
      { codec: 'avc1.42001f', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } },
      { codec: 'avc1.4d001f', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } }
    ];
    var acands = [
      { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: AUDIO_BITRATE },
      { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: AUDIO_BITRATE }
    ];
    var chain = Promise.resolve();
    var vcfg = null, acfg = null;
    vcands.forEach(function (c) {
      chain = chain.then(function () {
        if (vcfg) return;
        return window.VideoEncoder.isConfigSupported(c).then(function (r) { if (r && r.supported) vcfg = c; }, function () { /* noop */ });
      });
    });
    acands.forEach(function (c) {
      chain = chain.then(function () {
        if (acfg) return;
        return window.AudioEncoder.isConfigSupported(c).then(function (r) { if (r && r.supported) acfg = c; }, function () { /* noop */ });
      });
    });
    return chain.then(function () {
      if (vcfg && acfg) wcCaps.result = { video: vcfg, audio: acfg, width: vcfg.width, height: vcfg.height, sampleRate: acfg.sampleRate };
      return wcCaps.result;
    }, function () { return null; });
  }
  var aacProbe = { checked: false, ok: false };
  function probeAacEncoder(acfg) {
    if (aacProbe.checked) return Promise.resolve(aacProbe.ok);
    aacProbe.checked = true;
    aacProbe.ok = false;
    return new Promise(function (resolve) {
      var done = false, enc = null;
      var finish = function (ok) {
        if (done) return; done = true;
        aacProbe.ok = !!ok;
        try { if (enc && enc.state !== 'closed') enc.close(); } catch (e) { /* noop */ }
        resolve(aacProbe.ok);
      };
      var timer = setTimeout(function () { finish(false); }, 2500);
      try {
        enc = new window.AudioEncoder({
          output: function () { /* 결과는 쓰지 않는다 */ },
          error: function () { clearTimeout(timer); finish(false); }
        });
        enc.configure(acfg);
        var sr = acfg.sampleRate, n = 1024;
        var data = new Float32Array(n * 2);
        for (var i = 0; i < n; i++) { var v = Math.sin(2 * Math.PI * 440 * i / sr) * 0.2; data[i] = v; data[n + i] = v; }
        var ad = new window.AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: 0, data: data });
        enc.encode(ad);
        ad.close();
        enc.flush().then(function () { clearTimeout(timer); finish(true); }, function () { clearTimeout(timer); finish(false); });
      } catch (e) { clearTimeout(timer); finish(false); }
    });
  }

  // 녹화 전용 캔버스 (화면 밖 부착 — captureStream 이 확실히 동작하도록)
  var recSurface = { canvas: null, ctx: null, w: 0, h: 0 };
  function ensureRecSurface(w, h) {
    if (!recSurface.canvas) {
      var c = document.createElement('canvas');
      c.id = 'pb-rec-surface';
      c.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
      document.body.appendChild(c);
      recSurface.canvas = c;
    }
    if (recSurface.w !== w || recSurface.h !== h) {
      recSurface.canvas.width = w; recSurface.canvas.height = h;
      recSurface.w = w; recSurface.h = h;
      recSurface.ctx = recSurface.canvas.getContext('2d');
    }
    return recSurface.canvas;
  }

  function tickProgress() {
    if (!videoInfo.active) return;
    var el = performance.now() - videoInfo.startAt;
    videoInfo.elapsed = Math.min(el, VIDEO_MS);
    var p = Math.min(1, el / VIDEO_MS);
    videoInfo.progress = p;
    PB.setProgress(p, T('svVideoMaking', { t: fmtT(videoInfo.elapsed / 1000), tot: (VIDEO_MS / 1000).toFixed(1), p: Math.round(p * 100) }));
    if (el >= VIDEO_MS) {
      clearInterval(videoInfo.timer); videoInfo.timer = null;
      PB.setProgress(1, T('svVideoFinishing'));
      try { videoInfo.rec.stop(); } catch (e) { finishVideoStop(); }
    }
  }
  function wcProgress(p) {
    p = clamp(p, 0, 1);
    videoInfo.progress = p;
    videoInfo.elapsed = VIDEO_MS * p;
    PB.setProgress(p, T('svVideoMakingPct', { p: Math.round(p * 100) }));
  }

  function deliverVideoBlob(blob, ext, mime, engine) {
    PB.setVideoBusy(false);
    PB.setProgress(-1, '');
    if (!blob || !blob.size) {
      PB.setSaveStatus(T('svVideoFail'), true);
      return;
    }
    var name = 'oddling_card_' + PB.mainKey() + '.' + ext;
    videoInfo.count++;
    videoInfo.lastBlob = blob;
    videoInfo.lastBlobSize = blob.size;
    videoInfo.lastMime = mime;
    videoInfo.lastExt = ext;
    videoInfo.lastFileName = name;
    videoInfo.lastEngine = engine || '';
    videoInfo.lastDurationMs = Math.round(performance.now() - videoInfo.startAt);
    PB.downloadBlob(blob, name);
    if (ext === 'webm') PB.setSaveStatus(T('svSavedWebm', { name: name }), false);
    else PB.setSaveStatus(T('svSaved', { name: name, size: (blob.size / 1048576).toFixed(2) + 'MB' }));
    PB.toast(T('svVideoDone'));
  }

  function finishVideoStop() {
    clearInterval(videoInfo.timer); videoInfo.timer = null;
    if (videoInfo.raf) { cancelAnimationFrame(videoInfo.raf); videoInfo.raf = null; }
    stopRecAudio();
    videoInfo.active = false;
    videoInfo.mode = '';
    videoInfo.rec = null;
    var blob = new Blob(videoInfo.chunks, { type: videoInfo.mime || 'video/webm' });
    if (!blob.size && videoInfo.engine === 'mediarecorder-mp4') { continueAfterRecMp4Fail(); return; }
    deliverVideoBlob(blob, videoInfo.ext || 'webm', videoInfo.mime || 'video/webm', videoInfo.engine || 'mediarecorder-webm');
  }

  function drawRecFrame() {
    if (!videoInfo.active || videoInfo.mode !== 'record') return;
    var el = performance.now() - videoInfo.recT0;
    var step = 1000 / FPS;
    var tq = Math.floor(el / step) * step;
    PB.renderAt(recSurface.ctx, recSurface.w, recSurface.h, tq, { 'export': true });
    videoInfo.raf = requestAnimationFrame(drawRecFrame);
  }

  function startRecVideo(mime) {
    if (typeof MediaRecorder === 'undefined') return false;
    var wantMp4 = /mp4/i.test(mime || '');
    var canvas = ensureRecSurface(wantMp4 ? MP4_REC_W : WEBM_W, wantMp4 ? MP4_REC_H : WEBM_H);
    if (!canvas || !canvas.captureStream) return false;
    var stream;
    try { stream = canvas.captureStream(FPS); } catch (e) { return false; }
    var tracks = stream.getVideoTracks().slice(0, 1);
    var audio = startRecAudio();
    if (audio && audio.stream) audio.stream.getAudioTracks().forEach(function (t) { tracks.push(t); });
    var ms = new MediaStream(tracks);
    var rec;
    try {
      var opts = { videoBitsPerSecond: VIDEO_BITRATE, audioBitsPerSecond: AUDIO_BITRATE };
      if (mime) opts.mimeType = mime;
      rec = new MediaRecorder(ms, opts);
    } catch (e1) {
      try { rec = new MediaRecorder(ms); } catch (e2) { stopRecAudio(); return false; }
    }
    var actualMime = (rec.mimeType || mime || '').toLowerCase();
    if (wantMp4 && /vp9|vp8|av01|hvc1|hev1/.test(actualMime) && !/avc1|avc3|h264/.test(actualMime)) {
      stopRecAudio();
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* noop */ }
      return false;
    }
    videoInfo.active = true;
    videoInfo.mode = 'record';
    videoInfo.chunks = [];
    videoInfo.rec = rec;
    videoInfo.mime = rec.mimeType || mime || 'video/webm';
    videoInfo.ext = videoInfo.mime.toLowerCase().indexOf('mp4') >= 0 ? 'mp4' : 'webm';
    videoInfo.engine = videoInfo.ext === 'mp4' ? 'mediarecorder-mp4' : 'mediarecorder-webm';
    videoInfo.startAt = performance.now();
    videoInfo.recT0 = performance.now();
    videoInfo.elapsed = 0;
    videoInfo.progress = 0;
    PB.setProgress(0, T('svVideoMaking', { t: '0.0', tot: (VIDEO_MS / 1000).toFixed(1), p: 0 }));
    PB.setSaveStatus('');
    PB.renderAt(recSurface.ctx, recSurface.w, recSurface.h, 0, { 'export': true });
    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) videoInfo.chunks.push(ev.data); };
    rec.onerror = function (ev) {
      console.warn('[play] MediaRecorder 오류', ev && ev.error);
      if (videoInfo.engine === 'mediarecorder-mp4' && videoInfo.mode === 'record') {
        rec.ondataavailable = null; rec.onerror = null; rec.onstop = null;
        continueAfterRecMp4Fail();
      }
    };
    rec.onstop = finishVideoStop;
    try { rec.start(200); } catch (e) {
      videoInfo.active = false; videoInfo.mode = ''; videoInfo.rec = null;
      stopRecAudio();
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e3) { /* noop */ }
      PB.setProgress(-1, '');
      PB.setVideoBusy(false);
      return false;
    }
    videoInfo.timer = setInterval(tickProgress, 80);
    videoInfo.raf = requestAnimationFrame(drawRecFrame);
    return true;
  }

  function runWebCodecsMp4(cfg) {
    return new Promise(function (resolve, reject) {
      var w = cfg.width, h = cfg.height, sr = cfg.sampleRate;
      var totalFrames = Math.round(VIDEO_MS / 1000 * FPS);   // 84
      var frameUs = 1e6 / FPS;
      var canvas = ensureRecSurface(w, h);
      var ctx = recSurface.ctx;
      var Mux = window.Mp4Muxer;

      videoInfo.active = true;
      videoInfo.mode = 'webcodecs';
      videoInfo.chunks = [];
      videoInfo.rec = null;
      videoInfo.mime = 'video/mp4';
      videoInfo.ext = 'mp4';
      videoInfo.engine = 'webcodecs-mp4';
      videoInfo.startAt = performance.now();
      videoInfo.elapsed = 0;
      videoInfo.progress = 0;
      PB.setProgress(0, T('svVideoMakingPct', { p: 0 }));
      PB.setSaveStatus('');

      var encErr = null;
      var target = null, muxer = null, venc = null, aenc = null;
      var pendV = null, pendA = null;
      function pushV(chunk, meta) {
        var ts = chunk.timestamp;
        var bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        if (pendV) {
          var d = ts - pendV.ts;
          muxer.addVideoChunkRaw(pendV.bytes, pendV.type, pendV.ts, d > 0 ? d : pendV.est, pendV.meta);
        }
        pendV = { bytes: bytes, type: chunk.type, ts: ts, meta: meta, est: Math.round(frameUs) };
      }
      function pushA(chunk, meta) {
        var ts = chunk.timestamp;
        var bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        if (pendA) {
          var d = ts - pendA.ts;
          muxer.addAudioChunkRaw(pendA.bytes, pendA.type, pendA.ts, d > 0 ? d : pendA.est, pendA.meta);
        }
        pendA = { bytes: bytes, type: chunk.type, ts: ts, meta: meta, est: Math.round(1024 * 1e6 / sr) };
      }
      function flushPending() {
        if (pendV) { muxer.addVideoChunkRaw(pendV.bytes, pendV.type, pendV.ts, pendV.est, pendV.meta); pendV = null; }
        if (pendA) { muxer.addAudioChunkRaw(pendA.bytes, pendA.type, pendA.ts, pendA.est, pendA.meta); pendA = null; }
      }
      function abort(err) {
        try { if (venc && venc.state !== 'closed') venc.close(); } catch (e1) { /* noop */ }
        try { if (aenc && aenc.state !== 'closed') aenc.close(); } catch (e2) { /* noop */ }
        reject(err);
      }

      try {
        target = new Mux.ArrayBufferTarget();
        muxer = new Mux.Muxer({
          target: target,
          video: { codec: 'avc', width: w, height: h },
          audio: { codec: 'aac', numberOfChannels: 2, sampleRate: sr },
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset'
        });
      } catch (e0) { reject(e0); return; }

      setTimeout(function () {
        (async function () {
          try {
            venc = new window.VideoEncoder({
              output: function (chunk, meta) { try { pushV(chunk, meta); } catch (e) { encErr = e; } },
              error: function (e) { encErr = e; }
            });
            venc.configure(cfg.video);
            for (var i = 0; i < totalFrames; i++) {
              if (encErr) throw encErr;
              PB.renderAt(ctx, w, h, i * (1000 / FPS), { 'export': true });
              var vf = new window.VideoFrame(canvas, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
              venc.encode(vf, { keyFrame: i === 0 || i % 12 === 0 });
              vf.close();
              while (venc.encodeQueueSize > 4) await sleepMs(4);
              if (i % 2 === 1 || i === totalFrames - 1) { wcProgress(0.8 * (i + 1) / totalFrames); await sleepMs(0); }
            }
            await venc.flush();
            venc.close(); venc = null;
            if (encErr) throw encErr;

            wcProgress(0.85);
            var buf = await renderMelodyOffline(sr, VIDEO_MS / 1000);
            if (!buf) throw new Error('OfflineAudioContext unavailable');
            aenc = new window.AudioEncoder({
              output: function (chunk, meta) { try { pushA(chunk, meta); } catch (e) { encErr = e; } },
              error: function (e) { encErr = e; }
            });
            aenc.configure(cfg.audio);
            var ch0 = buf.getChannelData(0);
            var ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch0;
            var total = buf.length;
            var CH = 1024;
            for (var off = 0; off < total; off += CH) {
              if (encErr) throw encErr;
              var n = Math.min(CH, total - off);
              var data = new Float32Array(n * 2);
              data.set(ch0.subarray(off, off + n), 0);
              data.set(ch1.subarray(off, off + n), n);
              var ad = new window.AudioData({
                format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2,
                timestamp: Math.round(off * 1e6 / sr), data: data
              });
              aenc.encode(ad);
              ad.close();
              if (aenc.encodeQueueSize > 32) { while (aenc.encodeQueueSize > 8) await sleepMs(2); }
              if (off % (CH * 20) === 0) { wcProgress(0.85 + 0.13 * (off / total)); await sleepMs(0); }
            }
            await aenc.flush();
            aenc.close(); aenc = null;
            if (encErr) throw encErr;

            wcProgress(0.99);
            PB.setProgress(0.99, T('svVideoFinishing'));
            flushPending();
            muxer.finalize();
            var blob = new Blob([target.buffer], { type: 'video/mp4' });
            videoInfo.active = false;
            videoInfo.mode = '';
            deliverVideoBlob(blob, 'mp4', 'video/mp4', 'webcodecs-mp4');
            resolve(true);
          } catch (e) {
            abort(e);
          }
        })();
      }, 30);
    });
  }

  function resetVideoBusy() {
    clearInterval(videoInfo.timer); videoInfo.timer = null;
    if (videoInfo.raf) { cancelAnimationFrame(videoInfo.raf); videoInfo.raf = null; }
    videoInfo.active = false;
    videoInfo.mode = '';
    videoInfo.rec = null;
    videoInfo.engine = '';
    stopRecAudio();
    PB.setVideoBusy(false);
    PB.setProgress(-1, '');
  }
  function continueAfterRecMp4Fail() {
    clearInterval(videoInfo.timer); videoInfo.timer = null;
    if (videoInfo.raf) { cancelAnimationFrame(videoInfo.raf); videoInfo.raf = null; }
    var r = videoInfo.rec;
    videoInfo.rec = null;
    try { if (r && r.state !== 'inactive') { r.onstop = null; r.stop(); } } catch (e) { /* noop */ }
    resetVideoBusy();
    PB.setVideoBusy(true);
    var force = videoForceMode();
    if (force === 'auto' || force === 'webcodecs') beginWebCodecsVideo();
    else startWebmFallback();
  }
  function startWebmFallback() {
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      resetVideoBusy();
      PB.setSaveStatus(T('svVideoUnsupported'), true);
      return;
    }
    if (startRecVideo(pickWebmMime())) return;
    resetVideoBusy();
    PB.setSaveStatus(T('svVideoUnsupported'), true);
  }
  function beginWebCodecsVideo() {
    videoInfo.active = true;
    videoInfo.mode = 'detect';
    PB.setVideoBusy(true);
    PB.setProgress(0, T('svVideoMakingPct', { p: 0 }));
    PB.setSaveStatus('');
    detectWebCodecsMp4().then(function (cfg) {
      if (!cfg) { resetVideoBusy(); PB.setVideoBusy(true); startWebmFallback(); return; }
      probeAacEncoder(cfg.audio).then(function (aacOk) {
        if (!aacOk) {
          console.warn('[play] AAC 인코더 사용 불가 → WebM 폴백');
          resetVideoBusy(); PB.setVideoBusy(true);
          startWebmFallback();
          return;
        }
        runWebCodecsMp4(cfg).then(function () { /* 완료 */ }, function (err) {
          console.warn('[play] WebCodecs MP4 실패 → WebM 폴백', err);
          resetVideoBusy(); PB.setVideoBusy(true);
          startWebmFallback();
        });
      });
    });
  }

  function video() {
    if (videoInfo.active || busy.photo) return;
    videoInfo.active = true;           // 대기(이미지 로딩) 동안 중복 클릭 잠금
    videoInfo.mode = 'prepare';
    PB.setVideoBusy(true);
    PB.setSaveStatus('');
    PB.setProgress(0, T('svVideoPrepare'));
    PB.whenSceneReady().then(function () {
      videoInfo.active = false; videoInfo.mode = '';
      videoInfo.startAt = performance.now();
      var force = videoForceMode();
      if (force === 'auto' || force === 'rec') {
        var mp4Mime = pickMp4RecordMime();
        if (mp4Mime && startRecVideo(mp4Mime)) return;
      }
      if (force === 'webm' || force === 'rec') { startWebmFallback(); return; }
      if (force === 'auto' || force === 'webcodecs') { beginWebCodecsVideo(); return; }
      startWebmFallback();
    });
  }

  function restoreStatus() {
    if (videoInfo.lastFileName) {
      PB.setSaveStatus(T('svSavedName', { name: videoInfo.lastFileName }), false);
    }
  }

  window.PBSave = {
    photo: photo,
    video: video,
    restoreStatus: restoreStatus,
    info: function () {
      return {
        active: videoInfo.active, mode: videoInfo.mode, engine: videoInfo.engine, progress: videoInfo.progress,
        count: videoInfo.count, lastFileName: videoInfo.lastFileName, lastExt: videoInfo.lastExt,
        lastMime: videoInfo.lastMime, lastEngine: videoInfo.lastEngine, lastBlobSize: videoInfo.lastBlobSize,
        lastDurationMs: videoInfo.lastDurationMs
      };
    },
    lastBlob: function () { return videoInfo.lastBlob; }
  };
})();
