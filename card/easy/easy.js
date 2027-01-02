/* 《Visit Your Story》 초간단 카드 — /card/easy/easy.js
 * "선택하고 이름만 딱 치면 끝."
 *   ① 상황 칩(새해·생일·축하·안부·응원) → ② 카드 터치 → ③ 받는 사람 이름 → ④ 카톡으로 바로 보내기 / 사진 저장
 * · 기존 /card/ (index.html · app.js · styles.css) 는 0% 손대지 않는다 — 이 파일은 독립 실행
 * · 이미지·폰트는 전부 ../assets/ 의 이미 배포된 로컬 자산 재사용 (0원 · 새 생성 0)
 * · 카카오 JS SDK 는 첫 사용자 터치 뒤에만 불러온다 (첫 로딩 외부 요청은 GoatCounter 1줄뿐)
 */
(function () {
  'use strict';

  var V = '20261231bw';   // 2026-12-31: 글로벌 양모 무대 6종 반영 — 새해·축하·안부·응원 11장 배경 교체 (생일 4장 그대로 · 5칩×4=20장 유지 · 5개국어)
  var ASSET = '../assets/';
  var STAGE_W = 960, STAGE_H = 720;
  var FONT = '"OD Jua","Do Hyeon","Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  var FONT_TEXT = '"Pretendard","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif';
  // 🌍 20261231bs: EN·JP·CN 캔버스 문구용 글꼴 — 시스템 글꼴(Noto Sans JP/SC · Hiragino · Yu Gothic · PingFang · YaHei) + sans-serif (0원 · 새 요청 0)
  var FONT_EN = '"Baloo 2","Fredoka","Nunito","Varela Round","Arial Rounded MT Bold","Noto Sans","Helvetica Neue",Arial,"Noto Sans CJK KR",sans-serif';
  var FONT_JP = '"Noto Sans JP","Noto Sans CJK JP","Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","YuGothic","Meiryo","Noto Sans CJK KR","Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';
  var FONT_CN = '"Noto Sans SC","Noto Sans CJK SC","PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK KR","Noto Sans JP","Noto Sans CJK JP",sans-serif';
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
    // 금복이 · 통실이(구 통실이 · 파일키 bokdwaji 유지)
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
    { id: 'newyear',  emoji: '🌅', label: '새해', en: 'New Year', jp: '新年',     cn: '新年', es: 'Año Nuevo' },
    { id: 'birthday', emoji: '🎂', label: '생일', en: 'Birthday', jp: '誕生日',   cn: '生日', es: 'Cumple' },
    { id: 'cheer',    emoji: '🎉', label: '축하', en: 'Congrats', jp: 'お祝い',   cn: '祝贺', es: 'Felicidades' },
    { id: 'hello',    emoji: '💛', label: '안부', en: 'Hello',    jp: 'ごあいさつ', cn: '问候', es: 'Saludo' },
    { id: 'hwaiting', emoji: '💪', label: '응원', en: 'Cheer',    jp: '応援',     cn: '加油', es: 'Ánimo' }
  ];
  function catById(id) { for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i]; return null; }
  // 🌍 20261231bs~bv: 칩 라벨 — 한글(ko) / English(en) / Español(es) / 日本語(jp) / 中文(cn)
  function catLabel(c, lang) {
    lang = nyNormLang(lang || nyLang);
    return c.emoji + ' ' + (lang === 'ko' ? c.label : (c[lang] || c.label));
  }

  // 🌍 20261231bs~bv: 카드 20장 — name(제목)·msg(캔버스 리본 문구) 모두 5개국어(i18n.en / es / jp / cn). 한글 원문은 기존 그대로!
  var TEMPLATES = [
    // 🌅 새해
    { id: 'ny1', cat: 'newyear', name: '보슬이 눈사람', bg: 'bg_felt_snowvillage',
      chars: [{ k: 'boya_hi', cx: 700, size: 400 }],
      msg: '새해 복 많이 받으세요!',
      i18n: { en: { name: 'Bosul Snowman', msg: 'Happy New Year!' },
              jp: { name: 'ボスル 雪だるま', msg: 'あけましておめでとう！' },
              cn: { name: '波苏 雪人', msg: '新年快乐，万事如意！' },
              es: { name: 'Bosul muñeco de nieve', msg: '¡Feliz Año Nuevo!' } } },
    { id: 'ny2', cat: 'newyear', name: '금복이 대박', bg: 'bg_wool_train',
      chars: [{ k: 'geumbok_cheer', cx: 700, size: 400 }],
      msg: '올해 대박 나세요!',
      i18n: { en: { name: 'Geumbok Jackpot', msg: 'Wishing you a big year!' },
              jp: { name: '招き猫 大吉', msg: '今年も大当たり！' },
              cn: { name: '招财猫 大吉', msg: '今年行大运！' },
              es: { name: 'Geumbok buena suerte', msg: '¡Que tengas un gran año!' } } },
    { id: 'ny3', cat: 'newyear', name: '로지×렉스 댄스', bg: 'bg_wool_cloud',
      chars: [{ k: 'hongmi_dance2', cx: 270, size: 392 }, { k: 'rex_dance1', cx: 672, size: 392 }],
      msg: '신나는 새해!',
      i18n: { en: { name: 'Rozy × Rex Dance', msg: 'Happy happy New Year!' },
              jp: { name: 'ロージー×レックス ダンス', msg: '楽しい新年！' },
              cn: { name: '罗西×雷克斯 跳舞', msg: '欢乐新年！' },
              es: { name: 'Rozy × Rex baile', msg: '¡Feliz, feliz Año Nuevo!' } } },
    { id: 'ny4', cat: 'newyear', name: '통실이 세배', bg: 'bg_felt_hanok',
      chars: [{ k: 'bokdwaji_sebae', cx: 700, size: 400 }],
      msg: '복 많이 받으세요!',
      i18n: { en: { name: 'Tongsil New Year Bow', msg: 'Wishing you good luck!' },
              jp: { name: 'トンシル 新年のあいさつ', msg: '福がたくさん来ますように！' },
              cn: { name: '通实 拜年', msg: '恭喜发财，福气满满！' },
              es: { name: 'Tongsil feliz año nuevo', msg: '¡Próspero Año Nuevo!' } } },

    // 🎂 생일
    { id: 'bd1', cat: 'birthday', name: '로지 생일', bg: 'bg_birthday',
      chars: [{ k: 'hongmi_hooray', cx: 700, size: 400 }],
      msg: '생일 축하해요!\n행복한 하루 되세요!',
      i18n: { en: { name: 'Rozy Birthday', msg: 'Happy birthday!\nHave a wonderful day!' },
              jp: { name: 'ロージー 誕生日', msg: 'お誕生日おめでとう！\n素敵な一日を！' },
              cn: { name: '罗西 生日', msg: '生日快乐！\n祝你有美好的一天！' },
              es: { name: 'Rozy cumpleaños', msg: '¡Feliz cumpleaños!\n¡Que tengas un gran día!' } } },
    { id: 'bd2', cat: 'birthday', name: '컵케이크 생일', bg: 'bg_cake',
      chars: [{ k: 'pista_p2', cx: 700, size: 400 }],
      msg: '생일 축하해요!\n항상 사랑해요!',
      i18n: { en: { name: 'Cupcake Birthday', msg: 'Happy birthday!\nLove you always!' },
              jp: { name: 'カップケーキ 誕生日', msg: 'お誕生日おめでとう！\nいつも大好きだよ！' },
              cn: { name: '纸杯蛋糕 生日', msg: '生日快乐！\n永远爱你！' },
              es: { name: 'Cumple cupcake', msg: '¡Feliz cumpleaños!\n¡Te quiero siempre!' } } },
    { id: 'bd3', cat: 'birthday', name: '보슬이 생일', bg: 'bg_cheer',
      chars: [{ k: 'boya_candy', cx: 700, size: 420 }],
      msg: '생일 축하해요!\n오늘 주인공!',
      i18n: { en: { name: 'Bosul Birthday', msg: 'Happy birthday!\nToday is your day!' },
              jp: { name: 'ボスル 誕生日', msg: 'お誕生日おめでとう！\n今日の主役はあなた！' },
              cn: { name: '波苏 生日', msg: '生日快乐！\n今天你是主角！' },
              es: { name: 'Bosul cumpleaños', msg: '¡Feliz cumpleaños!\n¡Hoy es tu día!' } } },
    { id: 'bd4', cat: 'birthday', name: '금복이 생일', bg: 'bg_themepark',
      chars: [{ k: 'geumbok_wave', cx: 700, size: 400 }],
      msg: '생일 축하해요!\n대박 나세요!',
      i18n: { en: { name: 'Geumbok Birthday', msg: 'Happy birthday!\nWishing you big luck!' },
              jp: { name: '招き猫 誕生日', msg: 'お誕生日おめでとう！\n大当たりの一年を！' },
              cn: { name: '招财猫 生日', msg: '生日快乐！\n祝你好运连连！' },
              es: { name: 'Geumbok cumpleaños', msg: '¡Feliz cumpleaños!\n¡Mucha suerte para ti!' } } },

    // 🎉 축하
    { id: 'ch1', cat: 'cheer', name: '로지×렉스 축하', bg: 'bg_wool_bakery',
      chars: [{ k: 'hongmi_dance1', cx: 270, size: 392 }, { k: 'rex_dance2', cx: 672, size: 392 }],
      msg: '진심으로 축하해요!\n최고예요!',
      i18n: { en: { name: 'Rozy × Rex Congrats', msg: "Congratulations!\nYou're the best!" },
              jp: { name: 'ロージー×レックス お祝い', msg: '心からおめでとう！\n最高だよ！' },
              cn: { name: '罗西×雷克斯 祝贺', msg: '衷心祝贺你！\n你真棒！' },
              es: { name: 'Rozy × Rex felicidades', msg: '¡Muchas felicidades!\n¡Eres el mejor!' } } },
    { id: 'ch2', cat: 'cheer', name: '금복이 합격', bg: 'bg_wool_meadow',
      chars: [{ k: 'geumbok_sebae', cx: 700, size: 400 }],
      msg: '축하드려요!\n정말 최고예요!',
      i18n: { en: { name: 'Geumbok Passed', msg: 'Congratulations!\nYou did it!' },
              jp: { name: '招き猫 合格', msg: 'おめでとうございます！\n本当にすごい！' },
              cn: { name: '招财猫 考上了', msg: '恭喜恭喜！\n真是太棒了！' },
              es: { name: 'Geumbok aprobado', msg: '¡Felicidades!\n¡Lo lograste!' } } },
    { id: 'ch3', cat: 'cheer', name: '판다 축하', bg: 'bg_wool_pine',
      chars: [{ k: 'panda_cheer', cx: 700, size: 400 }],
      msg: '축하해요!\n정말 잘했어요!',
      i18n: { en: { name: 'Panda Congrats', msg: 'Congrats!\nWell done!' },
              jp: { name: 'パンダ お祝い', msg: 'おめでとう！\nよくがんばったね！' },
              cn: { name: '熊猫 祝贺', msg: '恭喜！\n做得真棒！' },
              es: { name: 'Panda felicidades', msg: '¡Felicidades!\n¡Muy bien hecho!' } } },
    { id: 'ch4', cat: 'cheer', name: '로지 박수', bg: 'bg_wool_cloud',
      chars: [{ k: 'hongmi_clap', cx: 700, size: 400 }],
      msg: '짝짝짝! 축하해요!',
      i18n: { en: { name: 'Rozy Clap', msg: 'Clap clap! Congrats!' },
              jp: { name: 'ロージー 拍手', msg: 'パチパチ！おめでとう！' },
              cn: { name: '罗西 鼓掌', msg: '啪啪啪！恭喜你！' },
              es: { name: 'Rozy aplausos', msg: '¡Bravo, bravo!\n¡Felicidades!' } } },

    // 💛 안부
    { id: 'hl1', cat: 'hello', name: '보슬이×뚱냥이 사랑', bg: 'bg_wool_beach',
      chars: [{ k: 'boya_thanks', cx: 270, size: 388 }, { k: 'chonky', cx: 672, size: 388 }],
      msg: '오늘도 사랑해요!',
      i18n: { en: { name: 'Bosul × Chonky Love', msg: 'Love you today, too!' },
              jp: { name: 'ボスル×ぽっちゃり猫 ラブ', msg: '今日も大好きだよ！' },
              cn: { name: '波苏×胖胖猫 爱心', msg: '今天也爱你哦！' },
              es: { name: 'Bosul × Chonky amor', msg: '¡Hoy también te quiero!' } } },
    { id: 'hl2', cat: 'hello', name: '로지 카페', bg: 'bg_cafe',
      chars: [{ k: 'hongmi_heart', cx: 700, size: 400 }],
      msg: '잘 지내죠?\n보고 싶어요!',
      i18n: { en: { name: 'Rozy Café', msg: 'How are you?\nMiss you!' },
              jp: { name: 'ロージー カフェ', msg: '元気にしてる？\n会いたいよ！' },
              cn: { name: '罗西 咖啡店', msg: '最近好吗？\n想你了！' },
              es: { name: 'Rozy café', msg: '¿Cómo estás?\n¡Te echo de menos!' } } },
    { id: 'hl3', cat: 'hello', name: '마슈 하트', bg: 'bg_wool_bakery',
      chars: [{ k: 'mashu_p1', cx: 700, size: 400 }],
      msg: '잘 지내죠?\n늘 건강하세요!',
      i18n: { en: { name: 'Mashu Heart', msg: 'How are you?\nStay healthy!' },
              jp: { name: 'マシュ ハート', msg: '元気にしてる？\nいつも元気でいてね！' },
              cn: { name: '玛舒 爱心', msg: '最近好吗？\n祝你永远健康！' },
              es: { name: 'Mashu corazón', msg: '¿Cómo estás?\n¡Cuídate mucho!' } } },
    { id: 'hl4', cat: 'hello', name: '고양이 카페 안부', bg: 'bg_catcafe',
      chars: [{ k: 'boya_hi', cx: 270, size: 388 }, { k: 'chonky', cx: 672, size: 388 }],
      msg: '잘 지내죠?\n오늘도 좋은 하루!',
      i18n: { en: { name: 'Cat Café Hello', msg: 'How are you?\nHave a lovely day!' },
              jp: { name: 'ねこカフェ ごあいさつ', msg: '元気にしてる？\n今日もいい一日を！' },
              cn: { name: '猫咪咖啡店 问候', msg: '最近好吗？\n祝你今天也开心！' },
              es: { name: 'Café gatito saludo', msg: '¿Cómo estás?\n¡Que tengas un lindo día!' } } },

    // 💪 응원
    { id: 'hw1', cat: 'hwaiting', name: '내일찐 화이팅', bg: 'bg_wool_pine',
      chars: [{ k: 'naeiljjin_p2', cx: 700, size: 400 }],
      msg: '오늘도 화이팅!',
      i18n: { en: { name: 'Naeiljjin Fighting!', msg: 'You got this today!' },
              jp: { name: 'ネイルチン ファイト！', msg: '今日もファイト！' },
              cn: { name: '明日胖 加油！', msg: '今天也要加油！' },
              es: { name: 'Naeiljjin ¡ánimo!', msg: '¡Ánimo hoy también!' } } },
    { id: 'hw2', cat: 'hwaiting', name: '로지 딸기 응원', bg: 'bg_strawberry',
      chars: [{ k: 'hongmi_greet', cx: 700, size: 400 }],
      msg: '힘내세요!\n잘 될 거예요!',
      i18n: { en: { name: 'Rozy Strawberry Cheer', msg: "Cheer up!\nIt'll all work out!" },
              jp: { name: 'ロージー いちご応援', msg: 'がんばって！\nきっとうまくいくよ！' },
              cn: { name: '罗西 草莓 应援', msg: '加油！\n一定会顺利的！' },
              es: { name: 'Rozy fresa ánimo', msg: '¡Ánimo!\n¡Todo saldrá bien!' } } },
    { id: 'hw3', cat: 'hwaiting', name: '복호랑이 응원', bg: 'bg_wool_train',
      chars: [{ k: 'tiger_cheer', cx: 700, size: 400 }],
      msg: '힘차게!\n응원해요!',
      i18n: { en: { name: 'Lucky Tiger Cheer', msg: 'Go go!\nCheering for you!' },
              jp: { name: '福とら 応援', msg: '元気いっぱい！\n応援してるよ！' },
              cn: { name: '福虎 应援', msg: '振作起来！\n为你加油！' },
              es: { name: 'Tigre de la suerte ánimo', msg: '¡Con fuerza!\n¡Te mando ánimos!' } } },
    { id: 'hw4', cat: 'hwaiting', name: '아기 엠버 응원', bg: 'bg_wool_meadow',
      chars: [{ k: 'babyember_cheer', cx: 700, size: 400 }],
      msg: '오늘도 수고했어요!\n힘내요!',
      i18n: { en: { name: 'Baby Ember Cheer', msg: 'Great job today!\nCheer up!' },
              jp: { name: 'ベビーエンバー 応援', msg: '今日もおつかれさま！\nがんばってね！' },
              cn: { name: '艾伯宝宝 应援', msg: '今天辛苦了！\n加油哦！' },
              es: { name: 'Ember bebé ánimo', msg: '¡Buen trabajo hoy!\n¡Ánimo!' } } }
  ];

  // 🌍 20261231bs~bv: 언어별 이름·문구 꺼내기 (한글 원문 · en · es · jp · cn)
  function tplNameFor(t, lang) {
    lang = nyNormLang(lang || nyLang);
    return (lang !== 'ko' && t.i18n && t.i18n[lang] && t.i18n[lang].name) || t.name;
  }
  function tplMsgFor(t, lang) {
    lang = nyNormLang(lang || nyLang);
    return (lang !== 'ko' && t.i18n && t.i18n[lang] && t.i18n[lang].msg) || t.msg;
  }
  function tplName(t) { return tplNameFor(t, nyLang); }
  function tplMsg(t) { return tplMsgFor(t, nyLang); }

  function byId(id) { for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id === id) return TEMPLATES[i]; return null; }

  // ============================================================
  // 2-C. 🌍 20261231bs~bv: 페이지 전체 5개국어 사전 (한글 ko · English en · Español es · 日本語 jp · 中文 cn)
  //   · 상단 바 · 구분선 타이틀 · 5칩 · 20장 이름/문구 · 입력칸 · 버튼 · 안내 시트 · 상태 문구까지 100% 통일
  //   · 값 안의 {name} {to} {msg} 는 함수가 치환한다
  // ============================================================
  var PG = {
    ko: {
      title: '초간단 무료 새해카드 — 고르고 이름만 쓰면 끝 | 오드링클럽 보슬이 · Oddling Club',
      home: '← 홈', brandAria: '오드링클럽 홈으로', brandSub: '초간단 카드',
      deco: '꾸미기', decoAria: '꾸미기 — 전체 기능 카드 만들기로 이동', decoNameAria: '꾸미기 — 지금 고른 카드로 전체 기능 카드 만들기',
      a2hs: '📲 홈 화면에 추가', a2hsAria: '홈 화면에 추가 — 설치 방법 안내',
      heroTitle: '✨ 고르고 · 이름만 쓰고 · 보내면 끝! ✨',
      catsAria: '어떤 인사인가요?', gridAria: '카드 고르기', stageAria: '카드 미리보기',
      loading: '카드를 준비하고 있어요…',
      nameLabel: '받는 사람 이름', nameOpt: '(안 써도 돼요)', namePh: '예: 사랑이, 엄마, 민수',
      stageAriaTo: '{to}에게 보내는 {name} 카드 미리보기 — {msg}',
      stageAriaSelf: '{name} 카드 미리보기 — {msg}',
      btnShare: '💬 카톡으로 바로 보내기', btnSave: '📸 사진 저장',
      more: '더 꾸미고 싶으신가요? 전체 기능 카드 만들기 →',
      privacy: '개인정보처리방침', terms: '이용약관',
      pmCloseAria: '사진 창 닫기', pmImgAlt: '방금 만든 카드 사진',
      pmGuideTap: '👇 사진을 꾹~ 눌러 갤러리에 저장하세요!',
      pmGuideSaved: '저장했어요! 🎉 사진을 꾹 눌러 갤러리에 저장할 수도 있어요.',
      pmChrome: '🌐 크롬으로 열기', pmClose: '닫기',
      addCloseAria: '안내 닫기', addTitle: '📲 홈 화면에 추가', addSub3: '3단계면 끝나요!',
      addSubKakao: '카톡 안에선 바로 안 돼요. 크롬으로 열면 3초면 끝나요!',
      addChrome: '🌐 크롬으로 열기', addManual: '안 열리면 오른쪽 아래 ⋮ → 다른 브라우저로 열기',
      addSafe: "※ 처음 설치할 때 '앱 검사 권장됨' 창이 뜨면 [앱 검사]를 눌러도 안전해요!",
      addOk: '확인',
      stepsKakao: ['오른쪽 아래 ⋮ 를 누르기', "'다른 브라우저로 열기'를 고르기", "열린 브라우저에서 '홈 화면에 추가'를 누르기"],
      stepsIos: ['공유 버튼(□↑)을 누르기', "'홈 화면에 추가'를 고르기", "오른쪽 위 '추가'를 누르기"],
      stepsOther: ['오른쪽 위 ⋮ 를 누르기', "'홈 화면에 추가' (앱 설치)를 고르기", "'추가'를 누르기"],
      stFailMake: '사진을 만들지 못했어요. 다시 한 번 눌러 주세요.',
      stSavedPc: '📸 사진을 저장했어요! (다운로드 폴더)',
      stFailSave: '사진을 저장하지 못했어요. 다시 한 번 눌러 주세요.',
      stLinkCopied: '링크를 복사했어요! 카톡 대화방에 붙여 넣어 보내세요.',
      shareTitleTo: '{to}에게 보내는 마음 카드 💌', shareTitle: '초간단 마음 카드 💌', shareBtn: '나도 보내기 →',
      stSending: '💬 공유 창을 여는 중…', stShared: '💌 공유 창이 열렸어요! 보낼 곳을 골라 주세요.',
      stCantOpenShare: '공유 창을 열지 못했어요. 링크를 복사했으니 붙여 넣어 보내 주세요.',
      stShareFail: '공유하지 못했어요. 링크를 복사했어요.', stCopied: '링크를 복사했어요!',
      shareFileTitle: '{name} 마음 카드'
    },
    en: {
      title: 'Free Quick Cards — Pick a card, type a name, done! | Oddling Club',
      home: '← Home', brandAria: 'Back to Oddling Club home', brandSub: 'Simple Card',
      deco: 'Customize', decoAria: 'Customize — open the full card maker', decoNameAria: 'Customize — open this card in the full card maker',
      a2hs: '📲 Add to Home screen', a2hsAria: 'Add to Home screen — how to install',
      heroTitle: '✨ Pick · Type a name · Done! ✨',
      catsAria: 'What kind of greeting?', gridAria: 'Choose a card', stageAria: 'Card preview',
      loading: 'Getting your card ready…',
      nameLabel: "Recipient's name", nameOpt: '(optional)', namePh: 'e.g. Sarah, Mom, Min',
      stageAriaTo: 'Card for {to}: {name} — {msg}',
      stageAriaSelf: '{name} card preview — {msg}',
      btnShare: '📤 Share card', btnSave: '📸 Save photo',
      more: 'Want to decorate more? Make a full card →',
      privacy: 'Privacy Policy', terms: 'Terms of Use',
      pmCloseAria: 'Close photo', pmImgAlt: 'Your new card photo',
      pmGuideTap: '👇 Press and hold the photo to save it to your gallery!',
      pmGuideSaved: 'Saved! 🎉 You can also press and hold the photo to add it to your gallery.',
      pmChrome: '🌐 Open in Chrome', pmClose: 'Close',
      addCloseAria: 'Close guide', addTitle: '📲 Add to Home screen', addSub3: 'Just 3 steps!',
      addSubKakao: "Not in KakaoTalk — open in Chrome and it takes 3 seconds!",
      addChrome: '🌐 Open in Chrome', addManual: "If it doesn't open: ⋮ at bottom right → Open in another browser",
      addSafe: "※ If you see 'App scan recommended' while installing, it's safe to tap [App scan]!",
      addOk: 'OK',
      stepsKakao: ['Tap ⋮ at the bottom right', "Choose 'Open in another browser'", "In that browser, tap 'Add to Home screen'"],
      stepsIos: ['Tap the Share button (□↑)', "Choose 'Add to Home Screen'", "Tap 'Add' at the top right"],
      stepsOther: ['Tap ⋮ at the top right', "Choose 'Add to Home screen' (Install app)", "Tap 'Add'"],
      stFailMake: "Couldn't make the photo. Please tap again.",
      stSavedPc: '📸 Photo saved! (Downloads folder)',
      stFailSave: "Couldn't save the photo. Please tap again.",
      stLinkCopied: 'Link copied! Paste it into a chat to send.',
      shareTitleTo: 'A card for {to} 💌', shareTitle: 'A little card for you 💌', shareBtn: 'Send one too →',
      stSending: '💬 Opening the share sheet…', stShared: '💌 Share sheet opened! Pick who to send it to.',
      stCantOpenShare: "Couldn't open sharing. Link copied — paste it in a chat.",
      stShareFail: "Couldn't share. Link copied.", stCopied: 'Link copied!',
      shareFileTitle: '{name} — Oddling card'
    },
    jp: {
      title: 'かんたん無料カード — 選んで名前を書くだけ | Oddling Club ボスル',
      home: '← ホーム', brandAria: 'Oddling Club ホームへ', brandSub: 'かんたんカード',
      deco: 'カスタム', decoAria: 'カスタム — フル機能カードを作る', decoNameAria: 'カスタム — 選んだカードでフル機能カードを作る',
      a2hs: '📲 ホーム画面に追加', a2hsAria: 'ホーム画面に追加 — インストール方法',
      heroTitle: '✨ 選んで・名前を書いて・送るだけ！ ✨',
      catsAria: 'どんなごあいさつ？', gridAria: 'カードを選ぶ', stageAria: 'カードのプレビュー',
      loading: 'カードを準備しています…',
      nameLabel: '相手の名前', nameOpt: '（省略できます）', namePh: '例：さくら、ママ、けんた',
      stageAriaTo: '{to}へ送る{name}カードのプレビュー — {msg}',
      stageAriaSelf: '{name}カードのプレビュー — {msg}',
      btnShare: '📤 LINE・SNSで送る', btnSave: '📸 写真を保存',
      more: 'もっとデコりたい？ フル機能カードを作る →',
      privacy: 'プライバシーポリシー', terms: '利用規約',
      pmCloseAria: '写真を閉じる', pmImgAlt: '今作ったカードの写真',
      pmGuideTap: '👇 写真を長押ししてギャラリーに保存してください！',
      pmGuideSaved: '保存しました！🎉 長押ししてギャラリーに保存することもできます。',
      pmChrome: '🌐 Chromeで開く', pmClose: '閉じる',
      addCloseAria: '案内を閉じる', addTitle: '📲 ホーム画面に追加', addSub3: '3ステップで完了！',
      addSubKakao: 'カカオトークの中ではできません。Chromeで開けば3秒で完了！',
      addChrome: '🌐 Chromeで開く', addManual: '開けないときは右下の ⋮ →「別のブラウザで開く」',
      addSafe: '※ 初回インストール時に「アプリのスキャンを推奨」が出たら [スキャン] を押しても安全です！',
      addOk: 'OK',
      stepsKakao: ['右下の ⋮ を押す', '「別のブラウザで開く」を選ぶ', '開いたブラウザで「ホーム画面に追加」を押す'],
      stepsIos: ['共有ボタン（□↑）を押す', '「ホーム画面に追加」を選ぶ', '右上の「追加」を押す'],
      stepsOther: ['右上の ⋮ を押す', '「ホーム画面に追加」（アプリをインストール）を選ぶ', '「追加」を押す'],
      stFailMake: '写真を作れませんでした。もう一度押してください。',
      stSavedPc: '📸 写真を保存しました！（ダウンロードフォルダ）',
      stFailSave: '写真を保存できませんでした。もう一度押してください。',
      stLinkCopied: 'リンクをコピーしました！LINEなどのトークに貼り付けて送ってください。',
      shareTitleTo: '{to}へ送るカード 💌', shareTitle: 'かんたんカード 💌', shareBtn: '私も送る →',
      stSending: '💬 共有シートを開いています…', stShared: '💌 共有シートが開きました！送る相手を選んでください。',
      stCantOpenShare: '共有を開けませんでした。リンクをコピーしたのでトークに貼り付けてください。',
      stShareFail: '共有できませんでした。リンクをコピーしました。', stCopied: 'リンクをコピーしました！',
      shareFileTitle: '{name} カード 2027'
    },
    cn: {
      title: '极简免费卡片 — 选一选，写上名字就完成 | Oddling Club 波苏',
      home: '← 首页', brandAria: '返回 Oddling Club 首页', brandSub: '简易卡片',
      deco: '装饰', decoAria: '装饰 — 打开完整版卡片制作', decoNameAria: '装饰 — 用选好的卡片打开完整版制作',
      a2hs: '📲 添加到主屏幕', a2hsAria: '添加到主屏幕 — 安装方法',
      heroTitle: '✨ 选一选 · 写上名字 · 一键发送！ ✨',
      catsAria: '想送什么祝福？', gridAria: '选择卡片', stageAria: '卡片预览',
      loading: '正在准备卡片…',
      nameLabel: '收件人名字', nameOpt: '（可以不填）', namePh: '例：小美、妈妈、小明',
      stageAriaTo: '送给{to}的{name}卡片预览 — {msg}',
      stageAriaSelf: '{name} 卡片预览 — {msg}',
      btnShare: '📤 分享到微信 / SNS', btnSave: '📸 保存图片',
      more: '想更漂亮？ 打开完整版卡片制作 →',
      privacy: '隐私政策', terms: '使用条款',
      pmCloseAria: '关闭图片', pmImgAlt: '刚做好的卡片图片',
      pmGuideTap: '👇 长按图片保存到相册！',
      pmGuideSaved: '已保存！🎉 也可以长按图片保存到相册。',
      pmChrome: '🌐 用 Chrome 打开', pmClose: '关闭',
      addCloseAria: '关闭提示', addTitle: '📲 添加到主屏幕', addSub3: '3步搞定！',
      addSubKakao: '在 KakaoTalk 里不行。用 Chrome 打开 3 秒搞定！',
      addChrome: '🌐 用 Chrome 打开', addManual: '打不开时：右下角 ⋮ → 用其他浏览器打开',
      addSafe: '※ 首次安装时若出现“建议进行应用检查”，点[应用检查]也安全！',
      addOk: '确定',
      stepsKakao: ['点右下角 ⋮', '选“用其他浏览器打开”', '在打开的浏览器里点“添加到主屏幕”'],
      stepsIos: ['点分享按钮（□↑）', '选“添加到主屏幕”', '点右上角“添加”'],
      stepsOther: ['点右上角 ⋮', '选“添加到主屏幕”（安装应用）', '点“添加”'],
      stFailMake: '图片生成失败。请再按一次。',
      stSavedPc: '📸 图片已保存！（下载文件夹）',
      stFailSave: '图片保存失败。请再按一次。',
      stLinkCopied: '链接已复制！请粘贴到微信等聊天窗口发送。',
      shareTitleTo: '送给{to}的爱心卡片 💌', shareTitle: '极简爱心卡片 💌', shareBtn: '我也要送 →',
      stSending: '💬 正在打开分享面板…', stShared: '💌 分享面板已打开！选择要发送的好友。',
      stCantOpenShare: '无法打开分享。链接已复制，请粘贴到聊天窗口发送。',
      stShareFail: '分享失败，链接已复制。', stCopied: '链接已复制！',
      shareFileTitle: '{name} 卡片 2027'
    },
    // 🇪🇸 20261231bv: Español — 스페인어 100% (상단 바 · 타이틀 · 5칩 · 20장 · 입력칸 · 버튼 · 안내 시트 · 상태 문구)
    es: {
      title: 'Tarjetas fáciles gratis — ¡Elige, escribe un nombre y listo! | Oddling Club',
      home: '← Inicio', brandAria: 'Volver al inicio de Oddling Club', brandSub: 'Tarjeta fácil',
      deco: 'Personalizar', decoAria: 'Personalizar — abrir el creador de tarjetas completo', decoNameAria: 'Personalizar — abrir esta tarjeta en el creador completo',
      a2hs: '📲 Añadir a la pantalla de inicio', a2hsAria: 'Añadir a la pantalla de inicio — cómo instalar',
      heroTitle: '✨ Elige · Escribe un nombre · ¡Listo! ✨',
      catsAria: '¿Qué tipo de saludo?', gridAria: 'Elegir una tarjeta', stageAria: 'Vista previa de la tarjeta',
      loading: 'Preparando tu tarjeta…',
      nameLabel: 'Nombre de quien la recibe', nameOpt: '(opcional)', namePh: 'Ej.: Lucía, Mamá, Juan',
      stageAriaTo: 'Vista previa de la tarjeta {name} para {to} — {msg}',
      stageAriaSelf: 'Vista previa de la tarjeta {name} — {msg}',
      btnShare: '📤 Compartir', btnSave: '📸 Guardar foto',
      more: '¿Quieres decorarla más? Crea una tarjeta completa →',
      privacy: 'Política de privacidad', terms: 'Términos de uso',
      pmCloseAria: 'Cerrar foto', pmImgAlt: 'Tu nueva tarjeta',
      pmGuideTap: '👇 ¡Mantén pulsada la foto para guardarla en tu galería!',
      pmGuideSaved: '¡Guardada! 🎉 También puedes mantener pulsada la foto para añadirla a tu galería.',
      pmChrome: '🌐 Abrir en Chrome', pmClose: 'Cerrar',
      addCloseAria: 'Cerrar guía', addTitle: '📲 Añadir a la pantalla de inicio', addSub3: '¡Solo 3 pasos!',
      addSubKakao: 'Dentro de KakaoTalk no funciona. ¡Ábrelo en Chrome y en 3 segundos listo!',
      addChrome: '🌐 Abrir en Chrome', addManual: 'Si no se abre: ⋮ abajo a la derecha → Abrir en otro navegador',
      addSafe: '※ Si al instalar aparece el aviso «Se recomienda analizar la app», puedes pulsar [Analizar] con tranquilidad.',
      addOk: 'Aceptar',
      stepsKakao: ['Pulsa ⋮ abajo a la derecha', 'Elige «Abrir en otro navegador»', 'En el navegador que se abre, pulsa «Añadir a la pantalla de inicio»'],
      stepsIos: ['Pulsa Compartir (□↑)', 'Elige «Añadir a pantalla de inicio»', 'Pulsa «Añadir» arriba a la derecha'],
      stepsOther: ['Pulsa ⋮ arriba a la derecha', 'Elige «Añadir a pantalla de inicio» (Instalar app)', 'Pulsa «Añadir»'],
      stFailMake: 'No se pudo crear la foto. Pulsa otra vez, por favor.',
      stSavedPc: '📸 ¡Foto guardada! (carpeta Descargas)',
      stFailSave: 'No se pudo guardar la foto. Pulsa otra vez, por favor.',
      stLinkCopied: '¡Enlace copiado! Pégalo en un chat para enviarlo.',
      shareTitleTo: 'Una tarjeta para {to} 💌', shareTitle: 'Una tarjeta para ti 💌', shareBtn: 'Enviar una tú también →',
      stSending: '💬 Abriendo el menú de compartir…', stShared: '💌 ¡Menú de compartir abierto! Elige a quién enviarla.',
      stCantOpenShare: 'No se pudo abrir el menú de compartir. Enlace copiado: pégalo en un chat.',
      stShareFail: 'No se pudo compartir. Enlace copiado.', stCopied: '¡Enlace copiado!',
      shareFileTitle: '{name} — tarjeta de Oddling'
    }
  };
  // 🌍 20261231bs~bv: 지금 페이지 언어의 사전 + 도착 언어(/card/) 코드 매핑 (jp→ja · cn→zh · en→en · es→es · ko=생략)
  function pg() { return PG[nyNormLang(nyLang)] || PG.ko; }
  function decoLangCode() { var l = nyNormLang(nyLang); return l === 'jp' ? 'ja' : l === 'cn' ? 'zh' : l === 'en' ? 'en' : l === 'es' ? 'es' : ''; }   // 🌍 20261231bv: es→es
  function shareUrl() { var l = nyNormLang(nyLang); return SHARE_URL + (l === 'ko' ? '' : '?lang=' + l); }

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
  function displayFont(lang) {
    if (lang === 'en' || lang === 'es') return FONT_EN;   // 🌍 20261231bv: 스페인어도 라틴 글꼴 스택
    if (lang === 'jp') return FONT_JP;
    if (lang === 'cn') return FONT_CN;
    return FONT;
  }
  // 한글(ko)은 기존 그대로 Jua · 그 외 언어는 굵게(800) 시스템 글꼴
  function fontStr(fs, lang) {
    lang = nyNormLang(lang || 'ko');
    if (lang === 'ko') return fs + 'px ' + FONT;
    return '800 ' + fs + 'px ' + displayFont(lang);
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
  function cover(ctx, img, dx, dy, dw, dh) {
    var iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return false;
    var s = Math.max(dw / iw, dh / ih);
    var sw = dw / s, sh = dh / s;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, dx, dy, dw, dh);
    return true;
  }

  // 리본 레이아웃 — 글씨가 길면 글씨를 줄이고, 그래도 넘치면 칩 밖으로 안 나가게 맞춘다
  function layoutRibbon(ctx, msg, lang) {
    lang = nyNormLang(lang || 'ko');
    var lines = String(msg || '').replace(/\r/g, '').split('\n').filter(function (s) { return s.trim() !== ''; });
    if (!lines.length) return null;
    if (lines.length > 2) lines = lines.slice(0, 2);
    var fs = lines.length === 1 ? 58 : 50;
    var MAXW = 780;
    ctx.save();
    ctx.font = fontStr(fs, lang);
    var tw = 0, i;
    for (i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    if (tw > MAXW) {
      fs = Math.max(24, Math.floor(fs * MAXW / tw));
      ctx.font = fontStr(fs, lang);
      tw = 0;
      for (i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    }
    ctx.restore();
    var n = lines.length;
    var lineH = n === 1 ? 0 : Math.round(fs * 1.18);
    var h = n === 1 ? Math.round(fs * 1.2 + 30) : Math.round(lineH + fs * 0.92 + 30);
    var w = Math.min(900, Math.round(tw + 92));
    var top = RIBBON_BOTTOM - h;
    return { lines: lines, n: n, fs: fs, tw: tw, lineH: lineH, w: w, h: h, top: top, cy: top + h / 2, cx: STAGE_W / 2, lang: lang };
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
    ctx.font = fontStr(L.fs, L.lang);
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
  function layoutName(ctx, name, lang) {
    lang = nyNormLang(lang || 'ko');
    var nm = String(name || '').replace(/\s+/g, ' ').trim();
    if (!nm) return null;
    var PADX = 24, MAXW = 600, text = 'To. ' + nm, fs = 40, tw = 0;
    ctx.save();
    while (fs > 22) {
      ctx.font = fontStr(fs, lang);
      tw = ctx.measureText(text).width;
      if (tw + PADX * 2 <= MAXW) break;
      fs -= 2;
    }
    ctx.font = fontStr(fs, lang);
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
    return { text: text, fs: fs, x: x, y: y, w: w, h: h, padx: PADX, tw: tw, cy: y + h / 2, lang: lang };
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
    ctx.font = fontStr(NL.fs, NL.lang);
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

  function drawScene(ctx, W, H, tpl, name, stamp, lang) {
    lang = nyNormLang(lang || nyLang);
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
    var RL = layoutRibbon(ctx, tplMsgFor(tpl, lang), lang);
    var gy = RL ? Math.min(560, RL.top - 12) : 560;

    // 4) 캐릭터
    for (var i = 0; i < tpl.chars.length; i++) drawChar(ctx, tpl.chars[i], gy);

    // 5) 리본 → 이름표 → (내보내기만) 꼬리표
    if (RL) drawRibbon(ctx, RL);
    var NL = layoutName(ctx, name, lang);
    drawNamePlate(ctx, NL);
    if (stamp) drawStamp(ctx);

    ctx.restore();

    lastDraw = { tpl: tpl.id, lang: lang, msg: tplMsgFor(tpl, lang), ribbon: RL, name: NL, gy: gy, w: W, h: H };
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
    var lang = nyNormLang(nyLang), t = pg();
    drawScene(sctx, stage.width, stage.height, tpl, state.name, false, lang);
    var nm = state.name.trim();
    var tn = tplNameFor(tpl, lang), msg = tplMsgFor(tpl, lang).replace(/\n/g, ' ');
    var line = (nm ? t.stageAriaTo.replace('{to}', nm) : t.stageAriaSelf).replace('{name}', tn);
    stage.setAttribute('aria-label', line.replace('{msg}', msg));
  }

  var gridToken = 0;
  // 🌍 20261231bs: 한글이 아닐 때는 정적 썸네일(한글 리본) 대신 그 언어 문구로 캔버스에 그려 썸네일을 만든다 (0원)
  function localizeThumb(tpl, img, token) {
    function paint() {
      if (token !== gridToken) return;
      try {
        var c = document.createElement('canvas');
        c.width = 480; c.height = 360;
        var prevDraw = lastDraw;   // 썸네일 그리기가 무대 미리보기 lastDraw 를 덮지 않게
        drawScene(c.getContext('2d'), 480, 360, tpl, '', false, nyNormLang(nyLang));
        lastDraw = prevDraw;
        img.src = c.toDataURL('image/jpeg', 0.86);
      } catch (e) { /* noop */ }
    }
    var allReady = tplSrcs(tpl).every(function (s) { return !!readyImg(s); });
    if (allReady) { paint(); return; }
    loadTpl(tpl).then(paint);
  }
  function renderGrid() {
    var lang = nyNormLang(nyLang);
    var token = ++gridToken;
    var list = TEMPLATES.filter(function (t) { return t.cat === state.cat; });
    gridEl.innerHTML = '';
    list.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'tpl' + (t.id === state.tplId ? ' is-on' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', t.id === state.tplId ? 'true' : 'false');
      b.setAttribute('aria-label', tplNameFor(t, lang) + ' — ' + tplMsgFor(t, lang).replace(/\n/g, ' '));
      b.dataset.id = t.id;
      var wrap = document.createElement('span');
      wrap.className = 'tpl-thumbwrap';
      var img = document.createElement('img');
      img.className = 'tpl-thumb';
      img.width = 480; img.height = 360;
      img.loading = 'lazy'; img.decoding = 'async';
      img.alt = '';
      if (lang === 'ko') img.src = 'thumbs/' + t.id + '.webp?v=' + V;
      else localizeThumb(t, img, token);
      var ck = document.createElement('span');
      ck.className = 'tpl-check';
      ck.setAttribute('aria-hidden', 'true');
      ck.textContent = '✓';
      wrap.appendChild(img);
      wrap.appendChild(ck);
      var nm = document.createElement('span');
      nm.className = 'tpl-name';
      nm.textContent = tplNameFor(t, lang);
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
  // 5-B. ✏️ 꾸미기 → /card/ 4버튼 놀이판 (20261230ay · 이름칸 위 버튼 20261230az · 0원)
  //   고른 카드(캐릭터·배경·문구)를 그대로 들고
  //   20270102: 꾸미기 링크 4곳 모두 새 캐릭터 놀이판(../)으로 통일 — 한국어는 놀이판이 읽는 ?char=·?bg=·?msg= 만 싣는다 (from=easy 생략)
  //   ?lang=en|es|ja|zh 는 /card/ index.html 이 5개국어 전체 편집기 full/ 로 넘기고 그 편집기가 from=easy&… 를 읽으므로,
  //   언어 체인에선 예전 파라미터(from=easy·left·to·tpl…)를 그대로 유지한다
  // ============================================================
  var CARD_CHAR = { hongmi: 'hongmi', rex: 'rex', boya: 'boya7', geumbok: 'geumbok', bokdwaji: 'bokdwaji',
    chonky: 'chonky', naeiljjin: 'naeiljjin', pista: 'pista', mashu: 'mashu', tiger: 'tiger', panda: 'panda', babyember: 'babyember' };
  var CARD_BG = { felt_hanok: 'felthanok', felt_snowvillage: 'feltsnow', felt_cafe: 'feltcafe',
    wool_meadow: 'woolmeadow', wool_pine: 'woolpine', wool_train: 'wooltrain', wool_cloud: 'woolcloud', wool_beach: 'woolbeach', wool_bakery: 'woolbakery' };
  function cardCharOf(k) { return CARD_CHAR[String(k || '').split('_')[0]] || ''; }
  function cardBgOf(bg) { var raw = String(bg || '').replace(/^bg_/, ''); return CARD_BG[raw] || raw; }
  function decoHref() {
    var tpl = byId(state.tplId);
    var lc = decoLangCode();   // 🌍 20261231bs: jp→ja · cn→zh · en→en · ko=생략 (/card/app.js applyLang 이 ?lang= 를 읽는다)
    if (!tpl) return '../' + (lc ? '?lang=' + lc : '');
    var keys = tpl.chars.map(function (c) { return cardCharOf(c.k); }).filter(function (k) { return !!k; });
    var msg = String(tplMsg(tpl) || '').trim();   // 🌍 20261231bs: 지금 고른 언어의 리본 문구를 그대로 /card/ 로
    if (lc) {
      var qf = ['from=easy'];
      if (keys[0]) qf.push('char=' + encodeURIComponent(keys[0]));
      if (keys[1] && keys[1] !== keys[0]) qf.push('left=' + encodeURIComponent(keys[1]));
      qf.push('bg=' + encodeURIComponent(cardBgOf(tpl.bg)));
      var nm = String(state.name || '').trim();
      if (nm) qf.push('to=' + encodeURIComponent(nm));
      if (msg) qf.push('msg=' + encodeURIComponent(msg));
      qf.push('tpl=' + encodeURIComponent(tpl.id));
      qf.push('lang=' + encodeURIComponent(lc));
      return '../?' + qf.join('&');
    }
    var q = [];
    if (keys[0]) q.push('char=' + encodeURIComponent(keys[0]));
    q.push('bg=' + encodeURIComponent(cardBgOf(tpl.bg)));
    if (msg) q.push('msg=' + encodeURIComponent(msg));
    return '../' + (q.length ? '?' + q.join('&') : '');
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
    var pt = pg();
    pmGuide.textContent = inApp ? pt.pmGuideTap : (downloaded ? pt.pmGuideSaved : pt.pmGuideTap);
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
      if (!blob) { setStatus(pg().stFailMake, true); return; }
      if (isInAppBrowser()) { openPhotoModal(dataUrl, true, false); return; }
      if (isMobile()) {
        var ok = false;
        if (!isIOS()) ok = triggerDownload(blob, exportFileName());
        openPhotoModal(dataUrl, false, ok);
        return;
      }
      if (triggerDownload(blob, exportFileName())) setStatus(pg().stSavedPc);
      else setStatus(pg().stFailSave, true);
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
    return copyText(shareUrl()).then(function () {
      setStatus(msg || pg().stLinkCopied);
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
    if (nyNormLang(nyLang) !== 'ko') return;   // 🌍 20261231bs: 한글일 때만 카카오 SDK 예열 (EN·JP·CN 은 OS 공유 시트)
    kakaoWanted = true;
    setTimeout(function () { loadKakaoSdk(); }, 60);
  }

  function shareTemplate(imageUrl, w, h) {
    var tpl = byId(state.tplId) || TEMPLATES[0];
    var nm = state.name.trim(), pt = pg(), url = shareUrl();
    var title = nm ? pt.shareTitleTo.replace('{to}', nm) : pt.shareTitle;
    var desc = tplMsg(tpl).replace(/\n/g, ' ');
    var link = { mobileWebUrl: url, webUrl: url };
    return {
      objectType: 'feed',
      content: { title: title, description: desc, imageUrl: imageUrl, imageWidth: w, imageHeight: h, link: link },
      buttons: [{ title: pt.shareBtn, link: link }]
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
  // 🌍 20261231bs~bv: EN·ES·JP·CN — 카카오 대신 OS 공유 시트(카드 이미지 파일 → 안 되면 링크) · 실패 시 링크 복사
  function onShareSheetClick() {
    if (kakaoBusy) return;
    var pt = pg(), btn = $('btn-kakao'), nm = state.name.trim();
    var tpl = byId(state.tplId) || TEMPLATES[0];
    var title = nm ? pt.shareTitleTo.replace('{to}', nm) : pt.shareTitle;
    var desc = tplMsg(tpl).replace(/\n/g, ' ');
    var url = shareUrl();
    function copyFallback(warn) {
      copyText(url).then(function () { setStatus(warn ? pt.stCantOpenShare : pt.stLinkCopied, !!warn); });
    }
    if (typeof navigator.share !== 'function') { copyFallback(false); return; }
    kakaoBusy = true; btn.disabled = true;
    setStatus(pt.stSending);
    function done() { kakaoBusy = false; btn.disabled = false; }
    exportBlob().then(function (blob) {
      var file = null;
      try { if (blob) file = new File([blob], exportFileName(), { type: 'image/jpeg' }); } catch (e0) { file = null; }
      var data;
      try {
        if (file && navigator.canShare && navigator.canShare({ files: [file] })) data = { files: [file], title: title, text: title + '\n' + desc };
        else data = { title: title, text: title + '\n' + desc + '\n' + url };
        var p = navigator.share(data);
        if (p && typeof p.then === 'function') {
          p.then(function () { done(); setStatus(pt.stShared); }, function (err) {
            done();
            if (err && err.name === 'AbortError') { setStatus(''); return; }
            copyFallback(true);
          });
        } else { done(); setStatus(pt.stShared); }
      } catch (e1) { done(); copyFallback(true); }
    }).catch(function () { done(); copyFallback(true); });
  }
  function onSharePick() {
    if (nyNormLang(nyLang) === 'ko') { onKakaoClick(); return; }
    onShareSheetClick();
  }
  $('btn-kakao').addEventListener('click', onSharePick);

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
    var p = addPlatform(), pt = pg();
    var chromeBtn = $('add-chrome'), manual = $('add-manual'), safe = $('add-safe'), sub = $('add-sub');
    var steps;
    if (p === 'kakao') {
      sub.textContent = pt.addSubKakao;
      chromeBtn.hidden = false; manual.hidden = true;
      steps = pt.stepsKakao;
    } else if (p === 'ios') {
      sub.textContent = pt.addSub3;
      chromeBtn.hidden = true; manual.hidden = true;
      steps = pt.stepsIos;
    } else {
      sub.textContent = pt.addSub3;
      chromeBtn.hidden = true; manual.hidden = true;
      steps = pt.stepsOther;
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
  // 8-B. 🎬 2027 새해 인사 영상 6편 (보슬이 · 로지 · 통실이 + 💰금복이 돈벼락 · 로지 돈벼락 · 통실이 돈벼락) — 20261231br (3×2 대칭 배치 · [한글 | EN | 日本語 | 中文] 4개국어 토글 · 0원)
  //   · 맨 위 hero 썸네일 탭 → 오버레이 플레이어 (preload="none" · 열 때만 로드 · 음소거 토글)
  //   · 카톡 1탭: Kakao.Share.sendDefault (선택한 캐릭터 썸네일 + ?v= 딥링크)
  //   · 저장: Android Web Share(파일) 우선 → <a download> 폴백 · 카톡 인앱은 크롬 열기 안내 한 줄
  //   · ?v=bosul|rozy|tongsil|geumbok|rozy_gold|tongsil_gold 딥링크로 들어오면 그 영상이 바로 열려 재생 + 저장
  //   · 🌍 20261231br~bv: 4개국어(ko·en·jp·cn) — EN 돈벼락 3총사 = 영문 영상 / JP 금복이 = 일본어 영상 / CN 통실이 = 중국어 영상 · 🇪🇸 20261231bv: ES = EN 영상 그대로 + 스페인어 UI
  //   · JP·CN 에서 원어 영상이 없는 나머지 편은 영문 영상·썸네일 + 일본어·중국어 UI 라벨 · 🎯 20261231bv: 5개 언어 모두 같은 순서·같은 3×2 크기(대표 카드 강조 없음)
  // ============================================================
  var NY_BASE = 'https://oddlingclub.com/card/easy/';
  // 🌍 20261231br: 한글(ko) · English(en) · 日本語(jp) · 中文(cn) 네 벌 — 이름·한 줄 소개·영상·썸네일·포스터·저장 파일명
  var NY = {
    bosul: { id: 'bosul', w: 720, h: 1280,
      ko: { name: '보슬이', sub: '에취! 재채기 + 새해 인사', video: 'ny/bosul_2027.mp4', thumb: 'ny/bosul_2027_thumb.webp?v=' + V, photo: 'ny/bosul_2027.jpg', file: '보슬이_2027_새해인사.mp4', photoFile: '보슬이_2027_새해인사_사진.jpg' },
      en: { name: 'Bosul', sub: 'Achoo! Sneeze + New Year hello', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: 'Bosul_2027_Happy_New_Year.mp4', photoFile: 'Bosul_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'ボスル', sub: 'くしゃみ＋新年のごあいさつ', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: 'ボスル_2027_新年あいさつ.mp4', photoFile: 'ボスル_2027_新年あいさつ_写真.jpg' },
      cn: { name: '波苏', sub: '打喷嚏＋新年问候', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: '波苏_2027_新年问候.mp4', photoFile: '波苏_2027_新年问候_图片.jpg' },
      es: { name: 'Bosul', sub: '¡Achís! + saludo de Año Nuevo', video: 'ny/bosul_2027_en.mp4', thumb: 'ny/bosul_2027_en_thumb.webp?v=' + V, photo: 'ny/bosul_2027_en.jpg', file: 'Bosul_2027_Feliz_Ano_Nuevo.mp4', photoFile: 'Bosul_2027_Feliz_Ano_Nuevo_foto.jpg' } },
    rozy: { id: 'rozy', w: 720, h: 1280,
      ko: { name: '로지', sub: '윙크 + 새해 인사', video: 'ny/rozy_2027.mp4', thumb: 'ny/rozy_2027_thumb.webp?v=' + V, photo: 'ny/rozy_2027.jpg', file: '로지_2027_새해인사.mp4', photoFile: '로지_2027_새해인사_사진.jpg' },
      en: { name: 'Rozy', sub: 'Wink + New Year hello', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: 'Rozy_2027_Happy_New_Year.mp4', photoFile: 'Rozy_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'ロージー', sub: 'ウインク＋新年のごあいさつ', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: 'ロージー_2027_新年あいさつ.mp4', photoFile: 'ロージー_2027_新年あいさつ_写真.jpg' },
      cn: { name: '罗西', sub: '眨眼＋新年问候', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: '罗西_2027_新年问候.mp4', photoFile: '罗西_2027_新年问候_图片.jpg' },
      es: { name: 'Rozy', sub: 'Guiño + saludo de Año Nuevo', video: 'ny/rozy_2027_en.mp4', thumb: 'ny/rozy_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_2027_en.jpg', file: 'Rozy_2027_Feliz_Ano_Nuevo.mp4', photoFile: 'Rozy_2027_Feliz_Ano_Nuevo_foto.jpg' } },
    tongsil: { id: 'tongsil', w: 720, h: 1280,
      ko: { name: '통실이', sub: '폴짝! 새해 인사', video: 'ny/tongsil_2027.mp4', thumb: 'ny/tongsil_2027_thumb.webp?v=' + V, photo: 'ny/tongsil_2027.jpg', file: '통실이_2027_새해인사.mp4', photoFile: '통실이_2027_새해인사_사진.jpg' },
      en: { name: 'Tongsil', sub: 'Hop! New Year hello', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: 'Tongsil_2027_Happy_New_Year.mp4', photoFile: 'Tongsil_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'トンシル', sub: 'ぴょん！新年のごあいさつ', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: 'トンシル_2027_新年あいさつ.mp4', photoFile: 'トンシル_2027_新年あいさつ_写真.jpg' },
      cn: { name: '通实', sub: '蹦蹦！新年问候', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: '通实_2027_新年问候.mp4', photoFile: '通实_2027_新年问候_图片.jpg' },
      es: { name: 'Tongsil', sub: '¡Salto! + saludo de Año Nuevo', video: 'ny/tongsil_2027_en.mp4', thumb: 'ny/tongsil_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_2027_en.jpg', file: 'Tongsil_2027_Feliz_Ano_Nuevo.mp4', photoFile: 'Tongsil_2027_Feliz_Ano_Nuevo_foto.jpg' } },
    // 💰 20261231bn~bq: 돈벼락 3편 — 카톡본 540×960 · 10s · EN = 영문 영상 / JP 금복이 = 일본어 영상 / CN 통실이 = 중국어 영상
    geumbok: { id: 'geumbok', w: 720, h: 1280,
      ko: { name: '금복이 돈벼락', sub: '대박! 복고양이 돈비', video: 'ny/geumbok_2027.mp4', thumb: 'ny/geumbok_2027_thumb.webp?v=' + V, photo: 'ny/geumbok_2027.jpg', file: '금복이_돈벼락_2027.mp4', photoFile: '금복이_돈벼락_2027_사진.jpg' },
      en: { name: 'Geumbok Gold', sub: 'Lucky cat gold rain', video: 'ny/geumbok_2027_en.mp4', thumb: 'ny/geumbok_2027_en_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_en.jpg', file: 'Geumbok_Gold_2027_Happy_New_Year.mp4', photoFile: 'Geumbok_Gold_2027_Happy_New_Year_photo.jpg' },
      jp: { name: '金運 招き猫', sub: '2027年 大吉！ 金運アップ', video: 'ny/geumbok_2027_jp.mp4', thumb: 'ny/geumbok_2027_jp_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_jp.jpg', file: '金運アップ_招き猫_2027.mp4', photoFile: '金運アップ_招き猫_2027_写真.jpg' },
      cn: { name: '招财猫 金运', sub: '2027 大吉！ 招财猫送财', video: 'ny/geumbok_2027_en.mp4', thumb: 'ny/geumbok_2027_en_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_en.jpg', file: '招财猫_金运_2027.mp4', photoFile: '招财猫_金运_2027_图片.jpg' },
      es: { name: 'Geumbok Gold', sub: '¡Lluvia de oro del gato!', video: 'ny/geumbok_2027_en.mp4', thumb: 'ny/geumbok_2027_en_thumb.webp?v=' + V, photo: 'ny/geumbok_2027_en.jpg', file: 'Geumbok_Gold_2027_Feliz_Ano_Nuevo.mp4', photoFile: 'Geumbok_Gold_2027_Feliz_Ano_Nuevo_foto.jpg' } },
    // 💰 20261231bo: 로지 돈벼락 — 아랫줄 정중앙 센터 · 카톡본 540×960 · 10s · EN = 영문 영상 (v2 깔깔 웃음)
    rozy_gold: { id: 'rozy_gold', w: 720, h: 1280,
      ko: { name: '로지 돈벼락', sub: '2027 붉은 양띠 대박!', video: 'ny/rozy_gold_2027.mp4?v=' + V, thumb: 'ny/rozy_gold_2027_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027.jpg', file: '로지_돈벼락_2027.mp4', photoFile: '로지_돈벼락_2027_사진.jpg' },
      en: { name: 'Rozy Gold', sub: '2027 Red Sheep luck!', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: 'Rozy_Gold_2027_Happy_New_Year.mp4', photoFile: 'Rozy_Gold_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'ロージー 金運', sub: '2027 ひつじ年 大吉！', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: 'ロージー_金運_2027.mp4', photoFile: 'ロージー_金運_2027_写真.jpg' },
      cn: { name: '罗西 金运', sub: '2027 红羊年 大吉！', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: '罗西_金运_2027.mp4', photoFile: '罗西_金运_2027_图片.jpg' },
      es: { name: 'Rozy Gold', sub: '¡Suerte en 2027, cabra roja!', video: 'ny/rozy_gold_2027_en.mp4', thumb: 'ny/rozy_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/rozy_gold_2027_en.jpg', file: 'Rozy_Gold_2027_Feliz_Ano_Nuevo.mp4', photoFile: 'Rozy_Gold_2027_Feliz_Ano_Nuevo_foto.jpg' } },
    tongsil_gold: { id: 'tongsil_gold', w: 720, h: 1280,
      ko: { name: '통실이 돈벼락', sub: '대박! 통실이 돈벼락', video: 'ny/tongsil_gold_2027.mp4', thumb: 'ny/tongsil_gold_2027_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027.jpg', file: '통실이_돈벼락_2027.mp4', photoFile: '통실이_돈벼락_2027_사진.jpg' },
      en: { name: 'Tongsil Gold', sub: 'Lucky pig gold rain', video: 'ny/tongsil_gold_2027_en.mp4', thumb: 'ny/tongsil_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_en.jpg', file: 'Tongsil_Gold_2027_Happy_New_Year.mp4', photoFile: 'Tongsil_Gold_2027_Happy_New_Year_photo.jpg' },
      jp: { name: 'トンシル 金運', sub: '2027年 大吉！ 福ぶたの金運', video: 'ny/tongsil_gold_2027_en.mp4', thumb: 'ny/tongsil_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_en.jpg', file: 'トンシル_金運_2027.mp4', photoFile: 'トンシル_金運_2027_写真.jpg' },
      cn: { name: '恭喜发财！ 金猪', sub: '2027 暴富！ 金猪送财', video: 'ny/tongsil_gold_2027_cn.mp4', thumb: 'ny/tongsil_gold_2027_cn_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_cn.jpg', file: '恭喜发财_金猪_2027.mp4', photoFile: '恭喜发财_金猪_2027_图片.jpg' },
      es: { name: 'Tongsil Gold', sub: '¡Lluvia de oro del cerdito!', video: 'ny/tongsil_gold_2027_en.mp4', thumb: 'ny/tongsil_gold_2027_en_thumb.webp?v=' + V, photo: 'ny/tongsil_gold_2027_en.jpg', file: 'Tongsil_Gold_2027_Feliz_Ano_Nuevo.mp4', photoFile: 'Tongsil_Gold_2027_Feliz_Ano_Nuevo_foto.jpg' } }
  };
  var NY_ORDER = ['bosul', 'rozy', 'tongsil', 'geumbok', 'rozy_gold', 'tongsil_gold'];
  // 🎯 20261231bv (사장님 UX 고정): 언어를 바꿔도 동영상 카드 사각형의 순서·크기·높이가 0px 도 바뀌지 않는다.
  //   → 5개 언어 모두 같은 순서(3×2 균등 6장) · 대표 1편 강조(is-focus/is-feat) 없음
  var NY_ORDERS = {
    ko: NY_ORDER,
    en: NY_ORDER,
    es: NY_ORDER,
    jp: NY_ORDER,
    cn: NY_ORDER
  };
  var NY_FEAT = {};
  // 🌍 20261231bl: 히어로 배지·카드·플레이어·저장·공유 문구 — 한글 / English 2벌
  var NY_S = {
    ko: {
      heroAria: '2027 새해 인사 영상 — 보슬이, 로지, 통실이, 금복이 돈벼락, 로지 돈벼락, 통실이 돈벼락',
      badge: '2027 새해 인사 영상 (카톡 1탭 공유)',
      trioAria: '새해 인사 영상 고르기',
      langAria: '언어 선택 — 한글 / EN / ES / 日本語 / 中文',
      cardAria_bosul: '보슬이 — 에취! 재채기 + 새해 인사 영상 보내기',
      cardAria_rozy: '로지 — 윙크 + 새해 인사 영상 보내기',
      cardAria_tongsil: '통실이 — 폴짝! 새해 인사 영상 보내기',
      cardAria_geumbok: '금복이 돈벼락 — 대박! 복고양이 돈비 영상 보내기',
      cardAria_rozy_gold: '로지 돈벼락 — 2027 붉은 양띠 대박! 영상 보내기',
      cardAria_tongsil_gold: '통실이 돈벼락 — 대박! 통실이 돈벼락 영상 보내기',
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
      langAria: 'Language — 한글 / EN / ES / 日本語 / 中文',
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
    // 🇯🇵 20261231br: 日本語 — 금복이 돈벼락(일본어 영상)을 맨 앞·크게, 나머지 편은 영문 영상 + 일본어 UI, 공유는 OS 공유 시트(LINE 등)
    jp: {
      heroAria: '2027 新年あいさつ動画 — 金運アップ！ 招き猫、ボスル、ロージー、トンシル、ロージー 金運、トンシル 金運',
      badge: '2027 新年あいさつ動画（1タップで送る）',
      trioAria: '新年あいさつ動画を選ぶ',
      langAria: '言語を選ぶ — 한글 / EN / ES / 日本語 / 中文',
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
    // 🇨🇳 20261231br: 中文(간체) — 통실이 돈벼락(중국어 영상)을 맨 앞·크게, 나머지 편은 영문 영상 + 중국어 UI, 공유는 OS 공유 시트(微信 등)
    cn: {
      heroAria: '2027 新年祝福视频 — 恭喜发财！ 金猪、波苏、罗西、通实、招财猫 金运、罗西 金运',
      badge: '2027 新年祝福视频（一键分享）',
      trioAria: '选择新年祝福视频',
      langAria: '选择语言 — 한글 / EN / ES / 日本語 / 中文',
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
    },
    // 🇪🇸 20261231bv: Español — EN 영상·썸네일·포스터 그대로 재생, 제목·부제·플레이어·공유 문구만 스페인어 (OS 공유 시트)
    es: {
      heroAria: 'Vídeos de felicitación de 2027 — Bosul, Rozy, Tongsil, Geumbok Gold, Rozy Gold, Tongsil Gold',
      badge: 'Vídeos de Año Nuevo 2027 (compartir en 1 toque)',
      trioAria: 'Elige un vídeo de Año Nuevo',
      langAria: 'Idioma — 한글 / EN / ES / 日本語 / 中文',
      cardAria_bosul: 'Bosul — ¡Achís! Estornudo + vídeo de Año Nuevo',
      cardAria_rozy: 'Rozy — Guiño + vídeo de Año Nuevo',
      cardAria_tongsil: 'Tongsil — ¡Salto! Vídeo de Año Nuevo',
      cardAria_geumbok: 'Geumbok Gold — Lluvia de oro del gato de la suerte',
      cardAria_rozy_gold: 'Rozy Gold — ¡Suerte para el año de la cabra roja 2027!',
      cardAria_tongsil_gold: 'Tongsil Gold — Lluvia de oro del cerdito de la suerte',
      alt_bosul: 'Bosul — felicitación de Año Nuevo 2027', alt_rozy: 'Rozy — felicitación de Año Nuevo 2027', alt_tongsil: 'Tongsil — felicitación de Año Nuevo 2027',
      alt_geumbok: 'Geumbok Gold — lluvia de oro 2027', alt_rozy_gold: 'Rozy Gold — lluvia de oro 2027', alt_tongsil_gold: 'Tongsil Gold — lluvia de oro 2027',
      videoAria: 'Vídeo de felicitación de Año Nuevo 2027',
      closeAria: 'Cerrar vídeo', play: 'Reproducir', pause: 'Pausa',
      muted: '🔇 Sin sonido', sound: '🔊 Sonido', mute: 'Silenciar', unmute: 'Activar sonido',
      kakao: '📤 Compartir', save: '📥 Guardar vídeo', photo: '🖼️ Guardar tarjeta',
      note: 'Dentro de KakaoTalk a veces no se guarda.', chrome: '🌐 Abrir en Chrome para guardar',
      prepVideo: '📥 Preparando el vídeo…', prepPhoto: '📥 Preparando la tarjeta…',
      doneVideo: '📥 ¡Vídeo guardado!', donePhoto: '🖼️ ¡Tarjeta guardada!',
      failVideo: 'No se pudo guardar el vídeo. Intenta mantener pulsado para guardar.', failPhoto: 'No se pudo guardar la tarjeta. Intenta mantener pulsado para guardar.',
      shareSheet: '¡Elige KakaoTalk o Guardar en el menú de compartir!',
      shareFileTitle: '{name} — Feliz Año Nuevo 2027',
      sharing: '💬 Abriendo el menú de compartir…', shared: '💌 ¡Menú de compartir abierto! Elige a quién enviarlo.',
      popupBlocked: 'Ventana bloqueada. Permite las ventanas emergentes y pulsa otra vez.',
      linkCopied: 'No se pudo abrir. Enlace copiado: pégalo en un chat para enviarlo.',
      videoFail: 'No se pudo cargar el vídeo. Pulsa otra vez en un momento.',
      shareTitle: 'Felicitación de Año Nuevo 2027 de {name} 🎬', shareDesc: '{sub} — ¡toca para verlo al instante!', shareBtn: '🎬 Ver vídeo'
    }
  };
  var nyLang = 'ko';
  // 🌍 20261231br~bv: ?lang=en|es|jp|cn|ja|zh → ko·en·es·jp·cn 5개국어 (그 외 값은 한글)
  function nyNormLang(l) {
    l = String(l || '').toLowerCase();
    if (l === 'en') return 'en';
    if (l === 'es') return 'es';   // 🌍 20261231bv: Español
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
  /* 20270102j — 🌐 세 페이지 통일 헤더 언어 선택기(5개) */
  var ocLangPick = $('lang-pick'), ocLangBtn = $('lang-btn'), ocLangMenu = $('lang-menu'), ocLangCode = $('lang-code');
  var NY_CODE = { ko: 'KO', en: 'EN', es: 'ES', jp: 'JA', cn: 'ZH' };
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
      if (nyLang !== 'ko') u.searchParams.set('lang', nyLang);   // 🌍 20261231br: 연 언어(EN·JP·CN)를 공유·새로고침에도 유지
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

  // 🌍 20261231br: 공유 딥링크 — en·jp·cn 은 ?v=bosul&lang=en|jp|cn (받는 사람도 그 언어로 바로 열림)
  function nyShareLink(c, lang) {
    var l = nyNormLang(lang || nyLang);
    var lc = ({ jp: 'ja', cn: 'zh' })[l] || l;   /* 20270102j — 헤더와 같은 ja·zh 코드 (nyLang jp/cn → ja/zh) */
    return NY_BASE + '?v=' + c.id + (l === 'ko' ? '' : '&lang=' + lc);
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
    // 🇯🇵🇨🇳 20261231br · 🇪🇸 20261231bv: JP·CN·ES 은 카카오 대신 OS 공유 시트(LINE·WeChat·WhatsApp 등)로 제목·링크 전송 → 안 되면 링크 복사
    if (nyLang === 'jp' || nyLang === 'cn' || nyLang === 'es') {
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

  // 🌍 20261231br: 한글 ↔ EN ↔ 日本語 ↔ 中文 즉시 전환 — 히어로 카드(썸네일·이름·소개·aria) + 플레이어 문구·버튼
  //   · 카드 순서(JP=금복이 / CN=통실이 맨 앞) + 대표 카드 크게(.is-feat · .ny-trio.is-focus)
  function nyApplyLang() {
    var t = nyT();
    if (nyHero) {
      nyHero.classList.toggle('is-en', nyLang === 'en');
      nyHero.classList.toggle('is-es', nyLang === 'es');   // 🌍 20261231bv: Español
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
    /* 20270102j — 🌐 통일 헤더 언어 선택기 표시: 지금 언어 코드(KO·EN·ES·JA·ZH) + 체크 표시 */
    var lb = ocLangMenu ? ocLangMenu.querySelectorAll('.lang-opt') : [];
    for (var j = 0; j < lb.length; j++) {
      var onCode = (lb[j].getAttribute('data-lang') || '') === ({ ko: 'ko', en: 'en', es: 'es', jp: 'ja', cn: 'zh' })[nyLang];
      lb[j].setAttribute('aria-checked', onCode ? 'true' : 'false');
    }
    if (ocLangCode) ocLangCode.textContent = NY_CODE[nyLang] || 'KO';
    if (ocLangBtn) ocLangBtn.setAttribute('aria-label', t.langAria + ' · ' + NY_CODE[nyLang]);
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
    applyPageLang();   // 🌍 20261231bs: 아래 카드 생성기 영역도 같은 언어로 즉시 전환
    if (opts.silent) return;
    try {
      var u = new URL(location.href);
      /* 20270102j — 주소창 언어 코드를 헤더와 같은 ja·zh 로 (en·es 그대로 · ko 생략) — 들어올 때는 ja|zh|jp|cn 모두 인식 */
      var ucode = ({ jp: 'ja', cn: 'zh' })[nyLang] || nyLang;
      if (nyLang !== 'ko') u.searchParams.set('lang', ucode); else u.searchParams.delete('lang');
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
    applyPageLang();
  }

  /* 20270102j — 🌐 통일 헤더 언어 선택기: 알약 탭 → 메뉴 열림 · 언어 탭 → nySetLang (ko·en·es·jp·cn) */
  var OC_TO_NY = { ko: 'ko', en: 'en', es: 'es', ja: 'jp', zh: 'cn' };
  function ocOpenLangMenu(o) { if (!ocLangMenu || !ocLangBtn) return; ocLangMenu.hidden = !o; ocLangBtn.setAttribute('aria-expanded', o ? 'true' : 'false'); }
  if (ocLangBtn && ocLangMenu) {
    ocLangBtn.addEventListener('click', function (e) { e.stopPropagation(); ocOpenLangMenu(ocLangMenu.hidden); });
    var ocOpts = ocLangMenu.querySelectorAll('.lang-opt');
    for (var oci = 0; oci < ocOpts.length; oci++) ocOpts[oci].addEventListener('click', function (e) {
      e.stopPropagation();
      var l = OC_TO_NY[this.getAttribute('data-lang')] || 'ko';
      ocOpenLangMenu(false); ocLangBtn.focus();
      if (l !== nyLang) nySetLang(l);
    });
    document.addEventListener('click', function (e) { if (!ocLangMenu.hidden && ocLangPick && !ocLangPick.contains(e.target)) ocOpenLangMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ocLangMenu.hidden) { ocOpenLangMenu(false); ocLangBtn.focus(); } });
  }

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

  // 🌍 20261231bs~bv: /card/easy/ 페이지 전체 5개국어 적용 — 상단 바 · 타이틀 · 5칩 · 20장 · 입력칸 · 버튼 · 안내 시트 · 하단 링크
  function applyPageLang() {
    var lang = nyNormLang(nyLang), t = PG[lang] || PG.ko;
    var d = document.documentElement;
    var hl = lang === 'jp' ? 'ja' : lang === 'cn' ? 'zh' : lang;
    d.setAttribute('lang', hl);
    d.className = (d.className || '').replace(/\blang-(ko|en|es|jp|cn)\b/g, '').replace(/\s+/g, ' ').trim();
    d.classList.add('lang-' + lang);
    document.title = t.title;
    var bh = document.querySelector('.brand-home'); if (bh) bh.textContent = t.home;
    var brand = document.querySelector('.topbar .brand'); if (brand) { brand.setAttribute('aria-label', t.brandAria); brand.setAttribute('href', hl === 'ko' ? '../../' : '../../?lang=' + hl); }   // ⚡ 20261231bu: ← 홈 버튼에도 지금 언어(?lang=en|ja|zh · ko 생략) — 홈까지 언어가 이어진다
    var bsub = document.querySelector('.brand-text small'); if (bsub) bsub.textContent = t.brandSub;
    if (decoBtn) { decoBtn.innerHTML = '<span class="deco-ico" aria-hidden="true">✏️</span> ' + t.deco; decoBtn.setAttribute('aria-label', t.decoAria); }
    if (decoBtnName) { decoBtnName.innerHTML = '<span class="deco-ico" aria-hidden="true">✏️</span> ' + t.deco; decoBtnName.setAttribute('aria-label', t.decoNameAria); }
    if (addBtn) { addBtn.textContent = t.a2hs; addBtn.setAttribute('aria-label', t.a2hsAria); }
    var ht = document.querySelector('.hero-title'); if (ht) ht.textContent = t.heroTitle;
    if (catsEl) {
      catsEl.setAttribute('aria-label', t.catsAria);
      for (var i = 0; i < catsEl.children.length; i++) {
        var cb = catsEl.children[i], c = catById(cb.dataset.cat);
        if (c) cb.textContent = catLabel(c, lang);
      }
    }
    if (gridEl) gridEl.setAttribute('aria-label', t.gridAria);
    var sc = document.querySelector('.stage-card'); if (sc) sc.setAttribute('aria-label', t.stageAria);
    var sl = document.querySelector('#stage-loading span'); if (sl) sl.textContent = t.loading;
    var nl = document.querySelector('.name-label');
    if (nl) nl.innerHTML = t.nameLabel + ' <span class="name-opt">' + t.nameOpt + '</span>';
    if (nameInput) nameInput.setAttribute('placeholder', t.namePh);
    var bk = $('btn-kakao'); if (bk) bk.textContent = t.btnShare;
    var bs = $('btn-save'); if (bs) bs.textContent = t.btnSave;
    if (moreLink) moreLink.textContent = t.more;
    var fl = document.querySelectorAll('.foot-legal a');
    if (fl[0]) fl[0].textContent = t.privacy;
    if (fl[1]) fl[1].textContent = t.terms;
    var pmx = $('pm-x'); if (pmx) pmx.setAttribute('aria-label', t.pmCloseAria);
    if (pmImg) pmImg.setAttribute('alt', t.pmImgAlt);
    if (pmChrome) pmChrome.textContent = t.pmChrome;
    if (pmClose) pmClose.textContent = t.pmClose;
    var ax = $('add-x'); if (ax) ax.setAttribute('aria-label', t.addCloseAria);
    var at = $('add-title'); if (at) at.textContent = t.addTitle;
    if ($('add-chrome')) $('add-chrome').textContent = t.addChrome;
    if ($('add-manual')) $('add-manual').textContent = t.addManual;
    if ($('add-safe')) $('add-safe').textContent = t.addSafe;
    if ($('add-ok')) $('add-ok').textContent = t.addOk;
    refreshAddSheet();
    renderGrid();
    renderStage();
    syncDecoLink();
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
    get pageLang() { return nyNormLang(nyLang); },
    tplName: function (id, lang) { var t = byId(id); return t ? tplNameFor(t, lang || nyLang) : ''; },
    tplMsg: function (id, lang) { var t = byId(id); return t ? tplMsgFor(t, lang || nyLang) : ''; },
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
      langs: ['ko', 'en', 'es', 'jp', 'cn'],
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
