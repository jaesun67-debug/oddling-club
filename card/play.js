/* ============================================================
   Oddling 4버튼 초간단 놀이판 엔진 (2단계 · 2027-01-02 · 0원)
   — 단일 통합 오브젝트 모델: 캔버스 위 어떤 아이템(친구·스티커)이든
     톡 누르면 크기(−/＋) · 동작(포즈 여러 개인 친구만) · 💬 말풍선(1개) · 🗑 지우기
   — 말풍선은 머리 위 자동 배치 + 아이템/다른 말풍선/무대 밖 회피 (겹침 0)
   — 저장(사진 PNG 1280×960 · 동영상 7초 MP4/WebM)은 play-save.js 가 담당
   ============================================================ */
(function () {
  'use strict';
  var D = window.PLAY_DATA;
  if (!D) { console.error('[play] PLAY_DATA missing'); return; }

  var SW = 960, SH = 720;                 // 논리 무대 좌표 (4:3)
  var EXPORT_W = 1280, EXPORT_H = 960;
  var CHAR_SIZE0 = 318, STICKER_SIZE0 = 128;
  var POSE_DWELL_MS = 1200;               // 자동 동작 바뀜 간격
  var MAX_ITEMS = 8;
  var FONT = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","Nanum Gothic",system-ui,sans-serif';
  var BUBBLE_FS = 30, BUBBLE_LINEH = 38, BUBBLE_PADX = 22, BUBBLE_PADY = 12, BUBBLE_TAIL = 13, BUBBLE_MAXW = 380;

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  var FRIEND_BY_KEY = {};
  D.friends.forEach(function (f) { FRIEND_BY_KEY[f.key] = f; });
  var BG_BY_KEY = {};
  D.backgrounds.forEach(function (b) { BG_BY_KEY[b.key] = b; });

  // ---------- 1. 이미지 캐시 ----------
  var imgCache = {};
  function getImg(src) {
    if (!src) return null;
    var rec = imgCache[src];
    if (!rec) {
      var im = new Image();
      rec = { img: im, ok: false, cbs: [] };
      imgCache[src] = rec;
      im.onload = function () { rec.ok = true; rec.cbs.splice(0).forEach(function (fn) { fn(); }); };
      im.onerror = function () { rec.cbs.splice(0).forEach(function (fn) { fn(); }); };
      im.src = src;
    }
    return rec.ok ? rec.img : null;
  }
  function whenImg(src) {
    return new Promise(function (res) {
      if (!src) return res();
      var rec = imgCache[src];
      if (rec && rec.ok) return res();
      getImg(src);
      rec = imgCache[src];
      rec.cbs.push(res);
    });
  }
  function sceneSrcs() {
    var list = [S.customBg ? null : (BG_BY_KEY[S.bgKey] || {}).bg];
    S.items.forEach(function (it) {
      if (it.kind === 'char') it.poses.forEach(function (p) { list.push(p.src); });
      else list.push(it.img);
    });
    return list.filter(Boolean);
  }
  function whenSceneReady() {
    return Promise.all(sceneSrcs().map(whenImg));
  }

  // ---------- 2. 상태 ----------
  var S = {
    bgKey: D.defaultBg,
    customBg: null,
    items: [],
    selId: null,
    nextId: 1,
    sheet: null,       // 'bg' | 'friend' | 'sticker' | 'save' | null
    stickerTab: 'basic',
    friendMore: false,
    t0: performance.now()
  };

  function makeChar(key, x, y, scale, poseIdx) {
    var f = FRIEND_BY_KEY[key];
    if (!f) return null;
    return {
      id: S.nextId++, kind: 'char', key: key, name: f.name, face: f.face,
      poses: f.poses, poseIdx: poseIdx || 0, auto: true,
      x: x, y: y, scale: scale || 1, bubble: '', phase: Math.random() * 6.283
    };
  }
  function makeSticker(def, x, y) {
    return {
      id: S.nextId++, kind: 'sticker', key: def.id, cat: def.cat, img: def.img, ratio: def.ratio || 1,
      name: '스티커', x: x, y: y, scale: 1, bubble: '', phase: Math.random() * 6.283,
      rot: (Math.random() - 0.5) * 0.08
    };
  }

  // 첫 화면 — 양모 정본 친구 2마리 + 말풍선 2개 (들어오자마자 노는 판)
  function initDefaultScene() {
    S.items = [];
    S.nextId = 1;
    D.defaultItems.forEach(function (d) {
      var it = makeChar(d.key, d.x, d.y, d.scale || 1, d.pose || 0);
      if (!it) return;
      it.bubble = d.bubble || '';
      S.items.push(it);
    });
  }

  // ---------- 3. 캔버스 · 루프 ----------
  var stageCv = $('pb-stage');
  var stageCtx = stageCv.getContext('2d');
  var lastScene = { geom: {}, bubbles: [] };
  var dpr = 1;

  function resizeStage() {
    var r = stageCv.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
    if (stageCv.width !== w || stageCv.height !== h) { stageCv.width = w; stageCv.height = h; }
  }

  function loop(now) {
    renderAt(stageCtx, stageCv.width, stageCv.height, now - S.t0, { preview: true });
    syncAutoHighlight(now - S.t0);
    requestAnimationFrame(loop);
  }

  // ---------- 4. 렌더 ----------
  function bgImgNow() {
    if (S.customBg) return S.customBg;
    var b = BG_BY_KEY[S.bgKey];
    return b ? getImg(b.bg) : null;
  }

  function drawBackground(ctx, t) {
    ctx.fillStyle = '#141A36';
    ctx.fillRect(0, 0, SW, SH);
    var img = bgImgNow();
    var zoom = 1.04 + 0.010 * Math.sin(t * 0.5);
    var panX = 4 * Math.sin(t * 0.31 + 1.2), panY = 3 * Math.cos(t * 0.27);
    ctx.save();
    ctx.translate(SW / 2 + panX, SH / 2 + panY);
    ctx.scale(zoom, zoom);
    ctx.translate(-SW / 2, -SH / 2);
    if (img && img.naturalWidth) {
      var cw = SW + 30, ch = SH + 24;
      var s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      var dw = img.naturalWidth * s, dh = img.naturalHeight * s;
      ctx.drawImage(img, (SW - dw) / 2, (SH - dh) / 2, dw, dh);
    }
    ctx.restore();
  }

  function poseOf(item, tMs) {
    var P = item.poses;
    if (P.length <= 1) return P[0];
    if (!item.auto) return P[clamp(item.poseIdx, 0, P.length - 1)];
    return P[Math.floor(tMs / POSE_DWELL_MS) % P.length];
  }
  function autoPoseIdx(item, tMs) {
    var n = item.poses.length;
    if (n <= 1) return 0;
    return Math.floor(tMs / POSE_DWELL_MS) % n;
  }

  function drawChar(ctx, item, t, tMs) {
    var pose = poseOf(item, tMs);
    var img = getImg(pose.src);
    var k = CHAR_SIZE0 * item.scale / 440;
    var bb = pose.bbox;
    var cx = (bb[0] + bb[2]) / 2, w = (bb[2] - bb[0]) * k, h = (bb[3] - bb[1]) * k;
    var hop = 4.5 * Math.sin(t * 2.1 + item.phase);
    var sway = 0.016 * Math.sin(t * 1.5 + item.phase);
    // 그림자
    ctx.save();
    ctx.fillStyle = 'rgba(8,8,26,0.26)';
    ctx.beginPath();
    ctx.ellipse(item.x, item.y + 5, Math.max(30, w * 0.34), Math.max(9, w * 0.07), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (img) {
      ctx.save();
      ctx.translate(item.x, item.y + hop);
      ctx.rotate(sway);
      ctx.drawImage(img, -cx * k, -bb[3] * k, 440 * k, 440 * k);
      ctx.restore();
    }
    return { left: item.x - w / 2, right: item.x + w / 2, top: item.y + hop - h, bottom: item.y + hop + 4, w: w, h: h,
      l: item.x - w / 2, r: item.x + w / 2, t: item.y + hop - h, b: item.y + hop + 4 };
  }

  function drawSticker(ctx, item, t) {
    var img = getImg(item.img);
    var size = STICKER_SIZE0 * item.scale;
    var h = size * item.ratio;
    var bob = 2.6 * Math.sin(t * 2.4 + item.phase);
    var wob = 0.02 * Math.sin(t * 1.8 + item.phase);
    if (img) {
      ctx.save();
      ctx.translate(item.x, item.y + bob);
      ctx.rotate(item.rot + wob);
      ctx.drawImage(img, -size / 2, -h / 2, size, h);
      ctx.restore();
    }
    return { left: item.x - size / 2, right: item.x + size / 2, top: item.y + bob - h / 2, bottom: item.y + bob + h / 2, w: size, h: h,
      l: item.x - size / 2, r: item.x + size / 2, t: item.y + bob - h / 2, b: item.y + bob + h / 2 };
  }

  // ----- 말풍선 측정 · 배치 -----
  var mctx = document.createElement('canvas').getContext('2d');
  function wrapBubble(text) {
    mctx.font = '800 ' + BUBBLE_FS + 'px ' + FONT;
    var lines = [];
    String(text).split(/\r?\n/).forEach(function (para) {
      para = para.trim();
      if (!para) return;
      var words = para.split(/\s+/);
      var cur = '';
      words.forEach(function (wd) {
        var cand = cur ? cur + ' ' + wd : wd;
        if (mctx.measureText(cand).width <= BUBBLE_MAXW) { cur = cand; return; }
        if (cur) { lines.push(cur); cur = ''; }
        // 한 단어가 너무 길면 글자 단위로 자른다
        var chunk = '';
        for (var i = 0; i < wd.length; i++) {
          var c2 = chunk + wd[i];
          if (mctx.measureText(c2).width > BUBBLE_MAXW && chunk) { lines.push(chunk); chunk = wd[i]; }
          else chunk = c2;
        }
        cur = chunk;
      });
      if (cur) lines.push(cur);
    });
    if (!lines.length) lines = [String(text)];
    var maxW = 0;
    lines.forEach(function (l) { maxW = Math.max(maxW, mctx.measureText(l).width); });
    return { lines: lines, w: Math.ceil(maxW) + BUBBLE_PADX * 2, h: lines.length * BUBBLE_LINEH + BUBBLE_PADY * 2 };
  }

  function rectsOverlap(a, b, gap) {
    return a.l < b.r + gap && a.r > b.l - gap && a.t < b.b + gap && a.b > b.t - gap;
  }

  // 머리 위 자동 배치 + (다른 아이템 · 다른 말풍선 · 무대 밖) 회피 — 겹침 0
  function layoutBubbles(items, geom) {
    var placed = [];
    var list = items.filter(function (it) { return String(it.bubble || '').trim() && geom[it.id]; });
    list.sort(function (a, b) { return geom[a.id].top - geom[b.id].top; });
    list.forEach(function (it) {
      var m = wrapBubble(String(it.bubble).trim());
      var g = geom[it.id];
      var cx = clamp((g.left + g.right) / 2, m.w / 2 + 14, SW - m.w / 2 - 14);
      var top = g.top - BUBBLE_TAIL - 8 - m.h;
      var rect;
      for (var iter = 0; iter < 30; iter++) {
        rect = { l: cx - m.w / 2, r: cx + m.w / 2, t: top, b: top + m.h };
        var moved = false;
        for (var i = 0; i < items.length; i++) {
          var o = items[i];
          if (o.id === it.id) continue;
          var og = geom[o.id];
          if (!og) continue;
          if (rectsOverlap(rect, og, 6)) { top = og.top - 10 - m.h; moved = true; break; }
        }
        if (moved) continue;
        for (var j = 0; j < placed.length; j++) {
          if (rectsOverlap(rect, placed[j], 8)) { top = placed[j].t - 8 - m.h; moved = true; break; }
        }
        if (moved) continue;
        break;
      }
      // 무대 위로 너무 올라갔으면 아이템 옆(오른쪽 → 왼쪽)으로 비켜 본다
      if (top < 12) {
        var tryX = [g.right + 16 + m.w / 2, g.left - 16 - m.w / 2];
        for (var k = 0; k < tryX.length; k++) {
          var c2 = clamp(tryX[k], m.w / 2 + 14, SW - m.w / 2 - 14);
          var t2 = Math.max(12, g.top - m.h * 0.35);
          var r2 = { l: c2 - m.w / 2, r: c2 + m.w / 2, t: t2, b: t2 + m.h };
          var bad = false;
          for (var a = 0; a < items.length && !bad; a++) {
            if (items[a].id === it.id) continue;
            if (geom[items[a].id] && rectsOverlap(r2, geom[items[a].id], 6)) bad = true;
          }
          for (var b2 = 0; b2 < placed.length && !bad; b2++) if (rectsOverlap(r2, placed[b2], 8)) bad = true;
          if (!bad) { cx = c2; top = t2; break; }
        }
      }
      top = Math.max(10, top);
      var box = {
        id: it.id, x: cx, y: top + m.h / 2, w: m.w, h: m.h,
        l: cx - m.w / 2, r: cx + m.w / 2, t: top, b: top + m.h,
        lines: m.lines, text: String(it.bubble).trim()
      };
      placed.push(box);
    });
    return placed;
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBubble(ctx, b) {
    var x = b.l, y = b.t, w = b.w, h = b.h, rad = Math.min(24, h / 2);
    // 꼬리 (아래 중앙 → 아이템 머리 쪽)
    var tx = clamp((b.x), b.l + rad + 6, b.r - rad - 6);
    ctx.save();
    ctx.shadowColor = 'rgba(20,14,8,0.28)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 4;
    rr(ctx, x, y, w, h, rad);
    ctx.fillStyle = '#FFFDF6';
    ctx.fill();
    ctx.restore();
    // 꼬리 삼각형
    ctx.beginPath();
    ctx.moveTo(tx - 12, y + h - 2);
    ctx.lineTo(tx + 1, y + h + BUBBLE_TAIL + 2);
    ctx.lineTo(tx + 12, y + h - 2);
    ctx.closePath();
    ctx.fillStyle = '#FFFDF6';
    ctx.fill();
    // 외곽선
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4A382C';
    ctx.lineJoin = 'round';
    rr(ctx, x, y, w, h, rad);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 12, y + h - 1.5);
    ctx.lineTo(tx + 1, y + h + BUBBLE_TAIL + 2);
    ctx.lineTo(tx + 12, y + h - 1.5);
    ctx.stroke();
    // 꼬리 이음새 가리기
    ctx.fillStyle = '#FFFDF6';
    ctx.fillRect(tx - 10, y + h - 5, 20, 5);
    // 글씨
    ctx.font = '800 ' + BUBBLE_FS + 'px ' + FONT;
    ctx.fillStyle = '#3A2A20';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    b.lines.forEach(function (line, i) {
      ctx.fillText(line, b.x, y + BUBBLE_PADY + BUBBLE_LINEH * (i + 0.5) + 1);
    });
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }

  function drawSelection(ctx, g) {
    if (!g) return;
    var pad = 10;
    ctx.save();
    rr(ctx, g.left - pad, g.top - pad, (g.right - g.left) + pad * 2, (g.bottom - g.top) + pad * 2, 20);
    ctx.setLineDash([12, 8]);
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#FFB000';
    ctx.lineDashOffset = -(performance.now() / 60);
    ctx.stroke();
    ctx.restore();
  }

  // 무대 한 장면 (미리보기 · 사진 PNG · 영상 프레임 공용)
  function renderAt(ctx, W, H, tMs, opts) {
    opts = opts || {};
    var t = tMs / 1000;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    var sx = W / SW;
    ctx.setTransform(sx, 0, 0, sx, 0, 0);
    drawBackground(ctx, t);

    var order = S.items.slice().sort(function (a, b) {
      var ka = a.kind === 'sticker' ? 1 : 0, kb = b.kind === 'sticker' ? 1 : 0;
      return (ka - kb) || (a.y - b.y);
    });
    var geom = {};
    order.forEach(function (it) {
      geom[it.id] = it.kind === 'char' ? drawChar(ctx, it, t, tMs) : drawSticker(ctx, it, t);
    });
    if (opts.preview && S.selId && geom[S.selId]) drawSelection(ctx, geom[S.selId]);
    var bubbles = layoutBubbles(S.items, geom);
    bubbles.forEach(function (b) { drawBubble(ctx, b); });
    ctx.restore();
    if (opts.preview) lastScene = { geom: geom, bubbles: bubbles };
    return { geom: geom, bubbles: bubbles };
  }

  // ---------- 5. 터치 · 끌기 ----------
  var drag = null;
  function stagePos(e) {
    var r = stageCv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * SW / r.width, y: (e.clientY - r.top) * SH / r.height };
  }
  function hitTest(p) {
    var order = S.items.slice().sort(function (a, b) {
      var ka = a.kind === 'sticker' ? 1 : 0, kb = b.kind === 'sticker' ? 1 : 0;
      return (ka - kb) || (a.y - b.y);
    });
    for (var i = order.length - 1; i >= 0; i--) {
      var it = order[i], g = lastScene.geom[it.id];
      if (!g) continue;
      if (p.x >= g.left - 8 && p.x <= g.right + 8 && p.y >= g.top - 8 && p.y <= g.bottom + 8) return it;
    }
    return null;
  }
  stageCv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    try { stageCv.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    var p = stagePos(e);
    var it = hitTest(p);
    if (!it) { drag = { kind: 'empty', x0: p.x, y0: p.y, moved: false }; return; }
    selectItem(it.id);
    drag = { kind: 'item', item: it, dx: it.x - p.x, dy: it.y - p.y, x0: p.x, y0: p.y, moved: false };
  });
  stageCv.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var p = stagePos(e);
    if (!drag.moved && Math.sqrt((p.x - drag.x0) * (p.x - drag.x0) + (p.y - drag.y0) * (p.y - drag.y0)) < 6) return;
    drag.moved = true;
    if (drag.kind === 'item') {
      var it = drag.item;
      it.x = clamp(p.x + drag.dx, 50, SW - 50);
      it.y = clamp(p.y + drag.dy, 120, SH - 16);
    }
  });
  function endDrag(e) {
    if (!drag) return;
    var d = drag; drag = null;
    if (d.kind === 'empty' && !d.moved) deselect();
  }
  stageCv.addEventListener('pointerup', endDrag);
  stageCv.addEventListener('pointercancel', function () { drag = null; });

  // ---------- 6. 선택 · 편집 띠 ----------
  var elBtns = $('pb-btns'), elHint = $('pb-hint'), elEdit = $('pb-edit');
  var elEditName = $('pb-edit-name'), elRange = $('pb-size-range');
  var elPoseRow = $('pb-pose-row'), elPoseChips = $('pb-pose-chips');
  var elBubbleIn = $('pb-bubble-in'), elBubbleChips = $('pb-bubble-chips');
  var lastAutoHi = -2;

  function selectedItem() {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].id === S.selId) return S.items[i];
    return null;
  }

  function poseChipIdx(item) {
    var n = item.poses.length;
    if (n <= 6) return item.poses.map(function (_, i) { return i; });
    return [0, 1, 2, 3, 4, n - 1];
  }

  function buildEditStrip() {
    var it = selectedItem();
    if (!it) return;
    elEditName.textContent = it.kind === 'char' ? it.name : '스티커';
    elRange.min = it.kind === 'char' ? 0.5 : 0.4;
    elRange.max = it.kind === 'char' ? 2.5 : 2.6;
    elRange.value = String(it.scale);
    // 동작 칩 — 포즈가 여러 개인 친구만
    elPoseChips.innerHTML = '';
    if (it.kind === 'char' && it.poses.length > 1) {
      elPoseRow.hidden = false;
      poseChipIdx(it).forEach(function (pi) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pb-chip'; b.setAttribute('data-pose', String(pi));
        b.textContent = it.poses[pi].label;
        b.setAttribute('aria-pressed', String(!it.auto && it.poseIdx === pi));
        b.addEventListener('click', function () {
          if (it.auto) { it.auto = false; it.poseIdx = pi; }
          else if (it.poseIdx === pi) { it.auto = true; }
          else { it.poseIdx = pi; }
          refreshPoseChips();
        });
        elPoseChips.appendChild(b);
      });
    } else {
      elPoseRow.hidden = true;
    }
    elBubbleIn.value = it.bubble || '';
    elBubbleChips.innerHTML = '';
    D.bubbleChips.forEach(function (txt) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pb-chip'; b.textContent = txt;
      b.addEventListener('click', function () {
        it.bubble = txt;
        elBubbleIn.value = txt;
        refreshBubbleChips();
      });
      elBubbleChips.appendChild(b);
    });
    refreshBubbleChips();
    elBtns.hidden = true; elHint.hidden = true; elEdit.hidden = false;
    lastAutoHi = -2;
  }

  function refreshPoseChips() {
    var it = selectedItem();
    if (!it || it.kind !== 'char') return;
    var cur = it.auto ? autoPoseIdx(it, performance.now() - S.t0) : it.poseIdx;
    Array.prototype.forEach.call(elPoseChips.children, function (b) {
      var pi = parseInt(b.getAttribute('data-pose'), 10);
      b.setAttribute('aria-pressed', String(pi === cur));
    });
  }
  function syncAutoHighlight(tMs) {
    var it = selectedItem();
    if (!it || it.kind !== 'char' || it.poses.length <= 1 || elEdit.hidden) return;
    if (!it.auto) return;
    var idx = autoPoseIdx(it, tMs);
    if (idx === lastAutoHi) return;
    lastAutoHi = idx;
    refreshPoseChips();
  }
  function refreshBubbleChips() {
    var it = selectedItem();
    if (!it) return;
    Array.prototype.forEach.call(elBubbleChips.children, function (b) {
      b.setAttribute('aria-pressed', String((it.bubble || '').trim() === b.textContent));
    });
  }

  function selectItem(id) {
    S.selId = id;
    closeSheet();
    buildEditStrip();
  }
  function deselect() {
    S.selId = null;
    elEdit.hidden = true; elBtns.hidden = false; elHint.hidden = false;
  }

  $('pb-edit-x').addEventListener('click', deselect);
  $('pb-size-minus').addEventListener('click', function () { stepSize(1 / 1.15); });
  $('pb-size-plus').addEventListener('click', function () { stepSize(1.15); });
  elRange.addEventListener('input', function () {
    var it = selectedItem(); if (!it) return;
    it.scale = clamp(parseFloat(elRange.value) || 1, parseFloat(elRange.min), parseFloat(elRange.max));
  });
  function stepSize(f) {
    var it = selectedItem(); if (!it) return;
    var lo = parseFloat(elRange.min), hi = parseFloat(elRange.max);
    it.scale = Math.round(clamp(it.scale * f, lo, hi) * 100) / 100;
    elRange.value = String(it.scale);
  }
  elBubbleIn.addEventListener('input', function () {
    var it = selectedItem(); if (!it) return;
    it.bubble = elBubbleIn.value;
    refreshBubbleChips();
  });
  $('pb-del').addEventListener('click', function () {
    var it = selectedItem(); if (!it) return;
    var i = S.items.indexOf(it);
    if (i >= 0) S.items.splice(i, 1);
    deselect();
    toast('지웠어요!');
  });

  // ---------- 7. 아이템 추가 ----------
  var SLOTS = [[300, 658], [660, 662], [480, 700], [140, 700], [820, 700], [480, 545], [185, 560], [775, 560]];
  function freeSlot() {
    for (var i = 0; i < SLOTS.length; i++) {
      var s = SLOTS[i], ok = true;
      for (var j = 0; j < S.items.length; j++) {
        var it = S.items[j];
        if (it.kind !== 'char') continue;
        if (Math.abs(it.x - s[0]) < 130 && Math.abs(it.y - s[1]) < 120) { ok = false; break; }
      }
      if (ok) return s;
    }
    return [200 + Math.random() * 560, 560 + Math.random() * 120];
  }
  function addFriend(key) {
    if (S.items.length >= MAX_ITEMS) { toast('친구가 너무 많아요! 하나 지우고 또 넣어요'); return; }
    var f = FRIEND_BY_KEY[key];
    if (!f) return;
    var slot = freeSlot();
    var it = makeChar(key, slot[0], slot[1], 0.95, 0);
    S.items.push(it);
    f.poses.forEach(function (p) { getImg(p.src); });
    selectItem(it.id);
    toast(f.name + ' 왔어요!');
  }
  function addSticker(def) {
    if (S.items.length >= MAX_ITEMS) { toast('아이템이 너무 많아요! 하나 지우고 또 넣어요'); return; }
    var n = S.items.length;
    var x = clamp(480 + ((n % 3) - 1) * 70 + (Math.random() - 0.5) * 30, 120, SW - 120);
    var y = clamp(360 + (n % 2 ? 40 : -30) + (Math.random() - 0.5) * 30, 150, SH - 120);
    var it = makeSticker(def, x, y);
    S.items.push(it);
    getImg(it.img);
    selectItem(it.id);
    toast('스티커 붙었어요!');
  }

  // ---------- 8. 시트 (배경 · 친구 · 스티커 · 저장) ----------
  var elSheet = $('pb-sheet'), elSheetTitle = $('pb-sheet-title'), elSheetBody = $('pb-sheet-body');
  var btnBySheet = { bg: $('btn-bg'), friend: $('btn-friend'), sticker: $('btn-sticker'), save: $('btn-save') };

  function openSheet(kind) {
    if (S.sheet === kind) { closeSheet(); return; }
    S.sheet = kind;
    if (S.selId) deselect();
    elSheet.hidden = false;
    Object.keys(btnBySheet).forEach(function (k) { btnBySheet[k].setAttribute('aria-expanded', String(k === kind)); });
    if (kind === 'bg') buildBgSheet();
    else if (kind === 'friend') buildFriendSheet();
    else if (kind === 'sticker') buildStickerSheet();
    else if (kind === 'save') buildSaveSheet();
  }
  function closeSheet() {
    S.sheet = null;
    elSheet.hidden = true;
    Object.keys(btnBySheet).forEach(function (k) { btnBySheet[k].setAttribute('aria-expanded', 'false'); });
  }
  Object.keys(btnBySheet).forEach(function (k) {
    btnBySheet[k].addEventListener('click', function () { openSheet(k); });
  });
  $('pb-sheet-x').addEventListener('click', closeSheet);

  function chipHtml(f, cls) {
    return '<button type="button" class="pb-fchip ' + (cls || '') + '" data-fkey="' + esc(f.key) + '" aria-label="' + esc(f.name) + ' 붙이기">' +
      '<span class="face"><img src="' + esc(f.face) + '" alt="" loading="lazy" decoding="async"></span>' +
      '<span class="nm">' + esc(f.name) + '</span></button>';
  }

  function buildBgSheet() {
    elSheetTitle.textContent = '배경을 골라요';
    var html = '<div class="pb-bggrid">';
    D.backgrounds.forEach(function (b) {
      var on = (!S.customBg && b.key === S.bgKey) ? 'true' : 'false';
      html += '<button type="button" class="pb-bgtile" data-bgkey="' + esc(b.key) + '" aria-pressed="' + on + '" aria-label="' + esc(b.name) + '">' +
        (b.isNew ? '<span class="new">NEW</span>' : '') +
        '<img src="' + esc(b.thumb) + '" alt="" loading="lazy" decoding="async">' +
        '<span class="nm">' + esc(b.name) + '</span></button>';
    });
    html += '</div>';
    html += '<button type="button" class="pb-photobtn" id="pb-photo-bg">📷 내 사진으로 배경</button>';
    elSheetBody.innerHTML = html;
    elSheetBody.scrollTop = 0;
    elSheetBody.querySelectorAll('.pb-bgtile').forEach(function (b) {
      b.addEventListener('click', function () {
        S.bgKey = b.getAttribute('data-bgkey');
        S.customBg = null;
        getImg(BG_BY_KEY[S.bgKey].bg);
        elSheetBody.querySelectorAll('.pb-bgtile').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        toast(BG_BY_KEY[S.bgKey].name + ' 배경!');
      });
    });
    elSheetBody.querySelector('#pb-photo-bg').addEventListener('click', function () { $('pb-photo-input').click(); });
  }

  $('pb-photo-input').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    var url = URL.createObjectURL(file);
    var im = new Image();
    im.onload = function () {
      S.customBg = im;
      closeSheet();
      toast('내 사진이 배경이 됐어요!');
    };
    im.onerror = function () { toast('사진을 열지 못했어요'); };
    im.src = url;
  });

  function buildFriendSheet() {
    elSheetTitle.textContent = '친구를 골라요';
    var html = '<div class="pb-sec-lbl">대표 친구 — 양모 정본</div><div class="pb-frow">';
    D.featured.forEach(function (k) { if (FRIEND_BY_KEY[k]) html += chipHtml(FRIEND_BY_KEY[k]); });
    html += '</div>';
    html += '<button type="button" class="pb-more" id="pb-fmore">' + (S.friendMore ? '접기 ▴' : '더 많은 친구 67마리 모두 보기 ▾') + '</button>';
    if (S.friendMore) {
      D.tabs.forEach(function (t) {
        html += '<div class="pb-tabhead">' + esc(t.label) + ' (' + t.count + ')</div><div class="pb-fgrid">';
        D.friends.forEach(function (f) { if (f.tab === t.key) html += chipHtml(f); });
        html += '</div>';
      });
    }
    elSheetBody.innerHTML = html;
    elSheetBody.scrollTop = 0;
    elSheetBody.querySelectorAll('.pb-fchip').forEach(function (b) {
      b.addEventListener('click', function () { addFriend(b.getAttribute('data-fkey')); });
    });
    elSheetBody.querySelector('#pb-fmore').addEventListener('click', function () {
      S.friendMore = !S.friendMore;
      buildFriendSheet();
    });
  }

  function buildStickerSheet() {
    elSheetTitle.textContent = '스티커를 붙여요';
    var html = '<div class="pb-tabs" role="tablist">';
    D.stickerTabs.forEach(function (t) {
      html += '<button type="button" class="pb-tab" role="tab" data-stab="' + t.key + '" aria-selected="' + String(S.stickerTab === t.key) + '">' +
        esc(t.label) + ' ' + D.stickers[t.key].length + '</button>';
    });
    html += '</div><div class="pb-stgrid">';
    D.stickers[S.stickerTab].forEach(function (st, i) {
      html += '<button type="button" class="pb-stcell" data-stidx="' + i + '" aria-label="스티커 붙이기"><img src="' + esc(st.img) + '" alt="" loading="lazy" decoding="async"></button>';
    });
    html += '</div>';
    elSheetBody.innerHTML = html;
    elSheetBody.scrollTop = 0;
    elSheetBody.querySelectorAll('.pb-tab').forEach(function (b) {
      b.addEventListener('click', function () { S.stickerTab = b.getAttribute('data-stab'); buildStickerSheet(); });
    });
    elSheetBody.querySelectorAll('.pb-stcell').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = parseInt(b.getAttribute('data-stidx'), 10);
        var def = D.stickers[S.stickerTab][idx];
        if (def) addSticker(Object.assign({ cat: S.stickerTab }, def));
      });
    });
  }

  function buildSaveSheet() {
    elSheetTitle.textContent = '저장하기';
    elSheetBody.innerHTML =
      '<button type="button" class="pb-save-big" id="pb-save-photo"><span aria-hidden="true">📸</span><span>사진 저장</span></button>' +
      '<button type="button" class="pb-save-sm" id="pb-save-video"><span aria-hidden="true">🎬</span><span>동영상 저장 (7초)</span></button>' +
      '<div class="pb-progress" id="pb-progress" hidden><i id="pb-progress-fill"></i></div>' +
      '<div class="pb-progress-txt" id="pb-progress-txt"></div>' +
      '<div class="pb-save-status" id="pb-save-status" role="status" aria-live="polite"></div>' +
      '<p class="pb-save-note">사진은 1280×960 PNG · 동영상은 7초(720×540, 소리 포함)<br>전부 기기 안에서 만들어요 · 무료</p>';
    $('pb-save-photo').addEventListener('click', function () { if (window.PBSave) window.PBSave.photo(); });
    $('pb-save-video').addEventListener('click', function () { if (window.PBSave) window.PBSave.video(); });
    if (window.PBSave && window.PBSave.restoreStatus) window.PBSave.restoreStatus();
  }

  // ---------- 9. 토스트 ----------
  var toastTimer = null;
  function toast(msg) {
    var el = $('pb-toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  // ---------- 10. 바깥에 여는 API (play-save.js · QA 공용) ----------
  window.PB = {
    SW: SW, SH: SH, EXPORT_W: EXPORT_W, EXPORT_H: EXPORT_H,
    state: S,
    renderAt: renderAt,
    whenSceneReady: whenSceneReady,
    getImg: getImg,
    bgImgNow: bgImgNow,
    mainKey: function () {
      var it = selectedItem();
      if (it && it.kind === 'char') return it.key;
      for (var i = 0; i < S.items.length; i++) if (S.items[i].kind === 'char') return S.items[i].key;
      return 'play';
    },
    toast: toast,
    setSaveStatus: function (text, isErr) {
      var el = $('pb-save-status');
      if (el) { el.textContent = text || ''; el.classList.toggle('err', !!isErr); }
    },
    setProgress: function (p, text) {
      var bar = $('pb-progress'), fill = $('pb-progress-fill'), txt = $('pb-progress-txt');
      if (bar) { bar.hidden = !(p >= 0); if (p >= 0) fill.style.width = Math.round(clamp(p, 0, 1) * 100) + '%'; }
      if (txt) txt.textContent = text || '';
    },
    setVideoBusy: function (busy) {
      var v = $('pb-save-video'), ph = $('pb-save-photo');
      if (v) v.disabled = !!busy;
      if (ph) ph.disabled = !!busy;
    },
    downloadBlob: function (blob, name) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      window.PB.lastDownload = { name: name, size: blob.size, type: blob.type, at: Date.now() };
      return window.PB.lastDownload;
    },
    selectItem: selectItem,
    deselect: deselect
  };

  // QA·디버그용 상태 읽기
  window.__playDebug = {
    get ready() { return window.__playReady === true; },
    state: function () {
      return {
        bg: S.bgKey, customBg: !!S.customBg, sheet: S.sheet, selId: S.selId,
        items: S.items.map(function (it) {
          var g = lastScene.geom[it.id] || {};
          return {
            id: it.id, kind: it.kind, key: it.key, name: it.name, x: Math.round(it.x), y: Math.round(it.y),
            scale: Math.round(it.scale * 100) / 100, poseIdx: it.poseIdx, auto: it.auto,
            poseCount: it.poses ? it.poses.length : 1, bubble: it.bubble,
            geom: { left: Math.round(g.left || 0), right: Math.round(g.right || 0), top: Math.round(g.top || 0), bottom: Math.round(g.bottom || 0) }
          };
        }),
        bubbles: lastScene.bubbles.map(function (b) { return { id: b.id, text: b.text, l: Math.round(b.l), r: Math.round(b.r), t: Math.round(b.t), b: Math.round(b.b) }; }),
        lastDownload: window.PB.lastDownload || null,
        video: (window.PBSave && window.PBSave.info) ? window.PBSave.info() : null
      };
    }
  };

  // ---------- 11. 부팅 ----------
  function boot() {
    initDefaultScene();
    resizeStage();
    window.addEventListener('resize', resizeStage);
    if (window.ResizeObserver) new ResizeObserver(resizeStage).observe(stageCv);
    // 첫 화면에 필요한 이미지 먼저 데운다
    sceneSrcs().forEach(getImg);
    D.featured.forEach(function (k) { if (FRIEND_BY_KEY[k]) getImg(FRIEND_BY_KEY[k].face); });
    requestAnimationFrame(function () {
      resizeStage();
      renderAt(stageCtx, stageCv.width, stageCv.height, 0, { preview: true });
      window.__playReady = true;
      requestAnimationFrame(loop);
    });
    // ?char= 딥링크 — 해당 친구도 함께 놀게 (기존 링크 보존)
    try {
      var q = new URLSearchParams(location.search);
      var ck = q.get('char');
      if (ck === 'boya') ck = 'boya7';
      var bgq = q.get('bg');
      if (bgq && BG_BY_KEY[bgq]) S.bgKey = bgq;
      var msgq = q.get('msg');
      if (msgq) {
        var fc = S.items.filter(function (i) { return i.kind === 'char'; })[0];
        if (fc) fc.bubble = String(msgq).slice(0, 20);
      }
      if (ck && FRIEND_BY_KEY[ck] && !S.items.some(function (it) { return it.key === ck; })) {
        var slot = freeSlot();
        var it = makeChar(ck, slot[0], slot[1], 0.95, 0);
        if (it) { S.items.push(it); FRIEND_BY_KEY[ck].poses.forEach(function (p) { getImg(p.src); }); }
      }
    } catch (e) { /* noop */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
