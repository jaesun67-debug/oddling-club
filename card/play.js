/* ============================================================
   Oddling 4버튼 초간단 놀이판 엔진 (2단계 · 2027-01-02 · 0원)
   — 단일 통합 오브젝트 모델: 캔버스 위 어떤 아이템(친구·스티커)이든
     톡 누르면 크기(−/＋) · 동작(포즈 여러 개인 친구만) · 💬 말풍선(1개) · 🗑 지우기
   — 말풍선은 자기 주인(친구·스티커) 머리 위 중앙에 1:1 로만 따라붙는다 (다른 아이템과 충돌·회피 계산 없음 · 절대 숨기거나 버리지 않고 100% 렌더 · 화면 경계 안쪽 clamp 만)
   — 톡 누르거나 끄는 아이템은 맨 앞(z-order)으로 올라오고, 그 말풍선도 가장 위에 그려진다
   — 저장(사진 PNG 1280×960 · 동영상 7초 MP4/WebM)은 play-save.js 가 담당
   — 20270102i: 🎞️ 4컷 장면 저장 슬롯(1~4번 · localStorage 'oddling_play_slots_v1') — 아래 8-B
   — 20270102o: 🎞️ 4컷 슬롯 UX 초간단 — 모서리 ✕ 제거 · 빈 칸 1탭=저장 · 저장된 칸 1탭=불러오기 · 초록(불러온) 칸 다시 탭=캔버스 위 큰 2버튼 바 「🔄 덮어쓰기 · 🗑️ 비우기」(바깥 탭/6초 자동 닫힘)
   — 20270102n: 📖 하단 2줄 설명란(동화책 나레이션) — 말풍선=캐릭터 대사 / 캔버스 맨 아래 2줄=엄마가 읽어 주는 상황 설명
       · 비워 두면 아무것도 안 그린다(기본 화면·캔버스 0px 변화 · 플레이스홀더 렌더 금지) · 적을 때만 캔버스 맨 아래 자막
       · 입력칸은 [저장] 시트 안에만(기본 화면 UI 변화 0px) · 사진·영상 저장·4컷 슬롯 썸네일/복원에 그대로 포함
   — 20270102p: ⌨️ PC 키보드 단축키 — Delete/Backspace = 선택된 친구·스티커 삭제(입력칸 안에서는 절대 안 함) · Esc = 시트/편집 띠/슬롯 2버튼 바 닫기
   — 20270102p: 📱 두 손가락 핀치 크기 조절 — 캔버스에 손가락 2개가 닿으면 선택된(없으면 첫 손가락이 잡은) 아이템의 scale 을
       두 손가락 거리 비율에 맞춰 실시간 조절(슬라이더와 같은 최소~최대 범위 clamp) · 핀치 중 드래그 0 · 손가락 하나 떼면 drag 재동기화(튐 0)
   — 20270102q: 💬 말풍선 직접 탭 → 그 자리 인라인 입력 — 캔버스에 그려진 말풍선 박스(꼬리 포함)를 짧게 탭(moved === false)하면
       주인 친구·스티커를 선택 + 말풍선 바로 그 자리에 같은 배경·테두리·폰트·크기의 인라인 <input> 이 떠서 즉시 포커스(커서 끝)
       · 타이핑마다 it.bubble 실시간 반영(캔버스 말풍선이 그대로 따라온다) · 편집 띠 #pb-bubble-in 과 양방향 동기화
       · Enter · 바깥 탭 · blur = 확정 닫힘 · Esc = 기존 6-B 로직으로 blur→닫힘 · 입력칸 안 Delete/Backspace 는 글자만 지운다(6-B 보호 유지)
       · 말풍선을 끌면(>6px) 주인 친구가 그대로 옮겨진다 · 모바일 키보드가 떠도 입력칸이 가려지지 않게 보정
   — 20270102r: 🌍 5개국어(KO·EN·ES·JA·ZH) — i18n.js 사전(T)으로 버튼·시트·토스트·말풍선 글씨·동작·친구 이름·배경 이름·저장 상태까지 그 자리에서 전환 (구버전 /card/full/ 튕김 0 · 'oc-langchange' → relang)
   — 20270102r: 📖 캔버스 맨 아래 2줄 설명(동화책) 알약을 직접 탭 → 그 자리 인라인 <textarea> (#pb-cap-float · 자막과 같은 크림 알약 · Enter/바깥 탭/blur 확정 · Esc 닫힘 · #pb-cap-1/2 와 양방향)
   — 20270102r: 💾 캔버스 오른쪽 아래 1탭 저장 버튼(#pb-fast-save · DOM 오버레이 → PNG/MP4 저장에 안 찍힘 · 📌 장면에 저장과 같은 동작)
   — 20270102r: 🔄 자동 임시저장 — 화면 지문이 바뀌면 0.5초 뒤 localStorage 'oddling_play_autosave_v1' 에 저장 → 다음 방문·새로고침 때 그대로 복원 (QuotaExceededError 방어 포함)
   — 20270102q: 📌 4컷 슬롯 바로 아래 1줄 컴팩트 알약 버튼 「📌 장면에 저장 / 📌 N번 칸에 저장」 — 1탭 즉시 저장·덮어쓰기(시트 열리면 슬롯과 함께 숨김)
   — 20270102q: 🖱️ PC 마우스 휠로 크기 조절 — 캔버스 위 휠: 선택된 아이템 → 없으면 커서 아래 아이템 · 위=확대(×1.08) · 아래=축소(÷1.08) · 대상 없으면 페이지 스크롤 그대로
   — 20270102s: ✨ [친구]·[스티커] 카드 → 캔버스 드래그 앤 드롭 (PC 마우스 · 모바일 터치 · 0원) — 아래 8-B
       · PC: 카드를 누른 채 6px 이상 끌면 반투명 고스트 썸네일이 따라온다 → 캔버스 위에서 놓으면 그 자리(논리 좌표 · clamp)에 등장
       · 모바일: 카드를 ~200ms 꾹 누르면(진동 15 · 고스트 살짝 커짐) 드래그 모드 → 손가락으로 캔버스에 놓으면 그 자리(논리 좌표 · clamp)에 등장
       · 짧게 탭 = 기존 그대로 가운데 등장 · 바로 밀면 = 기존처럼 시트 스크롤 · 캔버스 밖에서 놓으면 조용히 취소(추가 0 · 에러 0)
   ============================================================ */
