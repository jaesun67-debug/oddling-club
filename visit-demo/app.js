/* 《Visit Your Story》 시운전 체험판 — 100% 브라우저 로컬 (결제 0 · 서버 0 · 사진 업로드 0)
 * 12fps 온투즈 손찢음 종이 스톱모션 디오라마 라이브 미리보기
 * 외부 요청(fetch/XHR/WebSocket) 없음. 사진은 메모리에만 머물고 localStorage에도 저장하지 않음.
 */
(function () {
  'use strict';

  // ============================================================
  // 0. 상수 · 데이터
  // ============================================================
  const STAGE_W = 960, STAGE_H = 720;
  const FPS = 12, FRAME_MS = 1000 / FPS;
  const PAPER = '#F8F4EC', INK = '#4A3B34';
  const FONT_DISPLAY = '"Do Hyeon","Jua","Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const FONT_TEXT = '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  // 포즈 10종 × 2마리 (bbox = 440px 스프라이트 기준, manifest.json 실측값)
  const POSES = {
    pino: [
      { code: 'P23', label: '꽃받침', say: '꽃받침~', hold: 7, hop: 10, sway: 2.0, bbox: [27.5, 36.1, 411.3, 402.1] },
      { code: 'P24', label: '브이', say: '브이!', hold: 6, hop: 8, sway: 2.4, bbox: [54.4, 26.3, 382.6, 410.7] },
      { code: 'P25', label: '볼콕', say: '볼콕!', hold: 6, hop: 6, sway: 2.0, bbox: [35.4, 25.7, 403.9, 411.3] },
      { code: 'P19', label: '박수', say: '짝짝짝!', hold: 6, hop: 13, sway: 2.0, bbox: [42.8, 30.6, 391.7, 413.1] },
      { code: 'P15', label: '만세', say: '만세!', hold: 6, hop: 17, sway: 2.6, bbox: [95.3, 28.7, 345.9, 413.1] },
      { code: 'P9', label: '점프', say: '점프!', hold: 6, hop: 32, sway: 3.2, bbox: [26.3, 43.4, 413.7, 394.2] },
      { code: 'P21', label: '댄스', say: '신난다~', hold: 6, hop: 11, sway: 5.5, bbox: [38.5, 29.9, 403.3, 413.7] },
      { code: 'P11', label: '웃음', say: 'ㅋㅋㅋ', hold: 6, hop: 12, sway: 2.4, bbox: [30.6, 28.7, 410.7, 414.9] },
      { code: 'P6', label: '활짝', say: '최고야!', hold: 6, hop: 6, sway: 1.6, bbox: [34.8, 31.2, 406.4, 413.1] },
      { code: 'P1', label: '서기', say: '안녕!', hold: 6, hop: 4, sway: 1.2, bbox: [33.0, 28.1, 406.4, 413.1] },
    ],
    ember: [
      { code: 'E23', label: '꽃받침', say: '꽃받침~', hold: 7, hop: 10, sway: 2.0, bbox: [67.2, 34.2, 371.6, 410.7] },
      { code: 'E24', label: '브이', say: '브이!', hold: 6, hop: 8, sway: 2.4, bbox: [55.0, 30.6, 392.3, 414.9] },
      { code: 'E25', label: '볼콕', say: '볼콕!', hold: 6, hop: 6, sway: 2.0, bbox: [38.5, 26.3, 394.8, 410.7] },
      { code: 'E19', label: '박수', say: '짝짝짝!', hold: 6, hop: 13, sway: 2.0, bbox: [69.1, 29.9, 370.9, 413.7] },
      { code: 'E15', label: '만세', say: '만세!', hold: 6, hop: 17, sway: 2.6, bbox: [106.9, 31.2, 328.2, 408.8] },
      { code: 'E9', label: '점프', say: '점프!', hold: 6, hop: 32, sway: 3.2, bbox: [29.3, 67.8, 408.8, 366.1] },
      { code: 'E21', label: '댄스', say: '신난다~', hold: 6, hop: 11, sway: 5.5, bbox: [73.3, 28.7, 367.3, 411.9] },
      { code: 'E11', label: '웃음', say: 'ㅋㅋㅋ', hold: 6, hop: 12, sway: 2.4, bbox: [51.9, 28.7, 389.9, 410.7] },
      { code: 'E6', label: '활짝', say: '최고야!', hold: 6, hop: 6, sway: 1.6, bbox: [58.1, 28.1, 384.4, 413.1] },
      { code: 'E1', label: '서기', say: '안녕!', hold: 6, hop: 4, sway: 1.2, bbox: [46.4, 31.8, 390.5, 411.3] },
    ],
  };
  const MASCOT_NAME = { pino: '피노 (PINO)', ember: '뉴엠버 (EMBER)' };

  // 템플릿 3종 — 배경 세계(NB3 2K) + 파스텔 테마 + 오르골 멜로디 + 포즈 순서
  const TEMPLATES = {
    cheer: {
      name: '1:1 Cheer', kr: '1:1 응원', bg: 'assets/bg/bg_cheer.webp',
      ribbon: '#FFE9A8', ribbonEdge: '#E3C264', ink: '#5B4636',
      tag: '#FFD9E2', tagInk: '#7A3A4B',
      tapes: ['#9FD6F2', '#FFC2D4'],
      confetti: ['#FF8FA3', '#FFD166', '#8FD3B6', '#8FB8F0', '#C6A8EB', '#FFFFFF'],
      shapes: ['star', 'tri', 'rect', 'circle'],
      poses: [3, 4, 5, 1, 0, 6, 2, 7],
      melody: 'cheer', musicLabel: '응원 팡파르 오르골',
      msgNoName: '오늘도 힘차게! 응원할게!',
      msg: '{voc}, 힘내! 내가 응원할게!',
    },
    birthday: {
      name: '생일 축하', kr: '생일 축하', bg: 'assets/bg/bg_birthday.webp',
      ribbon: '#FFD6E1', ribbonEdge: '#EBA6BA', ink: '#5B3A44',
      tag: '#FFE9A8', tagInk: '#6B4E12',
      tapes: ['#F7D46B', '#A9DCF2'],
      confetti: ['#FF8FA3', '#FFD166', '#FFC2D4', '#C6A8EB', '#9FD6F2', '#F7E08B'],
      shapes: ['circle', 'ribbon', 'star', 'rect'],
      poses: [0, 3, 1, 5, 4, 6, 2, 7],
      melody: 'birthday', musicLabel: '생일 축하 오르골',
      msgNoName: '생일 축하해! 오늘의 주인공!',
      msg: '{voc}, 생일 축하해!',
    },
    praise: {
      name: '입학·칭찬 응원', kr: '입학·칭찬 응원', bg: 'assets/bg/bg_praise.webp',
      ribbon: '#FFF0B8', ribbonEdge: '#E2C166', ink: '#4F4A2A',
      tag: '#D9F0D0', tagInk: '#2F5A36',
      tapes: ['#F7C7D3', '#B9E0B4'],
      confetti: ['#FFB7C5', '#FFE08A', '#9ED08A', '#BFE3F0', '#FFFFFF', '#C6A8EB'],
      shapes: ['petal', 'star', 'circle', 'rect'],
      poses: [0, 1, 3, 4, 2, 5, 6, 7],
      melody: 'praise', musicLabel: '반짝반짝 축하 멜로디',
      msgNoName: '정말 잘했어! 최고야!',
      msg: '{voc}, 정말 잘했어!',
    },
  };

  const SURVEY_KEY = 'vys_dryrun_survey_v1';

  // ============================================================
  // 1. 작은 유틸들
  // ============================================================
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(n) {
    n = Math.imul(n ^ (n >>> 15), 2246822519);
    n = Math.imul(n ^ (n >>> 13), 3266489917);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  // 12fps 프레임마다 ±1 종이 보일링 노이즈
  function bnoise(tick, seed) { return hash((tick * 7919 + seed * 104729) | 0) * 2 - 1; }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // 손찢음 다각형 (중앙 원점, 시계방향) — 시드 고정, 프레임마다 미세 보일링
  const tornCache = new Map();
  function getTornPoly(w, h, seed, amp, step) {
    const key = w + 'x' + h + ':' + seed + ':' + Math.round(amp * 10);
    let p = tornCache.get(key);
    if (p) return p;
    const r = mulberry32(seed * 7919 + w * 31 + h * 17);
    const hw = w / 2, hh = h / 2;
    const edges = [
      [-hw, -hh, hw, -hh, 0, -1, w],
      [hw, -hh, hw, hh, 1, 0, h],
      [hw, hh, -hw, hh, 0, 1, w],
      [-hw, hh, -hw, -hh, -1, 0, h],
    ];
    const pts = [];
    for (const e of edges) {
      const ax = e[0], ay = e[1], bx = e[2], by = e[3], nx = e[4], ny = e[5], len = e[6];
      const n = Math.max(3, Math.round(len / step));
      const ctrl = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r() * 2 - 1];
      for (let i = 0; i < n; i++) {
        const u = i / n;
        const t = u * (ctrl.length - 1);
        const i0 = Math.floor(t), f = t - i0;
        const base = ctrl[i0] * (1 - f) + ctrl[Math.min(ctrl.length - 1, i0 + 1)] * f;
        const off = base * amp + (r() * 2 - 1) * amp * 0.6;
        const uj = u + (r() - 0.5) * (0.4 / n);
        pts.push([ax + (bx - ax) * uj + nx * off, ay + (by - ay) * uj + ny * off]);
      }
    }
    tornCache.set(key, pts);
    return pts;
  }
  function tracePolyLocal(ctx, poly, tick, seed, boilAmt) {
    let rb = null;
    if (boilAmt) rb = mulberry32(((tick * 2654435 + seed * 40503) >>> 0) || 1);
    ctx.beginPath();
    for (let i = 0; i < poly.length; i++) {
      let x = poly[i][0], y = poly[i][1];
      if (rb) { x += (rb() - 0.5) * 2 * boilAmt; y += (rb() - 0.5) * 2 * boilAmt; }
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  // 한국어 호격 (사랑이 → 사랑이야, 제형 → 제형아)
  function vocative(name) {
    const n = (name || '').trim();
    if (!n) return '';
    const code = n.charCodeAt(n.length - 1);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      const jong = (code - 0xAC00) % 28;
      return n + (jong === 0 ? '야' : '아');
    }
    return n;
  }
  function defaultMessage(tplKey, name) {
    const t = TEMPLATES[tplKey];
    const n = (name || '').trim();
    if (!n) return t.msgNoName;
    return t.msg.replace('{voc}', vocative(n));
  }

  // ============================================================
  // 2. 상태
  // ============================================================
  const state = {
    mascot: 'pino',
    template: 'birthday',
    name: '',
    message: '',
    photo: null,            // HTMLImageElement (메모리에만 존재 · 저장 안 함)
    photoName: '',
    isSample: false,
    transform: { zoom: 1, tx: 0, ty: 0 },
    paused: false,
    musicOn: false,
    survey: { intent: null, note: '', savedAt: null },
  };
  function effectiveMessage() {
    const own = state.message.trim();
    if (own) return own;
    return defaultMessage(state.template, state.name);
  }

  // ============================================================
  // 3. 이미지 로드 (전부 로컬 상대경로)
  // ============================================================
  const images = { bg: {}, poses: {}, sample: null };
  function loadImage(src) {
    return new Promise(function (resolve) {
      const im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { console.warn('[VYS] 이미지 로드 실패:', src); resolve(null); };
      im.src = src;
    });
  }
  function poseImg(who, code) { return images.poses[who + '_' + code] || null; }

  function preload() {
    const jobs = [];
    Object.keys(TEMPLATES).forEach(function (k) {
      jobs.push(loadImage(TEMPLATES[k].bg).then(function (im) { images.bg[k] = im; if (im) im.decoding = 'sync'; }));
    });
    Object.keys(POSES).forEach(function (who) {
      POSES[who].forEach(function (p) {
        const src = 'assets/poses/' + who + '_' + p.code.toLowerCase() + '.webp';
        jobs.push(loadImage(src).then(function (im) { images.poses[who + '_' + p.code] = im; }));
      });
    });
    jobs.push(loadImage('assets/sample/sample_sarang.webp').then(function (im) { images.sample = im; }));
    return Promise.all(jobs).then(function () {
      if (document.fonts && document.fonts.ready) return document.fonts.ready;
    });
  }

  // ============================================================
  // 4. 캔버스 공통 드로잉
  // ============================================================
  function drawScrap(ctx, shape, s, col, alt) {
    ctx.fillStyle = col;
    ctx.strokeStyle = 'rgba(90,60,40,0.16)';
    ctx.lineWidth = 1;
    if (shape === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, s * (alt > 0.55 ? 0.32 : 0.44), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (shape === 'star') {
      const R = s * 0.5, r2 = R * 0.46;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const rad = i % 2 === 0 ? R : r2;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (shape === 'tri') {
      ctx.beginPath(); ctx.moveTo(0, -s * 0.46); ctx.lineTo(s * 0.44, s * 0.36); ctx.lineTo(-s * 0.44, s * 0.36); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (shape === 'ribbon') {
      rr(ctx, -s * 0.62, -s * 0.18, s * 1.24, s * 0.36, s * 0.06); ctx.fill(); ctx.stroke();
    } else if (shape === 'petal') {
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.52, s * 0.27, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      rr(ctx, -s * 0.46, -s * 0.28, s * 0.92, s * 0.56, s * 0.07); ctx.fill(); ctx.stroke();
    }
  }

  // 종이 조각 콘페티 (뒤 레이어 19개 + 앞 레이어 7개)
  const confetti = (function () {
    const r = mulberry32(90210), arr = [];
    for (let i = 0; i < 26; i++) {
      arr.push({
        x: r() * STAGE_W, y: r() * (STAGE_H + 100),
        vy: 1.15 + r() * 2.1, sw: 14 + r() * 30, sf: 0.045 + r() * 0.075,
        ph: r() * Math.PI * 2, size: 11 + r() * 15, ci: i % 6, sh: i % 4,
        rot: r() * Math.PI * 2, rv: (r() - 0.5) * 0.30, front: i >= 19,
      });
    }
    return arr;
  })();

  function drawConfetti(ctx, tick, theme, front) {
    for (let i = 0; i < confetti.length; i++) {
      const p = confetti[i];
      if (p.front !== front) continue;
      const y = ((p.y + tick * p.vy) % (STAGE_H + 100)) - 50;
      const x = p.x + Math.sin(tick * p.sf + p.ph) * p.sw;
      const rot = p.rot + tick * p.rv;
      const shape = theme.shapes[p.sh % theme.shapes.length];
      const col = theme.confetti[p.ci % theme.confetti.length];
      ctx.save();
      ctx.translate(x, y); ctx.rotate(rot);
      ctx.globalAlpha = front ? 0.92 : 1;
      drawScrap(ctx, shape, p.size * (front ? 1.12 : 1), col, hash((tick >> 2) + p.ci * 13));
      ctx.restore();
    }
  }

  function groundShadow(ctx, x, y, rx, ry) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
    g.addColorStop(0, 'rgba(70,45,25,0.34)');
    g.addColorStop(1, 'rgba(70,45,25,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawTape(ctx, x, y, w, h, rot, color, tick, seed, boilAmt) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(rot);
    const poly = getTornPoly(Math.round(w), Math.round(h), seed, h * 0.14, Math.max(6, w / 7));
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.24)'; ctx.shadowBlur = h * 0.6; ctx.shadowOffsetY = h * 0.2;
    ctx.globalAlpha = 0.88; ctx.fillStyle = color;
    tracePolyLocal(ctx, poly, tick, seed, boilAmt * 0.6); ctx.fill();
    ctx.restore();
    ctx.save();
    tracePolyLocal(ctx, poly, tick, seed, boilAmt * 0.6); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = h * 0.15;
    for (let i = -w - h; i < w + h; i += h * 0.62) {
      ctx.beginPath(); ctx.moveTo(i, -h); ctx.lineTo(i + h * 1.4, h); ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }

  function drawPhotoPlaceholder(ctx, s) {
    ctx.save();
    ctx.fillStyle = '#F3E9D5'; ctx.fillRect(-1200, -1200, 2400, 2400);
    // 점선 테두리
    ctx.strokeStyle = '#D6C2A0'; ctx.lineWidth = Math.max(2.5, s * 0.014); ctx.setLineDash([s * 0.045, s * 0.035]);
    rr(ctx, -s / 2 + s * 0.07, -s / 2 + s * 0.07, s - s * 0.14, s - s * 0.14, s * 0.09); ctx.stroke();
    ctx.setLineDash([]);
    // 카메라 아이콘
    const iw = s * 0.26, iy = -s * 0.25;
    ctx.fillStyle = '#CBB594';
    rr(ctx, -iw / 2, iy, iw, iw * 0.72, iw * 0.12); ctx.fill();
    rr(ctx, -iw * 0.18, iy - iw * 0.12, iw * 0.36, iw * 0.2, iw * 0.05); ctx.fill();
    ctx.beginPath(); ctx.arc(0, iy + iw * 0.36, iw * 0.21, 0, Math.PI * 2); ctx.fillStyle = '#F3E9D5'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, iy + iw * 0.36, iw * 0.12, 0, Math.PI * 2); ctx.fillStyle = '#CBB594'; ctx.fill();
    // 글자
    const fs = Math.max(13, Math.round(s * 0.095));
    ctx.fillStyle = '#9A8468'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
    ctx.fillText('사진 자리', 0, s * 0.15);
    ctx.font = '600 ' + Math.round(fs * 0.6) + 'px ' + FONT_TEXT;
    ctx.fillText('STEP 3에서 사진을 올려 주세요', 0, s * 0.15 + fs * 1.25);
    ctx.restore();
  }

  // #F8F4EC 손찢음 크림색 종이 액자 (스테이지·편집기 공용)
  function drawFrame(ctx, opt) {
    const size = opt.size, seed = opt.seed, boilAmt = opt.boilAmt || 0, tick = opt.tick || 0;
    const theme = opt.theme;
    const inset = Math.max(8, size * 0.045);
    const outer = getTornPoly(Math.round(size), Math.round(size), seed, size * 0.014, Math.max(10, size * 0.05));
    const innerSize = Math.round(size - 2 * inset);
    const inner = getTornPoly(innerSize, innerSize, seed + 17, size * 0.013, Math.max(10, size * 0.05));

    ctx.save();
    ctx.translate(opt.cx, opt.cy);
    ctx.rotate(opt.rot);

    // 1) 크림색 종이 (그림자)
    ctx.save();
    ctx.shadowColor = 'rgba(72,44,26,0.36)';
    ctx.shadowBlur = size * 0.06; ctx.shadowOffsetY = size * 0.028; ctx.shadowOffsetX = size * 0.006;
    tracePolyLocal(ctx, outer, tick, seed, boilAmt);
    ctx.fillStyle = PAPER; ctx.fill();
    ctx.restore();
    tracePolyLocal(ctx, outer, tick, seed, boilAmt);
    ctx.lineWidth = Math.max(1.5, size * 0.007); ctx.strokeStyle = 'rgba(208,190,160,0.95)'; ctx.stroke();

    // 2) 사진 (안쪽 손찢음 클립)
    ctx.save();
    tracePolyLocal(ctx, inner, tick, seed + 17, boilAmt);
    ctx.clip();
    const iw = innerSize, ih = innerSize;
    const photo = opt.photo;
    if (photo && photo.naturalWidth) {
      const tr = opt.transform || { zoom: 1, tx: 0, ty: 0 };
      const base = Math.max(iw / photo.naturalWidth, ih / photo.naturalHeight);
      const sc = base * tr.zoom;
      const dw = photo.naturalWidth * sc, dh = photo.naturalHeight * sc;
      ctx.drawImage(photo, tr.tx * iw - dw / 2, tr.ty * ih - dh / 2, dw, dh);
      const g = ctx.createLinearGradient(0, -ih / 2, 0, ih / 2);
      g.addColorStop(0, 'rgba(40,25,10,0.12)'); g.addColorStop(0.16, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,25,10,0.07)');
      ctx.fillStyle = g; ctx.fillRect(-iw, -ih, iw * 2, ih * 2);
    } else {
      drawPhotoPlaceholder(ctx, iw * 0.9);
    }
    ctx.restore();
    // 안쪽 테두리 그림자
    tracePolyLocal(ctx, inner, tick, seed + 17, boilAmt);
    ctx.lineWidth = Math.max(2, size * 0.011); ctx.strokeStyle = 'rgba(82,52,26,0.20)'; ctx.stroke();

    // 3) 마스킹 테이프 두 조각
    drawTape(ctx, -size * 0.34, -size * 0.465, size * 0.26, size * 0.082, -0.42, theme.tapes[0], tick, seed + 91, boilAmt);
    drawTape(ctx, size * 0.34, -size * 0.465, size * 0.26, size * 0.082, 0.42, theme.tapes[1], tick, seed + 93, boilAmt);

    // 4) 이름표 (손찢음 태그)
    const nm = (opt.name || '').trim();
    if (nm) {
      ctx.save();
      ctx.translate(-size * 0.30, size * 0.445); ctx.rotate(-0.085);
      ctx.font = '800 ' + Math.round(size * 0.085) + 'px ' + FONT_TEXT;
      const tw = ctx.measureText(nm).width;
      const w = Math.round(tw + size * 0.115), h = Math.round(size * 0.14);
      const tag = getTornPoly(w, h, seed + 733, size * 0.009, Math.max(8, size * 0.04));
      ctx.save();
      ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = size * 0.022; ctx.shadowOffsetY = size * 0.012;
      tracePolyLocal(ctx, tag, tick, seed + 733, boilAmt); ctx.fillStyle = theme.tag; ctx.fill();
      ctx.restore();
      ctx.fillStyle = theme.tagInk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(nm, 0, 2);
      ctx.restore();
    }
    ctx.restore();
  }

  // ============================================================
  // 5. 스테이지(12fps 라이브 디오라마)
  // ============================================================
  const stage = { canvas: null, ctx: null, sx: 1, sy: 1 };
  const editor = { canvas: null, ctx: null, dpr: 1, scale: 1 };
  let lastMascot = null;

  const grainTiles = (function () {
    function tile(seed, size) {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d');
      const id = x.createImageData(size, size);
      const r = mulberry32(seed);
      for (let i = 0; i < size * size; i++) {
        const dark = r() < 0.52;
        id.data[i * 4] = dark ? 70 : 255;
        id.data[i * 4 + 1] = dark ? 52 : 250;
        id.data[i * 4 + 2] = dark ? 34 : 240;
        id.data[i * 4 + 3] = Math.floor(r() * r() * 52);
      }
      x.putImageData(id, 0, 0);
      return c;
    }
    return [tile(11, 180), tile(23, 180), tile(37, 180)];
  })();
  let grainPatterns = null;

  function drawGrain(ctx, tick) {
    if (!stage.ctx || !grainPatterns) return;
    const pat = grainPatterns[tick % 3];
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 0.62;
    const ox = (hash(tick * 7 + 1) * 60) | 0, oy = (hash(tick * 7 + 2) * 60) | 0;
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, stage.canvas.width + 60, stage.canvas.height + 60);
    ctx.restore();
  }

  function drawVignette(ctx) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = stage.canvas.width, h = stage.canvas.height;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(60,35,15,0)');
    g.addColorStop(1, 'rgba(60,35,15,0.20)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawRibbon(ctx, tick, theme) {
    const text = effectiveMessage();
    ctx.save();
    let fs = 52;
    ctx.font = '400 ' + fs + 'px ' + FONT_DISPLAY;
    let tw = ctx.measureText(text).width;
    const maxW = 790;
    if (tw > maxW) {
      fs = Math.max(26, Math.floor(fs * maxW / tw));
      ctx.font = '400 ' + fs + 'px ' + FONT_DISPLAY;
      tw = ctx.measureText(text).width;
    }
    const w = Math.round(Math.min(920, tw + 128));
    const h = Math.round(fs * 1.9) + 8;
    const poly = getTornPoly(w, h, 501, 6.5, 22);
    ctx.translate(STAGE_W / 2 + bnoise(tick, 53) * 1.0, 76 + bnoise(tick, 59) * 1.0 + Math.sin(tick * 0.42 + 0.5) * 3);
    ctx.rotate(-0.012 + bnoise(tick, 61) * 0.0035);
    ctx.save();
    ctx.shadowColor = 'rgba(70,40,20,0.30)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 7;
    tracePolyLocal(ctx, poly, tick, 501, 1.0); ctx.fillStyle = theme.ribbon; ctx.fill();
    ctx.restore();
    tracePolyLocal(ctx, poly, tick, 501, 1.0);
    ctx.lineWidth = 2.5; ctx.strokeStyle = theme.ribbonEdge; ctx.stroke();
    // 작은 별 장식 (양 끝)
    ctx.fillStyle = theme.ribbonEdge;
    drawMiniStar(ctx, -w / 2 + fs * 0.62, 1, fs * 0.30);
    drawMiniStar(ctx, w / 2 - fs * 0.62, 1, fs * 0.30);
    // 글자
    ctx.fillStyle = theme.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '400 ' + fs + 'px ' + FONT_DISPLAY;
    ctx.fillText(text, 0, fs * 0.045);
    ctx.restore();
  }
  function drawMiniStar(ctx, x, y, R) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const rad = i % 2 === 0 ? R : R * 0.4;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
  }

  function drawMascot(ctx, tick, theme) {
    const list = POSES[state.mascot];
    const seq = theme.poses;
    let cycle = 0;
    for (let i = 0; i < seq.length; i++) cycle += list[seq[i]].hold;
    const ct = tick % cycle;
    let acc = 0, idx = seq[0], off = 0;
    for (let i = 0; i < seq.length; i++) {
      const h = list[seq[i]].hold;
      if (ct < acc + h) { idx = seq[i]; off = ct - acc; break; }
      acc += h;
    }
    const pose = list[idx];
    const img = poseImg(state.mascot, pose.code);
    const DRAW = 392, K = DRAW / 440;
    const mx = 716, groundY = 628;
    const bob = Math.sin(tick * 0.46 + 0.4);
    const hop = -(0.35 + Math.abs(bob)) * pose.hop;
    const sway = bob * pose.sway * Math.PI / 180;
    const bx = bnoise(tick, 31) * 1.1, by = bnoise(tick, 37) * 1.1, br = bnoise(tick, 41) * 0.005;

    groundShadow(ctx, mx + 6, groundY + 10, 146 - (-hop) * 0.85, 26);

    ctx.save();
    ctx.translate(mx + bx, groundY + hop + by);
    ctx.rotate(sway + br);
    if (img) {
      const b = pose.bbox;
      ctx.drawImage(img, -((b[0] + b[2]) / 2) * K, -b[3] * K, DRAW, DRAW);
    }
    ctx.restore();

    const bh = (pose.bbox[3] - pose.bbox[1]) * K;
    lastMascot = { pose: pose, idx: idx, off: off, mx: mx, groundY: groundY, topY: groundY + hop - bh, tick: tick };
  }

  function drawBubble(ctx, tick, theme) {
    if (!lastMascot) return;
    const m = lastMascot;
    if (m.tick !== tick) return;
    const text = m.pose.say;
    ctx.save();
    const fs = 34;
    ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
    const tw = ctx.measureText(text).width;
    const w = Math.round(tw + 54), h = 66;
    const pop = m.off === 0 ? 0.88 : 1;   // 포즈가 바뀐 첫 프레임은 살짝 작게 (톡 튀는 맛)
    const bx = m.mx - 2, by = m.topY - 30;
    ctx.translate(bx + bnoise(tick, 71) * 0.9, by + bnoise(tick, 73) * 0.9);
    ctx.rotate(-0.035 + bnoise(tick, 79) * 0.008);
    ctx.scale(pop, pop);
    const poly = getTornPoly(w, h, 811, 4.2, 16);
    // 꼬리
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
    ctx.beginPath();
    ctx.moveTo(-36, -h + 8); ctx.lineTo(-6, -h + 8); ctx.lineTo(-30, 20); ctx.closePath();
    ctx.fillStyle = '#FFFDF8'; ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
    tracePolyLocal(ctx, poly, tick, 811, 0.9); ctx.fillStyle = '#FFFDF8'; ctx.fill();
    ctx.restore();
    tracePolyLocal(ctx, poly, tick, 811, 0.9);
    ctx.lineWidth = 2.2; ctx.strokeStyle = 'rgba(190,168,140,0.9)'; ctx.stroke();
    ctx.fillStyle = '#5A4034'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
    ctx.fillText(text, 0, -h / 2 + 3);
    ctx.restore();
  }

  function drawStage(tick) {
    const ctx = stage.ctx;
    if (!ctx) return;
    const c = stage.canvas;
    ctx.setTransform(c.width / STAGE_W, 0, 0, c.height / STAGE_H, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);

    const theme = TEMPLATES[state.template];
    const bg = images.bg[state.template];
    ctx.fillStyle = '#EADFCB'; ctx.fillRect(0, 0, STAGE_W, STAGE_H);

    // 카메라: 아주 천천히 줌인·아웃 + 팬 (12fps로 끊어져 움직임)
    const zoom = 1.035 + 0.016 * Math.sin(tick * 0.017);
    const panX = 9 * Math.sin(tick * 0.021 + 1.3);
    const panY = 5 * Math.cos(tick * 0.015);

    ctx.save();
    ctx.translate(STAGE_W / 2 + panX, STAGE_H / 2 + panY);
    ctx.scale(zoom, zoom);
    ctx.translate(-STAGE_W / 2, -STAGE_H / 2);

    // 배경 세계 (보일링)
    if (bg) {
      ctx.save();
      ctx.translate(STAGE_W / 2 + bnoise(tick, 11) * 1.0, STAGE_H / 2 + bnoise(tick, 13) * 1.0);
      ctx.rotate(bnoise(tick, 17) * 0.0018);
      ctx.translate(-STAGE_W / 2, -STAGE_H / 2);
      ctx.drawImage(bg, -16, -12, STAGE_W + 32, STAGE_H + 24);
      ctx.restore();
    }

    drawConfetti(ctx, tick, theme, false);
    drawRibbon(ctx, tick, theme);

    // 손찢음 사진 액자
    drawFrame(ctx, {
      cx: 356 + bnoise(tick, 23) * 1.0, cy: 396 + bnoise(tick, 29) * 1.0,
      size: 400, rot: -0.058 + bnoise(tick, 33) * 0.0035, seed: 77, tick: tick, boilAmt: 1.15,
      theme: theme, photo: state.photo, transform: state.transform, name: state.name,
    });

    drawMascot(ctx, tick, theme);
    drawBubble(ctx, tick, theme);
    drawConfetti(ctx, tick, theme, true);

    ctx.restore();

    drawGrain(ctx, tick);
    drawVignette(ctx);
  }

  // ============================================================
  // 6. 편집기 캔버스 (STEP 3 — 손찢음 액자 안에서 드래그·핀치·휠)
  // ============================================================
  const ED_LOGICAL = 300, ED_FRAME = 240;
  function drawEditor() {
    const ctx = editor.ctx;
    if (!ctx) return;
    const c = editor.canvas;
    const rect = c.getBoundingClientRect();
    const cssW = rect.width || ED_LOGICAL;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const bw = Math.max(200, Math.round(cssW * dpr));
    if (c.width !== bw || c.height !== bw) { c.width = bw; c.height = bw; }
    const S = ED_LOGICAL;
    ctx.setTransform(bw / S, 0, 0, bw / S, 0, 0);
    ctx.clearRect(0, 0, S, S);
    // 종이 작업대 배경
    ctx.fillStyle = '#FBF1DF'; ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(214,190,150,0.42)';
    for (let y = 12; y < S; y += 24) {
      for (let x = 12; x < S; x += 24) { ctx.beginPath(); ctx.arc(x, y, 1.25, 0, Math.PI * 2); ctx.fill(); }
    }
    drawFrame(ctx, {
      cx: S / 2, cy: S / 2, size: ED_FRAME, rot: -0.04, seed: 77, tick: 0, boilAmt: 0,
      theme: TEMPLATES[state.template], photo: state.photo, transform: state.transform,
      name: state.name, editor: true,
    });
    // 사진 없을 때 안내 띠
    if (!state.photo) {
      ctx.save();
      ctx.font = '800 13px ' + FONT_TEXT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,253,248,0.92)';
      const txt = '사진을 올리면 여기에 쏙 들어가요';
      const tw = ctx.measureText(txt).width + 22;
      rr(ctx, S / 2 - tw / 2, S - 36, tw, 24, 12); ctx.fill();
      ctx.fillStyle = '#8A6A4B'; ctx.fillText(txt, S / 2, S - 23);
      ctx.restore();
    }
  }

  // 편집기 인터랙션
  const pointers = new Map();
  let pinchDist = 0;
  function innerCssSize() {
    const rect = editor.canvas.getBoundingClientRect();
    const inset = Math.max(8, ED_FRAME * 0.045);
    return (ED_FRAME - 2 * inset) * (rect.width / ED_LOGICAL);
  }
  function clampT() {
    const lim = 0.5 * (state.transform.zoom - 1);
    state.transform.tx = clamp(state.transform.tx, -lim, lim);
    state.transform.ty = clamp(state.transform.ty, -lim, lim);
  }
  function syncPhotoUI() {
    const zr = document.getElementById('zoom-range');
    if (zr) zr.value = String(state.transform.zoom.toFixed(2));
  }
  function setZoom(z) {
    state.transform.zoom = clamp(z, 1, 3);
    clampT();
    syncPhotoUI(); drawEditor(); dirty = true;
  }
  function resetTransform() {
    state.transform = { zoom: 1, tx: 0, ty: 0 };
    syncPhotoUI(); drawEditor(); dirty = true;
  }
  function pinchDistance() {
    const arr = Array.from(pointers.values());
    return Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
  }
  function bindEditor() {
    const c = editor.canvas;
    c.addEventListener('pointerdown', function (e) {
      if (!state.photo) return;
      try { c.setPointerCapture(e.pointerId); } catch (err) {}
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) pinchDist = pinchDistance();
    });
    c.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId) || !state.photo) return;
      const prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        const inner = innerCssSize();
        const dx = (e.clientX - prev.x) / inner, dy = (e.clientY - prev.y) / inner;
        state.transform.tx += dx; state.transform.ty += dy;
        clampT(); drawEditor(); dirty = true;
      } else if (pointers.size === 2) {
        const d = pinchDistance();
        if (pinchDist > 0 && d > 0) setZoom(state.transform.zoom * (d / pinchDist));
        pinchDist = d;
      }
    });
    function endPointer(e) {
      pointers.delete(e.pointerId);
      pinchDist = pointers.size === 2 ? pinchDistance() : 0;
    }
    c.addEventListener('pointerup', endPointer);
    c.addEventListener('pointercancel', endPointer);
    c.addEventListener('wheel', function (e) {
      if (!state.photo) return;
      e.preventDefault();
      setZoom(state.transform.zoom * Math.exp(-e.deltaY * 0.0013));
    }, { passive: false });
    c.addEventListener('dblclick', function () { if (state.photo) resetTransform(); });
  }

  // ============================================================
  // 7. 오르골 (Web Audio API 합성 — 음원 파일 0개, 외부 요청 0)
  // ============================================================
  const NOTE_SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteFreq(name) {
    const m = /^([A-G])([b#]?)(-?\d)$/.exec(name);
    const semi = NOTE_SEMI[m[1]] + (m[2] === 'b' ? -1 : (m[2] === '#' ? 1 : 0));
    const midi = 12 * (parseInt(m[3], 10) + 1) + semi;
    return 440 * Math.pow(2, (midi - 69) / 12);
  }
  // 퍼블릭 도메인 '생일 축하' + 자체 작곡 응원 팡파르·반짝 멜로디
  const MELODIES = {
    birthday: { beat: 0.44, notes: [
      ['C4', .75], ['C4', .25], ['D4', 1], ['C4', 1], ['F4', 1], ['E4', 2],
      ['C4', .75], ['C4', .25], ['D4', 1], ['C4', 1], ['G4', 1], ['F4', 2],
      ['C4', .75], ['C4', .25], ['C5', 1], ['A4', 1], ['F4', 1], ['E4', 1], ['D4', 2],
      ['Bb4', .75], ['Bb4', .25], ['A4', 1], ['F4', 1], ['G4', 1], ['F4', 2],
    ] },
    cheer: { beat: 0.30, notes: [
      ['C5', .5], ['E5', .5], ['G5', .5], ['C6', .5], ['G5', .5], ['E5', .5], ['G5', 1],
      ['A4', .5], ['C5', .5], ['F5', .5], ['A5', .5], ['F5', .5], ['A5', .5], ['C6', 1],
      ['G4', .5], ['B4', .5], ['D5', .5], ['G5', .5], ['D5', .5], ['G5', .5], ['B5', 1],
      ['C6', .5], ['E5', .5], ['G5', .5], ['C6', 1.5], ['C6', 1],
    ] },
    praise: { beat: 0.36, notes: [
      ['C5', .5], ['E5', .5], ['G5', .5], ['C6', .5], ['E6', .5], ['C6', .5], ['G5', 1],
      ['A4', .5], ['C5', .5], ['E5', .5], ['A5', .5], ['C6', .5], ['A5', .5], ['E5', 1],
      ['F4', .5], ['A4', .5], ['C5', .5], ['F5', .5], ['A5', .5], ['F5', .5], ['C5', 1],
      ['G4', .5], ['B4', .5], ['D5', .5], ['G5', .5], ['B5', .5], ['G5', .5], ['C6', 1.5],
    ] },
  };
  let ac = null, gate = null, bus = null, schedTimer = null, nextTime = 0, melodyName = null;

  function ensureAudio() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC();
      gate = ac.createGain(); gate.gain.value = 0; gate.connect(ac.destination);
      bus = ac.createGain(); bus.gain.value = 0.5; bus.connect(gate);
    } catch (e) { ac = null; return false; }
    return true;
  }
  function tone(t, freq, dur, vel) {
    const o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2.004;
    const o3 = ac.createOscillator(); o3.type = 'sine'; o3.frequency.value = freq * 4.02;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0004, t + Math.max(0.45, dur));
    const g2 = ac.createGain(); g2.gain.value = 0.15;
    const g3 = ac.createGain(); g3.gain.value = 0.045;
    o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
    g.connect(bus);
    const end = t + Math.max(0.45, dur) + 0.06;
    o1.start(t); o2.start(t); o3.start(t);
    o1.stop(end); o2.stop(end); o3.stop(end);
  }
  function scheduleLoop(startAt) {
    const mel = MELODIES[melodyName] || MELODIES.birthday;
    let t = startAt;
    for (let i = 0; i < mel.notes.length; i++) {
      const n = mel.notes[i][0], b = mel.notes[i][1];
      const dur = b * mel.beat;
      tone(t, noteFreq(n) * 2, Math.max(0.5, dur * 2.1), 0.2);
      t += dur;
    }
    return t - startAt;
  }
  function scheduleTick() {
    if (!state.musicOn || !ac) return;
    let guard = 0;
    while (nextTime < ac.currentTime + 1.5 && guard < 4) { nextTime += scheduleLoop(nextTime) + 0.4; guard++; }
    schedTimer = setTimeout(scheduleTick, 400);
  }
  function startMusic() {
    if (!ensureAudio()) return false;
    melodyName = TEMPLATES[state.template].melody;
    state.musicOn = true;
    if (ac.state === 'suspended' && ac.resume) { try { ac.resume(); } catch (e) {} }
    gate.gain.cancelScheduledValues(ac.currentTime);
    gate.gain.setValueAtTime(1, ac.currentTime);
    nextTime = ac.currentTime + 0.07;
    if (schedTimer) clearTimeout(schedTimer);
    scheduleTick();
    updateMusicBtn();
    return true;
  }
  function stopMusic() {
    state.musicOn = false;
    if (schedTimer) { clearTimeout(schedTimer); schedTimer = null; }
    if (ac && gate) {
      gate.gain.cancelScheduledValues(ac.currentTime);
      gate.gain.setTargetAtTime(0, ac.currentTime, 0.03);
    }
    updateMusicBtn();
  }
  function updateMusicBtn() {
    const btn = document.getElementById('btn-music');
    if (!btn) return;
    const th = TEMPLATES[state.template];
    btn.textContent = state.musicOn ? '■ ' + th.musicLabel + ' 끄기' : '♪ ' + th.musicLabel + ' 켜기';
    btn.setAttribute('aria-pressed', state.musicOn ? 'true' : 'false');
  }

  // ============================================================
  // 8. 루프 (12fps 온투즈)
  // ============================================================
  let t0 = performance.now(), tickBase = 0, pausedAtTick = 0, lastTick = -1, dirty = true;
  function curTick() {
    if (state.paused) return pausedAtTick;
    return tickBase + Math.floor((performance.now() - t0) / FRAME_MS);
  }
  function loop() {
    const t = curTick();
    if (t !== lastTick || dirty) {
      lastTick = t; dirty = false;
      drawStage(t);
    }
    requestAnimationFrame(loop);
  }

  function resizeStage() {
    const c = stage.canvas;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const bw = Math.max(320, Math.round(rect.width * dpr));
    const bh = Math.round(bw * STAGE_H / STAGE_W);
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    stage.sx = c.width / STAGE_W; stage.sy = c.height / STAGE_H;
    dirty = true;
  }

  // ============================================================
  // 9. UI 연결
  // ============================================================
  function setMascot(who) {
    state.mascot = who;
    document.querySelectorAll('.mascot-card').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-mascot') === who ? 'true' : 'false');
    });
    dirty = true;
  }
  function setTemplate(key) {
    state.template = key;
    document.querySelectorAll('.tpl-card').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-template') === key ? 'true' : 'false');
    });
    updateMessagePlaceholder();
    updateMusicBtn();
    if (state.musicOn) { stopMusic(); startMusic(); }
    drawEditor(); dirty = true;
  }
  function updateMessagePlaceholder() {
    const msg = document.getElementById('child-msg');
    if (msg) msg.placeholder = '비워 두면 “' + defaultMessage(state.template, state.name) + '”로 자동 완성';
  }
  function setPhoto(img, meta) {
    state.photo = img;
    state.photoName = meta.name || '';
    state.isSample = !!meta.sample;
    state.transform = { zoom: 1, tx: 0, ty: 0 };
    syncPhotoUI(); drawEditor(); dirty = true;
    const ps = document.getElementById('photo-status');
    if (ps) ps.textContent = meta.sample ? '샘플 사진(예시 캐릭터)으로 체험 중이에요.' : '사진을 불러왔어요. 액자 밖으로는 전혀 나가지 않아요.';
  }

  function bindUI() {
    // STEP 1 — 마스코트
    document.querySelectorAll('.mascot-card').forEach(function (el) {
      el.addEventListener('click', function () { setMascot(el.getAttribute('data-mascot')); });
    });
    // STEP 2 — 템플릿
    document.querySelectorAll('.tpl-card').forEach(function (el) {
      el.addEventListener('click', function () { setTemplate(el.getAttribute('data-template')); });
    });
    // STEP 3 — 이름 · 문구
    const nameInput = document.getElementById('child-name');
    const msgInput = document.getElementById('child-msg');
    nameInput.addEventListener('input', function () {
      state.name = nameInput.value.slice(0, 10);
      updateMessagePlaceholder(); drawEditor(); dirty = true;
    });
    msgInput.addEventListener('input', function () {
      state.message = msgInput.value.slice(0, 28); dirty = true;
    });
    document.getElementById('chip-sarang').addEventListener('click', function () {
      nameInput.value = '사랑이';
      nameInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    // STEP 3 — 사진
    const photoInput = document.getElementById('photo-input');
    photoInput.addEventListener('change', function () {
      const f = photoInput.files && photoInput.files[0];
      if (!f) return;
      const ps = document.getElementById('photo-status');
      if (f.type && !f.type.startsWith('image/')) { ps.textContent = '사진 파일(JPG·PNG·WEBP)만 열 수 있어요.'; return; }
      if (f.size > 25 * 1024 * 1024) { ps.textContent = '25MB 이하 사진으로 올려 주세요.'; return; }
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); setPhoto(img, { name: f.name }); };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        ps.textContent = '이 사진은 브라우저에서 열 수 없어요. JPG·PNG로 다시 시도해 주세요 (아이폰 HEIC는 사진 앱에서 JPG로 저장).';
      };
      img.src = url;
      photoInput.value = '';
    });
    document.getElementById('btn-sample').addEventListener('click', function () {
      if (images.sample) setPhoto(images.sample, { sample: true, name: 'sample_sarang.webp' });
    });
    // STEP 3 — 편집기 컨트롤
    document.getElementById('zoom-in').addEventListener('click', function () { setZoom(state.transform.zoom * 1.12); });
    document.getElementById('zoom-out').addEventListener('click', function () { setZoom(state.transform.zoom / 1.12); });
    document.getElementById('zoom-range').addEventListener('input', function (e) { setZoom(parseFloat(e.target.value)); });
    document.getElementById('btn-fit').addEventListener('click', resetTransform);
    bindEditor();

    // STEP 4 — 음악 · 일시정지 · PNG
    document.getElementById('btn-music').addEventListener('click', function () {
      if (state.musicOn) stopMusic(); else startMusic();
    });
    const btnPause = document.getElementById('btn-pause');
    btnPause.addEventListener('click', function () {
      if (!state.paused) {
        pausedAtTick = curTick(); state.paused = true;
        btnPause.textContent = '▶ 계속 보기'; btnPause.setAttribute('aria-pressed', 'true');
      } else {
        tickBase = pausedAtTick; t0 = performance.now(); state.paused = false;
        btnPause.textContent = '⏸ 일시정지'; btnPause.setAttribute('aria-pressed', 'false');
      }
      dirty = true;
    });
    document.getElementById('btn-savepng').addEventListener('click', function () {
      try {
        const a = document.createElement('a');
        a.download = 'visit_your_story_dryrun_' + state.template + '_' + state.mascot + '.png';
        a.href = stage.canvas.toDataURL('image/png');
        document.body.appendChild(a); a.click(); a.remove();
      } catch (e) {}
    });

    // STEP 5 — 설문
    const detail = document.getElementById('survey-detail');
    const noteLabel = document.getElementById('survey-note-label');
    const noteEl = document.getElementById('survey-note');
    const statusEl = document.getElementById('survey-status');
    function setStatus(text, warn) {
      statusEl.textContent = text;
      statusEl.className = 'survey-status' + (warn ? ' warn' : '');
    }
    document.querySelectorAll('.survey-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const intent = btn.getAttribute('data-intent');
        state.survey.intent = intent;
        document.querySelectorAll('.survey-btn').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        detail.hidden = false;
        noteLabel.textContent = intent === 'yes'
          ? '좋았던 점이나 생각하는 가격을 적어 주세요 (선택)'
          : '어떤 점이 아쉬웠는지 알려 주세요 (선택)';
        noteEl.placeholder = intent === 'yes'
          ? '예: 아이 이름이 나오는 부분이 좋아요 / 9,900원이면 바로 살 것 같아요'
          : '예: 사진이 더 많이 움직였으면 좋겠어요 / 영상으로 받고 싶어요';
        setStatus('선택했어요. 아래에 한마디 더 남겨 주시고 [이 기기에 저장하기]를 눌러 주세요.');
      });
    });
    document.getElementById('btn-save-survey').addEventListener('click', function () {
      if (!state.survey.intent) { setStatus('먼저 위의 두 버튼 중 하나를 눌러 주세요.', true); return; }
      const rec = {
        intent: state.survey.intent, note: noteEl.value.trim().slice(0, 200),
        price_krw: 19900, mascot: state.mascot, template: state.template,
        name: state.name.trim(), message: effectiveMessage(), sample_photo: state.isSample,
        at: new Date().toISOString(), v: 1,
      };
      let ok = false;
      try { localStorage.setItem(SURVEY_KEY, JSON.stringify(rec)); ok = true; } catch (e) {}
      state.survey.savedAt = rec.at;
      setStatus(ok
        ? '✅ 이 기기 브라우저에만 저장됐어요 — 서버로는 아무것도 보내지 않았어요.'
        : '이 브라우저에서는 저장이 막혀 있어요. [응답 복사하기]로 복사해 보내 주세요.', !ok);
    });
    document.getElementById('btn-copy-survey').addEventListener('click', function () {
      const rec = {
        intent: state.survey.intent || 'none', note: noteEl.value.trim().slice(0, 200),
        mascot: state.mascot, template: state.template, name: state.name.trim(),
        message: effectiveMessage(), at: new Date().toISOString(),
      };
      const txt = '[《Visit Your Story》 시운전 체험판 의견]\n'
        + '· 의향: ' + (rec.intent === 'yes' ? '₩19,900에 살 의향 있음' : rec.intent === 'no' ? '아직 아쉬워요' : '(선택 안 함)') + '\n'
        + '· 친구: ' + MASCOT_NAME[rec.mascot] + '\n'
        + '· 템플릿: ' + TEMPLATES[rec.template].name + ' (' + TEMPLATES[rec.template].kr + ')\n'
        + '· 이름: ' + (rec.name || '(비움)') + '\n'
        + '· 문구: ' + rec.message + '\n'
        + '· 한마디: ' + (rec.note || '(없음)');
      let done = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { setStatus('📋 복사됐어요! 카톡으로 사장님께 붙여넣어 보내 주세요.'); }, function () {});
          done = true;
        }
      } catch (e) {}
      if (!done) {
        try {
          const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
          document.execCommand('copy'); ta.remove();
          setStatus('📋 복사됐어요! 카톡으로 사장님께 붙여넣어 보내 주세요.');
        } catch (e2) { setStatus('복사가 막혀 있어요. 화면의 한마디를 직접 적어 보내 주세요.', true); }
      }
    });

    // 저장된 로컬 응답 복원
    try {
      const raw = localStorage.getItem(SURVEY_KEY);
      if (raw) {
        const rec = JSON.parse(raw);
        if (rec && rec.intent) {
          state.survey.intent = rec.intent; state.survey.savedAt = rec.at;
          const b = document.querySelector('.survey-btn[data-intent="' + rec.intent + '"]');
          if (b) b.setAttribute('aria-pressed', 'true');
          detail.hidden = false;
          noteEl.value = rec.note || '';
          noteLabel.textContent = rec.intent === 'yes'
            ? '좋았던 점이나 생각하는 가격을 적어 주세요 (선택)'
            : '어떤 점이 아쉬웠는지 알려 주세요 (선택)';
          noteEl.placeholder = rec.intent === 'yes'
            ? '예: 아이 이름이 나오는 부분이 좋아요 / 9,900원이면 바로 살 것 같아요'
            : '예: 사진이 더 많이 움직였으면 좋겠어요 / 영상으로 받고 싶어요';
          setStatus('이 기기에 저장해 둔 응답이 있어요: ' + (rec.intent === 'yes' ? '₩19,900에 살 의향 있음' : '아직 아쉬워요'));
        }
      }
    } catch (e) {}
  }

  // ============================================================
  // 10. 시작
  // ============================================================
  function init() {
    stage.canvas = document.getElementById('stage');
    stage.ctx = stage.canvas.getContext('2d');
    editor.canvas = document.getElementById('editor');
    editor.ctx = editor.canvas.getContext('2d');

    grainPatterns = grainTiles.map(function (t) { return stage.ctx.createPattern(t, 'repeat'); });

    bindUI();
    updateMessagePlaceholder();
    updateMusicBtn();

    preload().then(function () {
      resizeStage();
      drawEditor();
      t0 = performance.now(); tickBase = 0;
      lastTick = -1; dirty = true;
      requestAnimationFrame(loop);
      // 최초 1프레임 그린 뒤 준비 완료 표시
      requestAnimationFrame(function () {
        try { drawStage(curTick()); } catch (e) { console.warn(e); }
        window.__vysReady = true;
      });
    });

    window.addEventListener('resize', function () { resizeStage(); drawEditor(); });
    if (window.ResizeObserver) {
      new ResizeObserver(function () { resizeStage(); }).observe(stage.canvas);
    }
  }

  // 테스트·검증용 읽기 전용 훅 (DOM/캔버스 상태만 노출)
  window.__vysDebug = {
    get fps() { return FPS; },
    get tick() { return curTick(); },
    get pose() { return lastMascot ? lastMascot.pose.code : null; },
    get poseLabel() { return lastMascot ? lastMascot.pose.label : null; },
    get poseOff() { return lastMascot ? lastMascot.off : -1; },
    get music() { return state.musicOn ? 'on' : 'off'; },
    get audioState() { return ac ? ac.state : 'none'; },
    get state() {
      return {
        mascot: state.mascot, template: state.template, name: state.name,
        hasPhoto: !!state.photo, isSample: state.isSample,
        zoom: state.transform.zoom, tx: state.transform.tx, ty: state.transform.ty,
        paused: state.paused, message: effectiveMessage(),
      };
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
