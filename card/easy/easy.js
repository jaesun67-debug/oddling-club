/* 《Visit Your Story》 초간단 카드 — /card/easy/easy.js
 * "선택하고 이름만 딱 치면 끝."
 *   ① 상황 칩(새해·생일·축하·안부·응원) → ② 카드 터치 → ③ 받는 사람 이름 → ④ 카톡으로 바로 보내기 / 사진 저장
 * · 기존 /card/ (index.html · app.js · styles.css) 는 0% 손대지 않는다 — 이 파일은 독립 실행
 * · 이미지·폰트는 전부 ../assets/ 의 이미 배포된 로컬 자산 재사용 (0원 · 새 생성 0)
 * · 카카오 JS SDK 는 첫 사용자 터치 뒤에만 불러온다 (첫 로딩 외부 요청은 GoatCounter 1줄뿐)
 */
(function () {
  'use strict';

  var V = '20261231bq';   // 2026-12-31: /card/easy/ 히어로 4개국어(한글·EN·日本語·中文) 토글 + EN 돈벼락 3총사·JP 금복이·CN 통실이 라이브 (0원)
  var ASSET = '../assets/';
  var STAGE_W = 960, STAGE_H = 720;
  var FONT = '"OD Jua","Do Hyeon","Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var FONT_TEXT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif';
  var SHARE_URL = 'https://oddlingclub.com/card/easy/';
  var KAKAO_JS_KEY = 'b16fc742999221899199e9d06a06b15d';   // 공개 JavaScript 키 (/card/app.js 와 동일 · 프론트 공개 값)
  var KAKAO_SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
  var DEFAULT_POSTER = { url: 'https://oddlingclub.com/assets/posters/06_hongmi_2027_newyear.jpg', w: 854, h: 480 };
  var RIBBON_BOTTOM = 676;   // 리본 아래변 — 맨 아래 꼬리표(682~710)와 겹치지 않는다
  var STAMP_TEXT = '🐾 oddlingclub.com/card/easy';

  // ============================================================
  // 1. 스프라이트 (../assets/ 실재 파일 · bbox = 440px 스프라이트 알파 실측값 · /card/app.js 와 동일 수치)
  // ============================================================
  var SPR = {
    // 로지 (poses/) — 구 홍미
    hongmi_sebae:  ['poses/hongmi_h02.webp', [26, 33, 409, 411]],
    hongmi_greet:  ['poses/hongmi_h03.webp', [62, 23, 381, 416]],
    hongmi_heart:  ['poses/hongmi_h06.webp', [50, 25, 385, 414]],
    hongmi_hooray: ['poses/hongmi_h08.webp', [76, 27, 359, 412]],
    hongmi_clap:   ['poses/hongmi_h09.webp', [52, 25, 388, 412]],
    hongmi_dance1: ['poses/hongmi_dance_1.webp', [88, 31, 352, 409]],
    hongmi_dance2: ['poses/hongmi_dance_2.webp', [86, 31, 354, 409]],
    // 렉스 (worlds/dino/)
    rex_dance1: ['worlds/dino/rex_dance_1.webp', [67, 13, 373, 427]],
    rex_dance2: ['worlds/dino/rex_dance_2.webp', [68, 13, 372, 427]],
    // 보슬이 (worlds/oddling/boya7_*) — 구 뽀야 · 파일키 boya7 유지
    boya_hi:     ['worlds/oddling/boya7_hi.webp', [55, 8, 384, 432]],
    boya_happy:  ['worlds/oddling/boya7_happy.webp', [55, 8, 384, 432]],
    boya_thanks: ['worlds/oddling/boya7_thanks.webp', [55, 8, 384, 432]],
    boya_candy:  ['worlds/oddling/boya7_candy.webp', [130, 23, 309, 431]],
    // 금복이 · 통실이(구 복돼지 · 파일키 bokdwaji 유지)
    geumbok_sebae: ['worlds/oddling/geumbok_sebae.webp', [27, 37, 412, 407]],
    geumbok_cheer: ['worlds/oddling/geumbok_cheer.webp', [60, 27, 384, 413]],
    geumbok_wave:  ['worlds/oddling/geumbok_wave.webp', [82, 24, 360, 415]],
    bokdwaji_sebae: ['worlds/oddling/bokdwaji_sebae.webp', [27, 29, 413, 412]],
    bokdwaji_coins: ['worlds/oddling/bokdwaji_coins.webp', [43, 23, 397, 414]],
    // 친구들
    chonky:        ['worlds/oddling/chonky.webp', [89, 26, 348, 410]],
    naeiljjin_p2:  ['worlds/oddling/naeiljjin_p2.webp', [56, 30, 390, 411]],
    pista_p2:      ['worlds/oddling/pista_p2.webp', [41, 25, 393, 411]],
    mashu_p1:      ['worlds/oddling/mashu_p1.webp', [85, 26, 358, 413]],
    tiger_cheer:   ['worlds/oddling/tiger_cheer.webp', [71, 31, 373, 414]],
    panda_cheer:   ['worlds/oddling/panda_cheer.webp', [46, 30, 395, 414]],
    babyember_cheer: ['worlds/oddling/babyember_cheer.webp', [31, 33, 409, 407]]
  };
  Object.keys(SPR).forEach(function (k) {
    SPR[k] = { src: ASSET + SPR[k][0] + '?v=' + V, bbox: SPR[k][1] };
  });
  function bgSrc(file) { return ASSET + 'bg/' + file + '.webp?v=' + V; }

  // ============================================================
  // 2. 상황 5종 × 카드 4장 = 20장 (전부 ../assets/ 의 기존 배경·스프라이트 재사용 · 0원)
  //    cx = 캐릭터 bbox 가로 중심, size = 440 기준 그리기 크기 (기본 400)
  // ============================================================
  var CATS = [
    { id: 'newyear',  label: '새해' },
    { id: 'birthday', label: '생일' },
    { id: 'cheer',    label: '축하' },
    { id: 'hello',    label: '안부' },
    { id: 'hwaiting', label: '응원' }
  ];

  var TEMPLATES = [
    // 🌅 새해
    { id: 'ny1', cat: 'newyear', name: '보슬이 눈사람', bg: 'bg_felt_snowvillage',
      chars: [{ k: 'boya_hi', cx: 700, size: 400 }],
      msg: '새해 복 많이 받으세요!' },
    { id: 'ny2', cat: 'newyear', name: '금복이 대박', bg: 'bg_golden',
      chars: [{ k: 'geumbok_cheer', cx: 700, size: 400 }],
      msg: '올해 대박 나세요!' },
    { id: 'ny3', cat: 'newyear', name: '로지×렉스 댄스', bg: 'bg_party',
      chars: [{ k: 'hongmi_dance2', cx: 270, size: 392 }, { k: 'rex_dance1', cx: 672, size: 392 }],
      msg: '신나는 새해!' },
    { id: 'ny4', cat: 'newyear', name: '통실이 세배', bg: 'bg_felt_hanok',
      chars: [{ k: 'bokdwaji_sebae', cx: 700, size: 400 }],
      msg: '복 많이 받으세요!' },

    // 🎂 생일
    { id: 'bd1', cat: 'birthday', name: '로지 생일', bg: 'bg_birthday',
      chars: [{ k: 'hongmi_hooray', cx: 700, size: 400 }],
      msg: '생일 축하해요!\n행복한 하루 되세요!' },
    { id: 'bd2', cat: 'birthday', name: '컵케이크 생일', bg: 'bg_cake',
      chars: [{ k: 'pista_p2', cx: 700, size: 400 }],
      msg: '생일 축하해요!\n항상 사랑해요!' },
    { id: 'bd3', cat: 'birthday', name: '보슬이 생일', bg: 'bg_cheer',
      chars: [{ k: 'boya_candy', cx: 700, size: 420 }],
      msg: '생일 축하해요!\n오늘 주인공!' },
    { id: 'bd4', cat: 'birthday', name: '금복이 생일', bg: 'bg_themepark',
      chars: [{ k: 'geumbok_wave', cx: 700, size: 400 }],
      msg: '생일 축하해요!\n대박 나세요!' },

    // 🎉 축하
    { id: 'ch1', cat: 'cheer', name: '로지×렉스 축하', bg: 'bg_party',
      chars: [{ k: 'hongmi_dance1', cx: 270, size: 392 }, { k: 'rex_dance2', cx: 672, size: 392 }],
      msg: '진심으로 축하해요!\n최고예요!' },
    { id: 'ch2', cat: 'cheer', name: '금복이 합격', bg: 'bg_spacestation',
      chars: [{ k: 'geumbok_sebae', cx: 700, size: 400 }],
      msg: '축하드려요!\n정말 최고예요!' },
    { id: 'ch3', cat: 'cheer', name: '판다 축하', bg: 'bg_hanok',
      chars: [{ k: 'panda_cheer', cx: 700, size: 400 }],
      msg: '축하해요!\n정말 잘했어요!' },
    { id: 'ch4', cat: 'cheer', name: '로지 박수', bg: 'bg_cloudtrain',
      chars: [{ k: 'hongmi_clap', cx: 700, size: 400 }],
      msg: '짝짝짝! 축하해요!' },

    // 💛 안부
    { id: 'hl1', cat: 'hello', name: '보슬이×뚱냥이 사랑', bg: 'bg_moon',
      chars: [{ k: 'boya_thanks', cx: 270, size: 388 }, { k: 'chonky', cx: 672, size: 388 }],
      msg: '오늘도 사랑해요!' },
    { id: 'hl2', cat: 'hello', name: '로지 카페', bg: 'bg_cafe',
      chars: [{ k: 'hongmi_heart', cx: 700, size: 400 }],
      msg: '잘 지내죠?\n보고 싶어요!' },
    { id: 'hl3', cat: 'hello', name: '마슈 하트', bg: 'bg_felt_cafe',
      chars: [{ k: 'mashu_p1', cx: 700, size: 400 }],
      msg: '잘 지내죠?\n늘 건강하세요!' },
    { id: 'hl4', cat: 'hello', name: '고양이 카페 안부', bg: 'bg_catcafe',
      chars: [{ k: 'boya_hi', cx: 270, size: 388 }, { k: 'chonky', cx: 672, size: 388 }],
      msg: '잘 지내죠?\n오늘도 좋은 하루!' },

    // 💪 응원
    { id: 'hw1', cat: 'hwaiting', name: '내일찐 화이팅', bg: 'bg_praise',
      chars: [{ k: 'naeiljjin_p2', cx: 700, size: 400 }],
      msg: '오늘도 화이팅!' },
    { id: 'hw2', cat: 'hwaiting', name: '로지 딸기 응원', bg: 'bg_strawberry',
      chars: [{ k: 'hongmi_greet', cx: 700, size: 400 }],
      msg: '힘내세요!\n잘 될 거예요!' },
    { id: 'hw3', cat: 'hwaiting', name: '복호랑이 응원', bg: 'bg_ocean',
      chars: [{ k: 'tiger_cheer', cx: 700, size: 400 }],
      msg: '힘차게!\n응원해요!' },
    { id: 'hw4', cat: 'hwaiting', name: '아기 엠버 응원', bg: 'bg_onsen',
      chars: [{ k: 'babyember_cheer', cx: 700, size: 400 }],
      msg: '오늘도 수고했어요!\n힘내요!' }
  ];

  function byId(id) { for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i]; return null; }

  // ============================================================
  // 3. 상태 · 이미지 캐시
  // ============================================================
  var state = { cat: 'newyear', tplId: 'ny1', name: '' };
  var imgCache = {};
  function getImg(src) {
    var e = imgCache[src];
    if (e) return e;
    var img = new Image();
    img.decoding = 'async';
    e = { img: img, ok: false, failed: false };
    e.p = new Promise(function (res) {
      img.onload = function () { e.ok = true; res(img); };
      img.onerror = function () { e.failed = true; res(null); };
      img.src = src;
    });
    imgCache[src] = e;
    return e;
  }
  function readyImg(src) {
    var e = imgCache[src];
    return (e && e.ok && e.img.complete && e.img.naturalWidth) ? e.img : null;
  }
  function tplSrcs(tpl) {
    var a = [bgSrc(tpl.bg)];
    tpl.chars.forEach(function (c) { a.push(SPR[c.k].src); });
    return a;
  }
  function loadTpl(tpl) {
    return Promise.all(tplSrcs(tpl).map(function (s) { return getImg(s).p; }));
  }

  // ============================================================
  // 4. 그리기 (960×720 논리 좌표 → 1280×960 캔버스 · 회전 0° 수평 · 정적)
  // ============================================================
  function fontStr(fs) { return fs + 'px ' + FONT; }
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
  function cover(ctx, img, dx, dy, dw, dh) {
    var iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return false;
    var s = Math.max(dw / iw, dh / ih);
    var sw = dw / s, sh = dh / s;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
    return true;
  }

  // 리본 레이아웃 — 글씨가 길면 글씨를 줄이고, 그래도 넘치면 칩 밖으로 안 나가게 맞춘다
  function layoutRibbon(ctx, msg) {
    var lines = String(msg || '').replace(/\r/g, '').split('\n').filter(function (s) { return s.trim() !== ''; });
    if (!lines.length) return null;
    if (lines.length > 2) lines = lines.slice(0, 2);
    var fs = lines.length === 1 ? 58 : 50;
    var MAXW = 780;
    ctx.save();
    ctx.font = fontStr(fs);
    var tw = 0, i;
    for (i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    if (tw > MAXW) {
      fs = Math.max(26, Math.floor(fs * MAXW / tw));
      ctx.font = fontStr(fs);
      tw = 0;
      for (i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    }
    ctx.restore();
    var n = lines.length;
    var lineH = n === 1 ? 0 : Math.round(fs * 1.18);
    var h = n === 1 ? Math.round(fs * 1.2 + 30) : Math.round(lineH + fs * 0.92 + 30);
    var w = Math.min(900, Math.round(tw + 92));
    var top = RIBBON_BOTTOM - h;
    return { lines: lines, n: n, fs: fs, tw: tw, lineH: lineH, w: w, h: h, top: top, cy: top + h / 2, cx: STAGE_W / 2 };
  }

  function drawRibbon(ctx, L) {
    var x = L.cx, cy = L.cy, w = L.w, h = L.h;
    var r = L.n === 1 ? h / 2 : Math.min(34, h * 0.28);
    // 그림자 + 크림 알약
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.28)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 7;
    rr(ctx, x - w / 2, cy - h / 2, w, h, r);
    ctx.fillStyle = 'rgba(255,251,243,0.95)';
    ctx.fill();
    ctx.restore();
    // 얇은 테두리
    rr(ctx, x - w / 2 + 1.5, cy - h / 2 + 1.5, w - 3, h - 3, Math.max(2, r - 1.5));
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(190,150,105,0.45)';
    ctx.stroke();
    // 글씨 (짙은 갈색 · 0° 수평)
    ctx.save();
    ctx.fillStyle = '#4a2c1c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = fontStr(L.fs);
    for (var i = 0; i < L.n; i++) {
      var yy = L.n === 1 ? cy + L.fs * 0.03 : cy + (i - (L.n - 1) / 2) * L.lineH + L.fs * 0.03;
      ctx.fillText(L.lines[i], x, yy);
    }
    ctx.restore();
  }

  function drawChar(ctx, c, gy) {
    var sp = SPR[c.k];
    if (!sp) return;
    var img = readyImg(sp.src);
    if (!img) return;
    var b = sp.bbox;
    var D = c.size || 400, K = D / 440;
    var cx = c.cx, y = gy;
    var bw = (b[2] - b[0]) * K;
    // 부드러운 바닥 그림자
    var sr = Math.max(70, bw * 0.46);
    ctx.save();
    ctx.translate(cx + 6, y + 4);
    ctx.scale(1, 0.24);
    var g = ctx.createRadialGradient(0, 0, sr * 0.12, 0, 0, sr);
    g.addColorStop(0, 'rgba(30,18,8,0.34)');
    g.addColorStop(0.55, 'rgba(30,18,8,0.16)');
    g.addColorStop(1, 'rgba(30,18,8,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // 스프라이트 (bbox 아래변 = 발끝을 gy 에 · bbox 가로 중심을 cx 에)
    ctx.save();
    ctx.translate(cx, y);
    if (c.flip) ctx.scale(-1, 1);
    try { ctx.imageSmoothingQuality = 'high'; } catch (e) { /* noop */ }
    ctx.drawImage(img, -((b[0] + b[2]) / 2) * K, -b[3] * K, D, D);
    ctx.restore();
  }

  // 받는 사람 이름표 — 왼쪽 위 크림 알약 "To. 사랑이" (0° 수평 · 길면 글씨가 줄어들고, 그래도 길면 …)
  function layoutName(ctx, name) {
    var nm = String(name || '').replace(/\s+/g, ' ').trim();
    if (!nm) return null;
    var PADX = 24, MAXW = 600, text = 'To. ' + nm, fs = 40, tw = 0;
    ctx.save();
    while (fs > 22) {
      ctx.font = fontStr(fs);
      tw = ctx.measureText(text).width;
      if (tw + PADX * 2 <= MAXW) break;
      fs -= 2;
    }
    ctx.font = fontStr(fs);
    tw = ctx.measureText(text).width;
    if (tw + PADX * 2 > MAXW) {
      var t = nm;
      while (t.length > 1 && ctx.measureText('To. ' + t + '…').width + PADX * 2 > MAXW) t = t.slice(0, -1);
      text = 'To. ' + t + '…';
      tw = ctx.measureText(text).width;
    }
    ctx.restore();
    var h = Math.round(fs * 1.52);
    var x = 26, y = 24, w = Math.round(tw + PADX * 2);
    return { text: text, fs: fs, x: x, y: y, w: w, h: h, padx: PADX, tw: tw, cy: y + h / 2 };
  }

  function drawNamePlate(ctx, NL) {
    if (!NL) return;
    var x = NL.x, y = NL.y, w = NL.w, h = NL.h, r = h / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(70,40,20,0.24)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 5;
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = 'rgba(255,251,243,0.95)';
    ctx.fill();
    ctx.restore();
    rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, Math.max(2, r - 1.5));
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(190,150,105,0.45)';
    ctx.stroke();
    ctx.save();
    ctx.fillStyle = '#4a2c1c';
    ctx.font = fontStr(NL.fs);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(NL.text, x + NL.padx, NL.cy + NL.fs * 0.04);
    ctx.restore();
  }

  // 내보내기 전용 꼬리표 (미리보기엔 안 보임) — /card/ 와 같은 은근한 크림 알약
  function drawStamp(ctx) {
    var fs = 14.4;
    ctx.save();
    ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
    var tw = ctx.measureText(STAMP_TEXT).width;
    var w = Math.ceil(tw + 25), h = 28, x = STAGE_W - 10 - w, y = STAGE_H - 10 - h;
    ctx.shadowColor = 'rgba(70,40,20,0.16)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2.5;
    rr(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = 'rgba(250,244,234,0.86)';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    rr(ctx, x, y, w, h, h / 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(160,125,85,0.26)';
    ctx.stroke();
    ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(112,86,66,0.86)';
    ctx.fillText(STAMP_TEXT, x + w / 2, y + h / 2 + 0.6);
    ctx.restore();
  }

  var lastDraw = null;   // 검증용 — 마지막으로 그린 리본·이름표·캐릭터 좌표 (읽기 전용)

  function drawScene(ctx, W, H, tpl, name, stamp) {
    var k = W / STAGE_W;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    // 1) 배경 (4:3 · 살짝 여유 있게 꽉 채움)
    var bg = readyImg(bgSrc(tpl.bg));
    if (!bg || !cover(ctx, bg, -16, -12, STAGE_W + 32, STAGE_H + 24)) {
      ctx.fillStyle = '#EADFCB';
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }

    // 2) 은은한 비네트 — 가장자리만 살짝 가라앉혀 가운데가 빛나게
    var vg = ctx.createRadialGradient(480, 320, 250, 480, 360, 640);
    vg.addColorStop(0, 'rgba(30,18,8,0)');
    vg.addColorStop(0.72, 'rgba(30,18,8,0)');
    vg.addColorStop(1, 'rgba(30,18,8,0.16)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // 3) 리본 레이아웃 먼저 → 캐릭터 발끝은 리본 위에 서게
    var RL = layoutRibbon(ctx, tpl.msg);
    var gy = RL ? Math.min(560, RL.top - 12) : 560;

    // 4) 캐릭터
    for (var i = 0; i < tpl.chars.length; i++) drawChar(ctx, tpl.chars[i], gy);

    // 5) 리본 → 이름표 → (내보내기만) 꼬리표
    if (RL) drawRibbon(ctx, RL);
    var NL = layoutName(ctx, name);
    drawNamePlate(ctx, NL);
    if (stamp) drawStamp(ctx);

    ctx.restore();

    lastDraw = { tpl: tpl.id, ribbon: RL, name: NL, gy: gy, w: W, h: H };
  }

  // ============================================================
  // 5. 화면 요소 · 상태 표시
  // ============================================================
  var $ = function (id) { return document.getElementById(id); };
  var stage = $('stage'), sctx = stage.getContext('2d'), stageCard = stage.parentNode;
  var gridEl = $('grid'), catsEl = $('cats'), nameInput = $('name-input');
  var statusEl = $('status');

  var statusTimer = 0;
  function setStatus(text, warn) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.hidden = !text;
    statusEl.className = 'status' + (warn ? ' warn' : '');
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = 0; }
    if (text && !warn) statusTimer = setTimeout(function () { statusEl.hidden = true; statusEl.textContent = ''; }, 7000);
  }

  function renderStage() {
    var tpl = byId(state.tplId);
    if (!tpl) return;
    drawScene(sctx, stage.width, stage.height, tpl, state.name, false);
    var nm = state.name.trim();
    stage.setAttribute('aria-label', (nm ? nm + '에게 보내는 ' : '') + tpl.name + ' 카드 미리보기 — ' + tpl.msg.replace(/\n/g, ' '));
  }

  function renderGrid() {
    var list = TEMPLATES.filter(function (t) { return t.cat === state.cat; });
    gridEl.innerHTML = '';
    list.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tpl' + (t.id === state.tplId ? ' is-on' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', t.id === state.tplId ? 'true' : 'false');
      b.setAttribute('aria-label', t.name + ' — ' + t.msg.replace(/\n/g, ' '));
      b.dataset.id = t.id;
      var wrap = document.createElement('span');
      wrap.className = 'tpl-thumbwrap';
      var img = document.createElement('img');
      img.className = 'tpl-thumb';
      img.width = 480; img.height = 360;
      img.loading = 'lazy'; img.decoding = 'async';
      img.alt = '';
      img.src = 'thumbs/' + t.id + '.webp?v=' + V;
      var ck = document.createElement('span');
      ck.className = 'tpl-check';
      ck.setAttribute('aria-hidden', 'true');
      ck.textContent = '✓';
      wrap.appendChild(img);
      wrap.appendChild(ck);
      var nm = document.createElement('span');
      nm.className = 'tpl-name';
      nm.textContent = t.name;
      b.appendChild(wrap);
      b.appendChild(nm);
      gridEl.appendChild(b);
    });
  }

  function syncGridSelected() {
    var kids = gridEl.children;
    for (var i = 0; i < kids.length; i++) {
      var on = kids[i].dataset.id === state.tplId;
      kids[i].classList.toggle('is-on', on);
      kids[i].setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  var selToken = 0;
  function selectTemplate(id) {
    var tpl = byId(id);
    if (!tpl) return;
    state.tplId = id;
    syncDecoLink();
    syncGridSelected();
    var token = ++selToken;
    var loaded = tplSrcs(tpl).every(function (s) { return !!readyImg(s); });
    if (loaded) {
      stageCard.classList.remove('is-loading');
      renderStage();
      return;
    }
    stageCard.classList.add('is-loading');
    loadTpl(tpl).then(function () {
      if (token !== selToken) return;
      stageCard.classList.remove('is-loading');
      renderStage();
    });
  }

  function setCat(cat) {
    if (!cat || cat === state.cat) return;
    state.cat = cat;
    for (var i = 0; i < catsEl.children.length; i++) {
      var b = catsEl.children[i], on = b.dataset.cat === cat;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var first = TEMPLATES.filter(function (t) { return t.cat === cat; })[0];
    if (first) state.tplId = first.id;
    renderGrid();
    if (first) selectTemplate(first.id);
  }

  catsEl.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.cat') : null;
    if (b && b.dataset.cat) { warmKakao(); setCat(b.dataset.cat); }
  });
  gridEl.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.tpl') : null;
    if (b && b.dataset.id) { warmKakao(); selectTemplate(b.dataset.id); }
  });

  var nameRaf = 0;
  nameInput.addEventListener('input', function () {
    state.name = nameInput.value;
    syncDecoLink();
    if (nameRaf) return;
    nameRaf = requestAnimationFrame(function () { nameRaf = 0; renderStage(); });
  });
  nameInput.addEventListener('focus', warmKakao);
  nameInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); } });

  // ============================================================
  // 5-B. ✏️ 꾸미기 → /card/ 전체 편집기 (20261230ay · 이름칸 위 버튼 20261230az · 0원)
  //   고른 카드(캐릭터·배경·받는 사람 이름·문구)를 그대로 들고
  //   ../?from=easy&char=…&bg=…&to=…&msg=…&tpl=… 로 이동한다 (card/app.js applyEasyQuery 가 복원)
  // ============================================================
  var CARD_CHAR = { hongmi: 'hongmi', rex: 'rex', boya: 'boya7', geumbok: 'geumbok', bokdwaji: 'bokdwaji',
    chonky: 'chonky', naeiljjin: 'naeiljjin', pista: 'pista', mashu: 'mashu', tiger: 'tiger', panda: 'panda', babyember: 'babyember' };
  var CARD_BG = { felt_hanok: 'felthanok', felt_snowvillage: 'feltsnow', felt_cafe: 'feltcafe' };
  function cardCharOf(k) { return CARD_CHAR[String(k || '').split('_')[0]] || ''; }
  function cardBgOf(bg) { var raw = String(bg || '').replace(/^bg_/, ''); return CARD_BG[raw] || raw; }
  function decoHref() {
    var tpl = byId(state.tplId);
    if (!tpl) return '../';
    var q = ['from=easy'];
    var keys = tpl.chars.map(function (c) { return cardCharOf(c.k); }).filter(function (k) { return !!k; });
    if (keys[0]) q.push('char=' + encodeURIComponent(keys[0]));
    if (keys[1] && keys[1] !== keys[0]) q.push('left=' + encodeURIComponent(keys[1]));
    q.push('bg=' + encodeURIComponent(cardBgOf(tpl.bg)));
    var nm = String(state.name || '').trim();
    if (nm) q.push('to=' + encodeURIComponent(nm));
    var msg = String(tpl.msg || '').trim();
    if (msg) q.push('msg=' + encodeURIComponent(msg));
    q.push('tpl=' + encodeURIComponent(tpl.id));
    return '../?' + q.join('&');
  }
  var decoBtn = $('deco-btn'), decoBtnName = $('deco-btn-name'), moreLink = document.querySelector('.foot .more');
  function syncDecoLink() {
    var url = decoHref();
    if (decoBtn) decoBtn.setAttribute('href', url);
    if (decoBtnName) decoBtnName.setAttribute('href', url);
    if (moreLink) moreLink.setAttribute('href', url);
  }

  // ============================================================
  // 6. 내보내기 (1280×960 JPEG)
  // ============================================================
  function exportCanvas() {
    var c = document.createElement('canvas');
    c.width = 1280; c.height = 960;
    drawScene(c.getContext('2d'), 1280, 960, byId(state.tplId) || TEMPLATES[0], state.name, true);
    return c;
  }
  function exportBlob() {
    return new Promise(function (res) {
      var c = exportCanvas();
      if (c.toBlob) c.toBlob(function (b) { res(b); }, 'image/jpeg', 0.92);
      else { var d = c.toDataURL('image/jpeg', 0.92); res(d ? dataUrlToBlob(d) : null); }
    });
  }
  function dataUrlToBlob(d) {
    try {
      var p = d.split(','), bin = atob(p[1]), n = bin.length, u = new Uint8Array(n);
      for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
      return new Blob([u], { type: 'image/jpeg' });
    } catch (e) { return null; }
  }
  function exportFileName() {
    var t = byId(state.tplId) || TEMPLATES[0];
    var n = state.name.trim().replace(/[\\/:*?"<>|]/g, '').slice(0, 16);
    return 'oddling_' + (n ? n + '_' : '') + t.id + '.jpg';
  }
  function triggerDownload(blob, name) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } }, 4000);
      return true;
    } catch (e) { return false; }
  }

  // ---------- 기기 판별 ----------
  function uaStr() { return navigator.userAgent || ''; }
  function isKakaoInApp() { return /KAKAOTALK/i.test(uaStr()); }
  function isInAppBrowser() {
    return /KAKAOTALK|KAKAOSTORY|NAVER|Instagram|FBAN|FBAV|FB_IAB|FB4A|Line\/|TikTok|BytedanceWebview|DaumApps|Threads/i.test(uaStr()) || /;\s*wv\)/i.test(uaStr());
  }
  function isIOS() { return /iPhone|iPad|iPod/i.test(uaStr()) || (/Macintosh/i.test(uaStr()) && navigator.maxTouchPoints > 1); }
  function isMobile() {
    if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone|Opera Mini|IEMobile/i.test(uaStr())) return true;
    if (navigator.userAgentData && navigator.userAgentData.mobile) return true;
    return isIOS();
  }
  function isStandalone() {
    try {
      if (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches || window.matchMedia('(display-mode: fullscreen)').matches)) return true;
    } catch (e) { /* noop */ }
    return navigator.standalone === true;
  }

  // ---------- 사진 저장 ----------
  var pmEl = $('photo-modal'), pmImg = $('pm-img'), pmGuide = $('pm-guide'), pmChrome = $('pm-chrome'), pmClose = $('pm-close');
  function openPhotoModal(src, inApp, downloaded) {
    if (!src) return;
    pmImg.src = src;
    pmGuide.textContent = inApp ? '👇 사진을 꾹~ 눌러 갤러리에 저장하세요!' : (downloaded ? '저장했어요! 🎉 사진을 꾹 눌러 갤러리에 저장할 수도 있어요.' : '👇 사진을 꾹~ 눌러 갤러리에 저장하세요!');
    pmChrome.hidden = !inApp;
    pmEl.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closePhotoModal() {
    pmEl.hidden = true;
    pmImg.removeAttribute('src');
    document.body.style.overflow = '';
  }
  pmClose.addEventListener('click', closePhotoModal);
  $('pm-x').addEventListener('click', closePhotoModal);
  pmChrome.addEventListener('click', function (e) { e.preventDefault(); openInChrome(); });

  var saveBusy = false;
  function onSaveClick() {
    if (saveBusy) return;
    saveBusy = true;
    var btn = $('btn-save');
    btn.disabled = true;
    setStatus('');
    var c = exportCanvas();
    var dataUrl = '';
    try { dataUrl = c.toDataURL('image/jpeg', 0.92); } catch (e) { dataUrl = ''; }
    c.toBlob(function (blob) {
      saveBusy = false;
      btn.disabled = false;
      if (!blob) { setStatus('사진을 만들지 못했어요. 다시 한 번 눌러 주세요.', true); return; }
      if (isInAppBrowser()) { openPhotoModal(dataUrl, true, false); return; }
      if (isMobile()) {
        var ok = false;
        if (!isIOS()) ok = triggerDownload(blob, exportFileName());
        openPhotoModal(dataUrl, false, ok);
        return;
      }
      if (triggerDownload(blob, exportFileName())) setStatus('📸 사진을 저장했어요! (다운로드 폴더)');
      else setStatus('사진을 저장하지 못했어요. 다시 한 번 눌러 주세요.', true);
    }, 'image/jpeg', 0.92);
  }
  $('btn-save').addEventListener('click', onSaveClick);

  // ---------- 링크 복사(폴백) ----------
  function legacyCopy(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t;
      ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select();
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copyText(t) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(t).then(function () { return true; }, function () { return legacyCopy(t); });
    }
    return Promise.resolve(legacyCopy(t));
  }
  function copyLinkFallback(msg) {
    return copyText(SHARE_URL).then(function () {
      setStatus(msg || '링크를 복사했어요! 카톡 대화방에 붙여 넣어 보내세요.');
    });
  }

  // ============================================================
  // 7. 카톡으로 바로 보내기 (Kakao.Share.uploadImage → sendDefault · /card/app.js 와 동일한 검증된 흐름)
  // ============================================================
  var kakaoSdkPromise = null, kakaoWanted = false, kakaoBusy = false;
  function kakaoInit() {
    try {
      if (!window.Kakao || typeof window.Kakao.init !== 'function') return false;
      if (typeof window.Kakao.isInitialized === 'function' && !window.Kakao.isInitialized()) window.Kakao.init(KAKAO_JS_KEY);
      return !!(typeof window.Kakao.isInitialized === 'function' && window.Kakao.isInitialized());
    } catch (e) { return false; }
  }
  function loadKakaoSdk() {
    if (window.Kakao) return Promise.resolve(kakaoInit());
    if (kakaoSdkPromise) return kakaoSdkPromise;
    kakaoSdkPromise = new Promise(function (resolve) {
      try {
        var s = document.createElement('script');
        s.src = KAKAO_SDK;
        s.async = true;
        s.onload = function () { resolve(kakaoInit() || !!window.Kakao); };
        s.onerror = function () { resolve(false); };
        document.head.appendChild(s);
      } catch (e) { resolve(false); }
    });
    return kakaoSdkPromise;
  }
  // 첫 사용자 터치 뒤에만 SDK 를 미리 받아 둔다 (첫 로딩 요청 0 유지 · 버튼 누를 땐 이미 준비)
  function warmKakao() {
    if (kakaoWanted) return;
    kakaoWanted = true;
    setTimeout(function () { loadKakaoSdk(); }, 60);
  }

  function shareTemplate(imageUrl, w, h) {
    var tpl = byId(state.tplId) || TEMPLATES[0];
    var nm = state.name.trim();
    var title = nm ? (nm + '에게 보내는 마음 카드 💌') : '초간단 마음 카드 💌';
    var desc = tpl.msg.replace(/\n/g, ' ');
    var link = { mobileWebUrl: SHARE_URL, webUrl: SHARE_URL };
    return {
      objectType: 'feed',
      content: { title: title, description: desc, imageUrl: imageUrl, imageWidth: w, imageHeight: h, link: link },
      buttons: [{ title: '나도 보내기 →', link: link }]
    };
  }
  function closePreWin(w) { try { if (w && !w.closed) w.close(); } catch (e) { /* noop */ } }

  function onKakaoClick() {
    if (kakaoBusy) return;
    var btn = $('btn-kakao');
    var desktopPopup = !isMobile() && !isInAppBrowser();
    var preWin = null;
    if (desktopPopup) {
      try { preWin = window.open('', 'sharer', 'width=480,height=700,scrollbars=yes,resizable=1'); } catch (e) { preWin = null; }
      if (!preWin) {
        setStatus('팝업이 차단됐어요. 팝업을 허용하고 다시 눌러 주세요.', true);
        copyLinkFallback('링크를 복사했어요! 팝업 차단을 풀고 다시 눌러 주세요.');
        return;
      }
    }
    kakaoBusy = true;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    setStatus('💬 카톡으로 보내는 중…');

    function done() {
      kakaoBusy = false;
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
    }
    function fallbackDefault(why) {
      try {
        var ret = window.Kakao.Share.sendDefault(shareTemplate(DEFAULT_POSTER.url, DEFAULT_POSTER.w, DEFAULT_POSTER.h));
        if (desktopPopup && !ret) {
          closePreWin(preWin);
          setStatus('팝업이 차단됐어요. 팝업을 허용하고 다시 눌러 주세요.', true);
          copyLinkFallback('링크를 복사했어요!');
          return;
        }
        setStatus('카드를 카톡에 올리지 못해 기본 카드로 보내요.');
      } catch (e2) {
        closePreWin(preWin);
        copyLinkFallback('카톡을 열지 못했어요. 링크를 복사했으니 붙여 넣어 보내 주세요.');
      }
      void why;
    }

    loadKakaoSdk().then(function (ok) {
      if (!ok || !window.Kakao || !window.Kakao.Share) {
        closePreWin(preWin);
        done();
        copyLinkFallback('카톡을 열지 못했어요. 링크를 복사했으니 대화방에 붙여 넣어 보내 주세요.');
        return null;
      }
      if (typeof window.Kakao.Share.uploadImage !== 'function') {
        fallbackDefault('no uploadImage');
        done();
        return null;
      }
      return exportBlob().then(function (blob) {
        if (!blob) { closePreWin(preWin); done(); copyLinkFallback(); return; }
        var file;
        try { file = new File([blob], exportFileName(), { type: 'image/jpeg' }); }
        catch (e) { file = null; }
        if (!file) { closePreWin(preWin); done(); copyLinkFallback(); return; }
        var fileList = null;
        try { var dt = new DataTransfer(); dt.items.add(file); fileList = dt.files; } catch (e) { fileList = null; }
        var payload = (fileList && fileList.length) ? fileList : [file];
        return window.Kakao.Share.uploadImage({ file: payload }).then(function (res) {
          var info = res && res.infos && res.infos.original ? res.infos.original : null;
          var url = info && typeof info.url === 'string' ? info.url : '';
          if (!url) throw new Error('uploadImage: no original.url');
          var w = Number(info.width) || 1280, h = Number(info.height) || 960;
          var ret = window.Kakao.Share.sendDefault(shareTemplate(url, w, h));
          done();
          if (desktopPopup && !ret) {
            closePreWin(preWin);
            setStatus('팝업이 차단됐어요. 팝업을 허용하고 다시 눌러 주세요.', true);
            copyLinkFallback('링크를 복사했어요!');
            return;
          }
          setStatus('💌 카톡이 열렸어요! 친구를 골라 보내세요.');
        }, function (err) {
          fallbackDefault(err && (err.code || err.message));
          done();
        });
      });
    }).catch(function (err) {
      closePreWin(preWin);
      done();
      copyLinkFallback('카톡을 열지 못했어요. 링크를 복사했어요.');
      void err;
    });
  }
  $('btn-kakao').addEventListener('click', onKakaoClick);

  // ============================================================
  // 8. 📲 홈 추가 (헤더 알약) + 카톡 인앱 [🌐 크롬으로 열기] intent 폴백
  // ============================================================
  var addBtn = $('a2hs-btn'), addSheet = $('add-sheet');
  var addSheetOpen = false, addDeferred = null, addInstalled = false, addFallbackTimer = 0;

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); addDeferred = e; });
  window.addEventListener('appinstalled', function () { addInstalled = true; addDeferred = null; closeAddSheet(); syncA2hs(); });
  function syncA2hs() { if (addBtn) addBtn.hidden = addInstalled || isStandalone(); }
  function addPlatform() { if (isKakaoInApp()) return 'kakao'; if (isIOS()) return 'ios'; return 'other'; }
  function refreshAddSheet() {
    var p = addPlatform();
    var chromeBtn = $('add-chrome'), manual = $('add-manual'), safe = $('add-safe'), sub = $('add-sub');
    var steps;
    if (p === 'kakao') {
      sub.textContent = '카톡 안에선 바로 안 돼요. 크롬으로 열면 3초면 끝나요!';
      chromeBtn.hidden = false; manual.hidden = true;
      steps = ['오른쪽 아래 ⋮ 를 누르기', "'다른 브라우저로 열기'를 고르기", "열린 브라우저에서 '홈 화면에 추가'를 누르기"];
    } else if (p === 'ios') {
      sub.textContent = '3단계면 끝나요!';
      chromeBtn.hidden = true; manual.hidden = true;
      steps = ['공유 버튼(□↑)을 누르기', "'홈 화면에 추가'를 고르기", "오른쪽 위 '추가'를 누르기"];
    } else {
      sub.textContent = '3단계면 끝나요!';
      chromeBtn.hidden = true; manual.hidden = true;
      steps = ['오른쪽 위 ⋮ 를 누르기', "'홈 화면에 추가' (앱 설치)를 고르기", "'추가'를 누르기"];
    }
    for (var i = 0; i < 3; i++) $('add-s' + (i + 1)).textContent = steps[i];
    safe.hidden = !/Android/i.test(uaStr());
  }
  function openAddSheet() {
    addSheetOpen = true;
    refreshAddSheet();
    addSheet.hidden = false;
    var ok = $('add-ok');
    if (ok) { try { ok.focus(); } catch (e) { /* noop */ } }
  }
  function closeAddSheet() {
    if (!addSheetOpen) return;
    addSheetOpen = false;
    addSheet.hidden = true;
    clearTimeout(addFallbackTimer); addFallbackTimer = 0;
  }
  function onAddClick() {
    if (addDeferred) {
      var ev = addDeferred;
      addDeferred = null;
      try {
        ev.prompt();
        if (ev.userChoice && typeof ev.userChoice.then === 'function') {
          ev.userChoice.then(function (ch) {
            if (ch && ch.outcome === 'accepted') { addInstalled = true; syncA2hs(); }
          }, function () { /* noop */ });
        }
        return;
      } catch (e) { /* 안내 시트로 폴백 */ }
    }
    openAddSheet();
  }
  if (addBtn) addBtn.addEventListener('click', onAddClick);
  $('add-x').addEventListener('click', closeAddSheet);
  $('add-ok').addEventListener('click', closeAddSheet);
  addSheet.addEventListener('click', function (e) { if (e.target === addSheet) closeAddSheet(); });

  // 카톡 인앱 → 크롬 직행 intent (우선) → 1.2초 뒤에도 이 화면이면 카톡 공식 외부 브라우저 열기로 폴백
  function chromeUrls() {
    var target = '';
    try { target = location.origin + location.pathname + location.search; } catch (e) { target = ''; }
    if (!/^https?:\/\//i.test(target)) target = SHARE_URL;
    var scheme = target.indexOf('https:') === 0 ? 'https' : 'http';
    return {
      target: target,
      intent: 'intent://' + target.replace(/^https?:\/\//i, '') + '#Intent;scheme=' + scheme + ';package=com.android.chrome;end',
      fallback: 'kakaotalk://web/openExternal?url=' + encodeURIComponent(target)
    };
  }
  var lastNav = '';
  function tapLink(url) {
    try {
      var a = document.createElement('a');
      a.href = url; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      return true;
    } catch (e) { return false; }
  }
  function openInChrome() {
    var u = chromeUrls();
    lastNav = 'intent';
    tapLink(u.intent);
    clearTimeout(addFallbackTimer);
    addFallbackTimer = setTimeout(function () {
      addFallbackTimer = 0;
      if (document.hidden) return;   // 크롬이 이미 열림
      lastNav = 'fallback';
      var m = $('add-manual');
      if (m) m.hidden = false;
      tapLink(u.fallback);
    }, 1200);
  }
  $('add-chrome').addEventListener('click', openInChrome);

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (addSheetOpen) closeAddSheet();
    else if (nyIsOpen) nyClose();
    else if (!pmEl.hidden) closePhotoModal();
  });

  // ============================================================
  // 8-B. 🎬 2027 새해 인사 영상 6편 (보슬이 · 로지 · 통실이 + 💰금복이 돈벼락 · 로지 돈벼락 · 통실이 돈벼락) — 20261231bq (3×2 대칭 배치 · [한글 | EN | 日本語 | 中文] 4개국어 토글 · 0원)
  //   · 맨 위 hero 썸네일 탭 → 오버레이 플레이어 (preload="none" · 열 때만 로드 · 음소거 토글)
  //   · 카톡 1탭: Kakao.Share.sendDefault (선택한 캐릭터 썸네일 + ?v= 딥링크)
  //   · 저장: Android Web Share(파일) 우선 → <a download> 폴백 · 카톡 인앱은 크롬 열기 안내 한 줄
  //   · ?v=bosul|rozy|tongsil|geumbok|rozy_gold|tongsil_gold 딥링크로 들어오면 그 영상이 바로 열려 재생 + 저장
  //   · 🌍 20261231bq: 4개국어(ko·en·jp·cn) — EN 돈벼락 3총사 = 영문 영상 / JP 금복이 = 일본어 영상 / CN 통실이 = 중국어 영상
  //   · JP·CN 에서 원어 영상이 없는 나머지 편은 영문 영상·썸네일 + 일본어·중국어 UI 라벨, 대표 1편을 맨 앞·크게
  // ============================================================
  var NY_BASE = 'https://oddlingclub.com/card/easy/';
  // 🌍 20261231bq: 한글(ko) · English(en) · 日本語(jp) · 中文(cn) 네 벌 — 이름·한 줄 소개·영상·썸네일·포스터·저장 파일명
  var NY = {
    bosul: { id: 'bosul', w: 720, h: 1280,
      ko: { name: '보슬이', sub: '에취! 재채기 + 새해 인사', video: 'ny/bosul_2027.mp4', thumb: 'ny/bosul_2027_thumb.webp?v=' + V, photo: 'ny/bosul_2027.jpg', file: '보슬이_2027_새해인사.mp4', photoFile: '보슬이_2027_새해인사_사진.jpg' },
      en: { name: 'Bosul', sub: 'Achoo! Sneeze + New Year hello', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: 'Bosul_2027_Happy_New_Year.mp4', photoFile: 'Bosul_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'ボスル', sub: 'くしゃみ＋新年のごあいさつ', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: 'ボスル_2027_新年あいさつ.mp4', photoFile: 'ボスル_2027_新年あいさつ_写真.jpg' },
      cn: { name: '波苏', sub: '打喷嚏＋新年问候', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: '波苏_2027_新年问候.mp4', photoFile: '波苏_2027_新年问候_图片.jpg' } },
    rozy: { id: 'rozy', w: 720, h: 1280,
      ko: { name: '로지', sub: '윙크 + 새해 인사', video: 'ny/rozy_2027.mp4', thumb: 'ny/rozy_2027_thumb.webp?v=' + V, photo: 'ny/rozy_2027.jpg', file: '로지_2027_새해인사.mp4', photoFile: '로지_2027_새해인사_사진.jpg' },
      en: { name: 'Rozy', sub: 'Wink + New Year hello', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: 'Rozy_2027_Happy_New_Year.mp4', photoFile: 'Rozy_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'ロージー', sub: 'ウインク＋新年のごあいさつ', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: 'ロージー_2027_新年あいさつ.mp4', photoFile: 'ロージー_2027_新年あいさつ_写真.jpg' },
      cn: { name: '罗西', sub: '眨眼＋新年问候', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: '罗西_2027_新年问候.mp4', photoFile: '罗西_2027_新年问候_图片.jpg' } },
    tongsil: { id: 'tongsil', w: 720, h: 1280,
      ko: { name: '통실이', sub: '폴짝! 새해 인사', video: 'ny/tongsil_2027.mp4', thumb: 'ny/tongsil_2027_thumb.webp?v=' + V, photo: 'ny/tongsil_2027.jpg', file: '통실이_2027_새해인사.mp4', photoFile: '통실이_2027_새해인사_사진.jpg' },
      en: { name: 'Tongsil', sub: 'Hop! New Year hello', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: 'Tongsil_2027_Happy_New_Year.mp4', photoFile: 'Tongsil_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'トンシル', sub: 'ぴょん！新年のごあいさつ', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: 'トンシル_2027_新年あいさつ.mp4', photoFile: 'トンシル_2027_新年あいさつ_写真.jpg' },
      cn: { name: '通实', sub: '蹦蹦！新年问候', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: '通实_2027_新年问候.mp4', photoFile: '通实_2027_新年问候_图片.jpg' } },
    // 💰 20261231bn~bq: 돈벼락 3편 — 카톡본 540×960 · 10s · EN = 영문 영상 / JP 금복이 = 일본어 영상 / CN 통실이 = 중국어 영상
    geumbok: { id: 'geumbok', w: 720, h: 1280,
      ko: { name: '금복이 돈벼락', sub: '대박! 복고양이 돈비', video: 'ny/geumbok_2027.mp4', thumb: 'ny/geumbok_2027_thumb.webp?v=' + V, photo: 'ny/geumbok_2027.jpg', file: '금복이_돈벼락_2027.mp4', photoFile: '금복이_돈벼락_2027_사진.jpg' },
      en: { name: 'Geumbok Gold', sub: 'Lucky cat gold rain', video: 'ny/geumbok_2027_en.mp4', thumb: 'ny/geumbok_2027_en_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_en.jpg', file: 'Geumbok_Gold_2027_Happy_New_Year.mp4', photoFile: 'Geumbok_Gold_2027_Happy_New_Year_photo.jpg' },
      jp: { name: '金運アップ！ 招き猫', sub: '2027年 大吉！ 金運アップ', video: 'ny/geumbok_2027_jp.mp4', thumb: 'ny/geumbok_2027_jp_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_jp.jpg', file: '金運アップ_招き猫_2027.mp4', photoFile: '金運アップ_招き猫_2027_写真.jpg' },
      cn: { name: '招财猫 金运', sub: '2027 大吉！ 招财猫送财', video: 'ny/geumbok_2027_en.mp4', thumb: 'ny/geumbok_2027_en_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_en.jpg', file: '招财猫_金运_2027.mp4', photoFile: '招财猫_金运_2027_图片.jpg' } },
    // 💰 20261231bo: 로지 돈벼락 — 아랫줄 정중앙 센터 · 카톡본 540×960 · 10s · EN = 영문 영상 (v2 깔깔 웃음)
    rozy_gold: { id: 'rozy_gold', w: 720, h: 1280,
      ko: { name: '로지 돈벼락', sub: '2027 붉은 양띠 대박!', video: 'ny/rozy_gold_2027.mp4?v=' + V, thumb: 'ny/rozy_gold_2027_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027.jpg', file: '로지_돈벼락_2027.mp4', photoFile: '로지_돈벼락_2027_사진.jpg' },
      en: { name: 'Rozy Gold', sub: '2027 Red Sheep luck!', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: 'Rozy_Gold_2027_Happy_New_Year.mp4', photoFile: 'Rozy_Gold_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'ロージー 金運', sub: '2027 ひつじ年 大吉！', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: 'ロージー_金運_2027.mp4', photoFile: 'ロージー_金運_2027_写真.jpg' },
      cn: { name: '罗西 金运', sub: '2027 红羊年 大吉！', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: '罗西_金运_2027.mp4', photoFile: '罗西_金运_2027_图片.jpg' } },
    tongsil_gold: { id: 'tongsil_gold', w: 720, h: 1280,
      ko: { name: '통실이 돈벼락', sub: '대박! 복돼지 돈비', video: 'ny/tongsil_gold_2027.mp4', thumb: 'ny/tongsil_gold_2027_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027.jpg', file: '통실이_돈벼락_2027.mp4', photoFile: '통실이_돈벼락_2027_사진.jpg' },
      en: { name: 'Tongsil Gold', sub: 'Lucky pig gold rain', video: 'ny/tongsil_gold_2027_en.mp4', thumb: 'ny/tongsil_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_en.jpg', file: 'Tongsil_Gold_2027_Happy_New_Year.mp4', photoFile: 'Tongsil_Gold_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'トンシル 金運', sub: '2027年 大吉！ 福ぶたの金運', video: 'ny/tongsil_gold_2027_en.mp4', thumb: 'ny/tongsil_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_en.jpg', file: 'トンシル_金運_2027.mp4', photoFile: 'トンシル_金運_2027_写真.jpg' },
      cn: { name: '恭喜发财！ 金猪', sub: '2027 暴富！ 金猪送财', video: 'ny/tongsil_gold_2027_cn.mp4', thumb: 'ny/tongsil_gold_2027_cn_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_cn.jpg', file: '恭喜发财_金猪_2027.mp4', photoFile: '恭喜发财_金猪_2027_图片.jpg' } }
  };
  var NY_ORDER = ['bosul', 'rozy', 'tongsil', 'geumbok', 'rozy_gold', 'tongsil_gold'];
  // 🌍 20261231bq: 언어별 카드 순서·대표로 크게 강조하는 1편 (ko·en 은 기존 3×2 그대로)
  var NY_ORDERS = {
    ko: NY_ORDER,
    en: NY_ORDER,
    jp: ['geumbok', 'bosul', 'rozy', 'tongsil', 'rozy_gold', 'tongsil_gold'],
    cn: ['tongsil_gold', 'bosul', 'rozy', 'tongsil', 'geumbok', 'rozy_gold']
  };
  var NY_FEAT = { jp: 'geumbok', cn: 'tongsil_gold' };
  // 🌍 20261231bl: 히어로 배지·카드·플레이어·저장·공유 문구 — 한글 / English 2벌
  var NY_S = {
    ko: {
      heroAria: '2027 새해 인사 영상 — 보슬이, 로지, 통실이, 금복이 돈벼락, 로지 돈벼락, 통실이 돈벼락',
      badge: '2027 새해 인사 영상 (카톡 1탭 공유)',
      trioAria: '새해 인사 영상 고르기',
      langAria: '언어 선택 — 한글 / English',
      cardAria_bosul: '보슬이 — 에취! 재채기 + 새해 인사 영상 보내기',
      cardAria_rozy: '로지 — 윙크 + 새해 인사 영상 보내기',
      cardAria_tongsil: '통실이 — 폴짝! 새해 인사 영상 보내기',
      cardAria_geumbok: '금복이 돈벼락 — 대박! 복고양이 돈비 영상 보내기',
      cardAria_rozy_gold: '로지 돈벼락 — 2027 붉은 양띠 대박! 영상 보내기',
      cardAria_tongsil_gold: '통실이 돈벼락 — 대박! 복돼지 돈비 영상 보내기',
      alt_bosul: '보슬이 2027 새해 인사', alt_rozy: '로지 2027 새해 인사', alt_tongsil: '통실이 2027 새해 인사',
      alt_geumbok: '금복이 2027 돈벼락', alt_rozy_gold: '로지 2027 돈벼락', alt_tongsil_gold: '통실이 2027 돈벼락',
      videoAria: '2027 새해 인사 영상',
      closeAria: '영상 창 닫기', play: '재생', pause: '일시정지',
      muted: '🔇 무음', sound: '🔊 소리', mute: '음소거', unmute: '소리 켜기',
      kakao: '💬 카톡으로 보내기', save: '📥 영상 저장', photo: '🖼️ 사진 카드 저장',
      note: '카톡 안에선 저장이 잘 안 돼요.', chrome: '🌐 크롬으로 열어 저장',
      prepVideo: '📥 영상 준비 중…', prepPhoto: '📥 사진 카드 준비 중…',
      doneVideo: '📥 영상을 저장했어요!', donePhoto: '🖼️ 사진 카드를 저장했어요!',
      failVideo: '영상을 저장하지 못했어요. 길게 눌러 저장해 보세요.', failPhoto: '사진 카드를 저장하지 못했어요. 길게 눌러 저장해 보세요.',
      shareSheet: '공유 창에서 카톡이나 저장을 골라 주세요!',
      shareFileTitle: '{name} 2027 새해 인사',
      sharing: '💬 카톡으로 보내는 중…', shared: '💌 카톡이 열렸어요! 친구를 골라 보내세요.',
      popupBlocked: '팝업이 차단됐어요. 팝업을 허용하고 다시 눌러 주세요.',
      linkCopied: '카톡을 열지 못했어요. 링크를 복사했으니 대화방에 붙여 넣어 보내 주세요.',
      videoFail: '영상을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.',
      shareTitle: '{name}의 2027 새해 인사 🎬', shareDesc: '{sub} — 누르면 영상이 바로 열려요!', shareBtn: '🎬 영상 보기'
    },
    en: {
      heroAria: '2027 New Year greeting videos — Bosul, Rozy, Tongsil, Geumbok Gold, Rozy Gold, Tongsil Gold',
      badge: '2027 New Year Videos (1-tap Kakao share)',
      trioAria: 'Choose a New Year video',
      langAria: 'Language — Korean / English',
      cardAria_bosul: 'Bosul — Achoo! Sneeze + New Year video',
      cardAria_rozy: 'Rozy — Wink + New Year video',
      cardAria_tongsil: 'Tongsil — Hop! New Year video',
      cardAria_geumbok: 'Geumbok Gold — Lucky cat gold rain video',
      cardAria_rozy_gold: 'Rozy Gold — 2027 Red Sheep luck video',
      cardAria_tongsil_gold: 'Tongsil Gold — Lucky pig gold rain video',
      alt_bosul: 'Bosul — 2027 New Year greeting', alt_rozy: 'Rozy — 2027 New Year greeting', alt_tongsil: 'Tongsil — 2027 New Year greeting',
      alt_geumbok: 'Geumbok Gold — 2027 gold rain greeting', alt_rozy_gold: 'Rozy Gold — 2027 gold rain greeting', alt_tongsil_gold: 'Tongsil Gold — 2027 gold rain greeting',
      videoAria: '2027 New Year greeting video',
      closeAria: 'Close video', play: 'Play', pause: 'Pause',
      muted: '🔇 Muted', sound: '🔊 Sound', mute: 'Mute', unmute: 'Unmute',
      kakao: '💬 Send on KakaoTalk', save: '📥 Save video', photo: '🖼️ Save photo',
      note: 'Saving inside KakaoTalk can fail.', chrome: '🌐 Open in Chrome to save',
      prepVideo: '📥 Preparing video…', prepPhoto: '📥 Preparing photo…',
      doneVideo: '📥 Video saved!', donePhoto: '🖼️ Photo saved!',
      failVideo: "Couldn't save the video. Long-press to save.", failPhoto: "Couldn't save the photo. Long-press to save.",
      shareSheet: 'Choose KakaoTalk or Save in the share sheet!',
      shareFileTitle: '{name} — Happy New Year 2027',
      sharing: '💬 Opening KakaoTalk…', shared: '💌 KakaoTalk is open! Pick a friend to send.',
      popupBlocked: 'Popup blocked. Allow popups and tap again.',
      linkCopied: "Couldn't open KakaoTalk. Link copied — paste it in a chat.",
      videoFail: "Couldn't load the video. Tap again in a moment.",
      shareTitle: '{name} — 2027 New Year Greeting 🎬', shareDesc: '{sub} — tap to play right away!', shareBtn: '🎬 Watch video'
    },
    // 🇯🇵 20261231bq: 日本語 — 금복이 돈벼락(일본어 영상)을 맨 앞·크게, 나머지 편은 영문 영상 + 일본어 UI, 공유는 OS 공유 시트(LINE 등)
    jp: {
      heroAria: '2027 新年あいさつ動画 — 金運アップ！ 招き猫、ボスル、ロージー、トンシル、ロージー 金運、トンシル 金運',
      badge: '2027 新年あいさつ動画（1タップで送る）',
      trioAria: '新年あいさつ動画を選ぶ',
      langAria: '言語を選ぶ — 한글 / EN / 日本語 / 中文',
      cardAria_bosul: 'ボスル — くしゃみ＋新年のごあいさつ動画を送る',
      cardAria_rozy: 'ロージー — ウインク＋新年のごあいさつ動画を送る',
      cardAria_tongsil: 'トンシル — ぴょん！ 新年のごあいさつ動画を送る',
      cardAria_geumbok: '金運アップ！ 招き猫 — 2027年 大吉！ 金運アップ動画を送る',
      cardAria_rozy_gold: 'ロージー 金運 — 2027 ひつじ年 大吉！ 動画を送る',
      cardAria_tongsil_gold: 'トンシル 金運 — 2027年 大吉！ 福ぶたの金運動画を送る',
      alt_bosul: 'ボスル 2027 新年のごあいさつ', alt_rozy: 'ロージー 2027 新年のごあいさつ', alt_tongsil: 'トンシル 2027 新年のごあいさつ',
      alt_geumbok: '金運アップ！ 招き猫 2027 金運動画', alt_rozy_gold: 'ロージー 金運 2027', alt_tongsil_gold: 'トンシル 金運 2027',
      videoAria: '2027 新年あいさつ動画',
      closeAria: '動画を閉じる', play: '再生', pause: '一時停止',
      muted: '🔇 消音', sound: '🔊 音声', mute: '消音', unmute: '音を出す',
      kakao: '📤 LINE・SNSで送る', save: '📥 動画を保存', photo: '🖼️ 写真カードを保存',
      note: 'アプリ内ブラウザでは保存できないことがあります。', chrome: '🌐 Chromeで開いて保存',
      prepVideo: '📥 動画を準備中…', prepPhoto: '📥 写真カードを準備中…',
      doneVideo: '📥 動画を保存しました！', donePhoto: '🖼️ 写真カードを保存しました！',
      failVideo: '動画を保存できませんでした。長押しで保存してみてください。', failPhoto: '写真カードを保存できませんでした。長押しで保存してみてください。',
      shareSheet: '共有シートから LINE や保存を選んでください！',
      shareFileTitle: '{name} 2027 新年のごあいさつ',
      sharing: '💬 送信準備中…', shared: '💌 共有シートが開きました！送る相手を選んでください。',
      popupBlocked: 'ポップアップがブロックされました。許可してからもう一度押してください。',
      linkCopied: 'リンクをコピーしました。LINE などのトークに貼り付けて送ってください。',
      videoFail: '動画を読み込めませんでした。少し待ってからもう一度押してください。',
      shareTitle: '{name} の 2027 新年あいさつ 🎬', shareDesc: '{sub} — 押すとすぐ動画が再生されます！', shareBtn: '🎬 動画を見る'
    },
    // 🇨🇳 20261231bq: 中文(간체) — 통실이 돈벼락(중국어 영상)을 맨 앞·크게, 나머지 편은 영문 영상 + 중국어 UI, 공유는 OS 공유 시트(微信 등)
    cn: {
      heroAria: '2027 新年祝福视频 — 恭喜发财！ 金猪、波苏、罗西、通实、招财猫 金运、罗西 金运',
      badge: '2027 新年祝福视频（一键分享）',
      trioAria: '选择新年祝福视频',
      langAria: '选择语言 — 한글 / EN / 日本語 / 中文',
      cardAria_bosul: '波苏 — 打喷嚏＋新年问候视频',
      cardAria_rozy: '罗西 — 眨眼＋新年问候视频',
      cardAria_tongsil: '通实 — 蹦蹦！新年问候视频',
      cardAria_geumbok: '招财猫 金运 — 2027 大吉！招财猫送财视频',
      cardAria_rozy_gold: '罗西 金运 — 2027 红羊年 大吉！视频',
      cardAria_tongsil_gold: '恭喜发财！ 金猪 — 2027 暴富！金猪送财视频',
      alt_bosul: '波苏 2027 新年问候', alt_rozy: '罗西 2027 新年问候', alt_tongsil: '通实 2027 新年问候',
      alt_geumbok: '招财猫 金运 2027 送财视频', alt_rozy_gold: '罗西 金运 2027', alt_tongsil_gold: '恭喜发财！ 金猪 2027',
      videoAria: '2027 新年祝福视频',
      closeAria: '关闭视频', play: '播放', pause: '暂停',
      muted: '🔇 静音', sound: '🔊 声音', mute: '静音', unmute: '打开声音',
      kakao: '📤 分享到微信 / SNS', save: '📥 保存视频', photo: '🖼️ 保存图片卡片',
      note: '在应用内浏览器里可能无法保存。', chrome: '🌐 用 Chrome 打开并保存',
      prepVideo: '📥 正在准备视频…', prepPhoto: '📥 正在准备图片卡片…',
      doneVideo: '📥 视频已保存！', donePhoto: '🖼️ 图片卡片已保存！',
      failVideo: '视频保存失败。请长按尝试保存。', failPhoto: '图片卡片保存失败。请长按尝试保存。',
      shareSheet: '在分享面板中选择微信或保存！',
      shareFileTitle: '{name} 2027 新年问候',
      sharing: '💬 正在准备分享…', shared: '💌 分享面板已打开！选择要发送的好友。',
      popupBlocked: '弹窗被拦截。请允许弹窗后再按一次。',
      linkCopied: '链接已复制，请粘贴到微信等聊天窗口发送。',
      videoFail: '视频加载失败，请稍后再试。',
      shareTitle: '{name} 的 2027 新年祝福 🎬', shareDesc: '{sub} — 点一下马上播放！', shareBtn: '🎬 观看视频'
    }
  };
  var nyLang = 'ko';
  // 🌍 20261231bq: ?lang=en|jp|cn|ja|zh → ko·en·jp·cn 4개국어 (그 외 값은 한글)
  function nyNormLang(l) {
    l = String(l || '').toLowerCase();
    if (l === 'en') return 'en';
    if (l === 'jp' || l === 'ja') return 'jp';
    if (l === 'cn' || l === 'zh' || l === 'zh-cn' || l === 'zh_cn') return 'cn';
    return 'ko';
  }
  function nyDict(lang) { return NY_S[nyNormLang(lang || nyLang)] || NY_S.ko; }
  function nyT() { return nyDict(nyLang); }
  function nyLoc(c, lang) { var l = nyNormLang(lang || nyLang); return c[l] || c.ko; }
  function nyFill(s, c, lang) {
    var L = nyLoc(c, lang);
    return String(s).replace('{name}', L.name).replace('{sub}', L.sub);
  }
  var nyHero = $('ny-hero'), nvOverlay = $('nv-overlay'), nvStage = $('nv-stage'), nvVideo = $('nv-video');
  var nvTitle = $('nv-title'), nvSub = $('nv-sub'), nvPlay = $('nv-play'), nvMute = $('nv-mute'), nvBarFill = $('nv-bar-fill');
  var nvKakao = $('nv-kakao'), nvSave = $('nv-save'), nvPhoto = $('nv-photo'), nvStatus = $('nv-status');
  var nvNote = $('nv-note'), nvChrome = $('nv-chrome'), nvNoteTxt = $('nv-note-txt'), nvClose = $('nv-x');
  var nyLangWrap = $('ny-lang'), nyBadgeTxt = $('ny-badge-txt');
  var nyCur = null, nyIsOpen = false, nyBusy = false, nyStatusTimer = 0;

  function nyAbs(rel) { return NY_BASE + rel; }

  function nySetStatus(text, warn) {
    if (!nvStatus) return;
    nvStatus.textContent = text || '';
    nvStatus.hidden = !text;
    nvStatus.className = 'nv-status' + (warn ? ' warn' : '');
    if (nyStatusTimer) { clearTimeout(nyStatusTimer); nyStatusTimer = 0; }
    if (text && !warn) nyStatusTimer = setTimeout(function () { nvStatus.hidden = true; nvStatus.textContent = ''; }, 7000);
  }

  function nySyncMute() {
    if (!nvMute || !nvVideo) return;
    var t = nyT(), muted = !!nvVideo.muted;
    nvMute.textContent = muted ? t.muted : t.sound;
    nvMute.setAttribute('aria-label', muted ? t.unmute : t.mute);
    nvMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }

  function nySyncPlay() {
    if (!nvStage || !nvVideo) return;
    var playing = !nvVideo.paused && !nvVideo.ended;
    nvStage.classList.toggle('is-playing', playing);
    if (nvPlay) nvPlay.setAttribute('aria-label', playing ? nyT().pause : nyT().play);
  }

  function nySetSel(id) {
    if (!nyHero) return;
    var cards = nyHero.querySelectorAll('.ny-card');
    for (var i = 0; i < cards.length; i++) {
      var on = cards[i].dataset.v === id;
      cards[i].classList.toggle('is-on', on);
      cards[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  // 재생 시도 → 소리 있는 자동재생이 막히면(NotAllowedError) 음소거로라도 바로 재생 (무음 버튼으로 소리 켜기)
  function nyTryPlay() {
    if (!nvVideo) return;
    try {
      var p = nvVideo.play();
      if (p && typeof p.then === 'function') {
        p.then(function () { nySyncPlay(); }, function (err) {
          if (err && err.name === 'NotAllowedError' && !nvVideo.muted) {
            nvVideo.muted = true; nySyncMute();
            try {
              var p2 = nvVideo.play();
              if (p2 && typeof p2.then === 'function') p2.then(nySyncPlay, nySyncPlay);
            } catch (e2) { nySyncPlay(); }
          } else nySyncPlay();
        });
      }
    } catch (e) { nySyncPlay(); }
  }

  function nyOpen(id, opts) {
    var c = NY[id];
    if (!c || !nvOverlay || !nvVideo) return;
    var L = nyLoc(c);
    opts = opts || {};
    if (nyIsOpen && nyCur && nyCur.id === id) return;
    nyCur = c; nyIsOpen = true;
    nySetSel(id);
    if (nvTitle) nvTitle.textContent = L.name;
    if (nvSub) nvSub.textContent = L.sub;
    try { nvVideo.pause(); } catch (e0) { /* noop */ }
    nvVideo.muted = false;
    nvVideo.poster = L.photo;
    nvVideo.setAttribute('aria-label', L.name + ' — ' + L.sub);
    nvVideo.src = L.video;
    try { nvVideo.load(); } catch (e1) { /* noop */ }
    if (nvBarFill) nvBarFill.style.width = '0%';
    nySyncMute(); nySyncPlay();
    nySetStatus('');
    if (nvNote) { nvNote.hidden = true; nvNote.classList.remove('is-pulse'); }
    nvOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
    try {
      var u = new URL(location.href);
      u.searchParams.set('v', id);
      if (nyLang !== 'ko') u.searchParams.set('lang', nyLang);   // 🌍 20261231bq: 연 언어(EN·JP·CN)를 공유·새로고침에도 유지
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (e2) { /* noop */ }
    if (nyLang === 'ko' || nyLang === 'en') warmKakao();   // JP·CN 은 카카오 SDK 없이 OS 공유 시트만 사용
    if (opts.autoplay !== false) nyTryPlay();
    try { window.scrollTo(0, 0); } catch (e3) { /* noop */ }
  }

  function nyClose() {
    if (!nyIsOpen) return;
    nyIsOpen = false;
    if (nvVideo) {
      try { nvVideo.pause(); } catch (e) { /* noop */ }
      nvVideo.removeAttribute('src');
      nvVideo.removeAttribute('poster');
      try { nvVideo.load(); } catch (e) { /* noop */ }
    }
    if (nvOverlay) nvOverlay.hidden = true;
    document.body.style.overflow = '';
    nySetSel('');
    nySyncPlay();
    nyCur = null;
    nySetStatus('');
    if (nvNote) nvNote.hidden = true;
    try {
      var u = new URL(location.href);
      if (u.searchParams.has('v')) {
        u.searchParams.delete('v');
        var qs = u.searchParams.toString();
        history.replaceState(null, '', u.pathname + (qs ? '?' + qs : '') + u.hash);
      }
    } catch (e2) { /* noop */ }
  }

  // 🌍 20261231bq: 공유 딥링크 — en·jp·cn 은 ?v=bosul&lang=en|jp|cn (받는 사람도 그 언어로 바로 열림)
  function nyShareLink(c, lang) {
    var l = nyNormLang(lang || nyLang);
    return NY_BASE + '?v=' + c.id + (l === 'ko' ? '' : '&lang=' + l);
  }

  function nyShareTemplate(c, lang) {
    var t = nyDict(lang || nyLang), L = nyLoc(c, lang), link = { mobileWebUrl: nyShareLink(c, lang), webUrl: nyShareLink(c, lang) };
    return {
      objectType: 'feed',
      content: {
        title: nyFill(t.shareTitle, c, lang),
        description: nyFill(t.shareDesc, c, lang),
        imageUrl: nyAbs(L.photo),
        imageWidth: c.w,
        imageHeight: c.h,
        link: link
      },
      buttons: [{ title: t.shareBtn, link: link }]
    };
  }

  function nyCopyLink(c) {
    copyText(nyShareLink(c)).then(function () {
      nySetStatus(nyT().linkCopied);
    });
  }

  function nyShare() {
    if (!nyCur || nyBusy) return;
    var t = nyT(), c = nyCur;
    // 🇯🇵🇨🇳 20261231bq: JP·CN 은 카카오 대신 OS 공유 시트(LINE·WeChat 등)로 제목·링크 전송 → 안 되면 링크 복사
    if (nyLang === 'jp' || nyLang === 'cn') {
      var link = nyShareLink(c), title = nyFill(t.shareTitle, c), text = title + ' — ' + nyFill(t.shareDesc, c);
      if (navigator.share && !isKakaoInApp()) {
        nyBusy = true;
        try {
          var sp = navigator.share({ title: title, text: text, url: link });
          if (sp && typeof sp.then === 'function') {
            sp.then(function () { nyBusy = false; nySetStatus(t.shared); }, function (err) {
              nyBusy = false;
              if (err && err.name === 'AbortError') { nySetStatus(''); return; }
              nyCopyLink(c);
            });
          } else { nyBusy = false; nySetStatus(t.shared); }
        } catch (e) { nyBusy = false; nyCopyLink(c); }
      } else nyCopyLink(c);
      return;
    }
    var desktopPopup = !isMobile() && !isInAppBrowser();
    var preWin = null;
    if (desktopPopup) {
      try { preWin = window.open('', 'sharer', 'width=480,height=700,scrollbars=yes,resizable=1'); } catch (e) { preWin = null; }
      if (!preWin) {
        nySetStatus(t.popupBlocked, true);
        return;
      }
    }
    nyBusy = true;
    if (nvKakao) { nvKakao.disabled = true; nvKakao.setAttribute('aria-busy', 'true'); }
    nySetStatus(t.sharing);
    function done() {
      nyBusy = false;
      if (nvKakao) { nvKakao.disabled = false; nvKakao.removeAttribute('aria-busy'); }
    }
    loadKakaoSdk().then(function (ok) {
      if (!ok || !window.Kakao || !window.Kakao.Share || typeof window.Kakao.Share.sendDefault !== 'function') {
        closePreWin(preWin); done(); nyCopyLink(c); return;
      }
      try {
        var ret = window.Kakao.Share.sendDefault(nyShareTemplate(c));
        done();
        if (desktopPopup && !ret) {
          closePreWin(preWin);
          nySetStatus(t.popupBlocked, true);
          return;
        }
        nySetStatus(t.shared);
      } catch (e2) {
        closePreWin(preWin); done(); nyCopyLink(c);
      }
    });
  }

  function nyAnchorDownload(url, name) {
    try {
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      return true;
    } catch (e) { return false; }
  }

  // 저장(영상·사진 카드): 카톡 인앱은 크롬 열기 안내 → Web Share(파일) 우선 → <a download> 폴백
  function nySave(kind) {
    if (!nyCur || nyBusy) return;
    var t = nyT(), c = nyCur, L = nyLoc(c);
    var url = kind === 'photo' ? L.photo : L.video;
    var name = kind === 'photo' ? L.photoFile : L.file;
    var mime = kind === 'photo' ? 'image/jpeg' : 'video/mp4';
    var btn = kind === 'photo' ? nvPhoto : nvSave;
    var prep = kind === 'photo' ? t.prepPhoto : t.prepVideo;
    var doneText = kind === 'photo' ? t.donePhoto : t.doneVideo;
    var failText = kind === 'photo' ? t.failPhoto : t.failVideo;
    if (isKakaoInApp()) {
      if (nvNote) {
        nvNote.hidden = false;
        nvNote.classList.remove('is-pulse');
        void nvNote.offsetWidth;
        nvNote.classList.add('is-pulse');
      }
      nySetStatus('');
      return;
    }
    nyBusy = true;
    if (btn) btn.disabled = true;
    nySetStatus(prep);
    function fin(msg, warn) { nyBusy = false; if (btn) btn.disabled = false; if (msg !== '') nySetStatus(msg, warn); }
    function dl() {
      if (nyAnchorDownload(url, name)) fin(doneText);
      else fin(failText, true);
    }
    if (!(navigator.share && navigator.canShare)) { dl(); return; }
    fetch(url).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.blob();
    }).then(function (blob) {
      var file;
      try { file = new File([blob], name, { type: mime }); } catch (e) { file = null; }
      if (!file || !navigator.canShare({ files: [file] })) throw new Error('no share');
      return navigator.share({ files: [file], title: nyFill(t.shareFileTitle, c) }).then(function () {
        fin(t.shareSheet);
      }, function (err) {
        if (err && err.name === 'AbortError') { fin(''); return; }
        dl();
      });
    }).catch(function () { dl(); });
  }

  if (nyHero) nyHero.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.ny-card') : null;
    if (b && b.dataset.v) nyOpen(b.dataset.v, { autoplay: true });
  });

  if (nvOverlay) {
    nvClose.addEventListener('click', nyClose);
    nvOverlay.addEventListener('click', function (e) { if (e.target === nvOverlay) nyClose(); });
    nvKakao.addEventListener('click', nyShare);
    nvSave.addEventListener('click', function () { nySave('video'); });
    nvPhoto.addEventListener('click', function () { nySave('photo'); });
    nvChrome.addEventListener('click', function () { openInChrome(); });
    nvMute.addEventListener('click', function (e) {
      e.stopPropagation();
      if (!nvVideo) return;
      nvVideo.muted = !nvVideo.muted;
      if (!nvVideo.muted) { try { nvVideo.volume = 1; } catch (er) { /* noop */ } }
      nySyncMute();
    });
    nvStage.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('#nv-mute')) return;
      if (!nvVideo) return;
      if (nvVideo.paused || nvVideo.ended) {
        if (nvVideo.ended) { try { nvVideo.currentTime = 0; } catch (er) { /* noop */ } }
        nyTryPlay();
      } else nvVideo.pause();
      nySyncPlay();
    });
    nvVideo.addEventListener('play', nySyncPlay);
    nvVideo.addEventListener('pause', function () { nySyncPlay(); nySyncMute(); });
    nvVideo.addEventListener('ended', function () { nySyncPlay(); if (nvBarFill) nvBarFill.style.width = '100%'; });
    nvVideo.addEventListener('timeupdate', function () {
      var d = nvVideo.duration;
      if (d && isFinite(d) && nvBarFill) nvBarFill.style.width = Math.max(0, Math.min(100, (nvVideo.currentTime / d) * 100)) + '%';
    });
    nvVideo.addEventListener('error', function () {
      if (!nyIsOpen) return;
      nySetStatus(nyT().videoFail, true);
    });
  }

  // 🌍 20261231bq: 한글 ↔ EN ↔ 日本語 ↔ 中文 즉시 전환 — 히어로 카드(썸네일·이름·소개·aria) + 플레이어 문구·버튼
  //   · 카드 순서(JP=금복이 / CN=통실이 맨 앞) + 대표 카드 크게(.is-feat · .ny-trio.is-focus)
  function nyApplyLang() {
    var t = nyT();
    if (nyHero) {
      nyHero.classList.toggle('is-en', nyLang === 'en');
      nyHero.classList.toggle('is-jp', nyLang === 'jp');
      nyHero.classList.toggle('is-cn', nyLang === 'cn');
      nyHero.setAttribute('aria-label', t.heroAria);
      if (nyBadgeTxt) nyBadgeTxt.textContent = t.badge;
      var trio = nyHero.querySelector('.ny-trio');
      if (trio) {
        trio.setAttribute('aria-label', t.trioAria);
        var order = NY_ORDERS[nyLang] || NY_ORDERS.ko, feat = NY_FEAT[nyLang] || '';
        trio.classList.toggle('is-focus', !!feat);
        for (var k = 0; k < order.length; k++) {
          var el = trio.querySelector('.ny-card[data-v="' + order[k] + '"]');
          if (el) trio.appendChild(el);
        }
        var fc = trio.querySelectorAll('.ny-card');
        for (var k2 = 0; k2 < fc.length; k2++) fc[k2].classList.toggle('is-feat', fc[k2].dataset.v === feat);
      }
      var cards = nyHero.querySelectorAll('.ny-card');
      for (var i = 0; i < cards.length; i++) {
        var b = cards[i], id = b.dataset.v, c = NY[id];
        if (!c) continue;
        var L = nyLoc(c);
        b.setAttribute('aria-label', t['cardAria_' + id]);
        var im = b.querySelector('.ny-thumb img');
        if (im) { if (im.getAttribute('src') !== L.thumb) im.src = L.thumb; im.alt = t['alt_' + id]; }
        var nm = b.querySelector('.ny-name'); if (nm) nm.textContent = L.name;
        var sb = b.querySelector('.ny-sub'); if (sb) sb.textContent = L.sub;
      }
    }
    if (nyLangWrap) {
      nyLangWrap.setAttribute('aria-label', t.langAria);
      var lb = nyLangWrap.querySelectorAll('.ny-lang-btn');
      for (var j = 0; j < lb.length; j++) {
        var on = lb[j].dataset.lang === nyLang;
        lb[j].classList.toggle('is-on', on);
        lb[j].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    if (nvClose) nvClose.setAttribute('aria-label', t.closeAria);
    if (nvVideo && !nyIsOpen) nvVideo.setAttribute('aria-label', t.videoAria);
    if (nvKakao) nvKakao.textContent = t.kakao;
    if (nvSave) nvSave.textContent = t.save;
    if (nvPhoto) nvPhoto.textContent = t.photo;
    if (nvNoteTxt) nvNoteTxt.textContent = t.note;
    if (nvChrome) nvChrome.textContent = t.chrome;
    if (nyIsOpen && nyCur) {
      var O = nyLoc(nyCur);
      if (nvTitle) nvTitle.textContent = O.name;
      if (nvSub) nvSub.textContent = O.sub;
      if (nvVideo) nvVideo.setAttribute('aria-label', O.name + ' — ' + O.sub);
    }
    nySyncMute(); nySyncPlay();
  }

  function nySetLang(lang, opts) {
    opts = opts || {};
    lang = nyNormLang(lang);
    if (nyIsOpen) nyClose();
    nyLang = lang;
    nyApplyLang();
    if (opts.silent) return;
    try {
      var u = new URL(location.href);
      if (nyLang !== 'ko') u.searchParams.set('lang', nyLang); else u.searchParams.delete('lang');
      var qs = u.searchParams.toString();
      history.replaceState(null, '', u.pathname + (qs ? '?' + qs : '') + u.hash);
    } catch (e) { /* noop */ }
  }

  // ?lang=en|jp|cn 이면 처음부터 그 언어(공유 링크로 들어온 외국 손님) — 아니면 한글
  function nyInitLang() {
    var q = '';
    try { q = (new URLSearchParams(location.search).get('lang') || '').toLowerCase(); } catch (e) { q = ''; }
    nyLang = nyNormLang(q);
    nyApplyLang();
  }

  if (nyLangWrap) nyLangWrap.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.ny-lang-btn') : null;
    if (!b || !b.dataset.lang || b.dataset.lang === nyLang) return;
    nySetLang(b.dataset.lang);
  });

  // ?v=bosul|rozy|tongsil|geumbok|rozy_gold|tongsil_gold 딥링크 → 해당 캐릭터 영상이 맨 위에서 바로 선택·오픈·재생
  function nyInitDeepLink() {
    if (!nvOverlay) return;
    var id = '';
    try { id = new URLSearchParams(location.search).get('v') || ''; } catch (e) { id = ''; }
    if (id && NY[id]) setTimeout(function () { nyOpen(id, { autoplay: true }); }, 20);
  }

  // ============================================================
  // 9. 시작
  // ============================================================
  var fontP = Promise.resolve();
  function loadFont() {
    if (!(document.fonts && document.fonts.load)) return Promise.resolve();
    return document.fonts.load('40px "OD Jua"', '새해 복 많이 받으세요 사랑이').then(function () { renderStage(); }, function () { /* noop */ });
  }

  function init() {
    var first = TEMPLATES[0];
    state.cat = first.cat;
    state.tplId = first.id;
    renderGrid();
    syncDecoLink();
    syncA2hs();
    fontP = loadFont();
    stageCard.classList.add('is-loading');
    loadTpl(first).then(function () {
      stageCard.classList.remove('is-loading');
      renderStage();
      window.__easyReady = true;
    });
    nyInitLang();
    nyInitDeepLink();
  }

  // 검증·썸네일 빌드용 읽기 전용 훅
  window.__easy = {
    get state() { return { cat: state.cat, tplId: state.tplId, name: state.name }; },
    decoHref: decoHref,
    syncDecoLink: syncDecoLink,
    templates: TEMPLATES,
    cats: CATS,
    ready: function () { return Promise.all([fontP, loadTpl(byId(state.tplId) || TEMPLATES[0])]).then(function () { renderStage(); }); },
    selectTemplate: selectTemplate,
    setCat: setCat,
    setCatQuiet: function (c) { state.cat = c; },
    get lastDraw() { return lastDraw; },
    bgSrc: bgSrc,
    sprites: SPR,
    renderThumbDataUrl: function (id, w, h) {
      var tpl = byId(id);
      if (!tpl) return Promise.resolve('');
      return loadTpl(tpl).then(function () {
        var c = document.createElement('canvas');
        c.width = w || 480; c.height = h || 360;
        drawScene(c.getContext('2d'), c.width, c.height, tpl, '', false);
        return c.toDataURL('image/png');
      });
    },
    exportDataUrl: function (w, h) {
      var tpl = byId(state.tplId) || TEMPLATES[0];
      return loadTpl(tpl).then(function () {
        var c = document.createElement('canvas');
        c.width = w || 1280; c.height = h || 960;
        drawScene(c.getContext('2d'), c.width, c.height, tpl, state.name, true);
        return c.toDataURL('image/jpeg', 0.92);
      });
    },
    get infra() {
      return { inApp: isInAppBrowser(), kakao: isKakaoInApp(), mobile: isMobile(), ios: isIOS(), standalone: isStandalone(),
        addBtnShown: !!(addBtn && !addBtn.hidden), addSheetOpen: addSheetOpen, lastNav: lastNav, chrome: chromeUrls() };
    },
    ny: {
      ids: NY_ORDER,
      langs: ['ko', 'en', 'jp', 'cn'],
      get lang() { return nyLang; },
      get feat() { return NY_FEAT[nyLang] || ''; },
      get order() { return (NY_ORDERS[nyLang] || NY_ORDER).slice(); },
      info: function (id, lang) {
        var c = NY[id]; if (!c) return null;
        var L = nyLoc(c, lang);
        return { id: c.id, lang: lang || nyLang, name: L.name, sub: L.sub, video: L.video, thumb: L.thumb, photo: L.photo, file: L.file, photoFile: L.photoFile, w: c.w, h: c.h };
      },
      get cur() { return nyCur ? nyCur.id : null; },
      get isOpen() { return nyIsOpen; },
      get busy() { return nyBusy; },
      shareLink: function (id, lang) { return nyShareLink(NY[id] || NY.bosul, lang); },
      shareTemplate: function (id, lang) { return nyShareTemplate(NY[id] || NY.bosul, lang); },
      setLang: function (lang) { nySetLang(lang); },
      show: function (id) { nyOpen(id, { autoplay: true }); },
      close: nyClose
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