(function () {
  'use strict';
  var D = window.PLAY_DATA;
  if (!D) { console.error('[play] PLAY_DATA missing'); return; }

  // ---------- 20270102r · 🌍 5개국어 (KO·EN·ES·JA·ZH) — 사전은 i18n.js (window.OC_I18N) ----------
  //   · 글씨·시트·토스트·안내는 전부 T('키') 로 — 없는 키는 영어 → 한국어 폴백 (i18n.js)
  //   · 친구 이름 frNameOf · 배경 이름 bgNameOf (한국어는 playdata 이름 그대로)
  //   · 언어가 바뀌면 'oc-langchange' 이벤트 → relang() 이 열린 시트·편집 띠·4컷·저장 버튼을 새 언어로 다시 그린다
  var I18N = window.OC_I18N || null;
  function T(k, v) { return I18N ? I18N.t(k, v) : k; }
  function curLang() { return I18N ? I18N.lang() : 'ko'; }
  function frNameOf(f) { return (I18N && f) ? I18N.frName(f) : (f ? f.name : ''); }
  function bgNameOf(b) { return (I18N && b) ? I18N.bgName(b) : (b ? b.name : ''); }
  function bubbleChipsNow() { return [T('bc_0'), T('bc_1'), T('bc_2')]; }
  function tabLabelOf(t) { var s2 = T('tab_' + t.key); return s2 === ('tab_' + t.key) ? t.label : s2; }
  function stabLabelOf(t) { var s2 = T('stab_' + t.key); return s2 === ('stab_' + t.key) ? t.label : s2; }

  var SW = 960, SH = 720;                 // 논리 무대 좌표 (4:3)
  var EXPORT_W = 1280, EXPORT_H = 960;
  var CHAR_SIZE0 = 318, STICKER_SIZE0 = 128, PHOTO_W0 = 208;
  var POSE_DWELL_MS = 1200;               // 자동 동작 바뀜 간격
  var MAX_ITEMS = 8;
  var FONT = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic","Nanum Gothic",system-ui,sans-serif';
  // 20270102h — 💬 말풍선 글씨 폰트 4종(무료 Google Fonts · OFL) + 크기 3단(작게 A− · 보통 A · 크게 A＋)
  //   · ★ 말풍선마다 따로! (item.bubbleFont · item.bubbleSize — 고른 캐릭터/스티커/사진의 말풍선만 바뀐다 · 남의 말풍선은 그대로)
  //   · 사진·영상 저장에도 각 말풍선의 제 폰트·크기 그대로 렌더
  //   · vs = 글꼴마다 실제로 보이는 글씨 크기가 달라서 맞춰 주는 시각 배율 (Gaegu·Poor Story 는 글자가 작게 나옴)
  var BUBBLE_BASE = 30;               // 「보통」 기준 글자 크기 (논리 무대 960×720 기준 px)
  var BUBBLE_MAXW = 380;              // 말풍선 최대 글줄 폭
  var BUBBLE_STEPS = [
    { key: 's', mark: 'A−', label: '작게', f: 0.80 },
    { key: 'm', mark: 'A', label: '보통', f: 1.00 },
    { key: 'l', mark: 'A＋', label: '크게', f: 1.24 }
  ];
  var BUBBLE_FONTS = [
    { key: 'round', label: '둥근고딕', fam: 'Jua', weight: 400, vs: 1.00, stack: '"Jua","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif' },
    { key: 'chubby', label: '통통동글', fam: 'Gaegu', weight: 700, vs: 1.20, stack: '"Gaegu","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif' },
    { key: 'hand', label: '손글씨', fam: 'Poor Story', weight: 400, vs: 1.10, stack: '"Poor Story","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif' },
    { key: 'serif', label: '깔끔명조', fam: 'Gowun Batang', weight: 700, vs: 1.00, stack: '"Gowun Batang","Noto Serif KR","Apple SD Gothic Neo",serif' }
  ];

  // 20270102n — 📖 하단 2줄 설명란(동화책 나레이션) 상수
  //   · 말풍선 = 캐릭터 대사 / 캔버스 맨 아래 = 엄마가 아이에게 읽어 주는 상황 설명 (2줄)
  //   · 비어 있으면 layoutCaption 이 null → 캔버스에 아무것도 안 그린다 (기존과 100% 동일)
  var CAP_MAX_LINE = 28;      // 한 줄 최대 글자 수 (입력칸 maxlength · 두 줄 합쳐 56자)
  var CAP_MAXW = 840;         // 자막 한 줄 최대 폭 (논리 무대 960 기준)
  var CAP_BOTTOM = 18;        // 무대 맨 아래 여백
  var CAP_SIZES = [34, 31, 28, 25, 22];   // 글씨 크기 자동 맞춤(큰 글씨부터 · 두 줄이 한 줄 폭 안에 들어오는 첫 크기)
  var CAP_FONT_STACK = '"Jua","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  // ---------- 20270102h · 말풍선 글씨(폰트 4종 · 크기 3단) — 말풍선(아이템)마다 따로 ----------
  var DEFAULT_FONT = BUBBLE_FONTS[0].key;   // 새 말풍선 기본: 둥근고딕 (Jua)
  var DEFAULT_SIZE = 1;                      // 새 말풍선 기본: 보통 (A)
  function fontDefOf(key) {
    for (var i = 0; i < BUBBLE_FONTS.length; i++) if (BUBBLE_FONTS[i].key === key) return BUBBLE_FONTS[i];
    return BUBBLE_FONTS[0];
  }
  function sizeStepOf(i) { return BUBBLE_STEPS[clamp(parseInt(i, 10) || 0, 0, BUBBLE_STEPS.length - 1)]; }
  function itemFontKey(it) { return (it && it.bubbleFont) ? it.bubbleFont : DEFAULT_FONT; }
  function itemSizeIdx(it) { return (it && it.bubbleSize != null) ? clamp(parseInt(it.bubbleSize, 10) || 0, 0, BUBBLE_STEPS.length - 1) : DEFAULT_SIZE; }
  // 그 아이템의 폰트·크기로 그릴 말풍선 글씨의 측정값 한 벌 (wrapBubble · drawBubble 이 같은 값을 쓴다)
  function bubbleTypeFor(it) {
    var fd = fontDefOf(itemFontKey(it)), st = sizeStepOf(itemSizeIdx(it)), f = st.f;
    var fs = Math.max(14, Math.round(BUBBLE_BASE * f * fd.vs));
    return {
      font: fd.weight + ' ' + fs + 'px ' + fd.stack,
      fs: fs,
      lineh: Math.round(fs * 1.24),
      padx: Math.round(22 * f),
      pady: Math.round(12 * f),
      tail: Math.max(10, Math.round(13 * f))
    };
  }
  // 그 아이템의 폰트를 실제로 불러온다 (Google Fonts · 실패해도 앱은 그대로 진행)
  function loadItemFont(it) {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    var fd = fontDefOf(itemFontKey(it));
    var sample = ((it && it.bubble ? it.bubble : '') + ' 안녕 가나다 0123').trim();
    try {
      return document.fonts.load(fd.weight + ' 30px "' + fd.fam + '"', sample).catch(function () { return null; });
    } catch (e) { return Promise.resolve(); }
  }
  function loadAllItemFonts() { return S.items.map(function (it) { return loadItemFont(it); }); }
  // 20270102n — 하단 설명란 글씨(Jua)도 저장 전에 미리 불러온다
  function loadCaptionFont() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    try {
      return document.fonts.load('400 34px "Jua"', ((S.caption || '') + ' 가나다 0123').trim()).catch(function () { return null; });
    } catch (e) { return Promise.resolve(); }
  }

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
    // 사진·영상 저장 전에는 말풍선마다 제 폰트가 다 불러와질 때까지 기다린다 (다른 글꼴로 저장되는 일 0)
    return Promise.all(sceneSrcs().map(whenImg).concat(loadAllItemFonts()).concat([loadCaptionFont()]));
  }

  // ---------- 2. 상태 ----------
  var S = {
    bgKey: D.defaultBg,
    customBg: null,
    items: [],
    selId: null,
    nextId: 1,
    zSeq: 0,           // 톡 누른 순서 — 클수록 앞 레이어
    sheet: null,       // 'bg' | 'friend' | 'sticker' | 'save' | null
    caption: '',       // 20270102n — 📖 하단 2줄 설명 ('' = 안 그림 · 두 줄은 '\n' 으로 연결) — 4컷 슬롯에도 함께 보관
    stickerTab: 'deco',
    t0: performance.now()
  };
  var autoLastSig = '';      // 20270102r — 🔄 자동 임시저장: 마지막으로 저장한 화면 지문 (루프에서 비교)

  function makeChar(key, x, y, scale, poseIdx) {
    var f = FRIEND_BY_KEY[key];
    if (!f) return null;
    return {
      id: S.nextId++, kind: 'char', key: key, name: f.name, face: f.face,
      poses: f.poses, poseIdx: poseIdx || 0, auto: true,
      x: x, y: y, scale: scale || 1, bubble: '', bubbleFont: DEFAULT_FONT, bubbleSize: DEFAULT_SIZE, phase: Math.random() * 6.283, zFront: 0
    };
  }
  function makeSticker(def, x, y) {
    return {
      id: S.nextId++, kind: 'sticker', key: def.id, cat: def.cat, img: def.img, ratio: def.ratio || 1,
      name: T('stickerName'), x: x, y: y, scale: 1, bubble: '', bubbleFont: DEFAULT_FONT, bubbleSize: DEFAULT_SIZE, phase: Math.random() * 6.283, zFront: 0,
      rot: (Math.random() - 0.5) * 0.08
    };
  }
  // 20270102f — 📷 사진 넣기: 기기 사진 한 장을 스티커와 같은 단일 통합 오브젝트 모델에 올린다
  // (크기·드래그·말풍선·지우기·저장 전부 공용).
  //   · 투명 PNG/WebP (hasAlpha) → 흰 배경·테두리 없이 투명 그대로
  //   · 불투명 사진(JPG 등) → 둥근 모서리 + 얇은 흰 테두리 카드
  function makePhoto(src, ratio, x, y, hasAlpha) {
    var r = clamp(ratio || 1, 0.45, 2.4);
    var sc = clamp(258 / (PHOTO_W0 * r), 0.45, 1);
    return {
      id: S.nextId++, kind: 'photo', key: 'photo', img: src, ratio: r, hasAlpha: !!hasAlpha,
      name: T('photoName'), x: x, y: y, scale: sc, bubble: '', bubbleFont: DEFAULT_FONT, bubbleSize: DEFAULT_SIZE, phase: Math.random() * 6.283, zFront: 0,
      rot: (Math.random() - 0.5) * 0.06
    };
  }

  // 첫 화면 — 양모 정본 친구 2마리 + 말풍선 2개 (들어오자마자 노는 판)
  // 20270102r — 기본 말풍선 2개도 지금 언어로 (한국어는 playdata 글씨 그대로)
  var DEFAULT_BUBBLE_KEY = { '안녕! 같이 놀자!': 'def_b0', '메! 메! 퐁!': 'def_b1' };
  function defaultBubbleOf(txt) {
    if (!txt) return '';
    var k = DEFAULT_BUBBLE_KEY[txt];
    return k ? T(k) : txt;
  }
  function initDefaultScene() {
    S.items = [];
    S.nextId = 1;
    D.defaultItems.forEach(function (d) {
      var it = makeChar(d.key, d.x, d.y, d.scale || 1, d.pose || 0);
      if (!it) return;
      it.bubble = defaultBubbleOf(d.bubble || '');
      S.items.push(it);
    });
  }

  // ---------- 3. 캔버스 · 루프 ----------
  var stageCv = $('pb-stage');
  var stageWrap = document.querySelector('.pb-stagewrap');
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
    syncInlineBubblePos();          // 20270102q — 💬 인라인 말풍선 입력칸이 말풍선 자리를 실시간 따라간다
    syncInlineCapPos();             // 20270102r — 📖 인라인 설명 입력칸이 자막 알약 자리를 실시간 따라간다 (글씨가 늘면 함께 커진다)
    // 20270102r — 🔄 자동 임시저장: 화면 지문이 달라졌으면(드래그·크기·동작·말풍선·설명·배경·추가/삭제) 0.5초 뒤 조용히 저장
    if (autoLastSig) {
      var sg = liveSig();
      if (sg !== autoLastSig) { autoLastSig = sg; scheduleAutosave(); }
    }
    /* 20270102o — 4컷 슬롯 초록 테두리는 「지금 불러온(작업 중인) 칸」 표시로 고정 (무대가 바뀌어도 안 풀린다 → 다시 탭 = 덮어쓰기/비우기) */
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

  // 📷 내 사진 — 투명 이미지는 그대로, 불투명 사진은 흰 테두리 + 둥근 모서리 카드
  function photoPad(size) { return Math.max(6, size * 0.045); }
  function drawPhoto(ctx, item, t) {
    var img = getImg(item.img);
    var size = PHOTO_W0 * item.scale;
    var h = size * (item.ratio || 1);
    var bob = 2.4 * Math.sin(t * 2.2 + item.phase);
    var wob = 0.012 * Math.sin(t * 1.7 + item.phase);
    if (item.hasAlpha) {
      // 투명 PNG/WebP — 프레임 없이 투명 그대로 (캐릭터·스티커처럼)
      ctx.save();
      ctx.translate(item.x, item.y + bob);
      ctx.rotate(item.rot + wob);
      if (img) ctx.drawImage(img, -size / 2, -h / 2, size, h);
      ctx.restore();
      return { left: item.x - size / 2, right: item.x + size / 2, top: item.y + bob - h / 2, bottom: item.y + bob + h / 2, w: size, h: h,
        l: item.x - size / 2, r: item.x + size / 2, t: item.y + bob - h / 2, b: item.y + bob + h / 2 };
    }
    var pad = photoPad(size);
    var W = size + pad * 2, H = h + pad * 2, rad = Math.min(18, size * 0.09);
    ctx.save();
    ctx.translate(item.x, item.y + bob);
    ctx.rotate(item.rot + wob);
    // 흰 카드 테두리 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(20,14,8,0.30)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    rr(ctx, -W / 2, -H / 2, W, H, rad);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
    // 사진 — 둥근 모서리로 자르기
    if (img) {
      ctx.save();
      rr(ctx, -size / 2, -h / 2, size, h, Math.max(4, rad - 3));
      ctx.clip();
      ctx.drawImage(img, -size / 2, -h / 2, size, h);
      ctx.restore();
    }
    ctx.restore();
    return { left: item.x - W / 2, right: item.x + W / 2, top: item.y + bob - H / 2, bottom: item.y + bob + H / 2, w: W, h: H,
      l: item.x - W / 2, r: item.x + W / 2, t: item.y + bob - H / 2, b: item.y + bob + H / 2 };
  }

  // ----- 말풍선 측정 · 배치 -----
  var mctx = document.createElement('canvas').getContext('2d');
  function wrapBubble(text, it) {
    var ty = bubbleTypeFor(it);
    mctx.font = ty.font;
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
    return { lines: lines, w: Math.ceil(maxW) + ty.padx * 2, h: lines.length * ty.lineh + ty.pady * 2, ty: ty };
  }

  // 말풍선 기준점 — 주인의 머리 위 중앙. 포즈가 바뀌어도 흔들리지 않게
  // 친구는 가진 포즈 중 가장 큰 높이(머리 끝) 기준, 스티커는 스티커 위쪽 중앙.
  function bubbleAnchor(it) {
    if (it.kind === 'char') {
      var k = CHAR_SIZE0 * it.scale / 440;
      var hh = 0;
      for (var i = 0; i < it.poses.length; i++) {
        var bb = it.poses[i].bbox;
        if (bb[3] - bb[1] > hh) hh = bb[3] - bb[1];
      }
      return { cx: it.x, top: it.y - hh * k };
    }
    if (it.kind === 'photo') {
      var ps = PHOTO_W0 * it.scale, pp = photoPad(ps);
      return { cx: it.x, top: it.y - (ps * (it.ratio || 1) + (it.hasAlpha ? 0 : pp * 2)) / 2 };
    }
    var size = STICKER_SIZE0 * it.scale;
    var sh = size * (it.ratio || 1);
    return { cx: it.x, top: it.y - sh / 2 };
  }

  // 말풍선 — 남의 말풍선·다른 아이템과 서로 밀고 당기지 않는다.
  // 각자 자기 주인 머리 위 중앙에 1:1 로만 붙고, 무대 경계 안쪽으로 clamp 만 한다.
  // 숨김·건너뜀·화면 밖 배치는 없다 — 글씨가 있는 아이템은 개수와 상관없이 100% 렌더.
  function layoutBubbles(items) {
    var placed = [];
    items.forEach(function (it) {
      var text = String(it.bubble || '').trim();
      if (!text) return;
      var m = wrapBubble(text, it);
      var ty = m.ty;
      var a = bubbleAnchor(it);
      var cx = clamp(a.cx, m.w / 2 + 8, SW - m.w / 2 - 8);
      var top = a.top - ty.tail - 8 - m.h;
      if (top < 10) top = 10;
      var l = cx - m.w / 2, r = cx + m.w / 2;
      var rad = Math.min(24, m.h / 2);
      placed.push({
        id: it.id, x: cx, y: top + m.h / 2, w: m.w, h: m.h,
        l: l, r: r, t: top, b: top + m.h,
        tx: (l + rad + 12 <= r - rad - 12) ? clamp(a.cx, l + rad + 12, r - rad - 12) : cx,
        lines: m.lines, text: text, ty: ty
      });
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

  // 말풍선 한 덩어리 경로 (20270102f) — 둥근 사각형 아래 변에 삼각형 꼬리를 이어 붙인 단일 path.
  // 예전에는 사각형과 꼬리를 따로 fill/stroke 한 뒤 흰 사각형으로 이음새를 덮었는데, 모서리 호와
  // 4px 외곽선이 겹치며 꼬리 위에 가느다란 갈색 줄이 남았다 → 이제 fill 한 번 · stroke 한 번.
  function bubblePath(ctx, x, y, w, h, rad, tx, tail) {
    var tw = 12;
    var lo = x + rad + tw, hi = x + w - rad - tw;
    if (lo > hi) { lo = hi = x + w / 2; }
    tx = clamp(tx, lo, hi);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.lineTo(tx + tw, y + h);
    ctx.lineTo(tx, y + h + tail);
    ctx.lineTo(tx - tw, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
    return tx;
  }

  function drawBubble(ctx, b) {
    var x = b.l, y = b.t, w = b.w, h = b.h, rad = Math.min(24, h / 2);
    var ty = b.ty;   /* layoutBubbles 가 그 말풍선 주인의 폰트·크기로 계산해 둔 값 */
    // 꼬리 (아래 → 주인 머리 쪽으로, 말풍선 안쪽으로 clamp — bubblePath 안에서)
    var tx = (b.tx == null ? b.x : b.tx);
    // 한 덩어리 말풍선 — 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(20,14,8,0.28)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 4;
    bubblePath(ctx, x, y, w, h, rad, tx, ty.tail);
    ctx.fillStyle = '#FFFDF6';
    ctx.fill();
    ctx.restore();
    // 한 덩어리 외곽선 — 같은 path 를 그대로 한 번만 stroke (꼬리 이음새 0px)
    bubblePath(ctx, x, y, w, h, rad, tx, ty.tail);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4A382C';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    // 글씨 — 지금 고른 폰트(4종) · 크기(A−/A/A＋)
    ctx.font = ty.font;
    ctx.fillStyle = '#3A2A20';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    b.lines.forEach(function (line, i) {
      ctx.fillText(line, b.x, y + ty.pady + ty.lineh * (i + 0.5) + 1);
    });
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
  }

  // ---------- 20270102n · 📖 하단 2줄 설명란(동화책 나레이션) ----------
  // 설명 글 → 실제로 그릴 줄 (빈 줄 제거 · 최대 2줄 · 줄당 28자)
  function captionLinesOf(text) {
    var out = [];
    String(text == null ? '' : text).replace(/\r/g, '').split('\n').forEach(function (l) {
      l = l.replace(/\s+/g, ' ').trim();
      if (l) out.push(l.slice(0, CAP_MAX_LINE));
    });
    return out.slice(0, 2);
  }
  // 두 입력칸 → 저장용 설명 글 (앞뒤 빈 줄은 자연히 붙는다 · 둘째 줄이 비면 한 줄만)
  function captionTextOf(a, b) {
    var l1 = String(a == null ? '' : a).replace(/\s+/g, ' ').trim().slice(0, CAP_MAX_LINE);
    var l2 = String(b == null ? '' : b).replace(/\s+/g, ' ').trim().slice(0, CAP_MAX_LINE);
    return [l1, l2].filter(function (s) { return !!s; }).join('\n');
  }
  // 설명 글 → 무대 맨 아래 중앙 자막 상자 (비어 있으면 null → 아무것도 안 그림)
  function layoutCaption(text) {
    var lines = captionLinesOf(text);
    if (!lines.length) return null;
    var fs = CAP_SIZES[CAP_SIZES.length - 1], maxw = 0;
    for (var k = 0; k < CAP_SIZES.length; k++) {
      fs = CAP_SIZES[k];
      mctx.font = '400 ' + fs + 'px ' + CAP_FONT_STACK;
      maxw = 0;
      for (var i = 0; i < lines.length; i++) maxw = Math.max(maxw, mctx.measureText(lines[i]).width);
      if (maxw <= CAP_MAXW) break;
    }
    var lineh = Math.round(fs * 1.24);
    var padx = Math.round(fs * 0.82);
    var pady = Math.round(fs * 0.42);
    var w = Math.min(SW - 20, Math.ceil(maxw) + padx * 2);
    var h = lines.length * lineh + pady * 2;
    return {
      lines: lines, fs: fs, font: '400 ' + fs + 'px ' + CAP_FONT_STACK, lineh: lineh, padx: padx, pady: pady,
      w: w, h: h, x: Math.round((SW - w) / 2), y: Math.round(SH - CAP_BOTTOM - h)
    };
  }
  // 진짜 동화책 아래쪽처럼 — 반투명 크림 알약 · 부드러운 그림자 · Jua 글씨 가운데 정렬 (말풍선과 달리 꼬리 없음)
  function drawCaption(ctx) {
    var c = layoutCaption(S.caption);
    if (!c) return null;
    var rad = Math.min(28, c.h / 2);
    ctx.save();
    ctx.shadowColor = 'rgba(20,14,8,0.26)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    rr(ctx, c.x, c.y, c.w, c.h, rad);
    ctx.fillStyle = 'rgba(255,249,238,0.92)';
    ctx.fill();
    ctx.restore();
    rr(ctx, c.x, c.y, c.w, c.h, rad);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(96,72,54,0.82)';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.font = c.font;
    ctx.fillStyle = '#3D2C22';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (var i = 0; i < c.lines.length; i++) {
      ctx.fillText(c.lines[i], c.x + c.w / 2, c.y + c.pady + c.lineh * (i + 0.5) + 1);
    }
    ctx.textAlign = 'start';
    ctx.textBaseline = 'alphabetic';
    return { x: c.x, y: c.y, w: c.w, h: c.h, fs: c.fs, lines: c.lines.slice() };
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

    var order = drawOrder();
    var geom = {};
    order.forEach(function (it) {
      geom[it.id] = it.kind === 'char' ? drawChar(ctx, it, t, tMs)
        : (it.kind === 'photo' ? drawPhoto(ctx, it, t) : drawSticker(ctx, it, t));
    });
    if (opts.preview && S.selId && geom[S.selId]) drawSelection(ctx, geom[S.selId]);
    // 말풍선도 같은 순서로 그린다 — 마지막에 그린(맨 앞으로 올라온) 아이템의 말풍선이 가장 위
    var bubbles = layoutBubbles(order);
    bubbles.forEach(function (b) {
      // 20270102q — 💬 인라인으로 글씨를 치는 중인 말풍선은 입력칸이 그 자리를 대신 그린다 (저장 렌더는 그대로)
      if (opts.preview && inlineEdit && b.id === inlineEdit.itemId) return;
      drawBubble(ctx, b);
    });
    // 20270102r — 📖 인라인으로 설명을 치는 중이면 캔버스 자막은 입력칸이 그 자리를 대신 그린다 (사진·영상 저장 렌더는 그대로)
    var cap = (opts.preview && capEdit) ? null : drawCaption(ctx);          // 20270102n — 📖 하단 2줄 설명(비면 null → 아무것도 안 그림)
    ctx.restore();
    if (opts.preview) lastScene = { geom: geom, bubbles: bubbles, caption: cap };
    return { geom: geom, bubbles: bubbles, caption: cap };
  }

  // ---------- 5. 터치 · 끌기 ----------
  // 그리는 순서 = 겹침 순서. 톡 누른 순서(zFront)가 클수록 앞, 누른 적 없으면
  // 스티커 → 친구 → 아래(y) 순 (기존 기본 순서 그대로).
  function drawOrder() {
    return S.items.slice().sort(function (a, b) {
      var fa = a.zFront || 0, fb = b.zFront || 0;
      if (fa !== fb) return fa - fb;
      var ka = a.kind === 'char' ? 0 : 1, kb = b.kind === 'char' ? 0 : 1;
      return (ka - kb) || (a.y - b.y);
    });
  }
  var drag = null;
  function stagePos(e) {
    var r = stageCv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * SW / r.width, y: (e.clientY - r.top) * SH / r.height };
  }
  function hitTest(p) {
    var order = drawOrder();
    for (var i = order.length - 1; i >= 0; i--) {
      var it = order[i], g = lastScene.geom[it.id];
      if (!g) continue;
      if (p.x >= g.left - 8 && p.x <= g.right + 8 && p.y >= g.top - 8 && p.y <= g.bottom + 8) return it;
    }
    return null;
  }
  // ---------- 5-B. 20270102p · 📱 두 손가락 핀치 크기 조절 (모바일 · 0원) ----------
  //   · 캔버스 위에 손가락(포인터) 2개가 닿으면: 지금 선택된 아이템 → 없으면 먼저 닿은 손가락이 잡은 아이템이 대상
  //   · 두 손가락 사이 거리 비율(d_now / d_start)만큼 scale 을 실시간 조절
  //     (크기를 바꿀 수 있는 범위는 편집 띠 크기 슬라이더와 같은 최소~최대 · 0.01 단위 · 손가락을 
  //      아무리 벌리거나 오므려도 최소/최대에서 멈춘다)
  //   · 핀치 중에는 한 손가락 드래그·페이지 스크롤이 절대 겹치지 않는다 (touch-action:none 은 #pb-stage 기존 그대로 + preventDefault)
  //   · 손가락 하나가 떨어지면: 핀치 종료 → 남은 손가락 위치 기준으로 drag 를 다시 맞춰(재동기화)
  //     아이템이 툭 튀지 않고 그 자리에서 이어 끌린다
  var pointers = {};        // 지금 캔버스에 닿아 있는 손가락들 { pointerId: {x, y} } — 좌표는 논리 무대(960×720) 기준
  var pinch = null;         // { target, d0, scale0 } — 핀치 중일 때만
  function pointerCount() { return Object.keys(pointers).length; }
  function pointerDist(idA, idB) {
    var a = pointers[idA], b = pointers[idB];
    if (!a || !b) return 0;
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function syncScaleRange(it) {
    if (it && S.selId === it.id && elRange) elRange.value = String(it.scale);
  }
  stageCv.addEventListener('pointerdown', function (e) {
    e.preventDefault();
    try { stageCv.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    var p = stagePos(e);
    pointers[e.pointerId] = { x: p.x, y: p.y };
    var ids = Object.keys(pointers);
    // 두 손가락이 닿았다 → 핀치 시작 (대상: 선택된 아이템 · 없으면 첫 손가락이 잡은 아이템)
    if (ids.length === 2 && !pinch) {
      var target = selectedItem() || (drag && drag.kind === 'item' ? drag.item : null);
      if (target) {
        pinch = { target: target, d0: Math.max(1, pointerDist(ids[0], ids[1])), scale0: target.scale };
        drag = null;                          // 한 손가락 드래그 · 빈 곳 탭(선택 해제)이 겹치지 않는다
        if (e.cancelable) e.preventDefault();
        return;
      }
      // 핀치 대상이 없으면(선택도 없고 첫 손가락도 빈 곳) → 두 손가락은 아무것도 하지 않는다 (드래그·선택 해제 0)
      drag = null;
      return;
    }
    if (pinch || ids.length > 1) return;      // 핀치 중 · 세 번째 손가락은 무시
    // 20270102r — 📖 캔버스 맨 아래 2줄 설명 알약을 짧게 탭 → 그 자리에서 바로 설명 고치기 (자막이 가장 위에 그려지므로 먼저 본다)
    var cb = lastScene.caption;
    if (cb && p.x >= cb.x - 6 && p.x <= cb.x + cb.w + 6 && p.y >= cb.y - 6 && p.y <= cb.y + cb.h + 6) {
      closeInlineBubble();
      if (S.selId) deselect();
      drag = { kind: 'caption', pointerId: e.pointerId, x0: p.x, y0: p.y, moved: false };
      return;
    }
    // 20270102q — 💬 이미 그려진 말풍선 박스(꼬리 포함)를 짧게 탭 → 그 자리에서 바로 글씨 편집 (끌면 주인 친구가 옮겨진다)
    var bb = hitBubbleAt(p);
    if (bb) {
      var owner = itemById(bb.id);
      if (owner) {
        closeInlineBubble();
        selectItem(owner.id);
        drag = { kind: 'bubble', item: owner, pointerId: e.pointerId, dx: owner.x - p.x, dy: owner.y - p.y, x0: p.x, y0: p.y, moved: false };
        return;
      }
    }
    var it = hitTest(p);
    if (!it) { drag = { kind: 'empty', pointerId: e.pointerId, x0: p.x, y0: p.y, moved: false }; return; }
    selectItem(it.id);
    drag = { kind: 'item', item: it, pointerId: e.pointerId, dx: it.x - p.x, dy: it.y - p.y, x0: p.x, y0: p.y, moved: false };
  });
  stageCv.addEventListener('pointermove', function (e) {
    if (pointers[e.pointerId]) { var pp = stagePos(e); pointers[e.pointerId].x = pp.x; pointers[e.pointerId].y = pp.y; }
    if (pinch) {                              // 핀치 중 — 두 손가락 거리 비율로 크기 조절 (한 손가락 드래그 0)
      var pids = Object.keys(pointers);
      if (pids.length >= 2) {
        var tgt = pinch.target;
        if (tgt && S.items.indexOf(tgt) >= 0) {
          var lim = scaleLimitsOf(tgt);
          var ns = pinch.scale0 * (pointerDist(pids[0], pids[1]) / pinch.d0);
          tgt.scale = Math.round(clamp(ns, lim[0], lim[1]) * 100) / 100;
          syncScaleRange(tgt);
        }
      }
      if (e.cancelable) e.preventDefault();
      return;
    }
    if (!drag || drag.pointerId !== e.pointerId) return;   // 드래그는 그 손가락만 (다른 손가락은 간섭 0)
    var p = stagePos(e);
    if (!drag.moved && Math.sqrt((p.x - drag.x0) * (p.x - drag.x0) + (p.y - drag.y0) * (p.y - drag.y0)) < 6) return;
    drag.moved = true;
    if (drag.kind === 'item' || drag.kind === 'bubble') {
      var it = drag.item;
      it.x = clamp(p.x + drag.dx, 50, SW - 50);
      it.y = clamp(p.y + drag.dy, 120, SH - 16);
    }
  });
  function endDrag(e) {
    if (!drag) return;
    var d = drag; drag = null;
    if (d.kind === 'empty' && !d.moved && pointerCount() === 0) deselect();
    // 20270102q — 💬 말풍선을 짧게 탭했으면(moved === false) 그 자리에서 바로 글씨 입력
    if (d.kind === 'bubble' && !d.moved && pointerCount() === 0 && S.items.indexOf(d.item) >= 0) openInlineBubble(d.item);
    // 20270102r — 📖 설명 알약을 짧게 탭했으면 그 자리에서 바로 설명 입력
    if (d.kind === 'caption' && !d.moved && pointerCount() === 0) openInlineCaption();
  }
  function endPointer(e) {
    var had = !!pointers[e.pointerId];
    delete pointers[e.pointerId];
    var n = pointerCount();
    if (pinch) {
      if (n >= 2) return;                     // 아직 두 손가락 이상 → 핀치 계속
      var tgt = pinch.target; pinch = null; drag = null;
      if (n === 1) {
        // ★ 손가락 하나가 떨어졌을 때 툭 튀지 않게 — 남은 손가락 위치 기준으로 드래그를 다시 맞춘다
        var restId = Number(Object.keys(pointers)[0]);
        var rp = pointers[restId];
        if (tgt && rp && S.items.indexOf(tgt) >= 0) {
          drag = { kind: 'item', item: tgt, pointerId: restId, dx: tgt.x - rp.x, dy: tgt.y - rp.y, x0: rp.x, y0: rp.y, moved: true };
        }
      }
      return;
    }
    if (!had) return;
    if (drag && drag.pointerId === e.pointerId) endDrag(e);
  }
  stageCv.addEventListener('pointerup', endPointer);
  stageCv.addEventListener('pointercancel', function (e) {
    delete pointers[e.pointerId];
    if (pinch) { if (pointerCount() < 2) { pinch = null; drag = null; } return; }
    if (drag && drag.pointerId === e.pointerId) drag = null;
  });
  // 캡처가 예기치 않게 풀렸을 때(창 전환 등) 손가락 상태가 남지 않게 청소
  stageCv.addEventListener('lostpointercapture', function (e) {
    if (!pointers[e.pointerId]) return;
    delete pointers[e.pointerId];
    if (pinch && pointerCount() < 2) { pinch = null; drag = null; }
  });
  // ---------- 5-C. 20270102q · 🖱️ PC 마우스 휠 크기 조절 (0원) ----------
  //   · 대상 = 지금 선택된 아이템 → 없으면 마우스 커서 아래 잡힌 아이템 (그 아이템을 선택해 준다)
  //   · 위로(deltaY < 0) = 확대 ×1.08 · 아래로(deltaY > 0) = 축소 ÷1.08 · 핀치·슬라이더와 같은 scaleLimitsOf() 로 clamp
  //   · 대상이 있으면 e.preventDefault() (페이지 스크롤 0) · 대상이 없으면 아무것도 안 하고 기본 스크롤 그대로
  stageCv.addEventListener('wheel', function (e) {
    var it = selectedItem();
    if (!it) {
      var p = stagePos(e);
      it = hitTest(p);
      if (!it) return;                          // 대상 없음 → 기본 페이지 스크롤
      selectItem(it.id);                        // 커서 아래 아이템을 선택(편집 띠·슬라이더 표시)
    }
    e.preventDefault();
    var dy = e.deltaY;
    if (!dy) return;
    var lim = scaleLimitsOf(it);
    var f = dy < 0 ? 1.08 : (1 / 1.08);
    it.scale = Math.round(clamp(it.scale * f, lim[0], lim[1]) * 100) / 100;
    syncScaleRange(it);
  }, { passive: false });

  // ---------- 6. 선택 · 편집 띠 ----------
  var elBtns = $('pb-btns'), elHint = $('pb-hint'), elEdit = $('pb-edit');
  var elEditName = $('pb-edit-name'), elRange = $('pb-size-range');
  var elPoseRow = $('pb-pose-row'), elPoseChips = $('pb-pose-chips');
  var elBubbleIn = $('pb-bubble-in'), elBubbleChips = $('pb-bubble-chips');
  var elFontChips = $('pb-font-chips'), elSizeChips = $('pb-size-chips');
  var lastAutoHi = -2;

  // ---------- 20270102h · 말풍선 글씨 컨트롤 (폰트 4칩 · 크기 A− / A / A＋) — 고른 아이템의 말풍선만 바뀐다 ----------
  function refreshStyleChips() {
    var it = selectedItem();
    var fk = it ? itemFontKey(it) : null;
    var sz = it ? itemSizeIdx(it) : null;
    if (elFontChips) Array.prototype.forEach.call(elFontChips.children, function (b) {
      b.setAttribute('aria-pressed', String(!!it && b.getAttribute('data-font') === fk));
    });
    if (elSizeChips) Array.prototype.forEach.call(elSizeChips.children, function (b) {
      b.setAttribute('aria-pressed', String(!!it && parseInt(b.getAttribute('data-fsize'), 10) === sz));
    });
  }
  function setBubbleFont(key) {
    var it = selectedItem();
    if (!it) return;
    if (!BUBBLE_FONTS.some(function (f) { return f.key === key; })) return;
    it.bubbleFont = key;          // ★ 이 아이템(말풍선)만 바뀐다 — 다른 말풍선은 그대로
    refreshStyleChips();
    loadItemFont(it);
    toast(T('toastFont', { v: T('font_' + fontDefOf(key).key) }));
  }
  function setBubbleSize(i) {
    var it = selectedItem();
    if (!it) return;
    i = clamp(parseInt(i, 10) || 0, 0, BUBBLE_STEPS.length - 1);
    if (i === itemSizeIdx(it)) return;
    it.bubbleSize = i;            // ★ 이 아이템(말풍선)만 바뀐다
    refreshStyleChips();
    loadItemFont(it);
    toast(T('toastSize', { v: T('sz_' + sizeStepOf(i).key) }));
  }
  function buildStyleChips() {
    if (elFontChips) {
      elFontChips.innerHTML = '';
      BUBBLE_FONTS.forEach(function (fd) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'pb-chip pb-fontchip';
        b.setAttribute('data-font', fd.key);
        var fl = T('font_' + fd.key);
        b.setAttribute('aria-label', T('ariaBubbleFont', { v: fl }));
        b.setAttribute('title', fl);
        b.style.fontFamily = fd.stack;
        b.style.fontWeight = String(fd.weight);
        b.textContent = fl;
        b.addEventListener('click', function () { setBubbleFont(fd.key); });
        elFontChips.appendChild(b);
      });
    }
    // 20270102r — 크기 칩(A−/A/A＋) 클릭 연결은 딱 한 번만 (언어가 바뀌어 buildStyleChips 가 다시 불려도 리스너 중복 0)
    if (elSizeChips && !styleChipsBound) {
      styleChipsBound = true;
      Array.prototype.forEach.call(elSizeChips.children, function (b) {
        b.addEventListener('click', function () { setBubbleSize(parseInt(b.getAttribute('data-fsize'), 10)); });
      });
    }
    refreshStyleChips();
  }
  var styleChipsBound = false;

  // PC 마우스 휠로도 칩 줄을 좌우로 넘길 수 있게 (가로로 넘칠 때만 · 세로 스크롤은 그대로)
  [elPoseChips, elBubbleChips].forEach(function (row) {
    row.addEventListener('wheel', function (e) {
      if (row.scrollWidth <= row.clientWidth + 1) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      row.scrollLeft += e.deltaY;
      e.preventDefault();
    }, { passive: false });
  });

  function selectedItem() {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].id === S.selId) return S.items[i];
    return null;
  }

  function poseChipIdx(item) {
    // 동작이 많은 친구(보슬이 7 · 피노 12 · 로지 14 등)도 모든 동작을 고를 수 있게 전부 보여 준다.
    // 칩 줄은 play.css 에서 줄바꿈(wrap)으로 펼쳐지고, 모바일만 두 줄 높이에서 스크롤된다.
    return item.poses.map(function (_, i) { return i; });
  }

  // 20270102p — 크기를 바꿀 수 있는 범위 한 곳에: 편집 띠 크기 슬라이더와 두 손가락 핀치가 같은 최소~최대를 쓴다
  function scaleLimitsOf(it) {
    if (!it) return [0.5, 2.5];
    if (it.kind === 'char') return [0.5, 2.5];
    if (it.kind === 'photo') return [0.3, 2.5];
    return [0.4, 2.6];                      // sticker
  }
  function buildEditStrip() {
    var it = selectedItem();
    if (!it) return;
    elEditName.textContent = it.kind === 'char' ? frNameOf(it) : (it.kind === 'photo' ? T('photoName') : T('stickerName'));
    var slim = scaleLimitsOf(it);
    elRange.min = slim[0];
    elRange.max = slim[1];
    elRange.value = String(it.scale);
    // 동작 칩 — 포즈가 여러 개인 친구만
    elPoseChips.innerHTML = '';
    if (it.kind === 'char' && it.poses.length > 1) {
      elPoseRow.hidden = false;
      poseChipIdx(it).forEach(function (pi) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pb-chip'; b.setAttribute('data-pose', String(pi));
        b.textContent = (I18N && I18N.poseName) ? I18N.poseName(it.poses[pi].label) : it.poses[pi].label;   // 20270102r — 동작 이름도 지금 언어로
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
    bubbleChipsNow().forEach(function (txt) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pb-chip'; b.textContent = txt;
      b.addEventListener('click', function () {
        it.bubble = txt;
        elBubbleIn.value = txt;
        if (inlineEdit && inlineEdit.itemId === it.id && elInline) elInline.value = txt;
        refreshBubbleChips();
      });
      elBubbleChips.appendChild(b);
    });
    refreshBubbleChips();
    refreshStyleChips();
    elBtns.hidden = true; elHint.hidden = true; elEdit.hidden = false;
    if (elSlots) elSlots.hidden = true;   // 20270102i — 편집 띠가 뜨면 4컷 슬롯 줄은 잠시 접어 둔다 (버튼과 같은 자리)
    hideSlotBar();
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
    closeInlineBubble();          // 20270102q — 다른 아이템을 고르면 인라인 말풍선 입력은 확정 닫힘
    S.selId = id;
    // 톡 누르거나 끄는 아이템(과 그 말풍선)을 맨 앞 레이어로
    for (var i = 0; i < S.items.length; i++) {
      if (S.items[i].id === id) { S.items[i].zFront = ++S.zSeq; break; }
    }
    closeSheet();
    buildEditStrip();
  }
  function deselect() {
    closeInlineBubble();          // 20270102q — 편집 띠가 닫히면 인라인 말풍선 입력도 함께 닫힘
    S.selId = null;
    elEdit.hidden = true; elBtns.hidden = false; elHint.hidden = false;
    if (elSlots) elSlots.hidden = false;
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
    // 20270102q — 인라인 말풍선 입력칸과 양방향 동기화
    if (inlineEdit && inlineEdit.itemId === it.id && elInline && elInline.value !== elBubbleIn.value) elInline.value = elBubbleIn.value;
    refreshBubbleChips();
  });
  // 🗑 지우기 — 편집 띠의 버튼과 PC 키보드 Delete/Backspace 가 같은 함수를 쓴다 (20270102p)
  function deleteSelectedItem() {
    var it = selectedItem(); if (!it) return false;
    var i = S.items.indexOf(it);
    if (i >= 0) S.items.splice(i, 1);
    deselect();
    toast(T('toastDeleted'));
    return true;
  }
  $('pb-del').addEventListener('click', function () { deleteSelectedItem(); });

  // ---------- 6-B. 20270102p · ⌨️ PC 키보드 단축키 (Delete / Backspace 삭제 · Esc 닫기 · 0원) ----------
  //   · input · textarea · select · contentEditable 안에 포커스가 있으면 Delete/Backspace 는 절대 듣지 않는다
  //     → 말풍선 입력칸(pb-bubble-in) · 아래 설명 두 칸(pb-cap-1/2)에 글씨 고치다 Backspace 눌러도 글자만 지워지고 캐릭터는 그대로 (사고 100% 방지)
  //   · Delete / Backspace = 지금 선택된 아이템(친구·스티커·내 사진)이 있을 때만 e.preventDefault() + 삭제 + 토스트 「지웠어요!」 · 선택이 없으면 아무 일도 안 함
  //   · Escape = 열려 있는 것 하나를 깔끔하게 닫는다 — 시트 → 편집 띠 → 슬롯 2버튼 바(덮어쓰기·비우기)
  //     (헤더의 언어 메뉴가 열려 있으면 그 Esc 는 언어 메뉴가 먼저 쓴다 · 입력칸 안에서 눌러도 닫히고 글씨는 그대로)
  //   · Ctrl/⌘/Alt 조합키 · 한글 조합(IME) 중에는 동작하지 않는다
  function isTypingTarget(t) {
    if (!t) return false;
    var el = (t.nodeType === 1) ? t : (t.parentElement || null);
    while (el) {
      if (el.isContentEditable) return true;
      var tag = el.tagName ? el.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
      el = el.parentElement;
    }
    return false;
  }
  function closeLayerByKey() {
    if (S.sheet) { closeSheet(); return true; }          // 열려 있는 시트(배경·친구·스티커·저장)
    if (S.selId) { deselect(); return true; }            // 편집 띠
    if (elSlotBar && !elSlotBar.hidden) { hideSlotBar(); return true; }   // 슬롯 2버튼 바
    return false;
  }
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.isComposing || e.keyCode === 229) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var ae = document.activeElement;
    var typing = isTypingTarget(e.target) || isTypingTarget(ae);
    // Esc — 닫기
    if (e.key === 'Escape' || e.key === 'Esc' || e.keyCode === 27) {
      var lm = document.getElementById('lang-menu');
      if (lm && !lm.hidden) return;                      // 언어 메뉴가 열려 있으면 헤더 스크립트가 먼저 닫는다
      // 20270102r — 📖 설명 인라인 입력 중(capEdit)에도 Esc = blur→닫힘 (선택된 아이템이 없어도 닫힌다)
      if (!(S.sheet || S.selId || capEdit || (elSlotBar && !elSlotBar.hidden))) return;
      if (typing && ae && ae.blur) { try { ae.blur(); } catch (err) { /* noop */ } }
      if (closeLayerByKey()) e.preventDefault();
      return;
    }
    // Delete / Backspace — 선택된 아이템 삭제
    if (e.key === 'Delete' || e.key === 'Backspace' || e.keyCode === 46 || e.keyCode === 8) {
      if (typing) return;                                // ★ 입력칸 안에서는 절대 삭제하지 않는다 (글자만 지워짐)
      if (deleteSelectedItem()) e.preventDefault();
      return;
    }
  }, true);                                              // capture — 헤더 언어 메뉴의 Esc 처리보다 먼저 상태를 본다

  // ---------- 6-C. 20270102q · 💬 말풍선 직접 탭 → 그 자리 인라인 입력 (0원) ----------
  //   · 캔버스에 그려진 말풍선 박스(꼬리 포함)를 짧게 탭(moved === false) → 주인 친구·스티커 선택 + 말풍선 바로 그 자리에
  //     말풍선과 같은 배경(#FFFDF6)·테두리(#4A382C)·둥근 모서리·같은 폰트/굵기/크기의 인라인 <input> 이 딱 떠서 즉시 포커스(커서 끝)
  //   · 타이핑할 때마다 it.bubble 이 실시간으로 바뀌어 캔버스 말풍선이 그대로 따라온다 (편집 중인 말풍선은 입력칸이 대신 그린다)
  //   · 편집 띠의 #pb-bubble-in 과 양방향 동기화 (어느 쪽에 쳐도 서로 같은 글자)
  //   · Enter · 바깥 탭 · blur = 확정 닫힘 · Esc = 기존 6-B 로직이 blur → 닫힘 (입력칸 안 Delete/Backspace 는 글자만 지운다 — 6-B 보호 그대로)
  //   · 글씨를 다 지워 비어도 입력칸은 말풍선 자리에 최소 폭으로 남아 계속 칠 수 있다 (비우고 닫으면 말풍선 0 — 기존과 동일)
  //   · 모바일 키보드: 입력칸이 보이는 화면(visualViewport) 밖으로 밀리면 살짝 스크롤 · 캔버스·드래그·핀치·편집 띠·4컷·설명란 100% 보존
  var elInline = $('pb-bubble-float');
  var inlineEdit = null;          // { itemId, geom } — 인라인 말풍선 입력 중일 때만
  function itemById(id) {
    for (var i = 0; i < S.items.length; i++) if (S.items[i].id === id) return S.items[i];
    return null;
  }
  // 캔버스에 그려진 말풍선 박스 히트 테스트 (마지막에 그린 = 맨 위 말풍선부터 · 꼬리까지 포함)
  function hitBubbleAt(p) {
    var list = lastScene.bubbles || [];
    for (var i = list.length - 1; i >= 0; i--) {
      var b = list[i];
      var tail = (b.ty && b.ty.tail) ? b.ty.tail : 13;
      if (p.x >= b.l - 6 && p.x <= b.r + 6 && p.y >= b.t - 6 && p.y <= b.b + tail + 6) return b;
    }
    return null;
  }
  // 인라인 입력칸 자리 — 말풍선과 같은 규칙(머리 위 중앙 · 꼬리 · 무대 안쪽 clamp)으로 한 줄 기준 상자 계산
  function inlineBubbleGeom(it) {
    var ty = bubbleTypeFor(it);
    var text = String(it.bubble || '');
    mctx.font = ty.font;
    var tw = text ? mctx.measureText(text).width : 0;
    var minW = Math.round(BUBBLE_BASE * 3.2);          // 글씨를 다 지워도 칠 자리가 남게
    var maxW = SW - 16;
    var w = clamp(Math.ceil(tw) + ty.padx * 2, minW, maxW);
    var h = ty.lineh + ty.pady * 2;
    var a = bubbleAnchor(it);
    var cx = clamp(a.cx, w / 2 + 8, SW - w / 2 - 8);
    var top = a.top - ty.tail - 8 - h;
    if (top < 10) top = 10;
    return { l: cx - w / 2, t: top, w: w, h: h, ty: ty };
  }
  function syncInlineBubblePos() {
    if (!inlineEdit || !elInline || elInline.hidden) return;
    var it = itemById(inlineEdit.itemId);
    if (!it) { closeInlineBubble(); return; }
    var g = inlineBubbleGeom(it);
    var cv = stageCv.getBoundingClientRect();
    var wr = (stageWrap || stageCv).getBoundingClientRect();
    var k = cv.width / SW;
    if (!k) return;
    var fd = fontDefOf(itemFontKey(it));
    var s = elInline.style;
    s.left = ((cv.left - wr.left) + g.l * k).toFixed(1) + 'px';
    s.top = ((cv.top - wr.top) + g.t * k).toFixed(1) + 'px';
    s.width = (g.w * k).toFixed(1) + 'px';
    s.height = (g.h * k).toFixed(1) + 'px';
    s.fontFamily = fd.stack;
    s.fontWeight = String(fd.weight);
    s.fontSize = Math.max(12, g.ty.fs * k).toFixed(1) + 'px';
    s.borderRadius = (Math.min(24, g.h / 2) * k).toFixed(1) + 'px';
    s.borderWidth = Math.max(2, 4 * k).toFixed(1) + 'px';
    inlineEdit.geom = { l: Math.round(g.l), t: Math.round(g.t), w: Math.round(g.w), h: Math.round(g.h) };
  }
  // 모바일 키보드가 올라와도 입력칸이 가리지 않게 (보이는 화면 밖으로 밀렸을 때만 살짝 스크롤) — 말풍선·설명 공용
  function ensureElVisible(el) {
    if (!el || el.hidden) return;
    var r = el.getBoundingClientRect();
    var vv = window.visualViewport;
    var topEdge = vv ? vv.offsetTop : 0;
    var botEdge = vv ? (vv.offsetTop + vv.height) : window.innerHeight;
    if (r.top < topEdge + 8) window.scrollBy(0, r.top - topEdge - 8);
    else if (r.bottom > botEdge - 8) window.scrollBy(0, Math.min(r.bottom - botEdge + 8, r.top - topEdge - 8));
  }
  function ensureInlineVisible() {
    if (!inlineEdit || !elInline || elInline.hidden) return;
    ensureElVisible(elInline);
  }
  function ensureInlineCapVisible() {
    if (!capEdit || !elCapFloat || elCapFloat.hidden) return;
    ensureElVisible(elCapFloat);
  }
  function openInlineBubble(item) {
    if (!elInline || !item || S.items.indexOf(item) < 0) return;
    closeInlineBubble();
    if (S.selId !== item.id || elEdit.hidden) selectItem(item.id);
    inlineEdit = { itemId: item.id, geom: null };
    elInline.value = item.bubble || '';
    elInline.hidden = false;
    syncInlineBubblePos();
    try { elInline.focus({ preventScroll: true }); } catch (e0) { try { elInline.focus(); } catch (e1) { /* noop */ } }
    var n = elInline.value.length;
    try { elInline.setSelectionRange(n, n); } catch (e2) { /* noop */ }
    if (elBubbleIn) elBubbleIn.value = elInline.value;
    setTimeout(ensureInlineVisible, 80);
  }
  function closeInlineBubble() {
    if (!inlineEdit) return;
    inlineEdit = null;
    if (elInline) { elInline.hidden = true; elInline.value = ''; }
  }
  if (elInline) {
    elInline.addEventListener('input', function () {
      if (!inlineEdit) return;
      var it = itemById(inlineEdit.itemId); if (!it) return;
      it.bubble = elInline.value;
      if (elBubbleIn && elBubbleIn.value !== elInline.value) elBubbleIn.value = elInline.value;
      refreshBubbleChips();
    });
    elInline.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;             // 한글 조합 중 Enter 는 조합 확정용
      if (e.key === 'Enter') { e.preventDefault(); closeInlineBubble(); }   // Enter = 확정 닫힘 (Esc 는 6-B 글 blur→닫기)
    });
    elInline.addEventListener('blur', function () { closeInlineBubble(); });   // blur·바깥 탭 = 확정 닫힘
  }
  // 바깥 탭 = 확정 닫힘 (입력칸 자신을 누른 게 아니면 어디든 — 캔버스·편집 띠·버튼 포함)
  document.addEventListener('pointerdown', function (e) {
    if (!inlineEdit) return;
    if (e.target === elInline) return;
    closeInlineBubble();
  }, true);
  if (window.visualViewport) {
    try { window.visualViewport.addEventListener('resize', ensureInlineVisible); } catch (e3) { /* noop */ }
    try { window.visualViewport.addEventListener('resize', ensureInlineCapVisible); } catch (e4) { /* noop */ }
  }

  // ---------- 6-D. 20270102r · 📖 캔버스 맨 아래 2줄 설명(동화책) 직접 탭 → 그 자리 인라인 입력 (0원) ----------
  //   · 캔버스에 그려진 설명 알약(lastScene.caption)을 짧게 탭(moved === false) → 자막과 같은 자리·같은 크림 알약·같은 Jua 글씨의 <textarea> 가 떠서 즉시 포커스(커서 끝)
  //   · 타이핑할 때마다 S.caption 실시간 반영 (캔버스 자막은 입력칸이 대신 그린다 · 사진·영상 저장은 그대로 자막 렌더)
  //   · 줄당 28자 · 최대 2줄 (붙여넣기·오버플로 자동 정리) · 글씨가 길어지면 입력칸도 자막 알약처럼 함께 커진다
  //   · Enter: 아직 한 줄이고 글씨가 있으면 줄바꿈 추가(둘째 줄로) · 이미 두 줄이면 확정 닫힘 · 바깥 탭 · blur = 확정 · Esc = 기존 6-B 로직으로 blur→닫힘
  //   · [저장] 시트의 #pb-cap-1 / #pb-cap-2 와 실시간 양방향 동기화 · 입력칸 안 Delete/Backspace 는 글자만 지운다 (6-B 보호 그대로)
  var elCapFloat = $('pb-cap-float');
  var capEdit = null;             // { geom } — 설명 인라인 입력 중일 때만
  function capSanitize(v) {
    var lines = String(v == null ? '' : v).replace(/\r/g, '').split('\n').slice(0, 2).map(function (x) { return x.slice(0, CAP_MAX_LINE); });
    return lines.join('\n');
  }
  // [저장] 시트의 두 입력칸(#pb-cap-1/2)과 맞추기 (시트가 아직 안 만들어졌으면 capIn1·capIn2 가 null → 아무것도 안 함)
  function syncCapSheetInputs() {
    var ln = captionLinesOf(S.caption);
    if (capIn1) capIn1.value = ln[0] || '';
    if (capIn2) capIn2.value = ln[1] || '';
    if (typeof refreshCaptionCount === 'function') refreshCaptionCount();
  }
  function syncInlineCapPos() {
    if (!capEdit || !elCapFloat || elCapFloat.hidden) return;
    var c = layoutCaption(S.caption);
    var cv = stageCv.getBoundingClientRect();
    var wr = (stageWrap || stageCv).getBoundingClientRect();
    var k = cv.width / SW;
    if (!k) return;
    var fs = c ? c.fs : CAP_SIZES[CAP_SIZES.length - 1];
    var lineh = Math.round(fs * 1.24), padx = Math.round(fs * 0.82), pady = Math.round(fs * 0.42);
    var w = c ? c.w : Math.round(fs * 0.82 * 2 + fs * 6), h = c ? c.h : (lineh + pady * 2);
    var x = c ? c.x : Math.round((SW - w) / 2), y = c ? c.y : Math.round(SH - CAP_BOTTOM - h);
    var s = elCapFloat.style;
    s.left = ((cv.left - wr.left) + x * k).toFixed(1) + 'px';
    s.top = ((cv.top - wr.top) + y * k).toFixed(1) + 'px';
    s.width = (w * k).toFixed(1) + 'px';
    s.height = (h * k).toFixed(1) + 'px';
    s.fontSize = Math.max(11, fs * k).toFixed(1) + 'px';
    s.lineHeight = (lineh * k).toFixed(1) + 'px';
    s.borderRadius = (Math.min(28, h / 2) * k).toFixed(1) + 'px';
    s.borderWidth = Math.max(2, 3.5 * k).toFixed(1) + 'px';
    s.paddingLeft = s.paddingRight = Math.max(4, padx * k - Math.max(2, 3.5 * k)).toFixed(1) + 'px';
    s.paddingTop = s.paddingBottom = Math.max(2, pady * k - Math.max(2, 3.5 * k)).toFixed(1) + 'px';
    capEdit.geom = { l: Math.round(x), t: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }
  function openInlineCaption() {
    if (!elCapFloat) return;
    closeInlineBubble();
    closeInlineCaption();
    capEdit = { geom: null };
    elCapFloat.value = String(S.caption || '').replace(/\r/g, '');
    elCapFloat.hidden = false;
    syncInlineCapPos();
    try { elCapFloat.focus({ preventScroll: true }); } catch (e0) { try { elCapFloat.focus(); } catch (e1) { /* noop */ } }
    var n = elCapFloat.value.length;
    try { elCapFloat.setSelectionRange(n, n); } catch (e2) { /* noop */ }
    setTimeout(ensureInlineCapVisible, 80);
  }
  function closeInlineCaption() {
    if (!capEdit) return;
    capEdit = null;
    if (elCapFloat) { elCapFloat.hidden = true; elCapFloat.value = ''; }
    syncCapSheetInputs();
  }
  if (elCapFloat) {
    elCapFloat.addEventListener('input', function () {
      var v = capSanitize(elCapFloat.value);
      if (v !== elCapFloat.value) elCapFloat.value = v;
      if (S.caption !== v) { S.caption = v; loadCaptionFont(); }
      syncCapSheetInputs();
    });
    elCapFloat.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;             // 한글 조합 중 Enter 는 조합 확정용
      if (e.key === 'Enter') {
        var v = elCapFloat.value;
        if (v.indexOf('\n') < 0 && v.trim()) return;              // 첫 줄 → 둘째 줄로 줄바꿈 (기본 동작)
        e.preventDefault(); closeInlineCaption();                 // 둘째 줄에서 Enter = 확정 닫힘
      }
    });
    elCapFloat.addEventListener('blur', function () { closeInlineCaption(); });   // blur·바깥 탭 = 확정 닫힘
  }
  document.addEventListener('pointerdown', function (e) {
    if (!capEdit) return;
    if (e.target === elCapFloat) return;
    closeInlineCaption();
  }, true);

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
  // 20270102s — ✨ 드래그 앤 드롭으로 놓았을 때(pos = 논리 무대 960×720 좌표)의 자리 계산
  //   · 친구: 놓은 점이 캐릭터의 「한가운데(가로 중앙 · 세로 중앙)」에 오게 — x = 놓은 x · y(발밑) = 놓은 y + halfH
  //     (bbox 로 실제 키를 구해서) 무대 밖으로 잘리지 않게 clamp
  //   · pos 가 없으면(그냥 톡! 탭) 기존 그대로 — freeSlot()/가운데 등장 (기존 동작 100% 유지)
  function charDropSpot(f, pos) {
    var sc = 0.95, halfW = 110, halfH = 135;
    try {
      var bb = f && f.poses && f.poses[0] && f.poses[0].bbox;
      if (bb) {
        var k = CHAR_SIZE0 * sc / 440;
        halfW = (bb[2] - bb[0]) * k / 2;
        halfH = (bb[3] - bb[1]) * k / 2;
      }
    } catch (e) { /* noop */ }
    var loX = Math.min(halfW + 4, SW / 2), hiX = Math.max(SW - halfW - 4, SW / 2);
    var loY = Math.min(halfH * 2, SH - 16);
    return { x: clamp(pos.x, loX, hiX), y: clamp(pos.y + halfH, loY, SH - 16), halfW: halfW, halfH: halfH };
  }
  function addFriend(key, pos) {
    if (S.items.length >= MAX_ITEMS) { toast(T('toastFriendMax')); return null; }
    var f = FRIEND_BY_KEY[key];
    if (!f) return null;
    var x, y;
    if (pos && isFinite(pos.x) && isFinite(pos.y)) {
      var sp = charDropSpot(f, pos); x = sp.x; y = sp.y;
    } else {
      var slot = freeSlot(); x = slot[0]; y = slot[1];
    }
    var it = makeChar(key, x, y, 0.95, 0);
    if (!it) return null;
    S.items.push(it);
    f.poses.forEach(function (p) { getImg(p.src); });
    selectItem(it.id);
    toast(T('toastFriendCame', { name: frNameOf(f) }));
    return it;
  }
  function addSticker(def, pos) {
    if (S.items.length >= MAX_ITEMS) { toast(T('toastItemMax')); return null; }
    var x, y;
    if (pos && isFinite(pos.x) && isFinite(pos.y)) {
      var halfW = STICKER_SIZE0 / 2, halfH = STICKER_SIZE0 * (def.ratio || 1) / 2;
      x = clamp(pos.x, Math.min(halfW + 4, SW / 2), Math.max(SW - halfW - 4, SW / 2));
      y = clamp(pos.y, Math.min(halfH + 4, SH / 2), Math.max(SH - halfH - 4, SH / 2));
    } else {
      var n = S.items.length;
      x = clamp(480 + ((n % 3) - 1) * 70 + (Math.random() - 0.5) * 30, 120, SW - 120);
      y = clamp(360 + (n % 2 ? 40 : -30) + (Math.random() - 0.5) * 30, 150, SH - 120);
    }
    var it = makeSticker(def, x, y);
    S.items.push(it);
    getImg(it.img);
    selectItem(it.id);
    toast(T('toastStickerAdded'));
    return it;
  }

  // 📷 친구를 골라요 시트의 「📷 사진 넣기」 — 기기 사진 한 장을 무대 위 사진 아이템으로
  // 작은 오프스크린 캔버스에서 알파(<250)를 샘플링해 투명 PNG/WebP 인지 판정 (0원)
  function detectAlpha(im) {
    try {
      var nw = im.naturalWidth || 1, nh = im.naturalHeight || 1;
      var w = Math.max(1, Math.min(48, nw));
      var hh = Math.max(1, Math.round(w * nh / nw));
      var c = document.createElement('canvas'); c.width = w; c.height = hh;
      var cx = c.getContext('2d', { willReadFrequently: true });
      cx.drawImage(im, 0, 0, w, hh);
      var d = cx.getImageData(0, 0, w, hh).data;
      for (var i = 3; i < d.length; i += 4) { if (d[i] < 250) return true; }
      return false;
    } catch (e) { return false; }
  }
  function addPhotoFile(file) {
    if (!file || !/^image\//.test(file.type || '')) { toast(T('toastPhotoOnly')); return; }
    if (S.items.length >= MAX_ITEMS) { toast(T('toastItemMax')); return; }
    var url = URL.createObjectURL(file);
    var im = new Image();
    im.onload = function () {
      var ratio = (im.naturalWidth && im.naturalHeight) ? im.naturalHeight / im.naturalWidth : 1;
      var hasAlpha = detectAlpha(im);
      var n = S.items.length;
      var x = clamp(480 + ((n % 3) - 1) * 64 + (Math.random() - 0.5) * 24, 150, SW - 150);
      var y = clamp(350 + (n % 2 ? 36 : -24) + (Math.random() - 0.5) * 20, 150, SH - 150);
      var it = makePhoto(url, ratio, x, y, hasAlpha);
      S.items.push(it);
      getImg(url);
      selectItem(it.id);
      toast(hasAlpha ? T('toastPhotoAlpha') : T('toastPhotoAdded'));
    };
    im.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } toast(T('toastPhotoFail')); };
    im.src = url;
  }
  var photoItemInput = $('pb-photo-item-input');
  if (photoItemInput) {
    photoItemInput.addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) addPhotoFile(file);
    });
  }

  // ---------- 8. 시트 (배경 · 친구 · 스티커 · 저장) ----------
  var elSheet = $('pb-sheet'), elSheetTitle = $('pb-sheet-title'), elSheetBody = $('pb-sheet-body');
  var elSheetPhoto = $('pb-sheet-photo');
  var btnBySheet = { bg: $('btn-bg'), friend: $('btn-friend'), sticker: $('btn-sticker'), save: $('btn-save') };

  // 20270102k — 시트가 열리면 .pb-app 에 sheet-open 클래스 → CSS 가 4컷 슬롯 줄을 숨기고 위 4버튼을 컴팩트하게(고르는 칸 +100px)
  function syncSheetOpenClass(on) {
    var app = document.querySelector('.pb-app');
    if (app) app.classList.toggle('sheet-open', !!on);
  }

  function openSheet(kind) {
    if (S.sheet === kind) { closeSheet(); return; }
    S.sheet = kind;
    if (S.selId) deselect();
    hideSlotBar();
    elSheet.hidden = false;
    syncSheetOpenClass(true);
    if (elSheetPhoto) elSheetPhoto.hidden = !(kind === 'friend' || kind === 'bg');
    Object.keys(btnBySheet).forEach(function (k) { btnBySheet[k].setAttribute('aria-expanded', String(k === kind)); });
    if (kind === 'bg') buildBgSheet();
    else if (kind === 'friend') buildFriendSheet();
    else if (kind === 'sticker') buildStickerSheet();
    else if (kind === 'save') buildSaveSheet();
  }
  function closeSheet() {
    S.sheet = null;
    elSheet.hidden = true;
    syncSheetOpenClass(false);
    Object.keys(btnBySheet).forEach(function (k) { btnBySheet[k].setAttribute('aria-expanded', 'false'); });
  }
  Object.keys(btnBySheet).forEach(function (k) {
    btnBySheet[k].addEventListener('click', function () { openSheet(k); });
  });
  $('pb-sheet-x').addEventListener('click', closeSheet);
  if (elSheetPhoto) elSheetPhoto.addEventListener('click', function () {
    if (S.sheet === 'bg') { $('pb-photo-input').click(); }
    else if (photoItemInput) photoItemInput.click();
  });

  function chipHtml(f, cls) {
    var nm = frNameOf(f);
    return '<button type="button" class="pb-fchip ' + (cls || '') + '" data-fkey="' + esc(f.key) + '" aria-label="' + esc(T('friendAddAria', { name: nm })) + '">' +
      '<span class="face"><img src="' + esc(f.face) + '" alt="" loading="lazy" decoding="async"></span>' +
      '<span class="nm">' + esc(nm) + '</span></button>';
  }

  function buildBgSheet() {
    elSheetTitle.textContent = T('sheetBgTitle');
    var html = '<div class="pb-bggrid">';
    D.backgrounds.forEach(function (b) {
      var on = (!S.customBg && b.key === S.bgKey) ? 'true' : 'false';
      var bn = bgNameOf(b);
      html += '<button type="button" class="pb-bgtile" data-bgkey="' + esc(b.key) + '" aria-pressed="' + on + '" aria-label="' + esc(bn) + '">' +
        (b.isNew ? '<span class="new">NEW</span>' : '') +
        '<img src="' + esc(b.thumb) + '" alt="" loading="lazy" decoding="async">' +
        '<span class="nm">' + esc(bn) + '</span></button>';
    });
    html += '</div>';
    /* 20270102f — 「 내 사진으로 배경」 버튼은 시트 헤더의 「📷 사진 넣기」로 이동 (중복 없음) */
    elSheetBody.innerHTML = html;
    elSheetBody.scrollTop = 0;
    elSheetBody.querySelectorAll('.pb-bgtile').forEach(function (b) {
      b.addEventListener('click', function () {
        S.bgKey = b.getAttribute('data-bgkey');
        S.customBg = null;
        getImg(BG_BY_KEY[S.bgKey].bg);
        elSheetBody.querySelectorAll('.pb-bgtile').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        toast(T('toastBg', { name: bgNameOf(BG_BY_KEY[S.bgKey]) }));
      });
    });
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
      toast(T('toastBgCustom'));
    };
    im.onerror = function () { toast(T('toastPhotoFail')); };
    im.src = url;
  });

  function buildFriendSheet() {
    elSheetTitle.textContent = T('sheetFriendTitle');
    /* 20270102e — 접기/아코디언 없이 분류 섹션을 위에서 아래로 전부 펼쳐 보여준다 (대표 친구 맨 위 → 분류별 소제목 + 그리드) */
    var html = '<div class="pb-sec-lbl">' + esc(T('featLbl')) + '</div><div class="pb-frow">';
    D.featured.forEach(function (k) { if (FRIEND_BY_KEY[k]) html += chipHtml(FRIEND_BY_KEY[k]); });
    html += '</div>';
    D.tabs.forEach(function (t) {
      var list = D.friends.filter(function (f) { return f.tab === t.key; });
      if (!list.length) return;
      html += '<div class="pb-fsec"><div class="pb-tabhead">' + esc(tabLabelOf(t)) + ' (' + list.length + ')</div><div class="pb-fgrid">';
      list.forEach(function (f) { html += chipHtml(f); });
      html += '</div></div>';
    });
    elSheetBody.innerHTML = html;
    elSheetBody.scrollTop = 0;
    elSheetBody.querySelectorAll('.pb-fchip').forEach(function (b) {
      b.addEventListener('click', function () { addFriend(b.getAttribute('data-fkey')); });
    });
  }

  function buildStickerSheet() {
    elSheetTitle.textContent = T('sheetStickerTitle');
    var html = '<div class="pb-tabs" role="tablist">';
    D.stickerTabs.forEach(function (t) {
      html += '<button type="button" class="pb-tab" role="tab" data-stab="' + t.key + '" aria-selected="' + String(S.stickerTab === t.key) + '">' +
        esc(stabLabelOf(t)) + ' ' + D.stickers[t.key].length + '</button>';
    });
    html += '</div><div class="pb-stgrid">';
    D.stickers[S.stickerTab].forEach(function (st, i) {
      html += '<button type="button" class="pb-stcell" data-stidx="' + i + '" aria-label="' + esc(T('stickerAddAria')) + '"><img src="' + esc(st.img) + '" alt="" loading="lazy" decoding="async"></button>';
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

  // ---------- 8-B. 20270102s · ✨ [친구]·[스티커] 카드 → 캔버스 드래그 앤 드롭 (PC 마우스 · 모바일 터치 · 0원) ----------
  //   · PC(마우스): 카드를 누른 채 6px 이상 끌면 반투명 고스트 썸네일이 마우스를 따라온다 → 캔버스 위에서 놓으면 그 자리에 등장
  //   · 모바일(터치): 카드를 ~200ms 살짝 꾹 누르면(진동 15 · 고스트가 살짝 커짐) 드래그 모드 → 손가락으로 캔버스에 놓으면 그 자리에 등장
  //       - 그냥 짧게 탭 = 기존 그대로 가운데 등장 (click 핸들러 그대로 · 손대지 않음)
  //       - 그냥 밀면 = 기존처럼 시트 스크롤 (pending 중 10px 넘게 움직이면 드래그 취소 → 네이티브 스크롤에 양보)
  //       - 드래그가 시작된 뒤에는 touchmove preventDefault 로 스크롤을 잠근다 (스크롤 충돌 0)
  //   · 캔버스 밖에서 놓으면 조용히 취소 (추가 0 · 에러 0 · 토스트 0)
  var DRAG_SLOP_MOUSE = 6;      // PC: 이만큼 끌면 드래그 시작
  var DRAG_SLOP_TOUCH = 10;     // 터치: 이보다 많이 움직이면 스크롤로 보고 취소
  var DRAG_LONGPRESS_MS = 200;  // 터치: 살짝 꾹 누르는 시간
  var sheetDrag = null;         // { phase:'pending'|'active', pointerId, pointerType, info, srcEl, x0, y0, x, y, timer, ghost, over }
  var dragSuppressClick = false;
  var dragSuppressTimer = null;
  var lastDragInfo = null;      // QA용 — 마지막 드래그 결과

  function sheetCardInfo(card) {
    if (!card || !card.classList) return null;
    if (card.classList.contains('pb-fchip')) {
      var key = card.getAttribute('data-fkey');
      var f = FRIEND_BY_KEY[key];
      if (!f) return null;
      var im = card.querySelector('.face img');
      return { kind: 'friend', key: key, name: frNameOf(f), ghost: (im && (im.currentSrc || im.src)) || f.face };
    }
    if (card.classList.contains('pb-stcell')) {
      var idx = parseInt(card.getAttribute('data-stidx'), 10);
      var def = (D.stickers[S.stickerTab] || [])[idx];
      if (!def) return null;
      var im2 = card.querySelector('img');
      return { kind: 'sticker', key: def.id, def: Object.assign({ cat: S.stickerTab }, def), ghost: (im2 && (im2.currentSrc || im2.src)) || def.img };
    }
    return null;
  }
  // 화면(clientX/Y) → 캔버스 논리 좌표. 캔버스 밖이면 null
  function sheetDragPointInStage(x, y) {
    var r = stageCv.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    if (x < r.left || x > r.right || y < r.top || y > r.bottom) return null;
    return { x: (x - r.left) * SW / r.width, y: (y - r.top) * SH / r.height };
  }
  function suppressSheetClick() {
    dragSuppressClick = true;
    if (dragSuppressTimer) clearTimeout(dragSuppressTimer);
    // 다음 pointerdown 이 오면 바로 해제되므로, 이 타이머는 click 이 아예 안 올 때의 안전장치 (넉넉히)
    dragSuppressTimer = setTimeout(function () { dragSuppressClick = false; dragSuppressTimer = null; }, 1500);
  }
  function sheetDragBegin(isTouch) {
    var d = sheetDrag;
    if (!d || d.phase === 'active') return;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    d.phase = 'active';
    d.isTouch = !!isTouch;
    suppressSheetClick();                            // 드래그 뒤에 따라오는 click(가운데 등장)을 삼킨다
    if (isTouch) { try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) { /* noop */ } }
    var gh = document.createElement('div');
    gh.className = 'pb-drag-ghost ' + (d.info.kind === 'friend' ? 'is-friend' : 'is-sticker') + (isTouch ? ' is-touch' : '');
    gh.setAttribute('aria-hidden', 'true');
    var im = document.createElement('img');
    im.alt = ''; im.draggable = false; im.src = d.info.ghost;
    gh.appendChild(im);
    document.body.appendChild(gh);
    d.ghost = gh;
    if (d.srcEl) { try { d.srcEl.classList.add('is-dragging'); } catch (e1) { /* noop */ } }
    document.body.classList.add('pb-dragging');
    try { if (d.srcEl && d.srcEl.setPointerCapture) d.srcEl.setPointerCapture(d.pointerId); } catch (e2) { /* noop */ }
    d.over = null;
    sheetDragMoveGhost(d.x, d.y);
  }
  function sheetDragMoveGhost(x, y) {
    var d = sheetDrag;
    if (!d || !d.ghost) return;
    d.ghost.style.left = x + 'px';
    d.ghost.style.top = y + 'px';
    var over = !!sheetDragPointInStage(x, y);
    if (over !== !!d.over) {
      d.over = over;
      d.ghost.classList.toggle('is-over', over);
      stageCv.classList.toggle('pb-drop-over', over);
    }
  }
  function sheetDragEnd(drop) {
    var d = sheetDrag;
    if (!d) return;
    if (d.timer) { clearTimeout(d.timer); d.timer = null; }
    sheetDrag = null;
    if (d.srcEl) { try { d.srcEl.classList.remove('is-dragging'); } catch (e1) { /* noop */ } }
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    document.body.classList.remove('pb-dragging');
    stageCv.classList.remove('pb-drop-over');
    try { if (d.srcEl && d.srcEl.releasePointerCapture && d.srcEl.hasPointerCapture && d.srcEl.hasPointerCapture(d.pointerId)) d.srcEl.releasePointerCapture(d.pointerId); } catch (e2) { /* noop */ }
    if (d.phase !== 'active') { dragSuppressClick = false; return; }
    if (!drop) { return; }                           // pointercancel — click 없음
    var pos = sheetDragPointInStage(d.x, d.y);
    lastDragInfo = { kind: d.info.kind, key: d.info.key, touch: !!d.isTouch, dropped: !!pos,
      clientX: Math.round(d.x), clientY: Math.round(d.y), pos: pos ? { x: Math.round(pos.x), y: Math.round(pos.y) } : null, at: Date.now() };
    if (!pos) return;                                // 캔버스 밖 → 조용히 취소
    var it = (d.info.kind === 'friend') ? addFriend(d.info.key, pos) : addSticker(d.info.def, pos);
    if (it) lastDragInfo.itemId = it.id;
  }
  // 시트 카드(친구 칩 · 스티커 칸)에서 pointerdown — 시트는 innerHTML 로 다시 그려지므로 위임으로 한 번만 연결
  elSheetBody.addEventListener('pointerdown', function (e) {
    if (sheetDrag) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var card = (e.target && e.target.closest) ? e.target.closest('.pb-fchip, .pb-stcell') : null;
    if (!card || !elSheetBody.contains(card)) return;
    var info = sheetCardInfo(card);
    if (!info) return;
    dragSuppressClick = false;
    var d = { phase: 'pending', pointerId: e.pointerId, pointerType: e.pointerType || 'mouse', info: info, srcEl: card,
      x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, timer: null, ghost: null, over: null };
    sheetDrag = d;
    if (d.pointerType === 'touch' || d.pointerType === 'pen') {
      var pid = e.pointerId;
      d.timer = setTimeout(function () {
        if (sheetDrag && sheetDrag.phase === 'pending' && sheetDrag.pointerId === pid) sheetDragBegin(true);
      }, DRAG_LONGPRESS_MS);
    }
  });
  window.addEventListener('pointermove', function (e) {
    var d = sheetDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    var dx = e.clientX - d.x0, dy = e.clientY - d.y0;
    var dist = Math.sqrt(dx * dx + dy * dy);
    if (d.phase === 'pending') {
      if (d.pointerType === 'mouse' || d.pointerType === 'pen') {
        if (dist >= DRAG_SLOP_MOUSE) sheetDragBegin(d.pointerType === 'pen');
      } else if (dist > DRAG_SLOP_TOUCH) {
        // 터치: 꾹 누르기 전에 손가락이 움직였다 → 시트 스크롤에 양보 (드래그 취소)
        if (d.timer) { clearTimeout(d.timer); d.timer = null; }
        sheetDrag = null;
      }
      return;
    }
    if (d.phase === 'active') sheetDragMoveGhost(d.x, d.y);
  }, { passive: true });
  window.addEventListener('pointerup', function (e) {
    var d = sheetDrag;
    if (!d || e.pointerId !== d.pointerId) return;
    if (d.phase === 'pending') {
      if (d.timer) { clearTimeout(d.timer); d.timer = null; }
      sheetDrag = null;                              // 그냥 탭 → 기존 click 핸들러가 가운데 등장
      return;
    }
    d.x = e.clientX; d.y = e.clientY;
    sheetDragEnd(true);
  });
  window.addEventListener('pointercancel', function (e) {
    var d = sheetDrag;
    if (d && e.pointerId === d.pointerId) sheetDragEnd(false);
  });
  // 드래그 중에는 시트·페이지가 절대 스크롤되지 않게 touchmove 를 잠근다 (드래그 중일 때만 · 평소 스크롤 그대로)
  document.addEventListener('touchmove', function (e) {
    if (sheetDrag && sheetDrag.phase === 'active' && e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('contextmenu', function (e) {
    var d = sheetDrag;
    if (d && d.srcEl && d.srcEl.contains(e.target)) e.preventDefault();
  });
  document.addEventListener('dragstart', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('#pb-sheet-body .pb-fchip, #pb-sheet-body .pb-stcell')) e.preventDefault();
  });
  // 드래그 뒤 따라오는 click(같은 카드에 가운데 등장)을 capture 단계에서 삼킨다
  document.addEventListener('click', function (e) {
    if (!dragSuppressClick) return;
    var t = e.target;
    var inSheet = t && t.closest && t.closest('#pb-sheet-body');
    dragSuppressClick = false;
    if (dragSuppressTimer) { clearTimeout(dragSuppressTimer); dragSuppressTimer = null; }
    if (inSheet) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // ---------- 20270102n · 📖 [저장] 시트 안 「아래 설명 — 동화책 나레이션 2줄」 ----------
  //   · 입력칸은 [저장] 시트 안에만 있다 → 기본 화면(4버튼 · 4컷 슬롯 · 캔버스) 변화 0px
  //   · 두 칸 = 캔버스 맨 아래 두 줄 그대로 · 비워 두면 S.caption = '' → 캔버스에 아무것도 안 그림
  var capIn1 = null, capIn2 = null;
  function refreshCaptionCount() {
    var el = $('pb-cap-count');
    if (!el) return;
    var n = (capIn1 ? capIn1.value.length : 0) + (capIn2 ? capIn2.value.length : 0);
    el.textContent = n ? (n + '/56') : '';
  }
  function syncCaptionInputs() {
    var lines = captionLinesOf(S.caption);
    if (capIn1) capIn1.value = lines[0] || '';
    if (capIn2) capIn2.value = lines[1] || '';
    refreshCaptionCount();
  }
  function applyCaptionInputs() {
    var next = captionTextOf(capIn1 ? capIn1.value : '', capIn2 ? capIn2.value : '');
    if (next !== S.caption) {
      S.caption = next; loadCaptionFont();
      if (capEdit && elCapFloat && elCapFloat.value !== next) elCapFloat.value = next;   // 20270102r — 인라인 설명 입력칸과 양방향 동기화
    }
    refreshCaptionCount();
  }
  // 붙여넣기 — 두 줄이면 두 칸에 나눠 담고 · 한 줄이 28자를 넘으면 둘째 줄로 넘긴다
  function capPaste(e, which) {
    var cd = e.clipboardData || window.clipboardData;
    if (!cd || !capIn1 || !capIn2) return;
    var txt = cd.getData('text/plain') || cd.getData('text') || '';
    if (!txt) return;
    e.preventDefault();
    var lines = txt.replace(/\r/g, '').split('\n').map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    if (!lines.length) return;
    if (lines.length >= 2) {
      capIn1.value = lines[0].slice(0, CAP_MAX_LINE);
      capIn2.value = lines.slice(1).join(' ').slice(0, CAP_MAX_LINE);
    } else if (which === 2) {
      capIn2.value = lines[0].slice(0, CAP_MAX_LINE);
    } else if (lines[0].length > CAP_MAX_LINE && !capIn2.value) {
      capIn1.value = lines[0].slice(0, CAP_MAX_LINE);
      capIn2.value = lines[0].slice(CAP_MAX_LINE, CAP_MAX_LINE * 2).trim();
    } else {
      capIn1.value = lines[0].slice(0, CAP_MAX_LINE);
    }
    applyCaptionInputs();
  }

  function buildSaveSheet() {
    elSheetTitle.textContent = T('sheetSaveTitle');
    elSheetBody.innerHTML =
      '<button type="button" class="pb-save-big" id="pb-save-photo"><span aria-hidden="true">📸</span><span>' + esc(T('savePhoto')) + '</span></button>' +
      '<button type="button" class="pb-save-sm" id="pb-save-video"><span aria-hidden="true">🎬</span><span>' + esc(T('saveVideo')) + '</span></button>' +
      /* 20270102i — 4컷 장면 저장 슬롯에 보관 (빈 칸 있으면 바로 그 칸 · 꽉 찼으면 번호 고르기 1~4) */
      '<button type="button" class="pb-save-sm pb-save-slot" id="pb-save-slot"><span aria-hidden="true">📌</span><span>' + esc(T('saveSlot')) + '</span></button>' +
      '<div class="pb-save-slotpick" id="pb-save-slotpick" hidden></div>' +
      /* 20270102n — 📖 아래 설명(동화책 나레이션 2줄): 비워 두면 캔버스 0px · 적은 만큼만 캔버스 맨 아래 자막 */
      '<div class="pb-cap" id="pb-cap">' +
        '<div class="pb-cap-head"><span class="pb-cap-lbl"><span aria-hidden="true">📖</span> ' + esc(T('capLbl')) + ' <span class="pb-cap-sub">' + esc(T('capSub')) + '</span></span><span class="pb-cap-count" id="pb-cap-count"></span></div>' +
        '<input class="pb-cap-in" id="pb-cap-1" type="text" maxlength="28" placeholder="' + esc(T('capPh1')) + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="next" aria-label="' + esc(T('capAria1')) + '">' +
        '<input class="pb-cap-in" id="pb-cap-2" type="text" maxlength="28" placeholder="' + esc(T('capPh2')) + '" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="' + esc(T('capAria2')) + '">' +
      '</div>' +
      '<div class="pb-progress" id="pb-progress" hidden><i id="pb-progress-fill"></i></div>' +
      '<div class="pb-progress-txt" id="pb-progress-txt"></div>' +
      '<div class="pb-save-status" id="pb-save-status" role="status" aria-live="polite"></div>' +
      '<p class="pb-save-note">' + T('saveNote') + '</p>';
    $('pb-save-photo').addEventListener('click', function () { if (window.PBSave) window.PBSave.photo(); });
    $('pb-save-video').addEventListener('click', function () { if (window.PBSave) window.PBSave.video(); });
    var bslot = $('pb-save-slot');
    if (bslot) bslot.addEventListener('click', onSaveSheetStore);
    capIn1 = $('pb-cap-1'); capIn2 = $('pb-cap-2');
    if (capIn1 && capIn2) {
      capIn1.addEventListener('input', applyCaptionInputs);
      capIn2.addEventListener('input', applyCaptionInputs);
      capIn1.addEventListener('paste', function (e) { capPaste(e, 1); });
      capIn2.addEventListener('paste', function (e) { capPaste(e, 2); });
      capIn1.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); capIn2.focus(); } });
      capIn2.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); capIn2.blur(); } });
      syncCaptionInputs();
    }
    if (window.PBSave && window.PBSave.restoreStatus) window.PBSave.restoreStatus();
  }

  // ---------- 8-B. 20270102i · 🎞️ 4컷 장면 저장 슬롯(1~4번) — 20270102o UX 초간단 ----------
  //   · 위 4버튼 바로 아래 4칸 — 빈 칸 = ＋ 아이콘 + 번호(1~4) · 저장된 칸 = 실제 장면 썸네일(240×180 JPEG q=0.72) + 번호 배지
  //   · 모서리 ✕ 버튼 없음 (20270102o 제거 — 손가락 미스·혼란 주범)
  //   · 빈 칸 1탭 = 지금 무대 장면 전체(배경·모든 아이템·말풍선 대사·폰트·크기·하단 2줄 설명까지 100%)를 그 칸에 즉시 저장 · 토스트 「N번 칸에 저장했어요!」
  //   · 다른 저장된 칸 1탭 = 그 장면을 무대로 즉시 불러오기 (초록 테두리 + 토스트 「N번 장면 불러왔어요!」)
  //   · 지금 불러온(초록 테두리) 칸을 다시 탭 = 캔버스 맨 위(하단 2줄 자막 안 가림)에 큰 2버튼 바 「🔄 덮어쓰기 · 🗑️ 비우기」
  //       - 🔄 덮어쓰기 = 지금 화면으로 이 칸을 갱신 · 🗑️ 비우기 = 이 칸을 다시 ＋ 빈 칸으로 · 바깥 탭 또는 6초 뒤 자동 닫힘
  //   · [저장] 시트 안 「📌 장면 1~4번에 보관」 버튼은 기존 그대로 동작 · 새로고침해도 localStorage 에서 그대로 복원
  //   · QuotaExceededError 방어: 썸네일·사진·내 배경을 더 작은 JPEG 로 조용히 다시 시도 → 그래도 안 되면 깔끔한 안내 1줄
  var SLOT_KEY = 'oddling_play_slots_v1';
  var SLOT_N = 4;
  var SLOT_LV = [   // 0 hi(스펙 기본) → 1 low → 2 tiny (용량 초과 시 단계적으로 작게)
    { w: 240, h: 180, q: 0.72, photoW: 480, photoQ: 0.75, alphaW: 360, bgW: 1024, bgQ: 0.72 },
    { w: 180, h: 135, q: 0.60, photoW: 300, photoQ: 0.60, alphaW: 240, bgW: 720, bgQ: 0.60 },
    { w: 128, h: 96, q: 0.50, photoW: 160, photoQ: 0.45, alphaW: 128, bgW: 420, bgQ: 0.45 }
  ];
  var slots = [null, null, null, null];
  var slotActive = null;          // 지금 불러온(작업 중인) 칸(0~3) — 초록 테두리 · 다시 탭하면 「덮어쓰기 / 비우기」 바
  var slotBarIdx = null;          // 「🔄 덮어쓰기 / 🗑️ 비우기」 큰 2버튼 바가 가리키는 칸
  var slotBarTimer = 0;
  var slotBusy = false;
  var elSlots = $('pb-slots');
  var elSlotBar = $('pb-slotbar');
  var elApp = document.querySelector('.pb-app');

  function n1(v) { return Math.round((Number(v) || 0) * 10) / 10; }
  function n3(v) { return Math.round((Number(v) || 0) * 1000) / 1000; }

  // 장면 지문 — 저장된 장면과 지금 무대가 같은지 비교 (사진 이미지 내용 제외: 종류·비율·알파·위치·크기·포즈·말풍선·글씨·겹침순서)
  function sigLine(it) {
    return [
      it.kind, it.key,
      it.kind === 'photo' ? ((it.hasAlpha ? 'a' : 'o') + n3(it.ratio || 1)) : '',
      n1(it.x), n1(it.y), n3(it.scale),
      it.kind === 'char' ? ((it.auto !== false ? 'A' : 'P') + (it.poseIdx || 0)) : '',
      (it.bubble || ''), (it.bubbleFont || DEFAULT_FONT), (it.bubbleSize == null ? DEFAULT_SIZE : it.bubbleSize),
      n3(it.rot || 0), n3(it.zFront || 0)
    ].join('|');
  }
  function sigOfScene(scene) {
    var parts = [(scene && scene.customBg) ? '~bg' : ((scene && scene.bgKey) || D.defaultBg), 'cap:' + ((scene && scene.caption) || '')];
    ((scene && scene.items) || []).forEach(function (o) { parts.push(sigLine(o)); });
    return parts.join('\n');
  }

  // 이미지(object URL · dataURL 모두) → 축소한 dataURL (alpha=true 면 투명 PNG 유지, 아니면 JPEG)
  function imgToData(src, o) {
    return new Promise(function (res) {
      if (!src) return res(null);
      var im = new Image();
      im.onload = function () {
        try {
          var nw = im.naturalWidth || 0, nh = im.naturalHeight || 0;
          if (!nw || !nh) return res(null);
          var s = Math.min(1, (o.maxW || 480) / nw);
          var w = Math.max(1, Math.round(nw * s)), h = Math.max(1, Math.round(nh * s));
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var cx = c.getContext('2d');
          if (!o.alpha) { cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, w, h); }
          cx.drawImage(im, 0, 0, w, h);
          res(o.alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', o.q || 0.72));
        } catch (e) { res(null); }
      };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }

  // 지금 무대 장면 전체를 저장용 객체로 (배경 ID 또는 내 사진 dataURL · 모든 아이템 속성 그대로 · 내 사진/스티커 이미지도 dataURL 로)
  function captureScene(lv) {
    var scene = { v: 1, bgKey: S.customBg ? null : S.bgKey, customBg: null, caption: (S.caption || ''), items: [] };
    var jobs = [];
    if (S.customBg && S.customBg.src) {
      jobs.push(imgToData(S.customBg.src, { maxW: lv.bgW, q: lv.bgQ }).then(function (d) { scene.customBg = d || null; }));
    }
    S.items.forEach(function (it) {
      var o = {
        kind: it.kind, key: it.key, name: it.name, x: it.x, y: it.y, scale: it.scale,
        bubble: it.bubble || '', bubbleFont: itemFontKey(it), bubbleSize: itemSizeIdx(it),
        phase: it.phase || 0, zFront: it.zFront || 0, rot: it.rot || 0
      };
      if (it.kind === 'char') {
        o.poseIdx = it.poseIdx || 0; o.auto = it.auto !== false;
      } else if (it.kind === 'sticker') {
        o.cat = it.cat || ''; o.img = it.img; o.ratio = it.ratio || 1;
      } else if (it.kind === 'photo') {
        o.ratio = it.ratio || 1; o.hasAlpha = !!it.hasAlpha; o.img = '';
        var src = it.img;
        var opt = it.hasAlpha ? { maxW: lv.alphaW, alpha: true } : { maxW: lv.photoW, q: lv.photoQ };
        (function (oo, ss, op) {
          jobs.push(imgToData(ss, op).then(function (d) { oo.img = d || (/^data:/.test(ss || '') ? ss : ''); }));
        })(o, src, opt);
      }
      scene.items.push(o);
    });
    return Promise.all(jobs).then(function () { return scene; });
  }

  // 작은 실제 썸네일 (미리보기와 같은 렌더러로 그대로 축소 → 배경·캐릭터·말풍선·글씨체까지 진짜 장면)
  function makeThumb(lv) {
    return whenSceneReady().then(function () {
      var c = document.createElement('canvas'); c.width = lv.w; c.height = lv.h;
      var cx = c.getContext('2d');
      renderAt(cx, lv.w, lv.h, performance.now() - S.t0, { preview: false });
      try { return c.toDataURL('image/jpeg', lv.q); } catch (e) { return ''; }
    });
  }

  function buildEntry(li) {
    var lv = SLOT_LV[li] || SLOT_LV[0];
    return Promise.all([captureScene(lv), makeThumb(lv)]).then(function (a) {
      var e = { scene: a[0], thumb: a[1] || '', ts: Date.now() };
      e._sig = sigOfScene(e.scene);
      return e;
    });
  }

  function persistSlots(next) {
    try {
      localStorage.setItem(SLOT_KEY, JSON.stringify({ v: 1, slots: next }));
      return true;
    } catch (e) { return false; }
  }

  // 저장 칸 하나를 더 작게 다시 인코딩 (썸네일·내 사진·내 배경) — 용량 초과 방어용
  function shrinkEntry(entry, o) {
    if (!entry || !entry.scene) return Promise.resolve(entry);
    var sc = entry.scene;
    var out = { scene: { v: 1, bgKey: sc.bgKey, customBg: sc.customBg || null, caption: (sc.caption || ''), items: sc.items.map(function (x) { return Object.assign({}, x); }) }, thumb: entry.thumb || '', ts: entry.ts || Date.now() };
    var jobs = [];
    if (sc.customBg) jobs.push(imgToData(sc.customBg, { maxW: o.bgW, q: o.bgQ }).then(function (d) { if (d) out.scene.customBg = d; }));
    out.scene.items.forEach(function (it, i) {
      if (it.kind === 'photo' && it.img && /^data:/.test(it.img)) {
        var opt = it.hasAlpha ? { maxW: o.alphaW, alpha: true } : { maxW: o.photoW, q: o.photoQ };
        jobs.push(imgToData(it.img, opt).then(function (d) { if (d) out.scene.items[i].img = d; }));
      }
    });
    if (out.thumb) jobs.push(imgToData(out.thumb, { maxW: o.w, q: o.q }).then(function (d) { if (d) out.thumb = d; }));
    return Promise.all(jobs).then(function () { out._sig = sigOfScene(out.scene); return out; });
  }
  function shrinkAll(list, o) {
    return Promise.all(list.map(function (e) { return e ? shrinkEntry(e, o) : Promise.resolve(null); }));
  }

  function onSlotStored(idx) {
    slotActive = idx;              // 방금 저장한 칸 = 지금 작업 중인 칸 → 활성(초록 테두리)
    hideSlotBar();
    renderSlots();
  }

  function tryStore(idx, entry) {
    var next = slots.slice(); next[idx] = entry;
    if (!persistSlots(next)) return false;
    slots = next; onSlotStored(idx); return true;
  }

  // 지금 장면을 idx 칸에 보관 (용량 초과 시 3단계로 조용히 줄여 재시도 → 그래도 안 되면 깔끔한 안내)
  function storeSlot(idx) {
    if (slotBusy) return Promise.resolve(false);
    slotBusy = true;
    return buildEntry(0).then(function (e0) {
      if (tryStore(idx, e0)) return true;
      return buildEntry(1).then(function (e1) {
        if (tryStore(idx, e1)) return true;
        return buildEntry(2).then(function (e2) {
          if (tryStore(idx, e2)) return true;
          var next = slots.slice(); next[idx] = e2;
          return shrinkAll(next, SLOT_LV[2]).then(function (shrunk) {
            if (persistSlots(shrunk)) { slots = shrunk; onSlotStored(idx); return true; }
            toast(T('toastSlotSpace'));
            return false;
          });
        });
      });
    }).catch(function () { toast(T('toastSlotFail')); return false; })
      .then(function (ok) { slotBusy = false; return ok; });
  }

  // 20270102r — 장면(scene) 하나를 무대 상태로 되돌린다 (4컷 슬롯 복원 · 🔄 자동 임시저장 복원 공용)
  function applyScene(sc) {
    var items = [], zmax = 0;
    (sc.items || []).forEach(function (o) {
      if (!o || !o.kind) return;
      var it = null;
      if (o.kind === 'char') {
        var f = FRIEND_BY_KEY[o.key];
        if (!f) return;
        it = makeChar(o.key, o.x, o.y, o.scale || 1, o.poseIdx || 0);
        if (!it) return;
        it.auto = o.auto !== false;
        f.poses.forEach(function (p) { getImg(p.src); });
      } else if (o.kind === 'sticker') {
        if (!o.img) return;
        it = { id: 0, kind: 'sticker', key: o.key, cat: o.cat || '', img: o.img, ratio: o.ratio || 1, name: o.name || T('stickerName'),
          x: o.x, y: o.y, scale: o.scale || 1, bubble: '', bubbleFont: DEFAULT_FONT, bubbleSize: DEFAULT_SIZE,
          phase: typeof o.phase === 'number' ? o.phase : 0, zFront: 0, rot: typeof o.rot === 'number' ? o.rot : 0 };
        getImg(it.img);
      } else if (o.kind === 'photo') {
        if (!o.img) return;
        it = { id: 0, kind: 'photo', key: 'photo', img: o.img, ratio: o.ratio || 1, hasAlpha: !!o.hasAlpha, name: T('photoName'),
          x: o.x, y: o.y, scale: o.scale || 1, bubble: '', bubbleFont: DEFAULT_FONT, bubbleSize: DEFAULT_SIZE,
          phase: typeof o.phase === 'number' ? o.phase : 0, zFront: 0, rot: typeof o.rot === 'number' ? o.rot : 0 };
        getImg(it.img);
      } else { return; }
      it.bubble = o.bubble || '';
      it.bubbleFont = (o.bubbleFont && fontDefOf(o.bubbleFont).key === o.bubbleFont) ? o.bubbleFont : DEFAULT_FONT;
      it.bubbleSize = (o.bubbleSize != null) ? clamp(parseInt(o.bubbleSize, 10) || 0, 0, BUBBLE_STEPS.length - 1) : DEFAULT_SIZE;
      it.zFront = o.zFront || 0;
      zmax = Math.max(zmax, it.zFront);
      items.push(it);
    });
    items.forEach(function (it, i) { it.id = i + 1; });
    S.items = items;
    S.nextId = items.length + 1;
    S.zSeq = zmax;
    S.selId = null;
    // 20270102n — 📖 이 칸의 2줄 설명도 그대로 복원 (칸마다 자기 설명을 가진다)
    S.caption = (sc.caption || '');
    syncCaptionInputs();
    // 배경 — 기본 배경 ID 또는 내 사진(dataURL)
    S.customBg = null;
    S.bgKey = (sc.bgKey && BG_BY_KEY[sc.bgKey]) ? sc.bgKey : D.defaultBg;
    if (sc.customBg) {
      var im = new Image();
      im.src = sc.customBg;                 // 다 그려지면 캔버스 루프가 바로 그린다
      S.customBg = im;
    } else {
      getImg(BG_BY_KEY[S.bgKey].bg);
    }
    loadAllItemFonts();
    elEdit.hidden = true; elBtns.hidden = false; elHint.hidden = false;
    if (elSlots) elSlots.hidden = false;
    return true;
  }

  // 저장된 칸의 장면을 무대로 즉시 복원 (배경·아이템·포즈·말풍선·글씨체·크기·쌓임 순서 100%)
  function restoreSlot(idx) {
    var s = slots[idx];
    if (!s || !s.scene) return false;
    hideSlotBar();
    closeSheet();
    if (!applyScene(s.scene)) return false;
    slotActive = idx;
    renderSlots();
    renderAt(stageCtx, stageCv.width, stageCv.height, performance.now() - S.t0, { preview: true });
    toast(T('toastSlotLoaded', { n: idx + 1 }));
    return true;
  }

  function deleteSlot(idx) {
    if (!slots[idx]) return false;
    var next = slots.slice(); next[idx] = null;
    if (!persistSlots(next)) { toast(T('toastSlotDelFail')); return false; }
    slots = next;
    if (slotActive === idx) slotActive = null;
    hideSlotBar();
    renderSlots();
    toast(T('toastSlotCleared', { n: idx + 1 }));
    return true;
  }

  function slotBoxEl(i) { return elSlots ? elSlots.querySelector('.pb-slot[data-slot="' + i + '"]') : null; }

  function paintActive() {
    if (!elSlots) return;
    for (var i = 0; i < SLOT_N; i++) {
      var box = slotBoxEl(i);
      if (!box) continue;
      var on = !!slots[i] && slotActive === i;
      box.classList.toggle('is-active', on);
      var hit = box.querySelector('.pb-slot-hit');
      if (hit) hit.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  // ---------- 20270102q · 📌 4컷 슬롯 바로 아래 1줄 컴팩트 저장 알약 버튼 ----------
  //   · 지금 열린 칸(slotActive)이 있으면 → 「📌 N번 칸에 저장」 → 1탭으로 그 칸에 즉시 덮어쓰기 (토스트 「N번 칸에 덮어썼어요!」)
  //   · 열린 칸이 없으면 → 다음 빈 칸(1~4)에 즉시 저장 → 「📌 장면에 저장」 (토스트 「N번 칸에 저장했어요!」)
  //   · 4칸이 다 찼고 열린 칸도 없으면 → 토스트 「덮어쓸 칸(1~4)을 먼저 눌러 주세요!」
  //   · 옛 안내 문구 자리(#pb-hint) 그대로 · 시트가 열리면 슬롯과 함께 숨김(CSS) · 편집 띠가 뜨면 elHint.hidden 으로 숨김
  var elQuick = $('pb-quicksave');
  function quickSaveTarget() {
    if (slotActive != null && slots[slotActive]) return slotActive;   // 지금 열린(작업 중) 칸 → 그 칸에 덮어쓰기
    return firstEmptySlot();                                          // 아니면 다음 빈 칸
  }
  function refreshQuickSave() {
    if (!elQuick) return;
    var activeIdx = (slotActive != null && slots[slotActive]) ? slotActive : -1;   // 지금 열린(작업 중) 칸
    var target = quickSaveTarget();
    elQuick.textContent = activeIdx >= 0 ? T('quickSaveN', { n: activeIdx + 1 }) : T('quickSave');
    elQuick.setAttribute('aria-label', activeIdx >= 0 ? T('quickSaveAriaN', { n: activeIdx + 1 }) : (target >= 0 ? T('quickSaveAria') : T('quickSaveAriaFull')));
    elQuick.classList.toggle('is-over', activeIdx >= 0);
  }
  // 20270102r — 1탭 저장 동작 하나로: 📌 저장 알약(#pb-quicksave) 과 🖥️ 캔버스 오른쪽 아래 💾(#pb-fast-save) 가 같은 함수를 쓴다
  //   · 열린 칸(초록 테두리)이 있으면 그 칸에 덮어쓰기 · 없으면 다음 빈 칸 · 4칸이 다 찼으면 「덮어쓸 칸을 먼저 눌러 주세요」 토스트
  function quickSaveNow() {
    if (slotBusy) { toast(T('toastSlotBusy')); return; }
    var idx = quickSaveTarget();
    if (idx < 0) { toast(T('toastSlotPick')); return; }
    var overwrite = (slotActive === idx);
    hideSlotBar();
    storeSlot(idx).then(function (ok) {
      if (!ok) return;
      toast(overwrite ? T('toastSlotOverwritten', { n: idx + 1 }) : T('toastSlotSaved', { n: idx + 1 }));
    });
  }
  if (elQuick) elQuick.addEventListener('click', quickSaveNow);
  var elFast = $('pb-fast-save');       // 20270102r — 💾 캔버스 오른쪽 아래 1탭 저장 버튼 (DOM 오버레이 → 사진·영상 저장에 절대 안 찍힌다)
  if (elFast) elFast.addEventListener('click', function (e) { e.preventDefault(); quickSaveNow(); });

  function renderSlots() {
    if (!elSlots) return;
    for (var i = 0; i < SLOT_N; i++) {
      var box = slotBoxEl(i);
      if (!box) continue;
      var hit = box.querySelector('.pb-slot-hit');
      var thumb = box.querySelector('.pb-slot-thumb');
      var s = slots[i], n = i + 1;
      box.classList.toggle('is-filled', !!s);
      box.classList.toggle('is-empty', !s);
      if (s) {
        if (thumb.getAttribute('src') !== s.thumb) thumb.src = s.thumb;
        thumb.hidden = false;
        if (hit) hit.setAttribute('aria-label', T('slotAriaFilled', { n: n }));
      } else {
        thumb.hidden = true;
        thumb.removeAttribute('src');
        if (hit) hit.setAttribute('aria-label', T('slotAriaEmpty', { n: n }));
      }
    }
    paintActive();
    refreshQuickSave();          // 20270102q — 4컷 슬롯 바로 아래 1줄 저장 버튼 라벨도 함께 갱신
  }

  // ---------- 20270102o · 캔버스 맨 위 큰 2버튼 바 「🔄 덮어쓰기 · 🗑️ 비우기」 ----------
  function openSlotBar(i) {
    if (!elSlotBar) return;
    slotBarIdx = i;
    var t = $('pb-slotbar-t');
    if (t) t.textContent = T('slotbarT', { n: i + 1 });
    elSlotBar.hidden = false;
    if (elApp) elApp.classList.add('slotbar-open');
    if (slotBarTimer) clearTimeout(slotBarTimer);
    slotBarTimer = setTimeout(hideSlotBar, 6000);   // 6초 뒤 자동 닫힘
  }
  function hideSlotBar() {
    slotBarIdx = null;
    if (elSlotBar) elSlotBar.hidden = true;
    if (elApp) elApp.classList.remove('slotbar-open');
    if (slotBarTimer) { clearTimeout(slotBarTimer); slotBarTimer = 0; }
  }

  function onSlotTap(i) {
    if (slotBusy) { toast(T('toastSlotBusy')); return; }
    var s = slots[i];
    if (!s) {                                   // 빈 칸(＋) → 지금 장면을 이 칸에 즉시 저장
      hideSlotBar();
      storeSlot(i).then(function (ok) { if (ok) toast(T('toastSlotSaved', { n: i + 1 })); });
      return;
    }
    if (slotActive === i) {                     // 지금 불러온(초록 테두리) 칸 → 다시 탭 = 덮어쓰기/비우기 바 (다시 탭하면 닫기)
      if (slotBarIdx === i && elSlotBar && !elSlotBar.hidden) hideSlotBar();
      else openSlotBar(i);
      return;
    }
    restoreSlot(i);                             // 다른 저장된 칸 → 그 장면을 무대로 즉시 불러오기
  }

  // [저장] 시트 안 「📌 장면 1~4번에 보관」 — 빈 칸이 있으면 그 칸에, 꽉 찼으면 바꿀 번호(1~4)를 고르게
  function firstEmptySlot() { for (var i = 0; i < SLOT_N; i++) if (!slots[i]) return i; return -1; }
  function onSaveSheetStore() {
    var i = firstEmptySlot();
    if (i >= 0) {
      storeSlot(i).then(function (ok) {
        if (!ok) return;
        if (window.PB.setSaveStatus) window.PB.setSaveStatus(T('toastSlotKept', { n: i + 1 }), false);
        toast(T('toastSlotKept', { n: i + 1 }));
      });
      return;
    }
    var pick = $('pb-save-slotpick');
    if (!pick) return;
    pick.innerHTML = '';
    for (var k = 0; k < SLOT_N; k++) {
      (function (n) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = String(n + 1); b.className = slots[n] ? 'has' : '';
        b.setAttribute('data-slot', String(n));
        b.addEventListener('click', function () { overwriteFromSheet(n); });
        pick.appendChild(b);
      })(k);
    }
    pick.hidden = false;
    if (window.PB.setSaveStatus) window.PB.setSaveStatus(T('statusSlotFull'), false);
  }
  function overwriteFromSheet(n) {
    var pick = $('pb-save-slotpick'); if (pick) pick.hidden = true;
    storeSlot(n).then(function (ok) {
      if (!ok) return;
      if (window.PB.setSaveStatus) window.PB.setSaveStatus(T('statusSlotChanged', { n: n + 1 }), false);
      toast(T('toastSlotChanged', { n: n + 1 }));
    });
  }

  function loadSlots() {
    for (var i = 0; i < SLOT_N; i++) slots[i] = null;
    try {
      var raw = null;
      try { raw = localStorage.getItem(SLOT_KEY); } catch (e0) { raw = null; }
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || !o.slots || !o.slots.length) return;
      for (var k = 0; k < SLOT_N; k++) {
        var s = o.slots[k];
        if (s && s.scene && s.scene.items && s.thumb) {
          slots[k] = { scene: s.scene, thumb: s.thumb, ts: s.ts || 0 };
          slots[k]._sig = sigOfScene(s.scene);
        }
      }
    } catch (e) { /* 깨진 저장값은 없는 것으로 */ }
  }

  if (elSlots) {
    elSlots.addEventListener('click', function (e) {
      var hit = e.target && e.target.closest ? e.target.closest('.pb-slot-hit') : null;
      if (hit) {
        var hi = parseInt(hit.getAttribute('data-slot'), 10);
        if (hi >= 0 && hi < SLOT_N) onSlotTap(hi);
      }
    });
  }
  if (elSlotBar) {
    $('pb-slotbar-ov').addEventListener('click', function () {
      var i = slotBarIdx; hideSlotBar();
      if (i == null) return;
      storeSlot(i).then(function (ok) { if (ok) toast(T('toastSlotOverwritten', { n: i + 1 })); });
    });
    $('pb-slotbar-del').addEventListener('click', function () { if (slotBarIdx != null) deleteSlot(slotBarIdx); });
  }
  // 20270102o — 바깥 탭 = 닫기 (바·지금 초록 칸 바깥을 누르면 바로 닫힌다)
  document.addEventListener('pointerdown', function (e) {
    if (!elSlotBar || elSlotBar.hidden) return;
    var t = e.target;
    if (elSlotBar.contains(t)) return;
    if (slotBarIdx != null) { var ab = slotBoxEl(slotBarIdx); if (ab && ab.contains(t)) return; }
    hideSlotBar();
  }, true);

  // ---------- 8-C. 20270102r · 🔄 자동 임시저장 (oddling_play_autosave_v1) ----------
  //   · 배경·아이템·말풍선·글씨체·크기·하단 2줄 설명 — 화면 지문(liveSig)이 달라지면 0.5초 뒤 localStorage 에 조용히 저장 (드래그 중엔 계속 미뤄지고 손을 떼면 저장)
  //   · 다음 방문·새로고침 때 마지막 작업 화면 그대로 자동 복원 (boot 에서 applyScene) · 4컷 슬롯(oddling_play_slots_v1)과 따로 논다
  //   · 사진은 640px 로 낮춰 저장 · QuotaExceededError 나면 더 작게 다시 인코딩해 한 번 더 시도 → 그래도 안 되면 조용히 포기 (앱 동작엔 영향 0)
  var AUTOSAVE_KEY = 'oddling_play_autosave_v1';
  var AUTOSAVE_LV = { w: 240, h: 180, q: 0.72, photoW: 640, photoQ: 0.70, alphaW: 420, bgW: 1024, bgQ: 0.70 };
  var AUTOSAVE_LV2 = { w: 120, h: 90, q: 0.45, photoW: 320, photoQ: 0.50, alphaW: 200, bgW: 640, bgQ: 0.50 };
  var autoTimer = 0, autoBusy = false, autoPending = false, autoSavedAt = 0, autoState = 'idle';
  function liveSig() {
    var bgPart = S.customBg ? ('~bg:' + String(S.customBg.src || '').length + ':' + String(S.customBg.src || '').slice(-24)) : S.bgKey;
    var parts = [bgPart, 'cap:' + (S.caption || '')];
    S.items.forEach(function (it) { parts.push(sigLine(it) + (it.img ? '|' + String(it.img).length + ':' + String(it.img).slice(-24) : '')); });
    return parts.join('\n');
  }
  function scheduleAutosave(ms) {
    if (autoTimer) clearTimeout(autoTimer);
    autoTimer = setTimeout(function () { autoTimer = 0; autosaveNow(); }, ms == null ? 500 : ms);
  }
  function autosaveNow() {
    if (autoBusy) { autoPending = true; return; }
    autoBusy = true; autoState = 'saving';
    captureScene(AUTOSAVE_LV).then(function (scene) {
      var payload = JSON.stringify({ v: 1, ts: Date.now(), scene: scene });
      var ok = false;
      try { localStorage.setItem(AUTOSAVE_KEY, payload); ok = true; } catch (e) { ok = false; }
      if (ok) { autoSavedAt = Date.now(); autoState = 'saved'; return null; }
      autoState = 'retry';
      // QuotaExceededError 방어 — 사진·내 배경을 더 작게 다시 인코딩해 한 번 더 시도
      return shrinkEntry({ scene: scene, thumb: '', ts: Date.now() }, AUTOSAVE_LV2).then(function (e2) {
        try {
          localStorage.setItem(AUTOSAVE_KEY, JSON.stringify({ v: 1, ts: Date.now(), scene: e2.scene }));
          autoSavedAt = Date.now(); autoState = 'saved';
        } catch (e3) { autoState = 'full'; /* 그래도 안 되면 조용히 포기 — 앱 동작엔 영향 0 */ }
      });
    }).catch(function () { autoState = 'fail'; }).then(function () {
      autoBusy = false;
      if (autoPending) { autoPending = false; scheduleAutosave(200); }
    });
  }
  function loadAutosave() {
    try {
      var raw = null;
      try { raw = localStorage.getItem(AUTOSAVE_KEY); } catch (e0) { raw = null; }
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.scene || !o.scene.items) return null;
      return o.scene;
    } catch (e) { return null; }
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
    deselect: deselect,
    setBubbleFont: setBubbleFont,
    setBubbleSize: setBubbleSize,
    // 20270102i — 🎞️ 4컷 장면 슬롯 (QA·복구용)
    slotStore: storeSlot,
    slotRestore: restoreSlot,
    slotDelete: deleteSlot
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
            scale: Math.round(it.scale * 100) / 100, poseIdx: it.poseIdx, auto: it.auto, zFront: it.zFront || 0,
            bubbleFont: itemFontKey(it), bubbleSize: itemSizeIdx(it),
            poseCount: it.poses ? it.poses.length : 1, bubble: it.bubble, ratio: it.ratio || null, hasAlpha: it.hasAlpha === true ? true : (it.kind === 'photo' ? false : null),
            geom: { left: Math.round(g.left || 0), right: Math.round(g.right || 0), top: Math.round(g.top || 0), bottom: Math.round(g.bottom || 0) }
          };
        }),
        bubbles: lastScene.bubbles.map(function (b) { return { id: b.id, text: b.text, l: Math.round(b.l), r: Math.round(b.r), t: Math.round(b.t), b: Math.round(b.b), px: b.ty ? b.ty.fs : null, font: b.ty ? b.ty.font : null }; }),
        bubbleStyles: S.items.map(function (it) {
          var fd = fontDefOf(itemFontKey(it)), st = sizeStepOf(itemSizeIdx(it)), ty = bubbleTypeFor(it);
          return { id: it.id, key: it.key, kind: it.kind, text: it.bubble || '', font: fd.key, fontLabel: fd.label, size: itemSizeIdx(it), sizeLabel: st.label, px: ty.fs, lineh: ty.lineh };
        }),
        bubbleStyle: (function () {
          var it = selectedItem();
          if (!it) return null;
          var fd = fontDefOf(itemFontKey(it)), st = sizeStepOf(itemSizeIdx(it)), ty = bubbleTypeFor(it);
          return { id: it.id, font: fd.key, fontLabel: fd.label, size: itemSizeIdx(it), sizeLabel: st.label, px: ty.fs, lineh: ty.lineh,
            fontLoaded: (document.fonts && document.fonts.check) ? (function () { try { return document.fonts.check(fd.weight + ' 30px "' + fd.fam + '"'); } catch (e) { return null; } })() : null };
        })(),
        lastDownload: window.PB.lastDownload || null,
        caption: S.caption || '',
        captionBox: lastScene.caption ? { x: lastScene.caption.x, y: lastScene.caption.y, w: lastScene.caption.w, h: lastScene.caption.h, fs: lastScene.caption.fs, lines: lastScene.caption.lines } : null,
        slots: slots.map(function (s, i) {
          return {
            i: i, n: i + 1, filled: !!s, active: !!s && slotActive === i, ts: s ? s.ts : 0,
            thumb: s ? String(s.thumb).slice(0, 30) : null, thumbChars: s ? String(s.thumb).length : 0,
            bgKey: s ? s.scene.bgKey : null, customBg: !!(s && s.scene.customBg),
            caption: s ? (s.scene.caption || '') : '',
            items: s ? s.scene.items.map(function (o) {
              return { kind: o.kind, key: o.key, x: Math.round(o.x), y: Math.round(o.y), scale: o.scale, poseIdx: o.poseIdx, auto: o.auto,
                bubble: o.bubble, bubbleFont: o.bubbleFont, bubbleSize: o.bubbleSize, zFront: o.zFront, hasImg: !!o.img };
            }) : []
          };
        }),
        slotActive: slotActive, slotBar: slotBarIdx, slotBarHidden: elSlotBar ? !!elSlotBar.hidden : null, slotBusy: slotBusy,
        // 20270102q — 📌 4컷 슬롯 바로 아래 1줄 저장 버튼 · 💬 인라인 말풍선 입력칸 상태 (QA용)
        quickSave: elQuick ? {
          label: elQuick.textContent, hidden: (elHint ? !!elHint.hidden : false) || elQuick.offsetParent === null || (elApp ? elApp.classList.contains('sheet-open') : false),
          target: quickSaveTarget()
        } : null,
        inlineBubble: (function () {
          var on = !!inlineEdit && !!elInline && !elInline.hidden;
          var it = on ? itemById(inlineEdit.itemId) : null;
          var r = on ? elInline.getBoundingClientRect() : null;
          var cs = on ? getComputedStyle(elInline) : null;
          return {
            active: on, itemId: on ? inlineEdit.itemId : null, value: on ? elInline.value : null,
            focused: on ? (document.activeElement === elInline) : false,
            selStart: on ? elInline.selectionStart : null, selEnd: on ? elInline.selectionEnd : null,
            geom: on ? inlineEdit.geom : null,
            css: r ? { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) } : null,
            style: cs ? { bg: cs.backgroundColor, color: cs.color, borderColor: cs.borderTopColor, borderWidth: cs.borderTopWidth, radius: cs.borderTopLeftRadius, fontFamily: cs.fontFamily, fontWeight: cs.fontWeight, fontSize: cs.fontSize, textAlign: cs.textAlign } : null,
            bubbleText: it ? it.bubble : null
          };
        })(),
        // 20270102r — 📖 인라인 설명 입력칸 · 💾 1탭 저장 버튼 · 🔄 자동 임시저장 상태 (QA용)
        inlineCaption: (function () {
          var on = !!capEdit && !!elCapFloat && !elCapFloat.hidden;
          var r = on ? elCapFloat.getBoundingClientRect() : null;
          var cs = on ? getComputedStyle(elCapFloat) : null;
          var cb = lastScene.caption;
          return {
            active: on, value: on ? elCapFloat.value : null,
            focused: on ? (document.activeElement === elCapFloat) : false,
            selStart: on ? elCapFloat.selectionStart : null, selEnd: on ? elCapFloat.selectionEnd : null,
            geom: on ? capEdit.geom : null,
            css: r ? { left: Math.round(r.left), top: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) } : null,
            style: cs ? { bg: cs.backgroundColor, color: cs.color, borderColor: cs.borderTopColor, borderRadius: cs.borderTopLeftRadius, fontFamily: cs.fontFamily, fontSize: cs.fontSize, lineHeight: cs.lineHeight, textAlign: cs.textAlign } : null,
            caption: S.caption || '',
            captionBox: cb ? { x: Math.round(cb.x), y: Math.round(cb.y), w: Math.round(cb.w), h: Math.round(cb.h) } : null
          };
        })(),
        fastSave: elFast ? { present: true, visible: elFast.offsetParent !== null, text: elFast.textContent } : { present: false },
        autosave: { key: AUTOSAVE_KEY, state: autoState, savedAt: autoSavedAt,
          stored: (function () { try { var r = localStorage.getItem(AUTOSAVE_KEY); return r ? r.length : 0; } catch (e) { return -1; } })(),
          hasQueue: !!autoTimer },
        pointers: pointerCount(), pinching: !!pinch, pinchTarget: pinch ? pinch.target.id : null, pinchD0: pinch ? Math.round(pinch.d0) : null,
        // 20270102s — ✨ 드래그 앤 드롭 상태 (QA용)
        sheetDrag: sheetDrag ? { phase: sheetDrag.phase, kind: sheetDrag.info.kind, key: sheetDrag.info.key, pointerType: sheetDrag.pointerType,
          ghost: !!sheetDrag.ghost, over: !!sheetDrag.over, x: Math.round(sheetDrag.x), y: Math.round(sheetDrag.y) } : null,
        lastDrag: lastDragInfo,
        video: (window.PBSave && window.PBSave.info) ? window.PBSave.info() : null
      };
    }
  };

  // ---------- 10-B. 20270102r · 🌍 언어가 바뀌면 동적 UI 를 새 언어로 다시 그린다 ----------
  //   · 헤더 언어 메뉴에서 KO·EN·ES·JA·ZH 를 고르면 i18n.js 가 'oc-langchange' 이벤트를 띄운다 (페이지 이동 0)
  //   · 열려 있는 시트(배경·친구·스티커·저장) · 편집 띠(동작·말풍선 칩) · 4컷 슬롯 이름표 · 저장 알약 · 슬롯 2버튼 바 제목
  function relang() {
    buildStyleChips();          // 글씨 폰트 4칩 이름도 새 언어로 (크기 칩 리스너는 한 번만 연결됨)
    if (S.sheet === 'bg') buildBgSheet();
    else if (S.sheet === 'friend') buildFriendSheet();
    else if (S.sheet === 'sticker') buildStickerSheet();
    else if (S.sheet === 'save') buildSaveSheet();
    if (S.selId) buildEditStrip();
    renderSlots();
    refreshQuickSave();
    if (slotBarIdx != null && elSlotBar && !elSlotBar.hidden) { var st = $('pb-slotbar-t'); if (st) st.textContent = T('slotbarT', { n: slotBarIdx + 1 }); }
    if (window.PB && window.PB.setSaveStatus) window.PB.setSaveStatus('');
  }
  document.addEventListener('oc-langchange', relang);

  // ---------- 11. 부팅 ----------
  function boot() {
    buildStyleChips();
    initDefaultScene();
    loadSlots();                 // 20270102i — localStorage 에서 4컷 슬롯(썸네일·장면) 복원
    // 20270102r — 🔄 자동 임시저장(oddling_play_autosave_v1)이 있으면 마지막 작업 화면 그대로 복원 (첫 방문이면 기본 장면 그대로)
    var autoSc = loadAutosave();
    if (autoSc) { try { applyScene(autoSc); } catch (eA) { initDefaultScene(); } }
    autoLastSig = liveSig();     // 지금 화면을 기준점으로 — 사용자가 뭔가 바꾸면 그때부터 0.5초 뒤 자동 저장
    renderSlots();
    resizeStage();
    window.addEventListener('resize', resizeStage);
    if (window.ResizeObserver) new ResizeObserver(resizeStage).observe(stageCv);
    // 첫 화면에 필요한 이미지 먼저 데운다
    sceneSrcs().forEach(getImg);
    D.featured.forEach(function (k) { if (FRIEND_BY_KEY[k]) getImg(FRIEND_BY_KEY[k].face); });
    loadAllItemFonts();        // 20270102h — 말풍선마다 제 폰트(기본 둥근고딕)를 미리 데운다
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
