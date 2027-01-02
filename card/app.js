/* 《Visit Your Story》 통합 1화면 축하 카드 — 100% 브라우저 로컬 (서버 0 · 사진 업로드 0)
 * 한 화면: 큰 4:3 라이브 카드 위에서 사진·캐릭터를 직접 배치 → 📷 사진 출력(PNG) / 🎬 영상 출력(12fps · MP4(H.264+AAC) 우선, WebM 폴백)
 * 외부 요청(fetch/XHR/WebSocket) 없음. 사진은 메모리에만 머물고 저장하지 않음.
 */
(function () {
  'use strict';

  // ============================================================
  // 0. 상수 · 데이터
  // ============================================================
  const STAGE_W = 960, STAGE_H = 720;
  const FPS = 12, FRAME_MS = 1000 / FPS;
  // 📷 사진 출력 — 카톡 전송·모바일 최적: PC·폰 모두 1280×960 JPEG (quality 0.88 · ~300KB)
  const EXPORT_W = 1280, EXPORT_H = 960;
  const EXPORT_JPEG_Q = 0.88;
  const VIDEO_MS = 7000;
  const MAX_STAGE_BUF = 1280;
  const PAPER = '#F8F4EC';
  const FONT_DISPLAY = '"Do Hyeon","Jua","Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const FONT_TEXT = '"Noto Sans KR","Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

  // 🎨 귀여운 한글 폰트 · 연하장 무료 폰트 (SIL OFL 1.1 · 자체 호스팅 subset WOFF2 · card/assets/fonts/ · 2026-12-29)
  //   · 패밀리명을 OD Jua / OD Gaegu / OD Dongle / OD Gamja / OD SongMyung / OD YeonSung / OD BlackHanSans 로 분리 → 자동 적용 금지(글씨체를 고르기 전에는 지금 모습 그대로 · 첫 로딩 0KB)
  //   · 리본(for-ribbon)·말풍선(for-bubble) 인라인 편집 바의 글씨체 칩을 누를 때 그 파일 1개만 FontFace.load() 로 불러 등록 → 미리보기·사진·영상 출력 모두 적용
  //   · 20261229ah: 송명(Song Myung · 전통 궁서) · 연성(Yeon Sung · 붓글씨) · 블랙한산스(Black Han Sans · 예능 임팩트 고딕) 추가
  //   · 송명은 원본이 Regular 400 단일 굵기라 weight:700 으로 살짝 두껍게(합성 볼드 + 미세 같은색 stroke) 표시
  const CUTE_FONTS = {
    jua:    { fam: 'OD Jua',    file: 'assets/fonts/Jua-Regular.subset.woff2' },
    gaegu:  { fam: 'OD Gaegu',  file: 'assets/fonts/Gaegu-Regular.subset.woff2' },
    dongle: { fam: 'OD Dongle', file: 'assets/fonts/Dongle-Regular.subset.woff2' },
    gamja:  { fam: 'OD Gamja',  file: 'assets/fonts/GamjaFlower-Regular.subset.woff2' },
    songmyung:    { fam: 'OD SongMyung',    file: 'assets/fonts/SongMyung-Regular.subset.woff2', weight: 700 },
    yeonsung:     { fam: 'OD YeonSung',     file: 'assets/fonts/YeonSung-Regular.subset.woff2' },
    blackhansans: { fam: 'OD BlackHanSans', file: 'assets/fonts/BlackHanSans-Regular.subset.woff2' },
  };
  function cuteFontWeight(id, base) {
    const f = CUTE_FONTS[id];
    return (f && f.weight) ? f.weight : (base || 400);
  }
  const fontFacesLoading = {};   // id → Promise (중복 load 방지)
  const fontFacesLoaded = {};    // id → true (document.fonts 등록 완료)
  function cuteFontCss(id, base) {
    const f = CUTE_FONTS[id];
    return f ? ('"' + f.fam + '",' + base) : base;
  }
  function loadCuteFont(id) {
    const f = CUTE_FONTS[id];
    if (!f) return Promise.resolve(false);
    if (fontFacesLoaded[id]) return Promise.resolve(true);
    if (fontFacesLoading[id]) return fontFacesLoading[id];
    if (typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve(false);
    fontFacesLoading[id] = new Promise(function (resolve) {
      try {
        const face = new FontFace(f.fam, 'url("' + f.file + '")', { style: 'normal', weight: '400', display: 'swap' });
        face.load().then(function (loaded) {
          document.fonts.add(loaded);
          fontFacesLoaded[id] = true;
          dirty = true;
          resolve(true);
        }).catch(function (err) { console.warn('[card] 폰트 로드 실패:', f.file, err); resolve(false); });
      } catch (e) { console.warn('[card] 폰트 생성 실패:', f.file, e); resolve(false); }
    });
    return fontFacesLoading[id];
  }

  // ============================================================
  // 0-A. 다국어 (한국어 기본 · English · Español · 日本語 · 中文)
  //   · 고른 언어만 localStorage 'oddling_lang' 에 저장한다. (사진 데이터 저장은 절대 금지)
  // ============================================================
  const LANG_KEY = 'oddling_lang';
  const LANGS = ['ko', 'en', 'es', 'ja', 'zh'];
  const LANG_CODE = { ko: 'KO', en: 'EN', es: 'ES', ja: 'JA', zh: 'ZH' };
  const LANG_NAME = { ko: '한국어', en: 'English', es: 'Español', ja: '日本語', zh: '中文' };
  const I18N = {
    ko: {
      docTitle: '캐릭터로 인사하기 · 무료 새해카드 — 오드링클럽 보슬이 | Oddling Club',
      metaDesc: '오드링클럽(오들링클럽, Oddling Club)의 보슬이·로지와 내 사진 한 장을 넣어 캐릭터로 인사하기 — 무료 새해카드를 30초 만에 만들어요. 양모펠트 배경도 고를 수 있고, 사진은 기기 안에서만 처리됩니다.',
      langAria: '언어 선택', langNameKo: '한국어',
      homeLink: '홈', homeAria: '홈 — 메인 홈페이지로 돌아가기',
      easyBtn: '초간단', easyAria: '초간단 카드 — 고르고 이름만 쓰면 3초 완성',
      photoBtn: '📷 내 사진', bgPhotoBtn: '🖼️ 배경 사진', bgPhotoAria: '배경 사진 고르기',
      kakaoPhotoTip: '💡 갤러리 사진은 바로 돼요! 직접 촬영은 ⋮ → 다른 브라우저로 열기',
      kakaosaveTitle: '🎬 카톡 안에선 동영상 저장이 막혀 있어요',
      kakaosaveSub: '크롬으로 열면 영상이 바로 저장돼요!',
      kakaosaveNote: '※ 크롬에서 사진을 한 번 더 올려 주세요',
      kakaosaveGo: '🌐 크롬으로 열어 저장',
      kakaosaveClose: '닫기', kakaosaveCloseAria: '안내 닫기',
      kakaosaveManual: '안 열리면 오른쪽 ⋮ → 다른 브라우저로 열기',
      ffTitle: '크롬·사파리에서 저장해 주세요',
      ffSub: '파이어폭스 영상은 카톡에서 안 열려요.',
      ffPhoto: '📸 사진으로 저장',
      ffChrome: '🌐 크롬으로 열기',
      ffCopy: '링크 복사',
      ffCopied: '복사됨 ✓',
      ffCloseAria: '닫기',
      gifKakaoBtn: '💬 움직이는 카드로 카톡 보내기', gifBuilding: '🎞️ 움직이는 카드 만드는 중…', gifBuildFail: '움직이는 카드를 만들지 못했어요. 잠시 후 다시 눌러 주세요.', gifUploadFail: '카드를 카톡에 올리지 못했어요. 잠시 후 다시 눌러 주세요.',
      namePh: '이름', nameAria: '이름 (선택)', nameHintPreview: '💬 이름·대사',
      msgPh: '메시지 (선택)', msgAria: '메시지 (선택)', bubbleAria: '말풍선 대사',
      frameSizeLabel: '사진 틀', frameSizeAria: '사진 틀 크기', frameMinusAria: '사진 틀 작게', framePlusAria: '사진 틀 크게',
      frameRotAria: '사진 틀 회전', frameRotLeftAria: '사진 틀 왼쪽으로 10도 회전', frameRotRightAria: '사진 틀 오른쪽으로 10도 회전',
      frameRotLeftTitle: '왼쪽으로 10°', frameRotRightTitle: '오른쪽으로 10°',
      frameShapesAria: '사진 틀 모양', shape_torn: '찢은 종이', shape_circle: '동그라미', shape_heart: '하트', shape_star: '별', shape_polaroid: '폴라로이드', shape_gold: '금테 액자', shape_wood: '나무 액자', shape_stamp: '우표 테두리', shape_film: '필름 스트립', shape_cloud: '뭉게구름',
      ribbonGripAria: '리본 옮기기 손잡이', ribbonGripTitle: '끌어서 리본 옮기기',
      mascotPrevAria: '이전 캐릭터', mascotNextAria: '다음 캐릭터', posePrevAria: '이전 포즈', poseNextAria: '다음 포즈',
      charRotLeftAria: '캐릭터 왼쪽으로 10도 회전', charRotRightAria: '캐릭터 오른쪽으로 10도 회전',
      charRotLeftTitle: '왼쪽으로 10°', charRotRightTitle: '오른쪽으로 10°', flipAria: '캐릭터 좌우 뒤집기',
      nameDefault: '',
      stageAria: '축하 카드 미리보기. 사진이나 캐릭터를 끌어서 옮기고, 두 손가락이나 휠로 크기를 조절할 수 있어요. 위쪽 리본은 끌면 옮겨지고 톡 누르면 그 자리에서 세 줄까지 글씨를 고칠 수 있어요. 사진 틀을 톡 누르면 크기·회전·모양 바가 떠요.',
      stageSecAria: '축하 카드 미리보기', panelAria: '카드 만들기',
      mascotStripAria: '캐릭터 고르기 — 옆으로 밀어서 고르세요',
      poseStripAria: '동작 포즈',
      auto: '✨ 자동', charLabel: '캐릭터', charSmaller: '캐릭터 작게', charBigger: '캐릭터 크게',
      flip: '↔', bgAria: '배경',
      bgCheerAria: '배경: 무지개 마을', bgBirthdayAria: '배경: 버섯 궁전', bgPraiseAria: '배경: 마법의 숲',
      bgNewyearAria: '배경: 새해',
      bgSpringAria: '배경: 벚꽃', bgWinterAria: '배경: 눈꽃마을',
      theme_cheer: '무지개 마을', theme_birthday: '버섯 궁전', theme_praise: '마법의 숲', theme_newyear: '새해',
      theme_spring: '벚꽃', theme_winter: '눈꽃마을',
      themeMsg_cheer: '{voc}, 힘내! 내가 응원할게!',
      themeMsg_birthday: '{voc}, 생일 축하해!',
      themeMsg_praise: '{voc}, 정말 잘했어!',
      themeMsg_newyear: '{name}, 2027 새해 복 많이 받으세요!',
      themeMsgBare_newyear: '2027 새해 복 많이 받으세요!',
      themeMsg_spring: '{name}, 오늘도 따뜻한 하루 보내요!',
      themeMsgBare_spring: '오늘도 따뜻한 하루 보내요!',
      themeMsg_winter: '{name}, 따뜻한 연말 보내세요!',
      themeMsgBare_winter: '따뜻한 연말 보내세요!',
      themeMsgBare_cheer: '힘내! 내가 응원할게!',
      themeMsgBare_birthday: '생일 축하해!',
      themeMsgBare_praise: '정말 잘했어!',
      pngBtn: '📷 사진 출력', vidBtn: '🎬 영상 저장',
      worldTabsAria: '캐릭터 탭 고르기', world_popular: '복·인기', world_comic: '코믹', world_healing: '힐링 동물', world_oddling: '오드링', world_dino: '공룡', world_fairy: '동화', world_bbik: '삑삑이',
      worldMore: '더 보기 ▾', worldLess: '접기 ▴', privacyPolicy: '개인정보처리방침', termsOfUse: '이용약관',
      a2hsBtn: '홈 추가',
      a2hsAria: '홈 화면에 앱처럼 추가하기 — 설치 방법 안내',
      a2hsTitle: '📲 홈 화면에 추가', a2hsSub: '3단계면 끝나요!',
      a2hsNote: '추가하면 홈 화면의 카메라 아이콘을 눌러 앱처럼 열려요!',
      a2hsClose: '확인', a2hsCloseAria: '안내 닫기',
      a2hsSafe: "※ 처음 설치할 때 '앱 검사 권장됨' 창이 뜨면 [앱 검사]를 눌러도 안전해요!",
      a2hsIos1: '공유 버튼(□↑)을 누르기', a2hsIos2: "'홈 화면에 추가'를 고르기", a2hsIos3: "오른쪽 위 '추가'를 누르기",
      a2hsKakao1: '오른쪽 아래 ⋮ 를 누르기', a2hsKakao2: "'다른 브라우저로 열기'를 고르기", a2hsKakao3: "열린 브라우저에서 '홈 화면에 추가'를 누르기",
      a2hsGen1: '오른쪽 위 ⋮ 를 누르기', a2hsGen2: "'홈 화면에 추가' (앱 설치)를 고르기", a2hsGen3: "'추가'를 누르기",
      bgCustom: '내 배경',
      name_hongmi: '로지', name_pino: '피노', name_ember: '뉴엠버', name_nimbo: '님보', name_sealo: '씰로', name_lumo: '루모',
      name_rex: '렉스', name_tri: '트리', name_brachi: '브라키', name_stego: '스테고', name_ptera: '프테라', name_cuby: '큐비', name_aura: '아우라', name_bumper: '범퍼',
      name_bbik: '삑삑이', name_obok: '오복이', name_cheolkeok: '철컥이', name_boya: '보슬이', name_parksajang: '박사장', name_jinsang: '진상 아저씨', name_truckbot: '트럭 로봇',
      name_rio: '리오', name_roy: '로이', name_ember_v1: '엠버 v1.0', name_ash: '애쉬',
      name_alice: '앨리스', name_rabbit: '흰토끼', name_red: '빨간모자', name_pinocchio: '피노키오',
      name_dokkaebi: '꼬마 도깨비', name_jara: '별주부 자라', name_daltokki: '달토끼', name_littleprince: '어린 왕자', name_mermaid: '인어공주', name_kinto: '킨토', name_tori: '토리', name_tiko: '티코',
      name_bokdwaji: '통실이', name_geumbok: '금복이',
      name_maltese: '말티즈', name_panda: '판다', name_tiger: '복호랑이', name_penguin: '펭귄',
      name_otter: '수달', name_capybara: '카피바라', name_quokka: '쿼카', name_fennec: '사막여우',
      ps_bbik: '삑! 어서 오세요!',
      ps_jinsang: '올해는 술 말고 돈으로 대박 나라!', ps_cheolkeok: '올해 운세 풀업! 대박 나세요!', ps_saengjon: '같이 살아남자!', ps_fairy: '같이 사진 찍자!',
      ps_kinto: '톡! 금이 가도 더 반짝!', ps_tori: '쿨쿨… 등불 켜 뒀어!', ps_tiko: '앗, 모래시계 또 거꾸로?!',
      ps_dokkaebi: '콩콩! 신나는 장난!', ps_jara: '토끼야, 같이 가자!', ps_daltokki: '쿵덕쿵덕! 달방아 찧자!', ps_littleprince: '내 별에 놀러 올래?', ps_mermaid: '파도 소리 들리니?',
      phTitle: '여기를 눌러', phSub: '내 사진을 넣어 주세요!',
      errPng: '사진을 만들지 못했어요. 다시 한 번 눌러 주세요.',
      pngDone: '✅ 다운로드 폴더에 저장됐어요! 카톡방에 그대로 끌어다 놓으세요!',
      pngReadyInApp: '완성됐어요! 사진을 꾹~ 눌러 갤러리에 저장하세요!',
      modalGuide: '👇 사진을 꾹~ 눌러 갤러리에 저장하세요!',
      modalClose: '✕ 닫기', modalCloseAria: '사진 창 닫기',
      modalShare: '📤 카톡·친구에게 보내기',
      modalKakao: '💬 이 카드를 카톡으로 보내기', kakaoCardAria: '이 카드를 카카오톡으로 보내기',
      kakaoCardUploading: '💬 카톡으로 보내는 중…', kakaoCardFallback: '카드를 카톡에 올리지 못해 로지 기본 인사 카드로 보내요.', kakaoCardBlocked: '팝업이 차단됐어요. 팝업 차단을 풀고 다시 눌러 주세요.',
      modalLine: '💚 LINE으로 보내기', lineAria: 'LINE으로 보내기', modalWa: '💬 WhatsApp으로 보내기', waAria: 'WhatsApp으로 보내기',
      shareLineMsg: '사진을 저장한 뒤 톡에 보내 보세요! 너도 무료로 새해 카드를 만들어 봐 🎍', shareWaMsg: '사진을 저장한 뒤 톡에 보내 보세요! 너도 무료로 새해 카드를 만들어 봐 🎍',
      presetAria: '자주 쓰는 문구', preset_0: '새해 복 많이 받으세요!', preset_1: '생일 축하해!', preset_2: '오늘도 화이팅!', preset_3: '항상 고마워요!',
      fontAria: '글씨체', font_default: '기본', font_jua: '주아', font_gaegu: '개구', font_dongle: '동글', font_gamja: '감자꽃',
      font_songmyung: '송명', font_yeonsung: '연성', font_blackhansans: '블랙한산스',
      bshapeAria: '말풍선 모양', bshape_round: '둥근 타원', bshape_cloud: '몽글 구름', bshape_shout: '반짝 외침',
      bubbleRotAria: '말풍선 회전', bubbleRotLeftAria: '말풍선 왼쪽으로 10도 회전', bubbleRotRightAria: '말풍선 오른쪽으로 10도 회전', bubbleRotLeftTitle: '왼쪽으로 10°', bubbleRotRightTitle: '오른쪽으로 10°',
      name_chonky: '뚱냥이', name_chick: '울보 병아리', name_shiba: '선글라스 시바', name_hamster: '근육 햄스터',
      tag_chonky: '뚱냥이', tag_chick: '울보 병아리', tag_shiba: '선글라스 시바', tag_hamster: '근육 햄스터',
      ps_chonky: '올해도 다이어트는 내년부터!', ps_chick: '월요일 오지 마...', ps_shiba: '잔소리 사절! 용돈만!', ps_hamster: '2027 다 이겨 먹자!',
      pl_cheer: '축하',
      ps_cheer_geumbok: '복 다 끌어와요! 만세!', ps_cheer_bokdwaji: '부자 되세요! 만세!', ps_cheer_tiger: '어흥! 대박 만세!', ps_cheer_panda: '행복하세요! 만세!',
      rshapeAria: '리본 모양', rshape_glass: '유리', rshape_cinema: '영화자막', rshape_editorial: '골드선', rshape_neon: '네온', rshape_sunset: '선셋', rshape_none: '없음',
      textColorAria: '글씨 색깔', color_brown: '기본 브라운', color_black: '검정', color_red: '새해 빨강', color_white: '흰색 (어두운 외곽선 자동)', color_gold: '골드',
      editDone: '✓ 완료',
      inlineInputAria: '카드 글씨 고치기', inlineSizeAria: '글씨 크기', inlineSmallerAria: '글씨 작게', inlineBiggerAria: '글씨 크게',
      stickerToggle: '스티커', stickerToggleAria: '스티커 — 카드에 귀여운 미니 스티커 붙이기',
      stickerDrawerAria: '스티커 서랍', stickerCloseAria: '스티커 서랍 닫기', stickerChipsAria: '스티커 고르기',
      stickerMax: '스티커는 최대 15개까지 붙일 수 있어요!',
      stickerHint: '스티커를 톡 누르면 카드 가운데에 붙어요! 손가락으로 끌어 어디든 옮기세요 (최대 15개)',
      stickerSelHint: '{name} 스티커 선택됨 — 끌어서 옮기고 아래 －/＋ · ↺/↻ 로 꾸며 보세요',
      stickerSizeAria: '스티커 크기', stickerMinusAria: '스티커 작게', stickerPlusAria: '스티커 크게',
      stickerRotAria: '스티커 회전', stickerRotLeftAria: '스티커 왼쪽으로 10도 회전', stickerRotRightAria: '스티커 오른쪽으로 10도 회전',
      stickerDelete: '🗑️ 삭제', stickerDeleteAria: '선택한 스티커 삭제', stickerDone: '✓ 완료', stickerDoneAria: '스티커 붙이기 끝내고 조작판으로 돌아가기',
      st_crown: '왕관', st_shades: '선글라스', st_heart: '하트', st_star: '별', st_bok: '복', st_flower: '꽃', st_bow: '리본', st_sparkle: '반짝이',
      st_party: '폭죽', st_clover: '네잎클로버', st_cake: '케이크', st_gift: '선물', st_money: '돈주머니', st_fire: '불꽃', st_thumb: '엄지척', st_kiss: '뽀뽀',
      // ===== 20261229al: ✨ 미니 스티커 20종 (+팡파레 · 트럼펫 · 풍선 · 트로피 · 순수 Canvas2D) =====
      st_party_popper: '팡파레',
      st_trumpet: '트럼펫',
      st_balloon: '풍선',
      st_trophy: '트로피',
      // ===== 20261231bx: ✨ 스티커 분류 4탭 — 기본(20) · 겨울·새해(22) · 스포츠(8) · 캐릭터(18) =====
      stickerTabsAria: '스티커 분류', stab_basic: '기본', stab_winter: '겨울·새해', stab_sports: '스포츠', stab_chars: '캐릭터',
      st_w_bungeoppang: '붕어빵', st_w_hoppang: '호빵', st_w_gungoguma: '군고구마', st_w_eomuk: '어묵꼬치',
      st_w_snowglobe: '스노우볼', st_w_snowman: '눈사람', st_w_bokjumeoni: '복주머니', st_w_tteokguk: '떡국',
      st_w_cheers: '건배', st_w_santahat: '산타모자', st_w_tree: '트리', st_w_tangerine: '귤',
      // 20261231bg: Qwen 3.5 양모펠트 스티커 10종 (겨울·새해 탭 맨 앞)
      st_wq_tteokguk: '떡국', st_wq_bokjumeoni: '복주머니', st_wq_bungeoppang: '붕어빵', st_wq_hotteok: '꿀호떡',
      st_wq_lantern: '호롱불', st_wq_sunrise: '첫 해', st_wq_bouquet: '꽃다발', st_wq_cake: '케이크',
      st_wq_magpie: '아기 까치', st_wq_tangerine: '귤 바구니',
      st_s_soccer_ball: '축구공', st_s_baseball: '야구공', st_s_basketball: '농구공', st_s_megaphone: '응원 메가폰',
      st_s_gold_medal: '금메달', st_s_shuttlecock: '셔틀콕', st_s_tennis_ball: '테니스공', st_s_cheer_flag: '응원 깃발',
      modalImgAlt: '방금 만든 축하 카드 사진 — 꾹 누르면 저장할 수 있어요',
      vidProgress: '🎬 영상 만드는 중… {t} / {dur}초 ({p}%)',
      vidFinishing: '🎬 영상 마무리 중… 100%',
      errVid: '영상을 만들지 못했어요. 다시 한 번 눌러 주세요.',
      vidSavedProgress: '✅ 저장 완료 · {file} ({mb} MB)',
      vidDone: '✅ 영상 저장 완료 — {file} ({dur}초 · 12fps · {ext})',
      vidSavedOnly: '✅ 저장 완료 · {file} ({mb} MB) — 갤러리에서 직접 보내세요!',
      vidUnsupported: '이 브라우저는 영상 만들기를 지원하지 않아요. 최신 크롬·엣지·사파리에서 열어 주세요.',
      vidWebmWarn: '⚠️ WebM으로 저장됨 — 카톡 안 되면 사진으로 보내 주세요',
      errRecStart: '영상 녹화를 시작하지 못했어요: {e}',
      errPhotoType: '사진 파일(JPG·PNG·WEBP)만 열 수 있어요.',
      errPhotoSize: '40MB 이하 사진을 넣어 주세요.',
      errPhotoOpen: '사진을 열지 못했어요. 갤러리에서 골라 보세요!',
      shareBtnPhoto: '📤 사진 카톡·친구 보내기', shareBtnVideo: '📤 영상 카톡·친구 보내기',
      shareAriaPhoto: '방금 만든 사진을 카톡·친구에게 보내기', shareAriaVideo: '방금 만든 영상을 카톡·친구에게 보내기', shareAria: '방금 만든 카드를 카톡·친구에게 보내기',
      tag_hongmi: '로지', tag_pino: '피노', tag_ember: '엠버', tag_nimbo: '님보', tag_sealo: '씰로', tag_lumo: '루모',
      tag_rex: '렉스', tag_tri: '트리', tag_brachi: '브라키', tag_stego: '스테고', tag_ptera: '프테라', tag_cuby: '큐비', tag_aura: '아우라', tag_bumper: '범퍼',
      tag_bbik: '삑삑이', tag_obok: '오복이', tag_cheolkeok: '철컥이', tag_boya: '보슬이', tag_parksajang: '박사장', tag_jinsang: '진상 아저씨', tag_truckbot: '트럭 로봇',
      tag_rio: '리오', tag_roy: '로이', tag_ember_v1: '엠버', tag_ash: '애쉬',
      tag_alice: '앨리스', tag_rabbit: '흰토끼', tag_red: '빨간모자', tag_pinocchio: '피노키오',
      tag_bokdwaji: '통실이', tag_geumbok: '금복이',
      tag_maltese: '말티즈', tag_panda: '판다', tag_tiger: '복호랑이', tag_penguin: '펭귄',
      tag_otter: '수달', tag_capybara: '카피바라', tag_quokka: '쿼카', tag_fennec: '사막여우',
      shareTitle: 'Oddling Club — Snap & Say Hi!',
      shareText: '귀여운 사진 찍어서 보내 보세요! 👇',
      linkCopied: '✓ 링크 복사됨! 카톡·문자에 붙여넣기',
      shareFail: '링크를 복사하지 못했어요. 주소를 길게 눌러 복사해 주세요.',
      shareFileBlocked: '이 화면에선 파일 직접 공유가 막혀 있어요. 우측 ⋮ → 다른 브라우저(크롬)로 열거나, 저장된 사진·영상을 갤러리에서 카톡으로 보내 주세요!',
      topShare: '📤 공유', topCopied: '✓ 복사됨', topShareAria: '축하 카드 페이지 링크 공유하기',
      topShareTitle: 'Oddling Club — Snap & Say Hi!',
      topShareText: '아이 사진과 2027 붉은 양 로지로 새해 축하 카드 만들어 보세요! 🐑✨',
      resetTitle: '처음으로', resetAria: '처음으로 — 저장본을 지우고 새 카드로 시작하기',
      resetConfirm: '지금까지 만든 카드를 지우고 처음부터 새로 만들까요?', resetDone: '↺ 처음 화면으로 돌아왔어요.',
      pl_flower: '꽃받침', pl_v: '브이', pl_cheek: '볼콕', pl_clap: '박수', pl_hooray: '만세', pl_jump: '점프', pl_dance: '댄스', pl_dance_turn: '댄스 턴', pl_giggle: '웃음', pl_smile: '활짝', pl_stand: '서기', pl_front: '정면', pl_side: '옆모습', pl_curl: '웅크림', pl_back: '뒷모습', pl_tilt: '비스듬', pl_sebae: '세배', pl_greet: '인사', pl_heart: '하트', pl_pouch: '복주머니', pl_kiss: '손키스', pl_belly: '함박웃음', pl_nap: '낮잠', pl_soar: '활공', pl_flip: '공중제비', pl_cloudnap: '구름낮잠',
      pl_bok_pouch: '복주머니', pl_bok_coins: '금화 만세', pl_geum_wave: '대박 초대', pl_geum_bow: '꾸벅 인사',
      ps_flower: '꽃받침~', ps_v: '브이!', ps_cheek: '볼콕!', ps_clap: '짝짝짝!', ps_hooray: '만세!', ps_jump: '점프!', ps_dance: '신난다~', ps_dance_turn: '같이 춰요!', ps_giggle: 'ㅋㅋㅋ', ps_smile: '최고야!', ps_hi: '안녕!', ps_cloud_follow: '구름 따라~', ps_cloud_piece: '구름 한 조각~', ps_chubby: '토실토실', ps_slow: '느릿느릿~', ps_hello: '반가워!', ps_twirl: '빙글빙글', ps_thump: '두근두근', ps_sparkle: '반짝반짝', ps_hop: '폴짝!', ps_sebae: '새해 복~', ps_greet: '안녕하세요!', ps_sebae_full: '복 듬뿍! 대박 나세요!', ps_heart: '사랑해!', ps_pouch: '복 받으세요!', ps_kiss: '쪽~', ps_belly: '하하하!', ps_cuby: '삐빅! 배달 왔어요!', ps_aura: '주문하신 커피입니다.', ps_bumper: '저… 지키러 왔어요!', ps_dino_hi: '크앙! 반가워!', ps_dino_yay: '크앙! 만세!', ps_dino_jump: '폴짝! 크앙!', ps_dino_nap: '쿨쿨… 낮잠!', ps_dino_soar: '하늘로 쓩~', ps_dino_flip: '빙글빙글~!', ps_dino_cloudnap: '구름 위 낮잠~',
      ps_bokdwaji: '올해 부자 되세요! 대박!', ps_geumbok: '복 다 끌어와요! 대박!',
      ps_maltese: '올해도 행복만 가득!', ps_panda: '복주머니 받아 가세요!', ps_tiger: '어흥! 2027 대박 나세요!', ps_penguin: '아장아장 좋은 일만!',
      ps_otter: '복 조개 받아 가세요!', ps_capybara: '올해도 맘 편히 힐링!', ps_quokka: '행복만 가득하세요!', ps_fennec: '반짝반짝 빛나는 한 해!',
      // ===== 20261229ag: 캐릭터 편집 바 · 배경 11종(신규 5종) · 보슬이 7포즈 · 아기 엠버 6포즈 (5개 국어) =====
      charBarAria: '캐릭터 편집',
      charSizeAria: '캐릭터 크기',
      charRotAria: '캐릭터 회전',
      charDoneAria: '캐릭터 편집 끝내기',
      // ===== 20261229ai: 왼쪽 자리 투샷 모드 (2마리 투명 누끼 · 5개 국어) =====
      leftToggle: '🐾 친구',
      leftToggleAria: '왼쪽에 친구 넣기 — 사진 대신 캐릭터를 나란히 세워요',
      leftBarAria: '왼쪽 친구 편집',
      leftLabel: '친구',
      leftSizeAria: '친구 크기',
      leftSmaller: '친구 작게', leftBigger: '친구 크게',
      leftRotAria: '친구 회전',
      leftRotLeftAria: '친구 왼쪽으로 10도 회전', leftRotRightAria: '친구 오른쪽으로 10도 회전',
      leftChange: '⇄ 캐릭터 변경', leftChangeAria: '왼쪽 친구 바꾸기 — 캐릭터 고르기',
      leftToPhoto: '✕ 사진으로 돌아가기', leftToPhotoAria: '사진 모드로 돌아가기 — 내 사진 액자로',
      leftDoneAria: '왼쪽 친구 편집 끝내기',
      leftChoiceAria: '왼쪽 자리에 무엇을 넣을까요?',
      choicePhoto: '📷 내 사진 올리기', choiceChar: '🐾 캐릭터 넣기',
      pickerAria: '왼쪽 친구 고르기',
      pickerTitle: '🐾 왼쪽 친구 고르기',
      pickerCloseAria: '닫기',
      bgPrevAria: '이전 배경',
      bgNextAria: '다음 배경',
      bgHanokAria: '배경: 신년 한옥',
      bgOceanAria: '배경: 해돋이',
      bgGoldenAria: '배경: 골든 야경',
      bgCafeAria: '배경: 아늑한 카페',
      bgPartyAria: '배경: 불꽃 파티',
      theme_hanok: '신년 한옥',
      theme_ocean: '해돋이',
      theme_golden: '골든 야경',
      theme_cafe: '아늑한 카페',
      theme_party: '불꽃 파티',
      themeMsg_hanok: '{name}, 포근한 눈밤 보내세요!',
      themeMsgBare_hanok: '포근한 눈밤 보내세요!',
      themeMsg_ocean: '{name}, 새해 첫 일출처럼 힘차게!',
      themeMsgBare_ocean: '새해 첫 일출처럼 힘차게!',
      themeMsg_golden: '{name}, 금빛처럼 반짝이는 한 해!',
      themeMsgBare_golden: '금빛처럼 반짝이는 한 해!',
      themeMsg_cafe: '{name}, 따뜻한 커피 한 잔의 여유!',
      themeMsgBare_cafe: '따뜻한 커피 한 잔의 여유!',
      themeMsg_party: '{name}, 오늘은 신나게 파티해요!',
      themeMsgBare_party: '오늘은 신나게 파티해요!',
      // ===== 20261229al: 특이·고퀄 일러스트 배경 5종 (구름 기차 · 달나라 · 케이크성 · 눈밭 온천 · 오락실) =====
      bgCloudtrainAria: '배경: 구름 기차',
      bgMoonAria: '배경: 달나라',
      bgCakeAria: '배경: 케이크성',
      bgOnsenAria: '배경: 눈밭 온천',
      bgArcadeAria: '배경: 오락실',
      theme_cloudtrain: '구름 기차',
      theme_moon: '달나라',
      theme_cake: '케이크성',
      theme_onsen: '눈밭 온천',
      theme_arcade: '오락실',
      themeMsg_cloudtrain: '{name}, 구름 기차 타고 좋은 꿈 꾸세요!',
      themeMsg_moon: '{name}, 달나라에서 반짝이는 하루 보내요!',
      themeMsg_cake: '{name}, 달콤한 케이크성에서 행복한 하루!',
      themeMsg_onsen: '{name}, 눈밭 온천에서 따뜻하게 쉬어 가요!',
      themeMsg_arcade: '{name}, 오늘은 신나게 놀러 가요!',
      themeMsgBare_cloudtrain: '구름 기차 타고 좋은 꿈 꾸세요!',
      themeMsgBare_moon: '달나라에서 반짝이는 하루 보내요!',
      themeMsgBare_cake: '달콤한 케이크성에서 행복한 하루!',
      themeMsgBare_onsen: '눈밭 온천에서 따뜻하게 쉬어 가요!',
      themeMsgBare_arcade: '오늘은 신나게 놀러 가요!',
      // ===== 20261229ao: 신규 배경 8종 — 양모펠트·털실 3종 + 아이들 최애 판타지 5종 (lazy load) =====
      bgFelthanokAria: '배경: 털실 한옥',
      bgFeltsnowAria: '배경: 니트 눈마을',
      bgFeltcafeAria: '배경: 펠트 카페',
      bgThemeparkAria: '배경: 놀이공원',
      bgSpacestationAria: '배경: 우주정거장',
      bgLibraryAria: '배경: 마법 도서관',
      bgCatcafeAria: '배경: 고양이 카페',
      bgStrawberryAria: '배경: 딸기 농장',
      theme_felthanok: '털실 한옥',
      theme_feltsnow: '니트 눈마을',
      theme_feltcafe: '펠트 카페',
      theme_themepark: '놀이공원',
      theme_spacestation: '우주정거장',
      theme_library: '마법 도서관',
      theme_catcafe: '고양이 카페',
      theme_strawberry: '딸기 농장',
      themeMsg_felthanok: '{name}, 양모펠트 한옥 마당에서 새해를 맞이해요!',
      themeMsg_feltsnow: '{name}, 털실로 뜬 눈꽃 마을이 반짝반짝 빛나요!',
      themeMsg_feltcafe: '{name}, 양모펠트 카페에서 달콤한 컵케이크 한 입!',
      themeMsg_themepark: '{name}, 파스텔 놀이공원에서 신나게 놀아요!',
      themeMsg_spacestation: '{name}, 우주정거장에서 지구를 바라봐요!',
      themeMsg_library: '{name}, 마법 도서관에서 책을 펼쳐요!',
      themeMsg_catcafe: '{name}, 포근한 고양이 카페에서 쉬어 가요!',
      themeMsg_strawberry: '{name}, 달콤한 딸기 농장에 놀러 왔어요!',
      themeMsgBare_felthanok: '양모펠트 한옥 마당에서 새해를 맞이해요!',
      themeMsgBare_feltsnow: '털실로 뜬 눈꽃 마을이 반짝반짝 빛나요!',
      themeMsgBare_feltcafe: '양모펠트 카페에서 달콤한 컵케이크 한 입!',
      themeMsgBare_themepark: '파스텔 놀이공원에서 신나게 놀아요!',
      themeMsgBare_spacestation: '우주정거장에서 지구를 바라봐요!',
      themeMsgBare_library: '마법 도서관에서 책을 펼쳐요!',
      themeMsgBare_catcafe: '포근한 고양이 카페에서 쉬어 가요!',
      themeMsgBare_strawberry: '달콤한 딸기 농장에 놀러 왔어요!',
      // ===== 20261231bb: 《보슬이와 친구들》 EP.03 새 양모 배경 2종 — 아궁이 부엌 · 별밤 아랫목 (1280×960 WebP · lazy load) + 양모 아기 티라노 '렉스'(feltrex) 3포즈 =====
      bgFelthearthAria: '배경: 아궁이 부엌',
      bgFeltmoonbedAria: '배경: 별밤 아랫목',
      theme_felthearth: '아궁이 부엌',
      theme_feltmoonbed: '별밤 아랫목',
      themeMsg_felthearth: '{name}, 아궁이 부엌에서 따뜻하게 지내요!',
      themeMsg_feltmoonbed: '{name}, 별밤 아랫목에서 포근한 꿈 꾸세요!',
      themeMsgBare_felthearth: '아궁이 부엌에서 따뜻하게 지내요!',
      themeMsgBare_feltmoonbed: '별밤 아랫목에서 포근한 꿈 꾸세요!',
      // ===== 20261231bw: 글로벌 양모 무대 6종 (1280×720 WebP <150KB · lazy load · cover-fit) =====
      bgWoolmeadowAria: '배경: 꽃밭 나무다리', bgWoolpineAria: '배경: 소나무 숲길', bgWooltrainAria: '배경: 별밤 털실 기차',
      bgWoolcloudAria: '배경: 무지개 구름 마을', bgWoolbeachAria: '배경: 노을 양모 해변', bgWoolbakeryAria: '배경: 동화 빵집',
      theme_woolmeadow: '꽃밭 나무다리', theme_woolpine: '소나무 숲길', theme_wooltrain: '별밤 털실 기차',
      theme_woolcloud: '무지개 구름 마을', theme_woolbeach: '노을 양모 해변', theme_woolbakery: '동화 빵집',
      themeMsg_woolmeadow: '{name}, 양모 꽃밭 나무다리를 건너요!', themeMsg_woolpine: '{name}, 소나무 숲길을 산책해요!',
      themeMsg_wooltrain: '{name}, 별밤 털실 기차를 타고 떠나요!', themeMsg_woolcloud: '{name}, 무지개 구름 마을에 놀러 왔어요!',
      themeMsg_woolbeach: '{name}, 노을 양모 해변에서 함께해요!', themeMsg_woolbakery: '{name}, 동화 빵집에서 갓 구운 빵 냄새가 솔솔!',
      themeMsgBare_woolmeadow: '양모 꽃밭 나무다리를 건너요!', themeMsgBare_woolpine: '소나무 숲길을 산책해요!',
      themeMsgBare_wooltrain: '별밤 털실 기차를 타고 떠나요!', themeMsgBare_woolcloud: '무지개 구름 마을에 놀러 왔어요!',
      themeMsgBare_woolbeach: '노을 양모 해변에서 함께해요!', themeMsgBare_woolbakery: '동화 빵집에서 갓 구운 빵 냄새가 솔솔!',
      bgWoolsnowAria: '배경: 눈꽃 얼음 성', bgWooldesertAria: '배경: 사막 오아시스', bgWoolcoralAria: '배경: 바닷속 산호초', bgWoolautumnAria: '배경: 단풍 폭포',
      bgWoollotusAria: '배경: 연꽃 연못', bgWoolspaceAria: '배경: 우주 행성 놀이터', bgWoolcandyAria: '배경: 사탕 마카롱 성', bgWoolmushroomAria: '배경: 거대 버섯 마을',
      bgWooldinoAria: '배경: 무지개 공룡 정글', bgWoolballoonAria: '배경: 솜사탕 열기구', bgWoolblockAria: '배경: 나무 블록 도시', bgWoolbookAria: '배경: 별빛 동화책 도서관',
      theme_woolsnow: '눈꽃 얼음 성', theme_wooldesert: '사막 오아시스', theme_woolcoral: '바닷속 산호초', theme_woolautumn: '단풍 폭포',
      theme_woollotus: '연꽃 연못', theme_woolspace: '우주 행성 놀이터', theme_woolcandy: '사탕 마카롱 성', theme_woolmushroom: '거대 버섯 마을',
      theme_wooldino: '무지개 공룡 정글', theme_woolballoon: '솜사탕 열기구', theme_woolblock: '나무 블록 도시', theme_woolbook: '별빛 동화책 도서관',
      themeMsg_woolsnow: '{name}, 반짝이는 눈꽃 얼음 성에 왔어요!', themeMsg_wooldesert: '{name}, 사막 오아시스 천막 마을에 놀러 왔어요!', themeMsg_woolcoral: '{name}, 바닷속 산호초 정원을 탐험해요!',
      themeMsg_woolautumn: '{name}, 단풍 폭포 돌다리를 건너요!', themeMsg_woollotus: '{name}, 연꽃 연못 연잎 징검다리를 걸어요!', themeMsg_woolspace: '{name}, 양모 우주 행성 놀이터에서 놀아요!',
      themeMsg_woolcandy: '{name}, 사탕 마카롱 성에 놀러 왔어요!', themeMsg_woolmushroom: '{name}, 거대 버섯 마을을 산책해요!', themeMsg_wooldino: '{name}, 무지개 공룡 정글로 출발!',
      themeMsg_woolballoon: '{name}, 솜사탕 열기구를 타고 하늘로 가요!', themeMsg_woolblock: '{name}, 나무 블록 도시에서 같이 놀아요!', themeMsg_woolbook: '{name}, 별빛 동화책 도서관에서 책을 펼쳐요!',
      themeMsgBare_woolsnow: '반짝이는 눈꽃 얼음 성에 왔어요!', themeMsgBare_wooldesert: '사막 오아시스 천막 마을에 놀러 왔어요!', themeMsgBare_woolcoral: '바닷속 산호초 정원을 탐험해요!',
      themeMsgBare_woolautumn: '단풍 폭포 돌다리를 건너요!', themeMsgBare_woollotus: '연꽃 연못 연잎 징검다리를 걸어요!', themeMsgBare_woolspace: '양모 우주 행성 놀이터에서 놀아요!',
      themeMsgBare_woolcandy: '사탕 마카롱 성에 놀러 왔어요!', themeMsgBare_woolmushroom: '거대 버섯 마을을 산책해요!', themeMsgBare_wooldino: '무지개 공룡 정글로 출발!',
      themeMsgBare_woolballoon: '솜사탕 열기구를 타고 하늘로 가요!', themeMsgBare_woolblock: '나무 블록 도시에서 같이 놀아요!', themeMsgBare_woolbook: '별빛 동화책 도서관에서 책을 펼쳐요!',
      name_feltrex: '렉스', tag_feltrex: '렉스',
      pl_rx_hi: '안녕', pl_rx_smile: '활짝 웃음', pl_rx_freeze: '얼음!',
      ps_rx_hi: '안녕! 만나서 반가워!', ps_rx_smile: '히히! 같이 놀자!', ps_rx_freeze: '얼음! 깜짝이야!',
      name_boya7: '보슬이',
      name_babyember: '아기 엠버',
      tag_boya7: '보슬이',
      tag_babyember: '아기 엠버',
      pl_boya_hi: '안녕!',
      pl_boya_happy: '쩌돈!',
      pl_boya_shy: '응?',
      pl_boya_pout: '삐짐!',
      pl_boya_sleepy: '졸림',
      pl_boya_thanks: '고마워!',
      pl_boya_candy: '사탕',
      pl_em_ok: 'OK',
      pl_em_lol: 'ㅋㅋ',
      pl_em_shock: '깜짝',
      pl_em_angry: '흥!',
      pl_em_sleepy: '졸림',
      pl_em_cheer: '응원!',
      ps_boya_hi: '안녕! 만나서 반가워!',
      ps_boya_happy: '쩌돈! 신난다!',
      ps_boya_shy: '응…? 뭐야~',
      ps_boya_pout: '흥! 삐졌어!',
      ps_boya_sleepy: '하아암… 졸려…',
      ps_boya_thanks: '고마워! 고마워!',
      ps_boya_candy: '딸기 사탕 냠냠!',
      ps_em_ok: 'OK! 잘 부탁해!',
      ps_em_lol: 'ㅋㅋㅋㅋ',
      ps_em_shock: '헐! 깜짝이야!',
      ps_em_angry: '흥! 삐쳤어!',
      ps_em_sleepy: '하암… 졸려…',
      ps_em_cheer: '파이팅! 응원해!',
      // ===== 20261229aj: 🏆 60배틀 S급 12마리 × 2포즈 = 24컷 (친구들 탭 추가) =====
      name_ongeulbok: '옹글복', tag_ongeulbok: '옹글복',
      name_gampposil: '감뽀실', tag_gampposil: '감뽀실',
      name_bodeumkong: '보듬콩', tag_bodeumkong: '보듬콩',
      name_kkubeoksoe: '꾸벅쇠', tag_kkubeoksoe: '꾸벅쇠',
      name_chambokman: '참복만', tag_chambokman: '참복만',
      name_peolleokssi: '펄럭씨', tag_peolleokssi: '펄럭씨',
      name_patoge: '파토게', tag_patoge: '파토게',
      name_seuchimchi: '스침치', tag_seuchimchi: '스침치',
      name_paru: '파루', tag_paru: '파루',
      name_ropi: '로피', tag_ropi: '로피',
      name_ulli: '울리', tag_ulli: '울리',
      name_leti: '레티', tag_leti: '레티',
      pl_ob_p1: '뚜껑 들썩', pl_ob_p2: '만세',
      ps_ob_p1: '복이 넘쳐서 뚜껑이 들썩!', ps_ob_p2: '대박 팡팡!',
      pl_gp_p1: '엄지척', pl_gp_p2: '세배',
      ps_gp_p1: '올해는 좋은 감이 딱 와!', ps_gp_p2: '새해 복!',
      pl_bk_p1: '방긋', pl_bk_p2: '손흔들',
      ps_bk_p1: '우리 식구 다 같이 행복하자!', ps_bk_p2: '안녕~ 행복하자!',
      pl_kb_p1: '세배', pl_kb_p2: '점프',
      ps_kb_p1: '새해 복 많이 받으시소!', ps_kb_p2: '올해도 힘내소!',
      pl_cm_p1: '참기', pl_cm_p2: '한숨',
      ps_cm_p1: '아~ 그러셨구나^^', ps_cm_p2: '하아… 됐다 말자',
      pl_pk_p1: '영업', pl_pk_p2: '퇴근',
      ps_pk_p1: '어서오세요~ (영혼 퇴근)', ps_pk_p2: '퇴근이다~!!',
      pl_pt_p1: '씨익', pl_pt_p2: '꿀잠',
      ps_pt_p1: '약속 취소? 아 아쉽다(개꿀)', ps_pt_p2: '아무도 찾지 마…',
      pl_sc_p1: '텅장', pl_sc_p2: '월급',
      ps_sc_p1: '월급 들어… 나갔네?', ps_sc_p2: '드디어 왔다…!',
      pl_pr_p1: '멍', pl_pr_p2: '하트',
      ps_pr_p1: '나 지금… 너 생각하느라 멍해졌어.', ps_pr_p2: '좋아해!',
      pl_rp_p1: '수줍', pl_rp_p2: '윙크',
      ps_rp_p1: '괜히 꾸며봤어. 너 보러 가는 날이니까.', ps_rp_p2: '왔어!',
      pl_ul_p1: '꼼지락', pl_ul_p2: '삐짐',
      ps_ul_p1: '너 앞에서만 왜 자꾸 마음이 꼬이지?', ps_ul_p2: '흥, 몰라!',
      pl_lt_p1: '포옹', pl_lt_p2: '인사',
      ps_lt_p1: '네 하루에 도착한 제일 다정한 안부야.', ps_lt_p2: '고마워!',
      // ===== 20261229al: 예비 S- 6마리 × 2포즈 = 12컷 (친구들 탭 추가) =====
      name_neppaka: '넵파카', tag_neppaka: '넵파카',
      name_mashu: '마슈', tag_mashu: '마슈',
      name_maedeupdam: '매듭담', tag_maedeupdam: '매듭담',
      name_naeiljjin: '내일찐', tag_naeiljjin: '내일찐',
      name_pista: '피스타', tag_pista: '피스타',
      name_kkosundeok: '꼬순덕', tag_kkosundeok: '꼬순덕',
      pl_np_p1: '넵!', pl_np_p2: '꾸벅',
      ps_np_p1: '넵! (뭔 말인지 모름)', ps_np_p2: '넵!! (일단 깊은 꾸벅)',
      pl_ms_p1: '반눈', pl_ms_p2: '녹아내림',
      ps_ms_p1: '너한테 칭찬 들으니까 살살 녹아버렸어.', ps_ms_p2: '으응… 살살 다 녹아버렸어~',
      pl_md_p1: '인연', pl_md_p2: '인사',
      ps_md_p1: '좋은 인연 오래오래 이어가요.', ps_md_p2: '좋은 인연, 오래오래~',
      pl_nj_p1: '뻔뻔', pl_nj_p2: '윙크',
      ps_nj_p1: '다이어트는 내일의 내가', ps_nj_p2: '내일부터 진짜 한다!',
      pl_pi_p1: '한 입', pl_pi_p2: '폴짝',
      ps_pi_p1: '기분 안 좋을 땐 딱 한 입만큼 쉬어가자.', ps_pi_p2: '잠깐 한 입만!',
      pl_ks_p1: '볍씨', pl_ks_p2: '점프',
      ps_ks_p1: '작은 복도 모으면 큰 행복!', ps_ks_p2: '복 받아 가세요!',
    },
    en: {
      docTitle: 'Take a Photo with a Character — Oddlings in Wonderland',
      metaDesc: 'Drop a photo and an Oddling friend into one card, pick a pose, and save it as a photo (JPEG) or a short video (12fps). Your photo stays on this device.',
      langAria: 'Language', langNameKo: 'Korean',
      homeLink: 'Home', homeAria: 'Home — back to main page',
      easyBtn: 'Simple', easyAria: 'Simple card — pick a card, type a name, done',
      photoBtn: '📷 My Photo', bgPhotoBtn: '🖼️ BG Photo', bgPhotoAria: 'Choose a background photo',
      kakaoPhotoTip: '💡 Gallery photos work right away! To take a new photo: ⋮ → Open in browser',
      kakaosaveTitle: '🎬 Video saving is blocked inside KakaoTalk',
      kakaosaveSub: 'Open in Chrome and the video saves right away!',
      kakaosaveNote: '※ Please add your photo once more in Chrome',
      kakaosaveGo: '🌐 Open in Chrome to save',
      kakaosaveClose: 'Close', kakaosaveCloseAria: 'Close the guide',
      kakaosaveManual: "If it doesn't open: ⋮ → Open in another browser",
      ffTitle: 'Save in Chrome or Safari',
      ffSub: "Firefox videos won't open in KakaoTalk.",
      ffPhoto: '📸 Save as photo',
      ffChrome: '🌐 Open in Chrome',
      ffCopy: 'Copy link',
      ffCopied: 'Copied ✓',
      ffCloseAria: 'Close',
      gifKakaoBtn: '💬 Share a moving card', gifBuilding: '🎞️ Making your moving card…', gifBuildFail: 'Couldn\'t make the moving card. Please try again in a moment.', gifUploadFail: 'Couldn\'t share the card. Please try again in a moment.',
      namePh: 'Name', nameAria: 'Name (optional)', nameHintPreview: '💬 Add text',
      msgPh: 'Message (opt.)', msgAria: 'Message (optional)', bubbleAria: 'Speech bubble line',
      frameSizeLabel: 'Photo frame', frameSizeAria: 'Photo frame size', frameMinusAria: 'Smaller photo frame', framePlusAria: 'Bigger photo frame',
      frameRotAria: 'Rotate photo frame', frameRotLeftAria: 'Rotate photo frame left 10°', frameRotRightAria: 'Rotate photo frame right 10°',
      frameRotLeftTitle: 'Left 10°', frameRotRightTitle: 'Right 10°',
      frameShapesAria: 'Photo frame shape', shape_torn: 'Torn paper', shape_circle: 'Circle', shape_heart: 'Heart', shape_star: 'Star', shape_polaroid: 'Polaroid', shape_gold: 'Gold frame', shape_wood: 'Wood frame', shape_stamp: 'Stamp border', shape_film: 'Film strip', shape_cloud: 'Fluffy cloud',
      ribbonGripAria: 'Move ribbon handle', ribbonGripTitle: 'Drag to move the ribbon',
      mascotPrevAria: 'Previous character', mascotNextAria: 'Next character', posePrevAria: 'Previous pose', poseNextAria: 'Next pose',
      charRotLeftAria: 'Rotate character left 10°', charRotRightAria: 'Rotate character right 10°',
      charRotLeftTitle: 'Left 10°', charRotRightTitle: 'Right 10°', flipAria: 'Flip character left–right',
      nameDefault: '',
      stageAria: 'Card preview. Drag the photo or the character to move it; pinch or scroll to resize. Drag the ribbon to move it, or tap it to edit up to three lines right there. Tap the photo frame to open its size, rotate and shape bar.',
      stageSecAria: 'Card preview', panelAria: 'Make your card',
      mascotStripAria: 'Choose a character — swipe sideways',
      poseStripAria: 'Pose',
      auto: '✨ Auto', charLabel: 'Character', charSmaller: 'Smaller character', charBigger: 'Bigger character',
      flip: '↔', bgAria: 'Background',
      bgCheerAria: 'Background: Rainbow Village', bgBirthdayAria: 'Background: Mushroom Palace', bgPraiseAria: 'Background: Magic Forest',
      bgNewyearAria: 'Background: New Year',
      bgSpringAria: 'Background: Cherry Blossom', bgWinterAria: 'Background: Snow Village',
      theme_cheer: 'Rainbow Village', theme_birthday: 'Mushroom Palace', theme_praise: 'Magic Forest', theme_newyear: 'New Year',
      theme_spring: 'Cherry Blossom', theme_winter: 'Snow Village',
      themeMsg_cheer: '{voc}, cheer up! I believe in you!',
      themeMsg_birthday: 'Happy birthday, {voc}!',
      themeMsg_praise: 'Great job, {voc}!',
      themeMsg_newyear: 'Happy New Year 2027, {name}!',
      themeMsgBare_newyear: 'Happy New Year 2027!',
      themeMsg_spring: 'Have a lovely day, {name}!',
      themeMsgBare_spring: 'Have a lovely day!',
      themeMsg_winter: 'Warm wishes to you, {name}!',
      themeMsgBare_winter: 'Warm wishes to you!',
      themeMsgBare_cheer: 'Cheer up! I believe in you!',
      themeMsgBare_birthday: 'Happy birthday!',
      themeMsgBare_praise: 'Great job!',
      pngBtn: '📷 Save Photo', vidBtn: '🎬 Video',
      worldTabsAria: 'Choose a category', world_popular: 'Lucky · Top', world_comic: 'Comic', world_healing: 'Healing Pets', world_oddling: 'Oddling', world_dino: 'Dinos', world_fairy: 'Fairy Tales', world_bbik: 'BBik-bbik-i',
      worldMore: 'More ▾', worldLess: 'Less ▴', privacyPolicy: 'Privacy Policy', termsOfUse: 'Terms of Use',
      a2hsBtn: 'Home',
      a2hsAria: 'Add to Home Screen — how to install it as an app',
      a2hsTitle: '📲 Add to Home Screen', a2hsSub: '3 quick steps!',
      a2hsNote: 'Once added, tap the camera icon on your home screen to open it like an app!',
      a2hsClose: 'Got it', a2hsCloseAria: 'Close the guide',
      a2hsSafe: '※ If an "App scan recommended" window appears at first install, it is safe to tap "Scan app"!',
      a2hsIos1: 'Tap the Share button (□↑)', a2hsIos2: 'Choose "Add to Home Screen"', a2hsIos3: 'Tap "Add" in the top-right corner',
      a2hsKakao1: 'Tap ⋮ at the bottom right', a2hsKakao2: 'Choose "Open in another browser"', a2hsKakao3: 'In the browser, tap "Add to Home Screen"',
      a2hsGen1: 'Tap ⋮ at the top right', a2hsGen2: 'Choose "Add to Home Screen" (Install app)', a2hsGen3: 'Tap "Add"',
      bgCustom: 'My BG',
      name_hongmi: 'ROZY', name_pino: 'Pino', name_ember: 'Ember', name_nimbo: 'Nimbo', name_sealo: 'Sealo', name_lumo: 'Lumo',
      name_rex: 'REX', name_tri: 'TRI', name_brachi: 'BRACHI', name_stego: 'STEGO', name_ptera: 'PTERA', name_cuby: 'CUBY', name_aura: 'AURA', name_bumper: 'BUMPER',
      name_bbik: 'BBik-bbik-i', name_obok: 'Obok-i', name_cheolkeok: 'CHEOLKEOK', name_boya: 'BOSUL', name_parksajang: 'MR. PARK', name_jinsang: 'MR. JINSANG', name_truckbot: 'TRUCK BOT',
      name_rio: 'RIO', name_roy: 'ROY', name_ember_v1: 'EMBER v1.0', name_ash: 'ASH',
      name_alice: 'ALICE', name_rabbit: 'WHITE RABBIT', name_red: 'LITTLE RED', name_pinocchio: 'PINOCCHIO',
      name_dokkaebi: 'LITTLE DOKKAEBI', name_jara: 'JARA', name_daltokki: 'DALTOKKI', name_littleprince: 'LITTLE PRINCE', name_mermaid: 'MERMAID', name_kinto: 'KINTO', name_tori: 'TORI', name_tiko: 'TIKO',
      name_bokdwaji: 'Tongsil', name_geumbok: 'Geumbok',
      name_maltese: 'Maltese', name_panda: 'Panda', name_tiger: 'Lucky Tiger', name_penguin: 'Penguin',
      name_otter: 'Otter', name_capybara: 'Capybara', name_quokka: 'Quokka', name_fennec: 'Fennec Fox',
      ps_bbik: 'Beep! Welcome!',
      ps_jinsang: 'Skip drinks, get rich in 2027!', ps_cheolkeok: 'Luck upgraded! Big 2027!', ps_saengjon: 'Let’s survive together!', ps_fairy: 'Let’s take a photo!',
      ps_kinto: 'Tap! Even gold cracks shine brighter!', ps_tori: 'Zzz… The lantern is on!', ps_tiko: 'Oops, the hourglass flipped again?!',
      ps_dokkaebi: 'Hop hop! Let’s play!', ps_jara: 'Come along, little rabbit!', ps_daltokki: 'Pound, pound! Moon rice cakes!', ps_littleprince: 'Will you visit my little star?', ps_mermaid: 'Can you hear the waves?',
      phTitle: 'Tap here to add', phSub: 'your photo!',
      errPng: 'Couldn\'t make the photo. Please try again.',
      pngDone: '✅ Saved to your Downloads folder! Drag it straight into your WhatsApp chat!',
      pngReadyInApp: 'Ready! Press and hold the photo to save it to your gallery!',
      modalGuide: '👇 Press and hold the photo to save it to your gallery!',
      modalClose: '✕ Close', modalCloseAria: 'Close photo window',
      modalShare: '📤 Share',
      modalKakao: '💬 Share this card in a chat', kakaoCardAria: 'Share this card in a chat',
      kakaoCardUploading: '💬 Sharing…', kakaoCardFallback: 'Couldn\'t upload your card — sending the Rozy default greeting card instead.', kakaoCardBlocked: 'The pop-up was blocked. Allow pop-ups for this site and tap again.',
      modalLine: '💚 Share on LINE', lineAria: 'Share on LINE', modalWa: '💬 Share on WhatsApp', waAria: 'Share on WhatsApp',
      shareLineMsg: 'Save the photo, then attach it in your chat! Make your own free New Year card too 🎍', shareWaMsg: 'Save the photo, then attach it in your chat! Make your own free New Year card too 🎍',
      presetAria: 'Quick phrases', preset_0: 'Happy New Year!', preset_1: 'Happy Birthday!', preset_2: 'You got this!', preset_3: 'Thank you always!',
      fontAria: 'Font', font_default: 'Default', font_jua: 'Jua', font_gaegu: 'Gaegu', font_dongle: 'Dongle', font_gamja: 'Gamja',
      font_songmyung: 'Songmyung', font_yeonsung: 'Yeonsung', font_blackhansans: 'Black Han Sans',
      bshapeAria: 'Bubble shape', bshape_round: 'Round oval', bshape_cloud: 'Cloud', bshape_shout: 'Shout',
      bubbleRotAria: 'Rotate bubble', bubbleRotLeftAria: 'Rotate bubble left 10°', bubbleRotRightAria: 'Rotate bubble right 10°', bubbleRotLeftTitle: 'Left 10°', bubbleRotRightTitle: 'Right 10°',
      name_chonky: 'Chonky Cat', name_chick: 'Crying Chick', name_shiba: 'Cool Shiba', name_hamster: 'Buff Hamster',
      tag_chonky: 'CHONKY', tag_chick: 'CHICK', tag_shiba: 'SHIBA', tag_hamster: 'HAMSTER',
      ps_chonky: 'Diet starts next year... again!', ps_chick: 'Please don\'t be Monday...', ps_shiba: 'No nagging! Just my allowance!', ps_hamster: 'Let\'s crush 2027!',
      pl_cheer: 'Cheer',
      ps_cheer_geumbok: 'Calling all luck! Hooray!', ps_cheer_bokdwaji: 'Get rich! Hooray!', ps_cheer_tiger: 'Roar! Big 2027, hooray!', ps_cheer_panda: 'Be happy! Hooray!',
      rshapeAria: 'Ribbon shape', rshape_glass: 'Glass', rshape_cinema: 'Cinema', rshape_editorial: 'Gold line', rshape_neon: 'Neon', rshape_sunset: 'Sunset', rshape_none: 'None',
      textColorAria: 'Text color', color_brown: 'Classic brown', color_black: 'Black', color_red: 'New Year red', color_white: 'White (dark outline added)', color_gold: 'Gold',
      editDone: '✓ Done',
      inlineInputAria: 'Edit card text', inlineSizeAria: 'Text size', inlineSmallerAria: 'Smaller text', inlineBiggerAria: 'Bigger text',
      stickerToggle: 'Stickers', stickerToggleAria: 'Stickers — add cute mini stickers to the card',
      stickerDrawerAria: 'Sticker drawer', stickerCloseAria: 'Close sticker drawer', stickerChipsAria: 'Choose a sticker',
      stickerMax: 'You can add up to 15 stickers!',
      stickerHint: 'Tap a sticker to pop it onto the card! Drag it anywhere with your finger (up to 15)',
      stickerSelHint: '{name} sticker selected — drag to move, use －/＋ · ↺/↻ below',
      stickerSizeAria: 'Sticker size', stickerMinusAria: 'Smaller sticker', stickerPlusAria: 'Bigger sticker',
      stickerRotAria: 'Rotate sticker', stickerRotLeftAria: 'Rotate sticker left 10°', stickerRotRightAria: 'Rotate sticker right 10°',
      stickerDelete: '🗑️ Delete', stickerDeleteAria: 'Delete the selected sticker', stickerDone: '✓ Done', stickerDoneAria: 'Finish stickers and go back to the panel',
      st_crown: 'Crown', st_shades: 'Shades', st_heart: 'Heart', st_star: 'Star', st_bok: 'Fortune', st_flower: 'Flower', st_bow: 'Bow', st_sparkle: 'Sparkle',
      st_party: 'Party', st_clover: 'Clover', st_cake: 'Cake', st_gift: 'Gift', st_money: 'Money', st_fire: 'Fire', st_thumb: 'Thumbs Up', st_kiss: 'Kiss',
      // ===== 20261229al: ✨ 미니 스티커 20종 (+팡파레 · 트럼펫 · 풍선 · 트로피 · 순수 Canvas2D) =====
      st_party_popper: 'Popper',
      st_trumpet: 'Trumpet',
      st_balloon: 'Balloon',
      st_trophy: 'Trophy',
      // ===== 20261231bx: sticker tabs — Basic(20) · Winter·New Year(22) · Sports(8) · Characters(18) =====
      stickerTabsAria: 'Sticker categories', stab_basic: 'Basic', stab_winter: 'Winter·New Year', stab_sports: 'Sports', stab_chars: 'Characters',
      st_w_bungeoppang: 'Fish Bread', st_w_hoppang: 'Hot Bun', st_w_gungoguma: 'Sweet Potato', st_w_eomuk: 'Fish Cake',
      st_w_snowglobe: 'Snow Globe', st_w_snowman: 'Snowman', st_w_bokjumeoni: 'Lucky Pouch', st_w_tteokguk: 'Rice Cake Soup',
      st_w_cheers: 'Cheers', st_w_santahat: 'Santa Hat', st_w_tree: 'Xmas Tree', st_w_tangerine: 'Tangerine',
      st_wq_tteokguk: 'Rice Cake Soup', st_wq_bokjumeoni: 'Lucky Pouch', st_wq_bungeoppang: 'Fish Bread', st_wq_hotteok: 'Honey Hotteok',
      st_wq_lantern: 'Oil Lamp', st_wq_sunrise: 'First Sun', st_wq_bouquet: 'Bouquet', st_wq_cake: 'Birthday Cake',
      st_wq_magpie: 'Baby Magpie', st_wq_tangerine: 'Tangerine Basket',
      st_s_soccer_ball: 'Soccer Ball', st_s_baseball: 'Baseball', st_s_basketball: 'Basketball', st_s_megaphone: 'Megaphone',
      st_s_gold_medal: 'Gold Medal', st_s_shuttlecock: 'Shuttlecock', st_s_tennis_ball: 'Tennis Ball', st_s_cheer_flag: 'Cheer Flag',
      modalImgAlt: 'Your celebration card photo — press and hold to save',
      vidProgress: '🎬 Making video… {t} / {dur}s ({p}%)',
      vidFinishing: '🎬 Finishing video… 100%',
      errVid: 'Couldn\'t make the video. Please try again.',
      vidSavedProgress: '✅ Saved · {file} ({mb} MB)',
      vidDone: '✅ Video saved — {file} ({dur}s · 12fps · {ext})',
      vidSavedOnly: '✅ Saved · {file} ({mb} MB) — open it in your gallery to send it yourself.',
      vidUnsupported: 'This browser can\'t make videos. Please open in the latest Chrome, Edge, or Safari.',
      vidWebmWarn: "⚠️ Saved as WebM — send a photo if KakaoTalk won't take it",
      errRecStart: 'Couldn\'t start recording: {e}',
      errPhotoType: 'Only image files (JPG, PNG, WEBP) are supported.',
      errPhotoSize: 'Please choose a photo under 40 MB.',
      errPhotoOpen: 'Couldn\'t open this photo. Please pick one from your gallery!',
      shareBtnPhoto: '📤 Send Photo · WhatsApp', shareBtnVideo: '📤 Send Video · WhatsApp',
      shareAriaPhoto: 'Send the photo you just made to WhatsApp or friends', shareAriaVideo: 'Send the video you just made to WhatsApp or friends', shareAria: 'Send the card you just made to WhatsApp or friends',
      tag_hongmi: 'ROZY', tag_pino: 'PINO', tag_ember: 'EMBER', tag_nimbo: 'NIMBO', tag_sealo: 'SEALO', tag_lumo: 'LUMO',
      tag_rex: 'REX', tag_tri: 'TRI', tag_brachi: 'BRACHI', tag_stego: 'STEGO', tag_ptera: 'PTERA', tag_cuby: 'CUBY', tag_aura: 'AURA', tag_bumper: 'BUMPER',
      tag_bbik: 'BBIK-BBIK-I', tag_obok: 'OBOK-I', tag_cheolkeok: 'CHEOLKEOK', tag_boya: 'BOSUL', tag_parksajang: 'MR. PARK', tag_jinsang: 'MR. JINSANG', tag_truckbot: 'TRUCK BOT',
      tag_rio: 'RIO', tag_roy: 'ROY', tag_ember_v1: 'EMBER', tag_ash: 'ASH',
      tag_alice: 'ALICE', tag_rabbit: 'WHITE RABBIT', tag_red: 'LITTLE RED', tag_pinocchio: 'PINOCCHIO',
      tag_bokdwaji: 'TONGSIL', tag_geumbok: 'GEUMBOK',
      tag_maltese: 'MALTESE', tag_panda: 'PANDA', tag_tiger: 'LUCKY TIGER', tag_penguin: 'PENGUIN',
      tag_otter: 'OTTER', tag_capybara: 'CAPYBARA', tag_quokka: 'QUOKKA', tag_fennec: 'FENNEC',
      shareTitle: 'Oddling Club — Snap & Say Hi!',
      shareText: 'Snap a cute photo & send it! 👇',
      linkCopied: '✓ Link copied! Paste it into WhatsApp or a text',
      shareFail: 'Couldn\'t copy the link. Press and hold the address to copy it.',
      shareFileBlocked: 'Direct file sharing is blocked on this screen. Open in another browser (Chrome) from the ⋮ menu, or send the saved photo/video from your Gallery on WhatsApp!',
      topShare: '📤 Share', topCopied: '✓ Copied!', topShareAria: 'Share the card page link',
      topShareTitle: 'Oddling Club — Snap & Say Hi!',
      topShareText: 'Make a 2027 New Year celebration card with your kid’s photo and Rozy the red sheep! 🐑✨',
      resetTitle: 'Reset', resetAria: 'Reset — clear the saved draft and start a new card',
      resetConfirm: 'Clear everything you\'ve made and start a new card?', resetDone: '↺ Back to the start.',
      pl_flower: 'Flower', pl_v: 'V sign', pl_cheek: 'Cheek poke', pl_clap: 'Clap', pl_hooray: 'Hooray', pl_jump: 'Jump', pl_dance: 'Dance', pl_dance_turn: 'Dance spin', pl_giggle: 'Giggle', pl_smile: 'Big smile', pl_stand: 'Stand', pl_front: 'Front', pl_side: 'Side', pl_curl: 'Curl up', pl_back: 'Back', pl_tilt: 'Tilt', pl_sebae: 'Bow', pl_greet: 'Hello', pl_heart: 'Heart', pl_pouch: 'Lucky pouch', pl_kiss: 'Blow kiss', pl_belly: 'Belly laugh', pl_nap: 'Nap', pl_soar: 'Soar', pl_flip: 'Flip', pl_cloudnap: 'Cloud nap',
      pl_bok_pouch: 'Lucky pouch', pl_bok_coins: 'Coin hooray', pl_geum_wave: 'Lucky wave', pl_geum_bow: 'Polite bow',
      ps_flower: 'Flower~', ps_v: 'Peace!', ps_cheek: 'Boop!', ps_clap: 'Clap clap!', ps_hooray: 'Hooray!', ps_jump: 'Jump!', ps_dance: 'So fun~', ps_dance_turn: 'Let’s dance!', ps_giggle: 'Hee hee!', ps_smile: 'Awesome!', ps_hi: 'Hi!', ps_cloud_follow: 'Chase the cloud~', ps_cloud_piece: 'A cloud puff~', ps_chubby: 'Chubby chubby', ps_slow: 'Slow and steady~', ps_hello: 'Hi there!', ps_twirl: 'Twirl twirl', ps_thump: 'Pitter-patter', ps_sparkle: 'Sparkle sparkle', ps_hop: 'Hop!', ps_sebae: 'Happy New Year~', ps_greet: 'Hello there!', ps_sebae_full: 'Tons of luck! Big 2027!', ps_heart: 'Love you!', ps_pouch: 'Good luck!', ps_kiss: 'Mwah~', ps_belly: 'Ha ha ha!', ps_cuby: 'Beep! Your delivery is here!', ps_aura: 'Here is the coffee you ordered.', ps_bumper: 'Um… I’m here to guard you!', ps_dino_hi: 'Rawr! Nice to meet you!', ps_dino_yay: 'Rawr! Hooray!', ps_dino_jump: 'Hop! Rawr!', ps_dino_nap: 'Zzz… naptime!', ps_dino_soar: 'Up to the sky~', ps_dino_flip: 'Flip, flip~!', ps_dino_cloudnap: 'Cloud nap~',
      ps_bokdwaji: 'Get rich & lucky in 2027!', ps_geumbok: 'Calling all luck to you!',
      ps_maltese: 'All smiles & joy in 2027!', ps_panda: 'Here\'s a lucky pouch!', ps_tiger: 'Roar! Crush it in 2027!', ps_penguin: 'Waddling into good luck!',
      ps_otter: 'Catch a lucky shell!', ps_capybara: 'Stay chill in 2027!', ps_quokka: 'Nothing but big smiles!', ps_fennec: 'Sparkle bright in 2027!',
      // ===== 20261229ag: 캐릭터 편집 바 · 배경 11종(신규 5종) · 보슬이 7포즈 · 아기 엠버 6포즈 (5개 국어) =====
      charBarAria: 'Character edit',
      charSizeAria: 'Character size',
      charRotAria: 'Character rotation',
      charDoneAria: 'Finish editing character',
      leftToggle: '🐾 Pal',
      leftToggleAria: 'Add a pal on the left — stand a character beside your photo',
      leftBarAria: 'Edit left pal',
      leftLabel: 'Pal',
      leftSizeAria: 'Pal size',
      leftSmaller: 'Smaller pal', leftBigger: 'Bigger pal',
      leftRotAria: 'Pal rotation',
      leftRotLeftAria: 'Rotate pal left 10 degrees', leftRotRightAria: 'Rotate pal right 10 degrees',
      leftChange: '⇄ Change pal', leftChangeAria: 'Change the left pal — pick a character',
      leftToPhoto: '✕ Back to photo', leftToPhotoAria: 'Back to photo mode — my photo frame',
      leftDoneAria: 'Finish editing left pal',
      leftChoiceAria: 'What goes on the left?',
      choicePhoto: '📷 Upload my photo', choiceChar: '🐾 Add a character',
      pickerAria: 'Pick a pal for the left',
      pickerTitle: '🐾 Pick a left pal',
      pickerCloseAria: 'Close',
      bgPrevAria: 'Previous background',
      bgNextAria: 'Next background',
      bgHanokAria: 'Background: New Year Hanok',
      bgOceanAria: 'Background: Sunrise',
      bgGoldenAria: 'Background: Golden Night',
      bgCafeAria: 'Background: Cozy Cafe',
      bgPartyAria: 'Background: Firework Party',
      theme_hanok: 'New Year Hanok',
      theme_ocean: 'Sunrise',
      theme_golden: 'Golden Night',
      theme_cafe: 'Cozy Cafe',
      theme_party: 'Firework Party',
      themeMsg_hanok: '{name}, have a cozy snowy night!',
      themeMsgBare_hanok: 'Have a cozy snowy night!',
      themeMsg_ocean: '{name}, shine like the first sunrise!',
      themeMsgBare_ocean: 'Shine like the first sunrise!',
      themeMsg_golden: '{name}, sparkle all year long!',
      themeMsgBare_golden: 'Sparkle all year long!',
      themeMsg_cafe: '{name}, enjoy a warm cup of coffee!',
      themeMsgBare_cafe: 'Enjoy a warm cup of coffee!',
      themeMsg_party: '{name}, let\'s party tonight!',
      themeMsgBare_party: 'Let\'s party tonight!',
      // ===== 20261229al: 특이·고퀄 일러스트 배경 5종 (구름 기차 · 달나라 · 케이크성 · 눈밭 온천 · 오락실) =====
      bgCloudtrainAria: 'Background: Cloud Train',
      bgMoonAria: 'Background: Moonland',
      bgCakeAria: 'Background: Cake Castle',
      bgOnsenAria: 'Background: Snowy Hot Spring',
      bgArcadeAria: 'Background: Arcade',
      theme_cloudtrain: 'Cloud Train',
      theme_moon: 'Moonland',
      theme_cake: 'Cake Castle',
      theme_onsen: 'Snowy Hot Spring',
      theme_arcade: 'Arcade',
      themeMsg_cloudtrain: '{name}, hop on the cloud train and dream sweet!',
      themeMsg_moon: '{name}, have a sparkling day on the Moon!',
      themeMsg_cake: '{name}, have a sweet day at Cake Castle!',
      themeMsg_onsen: '{name}, warm up at the snowy hot spring!',
      themeMsg_arcade: '{name}, let\'s play at the arcade today!',
      themeMsgBare_cloudtrain: 'Hop on the cloud train and dream sweet!',
      themeMsgBare_moon: 'Have a sparkling day on the Moon!',
      themeMsgBare_cake: 'Have a sweet day at Cake Castle!',
      themeMsgBare_onsen: 'Warm up at the snowy hot spring!',
      themeMsgBare_arcade: 'Let\'s play at the arcade today!',
      // ===== 20261229ao: 8 new backgrounds — wool-felt 3 + kids' fantasy 5 (lazy load) =====
      bgFelthanokAria: 'Background: Wool Hanok',
      bgFeltsnowAria: 'Background: Knit Snow Village',
      bgFeltcafeAria: 'Background: Felt Cafe',
      bgThemeparkAria: 'Background: Theme Park',
      bgSpacestationAria: 'Background: Space Station',
      bgLibraryAria: 'Background: Magic Library',
      bgCatcafeAria: 'Background: Cat Cafe',
      bgStrawberryAria: 'Background: Strawberry Farm',
      theme_felthanok: 'Wool Hanok',
      theme_feltsnow: 'Knit Snow Village',
      theme_feltcafe: 'Felt Cafe',
      theme_themepark: 'Theme Park',
      theme_spacestation: 'Space Station',
      theme_library: 'Magic Library',
      theme_catcafe: 'Cat Cafe',
      theme_strawberry: 'Strawberry Farm',
      themeMsg_felthanok: '{name}, let\'s welcome the New Year in the wool-felt hanok yard!',
      themeMsg_feltsnow: '{name}, the knitted snow village twinkles so bright!',
      themeMsg_feltcafe: '{name}, a sweet cupcake bite at the wool-felt cafe!',
      themeMsg_themepark: '{name}, let\'s play at the pastel theme park!',
      themeMsg_spacestation: '{name}, let\'s look at the Earth from the space station!',
      themeMsg_library: '{name}, let\'s open a book in the magic library!',
      themeMsg_catcafe: '{name}, relax at the cozy cat cafe!',
      themeMsg_strawberry: '{name}, come visit the sweet strawberry farm!',
      themeMsgBare_felthanok: 'Let\'s welcome the New Year in the wool-felt hanok yard!',
      themeMsgBare_feltsnow: 'The knitted snow village twinkles so bright!',
      themeMsgBare_feltcafe: 'A sweet cupcake bite at the wool-felt cafe!',
      themeMsgBare_themepark: 'Let\'s play at the pastel theme park!',
      themeMsgBare_spacestation: 'Let\'s look at the Earth from the space station!',
      themeMsgBare_library: 'Let\'s open a book in the magic library!',
      themeMsgBare_catcafe: 'Relax at the cozy cat cafe!',
      themeMsgBare_strawberry: 'Come visit the sweet strawberry farm!',
      bgFelthearthAria: 'Background: Hearth Kitchen',
      bgFeltmoonbedAria: 'Background: Starry Night Quilt',
      theme_felthearth: 'Hearth Kitchen',
      theme_feltmoonbed: 'Starry Night Quilt',
      themeMsg_felthearth: '{name}, the hearth crackles warm in the kitchen!',
      themeMsg_feltmoonbed: '{name}, sweet dreams on the starry-night quilt!',
      themeMsgBare_felthearth: 'The hearth crackles warm in the kitchen!',
      themeMsgBare_feltmoonbed: 'Sweet dreams on the starry-night quilt!',
      bgWoolmeadowAria: 'Background: Flower Meadow Bridge', bgWoolpineAria: 'Background: Pine Forest Path', bgWooltrainAria: 'Background: Starry Yarn Train',
      bgWoolcloudAria: 'Background: Rainbow Cloud Village', bgWoolbeachAria: 'Background: Sunset Wool Beach', bgWoolbakeryAria: 'Background: Storybook Bakery',
      theme_woolmeadow: 'Flower Meadow Bridge', theme_woolpine: 'Pine Forest Path', theme_wooltrain: 'Starry Yarn Train',
      theme_woolcloud: 'Rainbow Cloud Village', theme_woolbeach: 'Sunset Wool Beach', theme_woolbakery: 'Storybook Bakery',
      themeMsg_woolmeadow: '{name}, let\'s cross the wool flower meadow bridge!', themeMsg_woolpine: '{name}, let\'s take a walk along the pine forest path!',
      themeMsg_wooltrain: '{name}, all aboard the starry yarn train!', themeMsg_woolcloud: '{name}, come play in the rainbow cloud village!',
      themeMsg_woolbeach: '{name}, let\'s meet on the sunset wool beach!', themeMsg_woolbakery: '{name}, fresh warm bread smells fill the storybook bakery!',
      themeMsgBare_woolmeadow: 'Let\'s cross the wool flower meadow bridge!', themeMsgBare_woolpine: 'Let\'s take a walk along the pine forest path!',
      themeMsgBare_wooltrain: 'All aboard the starry yarn train!', themeMsgBare_woolcloud: 'Come play in the rainbow cloud village!',
      themeMsgBare_woolbeach: 'Let\'s meet on the sunset wool beach!', themeMsgBare_woolbakery: 'Fresh warm bread smells fill the storybook bakery!',
      bgWoolsnowAria: 'Background: Snowflake Ice Castle', bgWooldesertAria: 'Background: Desert Oasis', bgWoolcoralAria: 'Background: Undersea Coral Reef', bgWoolautumnAria: 'Background: Autumn Maple Waterfall',
      bgWoollotusAria: 'Background: Lotus Pond', bgWoolspaceAria: 'Background: Space Planet Playground', bgWoolcandyAria: 'Background: Candy Macaron Castle', bgWoolmushroomAria: 'Background: Giant Mushroom Village',
      bgWooldinoAria: 'Background: Rainbow Dino Jungle', bgWoolballoonAria: 'Background: Cotton Candy Balloons', bgWoolblockAria: 'Background: Wooden Block City', bgWoolbookAria: 'Background: Starlight Storybook Library',
      theme_woolsnow: 'Snowflake Ice Castle', theme_wooldesert: 'Desert Oasis', theme_woolcoral: 'Undersea Coral Reef', theme_woolautumn: 'Autumn Maple Waterfall',
      theme_woollotus: 'Lotus Pond', theme_woolspace: 'Space Planet Playground', theme_woolcandy: 'Candy Macaron Castle', theme_woolmushroom: 'Giant Mushroom Village',
      theme_wooldino: 'Rainbow Dino Jungle', theme_woolballoon: 'Cotton Candy Balloons', theme_woolblock: 'Wooden Block City', theme_woolbook: 'Starlight Storybook Library',
      themeMsg_woolsnow: '{name}, welcome to the sparkling snowflake ice castle!', themeMsg_wooldesert: '{name}, come visit the desert oasis tent village!', themeMsg_woolcoral: '{name}, let\'s explore the undersea coral garden!',
      themeMsg_woolautumn: '{name}, let\'s cross the autumn waterfall stone bridge!', themeMsg_woollotus: '{name}, let\'s walk the lotus leaf stepping stones!', themeMsg_woolspace: '{name}, let\'s play in the woolly space planet playground!',
      themeMsg_woolcandy: '{name}, come play at the candy macaron castle!', themeMsg_woolmushroom: '{name}, let\'s take a stroll through the giant mushroom village!', themeMsg_wooldino: '{name}, off to the rainbow dino jungle!',
      themeMsg_woolballoon: '{name}, let\'s ride the cotton candy balloons up into the sky!', themeMsg_woolblock: '{name}, come play with us in the wooden block city!', themeMsg_woolbook: '{name}, let\'s open a book in the starlight storybook library!',
      themeMsgBare_woolsnow: 'Welcome to the sparkling snowflake ice castle!', themeMsgBare_wooldesert: 'Come visit the desert oasis tent village!', themeMsgBare_woolcoral: 'Let\'s explore the undersea coral garden!',
      themeMsgBare_woolautumn: 'Let\'s cross the autumn waterfall stone bridge!', themeMsgBare_woollotus: 'Let\'s walk the lotus leaf stepping stones!', themeMsgBare_woolspace: 'Let\'s play in the woolly space planet playground!',
      themeMsgBare_woolcandy: 'Come play at the candy macaron castle!', themeMsgBare_woolmushroom: 'Let\'s take a stroll through the giant mushroom village!', themeMsgBare_wooldino: 'Off to the rainbow dino jungle!',
      themeMsgBare_woolballoon: 'Let\'s ride the cotton candy balloons up into the sky!', themeMsgBare_woolblock: 'Come play with us in the wooden block city!', themeMsgBare_woolbook: 'Let\'s open a book in the starlight storybook library!',
      name_feltrex: 'Rex', tag_feltrex: 'Rex',
      pl_rx_hi: 'Hello', pl_rx_smile: 'Big smile', pl_rx_freeze: 'Freeze!',
      ps_rx_hi: 'Hi! Nice to meet you!', ps_rx_smile: 'Hee hee! Let\'s play!', ps_rx_freeze: 'F-freeze! You startled me!',
      name_boya7: 'BOSUL',
      name_babyember: 'Baby Ember',
      tag_boya7: 'BOSUL',
      tag_babyember: 'Baby Ember',
      pl_boya_hi: 'Hi!',
      pl_boya_happy: 'Yay!',
      pl_boya_shy: 'Huh?',
      pl_boya_pout: 'Grumpy!',
      pl_boya_sleepy: 'Sleepy',
      pl_boya_thanks: 'Thanks!',
      pl_boya_candy: 'Candy',
      pl_em_ok: 'OK',
      pl_em_lol: 'LOL',
      pl_em_shock: 'Whoa!',
      pl_em_angry: 'Hmph!',
      pl_em_sleepy: 'Sleepy',
      pl_em_cheer: 'Cheer!',
      ps_boya_hi: 'Hi! Nice to meet you!',
      ps_boya_happy: 'Jjeo-don! So fun!',
      ps_boya_shy: 'Huh…? What is it~',
      ps_boya_pout: 'Hmph! I\'m pouting!',
      ps_boya_sleepy: 'Yaaawn… sleepy…',
      ps_boya_thanks: 'Thank you, thank you!',
      ps_boya_candy: 'Strawberry candy, yum!',
      ps_em_ok: 'OK! Let\'s do this!',
      ps_em_lol: 'Hahaha!',
      ps_em_shock: 'Whoa! You scared me!',
      ps_em_angry: 'Hmph! I\'m mad!',
      ps_em_sleepy: 'Yaaawn… sleepy…',
      ps_em_cheer: 'Fighting! You got this!',
      // ===== 20261229aj: 🏆 60배틀 S급 12마리 × 2포즈 = 24컷 (친구들 탭 추가) =====
      name_ongeulbok: 'Ongeulbok', tag_ongeulbok: 'ONGEULBOK',
      name_gampposil: 'Gampposil', tag_gampposil: 'GAMPPOSIL',
      name_bodeumkong: 'Bodeumkong', tag_bodeumkong: 'BODEUMKONG',
      name_kkubeoksoe: 'Kkubeoksoe', tag_kkubeoksoe: 'KKUBEOKSOE',
      name_chambokman: 'Chambokman', tag_chambokman: 'CHAMBOKMAN',
      name_peolleokssi: 'Peolleokssi', tag_peolleokssi: 'PEOLLEOKSSI',
      name_patoge: 'Patoge', tag_patoge: 'PATOGE',
      name_seuchimchi: 'Seuchimchi', tag_seuchimchi: 'SEUCHIMCHI',
      name_paru: 'Paru', tag_paru: 'PARU',
      name_ropi: 'Ropi', tag_ropi: 'ROPI',
      name_ulli: 'Ulli', tag_ulli: 'ULLI',
      name_leti: 'Leti', tag_leti: 'LETI',
      pl_ob_p1: 'Lid pop', pl_ob_p2: 'Hooray',
      ps_ob_p1: 'So much luck the lid can\'t sit still!', ps_ob_p2: 'Ka-ching! Hooray!',
      pl_gp_p1: 'Thumbs-up', pl_gp_p2: 'Bow',
      ps_gp_p1: 'A good persimmon is coming your way this year!', ps_gp_p2: 'Happy New Year!',
      pl_bk_p1: 'Smile', pl_bk_p2: 'Wave',
      ps_bk_p1: 'Let\'s all be happy together, family!', ps_bk_p2: 'Hi~ let\'s be happy!',
      pl_kb_p1: 'Bow', pl_kb_p2: 'Jump',
      ps_kb_p1: 'Wishing you lots of luck this new year!', ps_kb_p2: 'Cheer up this year too!',
      pl_cm_p1: 'Holding it in', pl_cm_p2: 'Sigh',
      ps_cm_p1: 'Ah~ I see, I see^^', ps_cm_p2: 'Haa… never mind then',
      pl_pk_p1: 'On duty', pl_pk_p2: 'Off duty',
      ps_pk_p1: 'Welcome~ (soul already clocked out)', ps_pk_p2: 'Time to go home~!!',
      pl_pt_p1: 'Smirk', pl_pt_p2: 'Napping',
      ps_pt_p1: 'Date cancelled? Oh, what a shame (lol yes)', ps_pt_p2: 'Don\'t look for me…',
      pl_sc_p1: 'Broke', pl_sc_p2: 'Payday',
      ps_sc_p1: 'My paycheck came in… and left?', ps_sc_p2: 'Finally here…!',
      pl_pr_p1: 'Zoned out', pl_pr_p2: 'Heart',
      ps_pr_p1: 'I\'m… zoned out thinking of you.', ps_pr_p2: 'I like you!',
      pl_rp_p1: 'Shy', pl_rp_p2: 'Wink',
      ps_rp_p1: 'I dressed up for nothing. Today\'s the day I see you.', ps_rp_p2: 'You\'re here!',
      pl_ul_p1: 'Squirm', pl_ul_p2: 'Pout',
      ps_ul_p1: 'Why does my heart keep tangling only in front of you?', ps_ul_p2: 'Hmph, whatever!',
      pl_lt_p1: 'Hug', pl_lt_p2: 'Hello',
      ps_lt_p1: 'The sweetest hello that reached your day.', ps_lt_p2: 'Thank you!',
      // ===== 20261229al: 예비 S- 6마리 × 2포즈 = 12컷 (친구들 탭 추가) =====
      name_neppaka: 'Neppaka', tag_neppaka: 'NEPPAKA',
      name_mashu: 'Mashu', tag_mashu: 'MASHU',
      name_maedeupdam: 'Maedeupdam', tag_maedeupdam: 'MAEDEUPDAM',
      name_naeiljjin: 'Naeiljjin', tag_naeiljjin: 'NAEILJJIN',
      name_pista: 'Pista', tag_pista: 'PISTA',
      name_kkosundeok: 'Kkosundeok', tag_kkosundeok: 'KKOSUNDEOK',
      pl_np_p1: 'Yep!', pl_np_p2: 'Deep Bow',
      ps_np_p1: 'Yep! (No idea what you said)', ps_np_p2: 'Yep!! (Bowing deeply first)',
      pl_ms_p1: 'Half-Lidded', pl_ms_p2: 'Melted',
      ps_ms_p1: 'Hearing your praise made me melt all over.', ps_ms_p2: 'Mmm… I melted away completely~',
      pl_md_p1: 'Bond', pl_md_p2: 'Greeting',
      ps_md_p1: 'May our good bond last long and strong.', ps_md_p2: 'Good bond, long and lasting~',
      pl_nj_p1: 'Smug', pl_nj_p2: 'Wink',
      ps_nj_p1: 'Dieting is Tomorrow-Me\'s job', ps_nj_p2: 'Starting for real tomorrow!',
      pl_pi_p1: 'One Bite', pl_pi_p2: 'Jump',
      ps_pi_p1: 'When you feel down, take just a one-bite break.', ps_pi_p2: 'Just one quick bite!',
      pl_ks_p1: 'Grain', pl_ks_p2: 'Jump',
      ps_ks_p1: 'Little bits of luck add up to big happiness!', ps_ks_p2: 'Take some luck with you!',
    },
    es: {
      docTitle: 'Foto con un personaje — Amigos del País de las Maravillas',
      metaDesc: 'Pon una foto y un amigo Oddling en una tarjeta, elige una pose y guárdala como foto (JPEG) o video (12fps). Tu foto se queda en este dispositivo.',
      langAria: 'Idioma', langNameKo: 'Coreano',
      homeLink: 'Inicio', homeAria: 'Inicio — volver a la página principal',
      easyBtn: 'Fácil', easyAria: 'Tarjeta fácil — elige una tarjeta y escribe un nombre',
      photoBtn: '📷 Mi foto', bgPhotoBtn: '🖼️ Fondo', bgPhotoAria: 'Elegir foto de fondo',
      kakaoPhotoTip: '💡 ¡Las fotos de la galería funcionan al instante! Para hacer una foto: ⋮ → Abrir en el navegador',
      kakaosaveTitle: '🎬 Dentro de KakaoTalk no se puede guardar el video',
      kakaosaveSub: '¡Ábrela en Chrome y el video se guarda al instante!',
      kakaosaveNote: '※ En Chrome, vuelve a añadir tu foto una vez',
      kakaosaveGo: '🌐 Abrir en Chrome y guardar',
      kakaosaveClose: 'Cerrar', kakaosaveCloseAria: 'Cerrar la guía',
      kakaosaveManual: 'Si no se abre: ⋮ → Abrir en otro navegador',
      ffTitle: 'Guarda en Chrome o Safari',
      ffSub: 'El video de Firefox no se abre en KakaoTalk.',
      ffPhoto: '📸 Guardar como foto',
      ffChrome: '🌐 Abrir en Chrome',
      ffCopy: 'Copiar enlace',
      ffCopied: 'Copiado ✓',
      ffCloseAria: 'Cerrar',
      gifKakaoBtn: '💬 Compartir una tarjeta animada', gifBuilding: '🎞️ Creando tu tarjeta animada…', gifBuildFail: 'No se pudo crear la tarjeta animada. Inténtalo de nuevo en un momento.', gifUploadFail: 'No se pudo compartir la tarjeta. Inténtalo de nuevo en un momento.',
      namePh: 'Nombre', nameAria: 'Nombre (opcional)', nameHintPreview: '💬 Texto',
      msgPh: 'Mensaje (opc.)', msgAria: 'Mensaje (opcional)', bubbleAria: 'Frase del globo',
      frameSizeLabel: 'Marco', frameSizeAria: 'Tamaño del marco', frameMinusAria: 'Marco más pequeño', framePlusAria: 'Marco más grande',
      frameRotAria: 'Girar el marco', frameRotLeftAria: 'Girar el marco a la izquierda 10°', frameRotRightAria: 'Girar el marco a la derecha 10°',
      frameRotLeftTitle: 'Izquierda 10°', frameRotRightTitle: 'Derecha 10°',
      frameShapesAria: 'Forma del marco', shape_torn: 'Papel rasgado', shape_circle: 'Círculo', shape_heart: 'Corazón', shape_star: 'Estrella', shape_polaroid: 'Polaroid', shape_gold: 'Marco dorado', shape_wood: 'Marco de madera', shape_stamp: 'Sello postal', shape_film: 'Tira de película', shape_cloud: 'Nube esponjosa',
      ribbonGripAria: 'Asa para mover la cinta', ribbonGripTitle: 'Arrastra para mover la cinta',
      mascotPrevAria: 'Personaje anterior', mascotNextAria: 'Personaje siguiente', posePrevAria: 'Pose anterior', poseNextAria: 'Pose siguiente',
      charRotLeftAria: 'Girar el personaje a la izquierda 10°', charRotRightAria: 'Girar el personaje a la derecha 10°',
      charRotLeftTitle: 'Izquierda 10°', charRotRightTitle: 'Derecha 10°', flipAria: 'Voltear el personaje',
      nameDefault: '',
      stageAria: 'Vista previa de la tarjeta. Arrastra la foto o el personaje para moverlos; pellizca o usa la rueda para cambiar el tamaño. Arrastra la cinta para moverla o tócala para editar hasta tres líneas ahí mismo. Toca el marco de la foto para abrir la barra de tamaño, giro y forma.',
      stageSecAria: 'Vista previa de la tarjeta', panelAria: 'Crear tu tarjeta',
      mascotStripAria: 'Elige un personaje — desliza hacia los lados',
      poseStripAria: 'Pose',
      auto: '✨ Auto', charLabel: 'Personaje', charSmaller: 'Personaje más pequeño', charBigger: 'Personaje más grande',
      flip: '↔', bgAria: 'Fondo',
      bgCheerAria: 'Fondo: Aldea Arcoíris', bgBirthdayAria: 'Fondo: Palacio de Champiñones', bgPraiseAria: 'Fondo: Bosque Mágico',
      bgNewyearAria: 'Fondo: Año Nuevo',
      bgSpringAria: 'Fondo: Cerezos en flor', bgWinterAria: 'Fondo: Aldea nevada',
      theme_cheer: 'Aldea Arcoíris', theme_birthday: 'Palacio de Champiñones', theme_praise: 'Bosque Mágico', theme_newyear: 'Año Nuevo',
      theme_spring: 'Cerezos en flor', theme_winter: 'Aldea nevada',
      themeMsg_cheer: '¡Ánimo, {voc}! ¡Creo en ti!',
      themeMsg_birthday: '¡Feliz cumpleaños, {voc}!',
      themeMsg_praise: '¡Lo hiciste genial, {voc}!',
      themeMsg_newyear: '¡Feliz Año Nuevo 2027, {name}!',
      themeMsgBare_newyear: '¡Feliz Año Nuevo 2027!',
      themeMsg_spring: '¡Que tengas un lindo día, {name}!',
      themeMsgBare_spring: '¡Que tengas un lindo día!',
      themeMsg_winter: '¡Felices fiestas, {name}!',
      themeMsgBare_winter: '¡Felices fiestas!',
      themeMsgBare_cheer: '¡Ánimo! ¡Creo en ti!',
      themeMsgBare_birthday: '¡Feliz cumpleaños!',
      themeMsgBare_praise: '¡Lo hiciste genial!',
      pngBtn: '📷 Guardar foto', vidBtn: '🎬 Video',
      worldTabsAria: 'Elige una categoría', world_popular: 'Suerte · Top', world_comic: 'Cómic', world_healing: 'Mascotas', world_oddling: 'Oddling', world_dino: 'Dinos', world_fairy: 'Cuentos', world_bbik: 'BBik-bbik-i',
      worldMore: 'Más ▾', worldLess: 'Menos ▴', privacyPolicy: 'Privacidad', termsOfUse: 'Términos de uso',
      a2hsBtn: 'Inicio',
      a2hsAria: 'Añadir a la pantalla de inicio — cómo instalarla como app',
      a2hsTitle: '📲 Añadir a la pantalla de inicio', a2hsSub: '¡Solo 3 pasos!',
      a2hsNote: 'Cuando la añadas, toca el icono de la cámara en tu pantalla de inicio para abrirla como una app.',
      a2hsClose: 'Entendido', a2hsCloseAria: 'Cerrar la guía',
      a2hsSafe: '※ Si al instalar aparece "Se recomienda analizar la app", puedes tocar "Analizar app" con tranquilidad.',
      a2hsIos1: 'Toca el botón Compartir (□↑)', a2hsIos2: 'Elige "Añadir a pantalla de inicio"', a2hsIos3: 'Toca "Añadir" arriba a la derecha',
      a2hsKakao1: 'Toca ⋮ abajo a la derecha', a2hsKakao2: 'Elige "Abrir en otro navegador"', a2hsKakao3: 'En el navegador, toca "Añadir a pantalla de inicio"',
      a2hsGen1: 'Toca ⋮ arriba a la derecha', a2hsGen2: 'Elige "Añadir a pantalla de inicio" (Instalar app)', a2hsGen3: 'Toca "Añadir"',
      bgCustom: 'Mi fondo',
      name_hongmi: 'ROZY', name_pino: 'Pino', name_ember: 'Ember', name_nimbo: 'Nimbo', name_sealo: 'Sealo', name_lumo: 'Lumo',
      name_rex: 'REX', name_tri: 'TRI', name_brachi: 'BRACHI', name_stego: 'STEGO', name_ptera: 'PTERA', name_cuby: 'CUBY', name_aura: 'AURA', name_bumper: 'BUMPER',
      name_bbik: 'BBik-bbik-i', name_obok: 'Obok-i', name_cheolkeok: 'CHEOLKEOK', name_boya: 'BOSUL', name_parksajang: 'SR. PARK', name_jinsang: 'SR. JINSANG', name_truckbot: 'TRUCK BOT',
      name_rio: 'RIO', name_roy: 'ROY', name_ember_v1: 'EMBER v1.0', name_ash: 'ASH',
      name_alice: 'ALICIA', name_rabbit: 'CONEJO BLANCO', name_red: 'CAPERUCITA', name_pinocchio: 'PINOCHO',
      name_dokkaebi: 'PEQUEÑO DOKKAEBI', name_jara: 'JARA', name_daltokki: 'CONEJO DE LA LUNA', name_littleprince: 'PRINCIPITO', name_mermaid: 'SIRENITA', name_kinto: 'KINTO', name_tori: 'TORI', name_tiko: 'TIKO',
      name_bokdwaji: 'Tongsil', name_geumbok: 'Geumbok',
      name_maltese: 'Maltés', name_panda: 'Panda', name_tiger: 'Tigre de la suerte', name_penguin: 'Pingüino',
      name_otter: 'Nutria', name_capybara: 'Capibara', name_quokka: 'Quokka', name_fennec: 'Zorro fénec',
      ps_bbik: '¡Bip! ¡Bienvenido!',
      ps_jinsang: '¡Menos copas, más éxito!', ps_cheolkeok: '¡Suerte al máximo! ¡2027!', ps_saengjon: '¡Sobrevivamos juntos!', ps_fairy: '¡Vamos a sacar una foto!',
      ps_kinto: '¡Tic! ¡Aunque se agriete, brilla más!', ps_tori: 'Zzz… ¡Dejé la luz encendida!', ps_tiko: '¡Ay, el reloj de arena otra vez al revés!',
      ps_dokkaebi: '¡Boing-boing! ¡A jugar!', ps_jara: '¡Ven, conejito!', ps_daltokki: '¡Pum, pum! ¡Pastelitos de luna!', ps_littleprince: '¿Vienes a mi pequeña estrella?', ps_mermaid: '¿Oyes las olas del mar?',
      phTitle: '¡Toca aquí para poner', phSub: 'tu foto!',
      errPng: 'No se pudo crear la foto. Inténtalo de nuevo.',
      pngDone: '✅ ¡Guardado en tu carpeta de Descargas! ¡Arrástralo a tu chat de WhatsApp!',
      pngReadyInApp: '¡Listo! Mantén pulsada la foto para guardarla en tu galería.',
      modalGuide: '👇 ¡Mantén pulsada la foto para guardarla en tu galería!',
      modalClose: '✕ Cerrar', modalCloseAria: 'Cerrar la ventana de la foto',
      modalShare: '📤 Compartir',
      modalKakao: '💬 Compartir esta tarjeta en un chat', kakaoCardAria: 'Compartir esta tarjeta en un chat',
      kakaoCardUploading: '💬 Compartiendo…', kakaoCardFallback: 'No se pudo subir tu tarjeta; enviaremos la tarjeta de saludo predeterminada de Rozy.', kakaoCardBlocked: 'Se bloqueó la ventana emergente. Permite las ventanas emergentes de este sitio y vuelve a tocar.',
      modalLine: '💚 Compartir por LINE', lineAria: 'Compartir por LINE', modalWa: '💬 Compartir por WhatsApp', waAria: 'Compartir por WhatsApp',
      shareLineMsg: '¡Guarda la foto y adjúntala en tu chat! ¡Crea tu propia tarjeta de Año Nuevo gratis! 🎍', shareWaMsg: '¡Guarda la foto y adjúntala en tu chat! ¡Crea tu propia tarjeta de Año Nuevo gratis! 🎍',
      presetAria: 'Frases rápidas', preset_0: '¡Feliz Año Nuevo!', preset_1: '¡Feliz cumpleaños!', preset_2: '¡Tú puedes!', preset_3: '¡Gracias siempre!',
      fontAria: 'Tipografía', font_default: 'Básica', font_jua: 'Jua', font_gaegu: 'Gaegu', font_dongle: 'Dongle', font_gamja: 'Gamja',
      font_songmyung: 'Songmyung', font_yeonsung: 'Yeonsung', font_blackhansans: 'Black Han Sans',
      bshapeAria: 'Forma de bocadillo', bshape_round: 'Óvalo redondo', bshape_cloud: 'Nube', bshape_shout: 'Grito',
      bubbleRotAria: 'Girar bocadillo', bubbleRotLeftAria: 'Girar bocadillo a la izquierda 10°', bubbleRotRightAria: 'Girar bocadillo a la derecha 10°', bubbleRotLeftTitle: 'Izquierda 10°', bubbleRotRightTitle: 'Derecha 10°',
      name_chonky: 'Gato Gordinflón', name_chick: 'Pollito Llorón', name_shiba: 'Shiba Guay', name_hamster: 'Hámster Musculoso',
      tag_chonky: 'GATO', tag_chick: 'POLLITO', tag_shiba: 'SHIBA', tag_hamster: 'HÁMSTER',
      ps_chonky: '¡La dieta, el año que viene... otra vez!', ps_chick: 'Lunes, no vengas por favor...', ps_shiba: '¡Nada de sermones! ¡Solo propina!', ps_hamster: '¡En 2027 lo ganamos todo!',
      pl_cheer: 'Fiesta',
      ps_cheer_geumbok: '¡Trayendo toda la suerte! ¡Viva!', ps_cheer_bokdwaji: '¡A ser rico! ¡Viva!', ps_cheer_tiger: '¡Grr! ¡Gran 2027, viva!', ps_cheer_panda: '¡Sé feliz! ¡Viva!',
      rshapeAria: 'Forma de la cinta', rshape_glass: 'Cristal', rshape_cinema: 'Cine', rshape_editorial: 'Línea dorada', rshape_neon: 'Neón', rshape_sunset: 'Atardecer', rshape_none: 'Ninguna',
      textColorAria: 'Color del texto', color_brown: 'Marrón clásico', color_black: 'Negro', color_red: 'Rojo de Año Nuevo', color_white: 'Blanco (contorno oscuro automático)', color_gold: 'Dorado',
      editDone: '✓ Listo',
      inlineInputAria: 'Editar el texto de la tarjeta', inlineSizeAria: 'Tamaño del texto', inlineSmallerAria: 'Texto más pequeño', inlineBiggerAria: 'Texto más grande',
      stickerToggle: 'Stickers', stickerToggleAria: 'Stickers — pega mini stickers en tu tarjeta',
      stickerDrawerAria: 'Cajón de stickers', stickerCloseAria: 'Cerrar cajón de stickers', stickerChipsAria: 'Elegir sticker',
      stickerMax: '¡Puedes pegar hasta 15 stickers!',
      stickerHint: '¡Toca un sticker para pegarlo en el centro! Arrástralo con el dedo a donde quieras (máx. 15)',
      stickerSelHint: 'Sticker {name} seleccionado — arrástralo y ajústalo con －/＋ · ↺/↻',
      stickerSizeAria: 'Tamaño del sticker', stickerMinusAria: 'Sticker más pequeño', stickerPlusAria: 'Sticker más grande',
      stickerRotAria: 'Rotar sticker', stickerRotLeftAria: 'Rotar sticker a la izquierda 10°', stickerRotRightAria: 'Rotar sticker a la derecha 10°',
      stickerDelete: '🗑️ Borrar', stickerDeleteAria: 'Borrar el sticker seleccionado', stickerDone: '✓ Listo', stickerDoneAria: 'Terminar de pegar stickers y volver al panel',
      st_crown: 'Corona', st_shades: 'Gafas', st_heart: 'Corazón', st_star: 'Estrella', st_bok: 'Fortuna', st_flower: 'Flor', st_bow: 'Lazo', st_sparkle: 'Destellos',
      st_party: 'Fiesta', st_clover: 'Trébol', st_cake: 'Pastel', st_gift: 'Regalo', st_money: 'Dinero', st_fire: 'Fuego', st_thumb: 'Pulgar', st_kiss: 'Beso',
      // ===== 20261229al: ✨ 미니 스티커 20종 (+팡파레 · 트럼펫 · 풍선 · 트로피 · 순수 Canvas2D) =====
      st_party_popper: 'Confeti',
      st_trumpet: 'Trompeta',
      st_balloon: 'Globo',
      st_trophy: 'Trofeo',
      // ===== 20261231bx: pestañas de stickers — Básico(20) · Invierno·Año Nuevo(22) · Deportes(8) · Personajes(18) =====
      stickerTabsAria: 'Categorías de stickers', stab_basic: 'Básico', stab_winter: 'Invierno·Año Nuevo', stab_sports: 'Deportes', stab_chars: 'Personajes',
      st_w_bungeoppang: 'Bungeoppang', st_w_hoppang: 'Pan caliente', st_w_gungoguma: 'Batata asada', st_w_eomuk: 'Pastel pescado',
      st_w_snowglobe: 'Bola de nieve', st_w_snowman: 'Muñeco', st_w_bokjumeoni: 'Bolsa fortuna', st_w_tteokguk: 'Sopa de arroz',
      st_w_cheers: '¡Salud!', st_w_santahat: 'Gorro Santa', st_w_tree: 'Árbol', st_w_tangerine: 'Mandarina',
      st_wq_tteokguk: 'Sopa de arroz', st_wq_bokjumeoni: 'Bolsa fortuna', st_wq_bungeoppang: 'Bungeoppang', st_wq_hotteok: 'Hotteok miel',
      st_wq_lantern: 'Farolillo', st_wq_sunrise: 'Primer sol', st_wq_bouquet: 'Ramo de flores', st_wq_cake: 'Pastel cumple',
      st_wq_magpie: 'Urraca bebé', st_wq_tangerine: 'Cesta mandarinas',
      st_s_soccer_ball: 'Balón fútbol', st_s_baseball: 'Béisbol', st_s_basketball: 'Baloncesto', st_s_megaphone: 'Megáfono',
      st_s_gold_medal: 'Medalla oro', st_s_shuttlecock: 'Volante', st_s_tennis_ball: 'Pelota tenis', st_s_cheer_flag: 'Bandera',
      modalImgAlt: 'Tu foto de la tarjeta de felicitación — mantén pulsada para guardar',
      vidProgress: '🎬 Creando video… {t} / {dur}s ({p}%)',
      vidFinishing: '🎬 Terminando el video… 100%',
      errVid: 'No se pudo crear el video. Inténtalo de nuevo.',
      vidSavedProgress: '✅ Guardado · {file} ({mb} MB)',
      vidDone: '✅ Video guardado — {file} ({dur}s · 12fps · {ext})',
      vidSavedOnly: '✅ Guardado · {file} ({mb} MB) — ábrelo en tu galería para enviarlo tú mismo.',
      vidUnsupported: 'Este navegador no puede crear videos. Abre con Chrome, Edge o Safari actualizados.',
      vidWebmWarn: '⚠️ Guardado como WebM — si KakaoTalk no lo acepta, envía una foto',
      errRecStart: 'No se pudo empezar a grabar: {e}',
      errPhotoType: 'Solo se pueden abrir imágenes (JPG, PNG, WEBP).',
      errPhotoSize: 'Usa una foto de menos de 40 MB.',
      errPhotoOpen: 'No se pudo abrir esta foto. ¡Elige una desde tu galería!',
      shareBtnPhoto: '📤 Enviar foto · WhatsApp', shareBtnVideo: '📤 Enviar vídeo · WhatsApp',
      shareAriaPhoto: 'Enviar la foto que acabas de crear a WhatsApp o amigos', shareAriaVideo: 'Enviar el vídeo que acabas de crear a WhatsApp o amigos', shareAria: 'Enviar la tarjeta que acabas de crear a WhatsApp o amigos',
      tag_hongmi: 'ROZY', tag_pino: 'PINO', tag_ember: 'EMBER', tag_nimbo: 'NIMBO', tag_sealo: 'SEALO', tag_lumo: 'LUMO',
      tag_rex: 'REX', tag_tri: 'TRI', tag_brachi: 'BRACHI', tag_stego: 'STEGO', tag_ptera: 'PTERA', tag_cuby: 'CUBY', tag_aura: 'AURA', tag_bumper: 'BUMPER',
      tag_bbik: 'BBIK-BBIK-I', tag_obok: 'OBOK-I', tag_cheolkeok: 'CHEOLKEOK', tag_boya: 'BOSUL', tag_parksajang: 'SR. PARK', tag_jinsang: 'SR. JINSANG', tag_truckbot: 'TRUCK BOT',
      tag_rio: 'RIO', tag_roy: 'ROY', tag_ember_v1: 'EMBER', tag_ash: 'ASH',
      tag_alice: 'ALICIA', tag_rabbit: 'CONEJO BLANCO', tag_red: 'CAPERUCITA', tag_pinocchio: 'PINOCHO',
      tag_bokdwaji: 'TONGSIL', tag_geumbok: 'GEUMBOK',
      tag_maltese: 'MALTESE', tag_panda: 'PANDA', tag_tiger: 'TIGRE DE LA SUERTE', tag_penguin: 'PINGÜINO',
      tag_otter: 'NUTRIA', tag_capybara: 'CAPIBARA', tag_quokka: 'QUOKKA', tag_fennec: 'FENEC',
      shareTitle: 'Oddling Club — Snap & Say Hi!',
      shareText: '¡Haz una foto linda y envíala! 👇',
      linkCopied: '✓ ¡Enlace copiado! Pégalo en WhatsApp o en un mensaje',
      shareFail: 'No se pudo copiar el enlace. Mantén pulsada la dirección para copiarla.',
      shareFileBlocked: 'En esta pantalla no se puede compartir el archivo directamente. Abre en otro navegador (Chrome) desde el menú ⋮ o envía la foto o el vídeo guardado desde la Galería por WhatsApp.',
      topShare: '📤 Compartir', topCopied: '✓ ¡Copiado!', topShareAria: 'Compartir el enlace de la página de la tarjeta',
      topShareTitle: 'Oddling Club — Snap & Say Hi!',
      topShareText: '¡Crea una tarjeta de Año Nuevo 2027 con la foto de tu peque y Rozy, la oveja roja! 🐑✨',
      resetTitle: 'Reiniciar', resetAria: 'Reiniciar — borrar el borrador guardado y empezar una tarjeta nueva',
      resetConfirm: '¿Borrar todo lo que has hecho y empezar una tarjeta nueva?', resetDone: '↺ De vuelta al inicio.',
      pl_flower: 'Flor', pl_v: 'V', pl_cheek: 'Cachete', pl_clap: 'Aplauso', pl_hooray: 'Viva', pl_jump: 'Salto', pl_dance: 'Baile', pl_dance_turn: 'Giro', pl_giggle: 'Risa', pl_smile: 'Sonrisa', pl_stand: 'De pie', pl_front: 'Frente', pl_side: 'Perfil', pl_curl: 'Ovillo', pl_back: 'Espalda', pl_tilt: 'Inclinado', pl_sebae: 'Saludo', pl_greet: 'Hola', pl_heart: 'Corazón', pl_pouch: 'Bolsa de suerte', pl_kiss: 'Beso', pl_belly: 'Carcajada', pl_nap: 'Siesta', pl_soar: 'Planeo', pl_flip: 'Voltereta', pl_cloudnap: 'Siesta en nube',
      pl_bok_pouch: 'Bolsa de suerte', pl_bok_coins: '¡Viva con monedas!', pl_geum_wave: 'Saludo de la suerte', pl_geum_bow: 'Reverencia',
      ps_flower: '¡Flor~', ps_v: '¡V!', ps_cheek: '¡Toc!', ps_clap: '¡Plas plas!', ps_hooray: '¡Viva!', ps_jump: '¡Salto!', ps_dance: '¡A bailar!', ps_dance_turn: '¡Bailemos!', ps_giggle: '¡Jaja!', ps_smile: '¡Genial!', ps_hi: '¡Hola!', ps_cloud_follow: '¡Sigue la nube!', ps_cloud_piece: '¡Nubecita!', ps_chubby: 'Gordito', ps_slow: 'Despacito~', ps_hello: '¡Mucho gusto!', ps_twirl: '¡Vueltas!', ps_thump: '¡Pum pum!', ps_sparkle: '¡Brillo, brillo!', ps_hop: '¡Brinco!', ps_sebae: '¡Feliz Año Nuevo~', ps_greet: '¡Hola!', ps_sebae_full: '¡Mucha suerte! ¡Gran 2027!', ps_heart: '¡Te quiero!', ps_pouch: '¡Buena suerte!', ps_kiss: '¡Muac~', ps_belly: '¡Jajaja!', ps_cuby: '¡Bip! ¡Llegó su pedido!', ps_aura: 'Aquí tiene el café que pidió.', ps_bumper: 'Eh… ¡vine a protegerlos!', ps_dino_hi: '¡Grrr! ¡Encantado!', ps_dino_yay: '¡Grrr! ¡Hurra!', ps_dino_jump: '¡Salto! ¡Grrr!', ps_dino_nap: 'Zzz… ¡siesta!', ps_dino_soar: '¡Hacia el cielo~!', ps_dino_flip: '¡Voltereta y voltereta~!', ps_dino_cloudnap: 'Siesta en la nube~',
      ps_bokdwaji: '¡Éxito y fortuna en 2027!', ps_geumbok: '¡Trayendo toda la suerte!',
      ps_maltese: '¡Alegría y sonrisas en 2027!', ps_panda: '¡Te regalo mucha suerte!', ps_tiger: '¡Grr! ¡Gran éxito en 2027!', ps_penguin: '¡Pasito a pasito con suerte!',
      ps_otter: '¡Una concha de la suerte!', ps_capybara: '¡Pura calma en 2027!', ps_quokka: '¡Solo sonrisas en 2027!', ps_fennec: '¡Brilla mucho en 2027!',
      // ===== 20261229ag: 캐릭터 편집 바 · 배경 11종(신규 5종) · 보슬이 7포즈 · 아기 엠버 6포즈 (5개 국어) =====
      charBarAria: 'Editar personaje',
      charSizeAria: 'Tamaño del personaje',
      charRotAria: 'Rotación del personaje',
      charDoneAria: 'Terminar de editar el personaje',
      leftToggle: '🐾 Amigo',
      leftToggleAria: 'Pon un amigo a la izquierda — un personaje junto a tu foto',
      leftBarAria: 'Editar amigo izquierdo',
      leftLabel: 'Amigo',
      leftSizeAria: 'Tamaño del amigo',
      leftSmaller: 'Amigo más pequeño', leftBigger: 'Amigo más grande',
      leftRotAria: 'Rotación del amigo',
      leftRotLeftAria: 'Girar amigo a la izquierda 10 grados', leftRotRightAria: 'Girar amigo a la derecha 10 grados',
      leftChange: '⇄ Cambiar', leftChangeAria: 'Cambiar el amigo izquierdo — elegir personaje',
      leftToPhoto: '✕ Volver a foto', leftToPhotoAria: 'Volver al modo foto — mi foto enmarcada',
      leftDoneAria: 'Terminar de editar el amigo izquierdo',
      leftChoiceAria: '¿Qué ponemos a la izquierda?',
      choicePhoto: '📷 Subir mi foto', choiceChar: '🐾 Poner un personaje',
      pickerAria: 'Elige un amigo para la izquierda',
      pickerTitle: '🐾 Elige un amigo',
      pickerCloseAria: 'Cerrar',
      bgPrevAria: 'Fondo anterior',
      bgNextAria: 'Fondo siguiente',
      bgHanokAria: 'Fondo: Hanok de Año Nuevo',
      bgOceanAria: 'Fondo: Amanecer',
      bgGoldenAria: 'Fondo: Noche dorada',
      bgCafeAria: 'Fondo: Café acogedor',
      bgPartyAria: 'Fondo: Fiesta de fuegos',
      theme_hanok: 'Hanok de Año Nuevo',
      theme_ocean: 'Amanecer',
      theme_golden: 'Noche dorada',
      theme_cafe: 'Café acogedor',
      theme_party: 'Fiesta de fuegos',
      themeMsg_hanok: '{name}, ¡que tengas una noche nevada acogedora!',
      themeMsgBare_hanok: '¡Que tengas una noche nevada acogedora!',
      themeMsg_ocean: '{name}, ¡brilla como el primer amanecer!',
      themeMsgBare_ocean: '¡Brilla como el primer amanecer!',
      themeMsg_golden: '{name}, ¡brilla todo el año!',
      themeMsgBare_golden: '¡Brilla todo el año!',
      themeMsg_cafe: '{name}, ¡disfruta un café calentito!',
      themeMsgBare_cafe: '¡Disfruta un café calentito!',
      themeMsg_party: '{name}, ¡hoy toca fiesta!',
      themeMsgBare_party: '¡Hoy toca fiesta!',
      // ===== 20261229al: 특이·고퀄 일러스트 배경 5종 (구름 기차 · 달나라 · 케이크성 · 눈밭 온천 · 오락실) =====
      bgCloudtrainAria: 'Fondo: Tren de Nubes',
      bgMoonAria: 'Fondo: País de la Luna',
      bgCakeAria: 'Fondo: Castillo de Pastel',
      bgOnsenAria: 'Fondo: Termas Nevadas',
      bgArcadeAria: 'Fondo: Salón Arcade',
      theme_cloudtrain: 'Tren de Nubes',
      theme_moon: 'País de la Luna',
      theme_cake: 'Castillo de Pastel',
      theme_onsen: 'Termas Nevadas',
      theme_arcade: 'Salón Arcade',
      themeMsg_cloudtrain: '{name}, ¡súbete al tren de nubes y sueña bonito!',
      themeMsg_moon: '{name}, ¡que tengas un día brillante en la Luna!',
      themeMsg_cake: '{name}, ¡un día dulce en el Castillo de Pastel!',
      themeMsg_onsen: '{name}, ¡calentito en las termas nevadas!',
      themeMsg_arcade: '{name}, ¡hoy vamos a jugar al arcade!',
      themeMsgBare_cloudtrain: '¡Súbete al tren de nubes y sueña bonito!',
      themeMsgBare_moon: '¡Que tengas un día brillante en la Luna!',
      themeMsgBare_cake: '¡Un día dulce en el Castillo de Pastel!',
      themeMsgBare_onsen: '¡Calentito en las termas nevadas!',
      themeMsgBare_arcade: '¡Hoy vamos a jugar al arcade!',
      // ===== 20261229ao: 8 fondos nuevos — fieltro de lana 3 + fantasía infantil 5 (lazy load) =====
      bgFelthanokAria: 'Fondo: Hanok de Lana',
      bgFeltsnowAria: 'Fondo: Pueblo Nevado de Punto',
      bgFeltcafeAria: 'Fondo: Café de Fieltro',
      bgThemeparkAria: 'Fondo: Parque de Atracciones',
      bgSpacestationAria: 'Fondo: Estación Espacial',
      bgLibraryAria: 'Fondo: Biblioteca Mágica',
      bgCatcafeAria: 'Fondo: Café de Gatos',
      bgStrawberryAria: 'Fondo: Granja de Fresas',
      theme_felthanok: 'Hanok de Lana',
      theme_feltsnow: 'Pueblo Nevado de Punto',
      theme_feltcafe: 'Café de Fieltro',
      theme_themepark: 'Parque de Atracciones',
      theme_spacestation: 'Estación Espacial',
      theme_library: 'Biblioteca Mágica',
      theme_catcafe: 'Café de Gatos',
      theme_strawberry: 'Granja de Fresas',
      themeMsg_felthanok: '{name}, ¡recibamos el Año Nuevo en el patio del hanok de lana!',
      themeMsg_feltsnow: '{name}, ¡el pueblo nevado de punto brilla y brilla!',
      themeMsg_feltcafe: '{name}, ¡un dulce bocado de cupcake en el café de fieltro!',
      themeMsg_themepark: '{name}, ¡vamos a jugar en el parque de atracciones pastel!',
      themeMsg_spacestation: '{name}, ¡miremos la Tierra desde la estación espacial!',
      themeMsg_library: '{name}, ¡abramos un libro en la biblioteca mágica!',
      themeMsg_catcafe: '{name}, ¡a descansar en el acogedor café de gatos!',
      themeMsg_strawberry: '{name}, ¡ven a la dulce granja de fresas!',
      themeMsgBare_felthanok: '¡Recibamos el Año Nuevo en el patio del hanok de lana!',
      themeMsgBare_feltsnow: '¡El pueblo nevado de punto brilla y brilla!',
      themeMsgBare_feltcafe: '¡Un dulce bocado de cupcake en el café de fieltro!',
      themeMsgBare_themepark: '¡Vamos a jugar en el parque de atracciones pastel!',
      themeMsgBare_spacestation: '¡Miremos la Tierra desde la estación espacial!',
      themeMsgBare_library: '¡Abramos un libro en la biblioteca mágica!',
      themeMsgBare_catcafe: '¡A descansar en el acogedor café de gatos!',
      themeMsgBare_strawberry: '¡Ven a la dulce granja de fresas!',
      bgFelthearthAria: 'Fondo: Cocina de Fogón',
      bgFeltmoonbedAria: 'Fondo: Colcha de Noche Estrellada',
      theme_felthearth: 'Cocina de Fogón',
      theme_feltmoonbed: 'Colcha de Noche Estrellada',
      themeMsg_felthearth: '{name}, ¡el fogón crepita calentito en la cocina!',
      themeMsg_feltmoonbed: '{name}, ¡dulces sueños en la colcha de noche estrellada!',
      themeMsgBare_felthearth: '¡El fogón crepita calentito en la cocina!',
      themeMsgBare_feltmoonbed: '¡Dulces sueños en la colcha de noche estrellada!',
      bgWoolmeadowAria: 'Fondo: Puente del Prado de Flores', bgWoolpineAria: 'Fondo: Sendero del Pinar', bgWooltrainAria: 'Fondo: Tren de Lana Estrellado',
      bgWoolcloudAria: 'Fondo: Aldea Nube Arcoíris', bgWoolbeachAria: 'Fondo: Playa de Lana al Atardecer', bgWoolbakeryAria: 'Fondo: Panadería de Cuento',
      theme_woolmeadow: 'Puente del Prado de Flores', theme_woolpine: 'Sendero del Pinar', theme_wooltrain: 'Tren de Lana Estrellado',
      theme_woolcloud: 'Aldea Nube Arcoíris', theme_woolbeach: 'Playa de Lana al Atardecer', theme_woolbakery: 'Panadería de Cuento',
      themeMsg_woolmeadow: '{name}, ¡crucemos el puente del prado de flores de lana!', themeMsg_woolpine: '{name}, ¡vamos a pasear por el sendero del pinar!',
      themeMsg_wooltrain: '{name}, ¡subamos al tren de lana estrellado!', themeMsg_woolcloud: '{name}, ¡ven a la aldea nube arcoíris!',
      themeMsg_woolbeach: '{name}, ¡encontrémonos en la playa de lana al atardecer!', themeMsg_woolbakery: '{name}, ¡qué rico huele el pan en la panadería de cuento!',
      themeMsgBare_woolmeadow: '¡Crucemos el puente del prado de flores de lana!', themeMsgBare_woolpine: '¡Vamos a pasear por el sendero del pinar!',
      themeMsgBare_wooltrain: '¡Subamos al tren de lana estrellado!', themeMsgBare_woolcloud: '¡Ven a la aldea nube arcoíris!',
      themeMsgBare_woolbeach: '¡Encontrémonos en la playa de lana al atardecer!', themeMsgBare_woolbakery: '¡Qué rico huele el pan en la panadería de cuento!',
      bgWoolsnowAria: 'Fondo: Castillo de Hielo Copo de Nieve', bgWooldesertAria: 'Fondo: Oasis del Desierto', bgWoolcoralAria: 'Fondo: Arrecife de Coral Submarino', bgWoolautumnAria: 'Fondo: Cascada de Arce Otoñal',
      bgWoollotusAria: 'Fondo: Estanque de Loto', bgWoolspaceAria: 'Fondo: Patio de Planetas Espaciales', bgWoolcandyAria: 'Fondo: Castillo de Caramelo y Macarons', bgWoolmushroomAria: 'Fondo: Aldea de Hongos Gigantes',
      bgWooldinoAria: 'Fondo: Jungla de Dinosaurios Arcoíris', bgWoolballoonAria: 'Fondo: Globos de Algodón de Azúcar', bgWoolblockAria: 'Fondo: Ciudad de Bloques de Madera', bgWoolbookAria: 'Fondo: Biblioteca de Cuentos Estrellada',
      theme_woolsnow: 'Castillo de Hielo Copo de Nieve', theme_wooldesert: 'Oasis del Desierto', theme_woolcoral: 'Arrecife de Coral Submarino', theme_woolautumn: 'Cascada de Arce Otoñal',
      theme_woollotus: 'Estanque de Loto', theme_woolspace: 'Patio de Planetas Espaciales', theme_woolcandy: 'Castillo de Caramelo y Macarons', theme_woolmushroom: 'Aldea de Hongos Gigantes',
      theme_wooldino: 'Jungla de Dinosaurios Arcoíris', theme_woolballoon: 'Globos de Algodón de Azúcar', theme_woolblock: 'Ciudad de Bloques de Madera', theme_woolbook: 'Biblioteca de Cuentos Estrellada',
      themeMsg_woolsnow: '{name}, ¡bienvenidos al brillante castillo de hielo copo de nieve!', themeMsg_wooldesert: '{name}, ¡ven a la aldea de tiendas del oasis del desierto!', themeMsg_woolcoral: '{name}, ¡exploremos el jardín de coral submarino!',
      themeMsg_woolautumn: '{name}, ¡crucemos el puente de piedra de la cascada de otoño!', themeMsg_woollotus: '{name}, ¡caminemos por las piedras de hojas de loto!', themeMsg_woolspace: '{name}, ¡juguemos en el patio de planetas espaciales de lana!',
      themeMsg_woolcandy: '{name}, ¡ven a jugar al castillo de caramelo y macarons!', themeMsg_woolmushroom: '{name}, ¡vamos a pasear por la aldea de hongos gigantes!', themeMsg_wooldino: '{name}, ¡rumbo a la jungla de dinosaurios arcoíris!',
      themeMsg_woolballoon: '{name}, ¡subamos al cielo en los globos de algodón de azúcar!', themeMsg_woolblock: '{name}, ¡ven a jugar en la ciudad de bloques de madera!', themeMsg_woolbook: '{name}, ¡abramos un libro en la biblioteca de cuentos estrellada!',
      themeMsgBare_woolsnow: '¡Bienvenidos al brillante castillo de hielo copo de nieve!', themeMsgBare_wooldesert: '¡Ven a la aldea de tiendas del oasis del desierto!', themeMsgBare_woolcoral: '¡Exploremos el jardín de coral submarino!',
      themeMsgBare_woolautumn: '¡Crucemos el puente de piedra de la cascada de otoño!', themeMsgBare_woollotus: '¡Caminemos por las piedras de hojas de loto!', themeMsgBare_woolspace: '¡Juguemos en el patio de planetas espaciales de lana!',
      themeMsgBare_woolcandy: '¡Ven a jugar al castillo de caramelo y macarons!', themeMsgBare_woolmushroom: '¡Vamos a pasear por la aldea de hongos gigantes!', themeMsgBare_wooldino: '¡Rumbo a la jungla de dinosaurios arcoíris!',
      themeMsgBare_woolballoon: '¡Subamos al cielo en los globos de algodón de azúcar!', themeMsgBare_woolblock: '¡Ven a jugar en la ciudad de bloques de madera!', themeMsgBare_woolbook: '¡Abramos un libro en la biblioteca de cuentos estrellada!',
      name_feltrex: 'Rex', tag_feltrex: 'Rex',
      pl_rx_hi: 'Hola', pl_rx_smile: 'Sonrisa enorme', pl_rx_freeze: '¡Congelado!',
      ps_rx_hi: '¡Hola! ¡Encantado de conocerte!', ps_rx_smile: '¡Ji, ji! ¡Vamos a jugar!', ps_rx_freeze: '¡Q-quieto! ¡Qué susto!',
      name_boya7: 'BOSUL',
      name_babyember: 'Bebé Ember',
      tag_boya7: 'BOSUL',
      tag_babyember: 'Bebé Ember',
      pl_boya_hi: '¡Hola!',
      pl_boya_happy: '¡Yupi!',
      pl_boya_shy: '¿Eh?',
      pl_boya_pout: '¡Enfadado!',
      pl_boya_sleepy: 'Sueño',
      pl_boya_thanks: '¡Gracias!',
      pl_boya_candy: 'Caramelo',
      pl_em_ok: 'OK',
      pl_em_lol: 'Jaja',
      pl_em_shock: '¡Sorpresa!',
      pl_em_angry: '¡Hmp!',
      pl_em_sleepy: 'Sueño',
      pl_em_cheer: '¡Ánimo!',
      ps_boya_hi: '¡Hola! ¡Qué alegría!',
      ps_boya_happy: '¡Yupi! ¡Qué divertido!',
      ps_boya_shy: '¿Eh…? ¿Qué pasa?',
      ps_boya_pout: '¡Hmp! ¡Estoy enfadado!',
      ps_boya_sleepy: 'Uaaah… qué sueño…',
      ps_boya_thanks: '¡Gracias, gracias!',
      ps_boya_candy: '¡Caramelo de fresa, ñam!',
      ps_em_ok: '¡OK! ¡Vamos!',
      ps_em_lol: '¡Jajaja!',
      ps_em_shock: '¡Uy! ¡Qué susto!',
      ps_em_angry: '¡Hmp! ¡Estoy enfadado!',
      ps_em_sleepy: 'Uaaah… qué sueño…',
      ps_em_cheer: '¡Ánimo! ¡Tú puedes!',
      // ===== 20261229aj: 🏆 60배틀 S급 12마리 × 2포즈 = 24컷 (친구들 탭 추가) =====
      name_ongeulbok: 'Ongeulbok', tag_ongeulbok: 'ONGEULBOK',
      name_gampposil: 'Gampposil', tag_gampposil: 'GAMPPOSIL',
      name_bodeumkong: 'Bodeumkong', tag_bodeumkong: 'BODEUMKONG',
      name_kkubeoksoe: 'Kkubeoksoe', tag_kkubeoksoe: 'KKUBEOKSOE',
      name_chambokman: 'Chambokman', tag_chambokman: 'CHAMBOKMAN',
      name_peolleokssi: 'Peolleokssi', tag_peolleokssi: 'PEOLLEOKSSI',
      name_patoge: 'Patoge', tag_patoge: 'PATOGE',
      name_seuchimchi: 'Seuchimchi', tag_seuchimchi: 'SEUCHIMCHI',
      name_paru: 'Paru', tag_paru: 'PARU',
      name_ropi: 'Ropi', tag_ropi: 'ROPI',
      name_ulli: 'Ulli', tag_ulli: 'ULLI',
      name_leti: 'Leti', tag_leti: 'LETI',
      pl_ob_p1: 'Tapa saltando', pl_ob_p2: '¡Viva!',
      ps_ob_p1: '¡Tanta suerte que la tapa no para de saltar!', ps_ob_p2: '¡Chin-chin! ¡Viva!',
      pl_gp_p1: 'Pulgar arriba', pl_gp_p2: 'Reverencia',
      ps_gp_p1: '¡Este año llega un buen caqui!', ps_gp_p2: '¡Feliz Año Nuevo!',
      pl_bk_p1: 'Sonrisa', pl_bk_p2: 'Saludo',
      ps_bk_p1: '¡Seamos felices todos juntos en familia!', ps_bk_p2: '¡Hola~ seamos felices!',
      pl_kb_p1: 'Reverencia', pl_kb_p2: 'Salto',
      ps_kb_p1: '¡Feliz Año Nuevo, con mucho cariño!', ps_kb_p2: '¡Ánimo este año también!',
      pl_cm_p1: 'Aguante', pl_cm_p2: 'Suspiro',
      ps_cm_p1: 'Ah~ ya veo, ya veo^^', ps_cm_p2: 'Uff… déjalo estar',
      pl_pk_p1: 'Trabajando', pl_pk_p2: '¡A casa!',
      ps_pk_p1: '¡Bienvenido~ (alma ya de salida)', ps_pk_p2: '¡A casa~!!',
      pl_pt_p1: 'Sonrisita', pl_pt_p2: 'Siesta',
      ps_pt_p1: '¿Plan cancelado? Qué pena (genial)', ps_pt_p2: 'No me busquéis…',
      pl_sc_p1: 'Sin blanca', pl_sc_p2: '¡Sueldo!',
      ps_sc_p1: 'Entró el sueldo… ¿y ya se fue?', ps_sc_p2: '¡Por fin llegó…!',
      pl_pr_p1: 'Distraído', pl_pr_p2: 'Corazón',
      ps_pr_p1: 'Estoy… distraído pensando en ti.', ps_pr_p2: '¡Me gustas!',
      pl_rp_p1: 'Tímido', pl_rp_p2: 'Guiño',
      ps_rp_p1: 'Me arreglé en vano. Hoy iba a verte.', ps_rp_p2: '¡Llegaste!',
      pl_ul_p1: 'Inquieto', pl_ul_p2: 'Enfadado',
      ps_ul_p1: '¿Por qué se me enreda el corazón solo delante de ti?', ps_ul_p2: '¡Hmph, no sé!',
      pl_lt_p1: 'Abrazo', pl_lt_p2: 'Hola',
      ps_lt_p1: 'El saludo más tierno que llegó a tu día.', ps_lt_p2: '¡Gracias!',
      // ===== 20261229al: 예비 S- 6마리 × 2포즈 = 12컷 (친구들 탭 추가) =====
      name_neppaka: 'Neppaka', tag_neppaka: 'NEPPAKA',
      name_mashu: 'Mashu', tag_mashu: 'MASHU',
      name_maedeupdam: 'Maedeupdam', tag_maedeupdam: 'MAEDEUPDAM',
      name_naeiljjin: 'Naeiljjin', tag_naeiljjin: 'NAEILJJIN',
      name_pista: 'Pista', tag_pista: 'PISTA',
      name_kkosundeok: 'Kkosundeok', tag_kkosundeok: 'KKOSUNDEOK',
      pl_np_p1: '¡Sí!', pl_np_p2: 'Reverencia',
      ps_np_p1: '¡Sí! (Ni idea de qué hablabas)', ps_np_p2: '¡¡Sí!! (Primero una gran reverencia)',
      pl_ms_p1: 'Ojitos', pl_ms_p2: 'Derretido',
      ps_ms_p1: 'Con tus elogios me derretí todito.', ps_ms_p2: 'Mmm… me derretí del todo~',
      pl_md_p1: 'Lazo', pl_md_p2: 'Saludo',
      ps_md_p1: 'Que nuestro buen lazo dure mucho, mucho.', ps_md_p2: '¡Buen lazo, para siempre~!',
      pl_nj_p1: 'Descarado', pl_nj_p2: 'Guiño',
      ps_nj_p1: 'La dieta es cosa del yo de mañana', ps_nj_p2: '¡De verdad empiezo mañana!',
      pl_pi_p1: 'Bocadito', pl_pi_p2: 'Salto',
      ps_pi_p1: 'Si te sientes mal, descansa lo que dura un bocado.', ps_pi_p2: '¡Solo un bocado rápido!',
      pl_ks_p1: 'Granito', pl_ks_p2: 'Salto',
      ps_ks_p1: '¡Las pequeñas suertes juntas hacen una gran felicidad!', ps_ks_p2: '¡Llévate un poco de suerte!',
    },
    ja: {
      docTitle: 'キャラクターと写真を撮ろう — ふしぎな国の友だち',
      metaDesc: '写真とオッドリングの友だちを1枚のカードに配置して、ポーズを選んで写真（JPEG）や動画（12fps）で保存できるお祝いカード。写真は端末の中だけで処理されます。',
      langAria: '言語', langNameKo: '韓国語',
      homeLink: 'ホーム', homeAria: 'ホーム — メインページに戻る',
      easyBtn: 'かんたん', easyAria: 'かんたんカード — 選んで名前を書くだけで3秒完成',
      photoBtn: '📷 自分の写真', bgPhotoBtn: '🖼️ 背景写真', bgPhotoAria: '背景写真を選ぶ',
      kakaoPhotoTip: '💡 ギャラリーの写真はすぐ使えます！撮影は ⋮ → ブラウザで開く',
      kakaosaveTitle: '🎬 カカオトーク内では動画を保存できません',
      kakaosaveSub: 'Chromeで開けば、すぐに動画を保存できます！',
      kakaosaveNote: '※ Chromeでもう一度写真を追加してください',
      kakaosaveGo: '🌐 Chromeで開いて保存',
      kakaosaveClose: '閉じる', kakaosaveCloseAria: '案内を閉じる',
      kakaosaveManual: '開かないとき：⋮ → 別のブラウザで開く',
      ffTitle: 'Chrome・Safariで保存してください',
      ffSub: 'Firefoxの動画はカカオトークで開けません。',
      ffPhoto: '📸 写真として保存',
      ffChrome: '🌐 Chromeで開く',
      ffCopy: 'リンクをコピー',
      ffCopied: 'コピーしました ✓',
      ffCloseAria: '閉じる',
      gifKakaoBtn: '💬 動くカードをシェア', gifBuilding: '🎞️ 動くカードを作成中…', gifBuildFail: '動くカードを作れませんでした。少ししてからもう一度タップしてください。', gifUploadFail: 'カードをシェアできませんでした。少ししてからもう一度タップしてください。',
      namePh: '名前', nameAria: '名前（任意）', nameHintPreview: '💬 文字',
      msgPh: 'メッセージ', msgAria: 'メッセージ（任意）', bubbleAria: '吹き出しのセリフ',
      frameSizeLabel: '写真の枠', frameSizeAria: '写真の枠のサイズ', frameMinusAria: '写真の枠を小さく', framePlusAria: '写真の枠を大きく',
      frameRotAria: '写真の枠を回す', frameRotLeftAria: '写真の枠を左に10度回す', frameRotRightAria: '写真の枠を右に10度回す',
      frameRotLeftTitle: '左へ10°', frameRotRightTitle: '右へ10°',
      frameShapesAria: '写真の枠の形', shape_torn: '破れた紙', shape_circle: '丸', shape_heart: 'ハート', shape_star: '星', shape_polaroid: 'ポラロイド', shape_gold: '金の額縁', shape_wood: '木の額縁', shape_stamp: '切手の縁', shape_film: 'フィルムストリップ', shape_cloud: 'ふわふわ雲',
      ribbonGripAria: 'リボンを動かすつまみ', ribbonGripTitle: 'ドラッグしてリボンを動かす',
      mascotPrevAria: '前のキャラクター', mascotNextAria: '次のキャラクター', posePrevAria: '前のポーズ', poseNextAria: '次のポーズ',
      charRotLeftAria: 'キャラを左に10度回す', charRotRightAria: 'キャラを右に10度回す',
      charRotLeftTitle: '左へ10°', charRotRightTitle: '右へ10°', flipAria: 'キャラを左右反転',
      nameDefault: '',
      stageAria: 'お祝いカードのプレビュー。写真やキャラクターをドラッグで移動、ピンチやホイールで大きさを調整できます。リボンはドラッグで移動、タップでその場で3行まで文字を直せます。写真の枠をタップすると大きさ・回転・形のバーが出ます。',
      stageSecAria: 'お祝いカードのプレビュー', panelAria: 'カードを作る',
      mascotStripAria: 'キャラクターを選ぶ — 横にスワイプ',
      poseStripAria: 'ポーズ',
      auto: '✨ おまかせ', charLabel: 'キャラ', charSmaller: 'キャラを小さく', charBigger: 'キャラを大きく',
      flip: '↔', bgAria: '背景',
      bgCheerAria: '背景：にじの村', bgBirthdayAria: '背景：きのこのお城', bgPraiseAria: '背景：魔法の森',
      bgNewyearAria: '背景：新春',
      bgSpringAria: '背景：桜', bgWinterAria: '背景：雪の村',
      theme_cheer: 'にじの村', theme_birthday: 'きのこのお城', theme_praise: '魔法の森', theme_newyear: '新春',
      theme_spring: '桜', theme_winter: '雪の村',
      themeMsg_cheer: '{voc}、がんばって！応援してるよ！',
      themeMsg_birthday: '{voc}、お誕生日おめでとう！',
      themeMsg_praise: '{voc}、すごいね！',
      themeMsg_newyear: '{name}、2027 あけましておめでとう！',
      themeMsgBare_newyear: '2027 あけましておめでとう！',
      themeMsg_spring: '{name}、今日も素敵な一日を！',
      themeMsgBare_spring: '今日も素敵な一日を！',
      themeMsg_winter: '{name}、あたたかい冬を！',
      themeMsgBare_winter: 'あたたかい冬を！',
      themeMsgBare_cheer: 'がんばって！応援してるよ！',
      themeMsgBare_birthday: 'お誕生日おめでとう！',
      themeMsgBare_praise: 'すごいね！',
      pngBtn: '📷 写真を保存', vidBtn: '🎬 動画保存',
      worldTabsAria: 'カテゴリーを選ぶ', world_popular: '福・人気', world_comic: 'コミック', world_healing: '癒し動物', world_oddling: 'オドリング', world_dino: '恐竜', world_fairy: '童話', world_bbik: 'BBik-bbik-i',
      worldMore: 'もっと ▾', worldLess: '閉じる ▴', privacyPolicy: 'プライバシーポリシー', termsOfUse: '利用規約',
      a2hsBtn: 'ホーム',
      a2hsAria: 'ホーム画面に追加 — アプリとしてインストールする方法',
      a2hsTitle: '📲 ホーム画面に追加', a2hsSub: '3ステップでカンタン！',
      a2hsNote: '追加したら、ホーム画面のカメラのアイコンをタップしてアプリみたいに開けます！',
      a2hsClose: 'OK', a2hsCloseAria: '案内を閉じる',
      a2hsSafe: '※ 初回インストール時に「アプリのスキャン推奨」が表示されたら、「アプリをスキャン」を押しても安全です！',
      a2hsIos1: '共有ボタン（□↑）をタップ', a2hsIos2: '「ホーム画面に追加」を選ぶ', a2hsIos3: '右上の「追加」をタップ',
      a2hsKakao1: '右下の ⋮ をタップ', a2hsKakao2: '「別のブラウザで開く」を選ぶ', a2hsKakao3: '開いたブラウザで「ホーム画面に追加」をタップ',
      a2hsGen1: '右上の ⋮ をタップ', a2hsGen2: '「ホーム画面に追加」（アプリをインストール）を選ぶ', a2hsGen3: '「追加」をタップ',
      bgCustom: '背景写真',
      name_hongmi: 'ロージー', name_pino: 'ピノ', name_ember: 'エンバー', name_nimbo: 'ニンボ', name_sealo: 'シーロ', name_lumo: 'ルモ',
      name_rex: 'レックス', name_tri: 'トリ', name_brachi: 'ブラキ', name_stego: 'ステゴ', name_ptera: 'プテラ', name_cuby: 'キュビ', name_aura: 'アウラ', name_bumper: 'バンパー',
      name_bbik: 'BBik-bbik-i', name_obok: 'Obok-i', name_cheolkeok: 'CHEOLKEOK', name_boya: 'BOSUL', name_parksajang: 'パク店長', name_jinsang: 'クレーマーおじさん', name_truckbot: 'トラックロボ',
      name_rio: 'リオ', name_roy: 'ロイ', name_ember_v1: 'エンバー v1.0', name_ash: 'アッシュ',
      name_alice: 'アリス', name_rabbit: '白うさぎ', name_red: '赤ずきん', name_pinocchio: 'ピノキオ',
      name_dokkaebi: 'ちびドッケビ', name_jara: '別注部のスッポン', name_daltokki: '月うさぎ', name_littleprince: '小さな王子さま', name_mermaid: '人魚姫', name_kinto: 'キント', name_tori: 'トリ', name_tiko: 'ティコ',
      name_bokdwaji: 'トンシル', name_geumbok: 'クムボギ',
      name_maltese: 'マルチーズ', name_panda: 'パンダ', name_tiger: '福とら', name_penguin: 'ペンギン',
      name_otter: 'カワウソ', name_capybara: 'カピバラ', name_quokka: 'クオッカ', name_fennec: 'フェネック',
      ps_bbik: 'ピッ！いらっしゃいませ！',
      ps_jinsang: '酒より金で大当たりしろ！', ps_cheolkeok: '今年の運気フルアップ！', ps_saengjon: '一緒に生き延びよう！', ps_fairy: '一緒に写真を撮ろう！',
      ps_kinto: 'トン！ひび割れても、もっとキラキラ！', ps_tori: 'すやすや… ランタンつけておいたよ！', ps_tiko: 'あっ、砂時計また逆さま？！',
      ps_dokkaebi: 'ぴょんぴょん！いたずらしよ！', ps_jara: 'うさぎさん、一緒に行こう！', ps_daltokki: 'トントン！お月見団子をつこう！', ps_littleprince: 'ぼくの星に遊びにおいでよ！', ps_mermaid: '波の音が聞こえる？',
      phTitle: 'ここをタップして', phSub: '写真を入れてね！',
      errPng: '写真を作れませんでした。もう一度お試しください。',
      pngDone: '✅ ダウンロードフォルダに保存しました！LINEのトークにそのままドラッグ＆ドロップしてください！',
      pngReadyInApp: '完成しました！写真を長押ししてギャラリーに保存してください！',
      modalGuide: '👇 写真を長押ししてギャラリーに保存してください！',
      modalClose: '✕ 閉じる', modalCloseAria: '写真ウィンドウを閉じる',
      modalShare: '📤 シェア',
      modalKakao: '💬 このカードをトークで送る', kakaoCardAria: 'このカードをトークで送る',
      kakaoCardUploading: '💬 送信中…', kakaoCardFallback: 'カードをアップロードできなかったため、ロージーの基本挨拶カードで送ります。', kakaoCardBlocked: 'ポップアップがブロックされました。このサイトのポップアップを許可して、もう一度タップしてください。',
      modalLine: '💚 LINEで送る', lineAria: 'LINEで送る', modalWa: '💬 WhatsAppで送る', waAria: 'WhatsAppで送る',
      shareLineMsg: '写真を保存して、LINEのトークに添付してね！あなたも無料で年賀状を作ってみてね 🎍', shareWaMsg: '写真を保存して、トークに添付してね！あなたも無料で年賀状を作ってみてね 🎍',
      presetAria: 'よく使う文句', preset_0: 'あけましておめでとう！', preset_1: 'お誕生日おめでとう！', preset_2: '今日もファイト！', preset_3: 'いつもありがとう！',
      fontAria: 'フォント', font_default: '基本', font_jua: 'ジュア', font_gaegu: 'ケグ', font_dongle: 'ドングル', font_gamja: 'カムジャ',
      font_songmyung: 'ソンミョン', font_yeonsung: 'ヨンソン', font_blackhansans: 'ブラックハンサンス',
      bshapeAria: 'ふきだしの形', bshape_round: 'まるい楕円', bshape_cloud: 'もくもく雲', bshape_shout: 'キラッと叫び',
      bubbleRotAria: 'ふきだし回転', bubbleRotLeftAria: 'ふきだしを左に10度回転', bubbleRotRightAria: 'ふきだしを右に10度回転', bubbleRotLeftTitle: '左に10°', bubbleRotRightTitle: '右に10°',
      name_chonky: 'ぽっちゃり猫', name_chick: '泣き虫ひよこ', name_shiba: 'サングラス柴', name_hamster: '筋肉ハムスター',
      tag_chonky: 'ぽっちゃり猫', tag_chick: '泣き虫ひよこ', tag_shiba: 'サングラス柴', tag_hamster: '筋肉ハムスター',
      ps_chonky: '今年もダイエットは来年から！', ps_chick: '月曜日、来ないで…', ps_shiba: 'お小言は結構！お小遣いだけ！', ps_hamster: '2027年は全部勝つぞ！',
      pl_cheer: 'お祝い',
      ps_cheer_geumbok: '福ぜんぶ呼び込みます！万歳！', ps_cheer_bokdwaji: 'お金持ち！万歳！', ps_cheer_tiger: 'ガオー！大当たり万歳！', ps_cheer_panda: '幸せに！万歳！',
      rshapeAria: 'リボンの形', rshape_glass: 'ガラス', rshape_cinema: '映画字幕', rshape_editorial: 'ゴールドライン', rshape_neon: 'ネオン', rshape_sunset: 'サンセット', rshape_none: 'なし',
      textColorAria: '文字の色', color_brown: 'ベーシックブラウン', color_black: '黒', color_red: '新年レッド', color_white: '白（濃い縁取り自動）', color_gold: 'ゴールド',
      editDone: '✓ 完了',
      inlineInputAria: 'カードの文字を編集', inlineSizeAria: '文字サイズ', inlineSmallerAria: '文字を小さく', inlineBiggerAria: '文字を大きく',
      stickerToggle: 'シール', stickerToggleAria: 'シール — カードに可愛いミニシールを貼る',
      stickerDrawerAria: 'シール棚', stickerCloseAria: 'シール棚を閉じる', stickerChipsAria: 'シールを選ぶ',
      stickerMax: 'シールは最大15枚まで貼れます！',
      stickerHint: 'シールをタップでカード中央にペタッ！指でドラッグしてどこへでも動かせます（最大15枚）',
      stickerSelHint: '「{name}」シールを選択中 — ドラッグで移動、下の －/＋・↺/↻ で調整',
      stickerSizeAria: 'シールの大きさ', stickerMinusAria: 'シールを小さく', stickerPlusAria: 'シールを大きく',
      stickerRotAria: 'シールを回転', stickerRotLeftAria: 'シールを左に10度回転', stickerRotRightAria: 'シールを右に10度回転',
      stickerDelete: '🗑️ 削除', stickerDeleteAria: '選択したシールを削除', stickerDone: '✓ 完了', stickerDoneAria: 'シール貼りを終えてパネルに戻る',
      st_crown: '王冠', st_shades: 'サングラス', st_heart: 'ハート', st_star: '星', st_bok: '福', st_flower: '花', st_bow: 'リボン', st_sparkle: 'キラキラ',
      st_party: 'クラッカー', st_clover: '四つ葉', st_cake: 'ケーキ', st_gift: 'プレゼント', st_money: 'お金袋', st_fire: '炎', st_thumb: 'グッド', st_kiss: 'キス',
      // ===== 20261229al: ✨ 미니 스티커 20종 (+팡파레 · 트럼펫 · 풍선 · 트로피 · 순수 Canvas2D) =====
      st_party_popper: 'ポッパー',
      st_trumpet: 'トランペット',
      st_balloon: '風船',
      st_trophy: 'トロフィー',
      // ===== 20261231bx: シール分類 4タブ — 基本(20) · 冬・新年(22) · スポーツ(8) · キャラ(18) =====
      stickerTabsAria: 'シールの分類', stab_basic: '基本', stab_winter: '冬・新年', stab_sports: 'スポーツ', stab_chars: 'キャラ',
      st_w_bungeoppang: 'たい焼き', st_w_hoppang: 'ホッパン', st_w_gungoguma: '焼きいも', st_w_eomuk: 'かまぼこ串',
      st_w_snowglobe: 'スノーグローブ', st_w_snowman: '雪だるま', st_w_bokjumeoni: '福袋', st_w_tteokguk: 'トック',
      st_w_cheers: '乾杯', st_w_santahat: 'サンタ帽', st_w_tree: 'ツリー', st_w_tangerine: 'みかん',
      st_wq_tteokguk: 'トック', st_wq_bokjumeoni: '福袋', st_wq_bungeoppang: 'たい焼き', st_wq_hotteok: 'はちみつホットク',
      st_wq_lantern: '灯籠', st_wq_sunrise: '初日の出', st_wq_bouquet: '花束', st_wq_cake: 'バースデーケーキ',
      st_wq_magpie: '子カササギ', st_wq_tangerine: 'みかん籠',
      st_s_soccer_ball: 'サッカーボール', st_s_baseball: '野球ボール', st_s_basketball: 'バスケボール', st_s_megaphone: 'メガホン',
      st_s_gold_medal: '金メダル', st_s_shuttlecock: 'シャトル', st_s_tennis_ball: 'テニスボール', st_s_cheer_flag: '応援旗',
      modalImgAlt: '作ったばかりのお祝いカードの写真 — 長押しで保存できます',
      vidProgress: '🎬 動画を作成中… {t} / {dur}秒 ({p}%)',
      vidFinishing: '🎬 動画を仕上げ中… 100%',
      errVid: '動画を作れませんでした。もう一度お試しください。',
      vidSavedProgress: '✅ 保存完了 · {file} ({mb} MB)',
      vidDone: '✅ 動画を保存しました — {file} ({dur}秒・12fps・{ext})',
      vidSavedOnly: '✅ 保存完了 · {file} ({mb} MB) — ギャラリーから直接送ってください！',
      vidUnsupported: 'このブラウザは動画作成に対応していません。最新の Chrome・Edge・Safari でお試しください。',
      vidWebmWarn: '⚠️ WebMで保存されました — カカオトークで開けない時は写真で送ってください',
      errRecStart: '録画を開始できませんでした: {e}',
      errPhotoType: '画像ファイル（JPG・PNG・WEBP）のみ対応しています。',
      errPhotoSize: '40MB以下の写真を選んでください。',
      errPhotoOpen: '写真を開けませんでした。ギャラリーから選んでみてください！',
      shareBtnPhoto: '📤 写真をシェア · LINE/友だち', shareBtnVideo: '📤 動画をシェア · LINE/友だち',
      shareAriaPhoto: '作ったばかりの写真をLINEや友だちに送る', shareAriaVideo: '作ったばかりの動画をLINEや友だちに送る', shareAria: '作ったばかりのカードをLINEや友だちに送る',
      tag_hongmi: 'ロージー', tag_pino: 'ピノ', tag_ember: 'エンバー', tag_nimbo: 'ニンボ', tag_sealo: 'シーロ', tag_lumo: 'ルモ',
      tag_rex: 'レックス', tag_tri: 'トリ', tag_brachi: 'ブラキ', tag_stego: 'ステゴ', tag_ptera: 'プテラ', tag_cuby: 'キュビ', tag_aura: 'アウラ', tag_bumper: 'バンパー',
      tag_bbik: 'BBik-bbik-i', tag_obok: 'Obok-i', tag_cheolkeok: 'CHEOLKEOK', tag_boya: 'BOSUL', tag_parksajang: 'パク店長', tag_jinsang: 'クレーマー', tag_truckbot: 'トラックロボ',
      tag_rio: 'リオ', tag_roy: 'ロイ', tag_ember_v1: 'エンバー', tag_ash: 'アッシュ',
      tag_alice: 'アリス', tag_rabbit: '白うさぎ', tag_red: '赤ずきん', tag_pinocchio: 'ピノキオ',
      tag_bokdwaji: 'トンシル', tag_geumbok: 'クムボギ',
      tag_maltese: 'マルチーズ', tag_panda: 'パンダ', tag_tiger: '福とら', tag_penguin: 'ペンギン',
      tag_otter: 'カワウソ', tag_capybara: 'カピバラ', tag_quokka: 'クオッカ', tag_fennec: 'フェネック',
      shareTitle: 'Oddling Club — Snap & Say Hi!',
      shareText: 'かわいい写真を撮って送ってみて！ 👇',
      linkCopied: '✓ リンクをコピーしました！LINEやメッセージに貼り付けてね',
      shareFail: 'リンクをコピーできませんでした。アドレスを長押ししてコピーしてください。',
      shareFileBlocked: 'この画面ではファイルを直接共有できません。右上の ⋮ → 別のブラウザ（Chrome）で開くか、保存した写真・動画をギャラリーからLINEで送ってください！',
      topShare: '📤 共有', topCopied: '✓ コピー済', topShareAria: 'カードページのリンクを共有',
      topShareTitle: 'Oddling Club — Snap & Say Hi!',
      topShareText: 'お子さまの写真と2027年の赤い羊ロージーで、新年のお祝いカードを作ってみてね！🐑✨',
      resetTitle: '最初から', resetAria: '最初から — 保存した下書きを消して新しいカードを作る',
      resetConfirm: 'これまでに作ったカードを消して、最初から作り直しますか？', resetDone: '↺ 最初の画面に戻りました。',
      pl_flower: 'お花', pl_v: 'ピース', pl_cheek: 'ほっぺ', pl_clap: '拍手', pl_hooray: 'バンザイ', pl_jump: 'ジャンプ', pl_dance: 'ダンス', pl_dance_turn: 'ターン', pl_giggle: 'わらい', pl_smile: 'にっこり', pl_stand: 'たつ', pl_front: '正面', pl_side: 'よこ顔', pl_curl: 'まるまり', pl_back: 'うしろ姿', pl_tilt: 'ななめ', pl_sebae: 'お辞儀', pl_greet: 'あいさつ', pl_heart: 'ハート', pl_pouch: '福袋', pl_kiss: '投げキス', pl_belly: '大笑い', pl_nap: 'お昼寝', pl_soar: '滑空', pl_flip: '宙返り', pl_cloudnap: '雲の上でお昼寝',
      pl_bok_pouch: '福袋', pl_bok_coins: '金貨バンザイ', pl_geum_wave: '大当たり招き', pl_geum_bow: 'お辞儀',
      ps_flower: 'お花〜', ps_v: 'ピース！', ps_cheek: 'ぷにっ！', ps_clap: 'パチパチ！', ps_hooray: 'バンザイ！', ps_jump: 'ジャンプ！', ps_dance: 'たのしい〜', ps_dance_turn: 'いっしょに踊ろう！', ps_giggle: 'ふふふ', ps_smile: '最高！', ps_hi: 'やっほー！', ps_cloud_follow: '雲についておいで〜', ps_cloud_piece: '雲のかけら〜', ps_chubby: 'ぽてぽて', ps_slow: 'のんびり〜', ps_hello: 'はじめまして！', ps_twirl: 'くるくる', ps_thump: 'ドキドキ', ps_sparkle: 'キラキラ', ps_hop: 'ぴょん！', ps_sebae: 'あけましておめでとう〜', ps_greet: 'こんにちは！', ps_sebae_full: '福たっぷり！大当たり！', ps_heart: 'だいすき！', ps_pouch: '福をどうぞ！', ps_kiss: 'ちゅっ〜', ps_belly: 'あはは！', ps_cuby: 'ピピッ！お届けに来ました！', ps_aura: 'ご注文のコーヒーです。', ps_bumper: 'あの…守りに来ました！', ps_dino_hi: 'ガオー！はじめまして！', ps_dino_yay: 'ガオー！バンザイ！', ps_dino_jump: 'ぴょん！ガオー！', ps_dino_nap: 'すやすや…お昼寝！', ps_dino_soar: '空へシューッ！', ps_dino_flip: 'くるりん～！', ps_dino_cloudnap: '雲の上でお昼寝～',
      ps_bokdwaji: '今年はお金持ち！大当たり！', ps_geumbok: '福ぜんぶ呼び込みます！',
      ps_maltese: '今年も幸せいっぱい！', ps_panda: '福ぶくろをどうぞ！', ps_tiger: 'ガオー！2027大当たり！', ps_penguin: 'よちよち良いことばかり！',
      ps_otter: '福の貝をどうぞ！', ps_capybara: '今年もゆるっと癒やし！', ps_quokka: '笑顔あふれる一年に！', ps_fennec: 'キラキラ輝く一年に！',
      // ===== 20261229ag: 캐릭터 편집 바 · 배경 11종(신규 5종) · 보슬이 7포즈 · 아기 엠버 6포즈 (5개 국어) =====
      charBarAria: 'キャラクター編集',
      charSizeAria: 'キャラクターの大きさ',
      charRotAria: 'キャラクターの回転',
      charDoneAria: 'キャラクター編集を終える',
      leftToggle: '🐾 なかま',
      leftToggleAria: '左になかまを入れる — 写真の代わりにキャラを並べます',
      leftBarAria: '左のなかま編集',
      leftLabel: 'なかま',
      leftSizeAria: 'なかまの大きさ',
      leftSmaller: 'なかまを小さく', leftBigger: 'なかまを大きく',
      leftRotAria: 'なかまの回転',
      leftRotLeftAria: 'なかまを左に10度回す', leftRotRightAria: 'なかまを右に10度回す',
      leftChange: '⇄ 変更', leftChangeAria: '左のなかまを変える — キャラを選ぶ',
      leftToPhoto: '✕ 写真にもどる', leftToPhotoAria: '写真モードにもどる — 写真のフレーム',
      leftDoneAria: '左のなかま編集を終える',
      leftChoiceAria: '左に何を入れますか？',
      choicePhoto: '📷 写真を選ぶ', choiceChar: '🐾 キャラを入れる',
      pickerAria: '左のなかまを選ぶ',
      pickerTitle: '🐾 左のなかまを選ぶ',
      pickerCloseAria: '閉じる',
      bgPrevAria: '前の背景',
      bgNextAria: '次の背景',
      bgHanokAria: '背景：新春韓屋',
      bgOceanAria: '背景：日の出',
      bgGoldenAria: '背景：ゴールデンナイト',
      bgCafeAria: '背景：ぬくもりカフェ',
      bgPartyAria: '背景：花火パーティー',
      theme_hanok: '新春韓屋',
      theme_ocean: '日の出',
      theme_golden: 'ゴールデンナイト',
      theme_cafe: 'ぬくもりカフェ',
      theme_party: '花火パーティー',
      themeMsg_hanok: '{name}、あたたかな雪の夜を！',
      themeMsgBare_hanok: 'あたたかな雪の夜を！',
      themeMsg_ocean: '{name}、初日の出のように輝こう！',
      themeMsgBare_ocean: '初日の出のように輝こう！',
      themeMsg_golden: '{name}、金色に輝く一年を！',
      themeMsgBare_golden: '金色に輝く一年を！',
      themeMsg_cafe: '{name}、あたたかいコーヒーでひと息！',
      themeMsgBare_cafe: 'あたたかいコーヒーでひと息！',
      themeMsg_party: '{name}、今日はパーティーだ！',
      themeMsgBare_party: '今日はパーティーだ！',
      // ===== 20261229al: 특이·고퀄 일러스트 배경 5종 (구름 기차 · 달나라 · 케이크성 · 눈밭 온천 · 오락실) =====
      bgCloudtrainAria: '背景：雲の汽車',
      bgMoonAria: '背景：お月さまの国',
      bgCakeAria: '背景：ケーキ城',
      bgOnsenAria: '背景：雪の露天風呂',
      bgArcadeAria: '背景：ゲームセンター',
      theme_cloudtrain: '雲の汽車',
      theme_moon: 'お月さまの国',
      theme_cake: 'ケーキ城',
      theme_onsen: '雪の露天風呂',
      theme_arcade: 'ゲームセンター',
      themeMsg_cloudtrain: '{name}、雲の汽車に乗って素敵な夢を見てね！',
      themeMsg_moon: '{name}、お月さまの国でキラキラな一日を！',
      themeMsg_cake: '{name}、甘いケーキ城で幸せな一日を！',
      themeMsg_onsen: '{name}、雪の露天風呂であったまろう！',
      themeMsg_arcade: '{name}、今日はゲームセンターで遊ぼう！',
      themeMsgBare_cloudtrain: '雲の汽車に乗って素敵な夢を見てね！',
      themeMsgBare_moon: 'お月さまの国でキラキラな一日を！',
      themeMsgBare_cake: '甘いケーキ城で幸せな一日を！',
      themeMsgBare_onsen: '雪の露天風呂であったまろう！',
      themeMsgBare_arcade: '今日はゲームセンターで遊ぼう！',
      // ===== 20261229ao: 新背景 8種 — 羊毛フェルト・毛糸 3 + 子どもたちの人気ファンタジー 5 (lazy load) =====
      bgFelthanokAria: '背景：毛糸の韓屋',
      bgFeltsnowAria: '背景：ニット雪の村',
      bgFeltcafeAria: '背景：フェルトカフェ',
      bgThemeparkAria: '背景：遊園地',
      bgSpacestationAria: '背景：宇宙ステーション',
      bgLibraryAria: '背景：魔法の図書館',
      bgCatcafeAria: '背景：猫カフェ',
      bgStrawberryAria: '背景：いちご農園',
      theme_felthanok: '毛糸の韓屋',
      theme_feltsnow: 'ニット雪の村',
      theme_feltcafe: 'フェルトカフェ',
      theme_themepark: '遊園地',
      theme_spacestation: '宇宙ステーション',
      theme_library: '魔法の図書館',
      theme_catcafe: '猫カフェ',
      theme_strawberry: 'いちご農園',
      themeMsg_felthanok: '{name}、毛糸の韓屋の庭でお正月を迎えよう！',
      themeMsg_feltsnow: '{name}、ニットの雪の村がきらきら光ってるよ！',
      themeMsg_feltcafe: '{name}、フェルトカフェで甘いカップケーキをひとくち！',
      themeMsg_themepark: '{name}、パステル遊園地で思いきり遊ぼう！',
      themeMsg_spacestation: '{name}、宇宙ステーションから地球を見てみよう！',
      themeMsg_library: '{name}、魔法の図書館で本をひらこう！',
      themeMsg_catcafe: '{name}、ぽかぽかの猫カフェでひと休み！',
      themeMsg_strawberry: '{name}、甘いいちご農園に遊びに来たよ！',
      themeMsgBare_felthanok: '毛糸の韓屋の庭でお正月を迎えよう！',
      themeMsgBare_feltsnow: 'ニットの雪の村がきらきら光ってるよ！',
      themeMsgBare_feltcafe: 'フェルトカフェで甘いカップケーキをひとくち！',
      themeMsgBare_themepark: 'パステル遊園地で思いきり遊ぼう！',
      themeMsgBare_spacestation: '宇宙ステーションから地球を見てみよう！',
      themeMsgBare_library: '魔法の図書館で本をひらこう！',
      themeMsgBare_catcafe: 'ぽかぽかの猫カフェでひと休み！',
      themeMsgBare_strawberry: '甘いいちご農園に遊びに来たよ！',
      bgFelthearthAria: '背景：かまど台所',
      bgFeltmoonbedAria: '背景：星夜のお布団',
      theme_felthearth: 'かまど台所',
      theme_feltmoonbed: '星夜のお布団',
      themeMsg_felthearth: '{name}、かまどの火がぽかぽかだよ！',
      themeMsg_feltmoonbed: '{name}、星夜のお布団でぬくぬくおやすみ！',
      themeMsgBare_felthearth: 'かまどの火がぽかぽかだよ！',
      themeMsgBare_feltmoonbed: '星夜のお布団でぬくぬくおやすみ！',
      bgWoolmeadowAria: '背景：花畑の木の橋', bgWoolpineAria: '背景：松林の小道', bgWooltrainAria: '背景：星夜の毛糸列車',
      bgWoolcloudAria: '背景：虹の雲の村', bgWoolbeachAria: '背景：夕焼けの羊毛ビーチ', bgWoolbakeryAria: '背景：おとぎのパン屋さん',
      theme_woolmeadow: '花畑の木の橋', theme_woolpine: '松林の小道', theme_wooltrain: '星夜の毛糸列車',
      theme_woolcloud: '虹の雲の村', theme_woolbeach: '夕焼けの羊毛ビーチ', theme_woolbakery: 'おとぎのパン屋さん',
      themeMsg_woolmeadow: '{name}、毛糸の花畑の木の橋をわたろう！', themeMsg_woolpine: '{name}、松林の小道をさんぽしよう！',
      themeMsg_wooltrain: '{name}、星夜の毛糸列車にのって出発！', themeMsg_woolcloud: '{name}、虹の雲の村に遊びに来たよ！',
      themeMsg_woolbeach: '{name}、夕焼けの羊毛ビーチで会おうね！', themeMsg_woolbakery: '{name}、おとぎのパン屋さんは焼きたてのいいにおい！',
      themeMsgBare_woolmeadow: '毛糸の花畑の木の橋をわたろう！', themeMsgBare_woolpine: '松林の小道をさんぽしよう！',
      themeMsgBare_wooltrain: '星夜の毛糸列車にのって出発！', themeMsgBare_woolcloud: '虹の雲の村に遊びに来たよ！',
      themeMsgBare_woolbeach: '夕焼けの羊毛ビーチで会おうね！', themeMsgBare_woolbakery: 'おとぎのパン屋さんは焼きたてのいいにおい！',
      bgWoolsnowAria: '背景：雪の結晶 氷のお城', bgWooldesertAria: '背景：砂漠のオアシス', bgWoolcoralAria: '背景：海のサンゴ礁', bgWoolautumnAria: '背景：紅葉の滝',
      bgWoollotusAria: '背景：蓮の池', bgWoolspaceAria: '背景：宇宙の惑星あそび場', bgWoolcandyAria: '背景：おかしとマカロンのお城', bgWoolmushroomAria: '背景：巨大きのこの村',
      bgWooldinoAria: '背景：にじいろ恐竜ジャングル', bgWoolballoonAria: '背景：わたあめ気球', bgWoolblockAria: '背景：木のブロックの街', bgWoolbookAria: '背景：星あかりの絵本図書館',
      theme_woolsnow: '雪の結晶 氷のお城', theme_wooldesert: '砂漠のオアシス', theme_woolcoral: '海のサンゴ礁', theme_woolautumn: '紅葉の滝',
      theme_woollotus: '蓮の池', theme_woolspace: '宇宙の惑星あそび場', theme_woolcandy: 'おかしとマカロンのお城', theme_woolmushroom: '巨大きのこの村',
      theme_wooldino: 'にじいろ恐竜ジャングル', theme_woolballoon: 'わたあめ気球', theme_woolblock: '木のブロックの街', theme_woolbook: '星あかりの絵本図書館',
      themeMsg_woolsnow: '{name}、きらきら雪の結晶 氷のお城に来たよ！', themeMsg_wooldesert: '{name}、砂漠のオアシス テントの村へ遊びに来たよ！', themeMsg_woolcoral: '{name}、海のサンゴ礁のお庭をたんけんしよう！',
      themeMsg_woolautumn: '{name}、紅葉の滝の石橋をわたろう！', themeMsg_woollotus: '{name}、蓮の池のはすの飛び石をあるこう！', themeMsg_woolspace: '{name}、毛糸の宇宙 惑星あそび場であそぼう！',
      themeMsg_woolcandy: '{name}、おかしとマカロンのお城へ遊びに来たよ！', themeMsg_woolmushroom: '{name}、巨大きのこの村をさんぽしよう！', themeMsg_wooldino: '{name}、にじいろ恐竜ジャングルへしゅっぱつ！',
      themeMsg_woolballoon: '{name}、わたあめ気球にのって空へ出発！', themeMsg_woolblock: '{name}、木のブロックの街であそぼう！', themeMsg_woolbook: '{name}、星あかりの絵本図書館で本をひらこう！',
      themeMsgBare_woolsnow: 'きらきら雪の結晶 氷のお城に来たよ！', themeMsgBare_wooldesert: '砂漠のオアシス テントの村へ遊びに来たよ！', themeMsgBare_woolcoral: '海のサンゴ礁のお庭をたんけんしよう！',
      themeMsgBare_woolautumn: '紅葉の滝の石橋をわたろう！', themeMsgBare_woollotus: '蓮の池のはすの飛び石をあるこう！', themeMsgBare_woolspace: '毛糸の宇宙 惑星あそび場であそぼう！',
      themeMsgBare_woolcandy: 'おかしとマカロンのお城へ遊びに来たよ！', themeMsgBare_woolmushroom: '巨大きのこの村をさんぽしよう！', themeMsgBare_wooldino: 'にじいろ恐竜ジャングルへしゅっぱつ！',
      themeMsgBare_woolballoon: 'わたあめ気球にのって空へ出発！', themeMsgBare_woolblock: '木のブロックの街であそぼう！', themeMsgBare_woolbook: '星あかりの絵本図書館で本をひらこう！',
      name_feltrex: 'レックス', tag_feltrex: 'レックス',
      pl_rx_hi: 'こんにちは', pl_rx_smile: 'にっこり', pl_rx_freeze: 'こおり！',
      ps_rx_hi: 'こんにちは！あえてうれしい！', ps_rx_smile: 'えへへ！いっしょにあそぼ！', ps_rx_freeze: 'こ、こおり！びっくりした！',
      name_boya7: 'ボスル',
      name_babyember: 'ベビーエンバー',
      tag_boya7: 'BOSUL',
      tag_babyember: 'Baby Ember',
      pl_boya_hi: 'はーい！',
      pl_boya_happy: 'やったー！',
      pl_boya_shy: 'え？',
      pl_boya_pout: 'ぷんぷん！',
      pl_boya_sleepy: 'ねむねむ',
      pl_boya_thanks: 'ありがとう！',
      pl_boya_candy: 'キャンディ',
      pl_em_ok: 'OK',
      pl_em_lol: 'わはは',
      pl_em_shock: 'びっくり！',
      pl_em_angry: 'ふん！',
      pl_em_sleepy: 'ねむねむ',
      pl_em_cheer: 'がんばれ！',
      ps_boya_hi: 'やっほー！あえてうれしい！',
      ps_boya_happy: 'やったー！たのしい！',
      ps_boya_shy: 'え…？なあに？',
      ps_boya_pout: 'ふん！ぷんぷん！',
      ps_boya_sleepy: 'ふわぁ…ねむい…',
      ps_boya_thanks: 'ありがとう、ありがとう！',
      ps_boya_candy: 'いちごアメ、おいしい！',
      ps_em_ok: 'OK！まかせて！',
      ps_em_lol: 'わははは！',
      ps_em_shock: 'うわっ！びっくり！',
      ps_em_angry: 'ふん！ぷんぷん！',
      ps_em_sleepy: 'ふわぁ…ねむい…',
      ps_em_cheer: 'ファイト！おうえんする！',
      // ===== 20261229aj: 🏆 60배틀 S급 12마리 × 2포즈 = 24컷 (친구들 탭 추가) =====
      name_ongeulbok: 'オングルボク', tag_ongeulbok: 'オングルボク',
      name_gampposil: 'ガムポシル', tag_gampposil: 'ガムポシル',
      name_bodeumkong: 'ポドゥムコン', tag_bodeumkong: 'ポドゥムコン',
      name_kkubeoksoe: 'クボクセ', tag_kkubeoksoe: 'クボクセ',
      name_chambokman: 'チャムボクマン', tag_chambokman: 'チャムボクマン',
      name_peolleokssi: 'ポルロクシ', tag_peolleokssi: 'ポルロクシ',
      name_patoge: 'パトゲ', tag_patoge: 'パトゲ',
      name_seuchimchi: 'スチムチ', tag_seuchimchi: 'スチムチ',
      name_paru: 'パル', tag_paru: 'パル',
      name_ropi: 'ロピ', tag_ropi: 'ロピ',
      name_ulli: 'ウリ', tag_ulli: 'ウリ',
      name_leti: 'レティ', tag_leti: 'レティ',
      pl_ob_p1: 'フタぴょこ', pl_ob_p2: 'バンザイ',
      ps_ob_p1: '福があふれてフタがぴょこぴょこ！', ps_ob_p2: '大当たりバンバン！',
      pl_gp_p1: 'グッド', pl_gp_p2: 'おじぎ',
      ps_gp_p1: '今年はいい柿がぴったり来るよ！', ps_gp_p2: 'あけましておめでとう！',
      pl_bk_p1: 'にっこり', pl_bk_p2: '手ふり',
      ps_bk_p1: '家族みんなで幸せになろう！', ps_bk_p2: 'やっほー、幸せになろうね！',
      pl_kb_p1: 'おじぎ', pl_kb_p2: 'ジャンプ',
      ps_kb_p1: '明けましておめでとうございます！', ps_kb_p2: '今年もがんばるぞ！',
      pl_cm_p1: 'がまん', pl_cm_p2: 'ため息',
      ps_cm_p1: 'あ〜そういうことね^^', ps_cm_p2: 'はぁ…もうやめとく',
      pl_pk_p1: '営業中', pl_pk_p2: '退勤',
      ps_pk_p1: 'いらっしゃいませ〜（魂は退勤）', ps_pk_p2: '退勤だ〜！！',
      pl_pt_p1: 'にやり', pl_pt_p2: 'おひるね',
      ps_pt_p1: '約束キャンセル？あー残念（やった）', ps_pt_p2: '誰も探さないで…',
      pl_sc_p1: 'すかんぴん', pl_sc_p2: '給料日',
      ps_sc_p1: '給料入った…出てった？', ps_sc_p2: 'やっと来た…！',
      pl_pr_p1: 'ぼんやり', pl_pr_p2: 'ハート',
      ps_pr_p1: '今…君のこと考えててぼーっとした。', ps_pr_p2: '好きだよ！',
      pl_rp_p1: 'てれ', pl_rp_p2: 'ウインク',
      ps_rp_p1: 'なんとなくおめかししたの。君に会う日だから。', ps_rp_p2: '来たね！',
      pl_ul_p1: 'もじもじ', pl_ul_p2: 'ぷんぷん',
      ps_ul_p1: '君の前でだけなんで心が絡まるの？', ps_ul_p2: 'ふん、知らない！',
      pl_lt_p1: 'ハグ', pl_lt_p2: 'こんにちは',
      ps_lt_p1: 'あなたの一日に届いた一番やさしい挨拶。', ps_lt_p2: 'ありがとう！',
      // ===== 20261229al: 예비 S- 6마리 × 2포즈 = 12컷 (친구들 탭 추가) =====
      name_neppaka: 'ネパカ', tag_neppaka: 'ネパカ',
      name_mashu: 'マシュ', tag_mashu: 'マシュ',
      name_maedeupdam: 'メドゥプダム', tag_maedeupdam: 'メドゥプダム',
      name_naeiljjin: 'ネイルチン', tag_naeiljjin: 'ネイルチン',
      name_pista: 'ピスタ', tag_pista: 'ピスタ',
      name_kkosundeok: 'コスンドク', tag_kkosundeok: 'コスンドク',
      pl_np_p1: 'はい！', pl_np_p2: 'ぺこり',
      ps_np_p1: 'はい！（言ってる意味は不明）', ps_np_p2: 'はい！！（とりあえず深くおじぎ）',
      pl_ms_p1: '半目', pl_ms_p2: 'とろけ',
      ps_ms_p1: '君に褒められて、とろけちゃった。', ps_ms_p2: 'うーん…すっかりとろけちゃった〜',
      pl_md_p1: 'ご縁', pl_md_p2: 'ごあいさつ',
      ps_md_p1: '良いご縁が長く続きますように。', ps_md_p2: '良いご縁、末長く〜',
      pl_nj_p1: 'どや顔', pl_nj_p2: 'ウインク',
      ps_nj_p1: 'ダイエットは明日の私がやる', ps_nj_p2: '明日から本気出す！',
      pl_pi_p1: 'ひとくち', pl_pi_p2: 'ぴょん',
      ps_pi_p1: '気分が落ち込んだら、ひとくち分だけ休もう。', ps_pi_p2: 'ちょっとひとくちだけ！',
      pl_ks_p1: 'お米', pl_ks_p2: 'ジャンプ',
      ps_ks_p1: '小さな福も集めれば大きな幸せ！', ps_ks_p2: '福を持っていってね！',
    },
    zh: {
      docTitle: '和角色合影 — 奇幻王国的小伙伴',
      metaDesc: '把一张照片和奥德林朋友放进同一张卡片，选好姿势，直接保存为照片（JPEG）或视频（12fps）。照片只在你的设备上处理。',
      langAria: '语言', langNameKo: '韩语',
      homeLink: '首页', homeAria: '首页 — 返回主页',
      easyBtn: '简易', easyAria: '简易卡片 — 选一张卡，写上名字就完成',
      photoBtn: '📷 我的照片', bgPhotoBtn: '🖼️ 背景照片', bgPhotoAria: '选择背景照片',
      kakaoPhotoTip: '💡 相册照片可直接使用！要现拍请点 ⋮ → 在浏览器中打开',
      kakaosaveTitle: '🎬 在 KakaoTalk 内无法保存视频',
      kakaosaveSub: '用 Chrome 打开，马上就能保存视频！',
      kakaosaveNote: '※ 请在 Chrome 中再添加一次照片',
      kakaosaveGo: '🌐 用 Chrome 打开并保存',
      kakaosaveClose: '关闭', kakaosaveCloseAria: '关闭指引',
      kakaosaveManual: '打不开时：⋮ → 在其他浏览器中打开',
      ffTitle: '请在 Chrome 或 Safari 中保存',
      ffSub: 'Firefox 的视频在 KakaoTalk 里打不开。',
      ffPhoto: '📸 保存为照片',
      ffChrome: '🌐 用 Chrome 打开',
      ffCopy: '复制链接',
      ffCopied: '已复制 ✓',
      ffCloseAria: '关闭',
      gifKakaoBtn: '💬 分享动态卡片', gifBuilding: '🎞️ 正在制作动态卡片…', gifBuildFail: '动态卡片制作失败。请稍后再点一次。', gifUploadFail: '卡片分享失败。请稍后再点一次。',
      namePh: '名字', nameAria: '名字（选填）', nameHintPreview: '💬 文字',
      msgPh: '留言（选填）', msgAria: '留言（选填）', bubbleAria: '对话气泡台词',
      frameSizeLabel: '相框', frameSizeAria: '相框大小', frameMinusAria: '缩小相框', framePlusAria: '放大相框',
      frameRotAria: '旋转相框', frameRotLeftAria: '相框向左旋转10度', frameRotRightAria: '相框向右旋转10度',
      frameRotLeftTitle: '向左10°', frameRotRightTitle: '向右10°',
      frameShapesAria: '相框形状', shape_torn: '撕边纸', shape_circle: '圆形', shape_heart: '爱心', shape_star: '星星', shape_polaroid: '拍立得', shape_gold: '金色相框', shape_wood: '木质相框', shape_stamp: '邮票边框', shape_film: '胶片条', shape_cloud: '蓬松云朵',
      ribbonGripAria: '移动丝带手柄', ribbonGripTitle: '拖动以移动丝带',
      mascotPrevAria: '上一个角色', mascotNextAria: '下一个角色', posePrevAria: '上一个姿势', poseNextAria: '下一个姿势',
      charRotLeftAria: '角色向左旋转10度', charRotRightAria: '角色向右旋转10度',
      charRotLeftTitle: '向左10°', charRotRightTitle: '向右10°', flipAria: '左右翻转角色',
      nameDefault: '',
      stageAria: '祝福卡片预览。拖动照片或角色可移动，双指或滚轮可缩放。拖动丝带可移动，轻点可当场修改最多三行文字。轻点相框可打开大小、旋转、形状调节条。',
      stageSecAria: '祝福卡片预览', panelAria: '制作卡片',
      mascotStripAria: '选择角色 — 横向滑动',
      poseStripAria: '动作姿势',
      auto: '✨ 自动', charLabel: '角色', charSmaller: '缩小角色', charBigger: '放大角色',
      flip: '↔', bgAria: '背景',
      bgCheerAria: '背景：彩虹小村', bgBirthdayAria: '背景：蘑菇宫殿', bgPraiseAria: '背景：魔法森林',
      bgNewyearAria: '背景：新年',
      bgSpringAria: '背景：樱花', bgWinterAria: '背景：雪村',
      theme_cheer: '彩虹小村', theme_birthday: '蘑菇宫殿', theme_praise: '魔法森林', theme_newyear: '新年',
      theme_spring: '樱花', theme_winter: '雪村',
      themeMsg_cheer: '{voc}，加油！我看好你！',
      themeMsg_birthday: '{voc}，生日快乐！',
      themeMsg_praise: '{voc}，太棒了！',
      themeMsg_newyear: '{name}，2027 新年快乐！',
      themeMsgBare_newyear: '2027 新年快乐！',
      themeMsg_spring: '{name}，祝你今天开心！',
      themeMsgBare_spring: '祝你今天开心！',
      themeMsg_winter: '{name}，温暖过冬！',
      themeMsgBare_winter: '温暖过冬！',
      themeMsgBare_cheer: '加油！我看好你！',
      themeMsgBare_birthday: '生日快乐！',
      themeMsgBare_praise: '太棒了！',
      pngBtn: '📷 保存照片', vidBtn: '🎬 保存视频',
      worldTabsAria: '选择分类', world_popular: '福气·人气', world_comic: '搞笑', world_healing: '治愈动物', world_oddling: '奥德林', world_dino: '恐龙', world_fairy: '童话', world_bbik: 'BBik-bbik-i',
      worldMore: '更多 ▾', worldLess: '收起 ▴', privacyPolicy: '隐私政策', termsOfUse: '使用条款',
      a2hsBtn: '添加',
      a2hsAria: '添加到主屏幕 — 查看如何像应用一样安装',
      a2hsTitle: '📲 添加到主屏幕', a2hsSub: '三步就好！',
      a2hsNote: '添加后，点主屏幕上的相机图标就能像应用一样打开！',
      a2hsClose: '知道了', a2hsCloseAria: '关闭说明',
      a2hsSafe: '※ 首次安装时若出现「建议进行应用扫描」提示，点「扫描应用」也很安全！',
      a2hsIos1: '点分享按钮（□↑）', a2hsIos2: '选择「添加到主屏幕」', a2hsIos3: '点右上角的「添加」',
      a2hsKakao1: '点右下角的 ⋮', a2hsKakao2: '选择「在其他浏览器中打开」', a2hsKakao3: '在浏览器中点「添加到主屏幕」',
      a2hsGen1: '点右上角的 ⋮', a2hsGen2: '选择「添加到主屏幕」（安装应用）', a2hsGen3: '点「添加」',
      bgCustom: '自选背景',
      name_hongmi: '罗西', name_pino: '皮诺', name_ember: '恩柏', name_nimbo: '宁博', name_sealo: '希洛', name_lumo: '露莫',
      name_rex: '雷克斯', name_tri: '特里', name_brachi: '布拉奇', name_stego: '斯特戈', name_ptera: '普特拉', name_cuby: '库比', name_aura: '奥拉', name_bumper: '邦珀',
      name_bbik: 'BBik-bbik-i', name_obok: 'Obok-i', name_cheolkeok: 'CHEOLKEOK', name_boya: 'BOSUL', name_parksajang: '朴社长', name_jinsang: '找茬大叔', name_truckbot: '卡车机器人',
      name_rio: '里奥', name_roy: '罗伊', name_ember_v1: '恩伯 v1.0', name_ash: '阿什',
      name_alice: '爱丽丝', name_rabbit: '白兔', name_red: '小红帽', name_pinocchio: '匹诺曹',
      name_dokkaebi: '小妖怪', name_jara: '鳖丞相', name_daltokki: '月兔', name_littleprince: '小王子', name_mermaid: '人鱼公主', name_kinto: '金托', name_tori: '托里', name_tiko: '蒂科',
      name_bokdwaji: '通实', name_geumbok: '金福',
      name_maltese: '马尔济斯', name_panda: '熊猫', name_tiger: '福虎', name_penguin: '企鹅',
      name_otter: '水獭', name_capybara: '水豚', name_quokka: '短尾矮袋鼠', name_fennec: '耳廓狐',
      ps_bbik: '哔！欢迎光临！',
      ps_jinsang: '今年少喝酒，发大财！', ps_cheolkeok: '今年运势满级！大发！', ps_saengjon: '一起活下去吧！', ps_fairy: '一起拍张照吧！',
      ps_kinto: '嗒！就算裂了也更闪亮！', ps_tori: '呼噜…灯笼我点好啦！', ps_tiko: '啊，沙漏又翻倒啦？！',
      ps_dokkaebi: '蹦蹦！来玩耍吧！', ps_jara: '兔子呀，一起走吧！', ps_daltokki: '咚咚！一起捣月糕吧！', ps_littleprince: '要来我的小星球玩吗？', ps_mermaid: '听见海浪的声音了吗？',
      phTitle: '点击这里', phSub: '添加你的照片！',
      errPng: '照片生成失败，请再试一次。',
      pngDone: '✅ 已保存到“下载”文件夹！直接把它拖进 WhatsApp 聊天窗口吧！',
      pngReadyInApp: '完成啦！长按照片保存到相册吧！',
      modalGuide: '👇 长按照片保存到相册吧！',
      modalClose: '✕ 关闭', modalCloseAria: '关闭照片窗口',
      modalShare: '📤 分享',
      modalKakao: '💬 在聊天中分享这张卡', kakaoCardAria: '在聊天中分享这张卡',
      kakaoCardUploading: '💬 正在分享…', kakaoCardFallback: '卡片上传失败，将改用罗西默认问候卡发送。', kakaoCardBlocked: '弹窗被拦截了。请允许此网站的弹窗后再点一次。',
      modalLine: '💚 用 LINE 分享', lineAria: '用 LINE 分享', modalWa: '💬 用 WhatsApp 分享', waAria: '用 WhatsApp 分享',
      shareLineMsg: '先保存照片，再在聊天里发送吧！你也可以免费做一张新年祝福卡 🎍', shareWaMsg: '先保存照片，再在聊天里发送吧！你也可以免费做一张新年祝福卡 🎍',
      presetAria: '常用语', preset_0: '新年快乐！', preset_1: '生日快乐！', preset_2: '今天也加油！', preset_3: '一直谢谢你！',
      fontAria: '字体', font_default: '默认', font_jua: 'Jua', font_gaegu: 'Gaegu', font_dongle: 'Dongle', font_gamja: 'Gamja',
      font_songmyung: '宋明', font_yeonsung: '延成', font_blackhansans: '黑韩体',
      bshapeAria: '气泡形状', bshape_round: '圆椭圆', bshape_cloud: '软软云朵', bshape_shout: '闪亮呼喊',
      bubbleRotAria: '旋转气泡', bubbleRotLeftAria: '气泡向左旋转10度', bubbleRotRightAria: '气泡向右旋转10度', bubbleRotLeftTitle: '向左10°', bubbleRotRightTitle: '向右10°',
      name_chonky: '胖胖猫', name_chick: '爱哭小鸡', name_shiba: '墨镜柴犬', name_hamster: '肌肉仓鼠',
      tag_chonky: '胖胖猫', tag_chick: '爱哭小鸡', tag_shiba: '墨镜柴犬', tag_hamster: '肌肉仓鼠',
      ps_chonky: '今年的减肥也从明年开始！', ps_chick: '周一你别来…', ps_shiba: '别说教！只要零花钱！', ps_hamster: '2027全都赢下来！',
      pl_cheer: '庆祝',
      ps_cheer_geumbok: '把好运全都招来！万岁！', ps_cheer_bokdwaji: '发大财！万岁！', ps_cheer_tiger: '嗷呜！大发万岁！', ps_cheer_panda: '要幸福哦！万岁！',
      rshapeAria: '丝带形状', rshape_glass: '玻璃', rshape_cinema: '电影字幕', rshape_editorial: '金线', rshape_neon: '霓虹', rshape_sunset: '日落', rshape_none: '无',
      textColorAria: '文字颜色', color_brown: '经典棕', color_black: '黑色', color_red: '新年红', color_white: '白色（自动深色描边）', color_gold: '金色',
      editDone: '✓ 完成',
      inlineInputAria: '修改卡片文字', inlineSizeAria: '文字大小', inlineSmallerAria: '文字变小', inlineBiggerAria: '文字变大',
      stickerToggle: '贴纸', stickerToggleAria: '贴纸 — 在卡片上贴可爱的迷你贴纸',
      stickerDrawerAria: '贴纸抽屉', stickerCloseAria: '关闭贴纸抽屉', stickerChipsAria: '选择贴纸',
      stickerMax: '贴纸最多可以贴 15 个！',
      stickerHint: '点一下贴纸就会贴到卡片中央！用手指拖到任何位置（最多 15 个）',
      stickerSelHint: '已选中「{name}」贴纸 — 拖动移动，用下方 －/＋ · ↺/↻ 调整',
      stickerSizeAria: '贴纸大小', stickerMinusAria: '缩小贴纸', stickerPlusAria: '放大贴纸',
      stickerRotAria: '旋转贴纸', stickerRotLeftAria: '贴纸向左旋转10度', stickerRotRightAria: '贴纸向右旋转10度',
      stickerDelete: '🗑️ 删除', stickerDeleteAria: '删除选中的贴纸', stickerDone: '✓ 完成', stickerDoneAria: '结束贴纸编辑并返回面板',
      st_crown: '皇冠', st_shades: '墨镜', st_heart: '爱心', st_star: '星星', st_bok: '福', st_flower: '花朵', st_bow: '蝴蝶结', st_sparkle: '闪光',
      st_party: '彩炮', st_clover: '四叶草', st_cake: '蛋糕', st_gift: '礼物', st_money: '钱袋', st_fire: '火焰', st_thumb: '点赞', st_kiss: '亲吻',
      // ===== 20261229al: ✨ 미니 스티커 20종 (+팡파레 · 트럼펫 · 풍선 · 트로피 · 순수 Canvas2D) =====
      st_party_popper: '礼花筒',
      st_trumpet: '小号',
      st_balloon: '气球',
      st_trophy: '奖杯',
      // ===== 20261231bx: 贴纸 4 个分类 — 基础(20) · 冬·新年(22) · 运动(8) · 角色(18) =====
      stickerTabsAria: '贴纸分类', stab_basic: '基础', stab_winter: '冬·新年', stab_sports: '运动', stab_chars: '角色',
      st_w_bungeoppang: '鲷鱼烧', st_w_hoppang: '热包子', st_w_gungoguma: '烤红薯', st_w_eomuk: '鱼糕串',
      st_w_snowglobe: '水晶球', st_w_snowman: '雪人', st_w_bokjumeoni: '福袋', st_w_tteokguk: '年糕汤',
      st_w_cheers: '干杯', st_w_santahat: '圣诞帽', st_w_tree: '圣诞树', st_w_tangerine: '橘子',
      st_wq_tteokguk: '年糕汤', st_wq_bokjumeoni: '福袋', st_wq_bungeoppang: '鲷鱼烧', st_wq_hotteok: '蜂蜜糖饼',
      st_wq_lantern: '油灯', st_wq_sunrise: '初日', st_wq_bouquet: '花束', st_wq_cake: '生日蛋糕',
      st_wq_magpie: '小喜鹊', st_wq_tangerine: '橘子篮',
      st_s_soccer_ball: '足球', st_s_baseball: '棒球', st_s_basketball: '篮球', st_s_megaphone: '应援喇叭',
      st_s_gold_medal: '金牌', st_s_shuttlecock: '羽毛球', st_s_tennis_ball: '网球', st_s_cheer_flag: '应援旗',
      modalImgAlt: '刚做好的祝福卡片照片 — 长按可保存',
      vidProgress: '🎬 正在制作视频… {t} / {dur}秒 ({p}%)',
      vidFinishing: '🎬 视频收尾中… 100%',
      errVid: '视频生成失败，请再试一次。',
      vidSavedProgress: '✅ 已保存 · {file} ({mb} MB)',
      vidDone: '✅ 视频已保存 — {file} ({dur}秒 · 12fps · {ext})',
      vidSavedOnly: '✅ 已保存 · {file} ({mb} MB) — 请在相册中直接发送！',
      vidUnsupported: '此浏览器不支持制作视频，请使用最新版 Chrome、Edge 或 Safari。',
      vidWebmWarn: '⚠️ 已保存为 WebM — KakaoTalk 打不开时请用照片发送',
      errRecStart: '无法开始录制：{e}',
      errPhotoType: '仅支持图片文件（JPG·PNG·WEBP）。',
      errPhotoSize: '请选择 40MB 以下的照片。',
      errPhotoOpen: '无法打开这张照片。请从相册中选择吧！',
      shareBtnPhoto: '📤 分享照片 · WhatsApp', shareBtnVideo: '📤 分享视频 · WhatsApp',
      shareAriaPhoto: '把刚做好的照片发给 WhatsApp 或朋友', shareAriaVideo: '把刚做好的视频发给 WhatsApp 或朋友', shareAria: '把刚做好的卡片发给 WhatsApp 或朋友',
      tag_hongmi: '罗西', tag_pino: '皮诺', tag_ember: '恩柏', tag_nimbo: '宁博', tag_sealo: '希洛', tag_lumo: '露莫',
      tag_rex: '雷克斯', tag_tri: '特里', tag_brachi: '布拉奇', tag_stego: '斯特戈', tag_ptera: '普特拉', tag_cuby: '库比', tag_aura: '奥拉', tag_bumper: '邦珀',
      tag_bbik: 'BBik-bbik-i', tag_obok: 'Obok-i', tag_cheolkeok: 'CHEOLKEOK', tag_boya: 'BOSUL', tag_parksajang: '朴社长', tag_jinsang: '找茬大叔', tag_truckbot: '卡车机器人',
      tag_rio: '里奥', tag_roy: '罗伊', tag_ember_v1: '恩伯', tag_ash: '阿什',
      tag_alice: '爱丽丝', tag_rabbit: '白兔', tag_red: '小红帽', tag_pinocchio: '匹诺曹',
      tag_bokdwaji: '通实', tag_geumbok: '金福',
      tag_maltese: '马尔济斯', tag_panda: '熊猫', tag_tiger: '福虎', tag_penguin: '企鹅',
      tag_otter: '水獭', tag_capybara: '水豚', tag_quokka: '短尾矮袋鼠', tag_fennec: '耳廓狐',
      shareTitle: 'Oddling Club — Snap & Say Hi!',
      shareText: '拍张可爱照片发给朋友吧！ 👇',
      linkCopied: '✓ 链接已复制！粘贴到 WhatsApp 或短信里',
      shareFail: '链接复制失败，请长按地址手动复制。',
      shareFileBlocked: '此画面无法直接共享文件。请点右上角 ⋮ → 用其他浏览器（Chrome）打开，或从相册把保存好的照片·视频发到 WhatsApp！',
      topShare: '📤 分享', topCopied: '✓ 已复制', topShareAria: '分享卡片页面链接',
      topShareTitle: 'Oddling Club — Snap & Say Hi!',
      topShareText: '用孩子的照片和 2027 年的幸运小羊罗西，做一张新年祝福卡吧！🐑✨',
      resetTitle: '重置', resetAria: '重置 — 清除已保存的草稿，重新做一张卡片',
      resetConfirm: '要清除目前做好的卡片，重新开始吗？', resetDone: '↺ 已回到初始画面。',
      pl_flower: '花朵', pl_v: '剪刀手', pl_cheek: '戳脸', pl_clap: '拍手', pl_hooray: '万岁', pl_jump: '跳跃', pl_dance: '跳舞', pl_dance_turn: '转圈', pl_giggle: '大笑', pl_smile: '开心', pl_stand: '站立', pl_front: '正面', pl_side: '侧面', pl_curl: '蜷缩', pl_back: '背影', pl_tilt: '歪头', pl_sebae: '拜年', pl_greet: '问好', pl_heart: '爱心', pl_pouch: '福袋', pl_kiss: '飞吻', pl_belly: '哈哈笑', pl_nap: '午睡', pl_soar: '滑翔', pl_flip: '翻筋斗', pl_cloudnap: '云上打盹',
      pl_bok_pouch: '福袋', pl_bok_coins: '金币万岁', pl_geum_wave: '招财招手', pl_geum_bow: '鞠躬行礼',
      ps_flower: '小花~', ps_v: '耶！', ps_cheek: '戳戳！', ps_clap: '啪啪啪！', ps_hooray: '万岁！', ps_jump: '跳！', ps_dance: '好开心~', ps_dance_turn: '一起跳舞吧！', ps_giggle: '哈哈！', ps_smile: '太棒了！', ps_hi: '嗨！', ps_cloud_follow: '跟着云朵~', ps_cloud_piece: '一朵小云~', ps_chubby: '圆滚滚', ps_slow: '慢悠悠~', ps_hello: '你好呀！', ps_twirl: '转呀转', ps_thump: '扑通扑通', ps_sparkle: '闪闪发光', ps_hop: '蹦！', ps_sebae: '拜年啦~', ps_greet: '你好！', ps_sebae_full: '福气满满！2027大发！', ps_heart: '爱你哟！', ps_pouch: '福气满满！', ps_kiss: '么么~', ps_belly: '哈哈哈！', ps_cuby: '哔哔！快递送到啦！', ps_aura: '这是您点的咖啡。', ps_bumper: '那个…我来守护大家！', ps_dino_hi: '嗷呜！你好呀！', ps_dino_yay: '嗷呜！万岁！', ps_dino_jump: '蹦！嗷呜！', ps_dino_nap: '呼呼…午睡！', ps_dino_soar: '冲向天空～', ps_dino_flip: '转呀转～！', ps_dino_cloudnap: '云上打个盹～',
      ps_bokdwaji: '2027发大财！大发！', ps_geumbok: '把好运全都招来！',
      ps_maltese: '2027幸福满满！', ps_panda: '送你一个好运福袋！', ps_tiger: '嗷呜！2027发大财！', ps_penguin: '摇摇摆摆好运来！',
      ps_otter: '接住好运小贝壳！', ps_capybara: '2027悠闲治愈每一天！', ps_quokka: '天天开心笑哈哈！', ps_fennec: '2027闪闪发光！',
      // ===== 20261229ag: 캐릭터 편집 바 · 배경 11종(신규 5종) · 보슬이 7포즈 · 아기 엠버 6포즈 (5개 국어) =====
      charBarAria: '编辑角色',
      charSizeAria: '角色大小',
      charRotAria: '角色旋转',
      charDoneAria: '完成角色编辑',
      leftToggle: '🐾 朋友',
      leftToggleAria: '左边放朋友 — 用角色代替照片并排站',
      leftBarAria: '编辑左边朋友',
      leftLabel: '朋友',
      leftSizeAria: '朋友大小',
      leftSmaller: '朋友小一点', leftBigger: '朋友大一点',
      leftRotAria: '朋友旋转',
      leftRotLeftAria: '朋友向左旋转10度', leftRotRightAria: '朋友向右旋转10度',
      leftChange: '⇄ 换角色', leftChangeAria: '更换左边朋友 — 选角色',
      leftToPhoto: '✕ 回到照片', leftToPhotoAria: '回到照片模式 — 我的照片相框',
      leftDoneAria: '完成左边朋友编辑',
      leftChoiceAria: '左边放什么？',
      choicePhoto: '📷 上传我的照片', choiceChar: '🐾 放入角色',
      pickerAria: '选择左边朋友',
      pickerTitle: '🐾 选左边朋友',
      pickerCloseAria: '关闭',
      bgPrevAria: '上一个背景',
      bgNextAria: '下一个背景',
      bgHanokAria: '背景：新年韩屋',
      bgOceanAria: '背景：日出',
      bgGoldenAria: '背景：金色夜景',
      bgCafeAria: '背景：温馨咖啡馆',
      bgPartyAria: '背景：烟火派对',
      theme_hanok: '新年韩屋',
      theme_ocean: '日出',
      theme_golden: '金色夜景',
      theme_cafe: '温馨咖啡馆',
      theme_party: '烟火派对',
      themeMsg_hanok: '{name}，祝你有个温暖的雪夜！',
      themeMsgBare_hanok: '祝你有个温暖的雪夜！',
      themeMsg_ocean: '{name}，像初升的太阳一样闪闪发光！',
      themeMsgBare_ocean: '像初升的太阳一样闪闪发光！',
      themeMsg_golden: '{name}，像金色夜景一样闪耀一整年！',
      themeMsgBare_golden: '像金色夜景一样闪耀一整年！',
      themeMsg_cafe: '{name}，来一杯暖暖的咖啡吧！',
      themeMsgBare_cafe: '来一杯暖暖的咖啡吧！',
      themeMsg_party: '{name}，今天一起开心派对！',
      themeMsgBare_party: '今天一起开心派对！',
      // ===== 20261229al: 특이·고퀄 일러스트 배경 5종 (구름 기차 · 달나라 · 케이크성 · 눈밭 온천 · 오락실) =====
      bgCloudtrainAria: '背景：云朵列车',
      bgMoonAria: '背景：月亮王国',
      bgCakeAria: '背景：蛋糕城堡',
      bgOnsenAria: '背景：雪原温泉',
      bgArcadeAria: '背景：游戏厅',
      theme_cloudtrain: '云朵列车',
      theme_moon: '月亮王国',
      theme_cake: '蛋糕城堡',
      theme_onsen: '雪原温泉',
      theme_arcade: '游戏厅',
      themeMsg_cloudtrain: '{name}，坐上云朵列车做个好梦吧！',
      themeMsg_moon: '{name}，在月亮王国度过闪亮的一天！',
      themeMsg_cake: '{name}，在甜蜜的蛋糕城堡度过幸福的一天！',
      themeMsg_onsen: '{name}，在雪原温泉暖暖身子吧！',
      themeMsg_arcade: '{name}，今天去游戏厅开心玩吧！',
      themeMsgBare_cloudtrain: '坐上云朵列车做个好梦吧！',
      themeMsgBare_moon: '在月亮王国度过闪亮的一天！',
      themeMsgBare_cake: '在甜蜜的蛋糕城堡度过幸福的一天！',
      themeMsgBare_onsen: '在雪原温泉暖暖身子吧！',
      themeMsgBare_arcade: '今天去游戏厅开心玩吧！',
      // ===== 20261229ao: 新背景 8 款 — 羊毛毡毛线 3 款 + 孩子最爱的幻想 5 款 (lazy load) =====
      bgFelthanokAria: '背景：毛线韩屋',
      bgFeltsnowAria: '背景：针织雪村',
      bgFeltcafeAria: '背景：羊毛毡咖啡馆',
      bgThemeparkAria: '背景：游乐园',
      bgSpacestationAria: '背景：太空站',
      bgLibraryAria: '背景：魔法图书馆',
      bgCatcafeAria: '背景：猫咪咖啡馆',
      bgStrawberryAria: '背景：草莓农场',
      theme_felthanok: '毛线韩屋',
      theme_feltsnow: '针织雪村',
      theme_feltcafe: '羊毛毡咖啡馆',
      theme_themepark: '游乐园',
      theme_spacestation: '太空站',
      theme_library: '魔法图书馆',
      theme_catcafe: '猫咪咖啡馆',
      theme_strawberry: '草莓农场',
      themeMsg_felthanok: '{name}，来毛线韩屋的院子迎接新年吧！',
      themeMsg_feltsnow: '{name}，针织雪村闪闪发光呢！',
      themeMsg_feltcafe: '{name}，在羊毛毡咖啡馆来一口甜甜的纸杯蛋糕！',
      themeMsg_themepark: '{name}，去粉彩游乐园开心地玩吧！',
      themeMsg_spacestation: '{name}，我们在太空站看地球吧！',
      themeMsg_library: '{name}，去魔法图书馆翻开书本吧！',
      themeMsg_catcafe: '{name}，在暖融融的猫咪咖啡馆休息一下吧！',
      themeMsg_strawberry: '{name}，来甜甜的草莓农场玩啦！',
      themeMsgBare_felthanok: '来毛线韩屋的院子迎接新年吧！',
      themeMsgBare_feltsnow: '针织雪村闪闪发光呢！',
      themeMsgBare_feltcafe: '在羊毛毡咖啡馆来一口甜甜的纸杯蛋糕！',
      themeMsgBare_themepark: '去粉彩游乐园开心地玩吧！',
      themeMsgBare_spacestation: '我们在太空站看地球吧！',
      themeMsgBare_library: '去魔法图书馆翻开书本吧！',
      themeMsgBare_catcafe: '在暖融融的猫咪咖啡馆休息一下吧！',
      themeMsgBare_strawberry: '来甜甜的草莓农场玩啦！',
      bgFelthearthAria: '背景：灶台厨房',
      bgFeltmoonbedAria: '背景：星夜被窝',
      theme_felthearth: '灶台厨房',
      theme_feltmoonbed: '星夜被窝',
      themeMsg_felthearth: '{name}，灶台里的火苗暖烘烘的！',
      themeMsg_feltmoonbed: '{name}，在星夜被窝里做个暖暖的好梦吧！',
      themeMsgBare_felthearth: '灶台里的火苗暖烘烘的！',
      themeMsgBare_feltmoonbed: '在星夜被窝里做个暖暖的好梦吧！',
      bgWoolmeadowAria: '背景：花田木桥', bgWoolpineAria: '背景：松林小路', bgWooltrainAria: '背景：星夜毛线火车',
      bgWoolcloudAria: '背景：彩虹云朵村', bgWoolbeachAria: '背景：晚霞羊毛海滩', bgWoolbakeryAria: '背景：童话面包房',
      theme_woolmeadow: '花田木桥', theme_woolpine: '松林小路', theme_wooltrain: '星夜毛线火车',
      theme_woolcloud: '彩虹云朵村', theme_woolbeach: '晚霞羊毛海滩', theme_woolbakery: '童话面包房',
      themeMsg_woolmeadow: '{name}，走过毛线花田的木桥吧！', themeMsg_woolpine: '{name}，在松林小路上散散步吧！',
      themeMsg_wooltrain: '{name}，坐上星夜毛线火车出发啦！', themeMsg_woolcloud: '{name}，来彩虹云朵村玩吧！',
      themeMsg_woolbeach: '{name}，在晚霞羊毛海滩见面吧！', themeMsg_woolbakery: '{name}，童话面包房飘着刚出炉的香味！',
      themeMsgBare_woolmeadow: '走过毛线花田的木桥吧！', themeMsgBare_woolpine: '在松林小路上散散步吧！',
      themeMsgBare_wooltrain: '坐上星夜毛线火车出发啦！', themeMsgBare_woolcloud: '来彩虹云朵村玩吧！',
      themeMsgBare_woolbeach: '在晚霞羊毛海滩见面吧！', themeMsgBare_woolbakery: '童话面包房飘着刚出炉的香味！',
      bgWoolsnowAria: '背景：雪花冰晶城堡', bgWooldesertAria: '背景：沙漠绿洲', bgWoolcoralAria: '背景：海底珊瑚礁', bgWoolautumnAria: '背景：枫叶瀑布',
      bgWoollotusAria: '背景：荷花池', bgWoolspaceAria: '背景：宇宙星球游乐场', bgWoolcandyAria: '背景：糖果马卡龙城堡', bgWoolmushroomAria: '背景：巨型蘑菇村',
      bgWooldinoAria: '背景：彩虹恐龙丛林', bgWoolballoonAria: '背景：棉花糖热气球', bgWoolblockAria: '背景：木块积木城市', bgWoolbookAria: '背景：星光童话图书馆',
      theme_woolsnow: '雪花冰晶城堡', theme_wooldesert: '沙漠绿洲', theme_woolcoral: '海底珊瑚礁', theme_woolautumn: '枫叶瀑布',
      theme_woollotus: '荷花池', theme_woolspace: '宇宙星球游乐场', theme_woolcandy: '糖果马卡龙城堡', theme_woolmushroom: '巨型蘑菇村',
      theme_wooldino: '彩虹恐龙丛林', theme_woolballoon: '棉花糖热气球', theme_woolblock: '木块积木城市', theme_woolbook: '星光童话图书馆',
      themeMsg_woolsnow: '{name}，来到闪闪发光的雪花冰晶城堡啦！', themeMsg_wooldesert: '{name}，来沙漠绿洲帐篷村玩吧！', themeMsg_woolcoral: '{name}，一起去探索海底珊瑚礁花园吧！',
      themeMsg_woolautumn: '{name}，走过枫叶瀑布的石桥吧！', themeMsg_woollotus: '{name}，踩着荷叶走过荷花池吧！', themeMsg_woolspace: '{name}，来毛线宇宙星球游乐场玩吧！',
      themeMsg_woolcandy: '{name}，来糖果马卡龙城堡玩吧！', themeMsg_woolmushroom: '{name}，在巨型蘑菇村里散散步吧！', themeMsg_wooldino: '{name}，出发去彩虹恐龙丛林！',
      themeMsg_woolballoon: '{name}，坐上棉花糖热气球飞上天空吧！', themeMsg_woolblock: '{name}，一起来木块积木城市玩吧！', themeMsg_woolbook: '{name}，在星光童话图书馆里翻开一本书吧！',
      themeMsgBare_woolsnow: '来到闪闪发光的雪花冰晶城堡啦！', themeMsgBare_wooldesert: '来沙漠绿洲帐篷村玩吧！', themeMsgBare_woolcoral: '一起去探索海底珊瑚礁花园吧！',
      themeMsgBare_woolautumn: '走过枫叶瀑布的石桥吧！', themeMsgBare_woollotus: '踩着荷叶走过荷花池吧！', themeMsgBare_woolspace: '来毛线宇宙星球游乐场玩吧！',
      themeMsgBare_woolcandy: '来糖果马卡龙城堡玩吧！', themeMsgBare_woolmushroom: '在巨型蘑菇村里散散步吧！', themeMsgBare_wooldino: '出发去彩虹恐龙丛林！',
      themeMsgBare_woolballoon: '坐上棉花糖热气球飞上天空吧！', themeMsgBare_woolblock: '一起来木块积木城市玩吧！', themeMsgBare_woolbook: '在星光童话图书馆里翻开一本书吧！',
      name_feltrex: '雷克斯', tag_feltrex: '雷克斯',
      pl_rx_hi: '你好', pl_rx_smile: '笑开花', pl_rx_freeze: '冰冻！',
      ps_rx_hi: '你好！很高兴见到你！', ps_rx_smile: '嘿嘿！一起玩吧！', ps_rx_freeze: '冰、冰冻！吓我一跳！',
      name_boya7: '波苏',
      name_babyember: '艾伯宝宝',
      tag_boya7: 'BOSUL',
      tag_babyember: '艾伯宝宝',
      pl_boya_hi: '你好!',
      pl_boya_happy: '好耶!',
      pl_boya_shy: '哦?',
      pl_boya_pout: '生气!',
      pl_boya_sleepy: '困困',
      pl_boya_thanks: '谢谢!',
      pl_boya_candy: '棒棒糖',
      pl_em_ok: 'OK',
      pl_em_lol: '哈哈',
      pl_em_shock: '吓一跳',
      pl_em_angry: '哼!',
      pl_em_sleepy: '困困',
      pl_em_cheer: '加油!',
      ps_boya_hi: '你好！见到你很高兴！',
      ps_boya_happy: '好耶！好开心！',
      ps_boya_shy: '咦…？怎么啦？',
      ps_boya_pout: '哼！我生气了！',
      ps_boya_sleepy: '哈啊…好困…',
      ps_boya_thanks: '谢谢，谢谢！',
      ps_boya_candy: '草莓棒棒糖真好吃！',
      ps_em_ok: 'OK！交给我吧！',
      ps_em_lol: '哈哈哈哈！',
      ps_em_shock: '哇！吓我一跳！',
      ps_em_angry: '哼！我生气了！',
      ps_em_sleepy: '哈啊…好困…',
      ps_em_cheer: '加油！我为你打气！',
      // ===== 20261229aj: 🏆 60배틀 S급 12마리 × 2포즈 = 24컷 (친구들 탭 추가) =====
      name_ongeulbok: '翁勒福', tag_ongeulbok: '翁勒福',
      name_gampposil: '甘波实', tag_gampposil: '甘波实',
      name_bodeumkong: '抱豆豆', tag_bodeumkong: '抱豆豆',
      name_kkubeoksoe: '叩福牛', tag_kkubeoksoe: '叩福牛',
      name_chambokman: '忍福满', tag_chambokman: '忍福满',
      name_peolleokssi: '飘乐西', tag_peolleokssi: '飘乐西',
      name_patoge: '破局蟹', tag_patoge: '破局蟹',
      name_seuchimchi: '薪光鱼', tag_seuchimchi: '薪光鱼',
      name_paru: '帕鲁', tag_paru: '帕鲁',
      name_ropi: '萝比', tag_ropi: '萝比',
      name_ulli: '乌莉', tag_ulli: '乌莉',
      name_leti: '蕾蒂', tag_leti: '蕾蒂',
      pl_ob_p1: '掀盖蹦蹦', pl_ob_p2: '万岁',
      ps_ob_p1: '福气太满，盖子都蹦起来了！', ps_ob_p2: '大吉大利，砰砰！',
      pl_gp_p1: '竖拇指', pl_gp_p2: '拜年',
      ps_gp_p1: '今年好柿子正朝你来！', ps_gp_p2: '新年快乐！',
      pl_bk_p1: '微笑', pl_bk_p2: '挥手',
      ps_bk_p1: '我们一家人一起幸福吧！', ps_bk_p2: '嗨~ 一起幸福吧！',
      pl_kb_p1: '拜年', pl_kb_p2: '跳跳',
      ps_kb_p1: '新年福气满满！', ps_kb_p2: '今年也要加油！',
      pl_cm_p1: '忍住', pl_cm_p2: '叹气',
      ps_cm_p1: '啊~原来是这样^^', ps_cm_p2: '唉…算了算了',
      pl_pk_p1: '营业中', pl_pk_p2: '下班',
      ps_pk_p1: '欢迎光临~（灵魂已下班）', ps_pk_p2: '下班啦~！！',
      pl_pt_p1: '坏笑', pl_pt_p2: '打盹',
      ps_pt_p1: '约会取消？啊好可惜（太好了）', ps_pt_p2: '谁都别来找我…',
      pl_sc_p1: '空钱包', pl_sc_p2: '发薪日',
      ps_sc_p1: '工资到了…又走了？', ps_sc_p2: '终于来了…！',
      pl_pr_p1: '发呆', pl_pr_p2: '爱心',
      ps_pr_p1: '我现在…想你想得发呆。', ps_pr_p2: '喜欢你！',
      pl_rp_p1: '害羞', pl_rp_p2: '眨眼',
      ps_rp_p1: '白打扮了。今天是去见你的日子。', ps_rp_p2: '来啦！',
      pl_ul_p1: '扭来扭去', pl_ul_p2: '生气',
      ps_ul_p1: '为什么只在你面前心就乱成一团？', ps_ul_p2: '哼，不知道！',
      pl_lt_p1: '抱抱', pl_lt_p2: '你好',
      ps_lt_p1: '送到你一天里的最温柔的问候。', ps_lt_p2: '谢谢！',
      // ===== 20261229al: 예비 S- 6마리 × 2포즈 = 12컷 (친구들 탭 추가) =====
      name_neppaka: '内帕卡', tag_neppaka: '内帕卡',
      name_mashu: '玛舒', tag_mashu: '玛舒',
      name_maedeupdam: '福结', tag_maedeupdam: '福结',
      name_naeiljjin: '明日胖', tag_naeiljjin: '明日胖',
      name_pista: '开心果', tag_pista: '开心果',
      name_kkosundeok: '谷顺德', tag_kkosundeok: '谷顺德',
      pl_np_p1: '好的！', pl_np_p2: '鞠躬',
      ps_np_p1: '好的！（其实没听懂）', ps_np_p2: '好的！！（先把躬鞠到底）',
      pl_ms_p1: '半眯眼', pl_ms_p2: '融化',
      ps_ms_p1: '被你一夸，我都快融化了。', ps_ms_p2: '嗯嗯…全都融化啦~',
      pl_md_p1: '缘分', pl_md_p2: '问好',
      ps_md_p1: '愿好缘分长长久久。', ps_md_p2: '好缘分，长长久久~',
      pl_nj_p1: '傲娇', pl_nj_p2: '眨眼',
      ps_nj_p1: '减肥是明天的事', ps_nj_p2: '明天开始真的减！',
      pl_pi_p1: '一口', pl_pi_p2: '跳跳',
      ps_pi_p1: '心情不好的时候，就休息一小口的时间吧。', ps_pi_p2: '就吃一小口！',
      pl_ks_p1: '谷粒', pl_ks_p2: '跳跳',
      ps_ks_p1: '小小的福气攒起来就是大大的幸福！', ps_ks_p2: '把福气带回去吧！',
    },
  };

  let lang = 'ko';
  function t(key) {
    const cur = I18N[lang] || I18N.ko;
    return cur[key] !== undefined ? cur[key] : (I18N.ko[key] !== undefined ? I18N.ko[key] : key);
  }
  function fmt(str, vars) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] !== undefined ? vars[k] : m; });
  }
  function labelOf(p) { return t('pl_' + p.labelKey); }
  function sayOf(p) { return t('ps_' + p.sayKey); }
  function themeName(key) { return t('theme_' + ((THEMES[key] && THEMES[key].nameKey) || key)); }
  function themeMsg(key) { return t('themeMsg_' + ((THEMES[key] && THEMES[key].nameKey) || key)); }
  // 이름 없는 경우용 기본 문구 (새해 테마: '2027 새해 복 많이 받으세요!' 등) — 6개 테마 모두 5개 국어로 있음
  function themeMsgBare(key) {
    const k = 'themeMsgBare_' + ((THEMES[key] && THEMES[key].nameKey) || key);
    const cur = I18N[lang] || I18N.ko;
    if (cur[k] !== undefined) return cur[k];
    // 예비: {name}·{voc} 를 빼고 앞의 구분자만 정리
    return String(themeMsg(key)).replace(/\{name\}/g, '').replace(/^\{voc\}[,\s、，]*/, '').replace(/\{voc\}/g, '').replace(/^[,\s、，]+/, '');
  }
  function loadSavedLang() {
    try {
      const v = window.localStorage.getItem(LANG_KEY);
      return LANGS.indexOf(v) >= 0 ? v : 'ko';
    } catch (e) { return 'ko'; }
  }
  function saveLang(v) {
    try { window.localStorage.setItem(LANG_KEY, v); } catch (e) { /* 저장 불가 환경은 무시 */ }
  }

  // 포즈 × 캐릭터 (bbox = 440px 스프라이트 기준 실측값)
  //   · 목표 2027 새해: 모든 캐릭터의 맨 앞 두 칸 = 한복 '세배'(SEBAE) · '인사'(POLITE)
  //   · 로지(2027 정미년 붉은 아기 양 · #1 기본 주인공): 12포즈 + 20261230at 댄스 2동작(스텝·턴) — 첫 칸이 02_SEBAE(큰절 세배, 기본 첫 포즈)
  // labelKey / sayKey → I18N[lang]['pl_'+labelKey] · I18N[lang]['ps_'+sayKey] (5개 국어)
  const POSES = {
    hongmi: [
      { code: 'H02', labelKey: 'sebae', sayKey: 'sebae_full', hold: 7, hop: 5, sway: 1.6, bbox: [26, 33, 409, 411] },
      { code: 'H03', labelKey: 'greet', sayKey: 'greet', hold: 7, hop: 4, sway: 1.4, bbox: [62, 23, 381, 416] },
      { code: 'H01', labelKey: 'front', sayKey: 'hi', hold: 6, hop: 5, sway: 1.4, bbox: [54, 24, 387, 417] },
      { code: 'H04', labelKey: 'flower', sayKey: 'flower', hold: 7, hop: 8, sway: 2.0, bbox: [53, 23, 385, 419] },
      { code: 'H05', labelKey: 'v', sayKey: 'v', hold: 6, hop: 8, sway: 2.4, bbox: [53, 22, 390, 415] },
      { code: 'H06', labelKey: 'heart', sayKey: 'heart', hold: 7, hop: 9, sway: 2.2, bbox: [50, 25, 385, 414] },
      { code: 'H07', labelKey: 'pouch', sayKey: 'pouch', hold: 7, hop: 10, sway: 2.2, bbox: [51, 26, 392, 410] },
      { code: 'H08', labelKey: 'hooray', sayKey: 'hooray', hold: 6, hop: 30, sway: 3.0, bbox: [76, 27, 359, 412] },
      { code: 'H09', labelKey: 'clap', sayKey: 'clap', hold: 6, hop: 13, sway: 2.0, bbox: [52, 25, 388, 412] },
      { code: 'H10', labelKey: 'cheek', sayKey: 'cheek', hold: 6, hop: 6, sway: 2.0, bbox: [53, 27, 386, 418] },
      { code: 'H11', labelKey: 'kiss', sayKey: 'kiss', hold: 7, hop: 8, sway: 2.2, bbox: [57, 21, 389, 413] },
      { code: 'H12', labelKey: 'belly', sayKey: 'belly', hold: 7, hop: 12, sway: 2.4, bbox: [68, 25, 374, 413] },
      // 💃 2026-12-30 at: 댄스 2동작 — 댄스복 차림(빨강·골드 프릴 라틴 드레스 · 0원 images --edit · 440×440 RGBA WebP 34.0KB·31.9KB · card/assets/poses/hongmi_dance_1.webp · hongmi_dance_2.webp)
      //   · dance_1 = 한 발 톡 스텝 / dance_2 = 한 팔 위로 빙글 턴 · 정본 12포즈는 그대로 두고 뒤에 2칸만 붙였다 (기존 인덱스 0~11 무변경)
      //   · lazy: true — 첫 화면 preload 에서 빠진다 (첫 화면 0KB · 요청 0건) · 댄스 칩 선택·자동 순환 첫 바퀴 뒤·사진/영상 출력 전에 그때 받는다
      { code: 'dance_1', labelKey: 'dance', sayKey: 'dance', hold: 6, hop: 15, sway: 5.5, bbox: [88, 31, 352, 409], lazy: true },
      { code: 'dance_2', labelKey: 'dance_turn', sayKey: 'dance_turn', hold: 6, hop: 18, sway: 6.5, bbox: [86, 31, 354, 409], lazy: true },
    ],
    pino: [
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae', hold: 7, hop: 5, sway: 1.4, bbox: [34, 23, 404, 413] },
      { code: 'POLITE', labelKey: 'greet', sayKey: 'greet', hold: 7, hop: 4, sway: 1.2, bbox: [77, 26, 363, 414] },
      { code: 'P23', labelKey: 'flower', sayKey: 'flower', hold: 7, hop: 10, sway: 2.0, bbox: [27.5, 36.1, 411.3, 402.1] },
      { code: 'P24', labelKey: 'v', sayKey: 'v', hold: 6, hop: 8, sway: 2.4, bbox: [54.4, 26.3, 382.6, 410.7] },
      { code: 'P25', labelKey: 'cheek', sayKey: 'cheek', hold: 6, hop: 6, sway: 2.0, bbox: [35.4, 25.7, 403.9, 411.3] },
      { code: 'P19', labelKey: 'clap', sayKey: 'clap', hold: 6, hop: 13, sway: 2.0, bbox: [42.8, 30.6, 391.7, 413.1] },
      { code: 'P15', labelKey: 'hooray', sayKey: 'hooray', hold: 6, hop: 17, sway: 2.6, bbox: [95.3, 28.7, 345.9, 413.1] },
      { code: 'P9', labelKey: 'jump', sayKey: 'jump', hold: 6, hop: 32, sway: 3.2, bbox: [26.3, 43.4, 413.7, 394.2] },
      { code: 'P21', labelKey: 'dance', sayKey: 'dance', hold: 6, hop: 11, sway: 5.5, bbox: [38.5, 29.9, 403.3, 413.7] },
      { code: 'P11', labelKey: 'giggle', sayKey: 'giggle', hold: 6, hop: 12, sway: 2.4, bbox: [30.6, 28.7, 410.7, 414.9] },
      { code: 'P6', labelKey: 'smile', sayKey: 'smile', hold: 6, hop: 6, sway: 1.6, bbox: [34.8, 31.2, 406.4, 413.1] },
      { code: 'P1', labelKey: 'stand', sayKey: 'hi', hold: 6, hop: 4, sway: 1.2, bbox: [33.0, 28.1, 406.4, 413.1] },
    ],
    ember: [
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae', hold: 7, hop: 4, sway: 1.2, bbox: [26, 63, 414, 376] },
      { code: 'POLITE', labelKey: 'greet', sayKey: 'greet', hold: 7, hop: 4, sway: 1.2, bbox: [61, 27, 384, 417] },
      { code: 'E23', labelKey: 'flower', sayKey: 'flower', hold: 7, hop: 10, sway: 2.0, bbox: [67.2, 34.2, 371.6, 410.7] },
      { code: 'E24', labelKey: 'v', sayKey: 'v', hold: 6, hop: 8, sway: 2.4, bbox: [55.0, 30.6, 392.3, 414.9] },
      { code: 'E25', labelKey: 'cheek', sayKey: 'cheek', hold: 6, hop: 6, sway: 2.0, bbox: [38.5, 26.3, 394.8, 410.7] },
      { code: 'E19', labelKey: 'clap', sayKey: 'clap', hold: 6, hop: 13, sway: 2.0, bbox: [69.1, 29.9, 370.9, 413.7] },
      { code: 'E15', labelKey: 'hooray', sayKey: 'hooray', hold: 6, hop: 17, sway: 2.6, bbox: [106.9, 31.2, 328.2, 408.8] },
      { code: 'E9', labelKey: 'jump', sayKey: 'jump', hold: 6, hop: 32, sway: 3.2, bbox: [29.3, 67.8, 408.8, 366.1] },
      { code: 'E21', labelKey: 'dance', sayKey: 'dance', hold: 6, hop: 11, sway: 5.5, bbox: [73.3, 28.7, 367.3, 411.9] },
      { code: 'E11', labelKey: 'giggle', sayKey: 'giggle', hold: 6, hop: 12, sway: 2.4, bbox: [51.9, 28.7, 389.9, 410.7] },
      { code: 'E6', labelKey: 'smile', sayKey: 'smile', hold: 6, hop: 6, sway: 1.6, bbox: [58.1, 28.1, 384.4, 413.1] },
      { code: 'E1', labelKey: 'stand', sayKey: 'hi', hold: 6, hop: 4, sway: 1.2, bbox: [46.4, 31.8, 390.5, 411.3] },
    ],
    // 아래 3마리는 공식 시트에서 오려 낸 4시점 스프라이트 (build_char_assets.py · bbox는 _cutout_manifest.json 실측값) + 새해 한복 세배·인사 2포즈
    nimbo: [
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae', hold: 7, hop: 4, sway: 1.4, bbox: [84, 25, 355, 418] },
      { code: 'POLITE', labelKey: 'greet', sayKey: 'greet', hold: 7, hop: 4, sway: 1.2, bbox: [93, 28, 345, 416] },
      { code: 'N1', labelKey: 'front', sayKey: 'hi', hold: 9, hop: 5, sway: 1.6, bbox: [95, 45, 344, 429] },
      { code: 'N2', labelKey: 'side', sayKey: 'cloud_follow', hold: 8, hop: 7, sway: 2.2, bbox: [30, 46, 405, 430] },
      { code: 'N3', labelKey: 'curl', sayKey: 'cloud_piece', hold: 8, hop: 4, sway: 1.4, bbox: [56, 32, 383, 432] },
      { code: 'N4', labelKey: 'back', sayKey: 'chubby', hold: 8, hop: 6, sway: 2.0, bbox: [97, 32, 343, 432] },
    ],
    sealo: [
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae', hold: 7, hop: 4, sway: 1.4, bbox: [85, 28, 358, 416] },
      { code: 'POLITE', labelKey: 'greet', sayKey: 'greet', hold: 7, hop: 4, sway: 1.2, bbox: [74, 29, 364, 413] },
      { code: 'S1', labelKey: 'front', sayKey: 'hi', hold: 9, hop: 4, sway: 1.4, bbox: [66, 32, 374, 430] },
      { code: 'S2', labelKey: 'side', sayKey: 'slow', hold: 9, hop: 5, sway: 2.0, bbox: [12, 167, 427, 432] },
      { code: 'S3', labelKey: 'tilt', sayKey: 'hello', hold: 8, hop: 6, sway: 2.2, bbox: [12, 68, 428, 432] },
      { code: 'S4', labelKey: 'back', sayKey: 'twirl', hold: 8, hop: 4, sway: 1.8, bbox: [85, 32, 355, 432] },
    ],
    lumo: [
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae', hold: 7, hop: 4, sway: 1.4, bbox: [34, 44, 408, 406] },
      { code: 'POLITE', labelKey: 'greet', sayKey: 'greet', hold: 7, hop: 4, sway: 1.2, bbox: [100, 39, 342, 416] },
      { code: 'L1', labelKey: 'front', sayKey: 'hi', hold: 9, hop: 6, sway: 1.6, bbox: [97, 33, 342, 432] },
      { code: 'L2', labelKey: 'side', sayKey: 'thump', hold: 8, hop: 7, sway: 2.2, bbox: [90, 35, 343, 432] },
      { code: 'L3', labelKey: 'tilt', sayKey: 'sparkle', hold: 8, hop: 8, sway: 2.4, bbox: [88, 32, 342, 432] },
      { code: 'L4', labelKey: 'back', sayKey: 'hop', hold: 7, hop: 16, sway: 2.0, bbox: [97, 34, 342, 431] },
    ],
  };

  // ✨ 자동 모드 포즈 순서 — 4시점 캐릭터(님보·씰로·루모)와 로지(12포즈 + 댄스 2동작)는 전체 포즈를 목록 순서대로
  //   (맨 앞 = 새해 한복 세배·인사 → 로지 첫 화면은 02_SEBAE 세배로 시작 · 끝에 댄스 스텝→댄스 턴으로 흥겹게 마무리)
  //   피노·뉴엠버는 테마별 poses 순서(THEMES[theme].poses)를 쓴다.
  const AUTO_SEQ = {
    hongmi: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],   // 12·13 = 댄스·댄스 턴 (아직 안 받은 lazy 포즈는 autoSeqOf 가 빼고 돈다 — 받아지면 다음 틱부터 합류)
    nimbo: [0, 1, 2, 3, 4, 5],
    sealo: [0, 1, 2, 3, 4, 5],
    lumo: [0, 1, 2, 3, 4, 5],
  };

  // ============================================================
  // 세계 확장 캐릭터 — 친구들(Oddling 6마리 + 🦕 아기 공룡 5종) · 삑삑이(🤖 로봇 3종 포함) · 생존 · 동화
  //   · 각 1포즈 투명 누끼 스프라이트 (440×440 RGBA WebP · ≤120KB) — card/assets/worlds/{world}/{key}.webp
  //   · bbox = 440px 스프라이트 실측값 (work/card4world/build_world_sprites.py · Σ canvas 안에서 x·y·바닥 정렬)
  //   · 스프라이트는 그 세계 탭을 누를 때(또는 ?world= 딥링크)만 lazy load — 첫 화면 용량은 기존 그대로
  // ============================================================
  const CARD_VER = '20261231cd';   // 캐시 버스터 — card/index.html 의 app.js?v= · 얼굴칩 ?v= 와 함께 갱신 (20261231cd: 글로벌 양모 무대 2·3탄 12종 배경 추가 — 배경 44종 · 5개국어 라벨 · lazy load)
  // 20261231bi (2026-12-31): 루모 l1·l3 매끈한 금빛 링 교정본(2장) 교체 — 나머지 7장은 20261231bh 그대로 · 같은 파일명 440×440 RGBA WebP q92 · orig_bbox bottom-center 정렬(app.js bbox 무변경)
  // 20261231bh (2026-12-31): Qwen 3.5 구출 9장(루모 l1~l4 · 씰로 s3 · 마슈 p1~p2 · 레티 p1~p2) 교체 — 같은 파일명 그대로 440×440 RGBA WebP q92 · orig_bbox bottom-center 정렬(app.js bbox 무변경)
  // 20261231bg (2026-12-31): Qwen Image 3.5 양모펠트 투명 스티커 10종(떡국·복주머니·붕어빵·꿀호떡·호롱불·첫 해·꽃다발·케이크·아기 까치·귤 바구니)을 겨울·새해 탭 맨 앞에 추가 — assets/stickers/winter/q01~q10_*.webp 신규 파일
  // 20261231bf (2026-12-31): worlds/oddling 73장 + poses 54장(심함+약간 127장 중 sealo_s3 1장 원본 복원 = 126장 교체) 흰/크림 종이 테두리 제거 — 같은 파일명 교체라 CARD_VER 를 올려 캐시 무효화
  const WORLDS = {
    oddling: {
      // 2026-12-29 ah: 첫 화면 preload 대상 = assets/poses/ 에 스프라이트가 있는 오드링 6마리만
      //   나머지(공룡·CUTOUTS·LUCKY·PACKS·코믹4·삑삑이·동화)는 그 칩을 누르거나 ?char= 딥링크 때만 lazy load
      chars: ['hongmi', 'pino', 'ember', 'nimbo', 'sealo', 'lumo'],
      faces: { hongmi: 'assets/poses/hongmi_face.webp?v=' + CARD_VER, pino: 'assets/poses/pino_p23.webp?v=' + CARD_VER, ember: 'assets/poses/ember_e23.webp?v=' + CARD_VER, nimbo: 'assets/poses/nimbo_face.webp?v=' + CARD_VER, sealo: 'assets/poses/sealo_face.webp?v=' + CARD_VER, lumo: 'assets/poses/lumo_face.webp?v=' + CARD_VER,
        rex: 'assets/worlds/dino/rex_face.webp?v=' + CARD_VER, tri: 'assets/worlds/dino/tri_face.webp?v=' + CARD_VER, brachi: 'assets/worlds/dino/brachi_face.webp?v=' + CARD_VER,
        stego: 'assets/worlds/dino/stego_face.webp?v=' + CARD_VER, ptera: 'assets/worlds/dino/ptera_face.webp?v=' + CARD_VER,
        kinto: 'assets/worlds/oddling/kinto_face.webp?v=' + CARD_VER, tori: 'assets/worlds/oddling/tori_face.webp?v=' + CARD_VER, tiko: 'assets/worlds/oddling/tiko_face.webp?v=' + CARD_VER,
        bokdwaji: 'assets/worlds/oddling/bokdwaji_face.webp?v=' + CARD_VER, geumbok: 'assets/worlds/oddling/geumbok_face.webp?v=' + CARD_VER,
        maltese: 'assets/worlds/oddling/maltese_face.webp?v=' + CARD_VER, panda: 'assets/worlds/oddling/panda_face.webp?v=' + CARD_VER,
        tiger: 'assets/worlds/oddling/tiger_face.webp?v=' + CARD_VER, penguin: 'assets/worlds/oddling/penguin_face.webp?v=' + CARD_VER,
        otter: 'assets/worlds/oddling/otter_face.webp?v=' + CARD_VER, capybara: 'assets/worlds/oddling/capybara_face.webp?v=' + CARD_VER,
        quokka: 'assets/worlds/oddling/quokka_face.webp?v=' + CARD_VER, fennec: 'assets/worlds/oddling/fennec_face.webp?v=' + CARD_VER,
        // 2026-12-29 ag: 보슬이 7포즈(#029) · 아기 엠버 6포즈(v1.0) — 친구들 탭 승격 (lazy · PACKS)
        boya7: 'assets/worlds/oddling/boya7_face.webp?v=' + CARD_VER, babyember: 'assets/worlds/oddling/babyember_face.webp?v=' + CARD_VER,
        // 🦖 20261231bb: 양모 아기 티라노 렉스 (feltrex) — 《보슬이와 친구들》 EP.03 새 친구 · 공룡 탭 'rex' 와 다른 새 키
        feltrex: 'assets/worlds/oddling/feltrex_face.webp?v=' + CARD_VER,
        // 2026-12-29 ah: 😂 코믹 4총사 — 뚱냥이 · 울보 병아리 · 선글라스 시바 · 근육 햄스터 (CUTOUTS)
        chonky: 'assets/worlds/oddling/chonky_face.webp?v=' + CARD_VER, chick: 'assets/worlds/oddling/chick_face.webp?v=' + CARD_VER,
        shiba: 'assets/worlds/oddling/shiba_face.webp?v=' + CARD_VER, hamster: 'assets/worlds/oddling/hamster_face.webp?v=' + CARD_VER,
        // 2026-12-29 aj: 🏆 60배틀 S급 12마리 × 2포즈 = 24컷 (PACKS · 신년 가족 4 · 코믹 4 · 힐링 4 · lazy)
        ongeulbok: 'assets/worlds/oddling/ongeulbok_face.webp?v=' + CARD_VER, gampposil: 'assets/worlds/oddling/gampposil_face.webp?v=' + CARD_VER,
        bodeumkong: 'assets/worlds/oddling/bodeumkong_face.webp?v=' + CARD_VER, kkubeoksoe: 'assets/worlds/oddling/kkubeoksoe_face.webp?v=' + CARD_VER,
        chambokman: 'assets/worlds/oddling/chambokman_face.webp?v=' + CARD_VER, peolleokssi: 'assets/worlds/oddling/peolleokssi_face.webp?v=' + CARD_VER,
        patoge: 'assets/worlds/oddling/patoge_face.webp?v=' + CARD_VER, seuchimchi: 'assets/worlds/oddling/seuchimchi_face.webp?v=' + CARD_VER,
        paru: 'assets/worlds/oddling/paru_face.webp?v=' + CARD_VER, ropi: 'assets/worlds/oddling/ropi_face.webp?v=' + CARD_VER,
        ulli: 'assets/worlds/oddling/ulli_face.webp?v=' + CARD_VER, leti: 'assets/worlds/oddling/leti_face.webp?v=' + CARD_VER,
        // 2026-12-29 al: 예비 S- 6마리 × 2포즈 = 12컷 (PACKS · 복·인기 2 · 코믹 2 · 힐링 동물 2 · lazy)
        neppaka: 'assets/worlds/oddling/neppaka_face.webp?v=' + CARD_VER, mashu: 'assets/worlds/oddling/mashu_face.webp?v=' + CARD_VER,
        maedeupdam: 'assets/worlds/oddling/maedeupdam_face.webp?v=' + CARD_VER, naeiljjin: 'assets/worlds/oddling/naeiljjin_face.webp?v=' + CARD_VER,
        pista: 'assets/worlds/oddling/pista_face.webp?v=' + CARD_VER, kkosundeok: 'assets/worlds/oddling/kkosundeok_face.webp?v=' + CARD_VER },
    },
    bbik: {
      say: 'bbik', dir: 'assets/worlds/bbik/', v: '20261231be',
      order: ['bbik', 'obok', 'cheolkeok', 'parksajang', 'jinsang', 'truckbot', 'cuby', 'aura', 'bumper'],
      poses: {
        // 20261231be (사장님 지시 2026-12-31): 삑삑이를 귀여운 양모펠트 버전으로 교체 — 같은 파일명 bbik.webp·bbik_face.webp 교체라 v 를 20261231be 로 올려 캐시 무효화 (다른 세계는 CARD_VER 그대로)
        bbik:       { bbox: [106, 20, 333, 432] },
        obok:       { bbox: [80, 20, 359, 432] },
        cheolkeok:  { bbox: [144, 20, 296, 432], say: 'cheolkeok' },
        // 2026-12-29 ai (사장님 #155417): 삑삑이 탭의 중복 1포즈 'boya'(보슬이)는 뺐다 — ?char=boya · 옛 임시저장 · 홈 카드 링크는 전부 복·인기 탭 boya7(7포즈)로 자동 연결 (CHAR_ALIAS)
        parksajang: { bbox: [143, 20, 297, 432] },
        jinsang:    { bbox: [86, 20, 354, 432], say: 'jinsang' },
        truckbot:   { bbox: [68, 20, 372, 432] },
        // 🤖 신규 로봇 3종 (2026-12-29 승인) — 홈 카드/모달 assets/cast_bbik/{cuby,aura,bumper}*.jpg
        cuby:       { bbox: [56, 20, 384, 432], say: 'cuby' },
        aura:       { bbox: [119, 20, 320, 432], say: 'aura' },
        bumper:     { bbox: [66, 20, 374, 432], say: 'bumper' },
      },
    },
    fairy: {
      say: 'fairy', dir: 'assets/worlds/fairy/', v: CARD_VER,
      order: ['alice', 'rabbit', 'red', 'pinocchio', 'dokkaebi', 'jara', 'daltokki', 'littleprince', 'mermaid'],
      poses: {
        alice:     { bbox: [120, 20, 320, 432] },
        rabbit:    { bbox: [75, 20, 364, 432] },
        red:       { bbox: [76, 20, 364, 432] },
        pinocchio: { bbox: [103, 20, 336, 432] },
        // 📖 동화 신규 5종 (한국 전래 3 + 세계 명작 2 · 2026-12-29) — 440×440 RGBA WebP ≤60KB · bbox 실측값
        dokkaebi:     { bbox: [92, 20, 347, 432], say: 'dokkaebi' },
        jara:         { bbox: [84, 20, 356, 432], say: 'jara' },
        daltokki:     { bbox: [81, 20, 359, 432], say: 'daltokki' },
        littleprince: { bbox: [62, 20, 378, 432], say: 'littleprince' },
        mermaid:      { bbox: [80, 20, 359, 432], say: 'mermaid' },
      },
    },
  };
  // 🗂️ 캐릭터 카테고리 탭 (2026-12-29 ah) — 생존 탭 제거 · 기본 진입 = 복·인기
  //   · OWNER_OF[key] = 스프라이트 원본 폴더(oddling | bbik | fairy) · WORLD_OF[key] = 속한 탭 (아래 TABS 가 채운다)
  const OWNER_OF = {};
  const WORLD_OF = {};
  const WORLD_KEYS = ['popular', 'comic', 'healing', 'oddling', 'dino', 'fairy', 'bbik'];
  const DEFAULT_TAB = 'popular';
  // ============================================================
  // 🐾 친구들(oddling) 탭 — KINTO · TORI · TIKO (1포즈 투명 누끼 · 2026-12-29)
  //   · card/assets/worlds/oddling/{kinto,tori,tiko}.webp (440×440 RGBA WebP ≤60KB) + {key}_face.webp
  //   · bbox = 440px 스프라이트 알파 실측값 [x0, y0, x1, 432] (README 수치 그대로)
  //   · 첫 화면(preload)에는 안 불러온다 — 친구들 탭에서 이 칩을 누르거나 ?world=oddling&char=kinto 딥링크일 때만 lazy load
  // ============================================================
  const CUTOUTS = {
    kinto: { bbox: [26, 20, 414, 432] },
    tori:  { bbox: [13, 20, 426, 432] },
    tiko:  { bbox: [63, 20, 376, 432] },
    // 🐶🐼🐯🐧 전 세대 4총사 (#021~#024 · 2026-12-29) — 각 1포즈 정본 누끼 (440×440 RGBA WebP · card/assets/worlds/oddling/{key}.webp)
    //   · maltese 말티즈 · panda 판다 · tiger 복호랑이 · penguin 펭귄 (로지와 같은 손찢음 크림 테두리)
    maltese: { bbox: [66, 25, 372, 414] },
    penguin: { bbox: [67, 25, 370, 414] },
    // 🦦 카피바라 · 쿼카 · 사막여우 · 수달 — 취향 저격 4총사 (#025~#028 · 2026-12-29 · 각 1포즈 정본 누끼 · card/assets/worlds/oddling/{key}.webp · 440×440 RGBA WebP ≤60KB)
    otter:    { bbox: [84, 28, 354, 416] },
    capybara: { bbox: [74, 21, 369, 417] },
    quokka:   { bbox: [101, 26, 339, 413] },
    fennec:   { bbox: [37, 26, 406, 414] },
    // 😂 코믹 4총사 (2026-12-29 ah) — 뚱냥이 · 울보 병아리 · 선글라스 시바 · 근육 햄스터 (440×440 손찢음 WebP + 얼굴 96×96)
    chonky:   { bbox: [89, 26, 348, 410] },
    chick:    { bbox: [36, 24, 405, 412] },
    shiba:    { bbox: [104, 32, 334, 407] },
    hamster:  { bbox: [30, 40, 411, 400] },
  };
  Object.keys(CUTOUTS).forEach(function (key) {
    const c = CUTOUTS[key];
    OWNER_OF[key] = 'oddling';
    c.src = 'assets/worlds/oddling/' + key + '.webp?v=' + CARD_VER;
    c.face = 'assets/worlds/oddling/' + key + '_face.webp?v=' + CARD_VER;
    POSES[key] = [{ code: 'CUT', labelKey: 'stand', sayKey: key, hold: 7, hop: 5, sway: 1.4, bbox: c.bbox }];
    AUTO_SEQ[key] = [0];
  });
  Object.keys(WORLDS).forEach(function (w) {
    const W = WORLDS[w];
    if (!W.order) return;
    W.order.forEach(function (key) {
      OWNER_OF[key] = w;
      W.poses[key].code = 'CUT';
      W.poses[key].src = W.dir + key + '.webp' + (W.v ? '?v=' + W.v : '');
      W.poses[key].face = W.dir + key + '_face.webp' + (W.v ? '?v=' + W.v : '');
      POSES[key] = [{ code: 'CUT', labelKey: 'stand', sayKey: W.poses[key].say || W.say, hold: 7, hop: 5, sway: 1.4, bbox: W.poses[key].bbox }];
      AUTO_SEQ[key] = [0];
    });
  });

  // ============================================================
  // 🦕 아기 공룡 5종 — 친구들(oddling) 세계 · 각 4포즈 (440×440 RGBA WebP ≤60KB · card/assets/worlds/dino/)
  //   · P1 = 정본 컷아웃 / P2 = 만세(프테라=활공) / P3 = 점프(프테라=공중제비) / P4 = 꽃받침·낮잠(프테라=구름낮잠)
  //   · bbox = 440px 스프라이트 알파 실측 bbox [x0, y0, x1, 432] (work/oddling_8cast_deploy/build_assets.py)
  //   · 첫 화면(preload)에는 안 불러온다 — 친구들 탭에서 공룡 칩을 누르거나 ?world=oddling&char=rex 딥링크일 때만 lazy load
  // ============================================================
  const DINO = {
    rex: [
      { code: 'P1', labelKey: 'front', sayKey: 'dino_hi', hold: 7, hop: 5, sway: 1.6, bbox: [68, 20, 371, 432] },
      { code: 'P2', labelKey: 'hooray', sayKey: 'dino_yay', hold: 7, hop: 15, sway: 2.4, bbox: [69, 20, 370, 432] },
      { code: 'P3', labelKey: 'jump', sayKey: 'dino_jump', hold: 6, hop: 28, sway: 2.8, bbox: [54, 20, 385, 432] },
      { code: 'P4', labelKey: 'flower', sayKey: 'flower', hold: 7, hop: 8, sway: 2.0, bbox: [61, 20, 378, 432] },
      // 💃 2026-12-30 at: 댄스 2동작 — 춤추는 렉스(흰 셔츠·빨간 나비넥타이·차콜 베스트 · 0원 images --edit · 440×440 RGBA WebP 31.9KB·33.1KB)
      //   · DANCE_1 = 양팔 흔들며 한 발 톡 스텝 / DANCE_2 = 두 팔 번쩍 껑충 그루브 · 정본 4포즈(P1~P4)는 그대로 (기존 인덱스 0~3 무변경)
      //   · 파일: assets/worlds/dino/rex_dance_1.webp · rex_dance_2.webp (code 소문자 = 파일명) — rex 칩·딥링크 때 ensureDinoLoaded 가 6포즈를 함께 lazy load
      { code: 'DANCE_1', labelKey: 'dance', sayKey: 'dance', hold: 6, hop: 15, sway: 5.5, bbox: [67, 13, 373, 427] },
      { code: 'DANCE_2', labelKey: 'dance_turn', sayKey: 'dance_turn', hold: 6, hop: 18, sway: 6.5, bbox: [68, 13, 372, 427] },
    ],
    tri: [
      { code: 'P1', labelKey: 'front', sayKey: 'dino_hi', hold: 7, hop: 5, sway: 1.4, bbox: [58, 20, 381, 432] },
      { code: 'P2', labelKey: 'hooray', sayKey: 'dino_yay', hold: 7, hop: 14, sway: 2.2, bbox: [66, 20, 374, 432] },
      { code: 'P3', labelKey: 'jump', sayKey: 'dino_jump', hold: 6, hop: 24, sway: 2.6, bbox: [41, 20, 399, 432] },
      { code: 'P4', labelKey: 'flower', sayKey: 'flower', hold: 7, hop: 8, sway: 2.0, bbox: [63, 20, 377, 432] },
    ],
    brachi: [
      { code: 'P1', labelKey: 'front', sayKey: 'dino_hi', hold: 8, hop: 4, sway: 1.2, bbox: [31, 20, 409, 432] },
      { code: 'P2', labelKey: 'hooray', sayKey: 'dino_yay', hold: 7, hop: 14, sway: 2.2, bbox: [86, 20, 354, 432] },
      { code: 'P3', labelKey: 'jump', sayKey: 'dino_jump', hold: 6, hop: 26, sway: 2.6, bbox: [32, 20, 407, 432] },
      { code: 'P4', labelKey: 'nap', sayKey: 'dino_nap', hold: 8, hop: 3, sway: 0.8, bbox: [11, 50, 429, 432] },
    ],
    stego: [
      { code: 'P1', labelKey: 'front', sayKey: 'dino_hi', hold: 8, hop: 4, sway: 1.2, bbox: [11, 71, 429, 432] },
      { code: 'P2', labelKey: 'hooray', sayKey: 'dino_yay', hold: 7, hop: 14, sway: 2.2, bbox: [34, 20, 405, 432] },
      { code: 'P3', labelKey: 'jump', sayKey: 'dino_jump', hold: 6, hop: 24, sway: 2.6, bbox: [11, 84, 429, 432] },
      { code: 'P4', labelKey: 'nap', sayKey: 'dino_nap', hold: 8, hop: 3, sway: 0.8, bbox: [11, 150, 429, 432] },
    ],
    ptera: [
      { code: 'P1', labelKey: 'front', sayKey: 'dino_hi', hold: 7, hop: 8, sway: 1.8, bbox: [11, 49, 429, 432] },
      { code: 'P2', labelKey: 'soar', sayKey: 'dino_soar', hold: 8, hop: 14, sway: 2.0, bbox: [11, 76, 429, 432] },
      { code: 'P3', labelKey: 'flip', sayKey: 'dino_flip', hold: 7, hop: 22, sway: 3.0, bbox: [11, 52, 429, 432] },
      { code: 'P4', labelKey: 'cloudnap', sayKey: 'dino_cloudnap', hold: 8, hop: 3, sway: 0.8, bbox: [16, 20, 424, 432] },
    ],
  };
  Object.keys(DINO).forEach(function (key) {
    DINO[key].forEach(function (p) { p.src = 'assets/worlds/dino/' + key + '_' + p.code.toLowerCase() + '.webp?v=' + CARD_VER; });
    OWNER_OF[key] = 'oddling';
    POSES[key] = DINO[key];
    AUTO_SEQ[key] = DINO[key].map(function (_, i) { return i; });   // 자동 모드: 모든 포즈 순환 (렉스는 댄스 2동작까지 6포즈 · 나머지 공룡 4포즈 그대로)
  });

  // ============================================================
  // 🐷 통실이(BOKDWAJI #019) · 🐱 금복이(GEUMBOK #020) — 친구들(oddling) 세계 · 각 2포즈 (440×440 RGBA WebP ≤60KB · card/assets/worlds/oddling/)
  //   · 통실이: POUCH(복주머니 · 기본) → COINS(금화 만세) / 금복이: WAVE(대박 초대 · 기본) → BOW(꾸벅 인사)
  //   · 로지와 같은 손찢음 크림 테두리(tear_paper 720 → 440) · bbox = 440px 스프라이트 알파 실측값
  //   · 첫 화면(preload)에는 안 불러온다 — 친구들 탭에서 이 칩을 누르거나 ?world=oddling&char=bokdwaji|geumbok 딥링크일 때만 lazy load
  // ============================================================
  //   · 2026-12-29 ah: 💰 신년 올스타 4종(통실이·금복이·복호랑이·판다)에 **세배(SEBAE) + 축하(CHEER)** 포즈 추가 (각 기존 포즈 + 세배 + 축하)
  //   · 복호랑이(tiger)·판다(panda)는 CUTOUTS(1포즈) → LUCKY(기존 CUT + 세배 + 축하)로 편입 (tiger.webp · panda.webp 그대로)
  const LUCKY = {
    bokdwaji: [
      { code: 'POUCH', labelKey: 'bok_pouch', sayKey: 'bokdwaji', hold: 7, hop: 6, sway: 1.8, bbox: [67, 24, 367, 415] },
      { code: 'COINS', labelKey: 'bok_coins', sayKey: 'bokdwaji', hold: 6, hop: 16, sway: 2.4, bbox: [43, 23, 397, 414] },
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae_full', hold: 7, hop: 4, sway: 1.2, bbox: [27, 29, 413, 412] },
      { code: 'CHEER', labelKey: 'cheer', sayKey: 'cheer_bokdwaji', hold: 6, hop: 16, sway: 2.4, bbox: [95, 29, 350, 414] },
    ],
    geumbok: [
      { code: 'WAVE', labelKey: 'geum_wave', sayKey: 'geumbok', hold: 7, hop: 5, sway: 1.6, bbox: [82, 24, 360, 415] },
      { code: 'BOW', labelKey: 'geum_bow', sayKey: 'geumbok', hold: 7, hop: 4, sway: 1.2, bbox: [64, 25, 371, 415] },
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae_full', hold: 7, hop: 4, sway: 1.2, bbox: [27, 37, 412, 407] },
      { code: 'CHEER', labelKey: 'cheer', sayKey: 'cheer_geumbok', hold: 6, hop: 18, sway: 2.6, bbox: [60, 27, 384, 413] },
    ],
    tiger: [
      { code: 'CUT', labelKey: 'stand', sayKey: 'tiger', hold: 7, hop: 5, sway: 1.4, bbox: [75, 25, 366, 414], src: 'assets/worlds/oddling/tiger.webp?v=' + CARD_VER },
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae_full', hold: 7, hop: 4, sway: 1.2, bbox: [28, 29, 410, 410] },
      { code: 'CHEER', labelKey: 'cheer', sayKey: 'cheer_tiger', hold: 6, hop: 18, sway: 2.6, bbox: [71, 31, 373, 414] },
    ],
    panda: [
      { code: 'CUT', labelKey: 'stand', sayKey: 'panda', hold: 7, hop: 5, sway: 1.4, bbox: [83, 26, 359, 412], src: 'assets/worlds/oddling/panda.webp?v=' + CARD_VER },
      { code: 'SEBAE', labelKey: 'sebae', sayKey: 'sebae_full', hold: 7, hop: 4, sway: 1.2, bbox: [39, 27, 410, 411] },
      { code: 'CHEER', labelKey: 'cheer', sayKey: 'cheer_panda', hold: 6, hop: 18, sway: 2.6, bbox: [46, 30, 395, 414] },
    ],
  };
  Object.keys(LUCKY).forEach(function (key) {
    LUCKY[key].forEach(function (p) { if (!p.src) p.src = 'assets/worlds/oddling/' + key + '_' + p.code.toLowerCase() + '.webp?v=' + CARD_VER; });
    OWNER_OF[key] = 'oddling';
    POSES[key] = LUCKY[key];
    AUTO_SEQ[key] = LUCKY[key].map(function (_, i) { return i; });   // 자동 모드: 모든 포즈 순환
  });

  // ============================================================
  // 🐶 보슬이 7포즈 (친구들 탭 · 2026-12-29 ag) — 안녕!·쩌돈!·응?·삐짐!·졸림·고마워!·사탕
  //   · 표정 스티커 6종(downloads/boya_stickers_6pack_0won) + 사탕(downloads/boya_bonus_lollipop_lick_0won) → 440×440 RGBA WebP (card/assets/worlds/oddling/boya7_*.webp)
  //   · 원본 삑삑이 탭의 보슬이(1포즈 assets/worlds/bbik/boya.webp)는 그대로 — 친구들 탭 전용 키 'boya7'
  // 🐈‍⬛ 아기 엠버 6포즈 (친구들 탭 · 2026-12-29 ag) — OK·ㅋㅋ·깜짝·흥!·졸림·응원! (오리지널 Ember v1.0)
  //   · 생존 탭의 엠버 v1.0(1포즈 assets/worlds/saengjon/ember_v1.webp)은 그대로 — 친구들 탭 전용 키 'babyember' (뉴엠버 v2 와 이름 구분: '아기 엠버')
  //   · 둘 다 첫 화면(preload)엔 0 — 친구들 탭에서 이 칩을 누르거나 ?world=oddling&char= 딥링크일 때만 lazy load
  // ============================================================
  const PACKS = {
    boya7: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'boya7_',
      poses: [
        { code: 'HI', labelKey: 'boya_hi', sayKey: 'boya_hi', hold: 7, hop: 6, sway: 1.8, bbox: [55, 8, 384, 432] },
        { code: 'HAPPY', labelKey: 'boya_happy', sayKey: 'boya_happy', hold: 6, hop: 12, sway: 2.4, bbox: [55, 8, 384, 432] },
        { code: 'SHY', labelKey: 'boya_shy', sayKey: 'boya_shy', hold: 7, hop: 4, sway: 1.6, bbox: [55, 8, 384, 432] },
        { code: 'POUT', labelKey: 'boya_pout', sayKey: 'boya_pout', hold: 7, hop: 5, sway: 1.4, bbox: [55, 8, 384, 432] },
        { code: 'SLEEPY', labelKey: 'boya_sleepy', sayKey: 'boya_sleepy', hold: 8, hop: 3, sway: 1.0, bbox: [55, 8, 385, 432] },
        { code: 'THANKS', labelKey: 'boya_thanks', sayKey: 'boya_thanks', hold: 7, hop: 6, sway: 1.6, bbox: [55, 8, 384, 432] },
        { code: 'CANDY', labelKey: 'boya_candy', sayKey: 'boya_candy', hold: 7, hop: 8, sway: 2.2, bbox: [130, 23, 309, 431] },
      ],
    },
    babyember: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'babyember_',
      poses: [
        { code: 'OK', labelKey: 'em_ok', sayKey: 'em_ok', hold: 7, hop: 5, sway: 1.4, bbox: [46, 31, 393, 409] },
        { code: 'LOL', labelKey: 'em_lol', sayKey: 'em_lol', hold: 6, hop: 10, sway: 2.0, bbox: [66, 31, 374, 409] },
        { code: 'SHOCK', labelKey: 'em_shock', sayKey: 'em_shock', hold: 7, hop: 14, sway: 2.0, bbox: [47, 31, 393, 409] },
        { code: 'ANGRY', labelKey: 'em_angry', sayKey: 'em_angry', hold: 7, hop: 4, sway: 1.2, bbox: [66, 31, 373, 409] },
        { code: 'SLEEPY', labelKey: 'em_sleepy', sayKey: 'em_sleepy', hold: 8, hop: 3, sway: 1.0, bbox: [67, 31, 373, 409] },
        { code: 'CHEER', labelKey: 'em_cheer', sayKey: 'em_cheer', hold: 6, hop: 18, sway: 2.6, bbox: [31, 33, 409, 407] },
      ],
    },
    // ============================================================
    // 🦖 20261231bb: 양모 아기 티라노 '렉스' (feltrex) — 《보슬이와 친구들》 EP.03 새 친구 · 3포즈 (친구들 탭 · PACKS · lazy 0KB 첫 화면)
    //   · HI 안녕/기본 = downloads/bosul_ep03_rex_sheet_1231/REX_FELT_SOLO_ANCHOR.png (정면 단독 앵커 컷)
    //   · SMILE 활짝 웃음 = raw/REX_EXPR_SMILE_raw_v1.png (분홍 혀·두 팔 번쩍) · FREEZE 얼음! = raw/REX_EXPR_FREEZE_raw_v1.png (동그란 눈·작은 O 입·두 팔 뻣뻣)
    //   · 0원 누끼: rembg isnet-general-use + 크림 배(가슴) 알파 반투명 보정(work/card_ep03_felt_20261231/clean_rex_cut.py · build_rex_sprites.py)
    //     → 440×440 RGBA WebP (bottom 432 · bbox = 실측값) + 얼굴 96×96
    //   · 공룡 탭의 기존 'rex'(4+2포즈)는 그대로 — 이 친구는 복·인기 탭 전용 키 'feltrex' (기존 키·딥링크 0변경)
    // ============================================================
    feltrex: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'feltrex_',
      poses: [
        { code: 'HI', labelKey: 'rx_hi', sayKey: 'rx_hi', hold: 7, hop: 5, sway: 1.6, bbox: [92, 20, 348, 432] },
        { code: 'SMILE', labelKey: 'rx_smile', sayKey: 'rx_smile', hold: 6, hop: 10, sway: 2.2, bbox: [58, 20, 381, 432] },
        { code: 'FREEZE', labelKey: 'rx_freeze', sayKey: 'rx_freeze', hold: 7, hop: 12, sway: 2.0, bbox: [56, 20, 383, 432] },
      ],
    },
    // ============================================================
    // 🏆 2026-12-29 aj: 60배틀 S급 12마리 × 2포즈 = 24컷 (친구들 탭 · PACKS · lazy 0KB 첫 화면)
    //   · 신년 가족 4(복·인기): 옹글복 · 감뽀실 · 보듬콩 · 꾸벅쇠 / 코믹 4: 참복만 · 펄럭씨 · 파토게 · 스침치 / 힐링 동물 4: 파루 · 로피 · 울리 · 레티
    //   · 440×440 손찢음 RGBA WebP ≤40KB · 얼굴 96×96 · bbox = 440px 스프라이트 알파 실측값
    //   · poses[0] = P1(기본) · poses[1] = P2(추가 포즈)
    // ============================================================
    ongeulbok: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'ongeulbok_',
      poses: [
        { code: 'P1', labelKey: 'ob_p1', sayKey: 'ob_p1', hold: 7, hop: 6, sway: 1.8, bbox: [57, 27, 381, 412] },
        { code: 'P2', labelKey: 'ob_p2', sayKey: 'ob_p2', hold: 7, hop: 16, sway: 2.4, bbox: [64, 27, 367, 413] },
      ],
    },
    gampposil: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'gampposil_',
      poses: [
        { code: 'P1', labelKey: 'gp_p1', sayKey: 'gp_p1', hold: 7, hop: 8, sway: 2.0, bbox: [45, 33, 392, 416] },
        { code: 'P2', labelKey: 'gp_p2', sayKey: 'gp_p2', hold: 7, hop: 4, sway: 1.2, bbox: [83, 32, 354, 412] },
      ],
    },
    bodeumkong: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'bodeumkong_',
      poses: [
        { code: 'P1', labelKey: 'bk_p1', sayKey: 'bk_p1', hold: 7, hop: 5, sway: 1.6, bbox: [29, 114, 411, 327] },
        { code: 'P2', labelKey: 'bk_p2', sayKey: 'bk_p2', hold: 7, hop: 8, sway: 2.0, bbox: [29, 113, 410, 329] },
      ],
    },
    kkubeoksoe: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'kkubeoksoe_',
      poses: [
        { code: 'P1', labelKey: 'kb_p1', sayKey: 'kb_p1', hold: 7, hop: 4, sway: 1.2, bbox: [30, 28, 414, 410] },
        { code: 'P2', labelKey: 'kb_p2', sayKey: 'kb_p2', hold: 7, hop: 18, sway: 2.6, bbox: [79, 25, 365, 415] },
      ],
    },
    chambokman: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'chambokman_',
      poses: [
        { code: 'P1', labelKey: 'cm_p1', sayKey: 'cm_p1', hold: 7, hop: 5, sway: 1.6, bbox: [28, 53, 408, 387] },
        { code: 'P2', labelKey: 'cm_p2', sayKey: 'cm_p2', hold: 7, hop: 3, sway: 1.0, bbox: [30, 90, 409, 348] },
      ],
    },
    peolleokssi: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'peolleokssi_',
      poses: [
        { code: 'P1', labelKey: 'pk_p1', sayKey: 'pk_p1', hold: 7, hop: 6, sway: 1.8, bbox: [109, 28, 328, 412] },
        { code: 'P2', labelKey: 'pk_p2', sayKey: 'pk_p2', hold: 7, hop: 16, sway: 2.6, bbox: [105, 28, 338, 410] },
      ],
    },
    patoge: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'patoge_',
      poses: [
        { code: 'P1', labelKey: 'pt_p1', sayKey: 'pt_p1', hold: 7, hop: 7, sway: 2.0, bbox: [29, 56, 411, 385] },
        { code: 'P2', labelKey: 'pt_p2', sayKey: 'pt_p2', hold: 7, hop: 3, sway: 0.8, bbox: [29, 41, 412, 393] },
      ],
    },
    seuchimchi: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'seuchimchi_',
      poses: [
        { code: 'P1', labelKey: 'sc_p1', sayKey: 'sc_p1', hold: 7, hop: 5, sway: 1.6, bbox: [96, 30, 343, 414] },
        { code: 'P2', labelKey: 'sc_p2', sayKey: 'sc_p2', hold: 7, hop: 14, sway: 2.4, bbox: [83, 30, 359, 407] },
      ],
    },
    paru: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'paru_',
      poses: [
        { code: 'P1', labelKey: 'pr_p1', sayKey: 'pr_p1', hold: 7, hop: 5, sway: 1.4, bbox: [30, 34, 409, 410] },
        { code: 'P2', labelKey: 'pr_p2', sayKey: 'pr_p2', hold: 7, hop: 10, sway: 2.2, bbox: [29, 37, 413, 408] },
      ],
    },
    ropi: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'ropi_',
      poses: [
        { code: 'P1', labelKey: 'rp_p1', sayKey: 'rp_p1', hold: 7, hop: 4, sway: 1.2, bbox: [51, 29, 389, 415] },
        { code: 'P2', labelKey: 'rp_p2', sayKey: 'rp_p2', hold: 7, hop: 10, sway: 2.2, bbox: [29, 36, 411, 407] },
      ],
    },
    ulli: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'ulli_',
      poses: [
        { code: 'P1', labelKey: 'ul_p1', sayKey: 'ul_p1', hold: 7, hop: 6, sway: 2.0, bbox: [27, 32, 411, 411] },
        { code: 'P2', labelKey: 'ul_p2', sayKey: 'ul_p2', hold: 7, hop: 4, sway: 1.2, bbox: [46, 28, 389, 411] },
      ],
    },
    leti: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'leti_',
      poses: [
        { code: 'P1', labelKey: 'lt_p1', sayKey: 'lt_p1', hold: 7, hop: 8, sway: 2.0, bbox: [26, 37, 414, 401] },
        { code: 'P2', labelKey: 'lt_p2', sayKey: 'lt_p2', hold: 7, hop: 5, sway: 1.4, bbox: [76, 24, 363, 411] },
      ],
    },
    // ============================================================
    // ✨ 2026-12-29 al: 예비 S- 6마리 × 2포즈 = 12컷 (친구들 탭 · PACKS · lazy 0KB 첫 화면)
    //   · 복·인기: 매듭담(전통 매듭) · 꼬순덕(참새) / 코믹: 넵파카(알파카) · 내일찐(찐빵) / 힐링 동물: 마슈(구운 마시멜로) · 피스타(뚱카롱)
    //   · 440×440 손찢음 RGBA WebP · 얼굴 96×96 · bbox = 440px 스프라이트 알파 실측값
    //   · poses[0] = P1(기본) · poses[1] = P2(추가 포즈)
    // ============================================================
    neppaka: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'neppaka_',
      poses: [
        { code: 'P1', labelKey: 'np_p1', sayKey: 'np_p1', hold: 7, hop: 5, sway: 1.6, bbox: [95, 30, 345, 413] },
        { code: 'P2', labelKey: 'np_p2', sayKey: 'np_p2', hold: 7, hop: 3, sway: 1.0, bbox: [31, 45, 411, 398] },
      ],
    },
    mashu: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'mashu_',
      poses: [
        { code: 'P1', labelKey: 'ms_p1', sayKey: 'ms_p1', hold: 7, hop: 4, sway: 1.4, bbox: [85, 26, 358, 413] },
        { code: 'P2', labelKey: 'ms_p2', sayKey: 'ms_p2', hold: 7, hop: 3, sway: 1.6, bbox: [26, 30, 417, 410] },
      ],
    },
    maedeupdam: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'maedeupdam_',
      poses: [
        { code: 'P1', labelKey: 'md_p1', sayKey: 'md_p1', hold: 7, hop: 5, sway: 1.6, bbox: [28, 45, 413, 390] },
        { code: 'P2', labelKey: 'md_p2', sayKey: 'md_p2', hold: 7, hop: 14, sway: 2.4, bbox: [31, 35, 411, 405] },
      ],
    },
    naeiljjin: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'naeiljjin_',
      poses: [
        { code: 'P1', labelKey: 'nj_p1', sayKey: 'nj_p1', hold: 7, hop: 6, sway: 1.8, bbox: [46, 31, 392, 414] },
        { code: 'P2', labelKey: 'nj_p2', sayKey: 'nj_p2', hold: 7, hop: 12, sway: 2.2, bbox: [56, 30, 390, 411] },
      ],
    },
    pista: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'pista_',
      poses: [
        { code: 'P1', labelKey: 'pi_p1', sayKey: 'pi_p1', hold: 7, hop: 5, sway: 1.6, bbox: [42, 29, 401, 416] },
        { code: 'P2', labelKey: 'pi_p2', sayKey: 'pi_p2', hold: 7, hop: 18, sway: 2.6, bbox: [41, 25, 393, 411] },
      ],
    },
    kkosundeok: {
      v: CARD_VER, dir: 'assets/worlds/oddling/', prefix: 'kkosundeok_',
      poses: [
        { code: 'P1', labelKey: 'ks_p1', sayKey: 'ks_p1', hold: 7, hop: 5, sway: 1.6, bbox: [60, 30, 379, 414] },
        { code: 'P2', labelKey: 'ks_p2', sayKey: 'ks_p2', hold: 7, hop: 18, sway: 2.6, bbox: [43, 25, 395, 412] },
      ],
    },
  };
  Object.keys(PACKS).forEach(function (key) {
    const P = PACKS[key];
    P.poses.forEach(function (p) { p.src = P.dir + P.prefix + p.code.toLowerCase() + '.webp?v=' + P.v; });
    OWNER_OF[key] = 'oddling';
    POSES[key] = P.poses;
    AUTO_SEQ[key] = P.poses.map(function (_, i) { return i; });
  });

  // ============================================================
  // 🗂️ 캐릭터 카테고리 탭 (2026-12-29 ah) — 7개 탭 · 기본 진입 = 복·인기 · 생존 탭 제거
  //   · 복·인기: 로지 · 금복이 · 통실이 · 복호랑이 · 판다 · 보슬이(7포즈) · 아기 엠버(6포즈)  — 아기 엠버 v1.0 6포즈는 babyember 로 안전 유지
  //   · 코믹: 뚱냥이 · 울보 병아리 · 선글라스 시바 · 근육 햄스터 / 힐링 동물: 말티즈·펭귄·수달·카피바라·쿼카·사막여우
  //   · 오드링: 피노·뉴엠버·님보·씰로·루모 + 킨토·토리·티코 / 공룡 5 / 동화 9 / 삑삑이 10
  //   · 모든 기존 캐릭터 키 보존 — ?char=... 딥링크는 그 캐릭터가 속한 새 탭으로 자동 활성화
  // ============================================================
  const TABS = [
    { key: 'popular', chars: ['hongmi', 'geumbok', 'bokdwaji', 'tiger', 'panda', 'boya7', 'feltrex', 'babyember', 'ongeulbok', 'gampposil', 'bodeumkong', 'kkubeoksoe', 'maedeupdam', 'kkosundeok'] },
    { key: 'comic', chars: ['chonky', 'chick', 'shiba', 'hamster', 'chambokman', 'peolleokssi', 'patoge', 'seuchimchi', 'neppaka', 'naeiljjin'] },
    { key: 'healing', chars: ['maltese', 'penguin', 'otter', 'capybara', 'quokka', 'fennec', 'paru', 'ropi', 'ulli', 'leti', 'mashu', 'pista'] },
    { key: 'oddling', chars: ['pino', 'ember', 'nimbo', 'sealo', 'lumo', 'kinto', 'tori', 'tiko'] },
    { key: 'dino', chars: ['rex', 'tri', 'brachi', 'stego', 'ptera'] },
    { key: 'fairy', chars: ['alice', 'rabbit', 'red', 'pinocchio', 'dokkaebi', 'jara', 'daltokki', 'littleprince', 'mermaid'] },
    { key: 'bbik', chars: ['bbik', 'obok', 'cheolkeok', 'parksajang', 'jinsang', 'truckbot', 'cuby', 'aura', 'bumper'] },
  ];
  // 🐾 2026-12-29 ai (사장님 #155417): 옛 1포즈 '보슬이'(삑삑이 탭 boya) → 7포즈 '보슬이'(복·인기 탭 boya7)로 통일
  //   · 어디로 들어오든(?char=boya 딥링크 · 옛 임시저장 mascot:'boya' · 홈의 삑삑이 보슬이 카드 링크) 항상 7포즈 보슬이가 열린다
  const CHAR_ALIAS = { boya: 'boya7' };
  function canonChar(k) { return (k && CHAR_ALIAS[k]) ? CHAR_ALIAS[k] : k; }
  const TAB_BY_KEY = {};
  TABS.forEach(function (tb) {
    TAB_BY_KEY[tb.key] = tb;
    tb.chars.forEach(function (c) { WORLD_OF[c] = tb.key; });
  });
  ['hongmi', 'pino', 'ember', 'nimbo', 'sealo', 'lumo'].forEach(function (c) { OWNER_OF[c] = 'oddling'; });
  // 얼굴 칩 이미지 — 캐릭터별 (assets/poses 6마리 · worlds/oddling · worlds/bbik · worlds/fairy)
  const FACE_SRC = {};
  Object.keys(WORLDS.oddling.faces).forEach(function (k) { FACE_SRC[k] = WORLDS.oddling.faces[k]; });
  ['bbik', 'fairy'].forEach(function (w) {
    const W = WORLDS[w];
    W.order.forEach(function (k) { FACE_SRC[k] = W.poses[k].face; });
  });

  // 배경 세계 6종 (기본: 2027 새해 해돋이 = newyear) — 배경 점 6개로만 전환
  // name / msg 는 언어별 키 (nameKey → I18N['theme_'+key], msg → I18N[lang].themeMsg_<key>)
  // newyear·spring·winter: 외부 이미지 없이 캔버스 프로시저럴 배경(procedural) — alwaysGreet: 이름이 비어도 기본 인사 리본 표시
  const THEMES = {
    // ===== 20261231bw: 글로벌 양모 무대 6종 (downloads/bosul_global_stages_1231 — 1280×720 WebP <150KB · lazy load · cover-fit 렌더) =====
    //   · 맨 앞 순위 · 꽃밭 나무다리 · 소나무 숲길 · 별밤 털실 기차 · 무지개 구름 마을 · 노을 양모 해변 · 동화 빵집
    woolmeadow: {
      nameKey: 'woolmeadow', bg: 'assets/bg/bg_wool_meadow.webp', baseFill: '#BFE3F5',
      ribbon: '#FFF0C8', ribbonEdge: '#E3B36A', ribbonStar: '#FFF9E0', ink: '#4A3418',
      tag: '#FFE2A8', tagInk: '#5B3A16',
      tapes: ['#9ED4F0', '#F7C7D3'],
      confetti: ['#FFD166', '#FFB7C5', '#FFFFFF', '#9ED08A', '#BFE3F0', '#F7E08B'],
      shapes: ['petal', 'star', 'circle', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(40,70,20,0.14)',
    },
    woolpine: {
      nameKey: 'woolpine', bg: 'assets/bg/bg_wool_pine.webp', baseFill: '#6E9A5A',
      ribbon: '#FFF1D0', ribbonEdge: '#D9A867', ribbonStar: '#FFF8E0', ink: '#3F2E18',
      tag: '#FFE4B5', tagInk: '#523516',
      tapes: ['#E8B266', '#7FA65A'],
      confetti: ['#FFE9A8', '#FFF2CC', '#FFFFFF', '#A8D08A', '#F7C88B', '#FFD166'],
      shapes: ['petal', 'circle', 'star', 'circle'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(20,40,10,0.16)',
    },
    wooltrain: {
      nameKey: 'wooltrain', bg: 'assets/bg/bg_wool_train.webp', baseFill: '#141C3A',
      ribbon: '#FFE3A8', ribbonEdge: '#C88A3E', ribbonStar: '#FFF3D0', ink: '#3A2A18',
      tag: '#FFD9A0', tagInk: '#5A3315',
      tapes: ['#F2B569', '#5B6AA8'],
      confetti: ['#FFE9A8', '#FFFFFF', '#FFD166', '#8A9AE0', '#F7B267', '#C9D6FF'],
      shapes: ['star', 'circle', 'star', 'circle'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(4,8,30,0.30)',
    },
    woolcloud: {
      nameKey: 'woolcloud', bg: 'assets/bg/bg_wool_cloud.webp', baseFill: '#F3E6F2',
      ribbon: '#FFE6EC', ribbonGrad: ['#FFF3F5', '#FFD3DF'], ribbonEdge: '#EFA0B8', ribbonStar: '#FFF8E2', ink: '#6B3A4A',
      tag: '#FFE1CE', tagInk: '#7C4034',
      tapes: ['#F7B7C8', '#BFE3B0'],
      confetti: ['#FFD3DF', '#FFE08A', '#BFE3F0', '#C6A8EB', '#FFFFFF', '#FFC2D4'],
      shapes: ['circle', 'star', 'petal', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(120,90,140,0.12)',
    },
    woolbeach: {
      nameKey: 'woolbeach', bg: 'assets/bg/bg_wool_beach.webp', baseFill: '#F7B98A',
      ribbon: '#FFEBD0', ribbonEdge: '#E0A36A', ribbonStar: '#FFF6E0', ink: '#5A3320',
      tag: '#FFDCC0', tagInk: '#5E3418',
      tapes: ['#F6B56C', '#7FD4CC'],
      confetti: ['#FFD166', '#FFE9A8', '#FFFFFF', '#8FE3DA', '#F7B267', '#FFC2D4'],
      shapes: ['circle', 'star', 'rect', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(90,40,20,0.14)',
    },
    woolbakery: {
      nameKey: 'woolbakery', bg: 'assets/bg/bg_wool_bakery.webp', baseFill: '#6B6BA8',
      ribbon: '#FFF0D0', ribbonEdge: '#D9934A', ribbonStar: '#FFF6DC', ink: '#4A2C18',
      tag: '#FFDCAE', tagInk: '#5B3716',
      tapes: ['#F2B569', '#C97A5A'],
      confetti: ['#FFD166', '#FFE9A8', '#FFF2DD', '#F7B267', '#E7C08C', '#FFFFFF'],
      shapes: ['circle', 'star', 'rect', 'circle'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(40,24,60,0.18)',
    },

    // ===== 20261231cd: 글로벌 양모 무대 2·3탄 12종 (1280×720 WebP ≤180KB · lazy load · cover-fit 렌더) =====
    //   · downloads/bosul_global_stages_part2_1231 (07~12) · part3_1231 (13~18) → 1탄 6종(woolmeadow~woolbakery) 바로 뒤 · 총 18종
    woolsnow: {
      nameKey: 'woolsnow', bg: 'assets/bg/bg_wool_snow.webp', baseFill: '#162C66',
      ribbon: '#E6F2FD', ribbonEdge: '#8DB9E0', ribbonStar: '#FFFFFF', ink: '#2E4A6B',
      tag: '#DCEFFA', tagInk: '#2E5273',
      tapes: ['#CFE0FF', '#F6C56B'],
      confetti: ['#FFFFFF', '#E8F1FF', '#CFE0FF', '#FFD166', '#C9DAF7', '#FFB7C5'],
      shapes: ['flake', 'star', 'circle', 'circle'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(6,12,40,0.28)',
    },
    wooldesert: {
      nameKey: 'wooldesert', bg: 'assets/bg/bg_wool_desert.webp', baseFill: '#E8B45A',
      ribbon: '#FFF1D0', ribbonEdge: '#D9934A', ribbonStar: '#FFF8E0', ink: '#5A3A16',
      tag: '#FFE3B0', tagInk: '#5E3A16',
      tapes: ['#E8743A', '#2EB5B0'],
      confetti: ['#FFD166', '#FF8A5B', '#2EC4B6', '#FFFFFF', '#F7B7C5', '#FFE9A8'],
      shapes: ['circle', 'star', 'tri', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(90,50,10,0.14)',
    },
    woolcoral: {
      nameKey: 'woolcoral', bg: 'assets/bg/bg_wool_coral.webp', baseFill: '#1B7C9E',
      ribbon: '#E8FBFF', ribbonEdge: '#5FB6C9', ribbonStar: '#FFFFFF', ink: '#1F4E63',
      tag: '#D6F3FA', tagInk: '#1F4E63',
      tapes: ['#FF7F6A', '#2ED1C4'],
      confetti: ['#FF8A73', '#FFD166', '#7FE3E0', '#C6A8EB', '#FFFFFF', '#FFB7C5'],
      shapes: ['circle', 'circle', 'star', 'petal'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(6,40,60,0.22)',
    },
    woolautumn: {
      nameKey: 'woolautumn', bg: 'assets/bg/bg_wool_autumn.webp', baseFill: '#C96A2A',
      ribbon: '#FFEFD0', ribbonEdge: '#D9823A', ribbonStar: '#FFF7DD', ink: '#5A2E14',
      tag: '#FFDDAA', tagInk: '#5E3013',
      tapes: ['#E2553A', '#F2B233'],
      confetti: ['#FF8A3D', '#FFD166', '#E2553A', '#FFF2CC', '#FFB347', '#FFFFFF'],
      shapes: ['petal', 'circle', 'star', 'petal'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'spring',
      vignette: 'rgba(80,30,6,0.16)',
    },
    woollotus: {
      nameKey: 'woollotus', bg: 'assets/bg/bg_wool_lotus.webp', baseFill: '#7FD3C9',
      ribbon: '#FFF0F4', ribbonEdge: '#EFA0B8', ribbonStar: '#FFF8E2', ink: '#5A3346',
      tag: '#FFE1E8', tagInk: '#7C3A4A',
      tapes: ['#FFB7C5', '#5FBF8A'],
      confetti: ['#FFC2D4', '#FFE08A', '#FFFFFF', '#9ED08A', '#BFE3F0', '#FFD166'],
      shapes: ['petal', 'circle', 'petal', 'star'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(30,70,50,0.12)',
    },
    woolspace: {
      nameKey: 'woolspace', bg: 'assets/bg/bg_wool_space.webp', baseFill: '#2A1E66',
      ribbon: '#EDE4FF', ribbonEdge: '#9B7FE0', ribbonStar: '#FFF6C8', ink: '#3A2A6E',
      tag: '#E4D8FF', tagInk: '#4A3480',
      tapes: ['#FFD166', '#7FD4CC'],
      confetti: ['#FFD166', '#FF9EC4', '#9BE8D8', '#FFFFFF', '#C6A8EB', '#FFE9A8'],
      shapes: ['star', 'circle', 'star', 'circle'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(8,6,40,0.26)',
    },
    woolcandy: {
      nameKey: 'woolcandy', bg: 'assets/bg/bg_wool_candy.webp', baseFill: '#BFE3F5',
      ribbon: '#FFEAF2', ribbonEdge: '#F2A7C0', ribbonStar: '#FFF8E2', ink: '#6B3A52',
      tag: '#FFDDEB', tagInk: '#7A3C58',
      tapes: ['#F7B7C8', '#7FD4CC'],
      confetti: ['#FFB7D5', '#FFE08A', '#A8E6E0', '#FFFFFF', '#C6A8EB', '#FFC2A0'],
      shapes: ['circle', 'petal', 'star', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(120,80,120,0.10)',
    },
    woolmushroom: {
      nameKey: 'woolmushroom', bg: 'assets/bg/bg_wool_mushroom.webp', baseFill: '#1E3358',
      ribbon: '#FFEFD2', ribbonEdge: '#D9934A', ribbonStar: '#FFF7DC', ink: '#4A2E1A',
      tag: '#FFDDB2', tagInk: '#5B3716',
      tapes: ['#E2553A', '#F2B233'],
      confetti: ['#FFD166', '#FFE9A8', '#FFFFFF', '#A8D08A', '#FF8A5B', '#C9D6FF'],
      shapes: ['circle', 'star', 'circle', 'petal'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'winter',
      vignette: 'rgba(10,30,40,0.26)',
    },
    wooldino: {
      nameKey: 'wooldino', bg: 'assets/bg/bg_wool_dino.webp', baseFill: '#6FBF4A',
      ribbon: '#FFF6D8', ribbonEdge: '#E0A63A', ribbonStar: '#FFFBE8', ink: '#2E4A18',
      tag: '#E4F7C8', tagInk: '#365616',
      tapes: ['#FFD166', '#E2557A'],
      confetti: ['#FFD166', '#FF8AB0', '#7FD4F0', '#FFFFFF', '#A8E063', '#C6A8EB'],
      shapes: ['petal', 'star', 'circle', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(20,50,10,0.14)',
    },
    woolballoon: {
      nameKey: 'woolballoon', bg: 'assets/bg/bg_wool_balloon.webp', baseFill: '#1B3A8A',
      ribbon: '#E8F2FF', ribbonEdge: '#7FA8E0', ribbonStar: '#FFF6C8', ink: '#2E4270',
      tag: '#DCE8FF', tagInk: '#2E4270',
      tapes: ['#F7B7C8', '#7FD4CC'],
      confetti: ['#FFD166', '#FFB7C5', '#BFE3F0', '#FFFFFF', '#C6A8EB', '#FFE9A8'],
      shapes: ['circle', 'star', 'petal', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(8,16,50,0.24)',
    },
    woolblock: {
      nameKey: 'woolblock', bg: 'assets/bg/bg_wool_block.webp', baseFill: '#8FD3F0',
      ribbon: '#FFF3D6', ribbonEdge: '#E0A63A', ribbonStar: '#FFFBE8', ink: '#4A3218',
      tag: '#FFE6B8', tagInk: '#5A3A16',
      tapes: ['#E2555A', '#F2B233'],
      confetti: ['#FFD166', '#FF7A7A', '#6FC3F0', '#A8E063', '#FFFFFF', '#FFB7C5'],
      shapes: ['rect', 'star', 'circle', 'tri'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(30,60,90,0.12)',
    },
    woolbook: {
      nameKey: 'woolbook', bg: 'assets/bg/bg_wool_book.webp', baseFill: '#141C44',
      ribbon: '#FFE9B8', ribbonEdge: '#C8913E', ribbonStar: '#FFF6D0', ink: '#3A2A1A',
      tag: '#FFDCA0', tagInk: '#5A3815',
      tapes: ['#E8B266', '#5B6AA8'],
      confetti: ['#FFE9A8', '#FFD166', '#FFFFFF', '#8A9AE0', '#C9D6FF', '#F7B267'],
      shapes: ['star', 'circle', 'star', 'rect'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(4,8,30,0.30)',
    },
    // ===== 20261229ao: 맨 앞 순위 — 양모펠트·털실 미니어처 배경 3종 (1280×960 WebP <150KB · lazy load — preload 안 함, 고를 때만 로드) =====
    felthanok: {
      nameKey: 'felthanok', bg: 'assets/bg/bg_felt_hanok.webp', baseFill: '#1A2142',
      ribbon: '#FFE3A8', ribbonEdge: '#C88A3E', ribbonStar: '#FFF3D0', ink: '#4A2F1C',
      tag: '#FFD9A0', tagInk: '#5A3315',
      tapes: ['#F2B05E', '#8AA6D8'],
      confetti: ['#FFFFFF', '#FFE9A8', '#F2B05E', '#C9D6FF', '#F7D9A8', '#FFFFFF'],
      shapes: ['star', 'circle', 'flake', 'circle'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'newyear',
      vignette: 'rgba(8,12,36,0.30)',
    },
    feltsnow: {
      nameKey: 'feltsnow', bg: 'assets/bg/bg_felt_snowvillage.webp', baseFill: '#16224A',
      ribbon: '#E6F2FD', ribbonEdge: '#8DB9E0', ribbonStar: '#FFFFFF', ink: '#35506B',
      tag: '#DCEFFA', tagInk: '#2E5273',
      tapes: ['#CFE0FF', '#F6C56B'],
      confetti: ['#FFFFFF', '#E8F1FF', '#CFE0FF', '#FFE9C8', '#C9DAF7', '#FFFFFF'],
      shapes: ['flake', 'circle', 'star', 'circle'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(6,12,40,0.30)',
    },
    feltcafe: {
      nameKey: 'feltcafe', bg: 'assets/bg/bg_felt_cafe.webp', baseFill: '#4A2A1B',
      ribbon: '#FFE6C4', ribbonEdge: '#C88F55', ribbonStar: '#FFF2DD', ink: '#4E311F',
      tag: '#FFDDBE', tagInk: '#5E3418',
      tapes: ['#F2C27E', '#C9B08E'],
      confetti: ['#FFF2DD', '#F2C27E', '#FFD1A1', '#E7C08C', '#FFF8EC', '#FFFFFF'],
      shapes: ['circle', 'star', 'rect', 'circle'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(30,16,8,0.18)',
    },
    // ===== 20261231bb: 《보슬이와 친구들》 EP.03 새 양모 배경 2종 (1280×960 WebP <150KB · lazy load — preload 안 함, 고를 때만 로드) =====
    //   · felthearth 아궁이 부엌 = BG_EP03_01_KITCHEN_HEARTH_v2_CLAYFLOOR_16x9.png (흙바닥·납작돌 v2 · 16:9 → 4:3 크롭 x0=110 → 1280×960)
    //   · feltmoonbed 별밤 아랫목 = BG_EP03_03_MOONLIGHT_WINDOW_BED_16x9.png (초승달 창가·호롱불·누비 이불 · 4:3 중앙 크롭 → 1280×960)
    felthearth: {
      nameKey: 'felthearth', bg: 'assets/bg/bg_felt_hearth.webp', baseFill: '#3A2114',
      ribbon: '#FFE2B0', ribbonEdge: '#D9934A', ribbonStar: '#FFF4D8', ink: '#4A2C18',
      tag: '#FFD9A8', tagInk: '#5A3315',
      tapes: ['#E8B266', '#8A6A48'],
      confetti: ['#FFD166', '#FFE9A8', '#FFF2CC', '#FFB347', '#F7A54A', '#FFFFFF'],
      shapes: ['star', 'circle', 'star', 'circle'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(28,14,6,0.22)',
    },
    feltmoonbed: {
      nameKey: 'feltmoonbed', bg: 'assets/bg/bg_felt_moonbed.webp', baseFill: '#1A1E45',
      ribbon: '#E7EEFF', ribbonEdge: '#8AA0DC', ribbonStar: '#FFFFFF', ink: '#2A3560',
      tag: '#DCE4FF', tagInk: '#2A3560',
      tapes: ['#C9D6FF', '#F2C27E'],
      confetti: ['#FFFFFF', '#FFE9A8', '#C9D6FF', '#FFF3D0', '#FFD166', '#BFD0FF'],
      shapes: ['star', 'flake', 'circle', 'star'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(6,10,40,0.30)',
    },
    // ===== 2026-12-29 ag: 고퀄 일러스트 배경 5종 (1280×960 WebP <150KB · lazy load — preload 안 함, 고를 때만 로드) =====
    hanok: {
      nameKey: 'hanok', bg: 'assets/bg/bg_hanok.webp', baseFill: '#0E1730',
      ribbon: '#FFE3A8', ribbonEdge: '#C88A3E', ribbonStar: '#FFF3D0', ink: '#4A2F1C',
      tag: '#FFD9A0', tagInk: '#5A3315',
      tapes: ['#F2B569', '#8AA6D8'],
      confetti: ['#FFFFFF', '#E8F1FF', '#FFD166', '#F6C56B', '#C9DAF7', '#FFFFFF'],
      shapes: ['flake', 'circle', 'star', 'circle'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(8,14,40,0.28)',
    },
    ocean: {
      nameKey: 'ocean', bg: 'assets/bg/bg_ocean.webp', baseFill: '#123A44',
      ribbon: '#FFE0B0', ribbonEdge: '#D9934A', ribbonStar: '#FFF1D0', ink: '#4A2E1C',
      tag: '#FFE0B8', tagInk: '#5C3416',
      tapes: ['#F6B56C', '#7FD4CC'],
      confetti: ['#FFD166', '#FFE9A8', '#FFFFFF', '#8FE3DA', '#F7B267', '#FFF6D8'],
      shapes: ['circle', 'star', 'rect', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(6,30,40,0.14)',
    },
    golden: {
      nameKey: 'golden', bg: 'assets/bg/bg_golden.webp', baseFill: '#0B1030',
      ribbon: '#FFE4A8', ribbonEdge: '#D7A14B', ribbonStar: '#FFF5D8', ink: '#4E2F1A',
      tag: '#FFDCA0', tagInk: '#5B3414',
      tapes: ['#F2C46B', '#6C7BD6'],
      confetti: ['#FFD166', '#FFE9A8', '#F7B267', '#FFE4A8', '#FFF6D8', '#E85D75'],
      shapes: ['star', 'circle', 'star', 'rect'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'newyear',
      vignette: 'rgba(5,7,26,0.26)',
    },
    cafe: {
      nameKey: 'cafe', bg: 'assets/bg/bg_cafe.webp', baseFill: '#3B2A22',
      ribbon: '#FFE6C4', ribbonEdge: '#C88F55', ribbonStar: '#FFF2DD', ink: '#4E311F',
      tag: '#FFDDBE', tagInk: '#5E3418',
      tapes: ['#E7A86C', '#C9B08E'],
      confetti: ['#FFE2B8', '#FFD1A1', '#E7C08C', '#FFF2DD', '#D9B48A', '#FFFFFF'],
      shapes: ['circle', 'rect', 'circle', 'star'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(30,16,8,0.16)',
    },
    party: {
      nameKey: 'party', bg: 'assets/bg/bg_party.webp', baseFill: '#1A1030',
      ribbon: '#FFE2A8', ribbonEdge: '#D99A4E', ribbonStar: '#FFF4D8', ink: '#4E2F1A',
      tag: '#FFD9A8', tagInk: '#5B3414',
      tapes: ['#F6C56B', '#F26D6D'],
      confetti: ['#FFD166', '#F26D6D', '#7FE3C4', '#F7B267', '#FFE9A8', '#E85D75'],
      shapes: ['star', 'circle', 'rect', 'tri'],
      poses: [5, 6, 7, 3, 2, 8, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(8,6,24,0.28)',
    },
    // ===== 2026-12-29 al: 특이·고퀄 일러스트 배경 5종 (1280×960 WebP <150KB · lazy load — preload 안 함, 고를 때만 로드) =====
    cloudtrain: {
      nameKey: 'cloudtrain', bg: 'assets/bg/bg_cloudtrain.webp', baseFill: '#1A1440',
      ribbon: '#FFE3A8', ribbonEdge: '#C88A3E', ribbonStar: '#FFF3D0', ink: '#4A2F1C',
      tag: '#FFD9A0', tagInk: '#5A3315',
      tapes: ['#F2B569', '#8AA6D8'],
      confetti: ['#FFD166', '#FFE9A8', '#FFFFFF', '#B9A8F0', '#F7B267', '#FFC0D8'],
      shapes: ['star', 'circle', 'rect', 'star'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'newyear',
      vignette: 'rgba(10,8,36,0.22)',
    },
    moon: {
      nameKey: 'moon', bg: 'assets/bg/bg_moon.webp', baseFill: '#0A1030',
      ribbon: '#FFF0C8', ribbonEdge: '#D9B25E', ribbonStar: '#FFF7DC', ink: '#4A3418',
      tag: '#FFE7B0', tagInk: '#5A3912',
      tapes: ['#F6D27A', '#8DA8E8'],
      confetti: ['#FFE9A8', '#FFFFFF', '#C9D6FF', '#FFD166', '#A8C0F5', '#FFF6D8'],
      shapes: ['star', 'star', 'circle', 'rect'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(4,8,28,0.30)',
    },
    cake: {
      nameKey: 'cake', bg: 'assets/bg/bg_cake.webp', baseFill: '#F7DCE4',
      ribbon: '#FFE6EC', ribbonGrad: ['#FFF3F5', '#FFD3DF'], ribbonEdge: '#EFA0B8', ribbonStar: '#FFF8E2', ink: '#6B3A4A',
      tag: '#FFE1CE', tagInk: '#7C4034',
      tapes: ['#F7B7C8', '#BFE3B0'],
      confetti: ['#FFD3DF', '#FFC0D2', '#FFE8EE', '#FFF2D8', '#FFD9C6', '#FFFFFF'],
      shapes: ['circle', 'star', 'rect', 'petal'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'birthday',
      vignette: 'rgba(120,60,80,0.14)',
    },
    onsen: {
      nameKey: 'onsen', bg: 'assets/bg/bg_onsen.webp', baseFill: '#0E1B33',
      ribbon: '#FFE8C2', ribbonEdge: '#D9A867', ribbonStar: '#FFF5DC', ink: '#4B321C',
      tag: '#FFDCAE', tagInk: '#5B3716',
      tapes: ['#F6C56B', '#7FB6E8'],
      confetti: ['#FFFFFF', '#EAF2FF', '#FFE9A8', '#C9D6F5', '#F7D9A8', '#FFFFFF'],
      shapes: ['flake', 'circle', 'star', 'circle'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(6,18,40,0.30)',
    },
    arcade: {
      nameKey: 'arcade', bg: 'assets/bg/bg_arcade.webp', baseFill: '#150A24',
      ribbon: '#FFDFF4', ribbonEdge: '#D567B8', ribbonStar: '#FFFFFF', ink: '#3A1B3E',
      tag: '#D9F6FF', tagInk: '#134A5A',
      tapes: ['#FF6FD8', '#4FE0E8'],
      confetti: ['#FF6FD8', '#4FE0E8', '#FFD166', '#FFFFFF', '#B58CFF', '#FF9E6B'],
      shapes: ['star', 'circle', 'rect', 'tri'],
      poses: [5, 6, 7, 3, 2, 8, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(8,4,24,0.28)',
    },
    // ===== 20261229ao: 아이들 최애 판타지 배경 5종 (1280×960 WebP <150KB · lazy load — preload 안 함, 고를 때만 로드) =====
    themepark: {
      nameKey: 'themepark', bg: 'assets/bg/bg_themepark.webp', baseFill: '#2A1B46',
      ribbon: '#FFE3F4', ribbonEdge: '#D567B8', ribbonStar: '#FFFFFF', ink: '#3A1B3E',
      tag: '#FFD9F0', tagInk: '#5B3A7A',
      tapes: ['#F3D9F0', '#5B3A7A'],
      confetti: ['#FFD166', '#FF9ED2', '#8FE3DA', '#FFF2B8', '#B58CFF', '#FFFFFF'],
      shapes: ['star', 'circle', 'rect', 'tri'],
      poses: [5, 6, 7, 3, 2, 8, 4, 9],
      melody: 'cheer',
      vignette: 'rgba(20,8,46,0.26)',
    },
    spacestation: {
      nameKey: 'spacestation', bg: 'assets/bg/bg_spacestation.webp', baseFill: '#0B1233',
      ribbon: '#DCE6FF', ribbonEdge: '#7F97E8', ribbonStar: '#FFFFFF', ink: '#26315E',
      tag: '#DCE6FF', tagInk: '#26315E',
      tapes: ['#7F97E8', '#F3D9A8'],
      confetti: ['#FFFFFF', '#DCE6FF', '#FFE9A8', '#B9A8F0', '#8FE3DA', '#FFF6D8'],
      shapes: ['star', 'circle', 'star', 'circle'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(4,8,30,0.30)',
    },
    library: {
      nameKey: 'library', bg: 'assets/bg/bg_library.webp', baseFill: '#2A1A12',
      ribbon: '#F2DCB8', ribbonEdge: '#C88A3E', ribbonStar: '#FFF3D0', ink: '#4A2D1B',
      tag: '#F2DCB8', tagInk: '#4A2D1B',
      tapes: ['#E8B86B', '#9C7B52'],
      confetti: ['#FFE9A8', '#FFD166', '#FFF2DD', '#E7C08C', '#F7B267', '#FFFFFF'],
      shapes: ['star', 'rect', 'circle', 'star'],
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'praise',
      vignette: 'rgba(26,12,4,0.26)',
    },
    catcafe: {
      nameKey: 'catcafe', bg: 'assets/bg/bg_catcafe.webp', baseFill: '#3A2416',
      ribbon: '#F7E3C6', ribbonEdge: '#C88F55', ribbonStar: '#FFF2DD', ink: '#5A3A22',
      tag: '#F7E3C6', tagInk: '#5A3A22',
      tapes: ['#F2C27E', '#D9A88A'],
      confetti: ['#FFF2DD', '#FFD1A1', '#F7B7C8', '#E7C08C', '#FFF8EC', '#FFFFFF'],
      shapes: ['circle', 'star', 'circle', 'rect'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
      vignette: 'rgba(28,14,6,0.20)',
    },
    strawberry: {
      nameKey: 'strawberry', bg: 'assets/bg/bg_strawberry.webp', baseFill: '#3A1420',
      ribbon: '#FFE1E4', ribbonEdge: '#E0708A', ribbonStar: '#FFF8E2', ink: '#5A1F28',
      tag: '#FFE1E4', tagInk: '#5A1F28',
      tapes: ['#FF8FA3', '#8FD3A8'],
      confetti: ['#FF8FA3', '#FFE1E4', '#FFFFFF', '#FFD166', '#8FD3A8', '#FFC2D4'],
      shapes: ['petal', 'circle', 'star', 'circle'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(46,10,20,0.24)',
    },
    cheer: {
      nameKey: 'cheer', bg: 'assets/bg/bg_cheer.webp',
      ribbon: '#FFE9A8', ribbonEdge: '#E3C264', ink: '#5B4636',
      tag: '#FFD9E2', tagInk: '#7A3A4B',
      tapes: ['#9FD6F2', '#FFC2D4'],
      confetti: ['#FF8FA3', '#FFD166', '#8FD3B6', '#8FB8F0', '#C6A8EB', '#FFFFFF'],
      shapes: ['star', 'tri', 'rect', 'circle'],
      // 피노·뉴엠버 포즈 목록: 맨 앞 2칸 = 세배(0)·인사(1) 이라 기존 순서는 +2
      poses: [5, 6, 7, 3, 2, 8, 4, 9],
      melody: 'cheer',
    },
    birthday: {
      nameKey: 'birthday', bg: 'assets/bg/bg_birthday.webp',
      ribbon: '#FFD6E1', ribbonEdge: '#EBA6BA', ink: '#5B3A44',
      tag: '#FFE9A8', tagInk: '#6B4E12',
      tapes: ['#F7D46B', '#A9DCF2'],
      confetti: ['#FF8FA3', '#FFD166', '#FFC2D4', '#C6A8EB', '#9FD6F2', '#F7E08B'],
      shapes: ['circle', 'ribbon', 'star', 'rect'],
      poses: [2, 5, 3, 7, 6, 8, 4, 9],
      melody: 'birthday',
    },
    praise: {
      nameKey: 'praise', bg: 'assets/bg/bg_praise.webp',
      ribbon: '#FFF0B8', ribbonEdge: '#E2C166', ink: '#4F4A2A',
      tag: '#D9F0D0', tagInk: '#2F5A36',
      tapes: ['#F7C7D3', '#B9E0B4'],
      confetti: ['#FFB7C5', '#FFE08A', '#9ED08A', '#BFE3F0', '#FFFFFF', '#C6A8EB'],
      shapes: ['petal', 'star', 'circle', 'rect'],
      poses: [2, 3, 5, 6, 4, 7, 8, 9],
      melody: 'praise',
    },
    newyear: {
      nameKey: 'newyear', bg: null, procedural: 'newyear', alwaysGreet: true, baseFill: '#0B1030',
      ribbon: '#FFDCA6', ribbonGrad: ['#FFE8B4', '#FFB48C'], ribbonEdge: '#E08A45', ribbonStar: '#FFF6D8', ink: '#5A3320',
      tag: '#FFE2A8', tagInk: '#6B3A16',
      tapes: ['#F6C56B', '#F39A86'],
      confetti: ['#FFD166', '#F26D6D', '#7FE3C4', '#F7B267', '#FFE9A8', '#E85D75'],
      shapes: ['star', 'circle', 'rect', 'tri'],
      // 🎊 2027 새해 테마: 한복 세배(0) → 인사(1) 최우선 → 만세·점프 → 기존 순서
      poses: [0, 1, 6, 7, 2, 5, 3, 8, 4, 9],
      melody: 'newyear',
      vignette: 'rgba(5,7,26,0.40)',
    },
    // 🌸 5번째 배경 — 따뜻한 살구·베이비핑크 봄 하늘 + 종이 언덕·꽃밭·벚꽃나무 + 흩날리는 벚꽃잎 (프로시저럴 0원)
    spring: {
      nameKey: 'spring', bg: null, procedural: 'spring', alwaysGreet: true, baseFill: '#FFE3E2',
      ribbon: '#FFE6EC', ribbonGrad: ['#FFF3F5', '#FFD3DF'], ribbonEdge: '#EFA0B8', ribbonStar: '#FFF8E2', ink: '#6B3A4A',
      tag: '#FFE1CE', tagInk: '#7C4034',
      tapes: ['#F7B7C8', '#BFE3B0'],
      confetti: ['#FFD3DF', '#FFC0D2', '#FFE8EE', '#FFF2D8', '#FFD9C6', '#FFFFFF'],
      shapes: ['petal', 'petal', 'circle', 'star'],
      poses: [2, 3, 5, 8, 6, 7, 4, 9],
      melody: 'spring',
      vignette: 'rgba(150,80,90,0.15)',
    },
    // ❄️ 6번째 배경 — 포근한 연하늘·페일 민트 겨울 하늘 + 눈 덮인 종이 언덕·소나무·따뜻한 노란 창문 오두막 + 내리는 눈송이 (프로시저럴 0원)
    winter: {
      nameKey: 'winter', bg: null, procedural: 'winter', alwaysGreet: true, baseFill: '#D6EAF7',
      ribbon: '#E6F2FD', ribbonGrad: ['#F5FBFF', '#D5E8FA'], ribbonEdge: '#8DB9E0', ribbonStar: '#FFFFFF', ink: '#35506B',
      tag: '#DCEFFA', tagInk: '#2E5273',
      tapes: ['#8FC6E8', '#F6C56B'],
      confetti: ['#FFFFFF', '#EAF6FF', '#D6ECFA', '#FFE9C8', '#C9E6F5', '#F7FCFF'],
      shapes: ['flake', 'circle', 'circle', 'star'],
      poses: [2, 5, 6, 3, 7, 8, 4, 9],
      melody: 'winter',
      vignette: 'rgba(30,70,110,0.16)',
    },
  };

  // 캔버스 기본 배치 (960×720 논리 좌표)
  const FRAME_GEO = { cx: 356, cy: 396, size: 400, rot: -0.058, seed: 77 };
  const MASCOT_GEO = { mx: 716, groundY: 628, draw: 392 };
  // 🐾 2026-12-29 ai: 왼쪽 자리 투샷 모드 — 사진 액자 대신 친구(캐릭터)를 오른쪽 친구와 나란히 세운다 (투명 누끼 · 액자 테두리 0px · 추가 이미지 0KB)
  //   · 왼쪽 친구 발밑 = 오른쪽 친구와 같은 지면(628 - LAYOUT_LIFT = 554) · 자리는 사진 액자 자리(중심 x 356)의 왼쪽
  //   · 말풍선은 사진 이름표(photoTag) 엔진을 그대로 재사용 — 앵커 높이는 사진 액자 중심(322)과 같은 groundY - 232
  const LEFT_GEO = { mx: 300, groundY: 628, draw: 392, bubbleUp: 232 };
  const LEFT_DEFAULT = 'geumbok';         // 처음 🐾 친구 모드로 바꿀 때 왼쪽에 서는 기본 친구 (금복이)
  const LEFT_SCALE_MIN = 0.55, LEFT_SCALE_MAX = 1.6;
  // 2026-12-29 첫 진입 기본 배치 — 리본이 하단 여백(투명 흰 글씨, 글자 y596~648)으로 내려오면서
  //   사진 틀·캐릭터(이름표 포함)를 LAYOUT_LIFT 만큼 위로 올려 겹침 0 — 이름표 하단 583, 리본 글자 상단 596
  //   · 새 방문자·↺ 초기화에만 적용 · 예전 임시저장본(legacyLayout)은 저장된 위치 그대로 보존
  const LAYOUT_LIFT = 74;
  // 회전 스텝 (±10° · 정수 걸음으로 세어 한도에서 돌아와도 정확히 0 으로 복귀) · 한도
  const FRAME_ROT_STEP = Math.PI / 18;
  const FRAME_ROT_STEPS_MAX = 18; // ±180°
  const CHAR_ROT_STEP = Math.PI / 18;
  const CHAR_ROT_STEPS_MAX = 4;   // ±40°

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
    ctx.beginPath(); ctx.moveTo(x + r, y);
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

  // (이름 호격 '아/야' 자동 조합은 없앴다 — 메시지는 입력한 그대로 리본에 표시)

  // ============================================================
  // 2. 상태
  // ============================================================
  const state = {
    mascot: 'hongmi',      // #1 기본 주인공 — 2027 정미년 붉은 아기 양 '로지'
    world: 'popular',      // 캐릭터 탭: popular(복·인기) | comic(코믹) | healing(힐링 동물) | oddling(오드링) | dino(공룡) | fairy(동화) | bbik(삑삑이)
    worldChar: {},         // 탭별 마지막으로 고른 캐릭터 (탭을 오갈 때 기억 · 없으면 그 탭 첫 캐릭터)
    theme: 'newyear',      // 기본 첫 화면 = 2027 새해 해돋이·불꽃
    customBg: null,        // 🖼️ 내 배경 HTMLImageElement (기기 안에서만 읽음 · 서버 전송 0건 · 저장 안 함)
    customBgUrl: '',       // 내 배경 objectURL (원형 썸네일용 · 새 사진 고를 때 이전 URL 해제)
    customBgOn: false,     // true = 지금 배경이 내 배경 (기존 배경 점 6개 중 하나를 누르면 false 로 복귀)
    name: '',
    message: '',
    photo: null,            // HTMLImageElement (메모리에만 존재 · 저장 안 함)
    photoName: '',
    isSample: false,
    photoTr: { zoom: 1, tx: 0, ty: 0 },      // 사진 액자 안 이동·확대
    char: { scale: 1, flip: 1, ox: 0, oy: -LAYOUT_LIFT, rot: 0, rotSteps: 0 }, // 캐릭터 크기·뒤집기·위치·회전(라디안 = rotSteps × ±10°) — 2026-12-29 기본 높이 = LAYOUT_LIFT 위로
    leftMode: 'photo',      // 🐾 2026-12-29 ai: 왼쪽 자리 2모드 — 'photo' = 내 사진 액자(기본 · 100% 그대로) | 'char' = 친구 투샷(투명 누끼 · 액자 테두리 0px)
    leftChar: { key: LEFT_DEFAULT, scale: 1, flip: 1, ox: 0, oy: -LAYOUT_LIFT, rot: 0, rotSteps: 0 },   // 왼쪽 친구(투샷 모드) 크기·뒤집기·위치·회전 — 오른쪽 캐릭터와 완전 별개
    ribbonScale: 1.0,        // 리본 글씨 크기 배율 (인라인 편집 중 －/＋)
    ribbonFont: '',          // 리본 글씨체 — '' = 기본(Do Hyeon) · jua | gaegu | dongle | gamja (인라인 글씨체 칩)
    ribbonShape: 'none',     // 리본 모양 6종: none(기본 = 없음/투명) | paper | pill | gold | cloud | festive — 2026-12-29 첫 진입 기본
    ribbonColor: '#ffffff',  // 리본 글씨 색 5종 (인라인 색 스와치): #ffffff(기본 = 흰색) #4a2c1c #1a1a1a #c93838 #d49a1a
    ribbonDock: 'bottom',    // 리본 첫 자리 — 'bottom' = 기본 하단 여백(꼬리표 위) · 'top' = 예전 윗자리(예전 임시저장본 복원용 그대로 보존)
    legacyLayout: false,     // true = 예전 임시저장본 복원(리본 윗자리·사진 틀/캐릭터 예전 높이 그대로 보존 · 새 기본 배치 적용 안 함)
    ribbonOx: 0,             // 리본 이동 (960×720 좌표 · 리본을 끌면 옮겨짐 · 기본 자리 기준 상대)
    ribbonOy: 0,
    frameScale: 1.0,         // 사진 틀(액자) 크기 배율 (사진 틀 톡 → 플로팅 바 －/＋, 0.70~1.30)
    frameRot: 0,             // 사진 틀 회전 (라디안 = frameRotSteps × ±10° · FRAME_GEO.rot 기준 상대 · ±180°)
    frameRotSteps: 0,
    frameShape: 'torn',      // 사진 틀 모양 5종: torn | circle | heart | star | polaroid
    frameOx: 0,              // 사진 틀(액자) 전체 이동 — 사진 틀 바가 열린 상태에서 프레임을 끌면 테이프·액자·이름표·사진 통째로 이동 (960×720 좌표)
    frameOy: -LAYOUT_LIFT,   // 2026-12-29 기본 높이 = LAYOUT_LIFT 위로 (리본 하단 자리 확보)
    nameScale: 1.0,          // 사진 이름표 글씨 크기 배율 (인라인 편집 중 －/＋)
    photoTagOx: 0, photoTagOy: 0,   // 2026-12-29: 사진 만화 말풍선(이름표) 손가락 드래그 오프셋 — 프레임 로컬 좌표(px) · 기본 0 · 프레임을 따라 함께 움직인다
    bubbleScale: 1.0,        // 말풍선 글씨 크기 배율 (인라인 편집 중 －/＋)
    bubbleFont: '',          // 말풍선 글씨체 — '' = 기본(Noto Sans KR) · jua | gaegu | dongle | gamja (인라인 글씨체 칩)
    bubbleColor: '#4a2c1c',  // 말풍선 글씨 색 5종 (리본과 같은 색 스와치)
    bubbleOx: 0,             // 말풍선 단독 이동 (960×720 좌표 · 말풍선을 끌면 옮겨짐 · 기본 자리 기준 상대 · 리본과 완전 별개)
    bubbleOy: 0,
    bubbleShape: 'round',    // 🗨️ 2026-12-29 ah: 말풍선 모양 3종 — round(둥근 타원 · 기본) | cloud(몽글 구름) | shout(반짝 외침)
    bubbleRotSteps: 0,       // 말풍선 회전 (정수 걸음 × ±10° · 기본 BUBBLE_ROT 위에 더해짐)
    photoTagShape: 'round',  // 📷 사진(주인공) 만화 말풍선 모양 3종 — round | cloud | shout
    photoTagRotSteps: 0,     // 사진 만화 말풍선 회전 (정수 걸음 × ±10°)
    photoTagFont: '',        // 📷 2026-12-29 ak: 사진 이름표(photoTag)·왼쪽 친구 말풍선 글씨체 — '' = 기본(FONT_TEXT) · jua | gaegu | dongle | gamja | songmyung | yeonsung | blackhansans (오른쪽 말풍선과 동일 8종)
    photoTagColor: '#4a2c1c', // 📷 2026-12-29 ak: 사진 이름표(photoTag)·왼쪽 친구 말풍선 글씨 색 5종 (오른쪽 말풍선과 동일)
    customBubble: '',        // 말풍선에 직접 쓴 대사 — 비우면 포즈별 기본 대사로 자동 복귀
    auto: true,              // true = 포즈 자동 순환, false = 고른 포즈에 고정
    poseIdx: 0,
    stickers: [],            // ✨ 미니 스티커 20종(2페이지 · 8 + 12) — 최대 8개 { id, kind, x, y, size, rot } · 960×720 논리 좌표 (2026-12-29 al)
    rec: null,               // 영상 녹화 중 { active, startTick, seq }
    musicOn: false,
  };

  // 리본 글씨 — 사용자가 메시지 칸(또는 리본 톡 편집)에 직접 쓴 문구를 앞에 '{name}아/야,' 를 붙이지 않고 그대로 표시.
  //   비어 있으면 테마별 기본 인사(이름 없이, 5개 국어): newyear '2027 새해 복 많이 받으세요!' 등.
  //   · 최대 3줄(엔터로 줄바꿈) · 줄바꿈을 뺀 글자 수 60자까지 — normalizeRibbon 이 항상 이 규칙으로 다듬는다.
  function ribbonText() {
    const m = String(state.message || '').replace(/\r/g, '');
    if (m.trim()) return m;
    const th = THEMES[state.theme];
    return th ? themeMsgBare(state.theme) : '';
  }
  // 여러 줄 글씨 정리 — 최대 maxLines 줄(Enter 줄바꿈) · 줄바꿈을 뺀 글자 수 maxChars 까지
  function normalizeLines(raw, maxLines, maxChars) {
    const s = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n');
    const lines = s.split('\n').slice(0, maxLines);
    let out = '', count = 0;
    for (let i = 0; i < lines.length; i++) {
      if (i > 0) out += '\n';
      const ln = lines[i];
      for (let j = 0; j < ln.length; j++) {
        if (count >= maxChars) break; // 줄바꿈 제외 maxChars 자까지
        out += ln[j]; count++;
      }
      if (count >= maxChars) break;
    }
    return out;
  }
  function normalizeRibbon(raw) { return normalizeLines(raw, 3, 60); }   // 리본: 최대 3줄 · 60자
  function normalizeName(raw) { return normalizeLines(raw, 4, 60); }     // 사진 이름표(photoTag): 최대 4줄 · 60자 (2026-12-29 — 3줄·40자에서 확대)

  // ============================================================
  // 3. 이미지 로드 (전부 로컬 상대경로)
  // ============================================================
  const images = { bg: {}, poses: {}, sample: null };
  function loadImage(src) {
    return new Promise(function (resolve) {
      const im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { console.warn('[card] 이미지 로드 실패:', src); resolve(null); };
      im.src = src;
    });
  }
  function poseImg(who, code) { return images.poses[who + '_' + code] || null; }

  // 세계 탭(삑삑이 · 생존 · 동화) 스프라이트는 그 탭을 누를 때(또는 ?world= 딥링크)만 불러온다 — 첫 화면 용량 그대로
  // 🦕 아기 공룡 5종(4포즈)은 ?world=oddling 첫 화면에서도 안 불러온다 — 공룡 칩을 누르거나 ?char= 딥링크일 때만 lazy load
  const dinoLoaded = {};    // { rex: true, ... }
  const dinoLoading = {};
  function ensureDinoLoaded(key) {
    if (!DINO[key] || dinoLoaded[key]) return Promise.resolve();
    if (dinoLoading[key]) return dinoLoading[key];
    dinoLoading[key] = Promise.all(DINO[key].map(function (p) {
      return loadImage(p.src).then(function (im) {
        if (im) { images.poses[key + '_' + p.code] = im; afterSpriteLoaded(); }
        else console.warn('[card] 공룡 스프라이트 로드 실패:', p.src);
      });
    })).then(function () { dinoLoaded[key] = true; afterSpriteLoaded(); });
    return dinoLoading[key];
  }
  // 🐷 통실이 · 🐱 금복이 (친구들 탭 2포즈) 도 그 칩·딥링크 때만 lazy load — 첫 화면 용량 그대로
  const luckyLoaded = {};
  const luckyLoading = {};
  function ensureLuckyLoaded(key) {
    if (!LUCKY[key] || luckyLoaded[key]) return Promise.resolve();
    if (luckyLoading[key]) return luckyLoading[key];
    luckyLoading[key] = Promise.all(LUCKY[key].map(function (p) {
      return loadImage(p.src).then(function (im) {
        if (im) { images.poses[key + '_' + p.code] = im; afterSpriteLoaded(); }
        else console.warn('[card] 통실이·금복이 스프라이트 로드 실패:', p.src);
      });
    })).then(function () { luckyLoaded[key] = true; afterSpriteLoaded(); });
    return luckyLoading[key];
  }
  // 🐶 보슬이 7포즈 · 🐈‍⬛ 아기 엠버 6포즈 (친구들 탭 PACKS) — 칩·딥링크 때만 lazy load (첫 화면 0)
  const packLoaded = {};
  const packLoading = {};
  function ensurePackLoaded(key) {
    if (!PACKS[key] || packLoaded[key]) return Promise.resolve();
    if (packLoading[key]) return packLoading[key];
    packLoading[key] = Promise.all(PACKS[key].poses.map(function (p) {
      return loadImage(p.src).then(function (im) {
        if (im) { images.poses[key + '_' + p.code] = im; afterSpriteLoaded(); }
        else console.warn('[card] 포즈팩 스프라이트 로드 실패:', p.src);
      });
    })).then(function () { packLoaded[key] = true; afterSpriteLoaded(); });
    return packLoading[key];
  }
  const worldLoaded = {};   // { bbik: true, ... } 로드 완료 표시 (oddling 은 preload 가 이미 로드)
  const worldLoading = {};  // 진행 중인 Promise (중복 요청 방지)
  // 🐾 KINTO · TORI · TIKO (친구들 탭 1포즈 누끼) 도 그 칩·딥링크 때만 lazy load — 첫 화면 용량 그대로
  const cutLoaded = {};
  const cutLoading = {};
  function ensureCutLoaded(key) {
    if (!CUTOUTS[key] || cutLoaded[key]) return Promise.resolve();
    if (cutLoading[key]) return cutLoading[key];
    cutLoading[key] = loadImage(CUTOUTS[key].src).then(function (im) {
      if (im) images.poses[key + '_CUT'] = im;
      else console.warn('[card] 세계 스프라이트 로드 실패:', CUTOUTS[key].src);
      cutLoaded[key] = true; afterSpriteLoaded();
    });
    return cutLoading[key];
  }
  function ensureWorldLoaded(world) {
    if (!WORLDS[world] || !WORLDS[world].order || worldLoaded[world]) return Promise.resolve();   // 삑삑이·동화만 스프라이트 일괄 로드 (나머지는 칩 클릭 때 1마리씩 lazy)
    if (worldLoading[world]) return worldLoading[world];
    const W = WORLDS[world];
    worldLoading[world] = Promise.all(W.order.map(function (key) {
      return loadImage(W.poses[key].src).then(function (im) {
        if (im) { images.poses[key + '_CUT'] = im; afterSpriteLoaded(); }
        else console.warn('[card] 세계 스프라이트 로드 실패:', W.poses[key].src);
      });
    })).then(function () { worldLoaded[world] = true; afterSpriteLoaded(); });
    return worldLoading[world];
  }

  // 🖼️ 배경 이미지 lazy load (2026-12-29 ag) — 첫 화면엔 0KB, 배경 칩을 고를 때(setTheme)·저장본 복원 때 그 1장만 불러온다
  const themeLoaded = {};
  const themeLoading = {};
  function ensureThemeLoaded(key) {
    const th = THEMES[key];
    if (!th || !th.bg) return Promise.resolve();
    if (images.bg[key] || themeLoaded[key]) return Promise.resolve();
    if (themeLoading[key]) return themeLoading[key];
    themeLoading[key] = loadImage(th.bg).then(function (im) {
      if (im) { images.bg[key] = im; themeLoaded[key] = true; afterSpriteLoaded(); }
      else console.warn('[card] 배경 이미지 로드 실패:', th.bg);
      delete themeLoading[key];
    });
    return themeLoading[key];
  }

  // 💃 2026-12-30 at: lazy 댄스 포즈 로더 — POSES[who] 안의 `lazy: true` 포즈(로지 dance_1·dance_2)만 그때그때 받는다
  //   · 첫 화면 preload 제외 · AUTO_SEQ 자동 순환에서는 아직 안 받은 lazy 포즈를 빼고 돌다가, 한 바퀴 다 돌면(autoSeqOf) 그때 받아 다음 바퀴부터 합류
  //   · 댄스 동작 칩을 누를 때(selectPose) · 왼쪽 친구(투샷)로 고를 때(ensureLeftCharLoaded) · 복원된 선택이 댄스일 때 · 사진/영상/GIF 출력 전(exportPng · exportVideo · buildCardGif)에 받는다
  const lazyPoseLoading = {};
  function lazyPosesPending(who) {
    return (POSES[who] || []).some(function (p) { return p.lazy && !images.poses[who + '_' + p.code] && !p.lazyFailed; });
  }
  function ensureLazyPosesLoaded(who) {
    const list = (POSES[who] || []).filter(function (p) { return p.lazy && !images.poses[who + '_' + p.code] && !p.lazyFailed; });
    if (!list.length) return Promise.resolve();
    if (lazyPoseLoading[who]) return lazyPoseLoading[who];
    lazyPoseLoading[who] = Promise.all(list.map(function (p) {
      const src = 'assets/poses/' + who + '_' + p.code.toLowerCase() + '.webp?v=' + CARD_VER;
      return loadImage(src).then(function (im) {
        if (im) { images.poses[who + '_' + p.code] = im; afterSpriteLoaded(); }
        else { p.lazyFailed = true; console.warn('[card] 댄스 스프라이트 로드 실패:', src); }
      });
    })).then(function () { delete lazyPoseLoading[who]; afterSpriteLoaded(); });
    return lazyPoseLoading[who];
  }
  function poseReady(who, p) { return !p.lazy || !!images.poses[who + '_' + p.code]; }
  // 자동 순환 시퀀스 — AUTO_SEQ[who] 중 아직 안 받은 lazy 포즈는 빼고, 받은 포즈들만으로 한 바퀴(tick ≥ 합)를 다 돌면 그때 lazy 댄스 포즈를 받아 둔다
  function autoSeqOf(who, list, tick) {
    const full = AUTO_SEQ[who].filter(function (i) { return i < list.length; });
    const avail = full.filter(function (i) { return poseReady(who, list[i]); });
    if (avail.length && avail.length < full.length) {
      let cyc = 0;
      for (let i = 0; i < avail.length; i++) cyc += holdFrames(list[avail[i]]);
      if (tick >= cyc) ensureLazyPosesLoaded(who);
      return avail;
    }
    return avail.length ? avail : full;
  }

  function preload() {
    const jobs = [];
    // 2026-12-29 ag: 배경 이미지는 preload 하지 않는다 (lazy) — 기본 테마 newyear 는 프로시저럴 0KB
    WORLDS.oddling.chars.forEach(function (who) {
      if (DINO[who] || CUTOUTS[who] || LUCKY[who] || PACKS[who]) return;   // 🦕 공룡 5종 · 🐾 킨토·토리·티코 · 🐷 통실이·🐱 금복이 · 🐶 보슬이7·🐈‍⬛ 아기엠버 는 첫 화면에서 안 불러온다 — 칩 클릭/?char= 딥링크 때 lazy load
      POSES[who].forEach(function (p) {
        if (p.lazy) return;   // 💃 2026-12-30 at: 로지 댄스 2동작은 첫 화면에서 안 받는다 — 칩 선택·자동 첫 바퀴 뒤·출력 전 그때 lazy load (첫 화면 0KB · 요청 0건)
        const src = 'assets/poses/' + who + '_' + p.code.toLowerCase() + '.webp?v=' + CARD_VER;
        jobs.push(loadImage(src).then(function (im) { images.poses[who + '_' + p.code] = im; }));
      });
    });
    // 2026-12-29 ai: 미사용 샘플 사진(assets/sample/sample_boya.webp · 51KB) preload 제거 — 첫 진입은 빈 안내 액자라 쓰지 않는다
    //   → 투샷 모드 추가분을 상쇄하고도 첫 로딩이 ah 보다 가볍다 (images.sample 은 아무도 안 쓴다)
    return Promise.all(jobs).then(function () {
      if (document.fonts && document.fonts.ready) return document.fonts.ready;
    });
  }

  // ============================================================
  // 4. 캔버스 드로잉 (스테이지 · PNG 내보내기 공용)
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
    } else if (shape === 'flake') {
      // 종이 눈송이 — 6갈래 가지 + 잔가지 (채움 대신 획으로)
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.3, s * 0.085); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const R = s * 0.46;
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ca * R, sa * R); ctx.stroke();
        const bx = ca * R * 0.60, by = sa * R * 0.60;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(a + 0.95) * R * 0.30, by + Math.sin(a + 0.95) * R * 0.30);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.95) * R * 0.30, by + Math.sin(a - 0.95) * R * 0.30);
        ctx.stroke();
      }
    } else if (shape === 'petal') {
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.52, s * 0.27, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      rr(ctx, -s * 0.46, -s * 0.28, s * 0.92, s * 0.56, s * 0.07); ctx.fill(); ctx.stroke();
    }
  }

  // 종이 조각 콘페티 (뒤 레이어 19개 + 앞 레이어 7개)
  // v2: 두 레이어 모두 배경(리본·사진 액자·캐릭터) 뒤로 보내 — 사람 얼굴·사진·캐릭터 위에 색종이가 올라오지 않는다.
  const confetti = (function () {
    const r = mulberry32(90210), arr = [];
    for (let i = 0; i < 26; i++) {
      arr.push({
        x: r() * STAGE_W, y: r() * (STAGE_H + 100),
        vy: 1.7 + r() * 3.0, sw: 14 + r() * 30, sf: 0.045 + r() * 0.075,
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
    ctx.strokeStyle = '#D6C2A0'; ctx.lineWidth = Math.max(2.5, s * 0.014); ctx.setLineDash([s * 0.045, s * 0.035]);
    rr(ctx, -s / 2 + s * 0.07, -s / 2 + s * 0.07, s - s * 0.14, s - s * 0.14, s * 0.09); ctx.stroke();
    ctx.setLineDash([]);
    const iw = s * 0.26, iy = -s * 0.25;
    ctx.fillStyle = '#CBB594';
    rr(ctx, -iw / 2, iy, iw, iw * 0.72, iw * 0.12); ctx.fill();
    rr(ctx, -iw * 0.18, iy - iw * 0.12, iw * 0.36, iw * 0.2, iw * 0.05); ctx.fill();
    ctx.beginPath(); ctx.arc(0, iy + iw * 0.36, iw * 0.21, 0, Math.PI * 2); ctx.fillStyle = '#F3E9D5'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, iy + iw * 0.36, iw * 0.12, 0, Math.PI * 2); ctx.fillStyle = '#CBB594'; ctx.fill();
    // 안내 문구 2줄 (5개 국어) — 빈 액자를 탭하면 사진 업로드(#photo-input)가 열린다
    const l1 = t('phTitle'), l2 = t('phSub');
    let fs = Math.max(13, Math.round(s * 0.095));
    ctx.fillStyle = '#9A8468'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    while (fs > 11) {
      ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
      if (Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) <= s * 0.8) break;
      fs -= 1;
    }
    ctx.font = '800 ' + fs + 'px ' + FONT_TEXT;
    ctx.fillText(l1, 0, s * 0.075);
    ctx.fillText(l2, 0, s * 0.075 + fs * 1.3);
    ctx.restore();
  }

  // ============================================================
  // 4-A-1. 사진 틀 모양 10종 — 순수 Canvas2D 다각형 (추가 이미지 0 · 0KB · ₩0)
  //   torn(손찢음 종이·기본) · circle(동그라미) · heart(하트) · star(별) · polaroid(아래 여백 넓은 흰 액자)
  //   + gold(금테 액자) · wood(나무 액자) · stamp(우표 테두리) · film(필름 스트립) · cloud(뭉게구름)
  // ============================================================
  const FRAME_SHAPES = ['torn', 'circle', 'heart', 'star', 'polaroid', 'gold', 'wood', 'stamp', 'film', 'cloud'];
  const FRAME_SKINS = ['gold', 'wood', 'stamp', 'film', 'cloud'];
  const shapeGeoCache = new Map();
  function frameShapeLayout(shape, size) {
    if (shape === 'polaroid') return { halfW: size / 2, halfH: size * 0.59, tag: { x: 0, y: size * 0.471, rot: -0.035 } };
    if (shape === 'circle') return { halfW: size / 2, halfH: size / 2, tag: { x: -size * 0.27, y: size * 0.395, rot: -0.085 } };
    if (shape === 'heart') return { halfW: size / 2, halfH: size * 0.452, tag: { x: 0, y: size * 0.33, rot: -0.045 } };
    if (shape === 'star') return { halfW: size / 2, halfH: size * 0.476, tag: { x: 0, y: size * 0.30, rot: -0.06 } };
    if (shape === 'gold' || shape === 'wood' || shape === 'film') return { halfW: size / 2, halfH: size / 2, tag: { x: -size * 0.27, y: size * 0.43, rot: -0.08 } };
    if (shape === 'stamp') return { halfW: size / 2, halfH: size / 2, tag: { x: -size * 0.25, y: size * 0.40, rot: -0.075 } };
    if (shape === 'cloud') return { halfW: size / 2, halfH: size * 0.42, tag: { x: -size * 0.24, y: size * 0.335, rot: -0.07 } };
    return { halfW: size / 2, halfH: size / 2, tag: { x: -size * 0.30, y: size * 0.445, rot: -0.085 } };
  }
  function scalePoly(poly, f) {
    const out = new Array(poly.length);
    for (let i = 0; i < poly.length; i++) out[i] = [poly[i][0] * f, poly[i][1] * f];
    return out;
  }
  function subdividePoly(poly, per) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      for (let k = 0; k < per; k++) {
        const u = k / per;
        out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
      }
    }
    return out;
  }
  function circlePoly(r, n) {
    const out = [];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 - Math.PI / 2; out.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return out;
  }
  function heartPoly(size) {
    const out = [], n = 80, sc = size / 32;
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      out.push([x * sc, (y - 2.5384) * sc]);
    }
    return out;
  }
  function starPoly(size) {
    const R = size / 1.9021, cy = 0.0955 * R, out = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rad = i % 2 === 0 ? R : R * 0.46;
      out.push([Math.cos(a) * rad, Math.sin(a) * rad + cy]);
    }
    return subdividePoly(out, 3);
  }
  function rectPoly(cx, cy, w, h, per) {
    return subdividePoly([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]], per || 1);
  }
  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  // 우표 테두리 — 네 변에 반원 톱니 천공이 안쪽으로 파인 우표 실루엣 (닫힌 다각형)
  function stampPoly(size, teeth) {
    const h = size / 2, n = teeth || 7, step = size / n, r = step / 2, pts = [];
    function edge(x0, y0, x1, y1, nx, ny) {
      const len = Math.hypot(x1 - x0, y1 - y0) || 1, tx = (x1 - x0) / len, ty = (y1 - y0) / len;
      for (let i = 0; i < n; i++) {
        const cx = x0 + (x1 - x0) * ((i + 0.5) / n), cy = y0 + (y1 - y0) * ((i + 0.5) / n);
        for (let k = 0; k <= 6; k++) {
          const a = Math.PI + (k / 6) * Math.PI;
          pts.push([cx + tx * Math.cos(a) * r - nx * Math.sin(a) * r, cy + ty * Math.cos(a) * r - ny * Math.sin(a) * r]);
        }
      }
    }
    edge(-h, -h, h, -h, 0, 1);   // top (left → right, 안쪽은 +y)
    edge(h, -h, h, h, -1, 0);    // right
    edge(h, h, -h, h, 0, -1);    // bottom
    edge(-h, h, -h, -h, 1, 0);   // left
    return pts;
  }
  // 뭉게구름 — 여러 원의 합집합 윤곽을 방사형으로 샘플링해 0.5size × 0.42size 에 맞춘 폭신한 다각형
  function cloudPoly(size) {
    const C = [[0, 0.03, 0.33], [-0.25, -0.09, 0.20], [0.02, -0.20, 0.21], [0.27, -0.05, 0.19], [-0.33, 0.10, 0.16], [0.34, 0.10, 0.16], [-0.10, 0.19, 0.20], [0.14, 0.20, 0.21]];
    const n = 96, raw = []; let maxX = 1e-6, maxY = 1e-6;
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2, dx = Math.cos(th), dy = Math.sin(th);
      let best = 0;
      for (let j = 0; j < C.length; j++) {
        const cx = C[j][0], cy = C[j][1], r = C[j][2];
        const b = dx * cx + dy * cy, disc = b * b - (cx * cx + cy * cy - r * r);
        if (disc >= 0) { const tt = b + Math.sqrt(disc); if (tt > best) best = tt; }
      }
      raw.push([dx * best, dy * best]);
      maxX = Math.max(maxX, Math.abs(dx * best)); maxY = Math.max(maxY, Math.abs(dy * best));
    }
    return raw.map(function (p) { return [p[0] / maxX * size * 0.5, p[1] / maxY * size * 0.42]; });
  }
  function getFrameShapeGeo(shape, size, seed) {
    const key = shape + '|' + Math.round(size * 10) + '|' + seed;
    let G = shapeGeoCache.get(key);
    if (G) return G;
    const inset = Math.max(8, size * 0.045);
    const L = frameShapeLayout(shape, size);
    if (shape === 'circle') {
      const r = size / 2, ri = Math.max(8, r - inset);
      G = {
        outer: circlePoly(r, 72), inner: circlePoly(ri, 72),
        photo: { cy: 0, w: ri * 2, h: ri * 2 },
        tapes: [[-size * 0.30, -size * 0.40, size * 0.25, size * 0.078, -0.64], [size * 0.30, -size * 0.40, size * 0.25, size * 0.078, 0.64]],
        tag: L.tag, phScale: 0.76,
      };
    } else if (shape === 'heart') {
      const outer = heartPoly(size);
      const f = Math.max(0.2, 1 - inset / (size / 2));
      G = {
        outer: outer, inner: scalePoly(outer, f),
        photo: { cy: 0, w: f * size, h: f * 0.9039 * size },
        tapes: [[-size * 0.235, -size * 0.265, size * 0.25, size * 0.078, -0.58], [size * 0.235, -size * 0.265, size * 0.25, size * 0.078, 0.58]],
        tag: L.tag, phScale: 0.62,
      };
    } else if (shape === 'star') {
      const outer = starPoly(size);
      const R = size / 1.9021, f = Math.max(0.2, 1 - inset / R);
      G = {
        outer: outer, inner: scalePoly(outer, f),
        photo: { cy: 0, w: f * size, h: f * 0.9513 * size },
        tapes: [[-size * 0.25, -size * 0.294, size * 0.25, size * 0.078, -0.62], [size * 0.25, -size * 0.294, size * 0.25, size * 0.078, 0.62]],
        tag: L.tag, phScale: 0.54,
      };
    } else if (shape === 'polaroid') {
      const W = size, H = size * 1.18, m = size * 0.058;
      const pw = W - 2 * m, py = -H / 2 + m + pw / 2;
      G = {
        outer: rectPoly(0, 0, W, H, 7), inner: rectPoly(0, py, pw, pw, 5),
        photo: { cy: py, w: pw, h: pw },
        tapes: [[-size * 0.335, -H / 2 + size * 0.012, size * 0.25, size * 0.078, -0.46], [size * 0.335, -H / 2 + size * 0.012, size * 0.25, size * 0.078, 0.46]],
        tag: L.tag, phScale: 0.9,
      };
    } else if (shape === 'gold' || shape === 'wood' || shape === 'film') {
      const ins = size * (shape === 'gold' ? 0.068 : (shape === 'wood' ? 0.082 : 0.105));
      const innerSize = Math.round(size - 2 * ins);
      G = {
        outer: rectPoly(0, 0, size, size, 10), inner: rectPoly(0, 0, innerSize, innerSize, 6),
        photo: { cy: 0, w: innerSize, h: innerSize },
        tapes: null,
        paper: shape === 'gold' ? '#c9953e' : (shape === 'wood' ? '#a0683a' : '#232931'),
        outerStroke: shape === 'film' ? 'rgba(0,0,0,0.65)' : 'rgba(84,52,18,0.9)',
        innerStroke: shape === 'film' ? 'rgba(255,255,255,0.22)' : 'rgba(40,20,6,0.32)',
        tag: L.tag, phScale: 0.86,
      };
    } else if (shape === 'stamp') {
      const innerSize = Math.round(size * 0.78);
      G = {
        outer: stampPoly(size, 7), inner: rectPoly(0, 0, innerSize, innerSize, 6),
        photo: { cy: 0, w: innerSize, h: innerSize },
        tapes: null,
        paper: '#fbf4e2', outerStroke: 'rgba(178,150,104,0.9)', innerStroke: 'rgba(150,118,74,0.35)',
        tag: L.tag, phScale: 0.82,
      };
    } else if (shape === 'cloud') {
      const outer = cloudPoly(size), f = 0.86;
      G = {
        outer: outer, inner: scalePoly(outer, f),
        photo: { cy: 0, w: size * f * 0.86, h: size * f * 0.80 },
        tapes: [[-size * 0.30, -size * 0.33, size * 0.25, size * 0.078, -0.58], [size * 0.30, -size * 0.33, size * 0.25, size * 0.078, 0.58]],
        paper: '#f7fbff', outerStroke: 'rgba(150,184,224,0.95)', innerStroke: 'rgba(110,146,190,0.35)',
        tag: L.tag, phScale: 0.64,
      };
    } else {
      const innerSize = Math.round(size - 2 * inset);
      G = {
        outer: getTornPoly(Math.round(size), Math.round(size), seed, size * 0.019, Math.max(10, size * 0.05)),
        inner: getTornPoly(innerSize, innerSize, seed + 17, size * 0.017, Math.max(10, size * 0.05)),
        photo: { cy: 0, w: innerSize, h: innerSize },
        tapes: [[-size * 0.34, -size * 0.465, size * 0.26, size * 0.082, -0.42], [size * 0.34, -size * 0.465, size * 0.26, size * 0.082, 0.42]],
        tag: L.tag, phScale: 0.9,
      };
    }
    shapeGeoCache.set(key, G);
    return G;
  }

  // 새 모양 스킨 5종 — 금테 · 나무 · 우표 · 필름 · 뭉게구름 (순수 Canvas2D · 이미지 0)
  function drawFrameSkin(ctx, shape, size, G, tick, seed, boilAmt) {
    const h = size / 2;
    if (shape === 'gold') {
      const g = ctx.createLinearGradient(-h, -h, h, h);
      g.addColorStop(0, '#ffeab0'); g.addColorStop(0.22, '#e3b355'); g.addColorStop(0.48, '#fbe197'); g.addColorStop(0.74, '#b8832f'); g.addColorStop(1, '#8c5b19');
      tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(86,54,14,0.92)'; ctx.lineWidth = Math.max(1.5, size * 0.008); ctx.stroke();
      tracePolyLocal(ctx, scalePoly(G.outer, 0.925), tick, seed, boilAmt); ctx.strokeStyle = 'rgba(86,54,14,0.55)'; ctx.lineWidth = Math.max(1.5, size * 0.011); ctx.stroke();
      tracePolyLocal(ctx, scalePoly(G.outer, 0.958), tick, seed, boilAmt); ctx.strokeStyle = 'rgba(255,244,205,0.72)'; ctx.lineWidth = Math.max(1, size * 0.005); ctx.stroke();
      // 모서리 장식 — 다이아몬드 + 하이라이트
      const c = h * 0.862, d = size * 0.034;
      for (let sx = -1; sx <= 1; sx += 2) for (let sy = -1; sy <= 1; sy += 2) {
        ctx.save(); ctx.translate(sx * c, sy * c); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = 'rgba(104,66,18,0.92)'; ctx.fillRect(-d, -d, d * 2, d * 2);
        ctx.fillStyle = 'rgba(255,238,180,0.88)'; ctx.fillRect(-d * 0.55, -d * 0.55, d * 1.1, d * 1.1);
        ctx.restore();
      }
      return;
    }
    if (shape === 'wood') {
      const g = ctx.createLinearGradient(-h, -h, h, h);
      g.addColorStop(0, '#d8a468'); g.addColorStop(0.33, '#b07540'); g.addColorStop(0.66, '#c18850'); g.addColorStop(1, '#7c4a22');
      tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.fillStyle = g; ctx.fill();
      // 따뜻한 원목 나뭇결
      ctx.save(); tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.clip();
      for (let i = 0; i < 20; i++) {
        const y0 = -h + (i + 0.5) * size / 20, amp = size * 0.012, k = 2.1 + (i % 3) * 0.55;
        ctx.beginPath();
        for (let x = -h; x <= h; x += size / 36) {
          const yy = y0 + Math.sin((x / size) * Math.PI * k + i * 1.6) * amp;
          if (x === -h) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.strokeStyle = i % 2 ? 'rgba(60,30,10,0.20)' : 'rgba(255,224,176,0.15)';
        ctx.lineWidth = Math.max(1, size * (0.004 + (i % 3) * 0.0022)); ctx.stroke();
      }
      ctx.restore();
      tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.strokeStyle = 'rgba(68,38,12,0.88)'; ctx.lineWidth = Math.max(1.5, size * 0.009); ctx.stroke();
      tracePolyLocal(ctx, scalePoly(G.outer, 0.93), tick, seed, boilAmt); ctx.strokeStyle = 'rgba(255,228,186,0.30)'; ctx.lineWidth = Math.max(1, size * 0.007); ctx.stroke();
      // 안쪽 음영 — 사진 클립 바로 바깥에 두꺼운 어두운 테
      tracePolyLocal(ctx, G.inner, tick, seed + 17, boilAmt); ctx.strokeStyle = 'rgba(30,14,4,0.38)'; ctx.lineWidth = Math.max(2, size * 0.034); ctx.stroke();
      return;
    }
    if (shape === 'stamp') {
      const g = ctx.createLinearGradient(0, -h, 0, h);
      g.addColorStop(0, '#fffdf4'); g.addColorStop(1, '#f5ead0');
      tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(178,150,104,0.9)'; ctx.lineWidth = Math.max(1.2, size * 0.006); ctx.stroke();
      ctx.save(); ctx.setLineDash([size * 0.022, size * 0.016]);
      tracePolyLocal(ctx, scalePoly(G.inner, 1.06), tick, seed + 17, boilAmt); ctx.strokeStyle = 'rgba(170,138,90,0.55)'; ctx.lineWidth = Math.max(1, size * 0.006); ctx.stroke();
      ctx.restore();
      return;
    }
    if (shape === 'film') {
      const g = ctx.createLinearGradient(0, -h, 0, h);
      g.addColorStop(0, '#343c47'); g.addColorStop(0.5, '#232931'); g.addColorStop(1, '#12161b');
      tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = Math.max(1.5, size * 0.008); ctx.stroke();
      // 스프로켓 구멍 — 좌우 세로줄 + 상하 가로줄
      const n = 7, step = size / n, off = h - size * 0.052;
      ctx.fillStyle = '#f5f0e2';
      for (let i = 0; i < n; i++) {
        const c = -h + (i + 0.5) * step;
        roundRectPath(ctx, -off - size * 0.021, c - size * 0.028, size * 0.042, size * 0.056, size * 0.008); ctx.fill();
        roundRectPath(ctx, off - size * 0.021, c - size * 0.028, size * 0.042, size * 0.056, size * 0.008); ctx.fill();
        roundRectPath(ctx, c - size * 0.028, -off - size * 0.021, size * 0.056, size * 0.042, size * 0.008); ctx.fill();
        roundRectPath(ctx, c - size * 0.028, off - size * 0.021, size * 0.056, size * 0.042, size * 0.008); ctx.fill();
      }
      return;
    }
    if (shape === 'cloud') {
      const g = ctx.createLinearGradient(0, -size * 0.42, 0, size * 0.42);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#f4f9ff'); g.addColorStop(1, '#c9def6');
      tracePolyLocal(ctx, G.outer, tick, seed, boilAmt); ctx.fillStyle = g; ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(150,184,224,0.95)'; ctx.lineWidth = Math.max(1.5, size * 0.009); ctx.stroke();
      tracePolyLocal(ctx, scalePoly(G.outer, 0.93), tick, seed, boilAmt); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1, size * 0.008); ctx.stroke();
      return;
    }
  }

  // ============================================================
  // 4-A-2. 2026-12-29 — 사진(주인공) 만화 말풍선 (기존 밋밋한 직사각 이름표 → 오른쪽 캐릭터 말풍선과 한 쌍)
  //   · 크림/흰 말풍선 #FFFCF5 + 진한 브라운 손그림 테두리 #4A2C1C(둥근 모서리) + 사진(주인공) 쪽을 향하는 말풍선 꼬리 + 은은한 그림자
  //   · 꼬리는 말풍선 윗변(사진이 있는 쪽)에서 사진(액자) 중심을 향한다 — 액자 모양마다 이름표 자리가 달라도 방향을 계산한다
  //   · 기능(최대 4줄 · 60자 · 줄바꿈 · 중간 커서 삽입 · 드래그 · 빈 상태 힌트 · 5개 국어 · state.name 보존)은 그대로
  // ============================================================
  // 2026-12-29 ah: 말풍선 꼬리 기하 — 모양별 (round·shout = 꼬리, cloud = 생각 점 3개)
  //   · 꼬리 밑변은 말풍선 경계(타원·구름·별 모양) 안쪽에 걸쳐 있다 → fill/stroke 가 이음선 없이 한 덩어리로 보인다
  function photoTagTailGeo(w, h, size, nsc, gtag, shape) {
    const bw = clamp(size * 0.085 * nsc, 18, 42);     // 꼬리 밑변 폭
    const th = clamp(size * 0.055 * nsc, 12, 28);     // 꼬리 길이
    const c = Math.cos(-gtag.rot), s = Math.sin(-gtag.rot);
    let nx = (-gtag.x) * c - (-gtag.y) * s, ny = (-gtag.x) * s + (-gtag.y) * c;   // 태그 로컬에서 사진(액자 중심) 방향
    const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
    const bx = clamp(nx * w * 0.30, -w * 0.28, w * 0.28);   // 경계 위 꼬리 밑변 중심
    const sh = resolveBubbleShape(shape);
    let top = -h / 2;
    if (sh === 'round' || sh === 'cloud') top = -h / 2 * Math.sqrt(Math.max(0.08, 1 - Math.pow(bx / (w / 2), 2))) + 2;   // 타원 경계
    else top = -h / 2 * 0.88;   // 별 모양 안쪽
    const geo = { bw: bw, th: th, x0: bx - bw / 2, x1: bx + bw / 2, tx: bx + nx * th * 1.25, ty: top + ny * th * 1.15, bx0: bx, baseY: top, nx: nx, ny: ny, shape: sh };
    if (sh === 'cloud') {
      // 생각 풍선 점 3개 — 꼬리 방향(사진 중심 쪽)으로 작아지며
      geo.dots = [
        { x: bx + nx * th * 0.50, y: top + ny * th * 0.50, r: Math.max(5, th * 0.30) },
        { x: bx + nx * th * 1.10, y: top + ny * th * 1.10, r: Math.max(3.5, th * 0.21) },
        { x: bx + nx * th * 1.70, y: top + ny * th * 1.70, r: Math.max(2.4, th * 0.14) },
      ];
    }
    return geo;
  }
  // 말풍선 모양 3종 한 덩어리 경로 (12fps 손그림 보일링 ±0.5px — 종이 틀·리본과 같은 결)
  //   · round(기본) = 둥근 타원 + 부드러운 곡선 꼬리 · cloud = 몽글 구름(점은 dots) · shout = 반짝 외침(뾰족 별) + 뾰족 꼬리
  function comicBubblePath(ctx, w, h, r, tail, tick, seed, shape) {
    const hw = w / 2, hh = h / 2;
    const sh = resolveBubbleShape(shape);
    const j = function (k) { return (tick == null) ? 0 : bnoise(tick, seed + k) * 0.5; };
    if (sh === 'cloud') {
      const rb = Math.max(5, h * 0.30);
      const rx = Math.max(4, hw - rb * 0.55), ry = Math.max(4, hh - rb * 0.42);
      ctx.beginPath();
      ctx.moveTo(rx, 0); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      const nT = Math.max(2, Math.round(w / (rb * 2.0)));
      for (let i = 0; i <= nT; i++) {
        const u = i / nT, x = -rx * 0.86 + 2 * rx * 0.86 * u;
        const rr2 = rb * (i % 2 ? 0.76 : 0.95);
        ctx.moveTo(x + rr2, -ry * 0.58 + j(1)); ctx.arc(x, -ry * 0.58 + j(2), rr2, 0, Math.PI * 2);
      }
      for (let i = 0; i <= nT; i++) {
        const u = i / nT, x = -rx * 0.86 + 2 * rx * 0.86 * u;
        const rr2 = rb * (i % 2 ? 0.95 : 0.76);
        ctx.moveTo(x + rr2, ry * 0.58 + j(3)); ctx.arc(x, ry * 0.58 + j(4), rr2, 0, Math.PI * 2);
      }
      ctx.moveTo(rx * 0.9 + rb * 0.82, 0); ctx.arc(rx * 0.9, 0, rb * 0.82, 0, Math.PI * 2);
      ctx.moveTo(-rx * 0.9 + rb * 0.82, 0); ctx.arc(-rx * 0.9, 0, rb * 0.82, 0, Math.PI * 2);
      ctx.closePath();
      return;
    }
    if (sh === 'shout') {
      const n = Math.max(8, Math.min(14, Math.round(w / 24)));
      const rnd = mulberry32(seed * 31 + 7);
      ctx.beginPath();
      for (let i = 0; i < n * 2; i++) {
        const a = -Math.PI / 2 + i * Math.PI / n;
        const out = (i % 2 === 0);
        const kx = out ? 1.07 + rnd() * 0.05 : 0.86 + rnd() * 0.03;
        const ky = out ? 1.10 + rnd() * 0.05 : 0.85 + rnd() * 0.03;
        const px = Math.cos(a) * hw * kx + (i === 0 ? 0 : j(1)), py = Math.sin(a) * hh * ky + j(2);
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (tail) {
        const by = tail.baseY != null ? tail.baseY : -hh * 0.86;
        const tx = tail.bx0 + (tail.tx - tail.bx0), ty = by + (tail.ty - tail.baseY);
        ctx.moveTo(tail.x0, by); ctx.lineTo(tx + j(5), ty + j(6)); ctx.lineTo(tail.x1, by); ctx.closePath();
      }
      return;
    }
    // round (기본): 둥근 타원 + 부드러운 곡선 꼬리
    ctx.beginPath();
    ctx.moveTo(hw + j(7), 0);
    ctx.ellipse(0, 0, hw, hh, 0, 0, Math.PI * 2);
    if (tail) {
      const by = tail.baseY != null ? tail.baseY : -hh + 4;
      const ay = by, ty = tail.ty + j(6);
      const dy = ty - ay;
      ctx.moveTo(tail.x0, ay);
      if (tail.shape === 'shout') {
        ctx.lineTo(tail.tx + j(5), ty);
      } else {
        ctx.quadraticCurveTo(tail.x0 + (tail.tx - tail.x0) * 0.42, ay + dy * 0.62, tail.tx + j(5), ty);
        ctx.quadraticCurveTo(tail.x1 + (tail.tx - tail.x1) * 0.34, ay + dy * 0.42, tail.x1, ay);
      }
      ctx.closePath();
    }
  }
  // 말풍선 사각형(+꼬리 끝·생각 점)을 프레임 회전까지 반영해 스테이지 좌표 bbox 로 (터치·인라인 편집·겹침 검사 공용)
  function photoTagBBox(tgx, tgy, tgrot, opt, w, h, tail) {
    const c0 = Math.cos(tgrot), s0 = Math.sin(tgrot);
    const cf = Math.cos(opt.rot), sf = Math.sin(opt.rot);
    const hw = w / 2, hh = h / 2;
    const local = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    if (tail) {
      local.push([tail.tx, tail.ty]);
      if (tail.dots) tail.dots.forEach(function (d) { local.push([d.x - d.r, d.y - d.r], [d.x + d.r, d.y + d.r]); });
    }
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (let i = 0; i < local.length; i++) {
      const q = local[i];
      const lx0 = tgx + q[0] * c0 - q[1] * s0;
      const ly0 = tgy + q[0] * s0 + q[1] * c0;
      const px = opt.cx + lx0 * cf - ly0 * sf, py = opt.cy + lx0 * sf + ly0 * cf;
      minX = Math.min(minX, px); maxX = Math.max(maxX, px);
      minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }

  // 사진 틀(액자) 본체 — 모양 10종 · 회전 · 크기 · 이동 모두 opt 로 받는다 (미리보기 · PNG · 영상 공용)
  function drawFrame(ctx, opt) {
    const size = opt.size, seed = opt.seed, boilAmt = opt.boilAmt || 0, tick = opt.tick || 0;
    const theme = opt.theme;
    const shape = FRAME_SHAPES.indexOf(opt.shape) >= 0 ? opt.shape : 'torn';
    const G = getFrameShapeGeo(shape, size, seed);
    const paperCol = G.paper || (shape === 'polaroid' ? '#FFFDFA' : PAPER);
    const tornSh = shape === 'torn';

    ctx.save();
    ctx.translate(opt.cx, opt.cy);
    ctx.rotate(opt.rot);

    // 1) 종이 (그림자 + 채움 + 테두리) — 손찢음(torn)은 결·그림자를 살짝 더 또렷하게
    ctx.save();
    ctx.shadowColor = tornSh ? 'rgba(64,38,20,0.46)' : 'rgba(72,44,26,0.36)';
    ctx.shadowBlur = size * (tornSh ? 0.078 : 0.06); ctx.shadowOffsetY = size * (tornSh ? 0.034 : 0.028); ctx.shadowOffsetX = size * 0.006;
    tracePolyLocal(ctx, G.outer, tick, seed, boilAmt);
    ctx.fillStyle = paperCol; ctx.fill();
    ctx.restore();
    tracePolyLocal(ctx, G.outer, tick, seed, boilAmt);
    ctx.lineWidth = Math.max(1.5, size * (tornSh ? 0.0095 : 0.007));
    ctx.strokeStyle = G.outerStroke || (shape === 'polaroid' ? 'rgba(199,180,150,0.9)' : (tornSh ? 'rgba(176,152,116,0.98)' : 'rgba(208,190,160,0.95)')); ctx.stroke();
    if (FRAME_SKINS.indexOf(shape) >= 0) drawFrameSkin(ctx, shape, size, G, tick, seed, boilAmt);

    // 2) 사진 (안쪽 모양 클립)
    ctx.save();
    tracePolyLocal(ctx, G.inner, tick, seed + 17, boilAmt);
    ctx.clip();
    ctx.translate(0, G.photo.cy);
    const iw = G.photo.w, ih = G.photo.h;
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
      drawPhotoPlaceholder(ctx, Math.min(iw, ih) * G.phScale);
    }
    ctx.restore();
    tracePolyLocal(ctx, G.inner, tick, seed + 17, boilAmt);
    ctx.lineWidth = Math.max(2, size * 0.011); ctx.strokeStyle = G.innerStroke || (shape === 'polaroid' ? 'rgba(120,96,66,0.16)' : 'rgba(82,52,26,0.20)'); ctx.stroke();

    // 3) 마스킹 테이프 두 조각 — 모양마다 어울리는 자리·각도 (액자·우표·필름은 테이프 없음)
    if (G.tapes) {
      drawTape(ctx, G.tapes[0][0], G.tapes[0][1], G.tapes[0][2], G.tapes[0][3], G.tapes[0][4], theme.tapes[0], tick, seed + 91, boilAmt);
      drawTape(ctx, G.tapes[1][0], G.tapes[1][1], G.tapes[1][2], G.tapes[1][3], G.tapes[1][4], theme.tapes[1], tick, seed + 93, boilAmt);
    }

    // 4) 사진(주인공) 만화 말풍선 — 2026-12-29 ai: 공용 엔진 drawPhotoTagBubble 로 분리 (투샷 모드 왼쪽 친구 말풍선과 100% 같은 코드 · 픽셀 동일)
    //    · inFrame: 액자 변환(translate+rotate) 안에서 그대로 그린다 — 예전 코드와 변환 순서·픽셀이 100% 같다
    drawPhotoTagBubble(ctx, { cx: opt.cx, cy: opt.cy, rot: opt.rot, size: size, tag: G.tag, name: opt.name, nameHint: opt.nameHint, tick: tick, inFrame: true });
    ctx.restore();
  }

  // ============================================================
  // 4-A-2b. 🐾 2026-12-29 ai — 만화 말풍선 공용 엔진 (사진 이름표 photoTag · 투샷 모드 왼쪽 친구 말풍선이 같은 코드)
  //   · 앵커(o.cx,o.cy,o.rot) 기준으로 말풍선을 그리고 lastPhotoTag(스테이지 좌표 bbox)를 채운다
  //   · 사진 모드: 액자 중심·회전 + 액자 모양별 이름표 자리(G.tag) → 예전과 같은 픽셀 (100% 무손상)
  //   · 투샷 모드: 왼쪽 친구 앵커 + 사진과 같은 torn 이름표 자리 → 친구 아래 왼쪽 자리 · 꼬리는 친구 몸통을 향한다
  // ============================================================
  function drawPhotoTagBubble(ctx, o) {
    const size = o.size, tick = o.tick || 0;
    if (!String(o.name || '').trim() && !o.nameHint) return;
    const tgx = o.tag.x + (state.photoTagOx || 0), tgy = o.tag.y + (state.photoTagOy || 0) - autoTagNudgeNow();   // 손가락 드래그 오프셋 + 다줄 리본 자동 비킴
    // 2026-12-29 ah: 사진 만화 말풍선도 모양 3종(round·cloud·shout) + 회전(↺/↻ ±10°) — 캐릭터 말풍선과 같은 결
    const tgrot = o.tag.rot + photoTagRotNow();
    const tgShape = resolveBubbleShape(state.photoTagShape);
    const gtagR = { x: o.tag.x, y: o.tag.y, rot: tgrot };
    ctx.save();
    if (!o.inFrame) { ctx.translate(o.cx, o.cy); ctx.rotate(o.rot); }
    const nmRaw = String(o.name || '').replace(/\r\n?/g, '\n').trim();
    if (nmRaw) {
      const nmLines = nmRaw.split('\n').slice(0, 4);
      const nsc = state.nameScale || 1;
      // 📷 2026-12-29 ak: 사진 이름표(photoTag)·왼쪽 친구 말풍선도 오른쪽 말풍선과 100% 같은 글씨체 8종 · 글씨 색 5종
      const ptFam = cuteFontCss(state.photoTagFont, FONT_TEXT);
      const ptFont = function (s) { return '800 ' + s + 'px ' + ptFam; };
      const ptInk = TEXT_COLORS.indexOf(state.photoTagColor) >= 0 ? state.photoTagColor : TEXT_COLORS[0];
      const ptBold = !!(CUTE_FONTS[state.photoTagFont] && CUTE_FONTS[state.photoTagFont].weight >= 600);   // 송명(700) 미세 같은색 stroke (오른쪽 말풍선과 동일)
      let tagFs = Math.round(size * 0.085 * nsc);
      ctx.save();
      ctx.translate(tgx, tgy); ctx.rotate(tgrot);
      ctx.font = ptFont(tagFs);
      let tw = 0;
      for (let i = 0; i < nmLines.length; i++) tw = Math.max(tw, ctx.measureText(nmLines[i]).width);
      const maxTw = size * 0.86;   // 한 줄이 액자 밖으로 너무 커지지 않게 — 길면 글씨만 살짝 줄인다 (짧은 말풍선은 그대로)
      if (tw > maxTw && tw > 0) {
        tagFs = Math.max(8, Math.floor(tagFs * maxTw / tw));
        ctx.font = ptFont(tagFs);
        tw = 0;
        for (let i = 0; i < nmLines.length; i++) tw = Math.max(tw, ctx.measureText(nmLines[i]).width);
      }
      const lineH = Math.round(tagFs * 1.18);
      const w = Math.round(tw + size * (tgShape === 'shout' ? 0.20 : 0.13) * nsc), h = Math.round(size * 0.14 * nsc) + (nmLines.length - 1) * lineH;
      const rad = Math.min(h * 0.42, size * 0.068 * nsc + 4);
      // 20270102 (2단계 · BUG-01 수정): 하단 리본과 겹치면 말풍선을 리본 윗변 위로 올린다 — 사진 이름표·왼쪽 친구 말풍선 공용
      let tgRibbonLift = 0;
      if (lastRL && state.ribbonDock !== 'top' && !state.legacyLayout) {
        const csR = Math.cos(o.rot || 0);
        const stageCy = o.cy + tgx * Math.sin(o.rot || 0) + tgy * csR;
        const rTop = lastRL.baseY - lastRL.h / 2;
        const over = (stageCy + h / 2) - (rTop - 8);
        if (over > 0) tgRibbonLift = over / Math.max(0.35, Math.abs(csR));
      }
      const tail = photoTagTailGeo(w, h, size, nsc, gtagR, tgShape);
      const tgLW = Math.max(2.6, size * 0.0088);
      // 말풍선 + 꼬리(점) 한 덩어리 — 은은한 그림자
      if (tgRibbonLift) ctx.translate(0, -tgRibbonLift);
      ctx.save();
      ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = Math.max(6, size * 0.026); ctx.shadowOffsetY = Math.max(3, size * 0.013);
      comicBubblePath(ctx, w, h, rad, tail, tick, 613, tgShape); ctx.fillStyle = '#FFFCF5'; ctx.fill();
      if (tail.dots) tail.dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
      // 진한 브라운 손그림 테두리 — 합집합 바깥 윤곽만 (두꺼운 stroke 후 같은 경로를 크림색으로 덮어 안쪽 절반 제거)
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      comicBubblePath(ctx, w, h, rad, tail, tick, 613, tgShape); ctx.lineWidth = tgLW * 2; ctx.strokeStyle = '#4A2C1C'; ctx.stroke();
      if (tail.dots) tail.dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.lineWidth = tgLW * 2; ctx.strokeStyle = '#4A2C1C'; ctx.stroke(); });
      comicBubblePath(ctx, w, h, rad, tail, tick, 613, tgShape); ctx.fillStyle = '#FFFCF5'; ctx.fill();
      if (tail.dots) tail.dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fillStyle = '#FFFCF5'; ctx.fill(); });
      // 글씨 — 고른 글씨 색(기본 진한 브라운) · 고른 글씨체 8종 (캐릭터 말풍선과 같은 또렷한 800 굵기)
      ctx.fillStyle = ptInk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = ptFont(tagFs);
      for (let i = 0; i < nmLines.length; i++) {
        const ly = 1 + (i - (nmLines.length - 1) / 2) * lineH;   // 1줄이면 가운데
        ctx.fillText(nmLines[i], 0, ly);
        if (ptBold) { ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(0.8, tagFs * 0.022); ctx.strokeStyle = ptInk; ctx.strokeText(nmLines[i], 0, ly); ctx.restore(); }
      }
      ctx.restore();
      const bb = photoTagBBox(tgx, tgy - tgRibbonLift, tgrot, o, w, h, tail);
      lastPhotoTag = { x: bb.x, y: bb.y, w: bb.w, h: bb.h, cx: bb.cx, cy: bb.cy, tagW: w, tagH: h, fs: tagFs, bubble: true, tail: tail, shape: tgShape, rot: tgrot };
    } else if (o.nameHint) {
      // 🏷️ 빈 사진 말풍선 자리 — 2026-12-29: 이름을 쓰지 않으면 말풍선 배경을 아예 그리지 않는다(사진 얼굴·옷 가림 0).
      //   · 미리보기 전용(opts.stamp 가 아닐 때만) — 반투명 크림 말풍선 + 점선 브라운 테두리 + 진한 글씨(#6B4423) + 5개 국어 '💬 이름·대사'.
      //   · 저장 사진·영상·GIF (opts.stamp === true)에는 찍히지 않는다.
      //   · 톡! 누르면 그 자리에서 인라인 편집(최대 4줄·60자)으로 사용자가 직접 이름표를 쓸 수 있다.
      const nsc = state.nameScale || 1;
      let hfs = Math.round(size * 0.085 * nsc);
      const hintFam = cuteFontCss(state.photoTagFont, FONT_TEXT);   // 📷 2026-12-29 ak: 빈 이름표 힌트도 고른 글씨체로 미리 보기
      ctx.save();
      ctx.translate(tgx, tgy); ctx.rotate(tgrot);
      ctx.font = '800 ' + hfs + 'px ' + hintFam;
      const hintTxt = t('nameHintPreview');
      let htw = ctx.measureText(hintTxt).width;
      const hMax = size * 0.64;
      if (htw > hMax && htw > 0) {
        hfs = Math.max(8, Math.floor(hfs * hMax / htw));
        ctx.font = '800 ' + hfs + 'px ' + hintFam;
        htw = ctx.measureText(hintTxt).width;
      }
      const w = Math.round(htw + size * 0.13 * nsc), h = Math.round(size * 0.14 * nsc);
      const rad = Math.min(h * 0.42, size * 0.068 * nsc + 4);
      const tail = photoTagTailGeo(w, h, size, nsc, gtagR, tgShape);
      // 반투명 크림 말풍선 — 어떤 배경 사진 위에서도 글씨가 읽힌다
      ctx.save();
      comicBubblePath(ctx, w, h, rad, tail, tick, 613, tgShape);
      ctx.fillStyle = 'rgba(255, 252, 245, 0.80)';
      ctx.fill();
      if (tail.dots) tail.dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
      // 또렷한 점선 테두리
      ctx.save();
      ctx.setLineDash([Math.max(5, size * 0.022), Math.max(3, size * 0.016)]);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(74, 44, 28, 0.62)';
      comicBubblePath(ctx, w, h, rad, tail, tick, 613, tgShape);
      ctx.stroke();
      if (tail.dots) tail.dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.stroke(); });
      ctx.restore();
      // 진한 갈색 글씨
      ctx.fillStyle = '#6B4423'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(hintTxt, 0, 1);
      ctx.restore();
      const bb = photoTagBBox(tgx, tgy, tgrot, o, w, h, tail);
      lastPhotoTag = { x: bb.x, y: bb.y, w: bb.w, h: bb.h, cx: bb.cx, cy: bb.cy, tagW: w, tagH: h, fs: hfs, hint: true, bubble: true, tail: tail, shape: tgShape, rot: tgrot };
    }
    ctx.restore();
  }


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
  const grainPatterns = new WeakMap();

  function drawGrain(ctx, canvas, tick) {
    let pats = grainPatterns.get(ctx);
    if (!pats) {
      pats = grainTiles.map(function (t) { return ctx.createPattern(t, 'repeat'); });
      grainPatterns.set(ctx, pats);
    }
    const pat = pats[tick % 3];
    ctx.save();
    const sx = canvas.width / STAGE_W, sy = canvas.height / STAGE_H;
    ctx.setTransform(sx, 0, 0, sy, 0, 0);
    ctx.globalAlpha = 0.62;
    const ox = (hash(tick * 7 + 1) * 60) | 0, oy = (hash(tick * 7 + 2) * 60) | 0;
    ctx.translate(-ox, -oy);
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, STAGE_W + 60, STAGE_H + 60);
    ctx.restore();
  }

  function drawVignette(ctx, canvas, theme) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const w = canvas.width, h = canvas.height;
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72);
    g.addColorStop(0, 'rgba(60,35,15,0)');
    g.addColorStop(1, (theme && theme.vignette) || 'rgba(60,35,15,0.20)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // ============================================================
  // 4-NY. 🎆 2027 새해 인사 — 0원 캔버스 프로시저럴 배경 (AI 생성 0 · 외부 요청 0)
  //   미드나잇 네이비 → 인디고 → 골드 지평선 밤하늘 + 종이 질감(공예 언덕·섬유) + 금빛·로즈골드·민트 불꽃 + 별빛 입자
  //   · 정적 부분(하늘 그라데이션·지평선 발광·은하수·종이 공예 언덕·마을 불빛·종이 섬유)은 2배 캐시에 한 번만 그리고
  //   · 별·불꽃·불티는 tick 의 결정함수라 미리보기·PNG·12fps WebM 모두에서 같은 애니메이션이 재현된다.
  // ============================================================
  const NY_PAL = {
    gold: ['#FFE3A0', '#FFC95C', '#FFF3C9', '#F7B267'],
    rose: ['#FFC4B0', '#F59C97', '#FFE0CF', '#F6B6A2'],
    mint: ['#A8F0DA', '#7FE3C4', '#D8FFF4', '#9BE8CF'],
    mixed: ['#FFE3A0', '#F6B6A2', '#9BE8CF', '#FFF3C9', '#FFC95C', '#7FE3C4'],
  };
  // 폭죽 발사 지점 — 리본·사진·캐릭터를 가리지 않는 하늘(왼쪽 열·오른쪽 위 모서리)에만 크게 터뜨린다
  //   phase = period - 시작프레임 → 7초(84프레임) 영상에서 0·10·20·30·40·50·60·72프레임…에 차례로 팡팡 (빈 툄 없이 이어짐)
  const NY_BURSTS = [
    { x: 88, y: 104, r: 116, period: 72, phase: 0, life: 42, n: 30, pal: 'gold', kind: 'ring' },
    { x: 902, y: 150, r: 92, period: 80, phase: 70, life: 40, n: 26, pal: 'rose', kind: 'ring' },
    { x: 70, y: 294, r: 78, period: 88, phase: 68, life: 38, n: 22, pal: 'mint', kind: 'ring' },
    { x: 78, y: 476, r: 72, period: 96, phase: 66, life: 36, n: 20, pal: 'mixed', kind: 'willow' },
    { x: 52, y: 196, r: 54, period: 104, phase: 64, life: 32, n: 16, pal: 'gold', kind: 'ring' },
    { x: 938, y: 250, r: 56, period: 112, phase: 62, life: 32, n: 16, pal: 'mixed', kind: 'willow' },
    { x: 42, y: 382, r: 52, period: 120, phase: 60, life: 30, n: 16, pal: 'mint', kind: 'ring' },
  ];
  (function prepNyBursts() {
    NY_BURSTS.forEach(function (b, bi) {
      b.parts = [];
      for (let i = 0; i < b.n; i++) {
        const sd = bi * 1009 + i * 97 + 7;
        const ang = (i / b.n) * Math.PI * 2 + (hash(sd) - 0.5) * 0.55;
        const pal = NY_PAL[b.pal];
        b.parts.push({
          ang: ang,
          spd: 0.70 + hash(sd + 1) * 0.42,
          grav: b.kind === 'willow' ? (0.55 + hash(sd + 2) * 0.45) : (0.08 + hash(sd + 2) * 0.16),
          col: pal[i % pal.length],
          sz: 1.9 + hash(sd + 3) * 1.6,
          a: 0.78 + hash(sd + 4) * 0.22,
          tw: hash(sd + 5) * Math.PI * 2,
        });
      }
    });
  })();
  const NY_STAR_COL = ['#FFF6DC', '#FFE1A0', '#FFC9B8', '#BFF2E2'];
  const NY_STARS = (function () {
    const r = mulberry32(20270101), a = [];
    for (let i = 0; i < 92; i++) {
      a.push({ x: r() * STAGE_W, y: r() * (STAGE_H * 0.86), s: 0.7 + r() * 1.5,
        sp: 0.05 + r() * 0.15, ph: r() * Math.PI * 2, ci: Math.floor(r() * 4), cross: r() < 0.15 });
    }
    return a;
  })();
  const NY_EMBERS = (function () {
    const r = mulberry32(70727), a = [];
    for (let i = 0; i < 26; i++) {
      a.push({ x: r() * STAGE_W, y0: r() * 300, vy: 0.22 + r() * 0.45, sw: 5 + r() * 12,
        sf: 0.03 + r() * 0.06, ph: r() * Math.PI * 2, s: 1.0 + r() * 1.6, ci: i % 3 });
    }
    return a;
  })();
  const NY_EMBER_COL = ['#FFD98A', '#FFC4B0', '#A8F0DA'];
  const nyBackdrop = { canvas: null };   // 하늘 레이어 (그라데이션·지평선 발광·은하수·종이 섬유)
  const nyFront = { canvas: null };      // 앞 레이어 (종이 구름·언덕 3겹·마을·나무) — 해돋이 태양·햇살 위에 덮여 지평선에 걸친다
  const NY_SUN = { x: 74, y: 604, r: 60 };   // 🎇 새해 해돋이 — 왼쪽 아래 지평선(사진 액자 왼쪽 열)에 포근히 떠오르는 태양

  // 동화책 종이 구름 — 겹치는 원들을 한 경로로 합쳐 한 번에 칠한다(겹침 얼룩 없음)
  function nyCloud(c, x, y, w, h, fill, alpha) {
    c.save();
    c.globalAlpha = alpha;
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x + w * 0.5, y - h * 0.20, w * 0.50, h * 0.22, 0, 0, Math.PI * 2);
    const puffs = [[0.20, 0.30, 0.26], [0.40, 0.50, 0.36], [0.62, 0.42, 0.32], [0.82, 0.30, 0.22]];
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      c.moveTo(x + w * p[0] + h * p[2], y - h * p[1]);
      c.arc(x + w * p[0], y - h * p[1], h * p[2], 0, Math.PI * 2);
    }
    c.fill();
    // 윗면 살짝 밝은 종이 하이라이트
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = '#FFF4DE';
    c.beginPath();
    c.arc(x + w * 0.40, y - h * 0.54, h * 0.25, Math.PI * 1.12, Math.PI * 1.80);
    c.strokeStyle = '#FFF4DE'; c.lineWidth = h * 0.10; c.lineCap = 'round'; c.stroke();
    c.arc(x + w * 0.64, y - h * 0.46, h * 0.19, Math.PI * 1.16, Math.PI * 1.82);
    c.stroke();
    c.restore();
  }

  function buildNyBackdrop() {
    const c = document.createElement('canvas');
    c.width = STAGE_W * 2; c.height = STAGE_H * 2;
    const x = c.getContext('2d');
    x.scale(2, 2);
    const W = STAGE_W, H = STAGE_H;

    // 1) 새벽 하늘 그라데이션 — 미드나잇 네이비 → 인디고 → 코랄 오렌지 → 골드 지평선
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#070B26');
    sky.addColorStop(0.20, '#0E1644');
    sky.addColorStop(0.40, '#1C2262');
    sky.addColorStop(0.58, '#352C7A');
    sky.addColorStop(0.72, '#6A4582');
    sky.addColorStop(0.82, '#B0627A');
    sky.addColorStop(0.90, '#E8835E');
    sky.addColorStop(0.97, '#F6A85F');
    sky.addColorStop(1, '#FBD283');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);

    // 2) 골드 지평선 발광 (가운데) + 해돋이 태양 자리의 새벽 발광 (왼쪽 아래)
    const rg = x.createRadialGradient(W / 2, H + 40, 30, W / 2, H + 40, 600);
    rg.addColorStop(0, 'rgba(255,222,146,0.90)');
    rg.addColorStop(0.28, 'rgba(255,186,112,0.50)');
    rg.addColorStop(0.58, 'rgba(196,116,152,0.18)');
    rg.addColorStop(1, 'rgba(60,40,120,0)');
    x.fillStyle = rg; x.fillRect(0, 0, W, H);
    const sg = x.createRadialGradient(NY_SUN.x, NY_SUN.y, 20, NY_SUN.x, NY_SUN.y, 470);
    sg.addColorStop(0, 'rgba(255,216,142,0.88)');
    sg.addColorStop(0.24, 'rgba(255,172,112,0.46)');
    sg.addColorStop(0.54, 'rgba(232,112,120,0.18)');
    sg.addColorStop(1, 'rgba(120,80,160,0)');
    x.fillStyle = sg; x.fillRect(0, 0, W, H);

    // 3) 옅은 은하수 띄
    x.save();
    x.translate(W * 0.46, H * 0.30); x.rotate(-0.30);
    const mg = x.createLinearGradient(0, -110, 0, 110);
    mg.addColorStop(0, 'rgba(150,150,255,0)');
    mg.addColorStop(0.5, 'rgba(180,160,255,0.09)');
    mg.addColorStop(1, 'rgba(150,150,255,0)');
    x.fillStyle = mg;
    x.beginPath(); x.ellipse(0, 0, W * 0.62, 110, 0, 0, Math.PI * 2); x.fill();
    x.restore();

    // 3-1) 하늘 높이 옅은 종이 구름 조각 (뒤 레이어 · 아주 연하게)
    nyCloud(x, 6, 268, 76, 18, '#FFE0C2', 0.30);
    nyCloud(x, 896, 350, 64, 16, '#FFD2BC', 0.28);

    // 4) 크림 종이 질감 — 따뜻한 종이 섬유 가닥 (Cream Paper Atelier 감성 유지)
    const fr = mulberry32(424242);
    for (let i = 0; i < 1500; i++) {
      const fx = fr() * W, fy = fr() * H;
      const len = 3 + fr() * 11, ang = fr() * Math.PI;
      const light = fr() < 0.55;
      x.strokeStyle = light ? 'rgba(255,238,205,' + (0.025 + fr() * 0.045).toFixed(3) + ')' : 'rgba(8,10,36,' + (0.04 + fr() * 0.06).toFixed(3) + ')';
      x.lineWidth = 0.6 + fr() * 0.7;
      x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len); x.stroke();
    }
    nyBackdrop.canvas = c;
  }

  // 앞 레이어 — 해돋이 태양과 햇살 앞에 봉인되는 종이 구름·언덕 3겹·마을·나무
  function buildNyFront() {
    const c = document.createElement('canvas');
    c.width = STAGE_W * 2; c.height = STAGE_H * 2;
    const x = c.getContext('2d');
    x.scale(2, 2);
    const W = STAGE_W, H = STAGE_H;

    // 지평선 종이 구름 — 태양 원반 아랫부분을 부드럽게 가리며 걸린다
    nyCloud(x, 96, 634, 132, 36, '#FFD9AE', 0.80);
    nyCloud(x, -16, 626, 86, 27, '#F8C2A6', 0.78);
    nyCloud(x, 864, 650, 116, 32, '#F3B79F', 0.72);
    nyCloud(x, 186, 660, 96, 24, '#EFA994', 0.55);

    // 동화책 종이 공예 언덕 3겹 (뒤→앞) + 금빛 윗면 테두리
    function hillLayer(fill, rim, pts) {
      x.beginPath();
      x.moveTo(-20, H + 20); x.lineTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2;
        x.bezierCurveTo(mx, p0[1], mx, p1[1], p1[0], p1[1]);
      }
      x.lineTo(W + 20, H + 20); x.closePath();
      x.fillStyle = fill; x.fill();
      if (rim) {
        x.save(); x.beginPath();
        x.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          const p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2;
          x.bezierCurveTo(mx, p0[1], mx, p1[1], p1[0], p1[1]);
        }
        x.lineWidth = 2.4; x.strokeStyle = rim; x.stroke();
        x.restore();
      }
    }
    hillLayer('#332663', 'rgba(255,206,132,0.55)', [[-20, 640], [150, 612], [330, 644], [520, 606], [710, 640], [860, 608], [980, 632]]);
    hillLayer('#1F1C58', 'rgba(255,205,130,0.42)', [[-20, 676], [180, 650], [400, 684], [640, 646], [840, 678], [980, 660]]);
    hillLayer('#12123C', 'rgba(255,215,150,0.32)', [[-20, 706], [240, 684], [520, 712], [790, 682], [980, 704]]);

    // 작은 종이 공예 마을 (지붕·벽·따뜻한 창문 불빛) — 언덕 능선 양쪽 모서리 중심
    const houses = [
      [104, 630, 16, 11], [124, 626, 14, 11], [142, 632, 16, 9],
      [866, 630, 16, 11], [886, 622, 20, 13], [912, 628, 14, 11],
      [930, 634, 16, 9], [950, 626, 14, 12],
    ];
    houses.forEach(function (h, hi) {
      const hx = h[0], hy = h[1], hw = h[2], hh = h[3];
      x.fillStyle = '#1B1A52';
      x.fillRect(hx, hy, hw, hh);
      x.beginPath();
      x.moveTo(hx - 2, hy + 0.5); x.lineTo(hx + hw / 2, hy - hw * 0.42); x.lineTo(hx + hw + 2, hy + 0.5); x.closePath();
      x.fillStyle = '#141447'; x.fill();
      x.strokeStyle = 'rgba(255,206,132,0.40)'; x.lineWidth = 1; x.stroke();
      x.fillStyle = (hi % 3 === 0) ? '#FFE9A8' : '#FFD07A';
      x.fillRect(hx + hw * 0.24, hy + hh * 0.30, Math.max(2.2, hw * 0.16), Math.max(2.6, hh * 0.26));
      if (hi % 2 === 0) x.fillRect(hx + hw * 0.58, hy + hh * 0.30, Math.max(2.2, hw * 0.16), Math.max(2.6, hh * 0.26));
    });
    // 작은 소나무 실루엣 몇 그루
    [[168, 636, 9], [856, 634, 9], [968, 636, 8], [96, 638, 8]].forEach(function (tr) {
      x.beginPath();
      x.moveTo(tr[0], tr[1] - tr[2] * 2.1); x.lineTo(tr[0] + tr[2] * 0.8, tr[1]); x.lineTo(tr[0] - tr[2] * 0.8, tr[1]); x.closePath();
      x.fillStyle = '#131346'; x.fill();
      x.strokeStyle = 'rgba(255,206,132,0.28)'; x.lineWidth = 0.9; x.stroke();
    });
    nyFront.canvas = c;
  }

  // 🎇 2027 새해 해돋이 — 크고 포근한 황금빛·붉은 태양 + 살사 회전·반짝이는 선버스트 햇살
  //   · tick 결정함수: 영상(12fps)에서 태양이 아주 살짝 부드럽게 떠오르고 햇살이 천천히 돌면서 반짝인다
  function drawNySun(ctx, tick) {
    const rise = 3 + 7 * (0.5 - 0.5 * Math.cos(tick * 0.04));   // 약 13초 주기로 0~10px 천천히 떠오름
    const cx = NY_SUN.x, cy = NY_SUN.y - rise, r = NY_SUN.r;
    ctx.save();

    // 1) 부드러운 후광 (파스텔 골드 · 가산 합성)
    ctx.globalCompositeOperation = 'lighter';
    const hg = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 4.2);
    hg.addColorStop(0, 'rgba(255,226,164,0.40)');
    hg.addColorStop(0.32, 'rgba(255,186,124,0.20)');
    hg.addColorStop(0.66, 'rgba(255,150,116,0.08)');
    hg.addColorStop(1, 'rgba(255,140,110,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(cx, cy, r * 4.2, 0, Math.PI * 2); ctx.fill();

    // 2) 햇살(선버스트) — 살살 회전하며 반짝, 위쪽 하늘로 길게
    const rays = 14;
    const rot = tick * 0.012;
    for (let i = 0; i < rays; i++) {
      const a = rot + (i / rays) * Math.PI * 2;
      const up = Math.max(0, -Math.sin(a));
      const len = r * (1.75 + 2.5 * up + 0.55 * Math.sin(tick * 0.11 + i * 1.7));
      const halfW = 0.050 + 0.018 * Math.sin(tick * 0.09 + i * 2.1);
      const alpha = (0.045 + 0.115 * up) * (0.72 + 0.28 * Math.sin(tick * 0.14 + i * 1.3));
      const rg = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, len);
      rg.addColorStop(0, 'rgba(255,238,190,' + (alpha * 2.1).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(255,208,150,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - halfW) * r * 0.78, cy + Math.sin(a - halfW) * r * 0.78);
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.lineTo(cx + Math.cos(a + halfW) * r * 0.78, cy + Math.sin(a + halfW) * r * 0.78);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    // 3) 태양 원반 — 파스텔 황금빛 → 붉은 주홍 (포근하고 눈부시지 않게)
    const dg = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.26, r * 0.10, cx, cy, r * 1.04);
    dg.addColorStop(0, '#FFF7DC');
    dg.addColorStop(0.36, '#FFE4A2');
    dg.addColorStop(0.70, '#FFB672');
    dg.addColorStop(1, '#F08363');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

    // 4) 얇은 금빛 링 — 은은하게 반짝
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(255,248,220,' + (0.42 + 0.22 * Math.sin(tick * 0.21)).toFixed(3) + ')';
    ctx.beginPath(); ctx.arc(cx, cy, r + 5.5, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function drawNewYearBg(ctx, tick) {
    if (!nyBackdrop.canvas) buildNyBackdrop();
    if (!nyFront.canvas) buildNyFront();
    ctx.save();
    ctx.drawImage(nyBackdrop.canvas, -8, -8, STAGE_W + 16, STAGE_H + 16);
    // 해돋이 태양·햇살 → 그 위에 종이 구름·언덕(앞 레이어)이 걸린다
    drawNySun(ctx, tick);
    ctx.drawImage(nyFront.canvas, -8, -8, STAGE_W + 16, STAGE_H + 16);

    // 별빛 입자 (반짝)
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < NY_STARS.length; i++) {
      const s = NY_STARS[i];
      const tw = 0.5 + 0.5 * Math.sin(tick * s.sp + s.ph);
      ctx.globalAlpha = 0.22 + 0.66 * tw * tw;
      ctx.fillStyle = NY_STAR_COL[s.ci];
      if (s.cross && tw > 0.55) {
        drawMiniStar(ctx, s.x, s.y, s.s * (2.2 + 1.4 * tw));
      } else {
        ctx.beginPath(); ctx.arc(s.x, s.y, s.s * (0.75 + 0.35 * tw), 0, Math.PI * 2); ctx.fill();
      }
    }

    // 폭죽 — 금빛·로즈골드·민트 불꽃이 팡팡 반짝
    for (let bi = 0; bi < NY_BURSTS.length; bi++) {
      const b = NY_BURSTS[bi];
      const age = ((tick + b.phase) % b.period + b.period) % b.period;
      if (age >= b.life) continue;
      const p = age / b.life;
      const ease = 1 - Math.pow(1 - p, 2.6);
      const fade = Math.pow(1 - p, 1.35);
      if (age < 4) {
        ctx.globalCompositeOperation = 'lighter';
        const fl = 1 - age / 4;
        const fr2 = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 0.9);
        fr2.addColorStop(0, 'rgba(255,246,214,' + (0.36 * fl).toFixed(3) + ')');
        fr2.addColorStop(0.4, 'rgba(255,220,150,' + (0.16 * fl).toFixed(3) + ')');
        fr2.addColorStop(1, 'rgba(255,200,120,0)');
        ctx.globalAlpha = 1; ctx.fillStyle = fr2;
        ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.9, 0, Math.PI * 2); ctx.fill();
      }
      if (age < 2) { ctx.globalCompositeOperation = 'lighter'; continue; }   // 점화 순간엔 부드러운 빛무리만
      ctx.globalCompositeOperation = 'source-over';   // 불꽃 색을 유지 (가산 합성으로 하얗게 날아가지 않게)
      const p2 = Math.max(0, p - 0.095);
      const e2 = 1 - Math.pow(1 - p2, 2.6);
      for (let k = 0; k < b.parts.length; k++) {
        const q = b.parts[k];
        for (let layer = 0; layer < 2; layer++) {
          const f = layer === 0 ? 1 : 0.54;
          const ang2 = q.ang + (layer === 0 ? 0 : 0.42);
          const rr = b.r * q.spd * ease * f;
          const gy = q.grav * p * p * b.r * f;
          const px = b.x + Math.cos(ang2) * rr;
          const py = b.y + Math.sin(ang2) * rr + gy;
          // 꼬리 — 살짝 이전 위치
          const rr2 = b.r * q.spd * e2 * f;
          const g2 = q.grav * p2 * p2 * b.r * f;
          const qx = b.x + Math.cos(ang2) * rr2, qy = b.y + Math.sin(ang2) * rr2 + g2;
          const tw = 0.78 + 0.22 * Math.sin(tick * 0.9 + q.tw + layer);
          const al = Math.min(1, fade * q.a * tw * (layer === 0 ? 1 : 0.82));
          ctx.globalAlpha = al;
          ctx.fillStyle = q.col; ctx.strokeStyle = q.col; ctx.lineWidth = q.sz * (layer === 0 ? 0.75 : 0.55);
          ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(px, py); ctx.stroke();
          const sz = q.sz * (layer === 0 ? 1 : 0.72) * (0.55 + 0.45 * (1 - p));
          ctx.globalAlpha = al * 0.14;
          ctx.beginPath(); ctx.arc(px, py, sz * 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = al;
          ctx.beginPath(); ctx.arc(px, py, sz, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'lighter';
    }

    // 지평선에서 천천히 떠오르는 금빛 불티
    for (let i = 0; i < NY_EMBERS.length; i++) {
      const e = NY_EMBERS[i];
      const yy = STAGE_H - 6 - ((e.y0 + tick * e.vy) % 280);
      const xx = e.x + Math.sin(tick * e.sf + e.ph) * e.sw;
      const lifeA = Math.max(0, Math.min(1, (yy - 440) / 150));
      const tw = 0.55 + 0.45 * Math.sin(tick * 0.7 + e.ph);
      ctx.globalAlpha = lifeA * tw * 0.75;
      ctx.fillStyle = NY_EMBER_COL[e.ci];
      ctx.beginPath(); ctx.arc(xx, yy, e.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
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

  // ============================================================
  // 4-SP. 🌸 봄 벚꽃 피크닉 — 0원 캔버스 프로시저럴 배경 (AI 생성 0 · 외부 요청 0)
  //   살구 → 베이비핑크 봄 하늘 + 종이 구름 + 블러시·새싹 종이 언덕 3겹 + 꽃밭 + 벚꽃나무 + 살랑 흩날리는 벚꽃잎
  //   · 정적 부분(하늘·구름·언덕·꽃밭·나무·종이 섬유)은 2배 캐시에 한 번만 그리고
  //   · 벚꽃잎 흩날림은 tick의 결정함수라 미리보기·PNG·12fps WebM 모두에서 같은 애니메이션이 재현된다.
  // ============================================================
  function paperHillLayer(c, H, fill, rim, rimW, pts) {
    c.beginPath();
    c.moveTo(-20, H + 20); c.lineTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2;
      c.bezierCurveTo(mx, p0[1], mx, p1[1], p1[0], p1[1]);
    }
    c.lineTo(STAGE_W + 20, H + 20); c.closePath();
    c.fillStyle = fill; c.fill();
    if (rim) {
      c.save(); c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[i - 1], p1 = pts[i], mx = (p0[0] + p1[0]) / 2;
        c.bezierCurveTo(mx, p0[1], mx, p1[1], p1[0], p1[1]);
      }
      c.lineWidth = rimW || 2.4; c.strokeStyle = rim; c.stroke();
      c.restore();
    }
  }

  // 동화책 종이 섬유 질감 (Cream Paper Atelier) — 밝은 섬유 + 어두운 섬유 가닥
  function paperFibers(c, W, H, seed, n, lightRGB, darkRGB) {
    const r = mulberry32(seed);
    for (let i = 0; i < n; i++) {
      const fx = r() * W, fy = r() * H;
      const len = 3 + r() * 11, ang = r() * Math.PI;
      const light = r() < 0.56;
      const col = light ? lightRGB : darkRGB;
      c.strokeStyle = 'rgba(' + col + ',' + (light ? (0.05 + r() * 0.07) : (0.035 + r() * 0.055)).toFixed(3) + ')';
      c.lineWidth = 0.6 + r() * 0.7;
      c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len); c.stroke();
    }
  }

  // 🌸 종이 벚꽃잎 — 밑동이 둥글고 끝에 작은 홈(노치)이 파인 한 장
  function drawSakuraPetal(ctx, s, col, veinCol) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.bezierCurveTo(s * 0.80, -s * 0.60, s * 0.66, s * 0.44, s * 0.20, s * 0.94);
    ctx.lineTo(0, s * 0.70);
    ctx.lineTo(-s * 0.20, s * 0.94);
    ctx.bezierCurveTo(-s * 0.66, s * 0.44, -s * 0.80, -s * 0.60, 0, -s);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = veinCol || 'rgba(226,132,160,0.42)';
    ctx.lineWidth = Math.max(0.6, s * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -s * 0.58); ctx.lineTo(0, s * 0.42); ctx.stroke();
  }

  // 작은 종이 꽃 (5장 꽃잎 + 꽃술) — 봄 꽃밭
  function drawPaperFlower(c, x, y, r, col, core) {
    c.fillStyle = col;
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 2 / 5 - Math.PI / 2;
      c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.78, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = core || '#FFE38A';
    c.beginPath(); c.arc(x, y, r * 0.62, 0, Math.PI * 2); c.fill();
  }

  // 종이 공예 벚꽃나무 — 자갉색 즄기 + 겹겹 둥근 분홍 꽃송이
  function drawSakuraTree(c, tx, baseY, s) {
    c.save();
    // 즄기
    c.fillStyle = '#A97462';
    c.beginPath();
    c.moveTo(tx - 6 * s, baseY);
    c.quadraticCurveTo(tx - 3 * s, baseY - 26 * s, tx - 4 * s, baseY - 58 * s);
    c.lineTo(tx + 4 * s, baseY - 58 * s);
    c.quadraticCurveTo(tx + 3 * s, baseY - 26 * s, tx + 7 * s, baseY);
    c.closePath(); c.fill();
    // 가지
    c.strokeStyle = '#A97462'; c.lineWidth = 3.2 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(tx, baseY - 50 * s); c.lineTo(tx - 20 * s, baseY - 72 * s); c.stroke();
    c.beginPath(); c.moveTo(tx, baseY - 50 * s); c.lineTo(tx + 19 * s, baseY - 74 * s); c.stroke();
    // 꽃송이 (뒤 → 앞)
    const blobs = [
      [-26, -80, 20, '#F9B9CB'], [24, -82, 19, '#F9B9CB'], [0, -94, 23, '#FFD0DD'],
      [-14, -66, 16, '#FFD9E3'], [15, -68, 16, '#FFD9E3'], [-34, -64, 15, '#FFC9D8'],
      [33, -66, 14, '#FFC9D8'], [0, -78, 17, '#FFE2E9'],
    ];
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      c.fillStyle = b[3];
      c.beginPath(); c.arc(tx + b[0] * s, baseY + b[1] * s, b[2] * s, 0, Math.PI * 2); c.fill();
    }
    // 꽃송이 하이라이트 점
    c.fillStyle = 'rgba(255,255,255,0.72)';
    [[-18, -88, 3.2], [8, -100, 2.8], [22, -86, 2.4], [-4, -78, 2.2], [30, -70, 2.0], [-28, -72, 2.0]].forEach(function (d) {
      c.beginPath(); c.arc(tx + d[0] * s, baseY + d[1] * s, d[2] * s, 0, Math.PI * 2); c.fill();
    });
    c.restore();
  }

  const SP_PETAL_COL = ['#FFC2D6', '#FFA9C4', '#FFE0E9', '#FF9DBB', '#FFEADF', '#FFFFFF'];
  const SP_PETALS = (function () {
    const r = mulberry32(30303), a = [];
    for (let i = 0; i < 38; i++) {
      a.push({
        x: r() * STAGE_W, y0: r() * (STAGE_H + 80),
        vy: 0.72 + r() * 1.12, vx: -0.28 + r() * 0.56,
        sw: 9 + r() * 18, sf: 0.022 + r() * 0.034, ph: r() * Math.PI * 2,
        s: 5.8 + r() * 5.2, rot: r() * Math.PI * 2, rv: (r() - 0.5) * 0.07, rs: 0.05 + r() * 0.075,
        a: 0.82 + r() * 0.18, ci: i % 6,
      });
    }
    return a;
  })();
  const spBackdrop = { canvas: null };

  function buildSpringBackdrop() {
    const c = document.createElement('canvas');
    c.width = STAGE_W * 2; c.height = STAGE_H * 2;
    const x = c.getContext('2d');
    x.scale(2, 2);
    const W = STAGE_W, H = STAGE_H;

    // 1) 따뜻한 살구 → 베이비핑크 → 크림 봄 하늘
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#FFD9B8');
    sky.addColorStop(0.26, '#FFD6C8');
    sky.addColorStop(0.54, '#FFE0DE');
    sky.addColorStop(0.80, '#FFEFE6');
    sky.addColorStop(1, '#FFF7EE');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);

    // 2) 오른쪽 위 봄 햇살 글로우 + 포근한 해
    const sun = { x: 862, y: 204, r: 38 };
    const hg = x.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 270);
    hg.addColorStop(0, 'rgba(255,248,222,0.95)');
    hg.addColorStop(0.22, 'rgba(255,234,194,0.56)');
    hg.addColorStop(0.58, 'rgba(255,216,182,0.20)');
    hg.addColorStop(1, 'rgba(255,214,180,0)');
    x.fillStyle = hg; x.fillRect(0, 0, W, H);
    const dg = x.createRadialGradient(sun.x - 11, sun.y - 11, 4, sun.x, sun.y, sun.r);
    dg.addColorStop(0, '#FFFEF2'); dg.addColorStop(0.58, '#FFF1C6'); dg.addColorStop(1, '#FFE0A2');
    x.fillStyle = dg; x.beginPath(); x.arc(sun.x, sun.y, sun.r, 0, Math.PI * 2); x.fill();

    // 3) 종이 구름
    nyCloud(x, 14, 240, 98, 24, '#FFFDF8', 0.90);
    nyCloud(x, 616, 180, 76, 17, '#FFFFFF', 0.80);
    nyCloud(x, 880, 318, 72, 18, '#FFF9F4', 0.74);
    nyCloud(x, 40, 356, 58, 14, '#FFFFFF', 0.62);

    // 4) 종이 언덕 3겹 — 멀리 블러시 핑크 언덕 → 연두 새싹 언덕 → 앞쪽 풀밭 언덕
    paperHillLayer(x, H, '#F8CDD9', 'rgba(255,255,255,0.66)', 2.4, [[-20, 598], [130, 564], [300, 598], [470, 560], [660, 596], [830, 564], [980, 588]]);
    paperHillLayer(x, H, '#D6E9BF', 'rgba(255,255,255,0.72)', 2.4, [[-20, 642], [160, 614], [360, 648], [560, 612], [760, 648], [900, 616], [980, 636]]);
    paperHillLayer(x, H, '#BBE0A8', 'rgba(255,255,255,0.62)', 2.2, [[-20, 682], [220, 658], [470, 690], [720, 654], [980, 684]]);

    // 5) 앞쪽 풀밭 위 종이 꽃밭 + 풀숱
    const fr = mulberry32(515151);
    for (let i = 0; i < 34; i++) {
      const gx = fr() * W, gy = 694 + fr() * 20, gh = 6 + fr() * 7;
      x.strokeStyle = 'rgba(112,166,92,0.55)'; x.lineWidth = 1.4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx - 3, gy - gh); x.moveTo(gx, gy); x.lineTo(gx, gy - gh * 1.25); x.moveTo(gx, gy); x.lineTo(gx + 3.4, gy - gh * 0.9); x.stroke();
    }
    const fcols = ['#FFFFFF', '#FFE4EC', '#FFC9DA', '#FFF2BC', '#FFD7E1'];
    for (let i = 0; i < 30; i++) {
      const fx2 = 20 + fr() * (W - 40), fy2 = 668 + fr() * 46;
      const col = fcols[Math.floor(fr() * fcols.length)];
      drawPaperFlower(x, fx2, fy2, 2.6 + fr() * 2.1, col, fr() < 0.5 ? '#FFE38A' : '#FFC4D4');
    }
    // 풀밭에 떨어진 벚꽃잎 몇 장
    for (let i = 0; i < 22; i++) {
      x.save();
      x.translate(fr() * W, 662 + fr() * 52); x.rotate(fr() * Math.PI);
      x.globalAlpha = 0.8;
      drawSakuraPetal(x, 4 + fr() * 2.2, SP_PETAL_COL[i % 5]);
      x.restore();
    }

    // 6) 양쪽 모서리 종이 공예 벚꽃나무
    drawSakuraTree(x, 40, 672, 1.0);
    drawSakuraTree(x, 940, 666, 0.86);

    // 7) 크림 종이 섬유 질감
    paperFibers(x, W, H, 424243, 1400, '255,246,228', '120,72,84');
    spBackdrop.canvas = c;
  }

  function drawSpringBg(ctx, tick) {
    if (!spBackdrop.canvas) buildSpringBackdrop();
    ctx.save();
    ctx.drawImage(spBackdrop.canvas, -8, -8, STAGE_W + 16, STAGE_H + 16);

    // 살랑살랑 흩날리는 벚꽃잎 (배경 레이어 — 액자·캐릭터 뒤)
    const spanW = STAGE_W + 90, spanH = STAGE_H + 90;
    for (let i = 0; i < SP_PETALS.length; i++) {
      const p = SP_PETALS[i];
      const yy = ((p.y0 + tick * p.vy) % spanH + spanH) % spanH - 45;
      const xx = ((p.x + tick * p.vx + Math.sin(tick * p.sf + p.ph) * p.sw) % spanW + spanW) % spanW - 45;
      const fold = 0.42 + 0.58 * Math.abs(Math.cos(tick * p.rs + p.ph));   // 종이 꽃잎이 뒤집히며 접히는 느낌
      ctx.save();
      ctx.translate(xx, yy);
      ctx.rotate(p.rot + tick * p.rv + Math.sin(tick * p.sf + p.ph) * 0.35);
      ctx.scale(fold, 1);
      ctx.globalAlpha = p.a;
      drawSakuraPetal(ctx, p.s, SP_PETAL_COL[p.ci]);
      ctx.restore();
    }
    ctx.restore();
  }

  // ============================================================
  // 4-WN. ❄️ 겨울 눈꽃 마을 — 0원 캔버스 프로시저럴 배경 (AI 생성 0 · 외부 요청 0)
  //   포근한 연하늘 → 페일 민트 겨울 하늘 + 종이 구름 + 눈 덮인 종이 언덕 3겹 + 소나무 + 따뜻한 노란 창문 오두막
  //   + 사뿐사뿐 내리는 종이 눈송이 (tick 결정함수)
  // ============================================================
  function drawPaperPine(c, px, baseY, h, body, snow) {
    c.save();
    // 즄기
    c.fillStyle = '#8B6A58';
    c.fillRect(px - Math.max(2, h * 0.035), baseY - h * 0.12, Math.max(4, h * 0.07), h * 0.13);
    // 가지 3단 (아래 → 위)
    const tiers = [
      { y: baseY - h * 0.06, top: baseY - h * 0.52, hw: h * 0.34, col: body },
      { y: baseY - h * 0.34, top: baseY - h * 0.76, hw: h * 0.27, col: body },
      { y: baseY - h * 0.58, top: baseY - h, hw: h * 0.20, col: body },
    ];
    for (let i = 0; i < tiers.length; i++) {
      const t = tiers[i];
      c.beginPath(); c.moveTo(px, t.top); c.lineTo(px + t.hw, t.y); c.lineTo(px - t.hw, t.y); c.closePath();
      c.fillStyle = t.col; c.fill();
      c.strokeStyle = 'rgba(46,88,90,0.28)'; c.lineWidth = 1.1; c.stroke();
      if (snow) {
        // 눈 얹힌 가지 — 윗변 두 곳에 하얀 눈
        c.save();
        c.strokeStyle = snow; c.lineWidth = Math.max(2.6, h * 0.075); c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(px - t.hw * 0.78, t.y - h * 0.035); c.lineTo(px, t.top + h * 0.055); c.lineTo(px + t.hw * 0.78, t.y - h * 0.035);
        c.stroke();
        c.restore();
      }
    }
    c.restore();
  }

  // 따뜻한 노란 창문 오두막 (종이 공예)
  function drawCabin(c, cx, baseY, s) {
    const w = 74 * s, wallH = 38 * s, roofH = 32 * s;
    const x0 = cx - w / 2, wallTop = baseY - wallH, peakY = wallTop - roofH;
    c.save();
    // 바닥 눈더미
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.ellipse(cx, baseY + 2 * s, w * 0.68, 7 * s, 0, 0, Math.PI * 2); c.fill();
    // 굴뚝
    const chx = x0 + w * 0.72, chW = 9 * s, chTop = wallTop - roofH * 0.70;
    c.fillStyle = '#8E6552'; c.fillRect(chx, chTop, chW, wallTop - chTop);
    c.fillStyle = '#FFFFFF'; rr(c, chx - 1.5 * s, chTop - 3 * s, chW + 3 * s, 5 * s, 2.5 * s); c.fill();
    // 연기 (포근한 종이 구름 3덩이 — 정적)
    c.fillStyle = 'rgba(255,255,255,0.72)';
    c.beginPath(); c.arc(chx + chW * 0.5 + 4 * s, chTop - 12 * s, 5.2 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(chx + chW * 0.5 + 9 * s, chTop - 24 * s, 6.4 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(chx + chW * 0.5 + 16 * s, chTop - 36 * s, 4.6 * s, 0, Math.PI * 2); c.fill();
    // 벽
    c.fillStyle = '#C99173'; c.fillRect(x0, wallTop, w, wallH);
    c.strokeStyle = 'rgba(122,74,52,0.30)'; c.lineWidth = 1 * s;
    for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x0 + (w * i / 4), wallTop + 2 * s); c.lineTo(x0 + (w * i / 4), baseY); c.stroke(); }
    // 지붕
    c.beginPath(); c.moveTo(x0 - 7 * s, wallTop + 1 * s); c.lineTo(cx, peakY); c.lineTo(x0 + w + 7 * s, wallTop + 1 * s); c.closePath();
    c.fillStyle = '#8B5E4E'; c.fill();
    // 지붕 위 눈
    c.strokeStyle = '#FFFFFF'; c.lineWidth = 5.4 * s; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(x0 - 4 * s, wallTop - 1.4 * s); c.lineTo(cx, peakY + 1.2 * s); c.lineTo(x0 + w + 4 * s, wallTop - 1.4 * s); c.stroke();
    c.beginPath(); c.moveTo(x0 + w + 2 * s, wallTop + 2.4 * s); c.lineTo(x0 + w + 8 * s, wallTop + 3.2 * s); c.stroke();   // 처마에 걸린 눈
    c.beginPath(); c.moveTo(x0 - 2 * s, wallTop + 2.4 * s); c.lineTo(x0 - 8 * s, wallTop + 3.2 * s); c.stroke();
    // 문
    c.fillStyle = '#7C5546'; rr(c, cx - 7 * s, baseY - 24 * s, 14 * s, 24 * s, 2.4 * s); c.fill();
    c.fillStyle = '#FFE9A8'; c.beginPath(); c.arc(cx + 3.4 * s, baseY - 12.5 * s, 1.4 * s, 0, Math.PI * 2); c.fill();
    // 창문 2개 — 따뜻한 노란 불빛
    const wins = [[x0 + w * 0.13, wallTop + 8 * s, 15 * s, 13 * s], [x0 + w * 0.67, wallTop + 8 * s, 15 * s, 13 * s]];
    for (let i = 0; i < wins.length; i++) {
      const wd = wins[i];
      const gl = c.createRadialGradient(wd[0] + wd[2] / 2, wd[1] + wd[3] / 2, 2, wd[0] + wd[2] / 2, wd[1] + wd[3] / 2, 40 * s);
      gl.addColorStop(0, 'rgba(255,214,120,0.62)'); gl.addColorStop(0.5, 'rgba(255,206,110,0.22)'); gl.addColorStop(1, 'rgba(255,206,110,0)');
      c.fillStyle = gl; c.beginPath(); c.arc(wd[0] + wd[2] / 2, wd[1] + wd[3] / 2, 40 * s, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#FFE27E'; rr(c, wd[0], wd[1], wd[2], wd[3], 2.2 * s); c.fill();
      c.fillStyle = '#FFF6CE'; rr(c, wd[0] + 2 * s, wd[1] + 2 * s, wd[2] - 4 * s, wd[3] - 4 * s, 1.4 * s); c.fill();
      c.strokeStyle = '#9B6B52'; c.lineWidth = 1.4 * s;
      c.beginPath(); c.moveTo(wd[0] + wd[2] / 2, wd[1]); c.lineTo(wd[0] + wd[2] / 2, wd[1] + wd[3]); c.moveTo(wd[0], wd[1] + wd[3] / 2); c.lineTo(wd[0] + wd[2], wd[1] + wd[3] / 2); c.stroke();
      rr(c, wd[0], wd[1], wd[2], wd[3], 2.2 * s); c.stroke();
    }
    c.restore();
  }

  // 종이 눈사람 (작은 마을 친구) — 하얀 두 원 + 파란 목도리 + 주황 당근 코
  function drawPaperSnowman(c, sx, baseY, s) {
    c.save();
    c.fillStyle = 'rgba(120,160,200,0.22)';
    c.beginPath(); c.ellipse(sx, baseY, 15 * s, 4.5 * s, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.arc(sx, baseY - 13 * s, 14 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(sx, baseY - 33 * s, 9.6 * s, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(150,190,225,0.55)'; c.lineWidth = 1.4 * s;
    c.beginPath(); c.arc(sx, baseY - 13 * s, 14 * s, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(sx, baseY - 33 * s, 9.6 * s, 0, Math.PI * 2); c.stroke();
    // 목도리
    c.strokeStyle = '#6FA8D8'; c.lineWidth = 4.6 * s; c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx - 9 * s, baseY - 25 * s); c.lineTo(sx + 9 * s, baseY - 25 * s); c.stroke();
    c.beginPath(); c.moveTo(sx + 7 * s, baseY - 24 * s); c.lineTo(sx + 9 * s, baseY - 14 * s); c.stroke();
    // 눈·코·단추
    c.fillStyle = '#4B5A6B';
    c.beginPath(); c.arc(sx - 3.4 * s, baseY - 35 * s, 1.25 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(sx + 3.6 * s, baseY - 35 * s, 1.25 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(sx, baseY - 13 * s, 1.4 * s, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(sx, baseY - 20 * s, 1.4 * s, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#F5A25D';
    c.beginPath(); c.moveTo(sx, baseY - 31.5 * s); c.lineTo(sx + 8.5 * s, baseY - 29.5 * s); c.lineTo(sx, baseY - 28.5 * s); c.closePath(); c.fill();
    c.restore();
  }

  // 종이 눈송이 — 6갈래 가지 + 잔가지
  function drawPaperFlake(ctx, R, col) {
    ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(1.2, R * 0.24);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(ca * R, sa * R); ctx.stroke();
      const bx = ca * R * 0.62, by = sa * R * 0.62;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a + 0.95) * R * 0.34, by + Math.sin(a + 0.95) * R * 0.34);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.95) * R * 0.34, by + Math.sin(a - 0.95) * R * 0.34);
      ctx.stroke();
    }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, Math.max(1.1, R * 0.20), 0, Math.PI * 2); ctx.fill();
  }

  const WN_FLAKE_COL = ['#FFFFFF', '#F4FBFF', '#FFFFFF', '#EAF6FF', '#FFFFFF', '#DCEFFC'];
  const WN_FLAKES = (function () {
    const r = mulberry32(60606), a = [];
    for (let i = 0; i < 46; i++) {
      const big = i < 15;
      a.push({
        x: r() * STAGE_W, y0: r() * (STAGE_H + 70),
        vy: big ? (0.46 + r() * 0.42) : (0.52 + r() * 0.62), vx: -0.14 + r() * 0.30,
        sw: 10 + r() * 20, sf: 0.016 + r() * 0.028, ph: r() * Math.PI * 2,
        s: big ? (7.0 + r() * 4.0) : (2.0 + r() * 1.9), big: big,
        rot: r() * Math.PI * 2, rv: (r() - 0.5) * 0.02,
        a: big ? (0.86 + r() * 0.14) : (0.70 + r() * 0.28), ci: i % 6,
      });
    }
    return a;
  })();
  const wnBackdrop = { canvas: null };

  function buildWinterBackdrop() {
    const c = document.createElement('canvas');
    c.width = STAGE_W * 2; c.height = STAGE_H * 2;
    const x = c.getContext('2d');
    x.scale(2, 2);
    const W = STAGE_W, H = STAGE_H;

    // 1) 연하늘 → 페일 민트 → 크림 지평선 겨울 하늘
    const sky = x.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#B4D8F1');
    sky.addColorStop(0.26, '#C9E6F7');
    sky.addColorStop(0.54, '#DCF1F1');
    sky.addColorStop(0.78, '#EEF7F1');
    sky.addColorStop(0.92, '#FFF6E6');
    sky.addColorStop(1, '#FFEFD9');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);

    // 2) 낮게 뜬 겨울 해 — 크림빛 글로우
    const sun = { x: 862, y: 204, r: 32 };
    const hg = x.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 250);
    hg.addColorStop(0, 'rgba(255,250,232,0.92)');
    hg.addColorStop(0.24, 'rgba(255,240,206,0.46)');
    hg.addColorStop(0.6, 'rgba(255,232,200,0.16)');
    hg.addColorStop(1, 'rgba(255,232,200,0)');
    x.fillStyle = hg; x.fillRect(0, 0, W, H);
    const dg = x.createRadialGradient(sun.x - 9, sun.y - 9, 3, sun.x, sun.y, sun.r);
    dg.addColorStop(0, '#FFFEF6'); dg.addColorStop(0.6, '#FFF6DC'); dg.addColorStop(1, '#FFE9BE');
    x.fillStyle = dg; x.beginPath(); x.arc(sun.x, sun.y, sun.r, 0, Math.PI * 2); x.fill();

    // 3) 종이 구름
    nyCloud(x, 14, 240, 98, 24, '#FFFFFF', 0.94);
    nyCloud(x, 612, 180, 80, 18, '#FFFFFF', 0.88);
    nyCloud(x, 878, 318, 74, 18, '#F5FBFF', 0.82);
    nyCloud(x, 42, 356, 60, 14, '#FFFFFF', 0.72);

    // 4) 눈 덮인 종이 언덕 3겹
    paperHillLayer(x, H, '#D9EAF7', 'rgba(255,255,255,0.92)', 2.6, [[-20, 596], [150, 560], [320, 596], [500, 558], [690, 594], [850, 562], [980, 588]]);
    paperHillLayer(x, H, '#F1F9FE', 'rgba(255,255,255,0.96)', 2.6, [[-20, 640], [180, 612], [400, 646], [630, 608], [830, 644], [980, 626]]);
    paperHillLayer(x, H, '#FFFFFF', 'rgba(150,192,226,0.55)', 2.2, [[-20, 680], [240, 656], [500, 688], [760, 650], [980, 682]]);

    // 5) 소나무 종이 공예 (눈 얹힌 가지) — 왼쪽·오른쪽 모서리와 능선
    drawPaperPine(x, 128, 668, 74, '#4F8F88', '#FFFFFF');
    drawPaperPine(x, 152, 676, 52, '#5C9E95', '#FFFFFF');
    drawPaperPine(x, 914, 668, 80, '#4F8F88', '#FFFFFF');
    drawPaperPine(x, 948, 676, 58, '#5C9E95', '#FFFFFF');
    drawPaperPine(x, 884, 650, 40, '#5F9F9A', '#FFFFFF');

    // 6) 따뜻한 노란 창문 오두막 (왼쪽 아래) + 작은 눈사람 (오른쪽 아래)
    drawCabin(x, 62, 656, 1.0);
    drawPaperSnowman(x, 900, 664, 1.0);

    // 7) 크림 종이 섬유 질감
    paperFibers(x, W, H, 424244, 1400, '255,255,250', '60,96,130');
    wnBackdrop.canvas = c;
  }

  function drawWinterBg(ctx, tick) {
    if (!wnBackdrop.canvas) buildWinterBackdrop();
    ctx.save();
    ctx.drawImage(wnBackdrop.canvas, -8, -8, STAGE_W + 16, STAGE_H + 16);

    // 사뿐사뿐 내리는 종이 눈송이 (배경 레이어 — 액자·캐릭터 뒤)
    const spanW = STAGE_W + 80, spanH = STAGE_H + 80;
    for (let i = 0; i < WN_FLAKES.length; i++) {
      const p = WN_FLAKES[i];
      const yy = ((p.y0 + tick * p.vy) % spanH + spanH) % spanH - 40;
      const xx = ((p.x + tick * p.vx + Math.sin(tick * p.sf + p.ph) * p.sw) % spanW + spanW) % spanW - 40;
      const tw = 0.82 + 0.18 * Math.sin(tick * p.sf * 2.3 + p.ph);
      ctx.save();
      ctx.translate(xx, yy);
      ctx.globalAlpha = p.a * tw;
      ctx.shadowColor = 'rgba(70,116,158,0.42)'; ctx.shadowBlur = p.big ? 3 : 2; ctx.shadowOffsetY = 1;
      if (p.big) {
        ctx.rotate(p.rot + tick * p.rv);
        drawPaperFlake(ctx, p.s, WN_FLAKE_COL[p.ci]);
      } else {
        ctx.fillStyle = WN_FLAKE_COL[p.ci];
        ctx.beginPath(); ctx.arc(0, 0, p.s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  let lastRibbon = null; // 인라인 편집·드래그 터치 영역 (스테이지 좌표 · 줌/팬 전)
  // 리본 기본 중심 y (제자리)
  //   · 기본 'bottom' (2026-12-29): 카드 하단 여백 — 아래 변을 꼬리표(oddlingclub.com/card, y680~710) 위 RIBBON_BOTTOM_PAD 에 두고 줄 수와 상관없이 아래 변 고정
  //   · 'top' (예전 임시저장본 전용): 한 줄일 때 윗변이 76 기준 자리에 머물도록 두 줄이 되어도 윗변을 고정 · 3줄은 위 8
  const RIBBON_TOP_Y = 76, RIBBON_BOTTOM_PAD = 42;
  function ribbonBaseY(fs, h, nLines) {
    if (state.ribbonDock !== 'top') return (STAGE_H - RIBBON_BOTTOM_PAD) - h / 2;
    return ((nLines >= 3) ? 8 : RIBBON_TOP_Y - (Math.round(fs * 1.9) + 8) / 2) + h / 2;
  }
  // 리본 이동(ribbonOx/ribbonOy)을 캔버스 안으로 clamp — 드래그·렌더 공용
  //   · 2026-12-29: 아래변을 (STAGE_H - RIBBON_BOTTOM_PAD = 678) 위로 제한 — 맨 아래로 끌어도 출력 꼬리표(🐾 oddlingclub.com/card, y680~710)를 덮지 않는다
  function clampRibbon() {
    const r = lastRibbon;
    const w = r ? r.w : 400, h = r ? r.h : 100, fs = r ? r.fs : 52;
    const baseY = (r && r.homeY != null) ? r.homeY : ribbonBaseY(fs, h, r ? r.lines : 1);
    const cx = clamp(STAGE_W / 2 + (state.ribbonOx || 0), w / 2 + 6, STAGE_W - w / 2 - 6);
    const maxCy = (STAGE_H - RIBBON_BOTTOM_PAD) - h / 2;
    const cy = clamp(baseY + (state.ribbonOy || 0), h / 2 + 6, Math.max(h / 2 + 6, maxCy));
    state.ribbonOx = cx - STAGE_W / 2;
    state.ribbonOy = cy - baseY;
    return { cx: cx, cy: cy };
  }
  // 2026-12-29 P1-2: 하단 도크 리본(기본)의 '제자리' 윗변 — 말풍선은 이 위(ribbonTop - 10)로만 올라앉는다
  //   · 드래그 위치가 아닌 제자리(baseY) 기준 — 기존 리본 겹침 회피와 같은 기준 · 예전 저장본 상단 도크('top')는 적용 안 함
  function bubbleRibbonTop() {
    const L = lastRL;
    if (!L || state.ribbonDock === 'top') return null;
    return L.baseY - L.h / 2;
  }
  // 말풍선 단독 이동( bubbleOx/bubbleOy )을 안으로 clamp — 기본 자리 기준 상대값으로 되돌려 쓸 수 있게
  //   · 2026-12-29 ah: 자유 드래그로 완화 — 화면 밖으로 완전히 이탈하지 않을 만큼만 제한 (최소 KEEP px 는 화면 안에 남는다)
  //   · 모양·회전이 바뀌어도 상관없이 bounding box 기준 · 기본(자동) 자리는 그대로 후보 점수가 리본·사진·캐릭터를 피한다
  function clampBubbleTo(bx, by, w, h, tail) {
    const rot = bubbleRotNow();
    const bs = Math.abs(Math.sin(rot)), bc = Math.abs(Math.cos(rot));
    const halfW = (w / 2) * bc + (h / 2) * bs;
    const halfH = (h / 2) * bc + (w / 2) * bs;
    const KEEP = 40;
    const cx = clamp(bx + (state.bubbleOx || 0), KEEP - halfW, STAGE_W - KEEP + halfW);
    const cy = clamp(by + (state.bubbleOy || 0), KEEP - halfH, STAGE_H - KEEP + halfH);
    state.bubbleOx = cx - bx; state.bubbleOy = cy - by;
    return { cx: cx, cy: cy };
  }
  // ============================================================
  // 4-0. 리본 모양 6종 · 글씨 색깔 5종 (2026-12-29)
  //   · none(기본 = 테두리 없이 글씨만) · paper(크림 종이띠) · pill(둥근 알약) · gold(금박·반짝이 띠) · cloud(몽글 구름 띠) · festive(별·하트 축제 띠)
  //   · 글씨 색 5종: #ffffff(기본 = 흰색 · 어두운 외곽선 자동) · #4a2c1c · #1a1a1a · #c93838 · #d49a1a — 리본·말풍선 공통
  // ============================================================
  // 🎀 2026-12-29 ag: 세련된 리본/글씨 스타일 5종 + none(기본) — 순수 Canvas2D (0KB)
  //   · none(투명 흰 글씨 + 소프트 그림자 · 기본) · glass(반투명 유리 알약) · cinema(다크 영화자막 바)
  //   · editorial(샴페인 골드 헤어라인 2줄) · neon(따뜻한 골드/핑크 소프트 글로우) · sunset(노을 코랄→골드 그라데이션)
  const RIBBON_SHAPES = ['glass', 'cinema', 'editorial', 'neon', 'sunset', 'none'];
  // 예전 임시저장본의 paper/pill/gold/cloud/festive 값 → 새 5종으로 매핑 폴백 (오류 0)
  const RIBBON_SHAPE_LEGACY = { paper: 'glass', pill: 'glass', gold: 'sunset', cloud: 'glass', festive: 'sunset' };
  function resolveRibbonShape(v) {
    if (RIBBON_SHAPES.indexOf(v) >= 0) return v;
    return RIBBON_SHAPE_LEGACY[v] || 'none';
  }
  const TEXT_COLORS = ['#4a2c1c', '#1a1a1a', '#c93838', '#ffffff', '#d49a1a'];
  function drawMiniHeart(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.95);
    ctx.bezierCurveTo(x - s * 1.45, y + s * 0.05, x - s * 0.85, y - s * 1.05, x, y - s * 0.30);
    ctx.bezierCurveTo(x + s * 0.85, y - s * 1.05, x + s * 1.45, y + s * 0.05, x, y + s * 0.95);
    ctx.closePath(); ctx.fill();
  }
  function hexLum(hex) {
    const m = /^#([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return 0;
    const n = parseInt(m[1], 16);
    return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  }
  // 글씨 한 줄 — 흰색은 어두운 외곽선 자동(리본·말풍선 공통), 골드·투명(none) 리본은 읽히게 보조 외곽선
  function paintCardText(ctx, line, x, y, fs, color, bg) {
    const c = String(color || '').toLowerCase();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    // 2026-12-29 ah: 송명(궁서)처럼 weight 700 로 쓰는 폰트는 같은 색 미세 stroke 를 더해 더 선명·품격있게
    const fId = (bg === 'bubble') ? state.bubbleFont : state.ribbonFont;
    const extraBold = !!(fId && CUTE_FONTS[fId] && CUTE_FONTS[fId].weight >= 600 && bg !== 'neon');
    if (bg === 'neon') {
      // 네온: 어두운 외곽선 대신 따뜻한 골드/핑크 글로우로 번지게 (가독성 + 네온 감성)
      ctx.save();
      ctx.shadowColor = 'rgba(255,150,100,0.95)'; ctx.shadowBlur = Math.max(10, fs * 0.32); ctx.shadowOffsetY = 0;
      ctx.lineWidth = Math.max(1.6, fs * 0.05); ctx.strokeStyle = 'rgba(255,214,160,0.60)';
      ctx.strokeText(line, x, y);
      ctx.fillStyle = color; ctx.fillText(line, x, y);
      ctx.restore();
      return;
    }
    const bare = (bg === 'none' || bg === 'editorial');
    let strokeCol = '', lw = 0;
    if (c === '#ffffff') { if (bare) { strokeCol = 'rgba(42,26,16,0.92)'; lw = Math.max(3, fs * 0.14); } }
    else if (c === '#d49a1a') {
      if (bare) { strokeCol = 'rgba(42,26,16,0.62)'; lw = Math.max(2, fs * 0.10); }
      else { strokeCol = 'rgba(86,50,10,0.55)'; lw = Math.max(1.5, fs * 0.065); }
    } else if (bare) {
      strokeCol = hexLum(c) > 0.75 ? 'rgba(42,26,16,0.62)' : 'rgba(255,252,244,0.68)';
      lw = Math.max(2, fs * 0.10);
    }
    if (bare && c === '#ffffff') {
      // 2026-12-29: 투명(없음) 리본 + 흰 글씨 — 어두운 밤하늘은 물론 밝은 사진·눈밭·벚꽃 위에서도 또렷하게
      //   또렷한 어두운 외곽선 + 은은한 검은 그림자(rgba(0,0,0,0.5))를 함께 그린다
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = Math.max(6, fs * 0.24);
      ctx.shadowOffsetY = Math.max(2, fs * 0.07);
      if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = strokeCol; ctx.strokeText(line, x, y); }
      ctx.fillStyle = color; ctx.fillText(line, x, y);
      ctx.restore();
      if (extraBold) { ctx.save(); ctx.lineWidth = Math.max(0.8, fs * 0.022); ctx.strokeStyle = color; ctx.strokeText(line, x, y); ctx.restore(); }
      return;
    }
    if (lw > 0) { ctx.lineWidth = lw; ctx.strokeStyle = strokeCol; ctx.strokeText(line, x, y); }
    ctx.fillStyle = color; ctx.fillText(line, x, y);
    if (extraBold) { ctx.save(); ctx.lineWidth = Math.max(0.8, fs * 0.022); ctx.strokeStyle = color; ctx.strokeText(line, x, y); ctx.restore(); }
  }
  // 구름 실루엣 합집합 — 같은 색 원·둥근 사각형을 차례로 그려 하나의 몽글 구름 모양으로 (테두리·그림자 패스에도 그대로 사용)
  function fillCloudUnion(ctx, W, H, fill) {
    const rb = H * 0.235;
    ctx.fillStyle = fill;
    const nT = Math.max(3, Math.round(W / (rb * 2.15)));
    const xL = -W / 2 + rb, xR = W / 2 - rb;
    for (let i = 0; i <= nT; i++) {
      const cx = xL + (xR - xL) * i / nT;
      const r1 = rb * (i % 2 === 0 ? 1.0 : 0.82);
      ctx.beginPath(); ctx.arc(cx, -H / 2 + rb, r1, 0, Math.PI * 2); ctx.fill();
    }
    const rb2 = rb * 0.86;
    const nB = Math.max(3, Math.round(W / (rb * 2.6)));
    const xL2 = -W / 2 + rb2, xR2 = W / 2 - rb2;
    for (let i = 0; i <= nB; i++) {
      const cx = xL2 + (xR2 - xL2) * i / nB;
      const r2 = rb2 * (i % 2 === 0 ? 1.0 : 0.8);
      ctx.beginPath(); ctx.arc(cx, H / 2 - rb2, r2, 0, Math.PI * 2); ctx.fill();
    }
    rr(ctx, -W / 2 + rb * 1.05, -H / 2 + rb, W - rb * 2.1, H - rb * 2, Math.min(rb, H * 0.2)); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-W / 2 + rb * 0.92, 0, rb * 0.92, Math.max(2, (H - rb * 1.6) / 2), 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W / 2 - rb * 0.92, 0, rb * 0.92, Math.max(2, (H - rb * 1.6) / 2), 0, 0, Math.PI * 2); ctx.fill();
  }
  // 2026-12-29: 리본 레이아웃을 먼저 확정한다 — drawRibbon · 말풍선 클램프 · 다줄 자동 lift 가 한 프레임 안에서 같은 수치를 쓴다
  let lastRL = null;
  function ribbonLayout(ctx) {
    const text = ribbonText();
    if (!text) { lastRL = null; return null; } // 문구가 비어 있으면 리본 없이 깔끔하게
    // 최대 3줄(엔터 줄바꿈 2번) — 끝의 빈 줄은 접는다
    let lines = text.replace(/\r/g, '').split('\n').slice(0, 3);
    while (lines.length > 1 && !lines[lines.length - 1].trim()) lines.pop();
    if (!lines.length) lines = [text];
    const shape = resolveRibbonShape(state.ribbonShape);
    const ink = TEXT_COLORS.indexOf(state.ribbonColor) >= 0 ? state.ribbonColor : '#ffffff';
    let fs = 52 * (state.ribbonScale || 1);
    const nLines = lines.length;
    if (nLines >= 3) fs *= 0.75; // 3줄은 한 줄당 글씨를 줄여 리본이 카드를 너무 많이 덮지 않게 (2026-12-29: 0.78→0.75 · 다줄 자동 lift 여유)
    const fontStr = function (s) { return cuteFontWeight(state.ribbonFont, 400) + ' ' + s + 'px ' + cuteFontCss(state.ribbonFont, FONT_DISPLAY); };
    ctx.save();
    ctx.font = fontStr(fs);
    let tw = 0;
    for (let i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    const maxW = 790;
    if (tw > maxW) {
      // 긴 문구도 리본 폭 안에 들어오도록 (최소 18px 까지 줄임)
      fs = Math.max(18, Math.floor(fs * maxW / tw));
      ctx.font = fontStr(fs);
      tw = 0;
      for (let i = 0; i < lines.length; i++) tw = Math.max(tw, ctx.measureText(lines[i]).width);
    }
    ctx.restore();
    const lineH = fs * (nLines >= 3 ? 1.22 : 1.42);
    const padX = shape === 'none' ? 36 : (shape === 'editorial' ? 84 : 128);
    const w = Math.round(Math.min(920, tw + padX));
    // 1줄: 기존 그대로(fs*1.9+8 = 107) · 2~3줄: 글씨 블록에 꼭 맞춘 높이(위아래 여백 16)
    //   → 리본이 위로 덜 뻗어(2026-12-29 P1-1) 기본 photoTag·캐릭터 이름표를 덮지 않는다
    const h = nLines === 1 ? Math.round(fs * 1.9) + 8 : Math.round(lineH * (nLines - 1) + fs + 16);
    // 리본 기본 중심 y — 기본은 하단 여백(아래 변 고정), 예전 저장본('top')은 1~2줄 윗변 고정(76 기준)·3줄 윗변 8
    const baseY = ribbonBaseY(fs, h, nLines);
    // 리본 드래그 이동(ribbonOx/ribbonOy) + 캔버스 밖으로 나가지 않게 clamp
    //   · 아래변은 (STAGE_H - RIBBON_BOTTOM_PAD = 678) 위 — 맨 아래로 끌어도 출력 꼬리표(680~710)와 안 겹친다
    const ccx = clamp(STAGE_W / 2 + (state.ribbonOx || 0), w / 2 + 6, STAGE_W - w / 2 - 6);
    const maxCy = (STAGE_H - RIBBON_BOTTOM_PAD) - h / 2;
    const ccy = clamp(baseY + (state.ribbonOy || 0), h / 2 + 6, Math.max(h / 2 + 6, maxCy));
    state.ribbonOx = ccx - STAGE_W / 2; state.ribbonOy = ccy - baseY;
    const inkTop = ccy - (nLines - 1) / 2 * lineH - fs * 0.56;   // 맨 윗줄 글씨(외곽선 포함) 위 끝 — 자동 lift 기준
    lastRL = { text: text, lines: lines, shape: shape, ink: ink, fs: fs, fontStr: fontStr, tw: tw, lineH: lineH, w: w, h: h, nLines: nLines, baseY: baseY, ccx: ccx, ccy: ccy, inkTop: inkTop };
    return lastRL;
  }
  function drawRibbon(ctx, tick, theme) {
    const rl = lastRL;   // renderScene 이 방금 ribbonLayout(ctx) 로 채운 값
    if (!rl) { lastRibbon = null; return; }
    const text = rl.text, lines = rl.lines, shape = rl.shape, ink = rl.ink, fontStr = rl.fontStr;
    const fs = rl.fs, nLines = rl.nLines, lineH = rl.lineH, w = rl.w, h = rl.h, baseY = rl.baseY, tw = rl.tw;
    const ccx = rl.ccx, ccy = rl.ccy;
    ctx.save();
    const poly = getTornPoly(w, h, 501, 6.5, 22);
    // 2026-12-29: 세로 숨쉬기는 위로만(0~-4px) — 아래로는 안 내려가 리본 박스 아래변이 꼬리표(y680)를 넘지 않는다 (ccy+h/2 = 678 이 최대)
    const rx = ccx + bnoise(tick, 53) * 1.0, ry = ccy + Math.min(0, bnoise(tick, 59) * 1.0 + Math.sin(tick * 0.42 + 0.5) * 3);
    lastRibbon = { x: rx, y: ry, cx: ccx, cy: ccy, w: w, h: h, fs: fs, lines: nLines, ox: state.ribbonOx, oy: state.ribbonOy, text: text, shape: shape, ink: ink, homeY: baseY, inkTop: rl.inkTop };
    ctx.translate(rx, ry);
    // 20261230ar: 리본 기본 기울기 -0.012(-0.69° · 오른쪽이 살짝 올라가던 것) 제거 → 완전 수평! (미세 숨쉬기 ±0.0035만)
    ctx.rotate(bnoise(tick, 61) * 0.0035);

    if (shape === 'glass') {
      // ---- glass: 은은한 반투명 유리 알약 (rgba(255,255,255,0.22) + 얇은 1.5px 흰 유리 테두리 + 소프트 드롭섀도우) ----
      const rad = Math.min(h / 2, nLines >= 3 ? fs * 1.1 : h / 2);
      ctx.save();
      ctx.shadowColor = 'rgba(15,20,35,0.30)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
      rr(ctx, -w / 2, -h / 2, w, h, rad);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
      ctx.restore();
      ctx.save();
      rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.clip();
      const gg = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      gg.addColorStop(0, 'rgba(255,255,255,0.34)'); gg.addColorStop(0.45, 'rgba(255,255,255,0.06)'); gg.addColorStop(1, 'rgba(255,255,255,0.02)');
      ctx.fillStyle = gg; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      rr(ctx, -w / 2 + 0.75, -h / 2 + 0.75, w - 1.5, h - 1.5, Math.max(2, rad - 0.75));
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.80)'; ctx.stroke();
    } else if (shape === 'cinema') {
      // ---- cinema: 넷플릭스/픽사 포스터풍 다크 반투명 바 (rgba(15,20,32,0.62) · 얇은 라운드) ----
      const rad = Math.min(18, h * 0.24);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
      rr(ctx, -w / 2, -h / 2, w, h, rad);
      ctx.fillStyle = 'rgba(15,20,32,0.62)'; ctx.fill();
      ctx.restore();
      rr(ctx, -w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, Math.max(2, rad - 0.5));
      ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.stroke();
    } else if (shape === 'editorial') {
      // ---- editorial: 박스 없이 글씨 위·아래 얇은 샴페인 골드 헤어라인 2줄 (잡지 표지 감성) ----
      const textTop = -(nLines - 1) / 2 * lineH - fs * 0.58;
      const textBot = (nLines - 1) / 2 * lineH + fs * 0.58;
      const ly1 = textTop - Math.max(10, fs * 0.24), ly2 = textBot + Math.max(10, fs * 0.24);
      const lw = Math.min(w, Math.max(tw + 20, fs * 2.4));
      const drawRule = function (y) {
        const g = ctx.createLinearGradient(-lw / 2, 0, lw / 2, 0);
        g.addColorStop(0, 'rgba(231,201,138,0)'); g.addColorStop(0.12, 'rgba(231,201,138,0.95)');
        g.addColorStop(0.5, '#F3DFAE'); g.addColorStop(0.88, 'rgba(231,201,138,0.95)'); g.addColorStop(1, 'rgba(231,201,138,0)');
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.5;
        ctx.lineWidth = Math.max(1.6, fs * 0.038); ctx.strokeStyle = g; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-lw / 2, y); ctx.lineTo(lw / 2, y); ctx.stroke();
        ctx.restore();
      };
      drawRule(ly1); drawRule(ly2);
    } else if (shape === 'neon') {
      // ---- neon: 밤하늘에 둥실 번지는 따뜻한 골드/핑크 소프트 글로우 ----
      ctx.save();
      ctx.font = fontStr(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) {
        ctx.shadowColor = pass === 0 ? 'rgba(255,150,90,0.95)' : 'rgba(255,120,175,0.90)';
        ctx.shadowBlur = pass === 0 ? Math.max(14, fs * 0.42) : Math.max(24, fs * 0.70);
        ctx.shadowOffsetY = 0;
        ctx.lineWidth = Math.max(2.4, fs * 0.09); ctx.strokeStyle = pass === 0 ? 'rgba(255,206,140,0.85)' : 'rgba(255,150,190,0.65)';
        for (let i = 0; i < nLines; i++) ctx.strokeText(lines[i], 0, (i - (nLines - 1) / 2) * lineH + fs * 0.045);
      }
      ctx.restore();
    } else if (shape === 'sunset') {
      // ---- sunset: 부드러운 노을 코랄→골드 반투명 그라데이션 바 ----
      const rad = Math.min(h / 2, 30);
      ctx.save();
      ctx.shadowColor = 'rgba(90,30,20,0.30)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
      rr(ctx, -w / 2, -h / 2, w, h, rad);
      const sg = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
      sg.addColorStop(0, 'rgba(255,120,105,0.80)'); sg.addColorStop(0.52, 'rgba(255,160,105,0.78)'); sg.addColorStop(1, 'rgba(255,204,120,0.80)');
      ctx.fillStyle = sg; ctx.fill();
      ctx.restore();
      ctx.save();
      rr(ctx, -w / 2, -h / 2, w, h, rad); ctx.clip();
      const hl = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      hl.addColorStop(0, 'rgba(255,255,255,0.30)'); hl.addColorStop(0.42, 'rgba(255,255,255,0.05)'); hl.addColorStop(1, 'rgba(120,30,20,0.10)');
      ctx.fillStyle = hl; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.restore();
      rr(ctx, -w / 2 + 0.75, -h / 2 + 0.75, w - 1.5, h - 1.5, Math.max(2, rad - 0.75));
      ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,240,220,0.60)'; ctx.stroke();
    }
    // none = 테두리·배경 없이 글씨만 깔끔 투명

    ctx.font = fontStr(fs);
    for (let i = 0; i < nLines; i++) {
      paintCardText(ctx, lines[i], 0, (i - (nLines - 1) / 2) * lineH + fs * 0.045, fs, ink, shape);
    }
    ctx.restore();
  }

  // 지금 tick에서 어느 포즈인지 (자동 순환 / 고른 포즈 고정 / 영상 녹화 순환)
  // 포즈 전환 간격: 한 포즈당 약 1.8초(22프레임, 꽃받침/4시점 첫 포즈는 24프레임 = 2.0초)
  //   → 7초 영상에 3~4개 포즈가 여유롭게 보인다 (미리보기·WebM 공통)
  const POSE_DWELL_FRAMES = 22;
  function holdFrames(p) { return POSE_DWELL_FRAMES + (p.hold >= 7 ? 2 : 0); }
  function poseForTick(tick) {
    const list = POSES[state.mascot];
    let seq, tt;
    if (state.rec && state.rec.active) {
      seq = state.rec.seq; tt = Math.max(0, tick - state.rec.startTick);
    } else if (state.auto) {
      if (AUTO_SEQ[state.mascot]) {
        // 로지(12포즈 + 댄스 2동작 · 첫 칸 02_SEBAE 세배) 와 4시점 캐릭터(님보·쉴로·루모 + 세배·인사) · 공룡(렉스는 댄스까지 6포즈)은 목록 순서대로
        seq = autoSeqOf(state.mascot, list, tick);   // 💃 아직 안 받은 lazy 댄스 포즈는 빼고 돈다 — 받으면 다음 틱부터 합류 (빈 캐릭터 프레임 0)
      } else {
        seq = THEMES[state.theme].poses.filter(function (i) { return i < list.length; });
      }
      if (!seq.length) seq = list.map(function (_, i) { return i; });
      tt = tick;
    } else {
      const idx = clamp(state.poseIdx, 0, list.length - 1);
      return { idx: idx, pose: list[idx], off: tick, frozen: true };
    }
    let cycle = 0;
    for (let i = 0; i < seq.length; i++) cycle += holdFrames(list[seq[i]]);
    const ct = ((tt % cycle) + cycle) % cycle;
    let acc = 0;
    for (let i = 0; i < seq.length; i++) {
      const h = holdFrames(list[seq[i]]);
      if (ct < acc + h) return { idx: seq[i], pose: list[seq[i]], off: ct - acc, frozen: false };
      acc += h;
    }
    return { idx: seq[0], pose: list[seq[0]], off: 0, frozen: false };
  }

  function drawMascot(ctx, tick, wig) {
    const sel = poseForTick(tick);
    const pose = sel.pose;
    const img = poseImg(state.mascot, pose.code);
    const DRAW = MASCOT_GEO.draw, K = DRAW / 440;
    const ch = state.char, sc = ch.scale, flip = ch.flip, crot = ch.rot || 0;
    const mx = MASCOT_GEO.mx + ch.ox, groundY = MASCOT_GEO.groundY + ch.oy - autoLiftCharNow();
    const bob = Math.sin(tick * 0.46 + 0.4);
    let hop = -(0.35 + Math.abs(bob)) * pose.hop * (sel.frozen ? 0.5 : 1);
    let sway = bob * pose.sway * (Math.PI / 180);
    if (wig && wig.kind === 'mascot') {
      // 20261231bw: 선택·톡·드래그 끝에만 — 약 0.5초(6틱) 가볍게 한 번 올라갔다 내려오며 살짝 기울었다 돌아온다
      const env = Math.sin(Math.PI * wig.u);
      hop -= env * 16;
      sway += Math.sin(Math.PI * 2 * wig.u) * 0.085;
    }
    const bx = bnoise(tick, 31) * 1.1, by = bnoise(tick, 37) * 1.1, br = bnoise(tick, 41) * 0.005;

    groundShadow(ctx, mx + 6, groundY + 10, Math.max(40, 146 * sc - (-hop) * 0.85), Math.max(14, 26 * sc));

    ctx.save();
    ctx.translate(mx + bx, groundY + hop + by);
    ctx.rotate(crot);              // 캐릭터 회전 (↺/↻ ±10° — 발꿈치 기준 · 뒤집어도 화면 기준으로 한 방향)
    ctx.rotate(sway + br);
    ctx.scale(flip * sc, sc);
    if (img) {
      const b = pose.bbox;
      ctx.drawImage(img, -((b[0] + b[2]) / 2) * K, -b[3] * K, DRAW, DRAW);
    }
    ctx.restore();

    const bh = (pose.bbox[3] - pose.bbox[1]) * K * sc;
    const halfW0 = Math.max(90, ((pose.bbox[2] - pose.bbox[0]) / 2) * K * sc);
    // 회전 후 화면에서 차지하는 사각형(AABB) — 말풍선·히트 판정·이름표·꼬리표가 회전한 캐릭터를 감싸도록
    const cs = Math.cos(crot), sn = Math.sin(crot);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    const corners = [[-halfW0, -bh], [halfW0, -bh], [halfW0, 0], [-halfW0, 0]];
    for (let i = 0; i < corners.length; i++) {
      const rx = corners[i][0] * cs - corners[i][1] * sn;
      const ry = corners[i][0] * sn + corners[i][1] * cs;
      if (rx < minX) minX = rx; if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry; if (ry > maxY) maxY = ry;
    }
    return {
      pose: pose, idx: sel.idx, off: sel.off, frozen: sel.frozen,
      mx: mx, cx: mx, groundY: groundY, topY: groundY + hop + minY, hop: hop,
      staticTopY: groundY + minY, staticBottomY: Math.max(groundY + maxY, groundY + 12),
      halfW: Math.max(90, Math.max(-minX, maxX)), bottomY: Math.max(groundY + hop + maxY, groundY + 12), tick: tick,
      shadowBottom: groundY + 10 + Math.max(14, 26 * sc), rot: crot,
    };
  }

  // ============================================================
  // 🐾 4-D. 2026-12-29 ai — 왼쪽 친구 (투샷 모드) — 오른쪽 drawMascot 과 같은 스프라이트·같은 지면, 완전 별개 상태
  //   · state.leftChar { key, scale, flip, ox, oy, rotSteps } — 오른쪽 캐릭터(state.mascot·state.char)와 독립
  //   · 모든 탭 66마리(20261229al) + 포즈팩을 그대로 — 추가 이미지 0KB (기존 스프라이트·lazy loader 재사용)
  //   · 왼쪽 친구의 액자(동그라미·네모 테두리)는 0px — 투명 누끼 그대로 배경 위에 선다
  // ============================================================
  let lastLeft = null;
  function poseForTickLeft(tick) {
    const key = state.leftChar.key;
    const list = POSES[key] || POSES.hongmi;
    let seq = AUTO_SEQ[key];
    if (seq && seq.length) seq = autoSeqOf(key, list, tick);   // 💃 왼쪽 친구도 아직 안 받은 lazy 댄스 포즈는 빼고 돈다
    else seq = (((THEMES[state.theme] && THEMES[state.theme].poses) || []).filter(function (i) { return i < list.length; }));
    if (!seq.length) seq = list.map(function (_, i) { return i; });
    let cycle = 0;
    for (let i = 0; i < seq.length; i++) cycle += holdFrames(list[seq[i]]);
    const ct = ((tick % cycle) + cycle) % cycle;
    let acc = 0;
    for (let i = 0; i < seq.length; i++) {
      const h = holdFrames(list[seq[i]]);
      if (ct < acc + h) return { idx: seq[i], pose: list[seq[i]], off: ct - acc, frozen: false };
      acc += h;
    }
    return { idx: seq[0], pose: list[seq[0]], off: 0, frozen: false };
  }
  function drawLeftChar(ctx, tick, wig) {
    if (state.leftMode !== 'char') { lastLeft = null; return null; }
    const L = state.leftChar;
    const sel = poseForTickLeft(tick);
    const pose = sel.pose;
    const img = poseImg(L.key, pose.code);
    const DRAW = LEFT_GEO.draw, K = DRAW / 440;
    const sc = L.scale, flip = L.flip, crot = L.rot || 0;
    const mx = LEFT_GEO.mx + L.ox, groundY = LEFT_GEO.groundY + L.oy - autoLiftFrameNow();
    const bob = Math.sin(tick * 0.44 + 1.9);      // 오른쪽 친구와 살짝 다른 박자
    let hop = -(0.35 + Math.abs(bob)) * pose.hop * 0.5;
    let sway = bob * pose.sway * (Math.PI / 180);
    if (wig && wig.kind === 'left') {
      const env = Math.sin(Math.PI * wig.u);
      hop -= env * 14;
      sway += Math.sin(Math.PI * 2 * wig.u) * 0.075;
    }
    const bx = bnoise(tick, 151) * 1.1, by = bnoise(tick, 157) * 1.1, br = bnoise(tick, 163) * 0.005;

    groundShadow(ctx, mx + 6, groundY + 10, Math.max(40, 146 * sc), Math.max(14, 26 * sc));

    ctx.save();
    ctx.translate(mx + bx, groundY + hop + by);
    ctx.rotate(crot);
    ctx.rotate(sway + br);
    ctx.scale(flip * sc, sc);
    if (img) {
      const b = pose.bbox;
      ctx.drawImage(img, -((b[0] + b[2]) / 2) * K, -b[3] * K, DRAW, DRAW);
    }
    ctx.restore();

    const bh = (pose.bbox[3] - pose.bbox[1]) * K * sc;
    const halfW0 = Math.max(90, ((pose.bbox[2] - pose.bbox[0]) / 2) * K * sc);
    const cs = Math.cos(crot), sn = Math.sin(crot);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    const corners = [[-halfW0, -bh], [halfW0, -bh], [halfW0, 0], [-halfW0, 0]];
    for (let i = 0; i < corners.length; i++) {
      const rx = corners[i][0] * cs - corners[i][1] * sn;
      const ry = corners[i][0] * sn + corners[i][1] * cs;
      if (rx < minX) minX = rx; if (rx > maxX) maxX = rx;
      if (ry < minY) minY = ry; if (ry > maxY) maxY = ry;
    }
    lastLeft = {
      key: L.key, pose: pose, idx: sel.idx, off: sel.off, frozen: sel.frozen,
      mx: mx, cx: mx, groundY: groundY, topY: groundY + hop + minY, hop: hop,
      staticTopY: groundY + minY, staticBottomY: Math.max(groundY + maxY, groundY + 12),
      halfW: Math.max(90, Math.max(-minX, maxX)), bottomY: Math.max(groundY + hop + maxY, groundY + 12), tick: tick,
      shadowBottom: groundY + 10 + Math.max(14, 26 * sc), rot: crot, flipped: flip === -1,
    };
    return lastLeft;
  }
  // 왼쪽 친구 만화 말풍선 — 사진 이름표(photoTag) 엔진 100% 재사용 (둥근/구름/외침 3종 + ↺/↻ 회전 + 자유 드래그)
  //   · 앵커 중심 = 왼쪽 친구 몸 아래(groundY - 232 = 사진 액자 중심 높이) · 말풍선 자리 = 앵커 왼쪽 아래(발밑 왼쪽)
  //   · 긴 대사(최대 4줄·60자)도 카드 왼쪽 밖으로 잘리지 않게 이름표 가로 오프셋은 액자 모양(torn)의 -0.30 → -0.16 으로 당겨 왼쪽 친구 아래 가운데에 앉힌다
  function drawLeftBubble(ctx, tick, lc, stamp) {
    if (!lc) return;
    const size = FRAME_GEO.size;
    const tag = frameShapeLayout('torn', size).tag;
    const ltag = { x: -size * 0.16, y: tag.y, rot: tag.rot };
    drawPhotoTagBubble(ctx, {
      cx: lc.cx, cy: lc.groundY - LEFT_GEO.bubbleUp, rot: 0, size: size, tag: ltag,
      name: state.name, nameHint: !!(lc && !String(state.name || '').trim() && !stamp), tick: tick,
    });
  }

  let lastBubble = null;
  let bubblePick = -1;     // 2026-12-29: 말풍선 옆자리 후보 중 직전에 고른 index (좌↔우 떨림 방지)
  let lastBubbleCands = null;
  let bubbleAboveMode = true;   // 2026-12-29: 말풍선이 지금 '머리 위' 자리인지 (경계 히스테리시스용)
  let lastPhotoTag = null; // 사진 왼쪽 아래 이름표 스티커 터치 영역 (스테이지 좌표 · 줌/팬 전)
  let lastView = { zoom: 1, panX: 0, panY: 0 }; // renderScene 이 그린 줌/팬 (터치 → 화면 좌표 환산용)
  const BUBBLE_ROT = -0.035;
  // 🗨️ 2026-12-29 ah: 말풍선 모양 3종 + 회전 (±10° 걸음) — 캐릭터 말풍선 · 사진(주인공) 만화 말풍선 공통
  //   · round(기본) = 동그란이 타원 + 부드러운 곡선 꼬리 · cloud = 몽글 구름(생각 풍선 + 점 3개) · shout = 반짝 외침(뾰족 별 모양)
  //   · 순수 Canvas2D 벡터(0KB) · 미리보기·사진 출력·영상 저장 100% 동일
  const BUBBLE_SHAPES = ['round', 'cloud', 'shout'];
  const BUBBLE_ROT_STEP = Math.PI / 18;   // ±10°
  const BUBBLE_ROT_STEPS_MAX = 4;         // ±40°
  function resolveBubbleShape(v) { return BUBBLE_SHAPES.indexOf(v) >= 0 ? v : 'round'; }
  function bubbleRotNow() { return BUBBLE_ROT + (state.bubbleRotSteps || 0) * BUBBLE_ROT_STEP; }
  function photoTagRotNow() { return (state.photoTagRotSteps || 0) * BUBBLE_ROT_STEP; }
  function bubbleTailExt(shape) { return shape === 'cloud' ? 36 : (shape === 'shout' ? 22 : 18); }
  // 몽글 구름 경로 (로컬 중심 0,0 · w×h) — 타원 + 가장자리 원들을 한 경로에 (nonzero 합집합)
  function cloudBubblePath(ctx, w, h) {
    const rb = Math.max(9, h * 0.30);
    const rx = Math.max(8, w / 2 - rb * 0.55), ry = Math.max(8, h / 2 - rb * 0.42);
    ctx.beginPath();
    ctx.moveTo(rx, 0); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    const nT = Math.max(3, Math.round(w / (rb * 2.0)));
    for (let i = 0; i <= nT; i++) {
      const u = i / nT, x = -rx * 0.86 + 2 * rx * 0.86 * u;
      const r = rb * (i % 2 ? 0.78 : 0.98);
      ctx.moveTo(x + r, -ry * 0.58); ctx.arc(x, -ry * 0.58, r, 0, Math.PI * 2);
    }
    for (let i = 0; i <= nT; i++) {
      const u = i / nT, x = -rx * 0.86 + 2 * rx * 0.86 * u;
      const r = rb * (i % 2 ? 0.98 : 0.78);
      ctx.moveTo(x + r, ry * 0.58); ctx.arc(x, ry * 0.58, r, 0, Math.PI * 2);
    }
    ctx.moveTo(rx * 0.9 + rb * 0.82, 0); ctx.arc(rx * 0.9, 0, rb * 0.82, 0, Math.PI * 2);
    ctx.moveTo(-rx * 0.9 + rb * 0.82, 0); ctx.arc(-rx * 0.9, 0, rb * 0.82, 0, Math.PI * 2);
    ctx.closePath();
  }
  // 생각 풍선 꼬리 점 3개 (말풍선 아래 → 캐릭터 쪽으로 작아지며)
  function cloudTailDots(w, h, tailC) {
    const x = clamp(tailC, -w * 0.30, w * 0.30);
    const dir = tailC < 0 ? -1 : 1;
    const e = bubbleTailExt('cloud');
    return [
      { x: x, y: h / 2 + e * 0.20, r: Math.max(6, e * 0.215) },
      { x: x + dir * 3, y: h / 2 + e * 0.58, r: Math.max(4, e * 0.15) },
      { x: x + dir * 6, y: h / 2 + e * 0.88, r: Math.max(2.6, e * 0.095) },
    ];
  }
  // 반짝 외침 경로 — 뾰족 별 모양 (로컬 중심 0,0 · w×h)
  function shoutBubblePath(ctx, w, h, seed) {
    const n = Math.max(9, Math.min(14, Math.round(w / 30)));
    const rx = w / 2, ry = h / 2;
    const rnd = mulberry32((seed || 811) * 7 + 13);
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / n;
      const out = (i % 2 === 0);
      const jx = out ? 1.07 + rnd() * 0.05 : 0.86 + rnd() * 0.03;
      const jy = out ? 1.10 + rnd() * 0.05 : 0.85 + rnd() * 0.03;
      const px = Math.cos(a) * rx * jx, py = Math.sin(a) * ry * jy;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  // 캐릭터 말풍선 꼬리 (로컬) — round: 부드러운 곡선 꼬리 · shout: 뾰족 삼각 꼬리
  //   · 20261229ao: 몸통(타원·별 = 시계 방향)과 **같은 감김 방향(시계)** 으로 그린다.
  //     반대 방향이면 nonzero 합집합에서 겹침(꼬리 밑변 ∩ 몸통)이 뚫려 꼬리 밑변·몸통 테두리 stroke 가 비쳐 이음새 선이 보인다
  //     → 같은 방향이면 "두꺼운 stroke → fill 한 번" 만으로 몸통+꼬리가 이음새 0px 인 한 덩어리로 채워진다
  function charBubbleTailPath(ctx, shape, w, h, tailC, TAIL) {
    const rx = w / 2, ry = h / 2;
    const x = clamp(tailC, -rx * 0.74, rx * 0.74);
    const bw = Math.max(13, Math.min(26, w * 0.07));
    const ax = x - bw, bx = x + bw;
    const tipX = x - (shape === 'round' ? Math.max(2, bw * 0.16) : 0), tipY = ry + TAIL;
    if (shape === 'round') {
      const yb = ry * Math.sqrt(Math.max(0.12, 1 - (x / rx) * (x / rx))) - Math.max(2, ry * 0.12);
      ctx.moveTo(bx, yb);
      ctx.quadraticCurveTo(bx + (tipX - bx) * 0.34, yb + (tipY - yb) * 0.40, tipX, tipY);
      ctx.quadraticCurveTo(ax + (tipX - ax) * 0.30, yb + (tipY - yb) * 0.60, ax, yb);
      ctx.closePath();
    } else {
      const yb = ry * 0.84;
      ctx.moveTo(bx, yb);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(ax, yb);
      ctx.closePath();
    }
  }
  // 작은 반짝 별 (반짝 외침 장식 · 4광선) — 순수 벡터
  function drawBubbleSparkle(ctx, x, y, R, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rr2 = (i % 2 === 0) ? R : R * 0.30;
      const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function bubbleText(m) {
    const cb = (state.customBubble || '').trim();
    return cb ? cb : sayOf(m.pose);
  }
  function drawBubble(ctx, tick, m) {
    if (!m) { lastBubble = null; return; }
    const text = bubbleText(m);
    ctx.save();
    let fs = 34 * (state.bubbleScale || 1);
    const bubbleFam = cuteFontCss(state.bubbleFont, FONT_TEXT);
    const bubbleFont = function (s) { return '800 ' + s + 'px ' + bubbleFam; };
    ctx.font = bubbleFont(fs);
    let tw = ctx.measureText(text).width;
    const maxTW = STAGE_W - 28 - 54; // 말풍선이 스테이지 밖으로 나가지 않게 긴 글씨는 줄여서
    if (tw > maxTW) {
      fs = Math.max(18, Math.floor(fs * maxTW / tw));
      ctx.font = bubbleFont(fs);
      tw = ctx.measureText(text).width;
    }
    const bshape = resolveBubbleShape(state.bubbleShape);
    const brot = bubbleRotNow();
    // 반짝 외침은 뾰족 별이라 글씨 좌우 여백을 살짝 더 (글씨가 뾰족 끝에 물리지 않게)
    const w = Math.round(tw + 54 + (bshape === 'shout' ? Math.round(fs * 0.62) : 0)), h = Math.round(fs * 1.94);
    const pop = (!m.frozen && m.off === 0) ? 0.88 : 1;
    // 꼬리 길이 — 모양별 (cloud 생각 점 3개 · shout 뾰족 꼬리 · round 18)
    const TAIL = bubbleTailExt(bshape);
    const bxMin = w / 2 + 14, bxMax = STAGE_W - w / 2 - 14;
    const above = m.topY - h / 2 - TAIL - 6;
    // 2026-12-29: 자리 결정은 점프(hop)를 뺀 정적 머리 꼭대기 기준 — 포즈가 폴짝거릴 때 말풍선 자리가 위↔옆으로 튀지 않게
    const mTopStatic = (m.staticTopY != null) ? m.staticTopY : (m.topY - (m.hop || 0));
    const mBottomStatic = (m.staticBottomY != null) ? m.staticBottomY : m.bottomY;
    const aboveStatic = mTopStatic - h / 2 - TAIL - 6;
    const cTop = { side: 'center', bx: clamp(m.cx - 2, bxMin, bxMax), by: 150, tailC: -25 };
    let bx = cTop.bx, by = cTop.by, tailC = -25, side = 'center';
    // 리본 '제자리' 영역 (드래그 위치 무관) — 머리 위 자리가 리본에 닿는지 먼저 확인 (3줄처럼 리본이 두꺼울 때)
    const rbNow = lastRL;
    const rbHome0 = rbNow ? { x0: STAGE_W / 2 - rbNow.w / 2, x1: STAGE_W / 2 + rbNow.w / 2, y0: rbNow.baseY - rbNow.h / 2, y1: rbNow.baseY + rbNow.h / 2 } : null;
    const bHalf0 = (h / 2) * Math.abs(Math.cos(brot)) + (w / 2) * Math.abs(Math.sin(brot));
    const aboveMinY = bHalf0 + 10;   // 머리 위 자리: 말풍선 윗변이 캔버스 안(위 여백 10px)에 들어오면 그 자리를 우선한다 (캐릭터가 커져도 말풍선이 바닥으로 떨어지지 않게)
    const aboveHitsRib = !!(rbHome0 && cTop.bx + w / 2 > rbHome0.x0 && cTop.bx - w / 2 < rbHome0.x1 && (aboveStatic + bHalf0) > rbHome0.y0 && (aboveStatic - bHalf0) < rbHome0.y1);
    // 머리 위 ↔ 옆자리 전환은 히스테리시스(위로 갈 땐 4px 여유, 아래로 내려갈 땐 14px 모자랄 때) — 크기 경계에서 떨지 않게
    const aboveOK = aboveStatic >= (aboveMinY + (bubbleAboveMode ? -14 : 4)) && !aboveHitsRib;
    bubbleAboveMode = aboveOK;
    if (aboveOK) {
      by = Math.max(above, aboveMinY); // 기본: 캐릭터 머리 바로 위 — 꼬리 끝이 머리를 살짝 가리킨다 (점프해도 카드 위 여백 10px 밖으로는 안 나감)
    } else if (aboveStatic >= aboveMinY && aboveHitsRib && (rbHome0.y1 + bHalf0 + 4) <= (mTopStatic + 80)) {
      // 리본(3줄 등)이 두꺼워 머리 위 자리에 닿으면 → 리본 바로 아래·머리 위에 딱 맞춰 앉힌다 (리본을 가리지 않고, 캐릭터 얼굴·손도 안 가림)
      by = rbHome0.y1 + bHalf0 + 4;
    } else {
      // v2026-12-29: 캐릭터가 커서(＋·핀치) 머리 위 여백이 사라지면 예전엔 y=150 으로 내려붙어 얼굴·턱·손을 덮었다
      //   → 얼굴·손·소품을 가리지 않게 캐릭터 옆 빈 공간으로 비켜 놓는다 (액자와 겹침이 적은 쪽 선택 · 꼬리는 캐릭터 쪽 끝으로)
      //   ⚠ 리본을 끌어도 말풍선은 따라가지 않는다(실폰 버그) — 겹침은 오직 리본 '제자리'(ribbonBaseY) 기준으로만 피한다
      const GAP = 10;
      let frameRect;
      if (state.leftMode === 'char' && lastLeft) {
        // 🐾 2026-12-29 ai: 투샷 모드 — 안 보이는 사진 틀 대신 왼쪽 친구 상자를 장애물로 (오른쪽 친구 말풍선이 왼쪽 친구를 덜 가리게)
        frameRect = { x0: lastLeft.cx - lastLeft.halfW, x1: lastLeft.cx + lastLeft.halfW, y0: lastLeft.staticTopY, y1: lastLeft.bottomY };
      } else {
        const fg = frameGeomNow();
        const fc = Math.abs(Math.cos(fg.rot)), fs2 = Math.abs(Math.sin(fg.rot));
        const fhw = (fg.halfW || fg.size / 2) * fc + (fg.halfH || fg.size / 2) * fs2;
        const fhh = (fg.halfW || fg.size / 2) * fs2 + (fg.halfH || fg.size / 2) * fc;
        frameRect = { x0: fg.cx - fhw, x1: fg.cx + fhw, y0: fg.cy - fhh, y1: fg.cy + fhh };
      }
      const EDGE_PAD = 8;
      const bsin = Math.abs(Math.sin(brot)), bcos = Math.cos(brot);
      const halfBH = (h / 2) * bcos + (w / 2) * bsin;
      const loBy = EDGE_PAD + halfBH;
      // 2026-12-29 P1-2: 하단 도크 리본이 있으면 말풍선은 리본 윗변 - 10 위로만 (꼬리 끝까지) — 후보들이 리본 위에 앉도록 천장을 먼저 잡는다
      const rTopB = bubbleRibbonTop();
      const ceilBy = rTopB != null ? (rTopB - 10 - halfBH - TAIL) : Infinity;
      const hiBy = Math.min(STAGE_H - EDGE_PAD - halfBH - TAIL, ceilBy);
      const clampBy = function (y) { const v = clamp(y, loBy, Math.max(loBy, hiBy)); return v > hiBy ? hiBy : v; };
      // 리본 '제자리' 영역 (드래그 위치 무관) — 기본 자리에서 리본이 차지하는 y 구간만 피한다
      const rb = lastRL;
      const ribHomeRect = rb ? { x0: STAGE_W / 2 - rb.w / 2, x1: STAGE_W / 2 + rb.w / 2, y0: rb.baseY - rb.h / 2, y1: rb.baseY + rb.h / 2 } : null;
      const yAfterRib = clampBy((ribHomeRect ? ribHomeRect.y1 + 8 : EDGE_PAD) + halfBH);
      // 캐릭터 머리 높이 옆 — 말풍선 윗변을 머리 꼭대기 근처에 맞춘다
      const yAtHead = clampBy(Math.max(m.topY + halfBH + 4, yAfterRib));
      // 사진 프레임 아래(프레임 하단 + 8px) — 사이 여백이 모자라 프레임을 덮게 될 때의 깔끔한 대안
      const yBelowFrame = clampBy(frameRect.y1 + 8 + halfBH);
      const leftX = clamp(m.cx - m.halfW - GAP - w / 2, bxMin, bxMax);
      const rightX = clamp(m.cx + m.halfW + GAP + w / 2, bxMin, bxMax);
      const cands = [
        { side: 'left',  bx: leftX,  by: yAtHead,     tailC: w / 2 - 42 },
        { side: 'right', bx: rightX, by: yAtHead,     tailC: -(w / 2 - 42) },
        { side: 'left',  bx: leftX,  by: yBelowFrame, tailC: w / 2 - 42 },
        { side: 'right', bx: rightX, by: yBelowFrame, tailC: -(w / 2 - 42) },
        { side: 'center', bx: clamp(m.cx - 2, bxMin, bxMax), by: yAfterRib, tailC: -25 },
        cTop,
      ];
      const mRect = { x0: m.cx - m.halfW, x1: m.cx + m.halfW, y0: mTopStatic - 4, y1: mBottomStatic };
      const ovArea = function (r, o) {
        const ox = Math.min(r.x1, o.x1) - Math.max(r.x0, o.x0);
        const oy = Math.min(r.y1, o.y1) - Math.max(r.y0, o.y0);
        return (ox > 0 && oy > 0) ? ox * oy : 0;
      };
      // 2026-12-29: 사진(주인공) 만화 말풍선 글씨 상자 — 말풍선이 글씨를 덮지 않도록 후보 점수에 넣는다
      const ptRect = lastPhotoTag ? { x0: lastPhotoTag.x, y0: lastPhotoTag.y, x1: lastPhotoTag.x + lastPhotoTag.w, y1: lastPhotoTag.y + lastPhotoTag.h } : null;
      // cTop(y=150)은 예전 기본 자리 — 점수 경쟁에서 빼고(얼굴·손을 덮기 쉬움) 진짜 대안이 없을 때만 쓴다
      let best = cands[0], bestScore = Infinity, bestIdx = -1;
      for (let i = 0; i < cands.length - 1; i++) {
        const c = cands[i];
        // 회전한 말풍선 + 꼬리까지 포함한 실제 차지 영역으로 겹침을 잰다
        const r = { x0: c.bx - w / 2, x1: c.bx + w / 2, y0: c.by - halfBH, y1: c.by + halfBH + TAIL };
        const raw = ovArea(r, mRect) * 1000
          + (ribHomeRect ? ovArea(r, ribHomeRect) * 20 : 0)
          + (ptRect ? ovArea(r, ptRect) * 2000 : 0)   // 글씨(사진 말풍선) 위에 말풍선 글씨가 겹치는 건 캐릭터 몸을 가리는 것보다 나쁘다 — 무게 2배
          + ovArea(r, frameRect) * 4;
        // 직전에 고른 후보에 6% 우대 — 프레임 흔들림(±1px)에 좌↔우가 떨지 않게
        const score = (i === bubblePick) ? raw * 0.94 : raw;
        if (score < bestScore - 1) { bestScore = score; best = c; bestIdx = i; }
      }
      bubblePick = bestIdx;
      lastBubbleCands = cands.map(function (c, i) { return { i: i, side: c.side, bx: Math.round(c.bx), by: Math.round(c.by) }; }).concat([{ i: 'pick', pick: bestIdx, mTopStatic: Math.round(mTopStatic), hop: Math.round(m.hop || 0), bottomY: Math.round(m.bottomY), ptBottom: lastPhotoTag ? Math.round(lastPhotoTag.y + lastPhotoTag.h) : null }]);
      bx = best.bx; by = best.by; tailC = best.tailC; side = best.side;
    }
    // 말풍선 단독 이동 — 리본을 어디로 끌든 말풍선은 캐릭터 기준 제자리에 (끌었을 때만 옮겨짐)
    const pb = clampBubbleTo(bx, by, w, h, TAIL);
    bx = pb.cx; by = pb.cy;
    ctx.translate(bx + bnoise(tick, 71) * 0.9, by + bnoise(tick, 73) * 0.9);
    ctx.rotate(brot + bnoise(tick, 79) * 0.008);
    ctx.scale(pop, pop);
    // ---- 모양별 말풍선 (2026-12-29 ah) — 흰 종이 채움 #FFFDF8 + 따뜻한 테두리 · 얇은 그림자 ----
    const bFill = '#FFFDF8', bLine = 'rgba(190,168,140,0.9)', bLW = 2.2;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (bshape === 'cloud') {
      const dots = cloudTailDots(w, h, tailC);
      // 그림자 + 채움 (구름 합집합 + 점 3개)
      ctx.save();
      ctx.shadowColor = 'rgba(60,35,15,0.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
      cloudBubblePath(ctx, w, h); ctx.fillStyle = bFill; ctx.fill();
      dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.restore();
      // 테두리: 합집합 바깥 윤곽만 (두꺼운 stroke 후 같은 경로를 흰색으로 덮어 안쪽 절반을 지운다)
      cloudBubblePath(ctx, w, h); ctx.lineWidth = bLW * 2; ctx.strokeStyle = bLine; ctx.stroke();
      dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.lineWidth = bLW * 2; ctx.strokeStyle = bLine; ctx.stroke(); });
      cloudBubblePath(ctx, w, h); ctx.fillStyle = bFill; ctx.fill();
      dots.forEach(function (d) { ctx.beginPath(); ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fillStyle = bFill; ctx.fill(); });
    } else {
      const bodyPath = function () {
        if (bshape === 'shout') { shoutBubblePath(ctx, w, h, 811); charBubbleTailPath(ctx, 'shout', w, h, tailC, TAIL); }
        else { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); charBubbleTailPath(ctx, 'round', w, h, tailC, TAIL); }
      };
      ctx.save();
      ctx.shadowColor = 'rgba(60,35,15,0.28)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 5;
      bodyPath(); ctx.fillStyle = bFill; ctx.fill();
      ctx.restore();
      bodyPath(); ctx.lineWidth = bLW * 2; ctx.strokeStyle = bLine; ctx.stroke();
      bodyPath(); ctx.fillStyle = bFill; ctx.fill();
      if (bshape === 'shout') {
        // 반짝 장식 — 말풍선 오른쪽 위·왼쪽 위에 작은 4광선 별 2개
        ctx.fillStyle = '#FFD98A';
        drawBubbleSparkle(ctx, w / 2 * 0.72, -h / 2 * 1.02, Math.max(5, fs * 0.20), 0.25);
        drawBubbleSparkle(ctx, -w / 2 * 0.80, -h / 2 * 0.86, Math.max(4, fs * 0.15), -0.15);
      }
    }
    ctx.font = bubbleFont(fs);
    // 말풍선 글자는 정중앙에 똑바로 — 글씨 색 스와치 5종(흰색은 어두운 외곽선 자동)
    const bInk = TEXT_COLORS.indexOf(state.bubbleColor) >= 0 ? state.bubbleColor : TEXT_COLORS[0];
    paintCardText(ctx, text, 0, -0.5, fs, bInk, 'bubble');
    ctx.restore();
    lastBubble = { x: bx, y: by, w: w, h: h, tail: TAIL, tailTipY: by + h / 2 + TAIL, topY: m.topY, text: text, fs: fs, rot: brot, custom: !!(state.customBubble || '').trim(), side: side, ox: state.bubbleOx, oy: state.bubbleOy, ink: bInk, shape: bshape };
  }

  // ============================================================
  // 4-A-0. 2026-12-29 P1-1: 다줄(2~3줄) 리본 자동 lift
  //   · 리본이 2~3줄로 커지면 기본 자리(사진 틀 + 캐릭터, 이름표 포함)를 그만큼 더 위로 올려 photoTag·캐릭터 이름표가 리본에 덮이지 않게 한다
  //   · 1줄(=LAYOUT_LIFT=74 황금 구도)·legacy 저장본·상단 도크('top')는 절대 건드리지 않는다 (autoLift = 0)
  //   · 사진 틀 윗변(테이프 끝 ~y95)이 카드 위로 잘리지 않는 선 AUTO_LIFT_MAX 에서 멈춘다
  // ============================================================
  let autoLiftFrame = 0, autoLiftChar = 0;   // 사진 틀 / 캐릭터 각각 — 이름표가 리본에 덮이지 않을 만큼만 따로 올린다 (캐릭터 머리는 덜 올라가 말풍선 자리가 안정적)
  let autoTagNudge = 0;                     // 사진 틀 lift 상한에 걸렸을 때 남는 몫 — 사진 말풍선(photoTag)만 프레임 안에서 살짝 위로(자동 비킴 · 0~30px)
  const AUTO_LIFT_FRAME_MAX = 74, AUTO_LIFT_CHAR_MAX = 70, AUTO_LIFT_GAP = 10, AUTO_TAG_NUDGE_MAX = 34;
  function autoLiftFrameNow() { return state.legacyLayout ? 0 : autoLiftFrame; }
  function autoLiftCharNow() { return state.legacyLayout ? 0 : autoLiftChar; }
  function autoTagNudgeNow() { return state.legacyLayout ? 0 : autoTagNudge; }
  function updateAutoLift(m) {
    const rl = lastRL;
    if (!rl || rl.nLines < 2 || state.legacyLayout || state.ribbonDock === 'top') {
      if (autoLiftFrame !== 0 || autoLiftChar !== 0 || autoTagNudge !== 0) { autoLiftFrame = 0; autoLiftChar = 0; autoTagNudge = 0; dirty = true; }
      return;
    }
    const limit = rl.inkTop - AUTO_LIFT_GAP;   // 이름표 아래변이 이 위로 오면 리본 글씨와 안 겹친다
    // ① 사진(주인공) 만화 말풍선 — 프레임 lift(상한 74: 카드 위로 테이프가 안 잘리는 선) + 남는 몫은 말풍선만 살짝 위로
    if (lastPhotoTag) {
      const rawBottom = (lastPhotoTag.y + lastPhotoTag.h) + autoTagNudge;   // 비킴(nudge)을 빼고 본 원래 아래변
      const needF = rawBottom - limit;
      const ideal = Math.max(0, autoLiftFrame + needF);
      const targetF = Math.min(ideal, AUTO_LIFT_FRAME_MAX);
      const targetN = clamp(ideal - AUTO_LIFT_FRAME_MAX, 0, AUTO_TAG_NUDGE_MAX);
      if (targetF > autoLiftFrame + 2 || targetF < autoLiftFrame - 12) { autoLiftFrame = targetF; dirty = true; }
      // 내릴 땐 여유가 8px 넘게 생겼을 때만 · 올릴 땐 0.5px 초과면 바로 — 리본 박스 윗변과 겹침 0 을 지키도록 촘촘히
      if (targetN > autoTagNudge + 0.5 || targetN < autoTagNudge - 8 || (targetN === 0 && autoTagNudge !== 0)) { autoTagNudge = targetN; dirty = true; }
    }
    // ② 캐릭터 발밑(그림자 포함) — 20261229ao 이름표 삭제: 이름표 대신 캐릭터 자체가 2~3줄 리본에 덮이지 않을 만큼만 올린다
    const mm = m || lastMascot;
    if (mm) {
      const needC = Math.max(mm.bottomY, mm.shadowBottom || 0) - limit;
      const totalC = clamp(autoLiftChar + needC, 0, AUTO_LIFT_CHAR_MAX);
      if (totalC > autoLiftChar + 2 || totalC < autoLiftChar - 12) { autoLiftChar = totalC; dirty = true; }
    }
  }

  // 한 장면 전체를 그린다 (스테이지 · PNG 내보내기 · 해시 검증 공용)
  // opts.stamp === true 일 때만(출력 PNG · 녹화 영상) 우하단에 작은 Oddling Club 꼬리표를 찍는다.
  // 미리보기 화면은 opts 없이 그려서 항상 깨끗하다.
  // 20261231bw: 배경 레이어만 그리는 공용 함수 (renderScene 본체 + 배경 썸네일 빌드용 디버그 훅)
  function paintSceneBg(ctx, tick, theme, bg, cbg) {
    ctx.fillStyle = (theme && theme.baseFill) || '#EADFCB'; ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    const zoom = 1.035 + 0.016 * Math.sin(tick * 0.017);
    const panX = 9 * Math.sin(tick * 0.021 + 1.3);
    const panY = 5 * Math.cos(tick * 0.015);
    lastView = { zoom: zoom, panX: panX, panY: panY };

    ctx.save();
    ctx.translate(STAGE_W / 2 + panX, STAGE_H / 2 + panY);
    ctx.scale(zoom, zoom);
    ctx.translate(-STAGE_W / 2, -STAGE_H / 2);

    if (cbg && cbg.width && cbg.height) {
      // 🖼️ 내 배경 — cover 비율로 960×720 캔버스 가득 (줌·팬에도 빈 가장자리 없게 32×24 여유). 미리보기·PNG·영상 공통
      ctx.save();
      ctx.translate(bnoise(tick, 11) * 0.8, bnoise(tick, 13) * 0.8);
      const cw = STAGE_W + 32, chh = STAGE_H + 24;
      const s = Math.max(cw / cbg.width, chh / cbg.height);
      const sw = cw / s, sh = chh / s;
      ctx.drawImage(cbg, (cbg.width - sw) / 2, (cbg.height - sh) / 2, sw, sh, -16, -12, cw, chh);
      ctx.restore();
    } else if (theme && theme.procedural === 'newyear') {
      // 🎆 2027 새해 — 외부 이미지 없이 캔버스 프로시저럴 렌더링 (0원)
      ctx.save();
      ctx.translate(bnoise(tick, 11) * 0.8, bnoise(tick, 13) * 0.8);
      drawNewYearBg(ctx, tick);
      ctx.restore();
    } else if (theme && theme.procedural === 'spring') {
      // 🌸 봄 벚꽃 피크닉 — 0원 프로시저럴 배경
      ctx.save();
      ctx.translate(bnoise(tick, 11) * 0.8, bnoise(tick, 13) * 0.8);
      drawSpringBg(ctx, tick);
      ctx.restore();
    } else if (theme && theme.procedural === 'winter') {
      // ❄️ 겨울 눈꽃 마을 — 0원 프로시저럴 배경
      ctx.save();
      ctx.translate(bnoise(tick, 11) * 0.8, bnoise(tick, 13) * 0.8);
      drawWinterBg(ctx, tick);
      ctx.restore();
    } else if (bg) {
      ctx.save();
      ctx.translate(STAGE_W / 2 + bnoise(tick, 11) * 1.0, STAGE_H / 2 + bnoise(tick, 13) * 1.0);
      ctx.rotate(bnoise(tick, 17) * 0.0018);
      ctx.translate(-STAGE_W / 2, -STAGE_H / 2);
      // 20261231bw: cover-fit 배경 — 4:3(1280×960) 기존 배경은 계산값 그대로(1280×960), 16:9(1280×720) 새 양모 무대는 좌우 크롭으로 비율 유지(늘리기 0)
      const bdw = STAGE_W + 32, bdh = STAGE_H + 24;
      const biw = bg.naturalWidth || bg.width || 1280, bih = bg.naturalHeight || bg.height || 960;
      const bsc = Math.max(bdw / biw, bdh / bih);
      const bsw = bdw / bsc, bsh = bdh / bsc;
      ctx.drawImage(bg, (biw - bsw) / 2, (bih - bsh) / 2, bsw, bsh, -16, -12, bdw, bdh);
      ctx.restore();
    }
    ctx.restore();
  }

  function renderScene(ctx, canvas, tick, opts) {
    if (!ctx) return null;
    ctx.setTransform(canvas.width / STAGE_W, 0, 0, canvas.height / STAGE_H, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    // 20261231bw: 미리보기(편집 캔버스)에서만 wiggle — 녹화·출력(opts.stamp/anim)은 wig 0 (영상은 지금처럼 신나게)
    const wig = (!opts || (!opts.stamp && !opts.anim)) ? wiggleAt(tick) : null;

    const theme = THEMES[state.theme];
    const bg = images.bg[state.theme];
    const cbg = (state.customBgOn && state.customBg) ? state.customBg : null;
    paintSceneBg(ctx, tick, theme, bg, cbg);

    // v2 버그 수정: 콘페티는 모두 리본·사진 액자·캐릭터 뒤(배경 쪽)로 — 얼굴·사진을 가리지 않는다
    drawConfetti(ctx, tick, theme, false);
    drawConfetti(ctx, tick, theme, true);

    // 2026-12-29: 리본 레이아웃을 먼저 확정 → 말풍선 클램프 · 다줄 자동 lift 가 같은 프레임에서 같은 수치를 쓴다
    ribbonLayout(ctx);
    const liftF = autoLiftFrameNow();   // 리본 2~3줄일 때 사진 틀을 추가로 올리는 값 (1줄 = 0 · LAYOUT_LIFT=74 그대로)
    lastPhotoTag = null;
    let lc = null;
    if (state.leftMode === 'char') {
      // 🐾 2026-12-29 ai: 투샷 모드 — 왼쪽 액자(동그라미·네모 테두리) 0px · 왼쪽 친구를 투명 누끼로 세우고 그 친구의 말풍선(photoTag 엔진)을 그린다
      lc = drawLeftChar(ctx, tick, wig);
      drawLeftBubble(ctx, tick, lc, !!(opts && opts.stamp));
    } else {
      lastLeft = null;   // 🐾 사진 모드에는 왼쪽 친구 없음 (투샷에서 돌아오면 이전 박스 남지 않게)
      drawFrame(ctx, {
        cx: FRAME_GEO.cx + state.frameOx + bnoise(tick, 23) * 1.0,
        cy: FRAME_GEO.cy + state.frameOy - liftF + bnoise(tick, 29) * 1.0,
        // 사진 틀 중심 기준 확대·축소 — 테이프·이름표 스티커·사진 내용물까지 함께 스케일 (미리보기·PNG·영상 공통)
        size: FRAME_GEO.size * (state.frameScale || 1),
        rot: FRAME_GEO.rot + (state.frameRot || 0) + bnoise(tick, 33) * 0.0035,
        shape: state.frameShape,
        seed: FRAME_GEO.seed, tick: tick, boilAmt: 1.15,
        theme: theme, photo: state.photo, transform: state.photoTr, name: state.photo ? state.name : '',
        nameHint: !!(state.photo && !String(state.name || '').trim() && !(opts && opts.stamp)),   // 2026-12-29: 빈 이름표 자리 점선 힌트(미리보기 전용 · 저장물에는 안 찍힘)
      });
    }

    const m = drawMascot(ctx, tick, wig);
    // v2026-12-29: 캐릭터(drawMascot) 뒤(맨 앞 레이어)에 말풍선 → 리본 순서로 그린다
    //   · 리본 문구가 캐릭터 머리·말풍선에 절대 가려지지 않는다(실폰 버그) · 말풍선은 리본의 드래그 위치를 따라가지 않는다
    //   · 20261229ao: 오른쪽 캐릭터 발밑 자동 이름표(로지·사막여우 등)는 그리지 않는다 — 하단 리본이 엽서처럼 깔끔
    drawBubble(ctx, tick, m);
    drawRibbon(ctx, tick, theme);
    if (!(opts && opts.stamp)) updateAutoLift(m);   // 미리보기에서만 — 다음 프레임에 맞춰 수렴(사진 출력·영상은 확정된 값 그대로)
    // ✨ 미니 스티커 8종 — 리본 위 맨 앞 레이어 (미리보기 · 사진 출력 · 영상 저장 · GIF 모두 같은 그림)
    //   · 분홍 점선 선택 테두리는 미리보기에서만 (출력 opts.stamp=true 에는 안 찍힌다)
    const stickerPreview = !(opts && opts.stamp);
    // 20261229ao: ✨ 스티커 스톱모션 까딱까딱 — 프리뷰와 영상 출력(opts.anim)에서만 · 정적 사진 출력(opts.stamp 만 있음)은 정지 그대로
    //   · 드래그 중이거나 선택(점선 핸들) 중인 스티커는 흔들림 0 으로 정위치 고정 → 조작감 100% 유지
    const stickerAnimOn = !(opts && opts.stamp) || !!(opts && opts.anim);
    for (let si = 0; si < state.stickers.length; si++) {
      const stk = state.stickers[si];
      const selNow = !!(stickerPreview && stickersOpen && stk.id === selectedStickerId);
      const holdNow = selNow || !!(drag && drag.target === 'sticker' && drag.sticker === stk);
      drawSticker(ctx, stk, tick, selNow, (stickerAnimOn && !holdNow) ? { idx: si } : null);
    }

    ctx.restore();

    drawGrain(ctx, canvas, tick);
    drawVignette(ctx, canvas, cbg ? { vignette: 'rgba(60,35,15,0.16)' } : theme);
    if (opts && opts.stamp) {
      // 꼬리표는 장면 변환(줌·팬)을 적용한 뒤의 실제 화면 좌표로 겹침을 검사한다 (20261229ao: 이름표 삭제 → 회피 상자 sr 없음)
      drawStamp(ctx, m, canvas, null, lc || lastLeft);
    }
    return m;
  }

  // ============================================================
  // 4-A. (20261229ao 삭제) 오른쪽 캐릭터 발밑 자동 이름표 스티커 — 프리뷰·출력(JPEG/MP4)·초기화·2마리 투샷·사진 모드 전부에서 그리지 않는다
  //   · 사진(주인공) 말풍선(photoTag)·왼쪽 친구 말풍선·캐릭터 말풍선·포즈/드래그/크기 조절은 100% 그대로
  // ============================================================

  // ============================================================
  // 4-B. 출력 전용 꼬리표 — 작고 은근한 크림 알약 스탬프 (🐾 oddlingclub.com/card)
  //   · 960×720 논리 좌표 기준 → 1920×1440 PNG 에서도 같은 비율로 작게 찍힌다.
  //   · 기본은 우하단. 캐릭터(발·그림자)가 그 자리를 밀고 내려오면 좌하단으로 비킨다.
  //     (좌하단에는 사진 액자 아래 여백이 있어 겹칠 일이 없다)
  // ============================================================
  const STAMP_TEXT = '🐾 oddlingclub.com/card';
  // 2026-12-29: 카톡 썸네일에서 글씨가 작아 보여 꼬리표 전체를 기존(11.5px·24h·pad10·margin8) 대비 1.25배로 확대
  const STAMP_FS = 14.4, STAMP_H = 30, STAMP_PADX = 12.5, STAMP_MARGIN = 10;
  let lastStamp = null, stampW = 0;
  function stampLayout(m, sr, ml) {
    if (!stampW) {
      const probe = document.createElement('canvas').getContext('2d');
      probe.font = '800 ' + STAMP_FS + 'px ' + FONT_TEXT;
      stampW = Math.ceil(probe.measureText(STAMP_TEXT).width + STAMP_PADX * 2);
    }
    const w = stampW, h = STAMP_H;
    const br = { x: STAGE_W - STAMP_MARGIN - w, y: STAGE_H - STAMP_MARGIN - h, w: w, h: h };
    const bl = { x: STAMP_MARGIN, y: STAGE_H - STAMP_MARGIN - h, w: w, h: h };
    const hitsMascot = function (r) {
      if (!m) return false;
      const x0 = m.cx - m.halfW - 4, x1 = m.cx + m.halfW + 4;
      const y0 = m.topY - 4, y1 = Math.max(m.bottomY, m.shadowBottom || 0) + 6;
      if (r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0) return true;
      // 🐾 2026-12-29 ai: 투샷 모드 왼쪽 친구가 아래로 내려오면 꼬리표도 피한다
      if (ml) {
        const lx0 = ml.cx - ml.halfW - 4, lx1 = ml.cx + ml.halfW + 4;
        const ly0 = ml.topY - 4, ly1 = Math.max(ml.bottomY, ml.shadowBottom || 0) + 6;
        if (r.x < lx1 && r.x + r.w > lx0 && r.y < ly1 && r.y + r.h > ly0) return true;
      }
      if (sr && r.x < sr.x + sr.w + 6 && r.x + r.w > sr.x - 6 && r.y < sr.y + sr.h + 6 && r.y + r.h > sr.y - 6) return true;
      return false;
    };
    // 2026-12-29: 리본(맨 아래로 끌었을 때 포함)과도 겹치지 않게 — 리본은 아래변 678 위로 클램프되지만 한 번 더 확인한다
    const hitsRibbon = function (r) {
      if (!lastRibbon) return false;
      const rx0 = lastRibbon.x - lastRibbon.w / 2, rx1 = lastRibbon.x + lastRibbon.w / 2;
      const ry0 = lastRibbon.y - lastRibbon.h / 2, ry1 = lastRibbon.y + lastRibbon.h / 2;
      return r.x < rx1 && r.x + r.w > rx0 && r.y < ry1 && r.y + r.h > ry0;
    };
    const badBr = hitsMascot(br) || hitsRibbon(br);
    const badBl = hitsMascot(bl) || hitsRibbon(bl);
    let side = 'br', r = br;
    if (badBr && !badBl) { side = 'bl'; r = bl; }
    return { x: r.x, y: r.y, w: r.w, h: r.h, side: side };
  }
  function drawStamp(ctx, m, canvas, sr, ml) {
    const r = stampLayout(m, sr, ml);
    lastStamp = { x: r.x, y: r.y, w: r.w, h: r.h, side: r.side,
      canvasW: canvas ? canvas.width : 0, canvasH: canvas ? canvas.height : 0 };
    ctx.save();
    ctx.shadowColor = 'rgba(70,40,20,0.16)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2.5;
    rr(ctx, r.x, r.y, r.w, r.h, r.h / 2);
    ctx.fillStyle = 'rgba(255,250,240,0.84)'; ctx.fill();
    ctx.restore();
    rr(ctx, r.x, r.y, r.w, r.h, r.h / 2);
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(160,125,85,0.26)'; ctx.stroke();
    ctx.save();
    ctx.font = '800 ' + STAMP_FS + 'px ' + FONT_TEXT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(112,86,66,0.86)';
    ctx.fillText(STAMP_TEXT, r.x + r.w / 2, r.y + r.h / 2 + 0.6);
    ctx.restore();
  }

  // ============================================================
  // 4-C. ✨ 미니 스티커 20종(2페이지 · 8 + 12) — 순수 Canvas2D 벡터 (파일 0KB · 외부 이미지 0 · 저작권 0)
  //   · 1페이지(기존): 왕관 · 선글라스 · 하트 · 별 · 복 · 꽃 · 리본 · 반짝이
  //   · 2페이지: 폭죽 · 네잎클로버 · 케이크 · 선물 · 돈주머니 · 불꽃 · 엄지척 · 뽀뽀 (8종) + 팡파레 · 트럼펫 · 풍선 · 트로피 (4종 · 2026-12-29 al) = 12종
  //   · 모두 흰 다이컷 테두리 + 그림자 + 젤리 광택 — 서랍 페이지 1 = 4×2(8), 페이지 2 = 4×3(12) 한 화면, 좌우 스와이프·‹ ›·도트로 2페이지
  //   · 20261229am: 서랍 페이지 나누기 삭제 → 20종 전체가 한 격자(4열×5줄) 세로 스크롤 · 최대 15개
  //   · 20261229an: 평상시 정적 2줄 안내 숨김 → 스크롤 창 3줄 + 4번째 줄 peek (안내는 선택/최대일 때만)
  //   · state.stickers[] (최대 15개) · 좌표는 960×720 논리 좌표 · renderScene 안에서 그리므로 미리보기·사진(1280×960 JPEG)·영상(MP4/WebM)·GIF 모두 그대로 찍힌다
  // ============================================================
  const STICKER_MAX = 15;
  const STICKER_IDS = ['crown', 'shades', 'heart', 'star', 'bok', 'flower', 'bow', 'sparkle',
    'party', 'clover', 'cake', 'gift', 'money', 'fire', 'thumb', 'kiss',
    'party_popper', 'trumpet', 'balloon', 'trophy'];
  // w·h = 기본 크기(논리 px) 겸 터치 판정 상자 · rot0 = 붙자마자 살짝 기울인 첫 각도
  const STICKER_DEFS = {
    crown:   { w: 152, h: 119, rot0: -0.10 },
    shades:  { w: 176, h: 99,  rot0: 0.04 },
    heart:   { w: 120, h: 112, rot0: -0.10 },
    star:    { w: 126, h: 120, rot0: 0.08 },
    bok:     { w: 128, h: 128, rot0: -0.06 },
    flower:  { w: 136, h: 136, rot0: 0.0 },
    bow:     { w: 148, h: 110, rot0: 0.05 },
    sparkle: { w: 136, h: 136, rot0: 0.0 },
    // ---- 2페이지 (2026-12-29 신규 8종) ----
    party:   { w: 142, h: 133, rot0: -0.06 },
    clover:  { w: 132, h: 132, rot0: 0.06 },
    cake:    { w: 128, h: 133, rot0: 0.04 },
    gift:    { w: 134, h: 134, rot0: -0.05 },
    money:   { w: 132, h: 132, rot0: 0.05 },
    fire:    { w: 122, h: 122, rot0: 0.0 },
    thumb:   { w: 128, h: 128, rot0: -0.08 },
    kiss:    { w: 146, h: 111, rot0: 0.04 },
    // ---- 2페이지 3번째 줄 (2026-12-29 al 신규 4종) — 서랍의 빈 4칸을 채운다 · 16 → 20종 ----
    party_popper: { w: 140, h: 169, rot0: -0.08 },
    trumpet:      { w: 150, h: 139, rot0: -0.06 },
    balloon:      { w: 122, h: 156, rot0: 0.05 },
    trophy:       { w: 132, h: 132, rot0: -0.04 },
  };
  const STICKER_SIZE_MIN = 0.42, STICKER_SIZE_MAX = 2.6, STICKER_SIZE_STEP = 1.15, STICKER_ROT_STEP = Math.PI / 18;

  // ============================================================
  // 4-C-2. 20261231bx: ✨ 스티커 분류 4탭 — 기본(벡터 20) · 겨울·새해(양모 22) · 스포츠·응원(양모 8) · 캐릭터(투명 캐릭터 18)
  //   · 겨울·스포츠 WebP(card/assets/stickers/) 는 탭을 처음 누를 때만 DOM 에 들어간다 → 첫 화면 요청 0건 · 0KB (lazy load)
  //   · 캐릭터 탭 — 이미 있던 깨끗한 투명 스프라이트(card/assets/poses · worlds)를 제 크기에 맞춰 잘라(crop) 쓴다 · 새 생성 0원 · 0회
  //     칩 그림 = assets/stickers/chars/{key}.webp (160×160 투명 썸네일 · 탭 누를 때만) · 글씨 없이 캐릭터 그림만
  //   · kind 접두사 w_ / wq_(20261231bg 양모 10종) / s_ / ch_ — state.stickers[] · 임시저장 · 사진(JPEG) · 영상(MP4/WebM) 모두 기존 경로 그대로
  // ============================================================
  const STICKER_TABS = ['basic', 'winter', 'sports', 'chars'];
  const STICKER_IMG_BASE = 'assets/stickers/';
  const STICKER_WINTER = [
    // 20261231bg: Qwen Image 3.5 양모펠트 투명 스티커 10종 (0원) — 겨울·새해 탭 맨 앞 · kind 접두사 wq_
    ['wq_tteokguk', 'q01_tteokguk.webp'], ['wq_bokjumeoni', 'q02_bokjumeoni.webp'], ['wq_bungeoppang', 'q03_bungeoppang.webp'], ['wq_hotteok', 'q04_hotteok.webp'],
    ['wq_lantern', 'q05_lantern.webp'], ['wq_sunrise', 'q06_sunrise.webp'], ['wq_bouquet', 'q07_bouquet.webp'], ['wq_cake', 'q08_cake.webp'],
    ['wq_magpie', 'q09_magpie.webp'], ['wq_tangerine', 'q10_tangerine.webp'],
    // 기존 겨울·새해 12종
    ['w_bungeoppang', '01_bungeoppang.webp'], ['w_hoppang', '02_hoppang.webp'], ['w_gungoguma', '03_gungoguma.webp'], ['w_eomuk', '04_eomuk.webp'],
    ['w_snowglobe', '05_snowglobe.webp'], ['w_snowman', '06_snowman.webp'], ['w_bokjumeoni', '07_bokjumeoni.webp'], ['w_tteokguk', '08_tteokguk.webp'],
    ['w_cheers', '09_cheers.webp'], ['w_santahat', '10_santahat.webp'], ['w_tree', '11_tree.webp'], ['w_tangerine', '12_tangerine.webp'],
  ];
  const STICKER_SPORTS = [
    ['s_soccer_ball', 'soccer_ball.webp'], ['s_baseball', 'baseball.webp'], ['s_basketball', 'basketball.webp'], ['s_megaphone', 'megaphone.webp'],
    ['s_gold_medal', 'gold_medal.webp'], ['s_shuttlecock', 'shuttlecock.webp'], ['s_tennis_ball', 'tennis_ball.webp'], ['s_cheer_flag', 'cheer_flag.webp'],
  ];
  // 20261231bx: ✨ 캐릭터 스티커 18종 — 기존 투명 스프라이트를 그대로 쓴다 (새 이미지 생성 0 · 유료 API 0회)
  //   · crop = [x0, y0, x1, y1] 원본 440px 스프라이트 안 캐릭터 알파 실측 박스(+2% 여백) — 이 상자만 잘라 정사각 스티커 칸에 꽉 차게 그린다
  //   · 칩 썸네일(assets/stickers/chars/{key}.webp 160×160)도 같은 crop 으로 만들어 칩 그림 = 카드에 붙는 그림
  //   · bbik·obok 은 삑삑이 월드 스프라이트 버전(20261231be)을 그대로 따라 캐시를 같이 쓴다
  const CHAR_STICKER_DEFS = [
    { key: 'boya7',      src: 'assets/worlds/oddling/boya7_hi.webp',        crop: [47, 0, 393, 440] },
    { key: 'hongmi',     src: 'assets/poses/hongmi_h06.webp',               crop: [46, 20, 389, 420] },
    { key: 'bokdwaji',   src: 'assets/worlds/oddling/bokdwaji_pouch.webp',  crop: [64, 18, 373, 421] },
    { key: 'geumbok',    src: 'assets/worlds/oddling/geumbok_wave.webp',    crop: [79, 18, 363, 421] },
    { key: 'feltrex',    src: 'assets/worlds/oddling/feltrex_hi.webp',      crop: [84, 12, 356, 440] },
    { key: 'bbik',       src: 'assets/worlds/bbik/bbik.webp',     ver: '20261231be', crop: [98, 12, 341, 440] },
    { key: 'babyember',  src: 'assets/worlds/oddling/babyember_ok.webp',    crop: [38, 23, 401, 417] },
    { key: 'kkubeoksoe', src: 'assets/worlds/oddling/kkubeoksoe_p1.webp',   crop: [22, 20, 423, 418] },
    { key: 'mashu',      src: 'assets/worlds/oddling/mashu_p1.webp',        crop: [78, 18, 365, 421] },
    { key: 'leti',       src: 'assets/worlds/oddling/leti_p1.webp',         crop: [18, 31, 422, 410] },
    { key: 'bodeumkong', src: 'assets/worlds/oddling/bodeumkong_p1.webp',   crop: [20, 113, 420, 336] },
    { key: 'tiger',      src: 'assets/worlds/oddling/tiger.webp',           crop: [69, 17, 372, 422] },
    { key: 'obok',       src: 'assets/worlds/bbik/obok.webp',     ver: '20261231be', crop: [72, 12, 367, 440] },
    { key: 'ember',      src: 'assets/poses/ember_e23.webp',                crop: [62, 26, 377, 419] },
    { key: 'pino',       src: 'assets/poses/pino_p23.webp',                 crop: [20, 28, 419, 410] },
    { key: 'nimbo',      src: 'assets/poses/nimbo_n1.webp',                 crop: [88, 37, 351, 437] },
    { key: 'sealo',      src: 'assets/poses/sealo_s1.webp',                 crop: [63, 31, 377, 440] },
    { key: 'lumo',       src: 'assets/poses/lumo_l1.webp',                  crop: [96, 28, 343, 440] },
  ];
  const STICKER_CATS = {
    basic: STICKER_IDS.slice(),
    winter: STICKER_WINTER.map(function (x) { return x[0]; }),
    sports: STICKER_SPORTS.map(function (x) { return x[0]; }),
    chars: CHAR_STICKER_DEFS.map(function (x) { return 'ch_' + x.key; }),
  };
  // 겨울·새해 / 스포츠 — 정사각 256 WebP 양모 스티커 · 논리 기본 크기 150
  STICKER_WINTER.forEach(function (it) { STICKER_DEFS[it[0]] = { w: 150, h: 150, rot0: -0.06, cat: 'winter', img: STICKER_IMG_BASE + 'winter/' + it[1] + '?v=' + CARD_VER }; });
  STICKER_SPORTS.forEach(function (it) { STICKER_DEFS[it[0]] = { w: 150, h: 150, rot0: 0.05, cat: 'sports', img: STICKER_IMG_BASE + 'sports/' + it[1] + '?v=' + CARD_VER }; });
  // 캐릭터 — 정사각 논리 크기 190 · 원본 스프라이트의 crop 상자를 잘라 그린다 · 이름은 name_{key} (aria-label·선택 안내에만, 칩에 글씨는 없다)
  CHAR_STICKER_DEFS.forEach(function (m) {
    STICKER_DEFS['ch_' + m.key] = { w: 190, h: 190, rot0: 0.0, cat: 'chars', key: m.key,
      img: m.src + '?v=' + (m.ver || CARD_VER), crop: m.crop, thumb: STICKER_IMG_BASE + 'chars/' + m.key + '.webp?v=' + CARD_VER };
  });

  // 스티커 이미지 lazy 캐시 — URL 하나당 Image 1개 · 도착하면 바로 다시 그린다 (다음 12fps 틱을 안 기다림)
  const stickerImgs = {};
  function stickerImgLoad(url) {
    let rec = stickerImgs[url];
    if (rec) return rec;
    rec = { img: new Image(), ok: false, done: false, waiters: [] };
    rec.img.onload = function () {
      rec.ok = true; rec.done = true; dirty = true;
      try { renderNow(); } catch (e) { /* noop */ }
      rec.waiters.splice(0).forEach(function (fn) { fn(); });
    };
    rec.img.onerror = function () { rec.done = true; rec.waiters.splice(0).forEach(function (fn) { fn(); }); };
    rec.img.decoding = 'async';
    rec.img.src = url;
    stickerImgs[url] = rec;
    return rec;
  }
  function stickerImgOK(url) { const rec = stickerImgs[url]; return !!(rec && rec.ok && rec.img.naturalWidth > 0); }
  function stickerImgGet(url) { return stickerImgOK(url) ? stickerImgs[url].img : null; }
  function stickerKindUrls(kind) { const d = STICKER_DEFS[kind]; return d && d.img ? [d.img] : []; }
  function stickerKindPreload(kind) { stickerKindUrls(kind).forEach(function (u) { stickerImgLoad(u); }); }
  function stickersPending() {
    for (let i = 0; i < state.stickers.length; i++) {
      const urls = stickerKindUrls(state.stickers[i].kind);
      for (let j = 0; j < urls.length; j++) { const rec = stickerImgs[urls[j]]; if (!rec || !rec.done) return true; }
    }
    return false;
  }
  function stickersLoadAll() {
    const jobs = [];
    state.stickers.forEach(function (st) {
      stickerKindUrls(st.kind).forEach(function (u) {
        const rec = stickerImgLoad(u);
        if (!rec.done) jobs.push(new Promise(function (res) { rec.waiters.push(res); setTimeout(res, 2500); }));
      });
    });
    return Promise.all(jobs);
  }

  let stickerSeq = 0;            // 스티커 id 발급기 (임시저장에는 kind·x·y·size·rot 만 저장)
  let stickersOpen = false;      // 스티커 서랍 열림 여부
  let selectedStickerId = null;  // 지금 고른 스티커 id

  // 4각 반짝임 (fill: 색 문자열 또는 [중심, 가운데, 끝] 그라데이션)
  function stSparkle4(ctx, x, y, R, rot, fill, glow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot || 0);
    ctx.beginPath();
    ctx.moveTo(0, -R);
    ctx.quadraticCurveTo(R * 0.17, -R * 0.17, R, 0);
    ctx.quadraticCurveTo(R * 0.17, R * 0.17, 0, R);
    ctx.quadraticCurveTo(-R * 0.17, R * 0.17, -R, 0);
    ctx.quadraticCurveTo(-R * 0.17, -R * 0.17, 0, -R);
    ctx.closePath();
    if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = R * 0.9; }
    if (typeof fill === 'string') ctx.fillStyle = fill;
    else {
      const g = ctx.createRadialGradient(0, 0, R * 0.05, 0, 0, R);
      g.addColorStop(0, fill[0]); g.addColorStop(0.45, fill[1]); g.addColorStop(1, fill[2]);
      ctx.fillStyle = g;
    }
    ctx.fill();
    if (typeof fill !== 'string') {
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(0.9, R * 0.05); ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(214,140,10,0.5)'; ctx.stroke();
    }
    ctx.restore();
  }

  // ---- 1) 👑 왕관 — 반짝이는 금빛 왕관 (100×78 단위 상자)
  function stCrownShape(ctx) {
    ctx.beginPath();
    ctx.moveTo(-41, 32);
    ctx.lineTo(-39.5, 4);
    ctx.lineTo(-37, -24);
    ctx.lineTo(-18.5, -1);
    ctx.lineTo(0, -33);
    ctx.lineTo(18.5, -1);
    ctx.lineTo(37, -24);
    ctx.lineTo(39.5, 4);
    ctx.lineTo(41, 32);
    ctx.quadraticCurveTo(0, 37, -41, 32);
    ctx.closePath();
  }
  function stCrown(ctx, tick) {
    // 1) 흰 다이컷 테두리 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 15;
    stCrownShape(ctx); ctx.stroke(); ctx.fill();
    [[-37, -25, 10.5], [0, -34, 11.5], [37, -25, 10.5]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    // 2) 금빛 몸체
    const g = ctx.createLinearGradient(0, -36, 0, 36);
    g.addColorStop(0, '#FFF5B0'); g.addColorStop(0.42, '#FFD64E'); g.addColorStop(0.8, '#F8B421'); g.addColorStop(1, '#EC9A0E');
    ctx.lineJoin = 'round';
    stCrownShape(ctx); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#B3741A'; ctx.stroke();
    // 3) 꼭짓점 진주 구슬
    [[-37, -25, 6.4], [0, -34, 7.2], [37, -25, 6.4]].forEach(function (p) {
      const rg = ctx.createRadialGradient(p[0] - p[2] * 0.35, p[1] - p[2] * 0.4, p[2] * 0.15, p[0], p[1], p[2]);
      rg.addColorStop(0, '#FFFBE0'); rg.addColorStop(0.55, '#FFCB3D'); rg.addColorStop(1, '#E08E0A');
      ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, Math.PI * 2);
      ctx.fillStyle = rg; ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = '#A56410'; ctx.stroke();
    });
    // 4) 아래 밴드 + 보석 3개
    const bg = ctx.createLinearGradient(0, 15, 0, 32);
    bg.addColorStop(0, '#FFE47A'); bg.addColorStop(1, '#F3AA1E');
    rr(ctx, -38.5, 15.5, 77, 15.5, 6);
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#B3741A'; ctx.stroke();
    [[-21, 23.2, 4.4, '#4FD1B0', '#1F8C74'], [0, 23.6, 5.2, '#FF5A70', '#B71F38'], [21, 23.2, 4.4, '#5CB6F2', '#1F6BA8']].forEach(function (j) {
      ctx.beginPath(); ctx.arc(j[0], j[1], j[2], 0, Math.PI * 2);
      const jg = ctx.createRadialGradient(j[0] - j[2] * 0.35, j[1] - j[2] * 0.4, 0.4, j[0], j[1], j[2]);
      jg.addColorStop(0, '#FFFFFF'); jg.addColorStop(0.35, j[3]); jg.addColorStop(1, j[4]);
      ctx.fillStyle = jg; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = '#8A5210'; ctx.stroke();
    });
    // 5) 반짝 하이라이트
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-29, 19.5); ctx.quadraticCurveTo(-8, 16.5, 11, 18.5); ctx.stroke();
    ctx.restore();
    stSparkle4(ctx, 27, -13, 6.2, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, -27, 2, 3.6, 0.5, 'rgba(255,255,255,0.8)', null);
  }

  // ---- 2) 😎 선글라스 — 힙한 블랙 선글라스 (100×56 단위 상자)
  function stShadeLensPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-45.5, -9.5);
    ctx.quadraticCurveTo(-26, -16, -5.5, -11.5);
    ctx.quadraticCurveTo(-6.5, 5, -13.5, 17.5);
    ctx.quadraticCurveTo(-26, 23.5, -37.5, 18.5);
    ctx.quadraticCurveTo(-48, 11, -45.5, -9.5);
    ctx.closePath();
  }
  function stShadeBridgePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-8, -10.5);
    ctx.quadraticCurveTo(0, -17.5, 8, -10.5);
    ctx.lineTo(8, -3.2);
    ctx.quadraticCurveTo(0, -8.5, -8, -3.2);
    ctx.closePath();
  }
  function stShades(ctx, tick) {
    function both(c, fn) { fn(c); c.save(); c.scale(-1, 1); fn(c); c.restore(); }
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.32)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 14; ctx.lineJoin = 'round';
    both(ctx, function (c) { stShadeLensPath(c); c.stroke(); c.fill(); });
    stShadeBridgePath(ctx); ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 렌즈 + 프레임
    both(ctx, function (c) {
      stShadeLensPath(c);
      c.fillStyle = '#0B0B12'; c.fill();
      const lg = c.createLinearGradient(0, -16, 0, 22);
      lg.addColorStop(0, '#2E3148'); lg.addColorStop(0.45, '#12141F'); lg.addColorStop(1, '#04050A');
      stShadeLensPath(c); c.fillStyle = lg; c.fill();
      c.save();
      stShadeLensPath(c); c.clip();
      c.fillStyle = 'rgba(255,255,255,0.30)';
      c.beginPath(); c.moveTo(-38, -18); c.lineTo(-25, -18); c.lineTo(-35, 24); c.lineTo(-48, 24); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.beginPath(); c.moveTo(-20, -18); c.lineTo(-15, -18); c.lineTo(-25, 24); c.lineTo(-30, 24); c.closePath(); c.fill();
      c.restore();
      stShadeLensPath(c); c.lineWidth = 2.2; c.strokeStyle = '#04040A'; c.stroke();
      c.save();
      c.lineCap = 'round'; c.strokeStyle = 'rgba(150,160,210,0.55)'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(-42, -11); c.quadraticCurveTo(-26, -16.5, -8, -12.5); c.stroke();
      c.restore();
      stSparkle4(c, -30, -3, 4.6, 0.25, 'rgba(255,255,255,0.92)', null);
    });
    // 3) 다리(템플)
    ctx.save();
    ctx.lineCap = 'round'; ctx.strokeStyle = '#0C0C14'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-45, -10); ctx.lineTo(-49.5, -16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(45, -10); ctx.lineTo(49.5, -16); ctx.stroke();
    ctx.restore();
    // 4) 브리지
    stShadeBridgePath(ctx);
    const brg = ctx.createLinearGradient(0, -16, 0, -2);
    brg.addColorStop(0, '#3A3A4C'); brg.addColorStop(1, '#12121C');
    ctx.fillStyle = brg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#04040A'; ctx.stroke();
  }

  // ---- 3) ❤️ 하트 — 젤리빛 레드 하트 (100×93 단위 상자)
  function stHeartShape(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 39);
    ctx.bezierCurveTo(-11, 29, -45, 9, -45, -13);
    ctx.bezierCurveTo(-45, -31, -31, -42, -19, -42);
    ctx.bezierCurveTo(-9, -42, -2, -34, 0, -25);
    ctx.bezierCurveTo(2, -34, 9, -42, 19, -42);
    ctx.bezierCurveTo(31, -42, 45, -31, 45, -13);
    ctx.bezierCurveTo(45, 9, 11, 29, 0, 39);
    ctx.closePath();
  }
  function stHeart(ctx, tick) {
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 15;
    stHeartShape(ctx); ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 젤리빛 레드 그라데이션
    const g = ctx.createRadialGradient(-14, -18, 4, 0, 0, 58);
    g.addColorStop(0, '#FFC4D2'); g.addColorStop(0.35, '#FF6C8C'); g.addColorStop(0.78, '#EE2C55'); g.addColorStop(1, '#C5123A');
    stHeartShape(ctx); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#A3103A'; ctx.stroke();
    // 3) 젤리 광택
    ctx.save();
    ctx.translate(-19, -19); ctx.rotate(-0.5);
    ctx.beginPath(); ctx.ellipse(0, 0, 13.5, 6.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.66)'; ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.arc(1.5, -29, 2.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-26, 12); ctx.quadraticCurveTo(-12, 26, 4, 31); ctx.stroke();
    ctx.restore();
    stSparkle4(ctx, 24, -22, 5, 0.3, 'rgba(255,255,255,0.92)', null);
  }

  // ---- 4) ⭐ 별 — 반짝 골드 별 (100×95 단위 상자 · 둥근 꼭짓점)
  function stStarShape(ctx) {
    const n = 5, R = 45, r = 20, cy = 3;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / n;
      const rad = i % 2 === 0 ? R : r;
      const x = Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }
  function stStar(ctx, tick) {
    const g = ctx.createRadialGradient(-10, -14, 3, 0, 0, 52);
    g.addColorStop(0, '#FFFBD0'); g.addColorStop(0.42, '#FFE15A'); g.addColorStop(0.82, '#FFC22E'); g.addColorStop(1, '#F29A06');
    ctx.lineJoin = 'round';
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 26;
    stStarShape(ctx); ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 둥근 꼭짓점 — 테두리(진한 골드) 먼저, 그 안에 그라데이션
    ctx.strokeStyle = '#BE7A12'; ctx.lineWidth = 14; stStarShape(ctx); ctx.stroke();
    ctx.strokeStyle = g; ctx.lineWidth = 9.5; stStarShape(ctx); ctx.stroke();
    ctx.fillStyle = g; stStarShape(ctx); ctx.fill();
    // 3) 하이라이트
    ctx.save();
    ctx.translate(-11, -14); ctx.rotate(-0.55);
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.68)'; ctx.fill();
    ctx.restore();
    stSparkle4(ctx, 17, 6, 6, 0.2, 'rgba(255,255,255,0.9)', null);
  }

  // ---- 5) 🧧 복 — 빨강·금빛 '복' 원형 메달 (100×100 단위 상자)
  function stBok(ctx, tick) {
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.32)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.beginPath(); ctx.arc(0, 0, 49, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.restore();
    // 2) 금빛 바깥 링 + 금빛 점 12개
    const og = ctx.createLinearGradient(-34, -40, 30, 42);
    og.addColorStop(0, '#FFF5B8'); og.addColorStop(0.35, '#FFD54F'); og.addColorStop(0.72, '#F0A81F'); og.addColorStop(1, '#C27E0E');
    ctx.beginPath(); ctx.arc(0, 0, 43.5, 0, Math.PI * 2); ctx.fillStyle = og; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#9A6210'; ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6 + Math.PI / 12;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 37.6, Math.sin(a) * 37.6, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,247,200,0.92)'; ctx.fill();
    }
    // 3) 빨간 원 + 금 테
    const rg = ctx.createRadialGradient(-10, -14, 2, 0, 0, 40);
    rg.addColorStop(0, '#FF7C63'); rg.addColorStop(0.5, '#E42B2F'); rg.addColorStop(1, '#9C0F1D');
    ctx.beginPath(); ctx.arc(0, 0, 31.5, 0, Math.PI * 2); ctx.fillStyle = rg; ctx.fill();
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#FFD86A'; ctx.stroke();
    // 4) 복 — 금빛 글씨 (어두운 테두리 + 금 그라데이션)
    const tg = ctx.createLinearGradient(0, -20, 0, 22);
    tg.addColorStop(0, '#FFFBD6'); tg.addColorStop(0.45, '#FFE067'); tg.addColorStop(1, '#F2A81C');
    ctx.save();
    // 20261229aq: 해외(en·es·ja·zh)는 한글 대신 현지 표기 — ko '복' / ja·zh '福' / en·es 'LUCK'
    const bokGlyph = lang === 'ko' ? '복' : ((lang === 'ja' || lang === 'zh') ? '福' : 'LUCK');
    const bokSmall = bokGlyph === 'LUCK';
    ctx.font = (bokSmall ? '900 21px ' : '900 42px ') + FONT_DISPLAY;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = bokSmall ? 4.5 : 6.5; ctx.strokeStyle = '#7C130E'; ctx.strokeText(bokGlyph, 0, 2.5);
    ctx.fillStyle = tg; ctx.fillText(bokGlyph, 0, 2.5);
    ctx.restore();
    // 5) 반짝
    stSparkle4(ctx, -30, -31, 7, 0.15, '#FFFFFF', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, 33, 29, 5, -0.2, '#FFFFFF', null);
  }

  // ---- 6) 🌸 꽃 — 파스텔 벚꽃 (100×100 단위 상자 · 꽃잎 5장)
  function stFlower(ctx, tick) {
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.28)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13; ctx.lineJoin = 'round';
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.rotate(i * Math.PI * 2 / 5);
      ctx.beginPath(); ctx.ellipse(0, -25.5, 19, 24, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
    // 2) 파스텔 꽃잎
    for (let i = 0; i < 5; i++) {
      ctx.save(); ctx.rotate(i * Math.PI * 2 / 5);
      const pg = ctx.createRadialGradient(0, -6, 4, 0, -25.5, 27);
      pg.addColorStop(0, '#FF9DC3'); pg.addColorStop(0.5, '#FFC7DD'); pg.addColorStop(1, '#FFF1F7');
      ctx.beginPath(); ctx.ellipse(0, -25.5, 19, 24, 0, 0, Math.PI * 2);
      ctx.fillStyle = pg; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#EF8FB4'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -11); ctx.quadraticCurveTo(-3, -27, 0, -40); ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(240,120,160,0.5)'; ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-6, -33, 3.2, 6, 0.35, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
      ctx.restore();
    }
    // 3) 노란 꽃술
    const cg = ctx.createRadialGradient(-4, -5, 1, 0, 0, 15);
    cg.addColorStop(0, '#FFFBD0'); cg.addColorStop(0.55, '#FFD64F'); cg.addColorStop(1, '#F0A200');
    ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, Math.PI * 2); ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#D08B00'; ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 6.6, Math.sin(a) * 6.6, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = '#E08F00'; ctx.fill();
    }
    stSparkle4(ctx, -30, -6, 4.6, 0.3, 'rgba(255,255,255,0.92)', null);
  }

  // ---- 7) 🎀 리본 — 핑크 큐트 리본 (100×74 단위 상자)
  function stBowLoopPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-2.5, -4);
    ctx.bezierCurveTo(-13, -24, -38, -31, -46, -19);
    ctx.bezierCurveTo(-52, -6, -47, 14, -33, 21);
    ctx.bezierCurveTo(-19, 27, -7, 15, -2.5, 5);
    ctx.closePath();
  }
  function stBowTailPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.lineTo(-27, 33);
    ctx.lineTo(-18, 30);
    ctx.lineTo(-15, 36);
    ctx.lineTo(-1, 9);
    ctx.closePath();
  }
  function stBow(ctx, tick) {
    function both(c, fn) { fn(c); c.save(); c.scale(-1, 1); fn(c); c.restore(); }
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13; ctx.lineJoin = 'round';
    both(ctx, function (c) { stBowTailPath(c); c.stroke(); c.fill(); stBowLoopPath(c); c.stroke(); c.fill(); });
    rr(ctx, -11, -12.5, 22, 25, 8); ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 꼬리
    both(ctx, function (c) {
      const tg = c.createLinearGradient(0, 6, -22, 34);
      tg.addColorStop(0, '#FF9FC8'); tg.addColorStop(1, '#E4498E');
      stBowTailPath(c); c.fillStyle = tg; c.fill();
      c.lineWidth = 2.2; c.strokeStyle = '#C13A76'; c.stroke();
    });
    // 3) 고리
    both(ctx, function (c) {
      const lg = c.createLinearGradient(-46, -28, -6, 22);
      lg.addColorStop(0, '#FFC2DB'); lg.addColorStop(0.5, '#FF7FB4'); lg.addColorStop(1, '#E9508F');
      stBowLoopPath(c); c.fillStyle = lg; c.fill();
      c.lineWidth = 2.4; c.strokeStyle = '#C13A76'; c.stroke();
      c.save();
      c.strokeStyle = 'rgba(186,52,110,0.6)'; c.lineWidth = 1.8; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-10, -1); c.quadraticCurveTo(-24, -8, -38, -1); c.stroke();
      c.beginPath(); c.moveTo(-9, 3); c.quadraticCurveTo(-22, 10, -34, 9); c.stroke();
      c.restore();
      c.beginPath(); c.ellipse(-31, -20, 9, 3.6, -0.5, 0, Math.PI * 2);
      c.fillStyle = 'rgba(255,255,255,0.62)'; c.fill();
    });
    // 4) 가운데 매듭
    rr(ctx, -10.5, -12.5, 21, 25, 8);
    const kg = ctx.createLinearGradient(0, -12, 0, 13);
    kg.addColorStop(0, '#FFB3D2'); kg.addColorStop(1, '#EC5496');
    ctx.fillStyle = kg; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#B83370'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3.5, -7); ctx.quadraticCurveTo(0, -9, 3.5, -7); ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.stroke();
    stSparkle4(ctx, 30, -24, 5.4, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,230,240,0.9)');
  }

  // ---- 8) ✨ 반짝이 — 3개짜리 4각 반짝임 (100×100 단위 상자)
  function stSparkleArt(ctx, tick) {
    stSparkle4(ctx, 2, 3, 38, 0, ['#FFFEF2', '#FFDD52', '#FFB01C'], 'rgba(255,214,90,0.95)');
    stSparkle4(ctx, -29, -27, 16, 0.2, ['#FFFEF2', '#FFE066', '#FFB51F'], 'rgba(255,214,90,0.9)');
    stSparkle4(ctx, 30, 27, 12.5, -0.15, ['#FFFEF2', '#FFE066', '#FFB51F'], 'rgba(255,214,90,0.9)');
    ctx.save();
    ctx.fillStyle = 'rgba(255,205,60,0.95)';
    [[-18, 30, 2.6], [27, -24, 2.3], [-34, 4, 1.9], [16, -34, 1.8]].forEach(function (p) {
      ctx.beginPath(); ctx.arc(p[0], p[1], p[2], 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
  }

  // ---- 9) 🎉 폭죽 — 빵 터지는 신년 축하 파티폭죽 (100×94 단위 상자 · 리본 스트림 4개 + 색종이)
  function stPartyConePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-30, 0);
    ctx.quadraticCurveTo(-6, -11, 22, -20);
    ctx.lineTo(22, 20);
    ctx.quadraticCurveTo(-6, 11, -30, 0);
    ctx.closePath();
  }
  function stPartyStream(ctx, i) {
    if (i === 0) { ctx.beginPath(); ctx.moveTo(7, -22); ctx.bezierCurveTo(4, -33, 14, -41, 23, -36); ctx.bezierCurveTo(30, -32, 32, -40, 27, -45); }
    else if (i === 1) { ctx.beginPath(); ctx.moveTo(19, -12); ctx.bezierCurveTo(31, -14, 42, -10, 40, -1); ctx.bezierCurveTo(39, 5, 30, 5, 29, -1); }
    else if (i === 2) { ctx.beginPath(); ctx.moveTo(11, -2); ctx.bezierCurveTo(20, 4, 32, 4, 43, 8); }
    else { ctx.beginPath(); ctx.moveTo(0, -12); ctx.bezierCurveTo(-4, -24, 4, -30, 10, -27); }
    ctx.stroke();
  }
  function stParty(ctx, tick) {
    const streams = ['#FF6B93', '#5AB2F0', '#4FCB9C', '#FFC93C'];
    const confetti = [
      [-19, -34, 8, 4.6, 0.55, '#FFC93C', 'r'], [0, -39, 3.4, 0, 0, '#FF6B93', 'c'],
      [34, -40, 7, 4.2, -0.45, '#5AB2F0', 'r'], [45, -28, 3.2, 0, 0, '#4FCB9C', 'c'],
      [17, -42, 6.4, 4, 0.25, '#FF6B93', 'r'], [-9, -27, 5.6, 3.6, 0.9, '#4FCB9C', 'r'],
      [44, -18, 5, 3.6, -0.8, '#FFC93C', 'r'], [32, -21, 3, 0, 0, '#FF6B93', 'c'],
      [-29, -26, 3, 0, 0, '#5AB2F0', 'c'], [39, 2, 6, 3.6, 0.6, '#4FCB9C', 'r'],
    ];
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    for (let i = 0; i < 4; i++) stPartyStream(ctx, i);
    ctx.save(); ctx.translate(-6, 10); ctx.rotate(-Math.PI / 4);
    ctx.lineWidth = 13;
    stPartyConePath(ctx); ctx.stroke(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(22, 0, 7.5, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    for (let i = 0; i < confetti.length; i++) {
      const c = confetti[i];
      ctx.beginPath();
      if (c[6] === 'c') ctx.arc(c[0], c[1], c[2] + 3.4, 0, Math.PI * 2);
      else { ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(c[4]); ctx.rect(-c[2] / 2 - 3, -c[3] / 2 - 3, c[2] + 6, c[3] + 6); ctx.restore(); }
      ctx.fill();
    }
    ctx.restore();
    // 2) 리본 스트림
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 4.6;
    for (let i = 0; i < 4; i++) { ctx.strokeStyle = streams[i]; stPartyStream(ctx, i); }
    ctx.restore();
    // 3) 줄무늬 콘
    ctx.save(); ctx.translate(-6, 10); ctx.rotate(-Math.PI / 4);
    const cg = ctx.createLinearGradient(0, -20, 0, 20);
    cg.addColorStop(0, '#FFE47A'); cg.addColorStop(0.45, '#FFC93C'); cg.addColorStop(1, '#F09A0E');
    stPartyConePath(ctx); ctx.fillStyle = cg; ctx.fill();
    ctx.save(); stPartyConePath(ctx); ctx.clip();
    ctx.fillStyle = '#FF5A78';
    [[-15, 9], [1, 9], [15, 9]].forEach(function (b) {
      ctx.beginPath(); ctx.moveTo(b[0] - 9, -24); ctx.lineTo(b[0] + 3, -24); ctx.lineTo(b[0] + 9, 24); ctx.lineTo(b[0] - 3, 24); ctx.closePath(); ctx.fill();
    });
    ctx.restore();
    stPartyConePath(ctx); ctx.lineWidth = 2.4; ctx.strokeStyle = '#A86A0E'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(22, 0, 5.5, 17, 0, 0, Math.PI * 2); ctx.fillStyle = '#8E1B38'; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#A86A0E'; ctx.stroke();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -2); ctx.quadraticCurveTo(-4, -8, 13, -13); ctx.stroke(); ctx.restore();
    ctx.restore();
    // 4) 색종이
    for (let i = 0; i < confetti.length; i++) {
      const c = confetti[i];
      ctx.save(); ctx.fillStyle = c[5];
      if (c[6] === 'c') { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill(); }
      else { ctx.translate(c[0], c[1]); ctx.rotate(c[4]); rr(ctx, -c[2] / 2, -c[3] / 2, c[2], c[3], 1.6); ctx.fill(); }
      ctx.restore();
    }
    // 5) 반짝
    stSparkle4(ctx, 30, -32, 5, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, -12, -42, 3.2, 0.4, 'rgba(255,255,255,0.9)', null);
  }

  // ---- 10) 🍀 네잎클로버 — 행운 가득 반짝 네잎클로버 (100×100 단위 상자)
  function stCloverLeafPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(-10, -4, -27, -12, -27, -24);
    ctx.bezierCurveTo(-27, -37, -12, -42, -6, -33);
    ctx.quadraticCurveTo(-2, -27, 0, -27);
    ctx.quadraticCurveTo(2, -27, 6, -33);
    ctx.bezierCurveTo(12, -42, 27, -37, 27, -24);
    ctx.bezierCurveTo(27, -12, 10, -4, 0, 2);
    ctx.closePath();
  }
  function stCloverStemPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(2, 4);
    ctx.bezierCurveTo(7, 12, 3, 21, 10, 30);
  }
  function stClover(ctx, tick) {
    const S = 1.24;
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.translate(0, 2); ctx.scale(S, S);
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9 / S; ctx.shadowOffsetY = 4.5 / S;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 15;
    stCloverStemPath(ctx); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
      stCloverLeafPath(ctx); ctx.stroke(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    // 2) 줄기
    ctx.save();
    ctx.translate(0, 2); ctx.scale(S, S); ctx.lineCap = 'round';
    stCloverStemPath(ctx); ctx.strokeStyle = '#1F7A35'; ctx.lineWidth = 7.6; ctx.stroke();
    stCloverStemPath(ctx); ctx.strokeStyle = '#4CC24E'; ctx.lineWidth = 4.4; ctx.stroke();
    ctx.restore();
    // 3) 잎 4장
    ctx.save(); ctx.translate(0, 2); ctx.scale(S, S);
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
      const g = ctx.createLinearGradient(0, 2, 0, -40);
      g.addColorStop(0, '#2E9E42'); g.addColorStop(0.45, '#55CC55'); g.addColorStop(1, '#A9EE78');
      stCloverLeafPath(ctx); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#1B7D35'; ctx.stroke();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(225,255,200,0.6)'; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(0, -20);
      ctx.moveTo(0, -10); ctx.quadraticCurveTo(-5, -18, -9, -27);
      ctx.moveTo(0, -10); ctx.quadraticCurveTo(5, -18, 9, -27);
      ctx.stroke();
      ctx.beginPath(); ctx.ellipse(-13, -27, 6.5, 3.4, -0.55, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#3DB44B'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#1B7D35'; ctx.stroke();
    ctx.beginPath(); ctx.arc(-1.8, -1.8, 2.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    ctx.restore();
    // 4) 반짝
    stSparkle4(ctx, -34, -30, 7.5, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,244,170,0.9)');
    stSparkle4(ctx, 35, -28, 4.8, -0.2, 'rgba(255,255,255,0.92)', null);
    stSparkle4(ctx, 28, 32, 3.6, 0.3, 'rgba(255,246,180,0.95)', null);
  }

  // ---- 11) 🎂 케이크 — 생일 축하 딸기 촛불 케이크 (100×104 단위 상자)
  function stCakeFrostPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-34, 10);
    ctx.quadraticCurveTo(-34, -4, -22, -4);
    ctx.lineTo(22, -4);
    ctx.quadraticCurveTo(34, -4, 34, 10);
    ctx.lineTo(34, 12);
    ctx.bezierCurveTo(34, 23, 25, 24, 24, 14);
    ctx.lineTo(20, 13);
    ctx.bezierCurveTo(20, 26, 9, 27, 9, 15);
    ctx.lineTo(5, 13);
    ctx.bezierCurveTo(5, 25, -5, 26, -6, 15);
    ctx.lineTo(-10, 13);
    ctx.bezierCurveTo(-10, 27, -21, 26, -21, 14);
    ctx.lineTo(-24, 13);
    ctx.bezierCurveTo(-25, 24, -34, 22, -34, 12);
    ctx.closePath();
  }
  function stCakeFlamePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -46);
    ctx.bezierCurveTo(5, -40, 7, -35, 7, -31);
    ctx.bezierCurveTo(7, -27, 4, -24, 0, -24);
    ctx.bezierCurveTo(-4, -24, -7, -27, -7, -31);
    ctx.bezierCurveTo(-7, -35, -5, -40, 0, -46);
    ctx.closePath();
  }
  function stCakeBerryPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-10, 6, -11, -3, -6, -8);
    ctx.quadraticCurveTo(0, -12, 6, -8);
    ctx.bezierCurveTo(11, -3, 10, 6, 0, 12);
    ctx.closePath();
  }
  function stCake(ctx, tick) {
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.ellipse(0, 44, 42, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    rr(ctx, -32, 8, 64, 38, 10); ctx.stroke(); ctx.fill();
    stCakeFrostPath(ctx); ctx.stroke(); ctx.fill();
    [-20, 20].forEach(function (bx) {
      ctx.save(); ctx.translate(bx, -12);
      stCakeBerryPath(ctx); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
      ctx.restore();
    });
    rr(ctx, -4.5, -22, 9, 26, 3); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    stCakeFlamePath(ctx); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 접시
    const pg = ctx.createLinearGradient(0, 36, 0, 54);
    pg.addColorStop(0, '#FFF4F7'); pg.addColorStop(1, '#F3C6D4');
    ctx.beginPath(); ctx.ellipse(0, 43, 40, 8.5, 0, 0, Math.PI * 2); ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#D596AB'; ctx.stroke();
    // 3) 케이크 몸통 + 딸기잼 층
    const bd = ctx.createLinearGradient(0, 8, 0, 46);
    bd.addColorStop(0, '#FFF7E0'); bd.addColorStop(0.55, '#FFE5B4'); bd.addColorStop(1, '#EFBF7A');
    rr(ctx, -32, 8, 64, 38, 10); ctx.fillStyle = bd; ctx.fill();
    ctx.save(); rr(ctx, -32, 8, 64, 38, 10); ctx.clip();
    ctx.fillStyle = '#FF86A2'; ctx.fillRect(-32, 30, 64, 5.5);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(-32, 35.5, 64, 1.6);
    ctx.restore();
    rr(ctx, -32, 8, 64, 38, 10); ctx.lineWidth = 2.4; ctx.strokeStyle = '#BE7E3E'; ctx.stroke();
    // 4) 딸기 크림 토핑
    const fg = ctx.createLinearGradient(0, -4, 0, 26);
    fg.addColorStop(0, '#FFE0EA'); fg.addColorStop(0.5, '#FFAAC5'); fg.addColorStop(1, '#F4709A');
    stCakeFrostPath(ctx); ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#C94674'; ctx.stroke();
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-27, 3); ctx.quadraticCurveTo(-14, 0, 0, 1); ctx.stroke(); ctx.restore();
    // 5) 딸기 2개
    [-20, 20].forEach(function (bx) {
      ctx.save(); ctx.translate(bx, -12); ctx.scale(1.02, 1.02);
      const bg = ctx.createRadialGradient(-3, -3, 1, 0, 0, 14);
      bg.addColorStop(0, '#FF9A9A'); bg.addColorStop(0.45, '#F53A54'); bg.addColorStop(1, '#C5122F');
      stCakeBerryPath(ctx); ctx.fillStyle = bg; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#9E0E28'; ctx.stroke();
      ctx.fillStyle = '#FFE79A';
      [[-4, 1], [4, 1], [0, 5], [-2, -3], [3, -3]].forEach(function (s) {
        ctx.beginPath(); ctx.ellipse(s[0], s[1], 1.15, 1.6, 0, 0, Math.PI * 2); ctx.fill();
      });
      // 잎사귀 3장 + 꼭지
      ctx.strokeStyle = '#1F8A3A'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, -14); ctx.stroke();
      const lg2 = ctx.createLinearGradient(0, -12, 0, -5);
      lg2.addColorStop(0, '#8BE07A'); lg2.addColorStop(1, '#3BAA4B');
      [[-5.5, -8.5, -0.5], [5.5, -8.5, 0.5], [0, -9.5, 0]].forEach(function (l) {
        ctx.save(); ctx.translate(l[0] * 0.6, l[1]); ctx.rotate(l[2]);
        ctx.beginPath(); ctx.ellipse(l[0] * 0.4, 0, 4.4, 2.2, 0, 0, Math.PI * 2);
        ctx.fillStyle = lg2; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#1F7A35'; ctx.stroke();
        ctx.restore();
      });
      ctx.restore();
    });
    // 6) 초 + 촛불
    rr(ctx, -4.5, -22, 9, 26, 3); ctx.fillStyle = '#FFFEFA'; ctx.fill();
    ctx.save(); rr(ctx, -4.5, -22, 9, 26, 3); ctx.clip();
    ctx.strokeStyle = '#FF7FA5'; ctx.lineWidth = 4;
    for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-8, -22 + i * 9); ctx.lineTo(8, -17 + i * 9); ctx.stroke(); }
    ctx.restore();
    rr(ctx, -4.5, -22, 9, 26, 3); ctx.lineWidth = 2.2; ctx.strokeStyle = '#C94674'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0.8, -26); ctx.strokeStyle = '#6B4A2E'; ctx.lineWidth = 1.8; ctx.lineCap = 'round'; ctx.stroke();
    const flg = ctx.createLinearGradient(0, -46, 0, -24);
    flg.addColorStop(0, '#FFE55E'); flg.addColorStop(0.55, '#FFA21F'); flg.addColorStop(1, '#F0561C');
    stCakeFlamePath(ctx); ctx.fillStyle = flg; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#C2480E'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -31, 3, 6, 0, 0, Math.PI * 2); ctx.fillStyle = '#FFFCE0'; ctx.fill();
    // 7) 반짝
    stSparkle4(ctx, 33, -30, 6.5, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, -33, -24, 4, -0.2, 'rgba(255,255,255,0.9)', null);
  }

  // ---- 12) 🎁 선물 — 빨간 리본 깜짝 선물 상자 (100×100 단위 상자)
  function stGiftLoopPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-2, -14);
    ctx.bezierCurveTo(-8, -29, -28, -38, -34, -27);
    ctx.bezierCurveTo(-39, -17, -18, -9, -2, -13);
    ctx.closePath();
  }
  function stGiftTailPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-2, -12);
    ctx.lineTo(-17, 2);
    ctx.lineTo(-7, 1);
    ctx.lineTo(-3, -4);
    ctx.closePath();
  }
  function stGift(ctx, tick) {
    function both(c, fn) { fn(c); c.save(); c.scale(-1, 1); fn(c); c.restore(); }
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13;
    both(ctx, function (c) { stGiftTailPath(c); c.stroke(); c.fill(); });
    rr(ctx, -36, 4, 72, 40, 9); ctx.stroke(); ctx.fill();
    rr(ctx, -42, -14, 84, 18, 8); ctx.stroke(); ctx.fill();
    both(ctx, function (c) { stGiftLoopPath(c); c.stroke(); c.fill(); });
    ctx.beginPath(); ctx.arc(0, -15, 6.5, 0, Math.PI * 2); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 리본 꼬리
    both(ctx, function (c) {
      const tg = c.createLinearGradient(0, -12, -14, 2);
      tg.addColorStop(0, '#FFD95E'); tg.addColorStop(1, '#E89A12');
      stGiftTailPath(c); c.fillStyle = tg; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#A76C0E'; c.stroke();
    });
    // 3) 상자
    const bg = ctx.createLinearGradient(0, 4, 0, 44);
    bg.addColorStop(0, '#FF7C8E'); bg.addColorStop(0.5, '#F23653'); bg.addColorStop(1, '#C4142F');
    rr(ctx, -36, 4, 72, 40, 9); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#9E1230'; ctx.stroke();
    // 4) 뚜껑
    const lg = ctx.createLinearGradient(0, -14, 0, 4);
    lg.addColorStop(0, '#FF97A3'); lg.addColorStop(0.55, '#F5465F'); lg.addColorStop(1, '#D22040');
    rr(ctx, -42, -14, 84, 18, 8); ctx.fillStyle = lg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#9E1230'; ctx.stroke();
    // 5) 금색 세로 리본
    const rg = ctx.createLinearGradient(0, -14, 0, 44);
    rg.addColorStop(0, '#FFF3AE'); rg.addColorStop(0.5, '#FFD24D'); rg.addColorStop(1, '#E99E14');
    rr(ctx, -8, 4, 16, 40, 3); ctx.fillStyle = rg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#A76C0E'; ctx.stroke();
    rr(ctx, -8, -14, 16, 18, 3); ctx.fillStyle = rg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#A76C0E'; ctx.stroke();
    // 6) 리본 고리 + 매듭
    both(ctx, function (c) {
      const g2 = c.createLinearGradient(-34, -34, -4, -12);
      g2.addColorStop(0, '#FFEA8A'); g2.addColorStop(0.5, '#FFC93C'); g2.addColorStop(1, '#E99E14');
      stGiftLoopPath(c); c.fillStyle = g2; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#A76C0E'; c.stroke();
      c.save(); c.strokeStyle = 'rgba(170,104,13,0.55)'; c.lineWidth = 1.7; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-8, -16); c.quadraticCurveTo(-20, -20, -30, -21); c.stroke();
      c.restore();
      c.beginPath(); c.ellipse(-24, -30, 6.5, 2.6, -0.5, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.62)'; c.fill();
    });
    ctx.beginPath(); ctx.arc(0, -15, 6.5, 0, Math.PI * 2);
    const kg = ctx.createRadialGradient(-2, -18, 1, 0, -15, 8);
    kg.addColorStop(0, '#FFE98C'); kg.addColorStop(1, '#E99E14');
    ctx.fillStyle = kg; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#A76C0E'; ctx.stroke();
    // 7) 광택 + 반짝
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-30, 12); ctx.lineTo(-30, 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(30, -9); ctx.quadraticCurveTo(35, -8, 36, -3); ctx.stroke(); ctx.restore();
    stSparkle4(ctx, 31, 24, 5.4, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,230,240,0.9)');
    stSparkle4(ctx, -33, -30, 4.4, -0.2, 'rgba(255,255,255,0.92)', null);
  }

  // ---- 13) 💰 돈주머니 — 금화 넘치는 황금 복주머니 (100×100 단위 상자)
  function stMoneyBagPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-14, -20);
    ctx.bezierCurveTo(-30, -8, -40, 8, -38, 20);
    ctx.bezierCurveTo(-36, 35, -18, 43, 0, 43);
    ctx.bezierCurveTo(18, 43, 36, 35, 38, 20);
    ctx.bezierCurveTo(40, 8, 30, -8, 14, -20);
    ctx.closePath();
  }
  function stMoneyRufflePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-15, -19);
    ctx.bezierCurveTo(-20, -29, -12, -36, -5, -29);
    ctx.bezierCurveTo(-2, -39, 8, -39, 8, -29);
    ctx.bezierCurveTo(15, -36, 20, -29, 15, -19);
    ctx.closePath();
  }
  function stMoneyCoin(ctx, cx, cy, r) {
    const g = ctx.createLinearGradient(cx, cy - r, cx - r * 0.4, cy + r);
    g.addColorStop(0, '#FFF7BE'); g.addColorStop(0.4, '#FFD84F'); g.addColorStop(0.8, '#F2A81E'); g.addColorStop(1, '#D88A0E');
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#A9680D'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
    ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(170,104,13,0.72)'; ctx.stroke();
    stSparkle4(ctx, cx, cy, r * 0.46, 0, 'rgba(255,252,220,0.95)', null);
    ctx.beginPath(); ctx.ellipse(cx - r * 0.36, cy - r * 0.42, r * 0.3, r * 0.16, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fill();
  }
  function stMoney(ctx, tick) {
    const coins = [[26, -30, 12], [-27, -30, 10.5], [2, -35, 8.5]];
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 13;
    stMoneyBagPath(ctx); ctx.stroke(); ctx.fill();
    ctx.lineWidth = 12;
    stMoneyRufflePath(ctx); ctx.stroke(); ctx.fill();
    rr(ctx, -16, -23, 32, 9, 4.5); ctx.lineWidth = 11; ctx.stroke(); ctx.fill();
    for (let i = 0; i < coins.length; i++) {
      ctx.beginPath(); ctx.arc(coins[i][0], coins[i][1], coins[i][2] + 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // 2) 주머니 몸통
    const bg = ctx.createRadialGradient(-14, 6, 4, 0, 12, 52);
    bg.addColorStop(0, '#FFF5B8'); bg.addColorStop(0.45, '#FFD24D'); bg.addColorStop(0.85, '#EFA11A'); bg.addColorStop(1, '#D88A0E');
    stMoneyBagPath(ctx); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#A9680D'; ctx.stroke();
    // 3) 목 주름 (주름진 윗부분)
    const rg2 = ctx.createLinearGradient(0, -39, 0, -18);
    rg2.addColorStop(0, '#FFF6BE'); rg2.addColorStop(1, '#F6B52A');
    stMoneyRufflePath(ctx); ctx.fillStyle = rg2; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#A9680D'; ctx.stroke();
    // 4) 빨간 끈 + 매듭
    const tg = ctx.createLinearGradient(0, -23, 0, -14);
    tg.addColorStop(0, '#FF8699'); tg.addColorStop(1, '#E32647');
    rr(ctx, -16, -23, 32, 9, 4.5); ctx.fillStyle = tg; ctx.fill();
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#A31633'; ctx.stroke();
    [-1, 1].forEach(function (s) {
      ctx.save(); ctx.scale(s, 1); ctx.translate(-1, -18.5);
      ctx.beginPath(); ctx.moveTo(-2, -2); ctx.bezierCurveTo(-9, -10, -17, -8, -16, -1); ctx.bezierCurveTo(-15, 4, -7, 3, -2, 1); ctx.closePath();
      ctx.fillStyle = tg; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#A31633'; ctx.stroke();
      ctx.restore();
    });
    ctx.beginPath(); ctx.arc(0, -18.5, 4.6, 0, Math.PI * 2); ctx.fillStyle = '#FF5B74'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#A31633'; ctx.stroke();
    // 5) 금화 3닢
    for (let i = 0; i < coins.length; i++) stMoneyCoin(ctx, coins[i][0], coins[i][1], coins[i][2]);
    // 6) 젤리 광택
    ctx.save(); ctx.beginPath(); ctx.ellipse(-19, 16, 7, 14, 0.28, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(-24, 1, 2.6, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    stSparkle4(ctx, -33, 26, 4.4, 0.2, 'rgba(255,255,255,0.92)', null);
    stSparkle4(ctx, 32, 20, 3.6, -0.2, 'rgba(255,246,190,0.95)', null);
  }

  // ---- 14) 🔥 불꽃 — 대박 기운 활활 귀여운 불꽃 (100×100 단위 상자)
  function stFireOuterPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(2, -44);
    ctx.bezierCurveTo(10, -33, 14, -27, 22, -18);
    ctx.bezierCurveTo(31, -7, 34, 6, 29, 19);
    ctx.bezierCurveTo(23, 33, 12, 42, 0, 42);
    ctx.bezierCurveTo(-12, 42, -24, 33, -29, 19);
    ctx.bezierCurveTo(-34, 6, -30, -8, -22, -18);
    ctx.bezierCurveTo(-17, -24, -14, -32, -19, -39);
    ctx.bezierCurveTo(-10, -37, -4, -41, 2, -44);
    ctx.closePath();
  }
  function stFireInnerPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.bezierCurveTo(6, -7, 16, 1, 16, 14);
    ctx.bezierCurveTo(16, 27, 8, 35, 0, 35);
    ctx.bezierCurveTo(-8, 35, -16, 27, -16, 14);
    ctx.bezierCurveTo(-16, 2, -8, -7, 0, -16);
    ctx.closePath();
  }
  function stFire(ctx, tick) {
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13;
    stFireOuterPath(ctx); ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 겉불꽃
    const og = ctx.createLinearGradient(0, -44, 0, 42);
    og.addColorStop(0, '#FFE15A'); og.addColorStop(0.35, '#FFA524'); og.addColorStop(0.75, '#FF6B1E'); og.addColorStop(1, '#E8401A');
    stFireOuterPath(ctx); ctx.fillStyle = og; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#B8370E'; ctx.stroke();
    // 3) 속불꽃 (귀여운 얼굴)
    const ig = ctx.createRadialGradient(0, 20, 2, 0, 16, 30);
    ig.addColorStop(0, '#FFFDE0'); ig.addColorStop(0.5, '#FFE95E'); ig.addColorStop(1, '#FFB61F');
    stFireInnerPath(ctx); ctx.fillStyle = ig; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#E58A12'; ctx.stroke();
    // 얼굴 — 눈 2개(초롱초롱) · 볼 · 미소
    [-6.5, 6.5].forEach(function (ex) {
      ctx.beginPath(); ctx.ellipse(ex, 12.5, 2.7, 3.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#5B2408'; ctx.fill();
      ctx.beginPath(); ctx.arc(ex - 0.9, 11.3, 1, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    });
    ctx.beginPath(); ctx.arc(-12, 18.5, 3.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,110,110,0.5)'; ctx.fill();
    ctx.beginPath(); ctx.arc(12, 18.5, 3.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,110,110,0.5)'; ctx.fill();
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#5B2408'; ctx.lineWidth = 1.9;
    ctx.beginPath(); ctx.arc(0, 16.5, 4.2, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); ctx.restore();
    // 4) 겉불꽃 광택 + 반짝
    ctx.save(); ctx.beginPath(); ctx.ellipse(-15, 0, 4, 9, 0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill(); ctx.restore();
    stSparkle4(ctx, -32, -26, 6.5, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, 33, -20, 4.4, -0.2, 'rgba(255,255,255,0.92)', null);
    stSparkle4(ctx, 30, 30, 3.2, 0.3, 'rgba(255,246,190,0.95)', null);
  }

  // ---- 15) 👍 엄지척 — 최고예요! 통통 둥근 손가락 마디 + 볼록 엄지 + 깔끔한 파란 소매 커프스 (100×100 단위 상자)
  function stThumb(ctx, tick) {
    const THROT = -0.12, THX = -2, THY = 4;   // 볼록 엄지 기울기·기준점
    // 1) 흰 다이컷 + 그림자 (소매 커프스·통통 둥근 주먹·볼록 엄지)
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13;
    rr(ctx, -46, 6, 24, 34, 12); ctx.stroke(); ctx.fill();
    rr(ctx, -28, 2, 70, 42, 21); ctx.stroke(); ctx.fill();
    ctx.save(); ctx.translate(THX, THY); ctx.rotate(THROT); rr(ctx, -15, -44, 30, 52, 15); ctx.stroke(); ctx.fill(); ctx.restore();
    ctx.restore();
    // 2) 파란 소매 커프스 (주먹 뒤) — 둥글한 원통 + 옅은 주름 2줄
    const sg = ctx.createLinearGradient(0, 6, 0, 40);
    sg.addColorStop(0, '#C6E9FF'); sg.addColorStop(0.5, '#7EBFF2'); sg.addColorStop(1, '#4C97DB');
    rr(ctx, -46, 6, 24, 34, 12); ctx.fillStyle = sg; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#2F6FA8'; ctx.stroke();
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.62)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-36.5, 14); ctx.quadraticCurveTo(-32.5, 23, -36.5, 32); ctx.stroke();
    ctx.strokeStyle = 'rgba(47,111,168,0.32)'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(-27.5, 11); ctx.lineTo(-27.5, 35); ctx.stroke();
    ctx.restore();
    // 3) 주먹 — 통통 둥글한 황금빛 젤리
    const fg = ctx.createLinearGradient(0, 2, 0, 44);
    fg.addColorStop(0, '#FFF5B0'); fg.addColorStop(0.42, '#FFD857'); fg.addColorStop(1, '#EDA215');
    rr(ctx, -28, 2, 70, 42, 21); ctx.fillStyle = fg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    // 통통한 손가락 마디 4개 — 둥글게 휘는 홈 3줄 + 마디 윗면 하이라이트
    ctx.save(); ctx.lineCap = 'round';
    [4, 20, 36].forEach(function (x) {
      ctx.strokeStyle = '#C07E12'; ctx.lineWidth = 2.3;
      ctx.beginPath(); ctx.moveTo(x, 12); ctx.quadraticCurveTo(x + 3.4, 24, x, 36); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x - 3.4, 15); ctx.quadraticCurveTo(x - 0.9, 24, x - 3.4, 33); ctx.stroke();
    });
    ctx.restore();
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,0.5)';
    [[12, 10.5, 5.2, 2.3], [28, 10.5, 5.2, 2.3]].forEach(function (hl) {
      ctx.beginPath(); ctx.ellipse(hl[0], hl[1], hl[2], hl[3], -0.12, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    // 4) 볼록 엄지 — 위는 동그랗게 솟고 아래는 주먹에 자연스럽게 이어지는 통통 캡슐
    ctx.save(); ctx.translate(THX, THY); ctx.rotate(THROT);
    const tg = ctx.createLinearGradient(0, -44, 0, 8);
    tg.addColorStop(0, '#FFFACB'); tg.addColorStop(0.42, '#FFDC5C'); tg.addColorStop(1, '#F0A518');
    rr(ctx, -15, -44, 30, 52, 15); ctx.fillStyle = tg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    // 엄지 밑동 그늘 (주먹과 만나는 자리) + 젤리 광택 + 손톱 하이라이트
    ctx.save(); rr(ctx, -15, -44, 30, 52, 15); ctx.clip();
    const sh = ctx.createLinearGradient(0, -8, 0, 8);
    sh.addColorStop(0, 'rgba(190,112,8,0)'); sh.addColorStop(1, 'rgba(190,112,8,0.30)');
    ctx.fillStyle = sh; ctx.fillRect(-16, -8, 32, 16);
    ctx.restore();
    ctx.beginPath(); ctx.ellipse(-5, -24, 4.2, 11, 0.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.66)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -32, 3.6, 5.6, -0.15, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.42)'; ctx.fill();
    ctx.restore();
    // 주먹 윗 광택
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20, 7); ctx.quadraticCurveTo(33, 6.5, 38, 12); ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.arc(-19, 22, 3, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    // 5) 반짝
    stSparkle4(ctx, 37, -24, 6.5, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, -33, -18, 4.4, -0.2, 'rgba(255,255,255,0.9)', null);
    stSparkle4(ctx, 16, -40, 3.6, 0.3, 'rgba(255,246,190,0.95)', null);
  }

  // ---- 16) 💋 뽀뽀 — 가족·연인 사랑 핑크 입술 마크 (100×76 단위 상자)
  function stKissUpperPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.bezierCurveTo(-34, -13, -21, -20, -10, -15);
    ctx.quadraticCurveTo(-4, -12, 0, -7);
    ctx.quadraticCurveTo(4, -12, 10, -15);
    ctx.bezierCurveTo(21, -20, 34, -13, 42, 0);
    ctx.bezierCurveTo(29, 4, 17, 4, 8, 1);
    ctx.quadraticCurveTo(2, -1, 0, 3);
    ctx.quadraticCurveTo(-2, -1, -8, 1);
    ctx.bezierCurveTo(-17, 4, -29, 4, -42, 0);
    ctx.closePath();
  }
  function stKissLowerPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-40, 2);
    ctx.bezierCurveTo(-28, 7, -15, 5, -6, 2);
    ctx.quadraticCurveTo(0, 0.5, 6, 2);
    ctx.bezierCurveTo(15, 5, 28, 7, 40, 2);
    ctx.bezierCurveTo(32, 18, 17, 29, 0, 29);
    ctx.bezierCurveTo(-17, 29, -32, 18, -40, 2);
    ctx.closePath();
  }
  function stKiss(ctx, tick) {
    ctx.save(); ctx.translate(0, -3);
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#FFFFFF'; ctx.fillStyle = '#FFFFFF'; ctx.lineWidth = 13;
    stKissUpperPath(ctx); ctx.stroke(); ctx.fill();
    stKissLowerPath(ctx); ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 윗입술
    const ug = ctx.createLinearGradient(0, -20, 0, 4);
    ug.addColorStop(0, '#FF86A8'); ug.addColorStop(0.5, '#F2416E'); ug.addColorStop(1, '#D31C4A');
    stKissUpperPath(ctx); ctx.fillStyle = ug; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#A51038'; ctx.stroke();
    // 3) 아랫입술
    const lg = ctx.createLinearGradient(0, 0, 0, 29);
    lg.addColorStop(0, '#F54574'); lg.addColorStop(0.45, '#FF6E96'); lg.addColorStop(1, '#CE1946');
    stKissLowerPath(ctx); ctx.fillStyle = lg; ctx.fill();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#A51038'; ctx.stroke();
    // 4) 젤리 광택
    ctx.beginPath(); ctx.ellipse(-13, 14, 10.5, 4.4, -0.12, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(16, 13, 4.2, 1.9, 0.15, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.38)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-21, -9, 6.5, 2.4, -0.35, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.restore();
    // 5) 반짝
    stSparkle4(ctx, 34, -25, 7, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,220,235,0.9)');
    stSparkle4(ctx, -35, 20, 4.2, -0.2, 'rgba(255,255,255,0.9)', null);
  }


  // ---- 17) 🎉 팡파레 — 고깔에서 리본·별이 톡 터지는 파티 폭죽 (100×96 단위 상자 · 2026-12-29 al)
  function stPopperConePath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-24, -19);
    ctx.quadraticCurveTo(-10, 10, 0, 40);
    ctx.quadraticCurveTo(11, 10, 24, -19);
    ctx.ellipse(0, -19, 24, 8.5, 0, 0, Math.PI * 2);
    ctx.closePath();
  }
  function stPopperRibbon(ctx, which) {
    ctx.beginPath();
    if (which === 0) { ctx.moveTo(-13, -23); ctx.bezierCurveTo(-25, -36, -16, -50, -28, -63); }
    else if (which === 1) { ctx.moveTo(0, -25); ctx.bezierCurveTo(9, -40, -7, -54, 3, -70); }
    else { ctx.moveTo(13, -23); ctx.bezierCurveTo(25, -36, 16, -50, 27, -62); }
  }
  function stPartyPopper(ctx, tick) {
    ctx.save(); ctx.translate(-8.97, 5.66); ctx.scale(0.92, 0.92);
    ctx.save(); ctx.translate(-13, 17); ctx.rotate(0.62);
    const stars = [[-30, -70, 8.5, 0.3], [25, -72, 8.0, -0.2], [2, -79, 5.6, 0.1], [34, -48, 4.2, 0.4], [-34, -46, 4.0, 0.1]];
    const dots = [[14, -61, 3.1], [-17, -57, 2.8], [11, -82, 2.4], [-8, -76, 2.2]];
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF';
    stPopperConePath(ctx); ctx.lineWidth = 13; ctx.stroke(); ctx.fill();
    [0, 1, 2].forEach(function (i) { stPopperRibbon(ctx, i); ctx.lineWidth = 17; ctx.stroke(); });
    stars.forEach(function (s) { ctx.beginPath(); ctx.arc(s[0], s[1], s[2] + 5.5, 0, Math.PI * 2); ctx.fill(); });
    dots.forEach(function (d) { ctx.beginPath(); ctx.arc(d[0], d[1], d[2] + 4.6, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
    // 2) 고깔 — 골드 + 핑크 사선 줄무늬
    ctx.save(); stPopperConePath(ctx); ctx.clip();
    const cg = ctx.createLinearGradient(-20, -28, 16, 42);
    cg.addColorStop(0, '#FFF3B0'); cg.addColorStop(0.45, '#FFD452'); cg.addColorStop(1, '#F29A1E');
    ctx.fillStyle = cg; ctx.fillRect(-30, -30, 60, 76);
    ctx.fillStyle = 'rgba(255,84,128,0.88)';
    for (let i = -3; i < 4; i++) {
      ctx.save(); ctx.translate(0, 6); ctx.rotate(-0.62);
      ctx.fillRect(-40, i * 15 - 4.5, 80, 9); ctx.restore();
    }
    ctx.restore();
    stPopperConePath(ctx); ctx.lineWidth = 2.6; ctx.strokeStyle = '#B06A18'; ctx.stroke();
    // 3) 입구 타원 (안쪽 어두운 금빛)
    ctx.beginPath(); ctx.ellipse(0, -19, 24, 8.5, 0, 0, Math.PI * 2);
    const eg = ctx.createLinearGradient(0, -28, 0, -10);
    eg.addColorStop(0, '#FFE9A0'); eg.addColorStop(0.55, '#E98B1A'); eg.addColorStop(1, '#A85A10');
    ctx.fillStyle = eg; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#9C5910'; ctx.stroke();
    // 4) 리본 3가닥
    const rc = ['#FF5E7E', '#3FC8C0', '#FFC12E'];
    const rs = ['#A81E3E', '#1B7C78', '#A86A08'];
    [0, 1, 2].forEach(function (i) {
      stPopperRibbon(ctx, i); ctx.lineWidth = 6.4; ctx.strokeStyle = rc[i]; ctx.lineCap = 'round'; ctx.stroke();
      ctx.lineWidth = 1.6; ctx.strokeStyle = rs[i]; ctx.stroke();
    });
    // 5) 별 + 콘페티
    stars.forEach(function (s, i) {
      if (i < 3) stSparkle4(ctx, s[0], s[1], s[2], s[3], ['#FFFDE0', '#FFE066', '#F2A51A'], null);
      else { ctx.beginPath(); ctx.arc(s[0], s[1], s[2], 0, Math.PI * 2); ctx.fillStyle = i === 3 ? '#FF6E96' : '#4FD1C5'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(90,50,20,0.45)'; ctx.stroke(); }
    });
    dots.forEach(function (d, i) {
      ctx.beginPath(); ctx.arc(d[0], d[1], d[2], 0, Math.PI * 2);
      ctx.fillStyle = ['#4FD1C5', '#FFD166', '#FF8CA6', '#7B8CFF'][i % 4]; ctx.fill();
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(90,50,20,0.4)'; ctx.stroke();
    });
    // 6) 하이라이트
    ctx.beginPath(); ctx.ellipse(-13, 2, 3.4, 14, 0.24, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
    ctx.restore();
    stSparkle4(ctx, 30, 30, 5.2, 0.25, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    ctx.restore();
  }

  // ---- 18) 🎺 트럼펫 — 황금 나팔 + 작은 음표 (100×86 단위 상자 · 2026-12-29 al)
  function stTrumpetBellPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.quadraticCurveTo(30, -10, 39, -25);
    ctx.ellipse(39, 0, 8.5, 25, 0, -Math.PI / 2, Math.PI / 2, false);
    ctx.quadraticCurveTo(30, 10, 10, 8);
    ctx.closePath();
  }
  function stTrumpetNote(ctx, x, y, s, flat) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.rotate(-0.18);
    // 머리
    ctx.beginPath(); ctx.ellipse(0, 0, 6.2, 4.6, -0.42, 0, Math.PI * 2); ctx.fillStyle = '#5A3A1E'; ctx.fill();
    // 기둥 + 깃
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(5.1, -0.6); ctx.lineTo(5.1, -22); ctx.strokeStyle = '#5A3A1E'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5.1, -22); ctx.quadraticCurveTo(14, -19, 13.5, -8); ctx.quadraticCurveTo(11, -14, 5.1, -15); ctx.closePath();
    ctx.fillStyle = '#5A3A1E'; ctx.fill();
    ctx.restore();
  }
  function stTrumpet(ctx, tick) {
    ctx.save(); ctx.translate(1.45, 15.4); ctx.scale(0.88, 0.88);
    const notes = [[8, -40, 1.0], [32, -50, 0.82]];
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 13;
    rr(ctx, -46, -7, 60, 14, 7); ctx.stroke(); ctx.fill();
    stTrumpetBellPath(ctx); ctx.stroke(); ctx.fill();
    rr(ctx, -50, -6, 10, 12, 5); ctx.stroke(); ctx.fill();
    [-16, -2, 12].forEach(function (vx) {
      rr(ctx, vx - 4.5, -19, 9, 16, 3.5); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
      ctx.beginPath(); ctx.arc(vx, -22, 6, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    // 2) 관 + 마우스피스
    const tg = ctx.createLinearGradient(0, -8, 0, 8);
    tg.addColorStop(0, '#FFF7BE'); tg.addColorStop(0.42, '#FFD64E'); tg.addColorStop(1, '#EC9A0E');
    rr(ctx, -46, -7, 60, 14, 7); ctx.fillStyle = tg; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#B3741A'; ctx.stroke();
    rr(ctx, -50, -6, 10, 12, 5); ctx.fillStyle = '#FFE27A'; ctx.fill();
    ctx.lineWidth = 2.3; ctx.strokeStyle = '#B3741A'; ctx.stroke();
    // 3) 벨 (나팔 입구)
    const bg = ctx.createLinearGradient(10, -26, 46, 26);
    bg.addColorStop(0, '#FFF9CC'); bg.addColorStop(0.4, '#FFD95A'); bg.addColorStop(0.8, '#F5AE22'); bg.addColorStop(1, '#E08E0A');
    stTrumpetBellPath(ctx); ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#B3741A'; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(39, 1, 5.2, 19, 0, 0, Math.PI * 2);
    const hg = ctx.createLinearGradient(34, -18, 44, 18);
    hg.addColorStop(0, '#FFE9A0'); hg.addColorStop(0.5, '#D6820E'); hg.addColorStop(1, '#9A5A08');
    ctx.fillStyle = hg; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#8A5210'; ctx.stroke();
    // 4) 밸브 3개
    [-16, -2, 12].forEach(function (vx) {
      const vg = ctx.createLinearGradient(0, -19, 0, -3);
      vg.addColorStop(0, '#FFF3AE'); vg.addColorStop(1, '#F0A61A');
      rr(ctx, vx - 4.5, -19, 9, 16, 3.5); ctx.fillStyle = vg; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#A6690E'; ctx.stroke();
      const pg = ctx.createRadialGradient(vx - 1.8, -24, 0.6, vx, -22, 6.6);
      pg.addColorStop(0, '#FFFFFF'); pg.addColorStop(0.5, '#FFD95A'); pg.addColorStop(1, '#DE8E0C');
      ctx.beginPath(); ctx.arc(vx, -22, 5.6, 0, Math.PI * 2); ctx.fillStyle = pg; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    });
    // 5) 관 하이라이트 + 반짝
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-38, -3); ctx.lineTo(8, -3); ctx.stroke(); ctx.restore();
    ctx.beginPath(); ctx.ellipse(-30, 3.2, 3.2, 1.6, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
    // 6) 작은 음표 2개
    notes.forEach(function (n) { stTrumpetNote(ctx, n[0], n[1], n[2]); });
    stSparkle4(ctx, -34, -28, 6.2, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, 44, 22, 4.2, -0.2, 'rgba(255,246,190,0.95)', null);
    ctx.restore();
  }

  // ---- 19) 🎈 풍선 — 통통한 레드·골드 파티 풍선 + 곡선 줄 (100×124 단위 상자 · 2026-12-29 al)
  function stBalloon(ctx, tick) {
    const b1 = { cx: 19, cy: -30, rx: 20, ry: 24, rot: 0.14 };   // 뒤 — 골드 풍선
    const b2 = { cx: -10, cy: -20, rx: 29, ry: 34, rot: -0.1 };  // 앞 — 레드 풍선
    function str1(c) { c.beginPath(); c.moveTo(b1.cx - 1, b1.cy + b1.ry + 2); c.bezierCurveTo(b1.cx + 9, -2, b1.cx - 8, 14, b1.cx + 3, 30); }
    function str2(c) { c.beginPath(); c.moveTo(b2.cx + 1, b2.cy + b2.ry + 6); c.bezierCurveTo(b2.cx + 14, 20, b2.cx - 12, 34, b2.cx + 2, 54); }
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF';
    ctx.save(); ctx.translate(b1.cx, b1.cy); ctx.rotate(b1.rot); ctx.beginPath(); ctx.ellipse(0, 0, b1.rx + 6, b1.ry + 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    str1(ctx); ctx.lineWidth = 11; ctx.stroke();
    ctx.save(); ctx.translate(b2.cx, b2.cy); ctx.rotate(b2.rot); ctx.beginPath(); ctx.ellipse(0, 0, b2.rx + 6, b2.ry + 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.moveTo(b2.cx - 6, b2.cy + b2.ry + 2); ctx.lineTo(b2.cx + 8, b2.cy + b2.ry + 2); ctx.lineTo(b2.cx + 1, b2.cy + b2.ry + 10); ctx.closePath(); ctx.lineWidth = 10; ctx.stroke(); ctx.fill();
    str2(ctx); ctx.lineWidth = 11; ctx.stroke();
    ctx.restore();
    // 2) 골드 풍선 (뒤)
    ctx.save(); ctx.translate(b1.cx, b1.cy); ctx.rotate(b1.rot);
    const gg = ctx.createRadialGradient(-7, -8, 2, 0, 0, b1.rx * 1.25);
    gg.addColorStop(0, '#FFF9D0'); gg.addColorStop(0.45, '#FFD452'); gg.addColorStop(1, '#E08E0A');
    ctx.beginPath(); ctx.ellipse(0, 0, b1.rx, b1.ry, 0, 0, Math.PI * 2); ctx.fillStyle = gg; ctx.fill();
    ctx.lineWidth = 2.3; ctx.strokeStyle = '#A8690E'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-4, b1.ry - 1); ctx.lineTo(4, b1.ry - 1); ctx.lineTo(0, b1.ry + 6); ctx.closePath(); ctx.fillStyle = '#F2A81E'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-7, -9, 4.4, 8.5, -0.35, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    ctx.restore();
    str1(ctx); ctx.lineWidth = 2.4; ctx.strokeStyle = '#B98A34'; ctx.stroke();
    // 3) 레드 풍선 (앞)
    ctx.save(); ctx.translate(b2.cx, b2.cy); ctx.rotate(b2.rot);
    const rg = ctx.createRadialGradient(-10, -13, 3, 0, 0, b2.rx * 1.3);
    rg.addColorStop(0, '#FF9CAC'); rg.addColorStop(0.4, '#F2415F'); rg.addColorStop(1, '#B90F32');
    ctx.beginPath(); ctx.ellipse(0, 0, b2.rx, b2.ry, 0, 0, Math.PI * 2); ctx.fillStyle = rg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#8E0B28'; ctx.stroke();
    // 매듭
    ctx.beginPath(); ctx.moveTo(-6, b2.ry - 2); ctx.lineTo(6, b2.ry - 2); ctx.lineTo(0, b2.ry + 6); ctx.closePath();
    ctx.fillStyle = '#E02646'; ctx.fill(); ctx.lineWidth = 2.2; ctx.strokeStyle = '#8E0B28'; ctx.stroke();
    // 젤리 광택
    ctx.beginPath(); ctx.ellipse(-11, -12, 6.5, 12.5, -0.36, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, 12, 3.6, 6, 0.5, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
    ctx.beginPath(); ctx.arc(-19, 2, 2.2, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    ctx.restore();
    str2(ctx); ctx.lineWidth = 2.4; ctx.strokeStyle = '#8E3A46'; ctx.stroke();
    // 4) 반짝
    stSparkle4(ctx, -37, -44, 6.4, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,230,240,0.9)');
    stSparkle4(ctx, 38, -54, 4.6, -0.2, 'rgba(255,250,214,0.98)', null);
    stSparkle4(ctx, 36, 16, 3.6, 0.3, 'rgba(255,246,190,0.95)', null);
  }

  // ---- 20) 🏆 트로피 — 반짝이는 황금 챔피언 컵 (100×100 단위 상자 · 2026-12-29 al)
  function stTrophyCupPath(ctx) {
    ctx.beginPath();
    ctx.moveTo(-25, -34);
    ctx.lineTo(25, -34);
    ctx.bezierCurveTo(25, -8, 15, 2, 0, 5);
    ctx.bezierCurveTo(-15, 2, -25, -8, -25, -34);
    ctx.closePath();
  }
  function stTrophyHandle(ctx, s) {
    ctx.save(); ctx.scale(s, 1);
    ctx.beginPath();
    ctx.moveTo(-24, -28);
    ctx.bezierCurveTo(-41, -29, -43, -6, -17, -2);
    ctx.restore();
  }
  function stTrophy(ctx, tick) {
    // 1) 흰 다이컷 + 그림자
    ctx.save();
    ctx.shadowColor = 'rgba(60,35,15,0.30)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4.5;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#FFFFFF';
    [-1, 1].forEach(function (s) { stTrophyHandle(ctx, s); ctx.lineWidth = 19; ctx.stroke(); });
    stTrophyCupPath(ctx); ctx.lineWidth = 13; ctx.stroke(); ctx.fill();
    rr(ctx, -30, -42, 60, 11, 5.5); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    rr(ctx, -7, 4, 14, 14, 3); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    rr(ctx, -13, 16, 26, 6, 3); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    rr(ctx, -21, 21, 42, 10, 4); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    rr(ctx, -28, 31, 56, 12, 5); ctx.lineWidth = 12; ctx.stroke(); ctx.fill();
    ctx.restore();
    // 2) 손잡이 2개
    [-1, 1].forEach(function (s) {
      stTrophyHandle(ctx, s);
      const hg2 = ctx.createLinearGradient(s * 24, -30, s * 44, 0);
      hg2.addColorStop(0, '#FFE47A'); hg2.addColorStop(1, '#E99E14');
      ctx.lineWidth = 6.4; ctx.strokeStyle = hg2; ctx.stroke();
      ctx.lineWidth = 1.8; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    });
    // 3) 컵 몸통
    const cg = ctx.createLinearGradient(-26, -34, 26, 6);
    cg.addColorStop(0, '#FFF8C4'); cg.addColorStop(0.4, '#FFD64E'); cg.addColorStop(0.8, '#F3A91E'); cg.addColorStop(1, '#D88E0C');
    stTrophyCupPath(ctx); ctx.fillStyle = cg; ctx.fill();
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    // 4) 입구 테두리
    const rg = ctx.createLinearGradient(0, -42, 0, -31);
    rg.addColorStop(0, '#FFFBE0'); rg.addColorStop(0.5, '#FFD95A'); rg.addColorStop(1, '#E99E14');
    rr(ctx, -30, -42, 60, 11, 5.5); ctx.fillStyle = rg; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    // 5) 기둥 + 받침
    const sg = ctx.createLinearGradient(-7, 4, 7, 18);
    sg.addColorStop(0, '#FFF3AE'); sg.addColorStop(0.5, '#FFC93C'); sg.addColorStop(1, '#D88E0C');
    rr(ctx, -7, 4, 14, 14, 3); ctx.fillStyle = sg; ctx.fill(); ctx.lineWidth = 2.3; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    rr(ctx, -13, 16, 26, 6, 3); ctx.fillStyle = '#FFD95A'; ctx.fill(); ctx.stroke();
    const b1 = ctx.createLinearGradient(0, 21, 0, 31);
    b1.addColorStop(0, '#FFE47A'); b1.addColorStop(1, '#E99E14');
    rr(ctx, -21, 21, 42, 10, 4); ctx.fillStyle = b1; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#A6690E'; ctx.stroke();
    const b2 = ctx.createLinearGradient(0, 31, 0, 43);
    b2.addColorStop(0, '#F7C43C'); b2.addColorStop(1, '#B8740C');
    rr(ctx, -28, 31, 56, 12, 5); ctx.fillStyle = b2; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = '#8E5708'; ctx.stroke();
    // 6) 컵 별 + 하이라이트
    stSparkle4(ctx, 0, -17, 11.5, 0, ['#FFFDE0', '#FFF3A0', '#FFC93C'], null);
    ctx.beginPath(); ctx.ellipse(-15, -18, 4.2, 10, 0.16, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -1, 3, 5.6, -0.4, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fill();
    // 7) 반짝
    stSparkle4(ctx, -38, -40, 6.8, 0.2, 'rgba(255,255,255,0.95)', 'rgba(255,240,170,0.9)');
    stSparkle4(ctx, 38, -30, 4.8, -0.2, 'rgba(255,250,214,0.98)', null);
    stSparkle4(ctx, 34, 20, 3.8, 0.3, 'rgba(255,246,190,0.95)', null);
  }

  const STICKER_ART = { crown: stCrown, shades: stShades, heart: stHeart, star: stStar, bok: stBok, flower: stFlower, bow: stBow, sparkle: stSparkleArt,
    party: stParty, clover: stClover, cake: stCake, gift: stGift, money: stMoney, fire: stFire, thumb: stThumb, kiss: stKiss,
    party_popper: stPartyPopper, trumpet: stTrumpet, balloon: stBalloon, trophy: stTrophy };

  // 스티커 1개를 지금 좌표에 그린다 — drawSticker(ctx, st, tick, 선택 테두리 여부, anim)
  //   · 20261229ao: anim = { idx } 이면 12fps 스톱모션 까딱까딱 · 20261229aq: 약 1.6배 경쾌하게 (회전 ±0.075rad ≈ ±4.3° · 위아래 ±3.5px · 스티커마다 위상 idx 로 살짝 어긋나게)
  //   · anim = null 이면 정지 (정적 사진 출력 · 선택/드래그 중)
  function drawSticker(ctx, st, tick, sel, anim) {
    const d = STICKER_DEFS[st.kind];
    if (!d) return null;
    if (!STICKER_ART[st.kind]) return drawStickerImg(ctx, st, d, tick, sel, anim);   // 20261230as: 양모 이미지(겨울·스포츠) · 20261231bx: 캐릭터 스티커
    const pulse = st.kind === 'sparkle' ? (1 + 0.05 * Math.sin(tick * 0.45)) : (st.kind === 'fire' ? (1 + 0.035 * Math.sin(tick * 0.5)) : 1);   // 반짝이·불꽃만 살랑살랑 (tick 결정적 → 미리보기·영상 동일)
    const size = st.size * pulse;
    const h = size * (d.h / d.w);
    // 20261229ao: 스톱모션 까딱까딱 — 12fps 양자화된 시간(초)으로 회전·바운스
    let rotW = 0, bounceY = 0;
    if (anim) {
      const stepT = Math.floor(tick) / 12;   // 12fps 스텝 (한 프레임 = 1/12초)
      rotW = 0.075 * Math.sin(stepT * 4.6 + (anim.idx || 0) * 1.9);
      bounceY = 3.5 * Math.sin(stepT * 5.4 + (anim.idx || 0) * 1.3);
    }
    ctx.save();
    ctx.translate(st.x, st.y + bounceY);
    ctx.rotate((st.rot || 0) + rotW);
    ctx.scale(size / 100, size / 100);
    STICKER_ART[st.kind](ctx, tick);
    ctx.restore();
    if (sel) {
      // 선택 표시 — 미리보기 전용(출력에는 안 찍힌다): 흰 테두리 + 분홍 점선
      const hw = size / 2 + 8, hh = h / 2 + 8;
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot || 0);
      rr(ctx, -hw, -hh, hw * 2, hh * 2, 14);
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.setLineDash([]); ctx.stroke();
      rr(ctx, -hw, -hh, hw * 2, hh * 2, 14);
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#EE6F8E'; ctx.setLineDash([8, 5]); ctx.lineDashOffset = -tick * 0.7; ctx.stroke();
      ctx.restore();
    }
    return { id: st.id, kind: st.kind, x: st.x, y: st.y, w: size, h: h, rot: st.rot || 0 };
  }

  // ============================================================
  // 20261231bx: 이미지 스티커 — 겨울·새해 / 스포츠(단일 256 WebP) · 캐릭터(투명 스프라이트 crop 정사각)
  //   · 기존 벡터 스티커와 똑같은 12fps 까딱까닥(회전 ±0.075rad · 위아래 ±3.5px)
  //   · 캐릭터는 d.crop 상자(알파 실측 박스)만 잘라 정사각 칸에 꽉 차게 — 칩 썸네일과 같은 구도
  //   · tick 결정함수라 미리보기·영상 동일 · 정적 사진은 anim=null (정지)
  // ============================================================
  function drawStickerImg(ctx, st, d, tick, sel, anim) {
    const size = st.size;
    const h = size * (d.h / d.w);
    let rotW = 0, bounceY = 0;
    if (anim) {
      const stepT = Math.floor(tick) / 12;   // 12fps 스텝 (한 프레임 = 1/12초) — 기존 벡터 스티커와 같은 까딱까닥
      rotW = 0.075 * Math.sin(stepT * 4.6 + (anim.idx || 0) * 1.9);
      bounceY = 3.5 * Math.sin(stepT * 5.4 + (anim.idx || 0) * 1.3);
    }
    ctx.save();
    ctx.translate(st.x, st.y + bounceY);
    ctx.rotate((st.rot || 0) + rotW);
    stickerImgLoad(d.img);
    const im = stickerImgGet(d.img);
    if (im) {
      if (d.crop) {
        const c = d.crop, sw = c[2] - c[0], sh = c[3] - c[1];
        const k = Math.min(size / sw, size / sh);
        const dw = sw * k, dh = sh * k;
        ctx.drawImage(im, c[0], c[1], sw, sh, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.drawImage(im, -size / 2, -size / 2, size, size);
      }
    }
    ctx.restore();
    if (sel) {
      // 선택 표시 — 미리보기 전용(출력에는 안 찍힌다): 흰 테두리 + 분홍 점선
      const hw = size / 2 + 8, hh = h / 2 + 8;
      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rot || 0);
      rr(ctx, -hw, -hh, hw * 2, hh * 2, 14);
      ctx.lineWidth = 4.5; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.setLineDash([]); ctx.stroke();
      rr(ctx, -hw, -hh, hw * 2, hh * 2, 14);
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#EE6F8E'; ctx.setLineDash([8, 5]); ctx.lineDashOffset = -tick * 0.7; ctx.stroke();
      ctx.restore();
    }
    return { id: st.id, kind: st.kind, x: st.x, y: st.y, w: size, h: h, rot: st.rot || 0 };
  }

  // ============================================================
  // 5. 스테이지 버퍼 · 12fps 루프
  // ============================================================
  const stage = { canvas: null, ctx: null };
  let lastMascot = null;
  let t0 = performance.now(), tickBase = 0, lastTick = -1, dirty = true;

  // ============================================================
  // 5-0. 20261231bw: 편집 캔버스 정지 모드 — 만드는 동안 캐릭터 idle 정지!
  //   · 기본: PREVIEW_REST_TICK 고정 tick → 포즈 전환·깡충·좌우 흔들림 0 (배경·콘페티·종이 보일링도 함께 멈춤)
  //   · 캐릭터 선택·톡·드래그 끝: 약 0.5초(6틱) 한 번만 가볍게 까딱 (wiggleAt)
  //   · [🎬 영상 저장] 인코딩·녹화 중: previewTick = curTick() → 지금처럼 연속 움직임 (저장 MP4·GIF·PNG 출력은 그대로 anim)
  // ============================================================
  const PREVIEW_REST_TICK = 0;
  const WIGGLE_FRAMES = 6;                       // 6틱 × 83.3ms ≈ 0.5초
  const wiggle = { active: false, kind: '', start: 0, frame: -1 };
  function nudgeChar(kind) {
    wiggle.active = true;
    wiggle.kind = kind === 'left' ? 'left' : 'mascot';
    wiggle.start = performance.now();
    wiggle.frame = 0;
    dirty = true;
  }
  function previewTick() {
    if (videoInfo.active) return curTick();      // 영상 저장(녹화·WebCodecs 인코딩) 중에만 연속 움직임
    if (wiggle.active) {
      const f = Math.floor((performance.now() - wiggle.start) / FRAME_MS);
      if (f >= WIGGLE_FRAMES) { wiggle.active = false; wiggle.frame = -1; return PREVIEW_REST_TICK; }
      wiggle.frame = f;
      return PREVIEW_REST_TICK + f;
    }
    return PREVIEW_REST_TICK;
  }
  function wiggleAt(tick) {
    if (!wiggle.active) return null;
    const f = tick - PREVIEW_REST_TICK;
    if (f < 0 || f >= WIGGLE_FRAMES) return null;
    return { kind: wiggle.kind, f: f, u: f / (WIGGLE_FRAMES - 1) };
  }

  function curTick() { return tickBase + Math.floor((performance.now() - t0) / FRAME_MS); }

  function resizeStage() {
    const c = stage.canvas;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    if (!rect.width) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    let bw = Math.max(320, Math.round(rect.width * dpr));
    if (bw > MAX_STAGE_BUF) bw = MAX_STAGE_BUF;
    bw = Math.floor(bw / 8) * 8;              // 짝수·4:3 정확 버퍼 (VP9 yuv420p 안전)
    const bh = bw * STAGE_H / STAGE_W;
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    dirty = true;
  }

  // 20261229aq: lazy 스프라이트가 도착한 '그 순간' 다음 12fps 틱을 기다리지 않고 바로 다시 그린다 — 왼쪽 친구 첫 선택 빈 화면 0ms
  function renderNow() {
    try {
      if (!stage || !stage.ctx || !stage.canvas || !stage.canvas.width || !stage.canvas.height) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      const t = previewTick();
      lastTick = t; dirty = false;
      const m = renderScene(stage.ctx, stage.canvas, t);
      if (m) lastMascot = m;
      if (charBarOpen()) positionCharBar();
      if (frameBarOpen()) positionFrameBar();
      if (leftBarOpen()) positionLeftBar();
      if (leftChoiceOpen()) positionLeftChoice();
    } catch (e) { /* noop */ }
  }
  function afterSpriteLoaded() { dirty = true; renderNow(); }

  function loop() {
    const t = curTick();
    const pv = previewTick();      // 20261231bw: 편집 미리보기는 정지 tick — 영상 저장 중·까딱 순간에만 움직인다
    if (pv !== lastTick || dirty) {
      lastTick = pv; dirty = false;
      const m = renderScene(stage.ctx, stage.canvas, pv);
      if (m) lastMascot = m;
      // 2026-12-29 ah: 플로팅 바(캐릭터 편집 바 · 사진 틀 바)가 열려 있으면 항상 그 대상 바로 아래에 따라온다
      if (charBarOpen()) positionCharBar();
      if (frameBarOpen()) positionFrameBar();
      if (leftBarOpen()) positionLeftBar();
      if (leftChoiceOpen()) positionLeftChoice();
      // 리본이 한 줄↔두 줄로 높이가 바뀌면 리본 편집 바가 새 자리로 따라간다
      if (inline && inline.kind === 'ribbon' && lastRibbon && inline.rh !== lastRibbon.h) { inline.rh = lastRibbon.h; positionInline(); }
      // 영상 녹화 중에는 화면 밖 전용 캔버스에 꼬리표 포함 장면을 그려 그걸 녹화한다
      // (미리보기 화면은 녹화 중에도 꼬리표 없이 깨끗)
      if (videoInfo.active && videoInfo.mode === 'record' && recSurface.canvas) renderScene(recSurface.ctx, recSurface.canvas, t, { stamp: true, anim: true });
    }
    draftWatch();   // 💾 상태가 바뀌었으면 ~300ms debounce 로 자동 임시저장
    requestAnimationFrame(loop);
  }

  // ============================================================
  // 6. 캔버스 위 직접 조작 — 사진 드래그·핀치/휠 확대, 캐릭터 드래그·핀치 확대
  // ============================================================
  function stagePoint(e) {
    const r = stage.canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * STAGE_W / r.width, y: (e.clientY - r.top) * STAGE_H / r.height };
  }
  // 지금 사진 틀의 중심·크기·회전·모양별 반영 폭 (hit 판정 · 바 위치 · 드래그 공용)
  function frameGeomNow() {
    const size = FRAME_GEO.size * (state.frameScale || 1);
    const rot = FRAME_GEO.rot + (state.frameRot || 0);
    const L = frameShapeLayout(state.frameShape, size);
    return { cx: FRAME_GEO.cx + state.frameOx, cy: FRAME_GEO.cy + state.frameOy - autoLiftFrameNow(), size: size, rot: rot, halfW: L.halfW, halfH: L.halfH };
  }
  function hitTarget(p) {
    // 🐾 2026-12-29 ai: 투샷 모드 — 사진 액자는 안 보이므로 왼쪽 친구 → 오른쪽 친구 순으로 잡는다
    if (state.leftMode === 'char') {
      if (lastLeft && Math.abs(p.x - lastLeft.cx) <= lastLeft.halfW + 16 &&
          p.y >= lastLeft.topY - 12 && p.y <= lastLeft.bottomY + 12) return 'leftchar';
      if (lastMascot) {
        if (Math.abs(p.x - lastMascot.cx) <= lastMascot.halfW + 16 &&
            p.y >= lastMascot.topY - 12 && p.y <= lastMascot.bottomY + 12) return 'mascot';
      }
      return null;
    }
    const g = frameGeomNow();
    const dx = p.x - g.cx, dy = p.y - g.cy;
    const c = Math.cos(-g.rot), s = Math.sin(-g.rot);
    const lx = dx * c - dy * s, ly = dx * s + dy * c;
    // 엄지 터치 친화 여유 — 사진 틀 크기 바가 열려 있을 때는 +22 (가장자리·테이프·이름표를 살짝 스쳐도 'photo') ,
    // 닫혀 있을 때는 기존 +12 그대로 (캐릭터 hit 영역을 더 먹지 않게)
    const margin = frameBarOpen() ? 22 : 12;
    if (Math.abs(lx) <= g.halfW + margin && Math.abs(ly) <= g.halfH + margin) return 'photo';
    if (lastMascot) {
      if (Math.abs(p.x - lastMascot.cx) <= lastMascot.halfW + 16 &&
          p.y >= lastMascot.topY - 12 && p.y <= lastMascot.bottomY + 12) return 'mascot';
    }
    return null;
  }
  function clampPhoto() {
    const lim = 0.5 * (state.photoTr.zoom - 1);
    state.photoTr.tx = clamp(state.photoTr.tx, -lim, lim);
    state.photoTr.ty = clamp(state.photoTr.ty, -lim, lim);
  }
  function setPhotoZoom(z) { state.photoTr.zoom = clamp(z, 1, 3); clampPhoto(); dirty = true; }
  function clampChar() {
    const halfW = 185 * state.char.scale;
    const cx = clamp(MASCOT_GEO.mx + state.char.ox, halfW + 10, STAGE_W - halfW * 0.55);
    state.char.ox = clamp(cx - MASCOT_GEO.mx, -560, 220);
    const lift = autoLiftCharNow();   // 화면상 발 위치 기준으로 430~712 클램프 (다줄 리본 lift 포함)
    state.char.oy = clamp(MASCOT_GEO.groundY + state.char.oy - lift, 430, 712) + lift - MASCOT_GEO.groundY;
  }
  function setCharScale(s) { state.char.scale = clamp(s, 0.55, 1.6); clampChar(); dirty = true; }
  // 캐릭터 회전 (↺/↻ ±10° 스텝 · ±40° 한도 · 발꿈치 기준) — 정수 걸음(rotSteps)으로 세어 정확히 0 으로 돌아온다
  function setCharRotSteps(n) {
    const nv = clamp(n, -CHAR_ROT_STEPS_MAX, CHAR_ROT_STEPS_MAX);
    if (nv === state.char.rotSteps) return;
    state.char.rotSteps = nv;
    state.char.rot = Math.round(nv * CHAR_ROT_STEP * 1e6) / 1e6;
    dirty = true;
  }
  function stepCharRot(dir) { setCharRotSteps((state.char.rotSteps || 0) + dir); }
  // ============================================================
  // 🐾 2026-12-29 ai — 왼쪽 친구(투샷 모드) 조작: 크기·회전·뒤집기·이동 · 캐릭터 바꾸기 · 사진 모드로 돌아가기
  //   · 오른쪽 캐릭터(state.char)와 완전 별개 상태(state.leftChar) — 미는 대로 오른쪽 친구는 제자리
  // ============================================================
  function clampLeftChar() {
    const L = state.leftChar;
    const halfW = 185 * L.scale;
    const cx = clamp(LEFT_GEO.mx + L.ox, halfW * 0.55 + 10, STAGE_W - halfW - 10);
    L.ox = cx - LEFT_GEO.mx;
    const lift = autoLiftFrameNow();   // 화면상 발 위치 기준으로 430~712 클램프 (다줄 리본 lift 포함 — 사진 틀과 같은 lift)
    L.oy = clamp(LEFT_GEO.groundY + L.oy - lift, 430, 712) + lift - LEFT_GEO.groundY;
  }
  function setLeftCharScale(s) { state.leftChar.scale = clamp(s, LEFT_SCALE_MIN, LEFT_SCALE_MAX); clampLeftChar(); dirty = true; }
  function setLeftCharRotSteps(n) {
    const nv = clamp(n, -CHAR_ROT_STEPS_MAX, CHAR_ROT_STEPS_MAX);
    if (nv === (state.leftChar.rotSteps || 0)) return;
    state.leftChar.rotSteps = nv;
    state.leftChar.rot = Math.round(nv * CHAR_ROT_STEP * 1e6) / 1e6;
    dirty = true;
  }
  function stepLeftRot(dir) { setLeftCharRotSteps((state.leftChar.rotSteps || 0) + dir); }
  // 왼쪽 친구 스프라이트 lazy load — 오른쪽 캐릭터와 같은 로더를 그대로 쓴다 (추가 이미지 0KB)
  function ensureLeftCharLoaded(key) {
    if (!key || !POSES[key]) return Promise.resolve();
    if (DINO[key]) return ensureDinoLoaded(key);
    if (CUTOUTS[key]) return ensureCutLoaded(key);
    if (LUCKY[key]) return ensureLuckyLoaded(key);
    if (PACKS[key]) return ensurePackLoaded(key);
    const w = WORLD_OF[key], W = WORLDS[w];
    if (W && W.order && !images.poses[key + '_CUT']) {
      return loadImage(W.poses[key].src).then(function (im) { if (im) { images.poses[key + '_CUT'] = im; afterSpriteLoaded(); } });
    }
    if (lazyPosesPending(key)) return ensureLazyPosesLoaded(key);   // 💃 2026-12-30 at: 로지를 왼쪽 친구(투샷)로 고르면 댄스 2동작도 그때 받는다
    return Promise.resolve();
  }
  function setLeftCharKey(key) {
    key = canonChar(key);   // 20261229aq: boya → boya7 (옛 키·딥링크가 와도 왼쪽 친구가 비지 않는다)
    if (!POSES[key]) return;
    state.leftChar.key = key;
    state.leftChar.ox = 0; state.leftChar.oy = -LAYOUT_LIFT; state.leftChar.scale = 1; state.leftChar.flip = 1; state.leftChar.rotSteps = 0; state.leftChar.rot = 0;
    ensureLeftCharLoaded(key);
    dirty = true;
    renderNow();   // 20261229aq: 이미 받아 둔 스프라이트면 그 자리에서 0ms 표시 · 아직 로딩 중이면 onload 콜백이 afterSpriteLoaded() 로 즉시 다시 그린다
  }
  // 왼쪽 자리 모드 전환 — 'photo'(내 사진 액자 · 기본 · 100% 그대로) ↔ 'char'(친구 투샷 · 액자 0px)
  function setLeftMode(mode) {
    const next = mode === 'char' ? 'char' : 'photo';
    if (state.leftMode === next) return;
    state.leftMode = next;
    if (next === 'char') {
      ensureLeftCharLoaded(state.leftChar.key);
      closeFrameBar(); closeCharBar();
    } else {
      closeLeftBar(); closeLeftPicker();
    }
    syncLeftModeUI();
    dirty = true;
  }
  function syncLeftModeUI() {
    const on = state.leftMode === 'char';
    const btn = document.getElementById('left-toggle');
    if (btn) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); btn.classList.toggle('is-on', on); }
    const panel = document.querySelector('.panel');
    if (panel) panel.setAttribute('data-left', state.leftMode);
  }
  // 말풍선(photoTag)을 끌 때 회전 보정용 — 사진 모드는 액자 회전, 투샷 모드는 앵커 회전 0
  function photoTagAnchorRot() { return state.leftMode === 'char' ? 0 : frameGeomNow().rot; }
  // 사진 틀 회전 (↺/↻ ±10° 스텝 · ±180° 한도 · FRAME_GEO.rot 기준 상대)
  function setFrameRotSteps(n) {
    const nv = clamp(n, -FRAME_ROT_STEPS_MAX, FRAME_ROT_STEPS_MAX);
    if (nv === state.frameRotSteps) return;
    state.frameRotSteps = nv;
    state.frameRot = Math.round(nv * FRAME_ROT_STEP * 1e6) / 1e6;
    dirty = true; positionFrameBar();
  }
  function stepFrameRot(dir) { setFrameRotSteps((state.frameRotSteps || 0) + dir); }
  // 사진 틀 모양 5종 전환 (torn · circle · heart · star · polaroid)
  function setFrameShape(shape) {
    if (FRAME_SHAPES.indexOf(shape) < 0 || state.frameShape === shape) return;
    state.frameShape = shape;
    document.querySelectorAll('.shape-btn').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-shape') === shape ? 'true' : 'false');
    });
    // 고른 모양 버튼이 가로 스트립 밖에 있으면 스트립만 가로로 스크롤해 보이게 (세로 스크롤 0)
    const strip = document.querySelector('.frame-shapes');
    const btn = document.querySelector('.shape-btn[data-shape="' + shape + '"]');
    if (strip && btn && strip.scrollWidth > strip.clientWidth + 1) {
      const br = btn.getBoundingClientRect(), sr = strip.getBoundingClientRect();
      if (br.left < sr.left + 2 || br.right > sr.right - 2) {
        const delta = (br.left + br.right) / 2 - (sr.left + sr.right) / 2;
        strip.scrollLeft = Math.max(0, strip.scrollLeft + delta);
      }
    }
    clampFramePos(); dirty = true; positionFrameBar();
  }

  const pointers = new Map();
  let drag = null;
  let tap = null; // 짧은 탭 판정용 (pointerdown→pointerup 이동 < 8px 이면 인라인 편집 오픈)
  const TAP_SLOP = 8;
  function ptrList() { return Array.from(pointers.values()); }
  function pointerDist() { const a = ptrList(); return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }

  // 스테이지 좌표(줌/팬 반영 후) → 줌/팬 전 좌표
  function unviewPoint(p) {
    const v = lastView;
    return { x: (p.x - STAGE_W / 2 - v.panX) / v.zoom + STAGE_W / 2, y: (p.y - STAGE_H / 2 - v.panY) / v.zoom + STAGE_H / 2 };
  }
  // 리본·사진 이름표·캐릭터 말풍선·사진 틀 터치 판정 (겹치면 위에 그려지는 말풍선 → 이름표 → 리본 → 사진 틀 순)
  //   · 리본·이름표·말풍선이 우선(이름표 탭은 기존대로 이름표 글씨 편집) · 그 밖의 사진 틀 탭은 크기 조절 바
  function editTargetAt(p) {
    const q = unviewPoint(p);
    if (lastBubble) {
      const b = lastBubble;
      const dx = q.x - b.x, dy = q.y - b.y;
      const ca = Math.cos(b.rot), sa = Math.sin(b.rot);
      const lx = dx * ca + dy * sa, ly = -dx * sa + dy * ca;
      if (Math.abs(lx) <= b.w / 2 + 8 && Math.abs(ly) <= b.h / 2 + 8) return 'bubble';
    }
    if (lastPhotoTag) {
      const t = lastPhotoTag;
      if (q.x >= t.x - 12 && q.x <= t.x + t.w + 12 && q.y >= t.y - 12 && q.y <= t.y + t.h + 12) return 'name';
    }
    if (lastRibbon) {
      const r = lastRibbon;
      if (Math.abs(q.x - r.x) <= r.w / 2 + 10 && Math.abs(q.y - r.y) <= r.h / 2 + 10) return 'ribbon';
    }
    const fg = frameGeomNow();
    if (state.leftMode === 'char') return null;   // 🐾 투샷 모드에서는 사진 틀이 안 보인다
    const fdx = q.x - fg.cx, fdy = q.y - fg.cy;
    const fc = Math.cos(-fg.rot), fs = Math.sin(-fg.rot);
    const flx = fdx * fc - fdy * fs, fly = fdx * fs + fdy * fc;
    if (Math.abs(flx) <= fg.halfW + 8 && Math.abs(fly) <= fg.halfH + 8) return 'frame';
    return null;
  }

  function bindStage() {
    const c = stage.canvas;
    function kindAt(t) { return t && t.kind ? t.kind : null; }
    let tapOpenGuardUntil = 0; // 인라인 편집을 연 직후 합성 mousedown 이 포커스를 빼앗지 못하게 막는 보호 시간
    c.addEventListener('pointerdown', function (e) {
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        const p0 = stagePoint(e);
        let target = hitTarget(p0);
        const stkHit = stickerHitAt(p0);        // ✨ 스티커가 맨 앞 레이어 — 리본·말풍선·사진보다 먼저 잡는다
        const kind = stkHit ? null : editTargetAt(p0);
        const wasBarOpen = frameBarOpen();
        if (stkHit) selectSticker(stkHit.id);
        // 바가 열려 있을 때 프레임/이름표/테이프 위 어디든 잡고 끄는 프레임 전체 이동 (짧은 탭일 때만 pointerup 에서 이름표 편집·바 닫기)
        // 리본은 톡(<8px) = 글씨 편집 · 끌면(≥8px) = 리본 자리 이동
        const frameGrab = !stkHit && wasBarOpen && target === 'photo' && kind !== 'ribbon' && kind !== 'bubble' && kind !== 'name';
        if (stkHit) target = 'sticker';
        if (kind === 'ribbon') target = 'ribbon';
        // 말풍선도 독립 드래그: 톡(<6px) = 글씨 편집 · 6px 이상 끌면 말풍선만 단독 이동 (리본·캐릭터는 제자리)
        if (kind === 'bubble') target = 'bubble';
        // 2026-12-29: 사진(주인공) 만화 말풍선도 독립 드래그 — 톡(<8px) = 글씨 편집 · 끌면 그 말풍선만 이동 (사진 틀은 제자리)
        if (kind === 'name') target = 'name';
        // 사진 틀 밖을 만지면 크기 바는 닫힌다 (사진 틀 탭은 pointerup 에서 열기/닫기)
        if (kind !== 'frame' && !frameGrab) closeFrameBar();
        // 2026-12-29 ag: 캐릭터 톡(<8px) = 캐릭터 편집 바 토글 · 끌면(≥8px) = 이동 · 바깥 탭 = 닫힘
        const charHit = !stkHit && kind === null && target === 'mascot';
        if (!charHit) closeCharBar();
        // 🐾 2026-12-29 ai: 왼쪽 친구 톡(<8px) = 왼쪽 친구 편집 바 토글 · 끌면(≥8px) = 이동 · 바깥 탭 = 닫힘
        const leftHit = !stkHit && kind === null && target === 'leftchar';
        if (!leftHit) closeLeftBar();
        tap = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: kind, mascotHit: charHit, leftHit: leftHit, stickerId: stkHit ? stkHit.id : null, moved: false,
          orig: { tx: state.photoTr.tx, ty: state.photoTr.ty, ox: state.char.ox, oy: state.char.oy,
            fox: state.frameOx, foy: state.frameOy, rox: state.ribbonOx, roy: state.ribbonOy, box: state.bubbleOx, boy: state.bubbleOy,
            ptx: state.photoTagOx, pty: state.photoTagOy, lox: state.leftChar.ox, loy: state.leftChar.oy,
            sx: stkHit ? stkHit.x : 0, sy: stkHit ? stkHit.y : 0 } };
        if (!target) { drag = null; return; }
        // 사진 틀 바(frameBar)가 열려 있을 때 프레임 위를 끌면 안쪽 사진 대신 사진 틀 전체(테이프·액자·이름표·사진)를 이동
        drag = { target: target, sticker: stkHit || null, pinchStart: 0, baseScale: state.char.scale, baseZoom: state.photoTr.zoom,
          frameMove: frameGrab, frameBaseScale: state.frameScale, baseLeftScale: state.leftChar.scale, stickerBaseSize: stkHit ? stkHit.size : 0 };
        c.classList.add('grabbing');
        c.style.cursor = '';
      } else if (pointers.size === 2) {
        tap = null;
        const a = ptrList();
        const mid = { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 };
        const r = c.getBoundingClientRect();
        const p = { x: (mid.x - r.left) * STAGE_W / r.width, y: (mid.y - r.top) * STAGE_H / r.height };
        const target = drag ? drag.target : hitTarget(p);
        drag = drag || { target: target };
        drag.target = target;
        drag.pinchStart = pointerDist() || 1;
        drag.baseScale = state.char.scale;
        drag.baseZoom = state.photoTr.zoom;
        drag.frameBaseScale = state.frameScale;
        drag.baseLeftScale = state.leftChar.scale;
        drag.stickerBaseSize = drag.sticker ? drag.sticker.size : 0;
      }
    });
    c.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) {
        // 손을 대지 않은 마우스 이동 — 스티커 위에선 move 커서 · 리본·이름표·말풍선 위에선 I자 커서 (사진 틀은 기본 커서)
        if (pointers.size === 0) {
          const hp = stagePoint(e);
          if (stickerHitAt(hp)) { c.style.cursor = 'move'; return; }
          const et = editTargetAt(hp);
          c.style.cursor = et === 'ribbon' ? 'move' : ((et && et !== 'frame') ? 'text' : (et === 'frame' ? (frameBarOpen() ? 'move' : (!state.photo ? 'pointer' : '')) : ''));
        }
        return;
      }
      if (tap && tap.id === e.pointerId && !tap.moved) {
        const slop = (kindAt(tap) === 'bubble') ? 6 : TAP_SLOP;
        if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= slop) {
          tap.moved = true;
          c.style.cursor = '';
        }
      }
      const prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (!drag || !drag.target) return;
      const r = c.getBoundingClientRect();
      const kx = STAGE_W / r.width, ky = STAGE_H / r.height;
      if (pointers.size === 1) {
        const dx = (e.clientX - prev.x) * kx, dy = (e.clientY - prev.y) * ky;
        if (drag.target === 'photo') {
          if (drag.frameMove) {
            // 사진 틀 바가 열린 상태 — 프레임 전체를 끌어 옮긴다 (안쪽 사진 위치는 그대로)
            state.frameOx += dx; state.frameOy += dy; clampFramePos();
            positionFrameBar(); // －/＋ 바가 틀 아래 가장자리 중앙을 실시간으로 따라온다
          } else {
            const fsz = FRAME_GEO.size * (state.frameScale || 1);
            const inner = fsz - 2 * Math.max(8, fsz * 0.045);
            state.photoTr.tx += dx / inner; state.photoTr.ty += dy / inner; clampPhoto();
          }
        } else if (drag.target === 'mascot') {
          state.char.ox += dx; state.char.oy += dy; clampChar();
        } else if (drag.target === 'leftchar') {
          // 🐾 2026-12-29 ai: 왼쪽 친구만 독립적으로 끌어 옮긴다 (오른쪽 친구·사진 틀은 제자리)
          state.leftChar.ox += dx; state.leftChar.oy += dy; clampLeftChar();
        } else if (drag.target === 'ribbon') {
          // 리본을 끌어 옮긴다 (짧은 탭이면 pointerup 에서 기존처럼 글씨 편집 열림)
          state.ribbonOx += dx; state.ribbonOy += dy; clampRibbon();
        } else if (drag.target === 'bubble') {
          // 말풍선만 단독으로 끌어 옮긴다 (리본·캐릭터는 그대로 · 짧은 탭이면 글씨 편집)
          const lb = lastBubble;
          if (lb) {
            const baseX = lb.x - (state.bubbleOx || 0), baseY = lb.y - (state.bubbleOy || 0);
            state.bubbleOx = (state.bubbleOx || 0) + dx; state.bubbleOy = (state.bubbleOy || 0) + dy;
            const r2 = clampBubbleTo(baseX, baseY, lb.w, lb.h, lb.tail || 18);
            lb.x = r2.cx; lb.y = r2.cy; lb.ox = state.bubbleOx; lb.oy = state.bubbleOy;
          }
        } else if (drag.target === 'name') {
          // 2026-12-29: 사진(주인공) 만화 말풍선 손가락 드래그 — 프레임 로컬 좌표(회전 반영)로 옮긴다 · 사진 틀을 따라 함께 움직임
          //   2026-12-29 ai: 투샷 모드는 앵커 회전 0 (photoTagAnchorRot) — 왼쪽 친구 말풍선도 그대로 따로 끌어 옮긴다
          const cN = Math.cos(-photoTagAnchorRot()), sN = Math.sin(-photoTagAnchorRot());
          state.photoTagOx = (state.photoTagOx || 0) + dx * cN - dy * sN;
          state.photoTagOy = (state.photoTagOy || 0) + dx * sN + dy * cN;
          clampPhotoTag();
        } else if (drag.target === 'sticker') {
          // ✨ 스티커 손가락 드래그 — 내 사진 얼굴 위, 캐릭터 머리 위 어디든 (중심이 캔버스 안에 머물게)
          const st = drag.sticker;
          if (st) {
            st.x = clamp(st.x + dx, 0, STAGE_W);
            st.y = clamp(st.y + dy, 0, STAGE_H);
            dirty = true;
          }
        }
        dirty = true;
      } else if (pointers.size === 2 && drag.pinchStart > 0) {
        const ratio = pointerDist() / drag.pinchStart;
        if (drag.target === 'mascot') setCharScale(drag.baseScale * ratio);
        else if (drag.target === 'leftchar') setLeftCharScale((drag.baseLeftScale || 1) * ratio);
        else if (drag.target === 'photo' && drag.frameMove) setFrameScale((drag.frameBaseScale || 1) * ratio);
        else if (drag.target === 'photo') setPhotoZoom(drag.baseZoom * ratio);
        else if (drag.target === 'sticker' && drag.sticker && drag.stickerBaseSize) {
          const sd = STICKER_DEFS[drag.sticker.kind];
          if (sd) {
            drag.sticker.size = clamp(drag.stickerBaseSize * ratio, sd.w * STICKER_SIZE_MIN, sd.w * STICKER_SIZE_MAX);
            dirty = true;
          }
        }
      }
    });
    function endPointer(e) {
      const isTap = !!(tap && tap.id === e.pointerId && !tap.moved && e.type === 'pointerup');
      const wasDragTarget = drag ? drag.target : null;
      pointers.delete(e.pointerId);
      if (drag) drag.pinchStart = 0;
      if (pointers.size === 0) {
        drag = null; c.classList.remove('grabbing');
        // 20261231bw: 캐릭터(또는 왼쪽 친구)에서 손을 떼는 순간 — 톡·드래그 끝에 약 0.5초 가볍게 한 번 까딱
        if (e.type === 'pointerup') {
          if (wasDragTarget === 'mascot') nudgeChar('mascot');
          else if (wasDragTarget === 'leftchar') nudgeChar('left');
        }
      }
      if (tap && tap.id === e.pointerId) {
        const cur = tap;
        tap = null;
        if (isTap && pointers.size === 0) {
          // 탭 순간의 미세한 손가락 흔들림이 사진·캐릭터를 살짝 옮기지 않게 원위치
          if (state.photoTr.tx !== cur.orig.tx || state.photoTr.ty !== cur.orig.ty) { state.photoTr.tx = cur.orig.tx; state.photoTr.ty = cur.orig.ty; dirty = true; }
          if (state.char.ox !== cur.orig.ox || state.char.oy !== cur.orig.oy) { state.char.ox = cur.orig.ox; state.char.oy = cur.orig.oy; dirty = true; }
          if (state.leftChar.ox !== cur.orig.lox || state.leftChar.oy !== cur.orig.loy) { state.leftChar.ox = cur.orig.lox; state.leftChar.oy = cur.orig.loy; clampLeftChar(); dirty = true; }
          if (state.frameOx !== cur.orig.fox || state.frameOy !== cur.orig.foy) { state.frameOx = cur.orig.fox; state.frameOy = cur.orig.foy; clampFramePos(); positionFrameBar(); dirty = true; }
          if (state.ribbonOx !== cur.orig.rox || state.ribbonOy !== cur.orig.roy) { state.ribbonOx = cur.orig.rox; state.ribbonOy = cur.orig.roy; clampRibbon(); dirty = true; }
          if (state.bubbleOx !== cur.orig.box || state.bubbleOy !== cur.orig.boy) { state.bubbleOx = cur.orig.box; state.bubbleOy = cur.orig.boy; dirty = true; }
          if (state.photoTagOx !== cur.orig.ptx || state.photoTagOy !== cur.orig.pty) { state.photoTagOx = cur.orig.ptx; state.photoTagOy = cur.orig.pty; clampPhotoTag(); dirty = true; }
          if (cur.stickerId != null) {
            const st = stickerById(cur.stickerId);
            if (st && (st.x !== cur.orig.sx || st.y !== cur.orig.sy)) { st.x = cur.orig.sx; st.y = cur.orig.sy; dirty = true; }
          }
          if (cur.stickerId != null) {
            // ✨ 스티커 톡 → 고르고 서랍 열기 (서랍이 닫혀 있었으면 연다 · 이미 열려 있으면 그 스티커를 고른다)
            if (!stickersOpen) openStickerDrawer();
            selectSticker(cur.stickerId);
          }
          else if (cur.kind === 'frame') {
            if (!state.photo) openLeftChoice();   // 🐾 2026-12-29 ai: 빈 안내 액자 탭 → [📷 내 사진 올리기] | [🐾 캐릭터 넣기] 고르기
            else toggleFrameBar();              // 사진 틀 톡 → 크기 조절 바 (다시 톡 = 닫기)
          }
          else if (cur.mascotHit) { toggleCharBar(); }   // 2026-12-29 ag: 캐릭터 톡 → 편집 바 (다시 톡 = 닫기)
          else if (cur.leftHit) { toggleLeftBar(); }     // 🐾 2026-12-29 ai: 왼쪽 친구 톡 → 왼쪽 친구 편집 바
          else if (cur.kind) { tapOpenGuardUntil = performance.now() + 400; openInline(cur.kind); }
          else if (stickersOpen) {
            // 서랍이 열린 채 빈 캔버스를 톡 → 선택 해제 (서랍은 그대로)
            if (selectedStickerId != null) selectSticker(null);
          }
        }
      }
    }
    // 터치 탭(pointerup) 직후 브라우저가 뒤따라 보내는 합성 mousedown 이 포커스를 빼앗아 방금 연 인라인 입력칸이
    // 즉시 닫히지 않도록, 탭으로 인라인을 연 직후의 짧은 동안만 canvas mousedown 기본 동작(포커스 이동)을 막는다
    c.addEventListener('mousedown', function (e) { if (performance.now() < tapOpenGuardUntil) e.preventDefault(); });
    c.addEventListener('pointerup', endPointer);
    c.addEventListener('pointercancel', endPointer);
    c.addEventListener('pointerleave', function () { if (pointers.size === 0) c.style.cursor = ''; });
    c.addEventListener('wheel', function (e) {
      e.preventDefault();
      const z = Math.exp(-e.deltaY * 0.0013);
      const wp = stagePoint(e);
      if (stickerHitAt(wp)) return;   // 스티커 위에서 휠을 굴려도 사진·캐릭터가 확대되지 않게
      const target = hitTarget(wp);
      if (target === 'mascot') setCharScale(state.char.scale * z);
      else if (target === 'leftchar') setLeftCharScale(state.leftChar.scale * z);
      else setPhotoZoom(state.photoTr.zoom * z);
    }, { passive: false });
    c.addEventListener('dblclick', function (e) {
      e.preventDefault();
      if (inline) return;
      const dp = stagePoint(e);
      if (stickerHitAt(dp)) return;
      const t = hitTarget(dp);
      if (t === 'photo') { state.photoTr = { zoom: 1, tx: 0, ty: 0 }; dirty = true; }
      else if (t === 'mascot') { state.char.scale = 1; state.char.ox = 0; state.char.oy = state.legacyLayout ? 0 : -LAYOUT_LIFT; state.char.rot = 0; state.char.rotSteps = 0; clampChar(); dirty = true; }
      else if (t === 'leftchar') { state.leftChar.scale = 1; state.leftChar.ox = 0; state.leftChar.oy = state.legacyLayout ? 0 : -LAYOUT_LIFT; state.leftChar.rot = 0; state.leftChar.rotSteps = 0; clampLeftChar(); dirty = true; }
    });
  }

  // ============================================================
  // 6-B. 리본·사진 이름표·말풍선을 톡! → 그 자리 인라인 글씨 편집
  //   · 하단 패널은 그대로 (버튼 추가 0) — 열려 있을 때만 입력창 + 작은 －/＋ 글씨 크기 버튼
  //   · 리본 ↔ 하단 메시지 input · 이름표 ↔ 하단 이름 input · 말풍선 ↔ customBubble
  // ============================================================
  const INLINE_LIMITS = {
    ribbon: { min: 0.70, max: 1.40, step: 0.10, maxlen: 60, maxlines: 3 },
    name:   { min: 0.75, max: 1.35, step: 0.10, maxlen: 60, maxlines: 4 },   // 사진 이름표(photoTag) — Enter 줄바꿈 최대 4줄 · 60자 (2026-12-29 확대)
    bubble: { min: 0.75, max: 1.35, step: 0.10, maxlen: 24, maxlines: 1 },
  };
  let inline = null; // { kind: 'ribbon' | 'name' | 'bubble', original: '' }
  // 📱 모바일 키보드 위 착붙 편집 바(.is-dock) 모드 — ≤559px 또는 터치 디바이스(거친 포인터). 데스크톱 PC 는 기존 인라인 편집 그대로
  const MOBILE_DOCK_MQ = (typeof window !== 'undefined' && window.matchMedia) ? window.matchMedia('(max-width:559px), (hover:none) and (pointer:coarse)') : null;
  function useDockEditBar() { return !!(MOBILE_DOCK_MQ && MOBILE_DOCK_MQ.matches); }
  function inlineEls() {
    return {
      wrap: document.getElementById('inline-edit'),
      input: document.getElementById('inline-input'),
      minus: document.getElementById('inline-minus'),
      plus: document.getElementById('inline-plus'),
      grip: document.getElementById('inline-grip'),
      done: document.getElementById('inline-done'),
    };
  }
  function scaleOf(kind) {
    return kind === 'ribbon' ? state.ribbonScale : kind === 'name' ? state.nameScale : state.bubbleScale;
  }
  function scaleField(kind, v) {
    const L = INLINE_LIMITS[kind];
    const nv = Math.round(clamp(v, L.min, L.max) * 100) / 100;
    if (kind === 'ribbon') state.ribbonScale = nv;
    else if (kind === 'name') state.nameScale = nv;
    else state.bubbleScale = nv;
    dirty = true;
    if (inline && inline.kind === kind) positionInline();
  }
  function stepInlineScale(kind, dir) { scaleField(kind, scaleOf(kind) + dir * INLINE_LIMITS[kind].step); }
  function inlineValueOf(kind) {
    return kind === 'ribbon' ? state.message : kind === 'name' ? state.name : state.customBubble;
  }
  // 하단 넓은 메시지 1칸(textarea)을 state.message 와 동기화 (2줄이면 위 여백을 줄여 두 줄이 다 보이게)
  function syncMsgField(val) {
    const f = document.getElementById('msg-input');
    if (!f) return;
    if (f.value !== val) f.value = val;
    const two = val.indexOf('\n') >= 0;
    f.classList.toggle('two-lines', two);
    f.style.paddingTop = two ? '3px' : '';
  }
  function setInlineValue(kind, raw) {
    const L = INLINE_LIMITS[kind];
    const val = kind === 'ribbon' ? normalizeRibbon(raw) : kind === 'name' ? normalizeName(raw) : String(raw == null ? '' : raw).slice(0, L.maxlen);
    if (kind === 'ribbon') {
      state.message = val;
      syncMsgField(val);
    } else if (kind === 'name') {
      state.name = val; // 사진 이름표(photoTag) 글씨 — 하단 이름 입력칸은 없어졌고 카드 위 이름표 톡! 편집만 (최대 4줄 · 60자)
    } else {
      state.customBubble = val;
    }
    dirty = true;
    if (inline && inline.kind === kind) { const el = inlineEls().input; if (el && el.value !== val) el.value = val; }
  }
  // 입력칸 높이 — 리본(3줄)·이름표(4줄)가 여러 줄이 되면 textarea 도 그만큼 높이로
  function sizeInlineInput() {
    const els = inlineEls();
    if (!inline || !els.input) return;
    const maxLines = INLINE_LIMITS[inline.kind] ? INLINE_LIMITS[inline.kind].maxlines : 1;
    const asLines = maxLines > 1;   // 리본(최대 3줄)·사진 이름표(photoTag, 최대 4줄)는 Enter 줄바꿈
    const n = asLines ? Math.max(1, Math.min(maxLines, els.input.value.split('\n').length)) : 1;
    if (useDockEditBar()) {
      // 키보드 위 편집 바 — 글씨 16px 고정(아이폰 자동 확대 방지) · 줄 수에 맞춰 높이만
      els.input.rows = n;
      els.input.style.height = Math.max(42, Math.round(16 * 1.32 * n + 16)) + 'px';
      return;
    }
    const fs = parseFloat(els.input.style.fontSize) || 15;
    els.input.rows = n;
    els.input.style.height = Math.max(30, Math.round(fs * 1.3 * n + 10)) + 'px';
  }
  // 스테이지(줌/팬 전) 좌표 → 캔버스 표시용 CSS 좌표 (stage-wrap 기준)
  function stageView(x, y) {
    const r = stage.canvas.getBoundingClientRect();
    const k = r.width / STAGE_W, v = lastView;
    return {
      x: (STAGE_W / 2 + v.panX + v.zoom * (x - STAGE_W / 2)) * k,
      y: (STAGE_H / 2 + v.panY + v.zoom * (y - STAGE_H / 2)) * k,
      k: k, zoom: v.zoom, w: r.width, h: r.height,
    };
  }
  function positionInline() {
    if (!inline) return;
    const els = inlineEls();
    const wrap = els.wrap, input = els.input;
    if (!wrap || !input) return;
    // 📱 모바일(≤559px·터치) — 캔버스 좌표 대신 키보드 바로 위 착붙 편집 바(.is-dock)
    //   · 바를 텍스트 자리에 붙이면 위 리본·말풍선을 가리므로, 대신 카드 바로 밑에서 입력한다 (위 카드는 그대로 보이며 실시간 반영)
    const dock = useDockEditBar();
    if (wrap.classList.contains('is-dock') !== dock) wrap.classList.toggle('is-dock', dock);
    if (document.body) document.body.classList.toggle('inline-dock-open', dock);
    if (dock) {
      // 📱 모바일 = 캡컷식 패널 전환: 아래 .panel 자리가 통째로 텍스트 편집 패널이 된다 (위 카드는 그대로)
      //   · 시선 동선: 위 카드(리본·말풍선·이름표 그대로 보임) → 바로 밑 .panel 자리 편집 패널 → 치는 즉시 카드 실시간 반영
      //   · visualViewport 기준으로 키보드 높이만큼 정확히 따라붙는다
      //     layout viewport(고정 요소의 기준)는 window.innerHeight, 보이는 영역(visual viewport)은 vv.offsetTop + vv.height
      const vv = window.visualViewport;
      const root = document.documentElement;
      const layoutH = window.innerHeight || (root && root.clientHeight) || 0;
      const viewBottom = vv ? (vv.offsetTop + vv.height) : layoutH;
      const kb = Math.max(0, Math.round(layoutH - viewBottom));
      const panelEl = document.querySelector('.panel');
      const pr = panelEl ? panelEl.getBoundingClientRect() : null;
      // 키보드가 닫혀 있고 .panel 이 화면 안에 온전히 있으며 그 위에 카드가 제대로 보일 높이(≥150px)가 남으면 → .panel 자리를 덮는 편집 패널
      // 키보드가 올라왔거나(.panel 이 가려짐) 화면이 짧아 카드가 작아지면 → 키보드 바로 위 착붙 모드(body.inline-dock-kb)로 카드를 키워 카드+입력창 둘 다 노출
      const cardTop0 = stage.canvas.getBoundingClientRect().top;
      const panelFits = !!(pr && kb <= 40 && pr.top >= 0 && pr.bottom <= layoutH && (pr.top - 6 - cardTop0) >= 150);
      const kbMode = !panelFits;
      if (document.body) document.body.classList.toggle('inline-dock-kb', kbMode);
      input.style.fontSize = '16px';
      wrap.style.width = '';
      if (kbMode) {
        wrap.classList.remove('is-panel');
        wrap.style.left = ''; wrap.style.right = ''; wrap.style.top = ''; wrap.style.height = '';
        wrap.style.bottom = (kb + 8) + 'px';
        applyInlineInputFont();
        sizeInlineInput();
        // 카드를 편집 패널 바로 위 가용 높이에 맞춰 줄인다 — 키보드가 올라와도 카드 + 입력창 둘 다 완전 노출
        const wr = wrap.getBoundingClientRect();
        const cr = stage.canvas.getBoundingClientRect();
        const avail = Math.floor(wr.top - 6 - cr.top);
        if (avail > 0) root.style.setProperty('--dock-card-h', Math.max(90, Math.min(avail, 9999)) + 'px');
      } else {
        wrap.classList.add('is-panel');
        wrap.style.bottom = 'auto';
        wrap.style.left = Math.round(pr.left) + 'px';
        wrap.style.right = Math.round(Math.max(0, (window.innerWidth || layoutH) - pr.right)) + 'px';
        wrap.style.top = Math.round(pr.top) + 'px';
        wrap.style.height = Math.max(90, Math.round(pr.height)) + 'px';
        root.style.removeProperty('--dock-card-h');
        applyInlineInputFont();
        sizeInlineInput();
      }
      return;
    }
    if (document.body) document.body.classList.remove('inline-dock-kb');
    wrap.classList.remove('is-panel');
    wrap.style.bottom = ''; wrap.style.left = ''; wrap.style.right = ''; wrap.style.height = '';
    if (document.documentElement) document.documentElement.style.removeProperty('--dock-card-h');
    const r = stage.canvas.getBoundingClientRect();
    if (!r.width || !input) return;
    const pad = Math.max(6, r.width * 0.02);
    const maxW = Math.max(150, r.width - pad * 2);
    const gap = Math.max(4, r.height * 0.02);
    let width, left, top, cssFs;
    wrap.style.top = '0px';
    const prep = function () { input.style.fontSize = cssFs.toFixed(1) + 'px'; sizeInlineInput(); };
    if (inline.kind === 'bubble' && lastBubble) {
      // 말풍선 바로 위에 (말풍선 중심을 덮으며) — 꼬리·머리는 가리지 않게
      const b = lastBubble;
      const c = stageView(b.x, b.y);
      width = Math.round(Math.min(maxW, Math.max(200, b.w * c.k * c.zoom + 12, r.width * 0.56)));
      cssFs = clamp(b.fs * c.k * c.zoom * 0.58, 12, 24);
      wrap.style.width = width + 'px';
      left = clamp(c.x, width / 2 + pad, r.width - width / 2 - pad);
      prep();
      const hgt = wrap.offsetHeight || 40;
      top = clamp(c.y - hgt / 2, 2, Math.max(2, r.height - hgt - 2));
    } else if (inline.kind === 'name' && lastPhotoTag) {
      // 사진 이름표 바로 위에 — 자리가 좁으면 이름표 아래로
      const t = lastPhotoTag;
      const a = stageView(t.x, t.y), b2 = stageView(t.x + t.w, t.y + t.h);
      const bLeft = Math.min(a.x, b2.x), bRight = Math.max(a.x, b2.x);
      const bTop = Math.min(a.y, b2.y), bBot = Math.max(a.y, b2.y);
      width = Math.round(Math.min(maxW, Math.max(236, (bRight - bLeft) + 130)));
      cssFs = clamp(t.fs * a.k * a.zoom * 0.62, 12, 22);
      wrap.style.width = width + 'px';
      left = clamp((bLeft + bRight) / 2, width / 2 + pad, r.width - width / 2 - pad);
      prep();
      const hgt = wrap.offsetHeight || 40;
      top = bTop - hgt - gap;
      if (top < 2) top = bBot + gap;
      top = clamp(top, 2, Math.max(2, r.height - hgt - 2));
    } else {
      // 리본 자리에 그대로 (2줄이면 +48 — 왼쪽 옮김 손잡이 자리 포함)
      const rb = lastRibbon;
      const c = rb ? stageView(rb.x, rb.y) : { x: r.width / 2, y: 76 * r.width / STAGE_W, k: r.width / STAGE_W, zoom: 1 };
      width = Math.round(Math.min(maxW, Math.max(200, (rb ? rb.w * c.k * c.zoom + 48 : 0), r.width * 0.56)));
      cssFs = clamp((rb ? rb.fs : 52) * c.k * c.zoom * 0.6, 12, 26);
      wrap.style.width = width + 'px';
      left = clamp(c.x, width / 2 + pad, r.width - width / 2 - pad);
      prep();
      const hgt = wrap.offsetHeight || 40;
      top = clamp(c.y - hgt / 2, 2, Math.max(2, r.height - hgt - 2));
    }
    // 편집 중 －/＋ 를 연달아 눌러도 버튼 자리가 움직이지 않게 폭은 열 당시 값 유지 (캔버스 폭이 바꿔는 회전 시에만 재계산)
    if (inline.width == null || inline.stageW !== r.width) {
      inline.width = width; inline.stageW = r.width;
    }
    width = Math.min(width, inline.width);
    wrap.style.width = width + 'px';
    wrap.style.left = Math.round(left) + 'px';
    wrap.style.top = Math.round(top) + 'px';
  }
  // 인라인 편집을 열 때 입력칸에 채우는 '지금 카드에 보이는 글씨' — 직접 쓴 적이 없어도 테마 기본 인사(리본)·포즈 기본 대사(말풍선)는
  //   진짜 글씨처럼 채워 둔다 → 그 중간을 톡 찍어 "정미년 " 같은 말을 끼워 넣을 수 있다 (2026-12-29 제보 수정)
  //   · 이름표의 점선 '이름' 안내는 글씨가 아니라 placeholder 로만 둔다 (state.name 그대로)
  function inlineOpenText(kind) {
    if (kind === 'ribbon') return ribbonText();   // state.message 가 비면 테마 기본 인사('2027 새해 복 많이 받으세요!') — 카드에 보이는 그대로
    if (kind === 'bubble') {
      const cb = state.customBubble || '';
      if (cb.trim()) return cb;
      const d = lastMascot ? sayOf(lastMascot.pose) : '';
      // 말풍선 글씨 한도(24자) 안의 기본 대사만 채운다 — 한도를 넘는 기본 대사(일부 외국어)는 예전처럼 placeholder 로만 보인다
      return (d && d.length <= INLINE_LIMITS.bubble.maxlen) ? d : '';
    }
    return inlineValueOf(kind);
  }
  // 인라인 입력칸 커서를 맨 끝에 '접힌 상태(선택 없음)'로 조용히 놓는다 — 전체 선택(.select()) 금지!
  //   · 예전엔 열리는 순간 전체가 선택돼 글자를 치면 기존 문구가 통째로 덮였다('꼭 처음부터 다시 써야 돼' 제보)
  function placeInlineCaretAtEnd(input) {
    if (!input) return;
    const end = String(input.value == null ? '' : input.value).length;
    try { input.setSelectionRange(end, end); } catch (e) { /* noop */ }
  }
  function openInline(kind) {
    if (!INLINE_LIMITS[kind]) return;
    if (videoInfo.active) return; // 영상 녹화 중에는 편집 잠금
    if (stickersOpen) closeStickerDrawer();   // ✨ 스티커 서랍이 열려 있으면 닫고 글씨 편집으로
    const els = inlineEls();
    if (!els.wrap || !els.input) return;
    if (inline && inline.kind === kind) { try { els.input.focus({ preventScroll: true }); } catch (e2) { els.input.focus(); } return; }
    if (inline) closeInline(false);
    closeFrameBar(); // 사진 틀 크기 바와 글씨 편집은 동시에 열지 않는다
    closeCharBar();  // 캐릭터 편집 바와 글씨 편집은 동시에 열지 않는다
    inline = { kind: kind, original: inlineValueOf(kind), rh: null, openedAt: (typeof performance !== 'undefined' ? performance.now() : Date.now()) };
    if (kind === 'ribbon') els.input.setAttribute('maxlength', '60'); // 리본은 최대 3줄·60자 (normalizeRibbon 이 줄 수·글자 수를 함께 다듬는다)
    else els.input.setAttribute('maxlength', String(INLINE_LIMITS[kind].maxlen));
    els.input.setAttribute('enterkeyhint', (kind === 'ribbon' || kind === 'name') ? 'enter' : 'done');
    if (kind === 'ribbon') els.input.placeholder = themeMsgBare(state.theme) || t('msgPh'); // 비우면 리본에 나오는 기본 인사
    else if (kind === 'name') els.input.placeholder = t('namePh');
    else els.input.placeholder = (lastMascot && !(state.customBubble || '').trim()) ? sayOf(lastMascot.pose) : '';
    els.input.setAttribute('aria-label', t(kind === 'ribbon' ? 'msgAria' : kind === 'name' ? 'nameAria' : 'bubbleAria'));
    els.input.value = inlineOpenText(kind);   // ✏️ 기존 글씨(카드에 보이는 그대로)를 채워 둔다 — 비우거나 전체 선택하지 않는다
    els.wrap.hidden = false;
    els.wrap.setAttribute('data-kind', kind);
    els.wrap.classList.remove('for-ribbon', 'for-name', 'for-bubble');
    els.wrap.classList.add('for-' + kind);
    syncInlineFontUI();       // 🎨 글씨체 칩 — 지금 리본·말풍선에 골라 둔 글씨체 표시
    syncInlineStyleUI();      // 🎀 리본 모양 칩·글씨 색 스와치 — 지금 골라 둔 모양·색 표시
    syncBubbleShapeUI();      // 🗨️ 말풍선 모양 3칩 — 지금 골라 둔 말풍선 모양 표시
    applyInlineInputFont();   // 입력칸도 고른 글씨체로 미리보기
    positionInline();
    if (kind === 'ribbon' && lastRibbon) inline.rh = lastRibbon.h;
    try { els.input.focus({ preventScroll: true }); } catch (e2) { els.input.focus(); }
    // ✏️ 기존 글씨는 그대로 두고 커서만 맨 끝에 조용히 놓는다 (전체 선택 금지 → 입력칸 안 원하는 글자 사이를 톡/드래그해 커서를 옮겨 중간 삽입·수정)
    placeInlineCaretAtEnd(els.input);
    // 모바일 브라우저는 키보드가 붙는 순간 전체 선택·맨 앞 커서를 뒤늦게 다시 만들 수 있어 잠깐 뒤 한 번 더 확인한다.
    //   · 사용자가 그 전에 입력칸을 직접 만졌으면(userCaret) 커서를 건드리지 않는다.
    const opened = inline;
    const caretGuard = function () {
      if (inline !== opened || opened.userCaret) return;
      const inp = inlineEls().input;
      if (!inp || document.activeElement !== inp) return;
      const end = inp.value.length;
      if (inp.selectionStart !== end || inp.selectionEnd !== end) placeInlineCaretAtEnd(inp);
    };
    opened.caretTimers = [setTimeout(caretGuard, 80), setTimeout(caretGuard, 350)];
  }
  // ✨ 리본 프리셋 칩 — 탭하면 그 문구를 입력칸에 넣고 커서를 끝으로 옮겨 바로 이어서 수정하게
  //   · 2026-12-29 ak: 리본(for-ribbon)은 물론 말풍선(for-bubble)·사진 이름표/왼쪽 친구 말풍선(for-name)에서도 공통 동작
  function applyInlinePreset(text) {
    if (!inline) return;
    const kind = inline.kind;
    if (kind !== 'ribbon' && kind !== 'bubble' && kind !== 'name') return;
    if (isOpeningTapGuard()) return;   // 편집을 열은 그 탭의 합성 click 이 칩에 떨어지는 것을 무시
    const els = inlineEls();
    if (!els.input) return;
    const val = kind === 'ribbon' ? normalizeRibbon(text)
      : kind === 'name' ? normalizeName(text)
      : String(text == null ? '' : text).replace(/[\r\n]+/g, ' ').slice(0, INLINE_LIMITS.bubble.maxlen);
    els.input.value = val;
    setInlineValue(kind, val);
    sizeInlineInput();
    positionInline();
    try { els.input.focus({ preventScroll: true }); } catch (e) { els.input.focus(); }
    const pos = val.length;
    try { els.input.setSelectionRange(pos, pos); } catch (e2) { /* noop */ }
  }
  // 🎨 글씨체 칩(기본 · 주아 · 개구 · 동글 · 감자꽃 · 송명 · 연성 · 블랙한산스) — 리본(for-ribbon)·말풍선(for-bubble)·사진 이름표/왼쪽 친구 말풍선(for-name) 인라인 편집이 열렸을 때만 보인다
  //   · 누르면 그 폰트 1파일만 FontFace.load() 로 불러 등록(OD Jua/OD Gaegu/OD Dongle/OD Gamja …) → 캔버스 미리보기·사진·영상 출력에 모두 적용
  function fontFieldOf(kind) { return kind === 'bubble' ? state.bubbleFont : (kind === 'name' ? state.photoTagFont : (kind === 'ribbon' ? state.ribbonFont : '')); }
  // 편집 바가 막 열렸을 때(500ms) 그 탭의 합성 click 이 바로 그 자리에 뜨는 칩(프리셋·글씨체)을 잘못 놀러는 것을 막는다
  function isOpeningTapGuard() {
    if (!inline || !inline.openedAt) return false;
    return (typeof performance !== 'undefined' ? performance.now() : Date.now()) - inline.openedAt < 500;
  }
  function syncInlineFontUI() {
    const box = document.getElementById('inline-fonts');
    if (!box) return;
    const cur = inline ? fontFieldOf(inline.kind) : '';
    box.querySelectorAll('.inline-font').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-font') === cur ? 'true' : 'false');
    });
  }
  function applyInlineInputFont() {
    const els = inlineEls();
    if (!els.input || !inline) return;
    if (inline.kind === 'ribbon') els.input.style.fontFamily = state.ribbonFont ? cuteFontCss(state.ribbonFont, FONT_DISPLAY) : '';
    else if (inline.kind === 'bubble') els.input.style.fontFamily = state.bubbleFont ? cuteFontCss(state.bubbleFont, FONT_TEXT) : '';
    else if (inline.kind === 'name') els.input.style.fontFamily = state.photoTagFont ? cuteFontCss(state.photoTagFont, FONT_TEXT) : '';
    else els.input.style.fontFamily = '';
  }
  function setFontField(kind, id) {
    if (kind !== 'ribbon' && kind !== 'bubble' && kind !== 'name') return;
    if (id && !CUTE_FONTS[id]) id = '';
    if (kind === 'ribbon') state.ribbonFont = id; else if (kind === 'name') state.photoTagFont = id; else state.bubbleFont = id;
    syncInlineFontUI();
    applyInlineInputFont();
    dirty = true;
    if (inline && inline.kind === kind) positionInline();
  }
  // ==== 🎀 리본 모양 6종 · 🎨 글씨 색깔 5종 (2026-12-29) — 인라인 편집 바 안의 칩·스와치 · 2026-12-29 ak: 사진 이름표/왼쪽 친구 말풍선(name)도 동일 ====
  function colorFieldOf(kind) { return kind === 'bubble' ? state.bubbleColor : (kind === 'name' ? state.photoTagColor : (kind === 'ribbon' ? state.ribbonColor : '')); }
  function syncInlineStyleUI() {
    const shapesBox = document.getElementById('inline-shapes');
    if (shapesBox) shapesBox.querySelectorAll('.inline-shape').forEach(function (b) {
      b.setAttribute('aria-checked', b.getAttribute('data-shape') === state.ribbonShape ? 'true' : 'false');
    });
    const colorsBox = document.getElementById('inline-colors');
    if (!colorsBox) return;
    const cur = String(inline ? colorFieldOf(inline.kind) : '').toLowerCase();
    colorsBox.querySelectorAll('.inline-color').forEach(function (b) {
      b.setAttribute('aria-checked', String(b.getAttribute('data-color')).toLowerCase() === cur ? 'true' : 'false');
    });
  }
  function setRibbonShape(shape) {
    if (RIBBON_SHAPES.indexOf(shape) < 0) return;
    if (state.ribbonShape === shape) return;
    state.ribbonShape = shape;
    syncInlineStyleUI();
    dirty = true;
    if (inline && inline.kind === 'ribbon') positionInline();
  }
  function setTextColor(kind, color) {
    if (kind !== 'ribbon' && kind !== 'bubble' && kind !== 'name') return;
    color = String(color || '').toLowerCase();
    if (TEXT_COLORS.indexOf(color) < 0) color = TEXT_COLORS[0];
    if (kind === 'ribbon') state.ribbonColor = color; else if (kind === 'name') state.photoTagColor = color; else state.bubbleColor = color;
    syncInlineStyleUI();
    dirty = true;
    if (inline && inline.kind === kind) positionInline();
  }
  // ==== 🗨️ 말풍선 모양 3종 · ↺/↻ 회전 (±10°) (2026-12-29 ah) — 캐릭터 말풍선(bubble) · 사진 만화 말풍선(name) 공통 ====
  function bubbleShapeFieldOf(kind) { return kind === 'name' ? state.photoTagShape : state.bubbleShape; }
  function bubbleRotFieldOf(kind) { return kind === 'name' ? (state.photoTagRotSteps || 0) : (state.bubbleRotSteps || 0); }
  function syncBubbleShapeUI() {
    const box = document.getElementById('bubble-shapes');
    if (!box) return;
    const cur = resolveBubbleShape(inline ? bubbleShapeFieldOf(inline.kind) : state.bubbleShape);
    box.querySelectorAll('.inline-bshape').forEach(function (b) {
      b.setAttribute('aria-checked', b.getAttribute('data-bshape') === cur ? 'true' : 'false');
    });
  }
  function setBubbleShape(shape) {
    if (!inline) return;
    const kind = inline.kind;
    if (kind !== 'bubble' && kind !== 'name') return;
    const sh = resolveBubbleShape(shape);
    if (kind === 'name') state.photoTagShape = sh; else state.bubbleShape = sh;
    syncBubbleShapeUI();
    dirty = true;
    positionInline();
  }
  function stepBubbleRot(dir) {
    if (!inline) return;
    const kind = inline.kind;
    if (kind !== 'bubble' && kind !== 'name') return;
    const cur = bubbleRotFieldOf(kind);
    const nv = clamp(cur + dir, -BUBBLE_ROT_STEPS_MAX, BUBBLE_ROT_STEPS_MAX);
    if (nv === cur) return;
    if (kind === 'name') state.photoTagRotSteps = nv; else state.bubbleRotSteps = nv;
    dirty = true;
    positionInline();
  }
  function applyFontChoice(id) {
    if (!inline) return;
    const kind = inline.kind;
    if (kind !== 'ribbon' && kind !== 'bubble' && kind !== 'name') return;
    if (isOpeningTapGuard()) return;   // 편집을 열은 그 탭의 합성 click 이 글씨체 칩에 떨어지는 것을 무시
    if (!id) { setFontField(kind, ''); return; }
    loadCuteFont(id).then(function (ok) { if (ok) setFontField(kind, id); });
  }
  // 모바일 ✓ 완료 — pointerdown 에서 편집 패널이 바로 닫히면, 그 자리에 돌아온 .panel 의 버튼(영상 출력 등)이
  //   같은 탭의 뒤따르는 click 을 받을 수 있어 — 그 한 번의 click 만 삼킨다 (사용자 탭은 편집을 닫는 데만 쓰인다)
  // 20261229aq: 인자 없음 = 예전 그대로(첫 click 한 번만 삼키고 끝). ms·allowSel 을 주면 ms 동안 계속 삼킨다 —
  //   실폰 크롬은 pointerdown 핸들러가 UI 를 닫으면 같은 탭의 click 을 '손을 뗀 자리' 요소로 보내고(연속 두 번째 탭도)
  //   그 자리에 .panel 버튼(🐾 친구 등)이나 방금 열린 편집 바 버튼이 겹쳐 있다 → 그 click 들을 막는다.
  //   · 코드가 직접 보낸 click (isTrusted === false · 예: openPhotoPicker 의 photo-input.click()) 은 그대로 통과
  //   · allowSel 안쪽(방금 열린 편집 바·서랍)은 진짜 탭이므로 통과
  function swallowNextTap(ms, allowSel) {
    let timer = 0, armed = false;
    // allowSel 안에서 '새로 시작한' 탭(뒤따르는 pointerdown)만 진짜 탭으로 인정 — 같은 탭의 click(pointerdown 은 닫힌 버튼에서 시작)은 못 통과한다
    const down = function (ev) {
      if (!allowSel || ev.isTrusted === false) return;
      const t = ev.target;
      if (t && t.closest && t.closest(allowSel)) armed = true;
    };
    const eat = function (ev) {
      if (ev.isTrusted === false) return;
      const t = ev.target;
      if (armed && allowSel && t && t.closest && t.closest(allowSel)) return;
      ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
      if (!allowSel) off();
    };
    const off = function () {
      window.removeEventListener('click', eat, true); window.removeEventListener('pointerdown', down, true);
      if (timer) clearTimeout(timer); timer = 0;
    };
    window.addEventListener('click', eat, true);
    if (allowSel) window.addEventListener('pointerdown', down, true);
    timer = setTimeout(off, ms || 450);
  }
  function closeInline(cancel) {
    if (!inline) return;
    const cur = inline;
    inline = null;
    if (cur.caretTimers) { cur.caretTimers.forEach(function (id) { clearTimeout(id); }); cur.caretTimers = null; }
    if (cancel) setInlineValue(cur.kind, cur.original);
    const els = inlineEls();
    if (els.wrap) els.wrap.hidden = true;
    if (els.input && document.activeElement === els.input) els.input.blur();
    if (els.input) els.input.style.fontFamily = '';
    // 모바일 편집 패널 정리 — 스크롤 잠금 해제 · 카드 원래 크기 복구 · 원래 .panel 복귀
    if (document.body) { document.body.classList.remove('inline-dock-open'); document.body.classList.remove('inline-dock-kb'); }
    if (document.documentElement) document.documentElement.style.removeProperty('--dock-card-h');
    if (els.wrap) { els.wrap.classList.remove('is-dock', 'is-panel'); els.wrap.style.bottom = ''; els.wrap.style.left = ''; els.wrap.style.right = ''; els.wrap.style.top = ''; els.wrap.style.height = ''; }
    dirty = true;
  }
  function bindInline() {
    const els = inlineEls();
    if (!els.wrap || !els.input) return;
    // 사용자가 입력칸을 직접 만졌으면(탭으로 커서 옮기기·드래그·타이핑) 열 때의 자동 커서 배치를 더는 하지 않는다
    const markUserCaret = function () { if (inline) inline.userCaret = true; };
    els.input.addEventListener('pointerdown', markUserCaret);
    els.input.addEventListener('keydown', markUserCaret);
    els.input.addEventListener('input', markUserCaret);
    els.input.addEventListener('input', function () {
      if (!inline) return;
      const kind = inline.kind;
      if (kind === 'ribbon' || kind === 'name') {
        // 리본·사진 이름표(photoTag): textarea 최대 줄 수·글자 수(리본 3줄 60자 / 이름표 4줄 60자, 줄바꿈 제외) — 넘치면 다듬고 캐럿 유지
        const raw = els.input.value;
        const norm = kind === 'ribbon' ? normalizeRibbon(raw) : normalizeName(raw);
        if (raw !== norm) {
          const pos = Math.min(els.input.selectionStart == null ? norm.length : els.input.selectionStart, norm.length);
          els.input.value = norm;
          try { els.input.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
        }
        setInlineValue(kind, norm);
        sizeInlineInput();
        positionInline();
      } else {
        const L = INLINE_LIMITS[kind];
        const v = els.input.value.replace(/[\r\n]+/g, ' ').slice(0, L.maxlen);
        if (els.input.value !== v) els.input.value = v;
        setInlineValue(kind, v);
      }
    });
    els.input.addEventListener('keydown', function (e) {
      if (e.isComposing) return; // 한글 조합 중 Enter 는 무시
      if (e.key === 'Enter') {
        if (inline && (inline.kind === 'ribbon' || inline.kind === 'name')) {
          // 엔터 = 다음 줄 (리본 3줄 · 사진 이름표 4줄 — 이미 최대 줄이면 닫기)
          const v = els.input.value;
          const maxNl = (INLINE_LIMITS[inline.kind].maxlines || 1) - 1;
          if ((v.match(/\n/g) || []).length >= maxNl) { e.preventDefault(); closeInline(false); return; }
          e.preventDefault();
          const s = els.input.selectionStart == null ? v.length : els.input.selectionStart;
          const en = els.input.selectionEnd == null ? s : els.input.selectionEnd;
          const joined = v.slice(0, s) + '\n' + v.slice(en);
          const val = inline.kind === 'ribbon' ? normalizeRibbon(joined) : normalizeName(joined);
          els.input.value = val;
          const pos = Math.min(s + 1, val.length);
          try { els.input.setSelectionRange(pos, pos); } catch (e2) { /* noop */ }
          setInlineValue(inline.kind, val);
          sizeInlineInput();
          positionInline();
          return;
        }
        e.preventDefault(); closeInline(false);
      } else if (e.key === 'Escape') { e.preventDefault(); closeInline(true); }
    });
    els.input.addEventListener('blur', function () { closeInline(false); });
    // ✓ 완료 버튼(모바일 키보드 위 편집 바) — pointerdown 에서 바로 닫기(포커스 흔들림 없음) · click 은 키보드 Enter(detail 0)만
    if (els.done) {
      els.done.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (inline) { closeInline(false); swallowNextTap(); }
      });
      els.done.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (e.detail === 0 && inline) closeInline(false);
      });
      els.done.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    // 모바일 착붙 편집 바 — 바 바깥(캔버스·조작판 등)을 탭하면 깔끔히 닫힘 (바 안의 입력칸·버튼은 그대로)
    document.addEventListener('pointerdown', function (e) {
      if (!inline || !useDockEditBar()) return;
      const w = inlineEls().wrap;
      if (w && w.contains(e.target)) return;
      closeInline(false);
    }, true);
    // 입력창 바깥(종이 테두리·버튼)을 눌러도 포커스가 빠지지 않게
    els.wrap.addEventListener('pointerdown', function (e) {
      if (e.target !== els.input) e.preventDefault();
    });
    // 터치 탭 뒤 브라우저가 보내는 합성 mousedown 도 막는다 — 편집 바가 바로 그 자리에 열려 그 위에 칩(프리셋·글씨체)이 있어도
    // 합성 mousedown 이 포커스를 body 로 옮겨 입력창 blur → 편집이 닫히는 일이 없다 (실폰 리본 톡 편집 버그 수정)
    els.wrap.addEventListener('mousedown', function (e) {
      if (e.target !== els.input) e.preventDefault();
    });
    function bindSizeBtn(btn, dir) {
      if (!btn) return;
      // pointerdown 에서 바로 처리 · click 은 키보드 Enter(detail 0)만 — 바가 웅촉일 때 다른 버튼에 떨어진 click 무시
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (inline) stepInlineScale(inline.kind, dir);
      });
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (e.detail === 0 && inline) stepInlineScale(inline.kind, dir);
      });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    bindSizeBtn(els.minus, -1);
    bindSizeBtn(els.plus, 1);
    // ✨ 프리셋 칩(리본 편집 중에만 보임) — 누르면 입력칸에 채우고 포커스·커서 유지
    const presets = document.getElementById('inline-presets');
    if (presets) presets.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('.inline-preset') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      applyInlinePreset(b.textContent || '');
    });
    // 🎨 글씨체 칩(리본·말풍선 편집 중에만 보임) — 누르면 그 폰트 1파일만 FontFace.load() 로 불러 적용 (기본 = 기존 글씨체)
    const fontBox = document.getElementById('inline-fonts');
    if (fontBox) fontBox.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('.inline-font') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      applyFontChoice(b.getAttribute('data-font') || '');
    });
    // 🎀 리본 모양 칩 6종 (리본 편집 중에만 보임) — 누르면 캔버스 리본 모양이 바로 바뀜
    const shapeBox = document.getElementById('inline-shapes');
    if (shapeBox) shapeBox.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('.inline-shape') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (!inline || inline.kind !== 'ribbon') return;
      if (isOpeningTapGuard()) return;   // 편집을 연 그 탭의 합성 click 무시
      setRibbonShape(b.getAttribute('data-shape') || 'none');
    });
    // 🗨️ 말풍선 모양 3칩 (말풍선·사진 말풍선 편집 중에만 보임) — 누르면 둥근 타원/몽글 구름/반짝 외침 바로 적용
    const bshapeBox = document.getElementById('bubble-shapes');
    if (bshapeBox) bshapeBox.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('.inline-bshape') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (!inline) return;
      if (isOpeningTapGuard()) return;
      setBubbleShape(b.getAttribute('data-bshape') || 'round');
    });
    // ↺/↻ 말풍선 회전 (±10° 걸음 · ±40° 한도) — 누르는 순간 바로
    [['bubble-rot-l', -1], ['bubble-rot-r', 1]].forEach(function (pair) {
      const btn = document.getElementById(pair[0]);
      if (!btn) return;
      btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); if (inline) stepBubbleRot(pair[1]); });
      btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.detail === 0 && inline) stepBubbleRot(pair[1]); });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    });
    // 🎨 글씨 색 스와치 5종 (리본·말풍선 편집 중에만 보임) — 누르면 그 글씨 색이 바로 적용
    const colorBox = document.getElementById('inline-colors');
    if (colorBox) colorBox.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('.inline-color') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (!inline) return;
      if (isOpeningTapGuard()) return;   // 편집을 연 그 탭의 합성 click 무시
      setTextColor(inline.kind, b.getAttribute('data-color') || '');
    });
    // 리본 편집 바 왼쪽 ✥ 손잡이를 끌면 편집 중에도 리본 자리가 따라 움직인다
    const grip = els.grip;
    if (grip) {
      let gd = null;
      grip.addEventListener('pointerdown', function (e) {
        if (!inline || inline.kind !== 'ribbon') return;
        e.preventDefault(); e.stopPropagation();
        gd = { id: e.pointerId, x: e.clientX, y: e.clientY };
        try { grip.setPointerCapture(e.pointerId); } catch (e2) { /* noop */ }
      });
      grip.addEventListener('pointermove', function (e) {
        if (!gd || e.pointerId !== gd.id) return;
        e.preventDefault();
        const r = stage.canvas.getBoundingClientRect();
        if (!r.width) return;
        const kx = (STAGE_W / r.width) / (lastView.zoom || 1), ky = (STAGE_H / r.height) / (lastView.zoom || 1);
        const dx = (e.clientX - gd.x) * kx, dy = (e.clientY - gd.y) * ky;
        gd.x = e.clientX; gd.y = e.clientY;
        state.ribbonOx += dx; state.ribbonOy += dy;
        const c = clampRibbon();
        if (lastRibbon) { lastRibbon.x = c.cx; lastRibbon.y = c.cy; }
        dirty = true;
        positionInline();
      });
      const endGrip = function (e) {
        if (!gd || e.pointerId !== gd.id) return;
        gd = null;
        try { grip.releasePointerCapture(e.pointerId); } catch (e2) { /* noop */ }
      };
      grip.addEventListener('pointerup', endGrip);
      grip.addEventListener('pointercancel', endGrip);
      grip.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
  }

  // ============================================================
  // 6-C. 사진 틀(액자) 크기 조절 — 사진 틀을 톡! 누르면 작은 크림 종이 －/＋ 플로팅 바
  //   · 범위 0.70~1.30 (0.10 단위, 기본 1.0) · 사진 틀 중심 기준 스케일(테이프·이름표·사진 내용물 함께)
  //   · 평소 hidden (0px 스크롤) · 바깥 탭 / Escape / 사진 틀 다시 톡 → 닫힘
  //   · 하단 패널은 건드리지 않고 스테이지 위에만 뜨는 바 · renderScene 을 타므로 PNG·영상에도 그대로 반영
  // ============================================================
  const FRAME_LIMITS = { min: 0.70, max: 1.30, step: 0.10 };
  // 사진 틀 전체 이동 클램프 — 틀 중심이 캔버스(960×720)를 벗어나지 않게 (최소 절반·중심 기준 사분면은 항상 캔버스 안에 남는다)
  //   · 캔버스 밖으로 완전히 사라지지 않고, 남은 부분을 잡아 다시 끌어올 수 있는 크기를 보장
  function clampFramePos() {
    const cx = clamp(FRAME_GEO.cx + state.frameOx, 0, STAGE_W);
    const lift = autoLiftFrameNow();
    const cy = clamp(FRAME_GEO.cy + state.frameOy - lift, 0, STAGE_H);
    state.frameOx = cx - FRAME_GEO.cx;
    state.frameOy = cy + lift - FRAME_GEO.cy;
  }
  // 2026-12-29 ah: 자유 드래그 완화 — 말풍선 중심이 액자 둘레 ±size*0.80 안에서 자유롭게 (액자 밖으로 살짝 나가도 됨 · 예전 ±0.40)
  function clampPhotoTag() {
    const size = state.leftMode === 'char' ? FRAME_GEO.size : FRAME_GEO.size * (state.frameScale || 1);   // 투샷 모드 왼쪽 친구 말풍선은 액자 크기와 무관하게 400 기준
    const lim = size * 0.80;
    state.photoTagOx = clamp(Number(state.photoTagOx) || 0, -lim, lim);
    state.photoTagOy = clamp(Number(state.photoTagOy) || 0, -lim, lim);
  }
  function frameBarOpen() {
    const els = frameBarEls();
    return !!(els.bar && !els.bar.hidden);
  }
  function frameBarEls() {
    return {
      bar: document.getElementById('frame-size'),
      minus: document.getElementById('frame-minus'),
      plus: document.getElementById('frame-plus'),
      rotL: document.getElementById('frame-rot-l'),
      rotR: document.getElementById('frame-rot-r'),
    };
  }
  function setFrameScale(v) {
    const nv = Math.round(clamp(v, FRAME_LIMITS.min, FRAME_LIMITS.max) * 100) / 100;
    if (nv === state.frameScale) return;
    state.frameScale = nv;
    clampFramePos(); // 크기가 바뀌면 틀 안쪽 최소 겹침도 다시 보정
    dirty = true;
    positionFrameBar();
  }
  function stepFrameScale(dir) { setFrameScale(state.frameScale + dir * FRAME_LIMITS.step); }
  // 사진 틀 아랫쪽 중앙에 바를 두고 스테이지 안으로 clamp — 2026-12-29 ah: 옆 캐릭터·
  //   사진 말풍선을 피해 좌/우로 비켜 앉는다 (캐릭터 몸통 무게 4 · 이름표 말풍선 무게 1 → 점수가 가장 작은 자리 · 보통은 사진 틀 바로 아래 중앙)
  function positionFrameBar() {
    const els = frameBarEls();
    const bar = els.bar;
    if (!bar || bar.hidden) return;
    const r = stage.canvas.getBoundingClientRect();
    if (!r.width) return;
    const bw = bar.offsetWidth || 110, bh = bar.offsetHeight || 36;
    const pad = Math.max(6, r.width * 0.02);
    const maxLeft = Math.max(pad, r.width - bw - pad);
    // 사진 틀 아랫쪽 중앙(모양별 halfH 반영 · 화면 기준 세로) — 회전을 눌러도 바가 좌우로 튀지 않아 연달아 눌러도 안전
    const g = frameGeomNow();
    const L = frameShapeLayout(state.frameShape, g.size);
    const p = stageView(g.cx, g.cy + L.halfH);
    const top = clamp(p.y + 4, pad, Math.max(pad, r.height - bh - pad));
    // 피해야 할 상자들 (화면 CSS 좌표): 캐릭터 몸통(무게 4) · 사진 말풍선(무게 1)
    const obs = [];
    const mm = lastMascot;
    if (mm) {
      const a2 = stageView(mm.cx - mm.halfW, mm.staticTopY != null ? mm.staticTopY : mm.topY);
      const b3 = stageView(mm.cx + mm.halfW, mm.groundY + 12);
      obs.push({ x1: Math.min(a2.x, b3.x) - 4, x2: Math.max(a2.x, b3.x) + 4, y1: Math.min(a2.y, b3.y) - 4, y2: Math.max(a2.y, b3.y) + 4, w: 4 });
    }
    const t = lastPhotoTag;
    if (t) {
      const a = stageView(t.x, t.y), b2 = stageView(t.x + t.w, t.y + t.h);
      obs.push({ x1: Math.min(a.x, b2.x) - 4, x2: Math.max(a.x, b2.x) + 4, y1: Math.min(a.y, b2.y) - 4, y2: Math.max(a.y, b2.y) + 4, w: 1 });
    }
    const scoreAt = function (l) {
      let s = 0;
      for (let i = 0; i < obs.length; i++) {
        const o = obs[i];
        const ox = Math.min(l + bw, o.x2) - Math.max(l, o.x1);
        const oy = Math.min(top + bh, o.y2) - Math.max(top, o.y1);
        if (ox > 0 && oy > 0) s += ox * oy * o.w;
      }
      return s;
    };
    const center = clamp(p.x - bw / 2, pad, maxLeft);
    let left = center, best = scoreAt(center);
    if (best > 0) {
      // 사진 틀 바로 아래 중앙에서 겹치면 → 각 상자의 왼쪽/오른쪽 옆자리 후보 중 점수(겹침×무게)가 가장 작은 곳
      const cands = [center];
      for (let i = 0; i < obs.length; i++) {
        cands.push(clamp(obs[i].x1 - 6 - bw, pad, maxLeft), clamp(obs[i].x2 + 6, pad, maxLeft));
      }
      for (let i = 1; i < cands.length; i++) {
        const sc = scoreAt(cands[i]);
        if (sc < best - 1) { best = sc; left = cands[i]; }
      }
    }
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }
  // 🎯 2026-12-29 ah: 캐릭터 편집 바는 탭한 캐릭터 발밑 바로 아래 중앙에 (스테이지 경계 안 클램프 · PC·모바일 공통)
  function positionCharBar() {
    const els = charBarEls();
    const bar = els.bar;
    if (!bar || bar.hidden) return;
    const r = stage.canvas.getBoundingClientRect();
    if (!r.width) return;
    const bw = bar.offsetWidth || 220, bh = bar.offsetHeight || 37;
    const pad = Math.max(6, r.width * 0.02);
    const m = lastMascot;
    const ax = m ? clamp(m.cx, 0, STAGE_W) : MASCOT_GEO.mx;
    const ay = m ? m.groundY : MASCOT_GEO.groundY;   // 발밑(groundY) 바로 아래 — 크기·회전을 눌러도 바가 안 움직인다
    const p = stageView(ax, ay);
    const left = clamp(p.x - bw / 2, pad, Math.max(pad, r.width - bw - pad));
    const top = clamp(p.y + 3, pad, Math.max(pad, r.height - bh - pad));
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }
  function openFrameBar() {
    const els = frameBarEls();
    if (!els.bar) return;
    if (videoInfo.active) return; // 영상 녹화 중에는 편집 잠금
    if (inline) closeInline(false);
    closeCharBar();
    if (stickersOpen) closeStickerDrawer();   // ✨ 스티커 서랍이 열려 있으면 닫고 사진 틀 바로 전환
    els.bar.hidden = false;
    positionFrameBar();
  }
  function closeFrameBar() {
    const els = frameBarEls();
    if (!els.bar || els.bar.hidden) return;
    els.bar.hidden = true;
  }
  function toggleFrameBar() {
    const els = frameBarEls();
    if (!els.bar) return;
    if (els.bar.hidden) openFrameBar(); else closeFrameBar();
  }
  function bindFrameBar() {
    const els = frameBarEls();
    if (!els.bar) return;
    function bindStepBtn(btn, dir) {
      if (!btn) return;
      // pointerdown 에서 바로 처리 · click 은 키보드 Enter(detail 0)만 — 바 이동 중 다른 버튼에 떨어진 click 무시
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation(); stepFrameScale(dir);
      });
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (e.detail === 0) stepFrameScale(dir);
      });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    bindStepBtn(els.minus, -1);
    bindStepBtn(els.plus, 1);
    // 회전 ↺/↻ — 누르는 순간 바로 ±10° 스텝
    function bindRotBtn(btn, dir) {
      if (!btn) return;
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation(); stepFrameRot(dir);
      });
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (e.detail === 0) stepFrameRot(dir);
      });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    bindRotBtn(els.rotL, -1);
    bindRotBtn(els.rotR, 1);
    // 모양 5종 (torn · circle · heart · star · polaroid) — 이 버튼에서 시작된 탭만
    document.querySelectorAll('.shape-btn').forEach(function (btn) {
      let pdAt = 0;
      btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); pdAt = performance.now(); });
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        const started = pdAt && performance.now() - pdAt < 900;
        pdAt = 0;
        if (e.detail === 0 || started) setFrameShape(btn.getAttribute('data-shape'));
      });
    });
    // 바 안의 누름은 바깥 탭으로 보지 않는다
    els.bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    const stageCanvas = document.getElementById('stage');
    // 바깥 탭 → 닫힘 (캔버스 안의 탭은 bindStage 의 pointerdown/up 판정에 맡김)
    document.addEventListener('pointerdown', function (e) {
      if (els.bar.hidden) return;
      if (els.bar.contains(e.target)) return;
      if (stageCanvas && e.target === stageCanvas) return;
      closeFrameBar();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeFrameBar(); });
  }

  // ============================================================
  // 6-C-2. 🎯 캐릭터 톡! 편집 바 (2026-12-29 ag) — 캐릭터를 톡! 누르면 스테이지 아래 중앙에 뜸
  //   · 크기(－/＋) · 회전(↺/↻ ±10°) · 좌우반전(↔) · ✓ 완료 — 평소 hidden (하단 고정 바 없음)
  //   · 드래그(≥8px)는 이동 · 톡(<8px)은 편집 바 토글 · 바깥 탭 / ✓ 완료 / Escape → 닫힘
  // ============================================================
  function charBarEls() {
    return {
      bar: document.getElementById('char-bar'),
      minus: document.getElementById('char-minus'),
      plus: document.getElementById('char-plus'),
      rotL: document.getElementById('char-rot-l'),
      rotR: document.getElementById('char-rot-r'),
      flip: document.getElementById('char-flip'),
      done: document.getElementById('char-done'),
    };
  }
  function charBarOpen() {
    const els = charBarEls();
    return !!(els.bar && !els.bar.hidden);
  }
  function syncCharBarUI() {
    const els = charBarEls();
    if (els.flip) els.flip.setAttribute('aria-pressed', state.char.flip === -1 ? 'true' : 'false');
  }
  function openCharBar() {
    const els = charBarEls();
    if (!els.bar) return;
    if (videoInfo.active) return; // 영상 녹화 중에는 편집 잠금
    if (inline) closeInline(false);
    closeFrameBar();
    if (stickersOpen) closeStickerDrawer();
    els.bar.hidden = false;
    syncCharBarUI();
    positionCharBar();   // 2026-12-29 ah: 탭한 캐릭터 발밑 바로 아래에
  }
  function closeCharBar() {
    const els = charBarEls();
    if (!els.bar || els.bar.hidden) return;
    els.bar.hidden = true;
  }
  function toggleCharBar() {
    const els = charBarEls();
    if (!els.bar) return;
    if (els.bar.hidden) openCharBar(); else closeCharBar();
  }
  function bindCharBar() {
    const els = charBarEls();
    if (!els.bar) return;
    function bindBtn(btn, fn) {
      if (!btn) return;
      // pointerdown 에서 바로 처리 · click 은 키보드 Enter(detail 0)만 — 연달아 눌러도 빠짐없이
      btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
      btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) fn(); });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    bindBtn(els.minus, function () { setCharScale(state.char.scale / 1.12); });
    bindBtn(els.plus, function () { setCharScale(state.char.scale * 1.12); });
    bindBtn(els.rotL, function () { stepCharRot(-1); });
    bindBtn(els.rotR, function () { stepCharRot(1); });
    bindBtn(els.flip, function () { state.char.flip = -state.char.flip; syncCharBarUI(); dirty = true; });
    bindBtn(els.done, function () { closeCharBar(); swallowNextTap(500); });   // 20261229aq: 닫히며 그 자리 스테이지로 click 이 떨어지지 않게
    els.bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    const stageCanvas = document.getElementById('stage');
    // 바깥 탭 → 닫힘 (캔버스 안 탭은 bindStage 의 pointerdown/up 판정에 맡김)
    document.addEventListener('pointerdown', function (e) {
      if (els.bar.hidden) return;
      if (els.bar.contains(e.target)) return;
      if (stageCanvas && e.target === stageCanvas) return;
      closeCharBar();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCharBar(); });
  }

  // ============================================================
  // 6-C-3. 🐾 2026-12-29 ai — 왼쪽 친구(투샷 모드) 톡! 편집 바 · 빈 액자 선택 · 친구 고르기 서랍
  //   · 왼쪽 친구를 톡 → 왼쪽 친구 바로 아래 정렬: －/＋ 크기 · ↺/↻ 회전 ±10° · ↔ 좌우반전 · ⇄ 캐릭터 변경 · ✕ 사진으로 돌아가기 · ✓ 완료
  //   · 빈 사진 액자 탭 → [📷 내 사진 올리기] | [🐾 캐릭터 넣기]
  //   · ⇄ 캐릭터 변경 → .panel 자리를 덮는 친구 고르기 서랍 (7탭 · 66마리 + 포즈팩 · 칩은 열 때 JS 가 그림 → 첫 로딩 0KB)
  // ============================================================
  function leftBarEls() {
    return {
      bar: document.getElementById('left-bar'),
      minus: document.getElementById('left-minus'), plus: document.getElementById('left-plus'),
      rotL: document.getElementById('left-rot-l'), rotR: document.getElementById('left-rot-r'),
      flip: document.getElementById('left-flip'), change: document.getElementById('left-change'),
      tophoto: document.getElementById('left-tophoto'), done: document.getElementById('left-done'),
    };
  }
  function leftBarOpen() { const els = leftBarEls(); return !!(els.bar && !els.bar.hidden); }
  function syncLeftBarUI() {
    const els = leftBarEls();
    if (els.flip) els.flip.setAttribute('aria-pressed', state.leftChar.flip === -1 ? 'true' : 'false');
  }
  function positionLeftBar() {
    const els = leftBarEls();
    const bar = els.bar;
    if (!bar || bar.hidden) return;
    const r = stage.canvas.getBoundingClientRect();
    if (!r.width) return;
    const bw = bar.offsetWidth || 260, bh = bar.offsetHeight || 37;
    const pad = Math.max(6, r.width * 0.02);
    const m = lastLeft;
    const ax = m ? clamp(m.cx, 0, STAGE_W) : LEFT_GEO.mx;
    const ay = m ? m.groundY : LEFT_GEO.groundY - LAYOUT_LIFT;   // 발밑(groundY) 바로 아래 — 크기·회전을 눌러도 바가 안 움직인다
    const p = stageView(ax, ay);
    const left = clamp(p.x - bw / 2, pad, Math.max(pad, r.width - bw - pad));
    const top = clamp(p.y + 3, pad, Math.max(pad, r.height - bh - pad));
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }
  function openLeftBar() {
    const els = leftBarEls();
    if (!els.bar) return;
    if (videoInfo.active) return;   // 영상 녹화 중에는 편집 잠금
    if (inline) closeInline(false);
    closeFrameBar(); closeCharBar();
    if (stickersOpen) closeStickerDrawer();
    closeLeftPicker();
    els.bar.hidden = false;
    syncLeftBarUI();
    positionLeftBar();
  }
  function closeLeftBar() {
    const els = leftBarEls();
    if (!els.bar || els.bar.hidden) return;
    els.bar.hidden = true;
  }
  function toggleLeftBar() {
    const els = leftBarEls();
    if (!els.bar) return;
    if (els.bar.hidden) openLeftBar(); else closeLeftBar();
  }
  function bindLeftBar() {
    const els = leftBarEls();
    if (!els.bar) return;
    function bindBtn(btn, fn) {
      if (!btn) return;
      btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
      btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) fn(); });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    bindBtn(els.minus, function () { setLeftCharScale(state.leftChar.scale / 1.12); });
    bindBtn(els.plus, function () { setLeftCharScale(state.leftChar.scale * 1.12); });
    bindBtn(els.rotL, function () { stepLeftRot(-1); });
    bindBtn(els.rotR, function () { stepLeftRot(1); });
    bindBtn(els.flip, function () { state.leftChar.flip = -state.leftChar.flip; syncLeftBarUI(); dirty = true; });
    // 20261229aq: pointerdown 이 UI 를 바꿔 그 자리에 다른 버튼이 드러나도, 같은 탭 click 이 그 버튼을 누르지 않게 삼킨다
    bindBtn(els.change, function () { openLeftPicker(); swallowNextTap(500, '#left-picker'); });
    bindBtn(els.tophoto, function () { setLeftMode('photo'); swallowNextTap(500); });
    bindBtn(els.done, function () { closeLeftBar(); swallowNextTap(500); });
    els.bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    const stageCanvas = document.getElementById('stage');
    document.addEventListener('pointerdown', function (e) {
      if (els.bar.hidden) return;
      if (els.bar.contains(e.target)) return;
      if (stageCanvas && e.target === stageCanvas) return;
      closeLeftBar();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLeftBar(); });
  }

  // ---- 빈 사진 액자 선택 — [📷 내 사진 올리기] | [🐾 캐릭터 넣기] (액자 아래에 붙는 작은 크림 카드) ----
  function leftChoiceEls() {
    return { bar: document.getElementById('left-choice'), photo: document.getElementById('left-choice-photo'), char: document.getElementById('left-choice-char') };
  }
  function leftChoiceOpen() { const e = leftChoiceEls(); return !!(e.bar && !e.bar.hidden); }
  function positionLeftChoice() {
    const els = leftChoiceEls();
    const bar = els.bar;
    if (!bar || bar.hidden) return;
    const r = stage.canvas.getBoundingClientRect();
    if (!r.width) return;
    const bw = bar.offsetWidth || 220, bh = bar.offsetHeight || 40;
    const pad = Math.max(6, r.width * 0.02);
    const g = frameGeomNow();
    const L = frameShapeLayout(state.frameShape, g.size);
    const p = stageView(g.cx, g.cy + L.halfH);   // 빈 사진 액자 아랫쪽 중앙
    const left = clamp(p.x - bw / 2, pad, Math.max(pad, r.width - bw - pad));
    const top = clamp(p.y + 4, pad, Math.max(pad, r.height - bh - pad));
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }
  function openLeftChoice() {
    const els = leftChoiceEls();
    if (!els.bar) return;
    if (videoInfo.active) return;
    if (inline) closeInline(false);
    closeFrameBar(); closeCharBar(); closeLeftBar();
    els.bar.hidden = false;
    positionLeftChoice();
    ensureLeftCharLoaded(state.leftChar.key);   // 20261229aq: 선택 카드가 뜬 사이 기본 왼쪽 친구 스프라이트를 미리 받아 둔다
  }
  function closeLeftChoice() {
    const els = leftChoiceEls();
    if (!els.bar || els.bar.hidden) return;
    els.bar.hidden = true;
  }
  function bindLeftChoice() {
    const els = leftChoiceEls();
    if (!els.bar) return;
    function bindTap(btn, fn) {
      if (!btn) return;
      btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
      btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) fn(); });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    // 20261229aq: [🐾 캐릭터 넣기] 를 누르면 왼쪽 편집 바가 바로 그 자리 밑에 열린다 — 같은 탭 click 이 바 버튼(✕ 사진으로 돌아가기/✓ 완료)을
    //   누르면 왼쪽 친구가 사라진다 → 그 click 을 삼킨다(방금 열린 바 안쪽 진짜 탭·사진 고르기 input.click() 은 통과)
    bindTap(els.photo, function () { closeLeftChoice(); openPhotoPicker(); swallowNextTap(500, '#left-bar'); });
    bindTap(els.char, function () { closeLeftChoice(); setLeftMode('char'); openLeftBar(); swallowNextTap(500, '#left-bar'); });
    els.bar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    const stageCanvas = document.getElementById('stage');
    document.addEventListener('pointerdown', function (e) {
      if (els.bar.hidden) return;
      if (els.bar.contains(e.target)) return;
      if (stageCanvas && e.target === stageCanvas) return;
      closeLeftChoice();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLeftChoice(); });
  }

  // ---- 🐾 왼쪽 친구 고르기 서랍 — 7탭 · 모든 캐릭터(66마리 + 포즈팩)를 얼굴 칩으로 (열 때 JS 가 그림 → 첫 로딩 0KB) ----
  let leftPickerOpen = false, leftPickerTab = 'popular';
  function leftPickerEls() {
    return { drawer: document.getElementById('left-picker'), tabs: document.getElementById('left-picker-tabs'), grid: document.getElementById('left-picker-grid'), close: document.getElementById('left-picker-close'), done: document.getElementById('left-picker-done') };
  }
  function positionLeftPicker() {
    const els = leftPickerEls();
    const d = els.drawer;
    if (!d || d.hidden) return;
    const panel = document.querySelector('.panel');
    if (!panel) return;
    // 20261231by: 모바일(≤979px)은 스티커 서랍과 같이 문서 좌표(absolute) — 페이지 스크롤과 함께 .panel 을 따라간다
    if (mobileDrawerInFlow()) { placeFlowDrawer(d, panel); return; }
    const pr = panel.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const left = Math.round(pr.left);
    const top = Math.max(4, Math.round(pr.top));
    let w = Math.round(pr.width);
    let h = Math.round(pr.bottom - top);
    if (vh) h = Math.min(h, vh - top - 4);
    if (vw) w = Math.min(w, vw - 8);
    d.style.left = left + 'px';
    d.style.top = top + 'px';
    d.style.width = Math.max(120, w) + 'px';
    d.style.height = Math.max(120, h) + 'px';
  }
  function renderLeftPicker() {
    const els = leftPickerEls();
    if (!els.drawer) return;
    if (els.tabs) {
      els.tabs.innerHTML = '';
      TABS.forEach(function (tb) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'lp-tab'; b.setAttribute('role', 'tab');
        b.setAttribute('data-world', tb.key);
        const on = tb.key === leftPickerTab;
        b.setAttribute('aria-selected', on ? 'true' : 'false');
        b.tabIndex = on ? 0 : -1;
        b.textContent = t('world_' + tb.key);
        b.addEventListener('click', function () { leftPickerTab = tb.key; renderLeftPicker(); preloadLeftPickerTab(tb.key); });
        els.tabs.appendChild(b);
      });
      const cur = els.tabs.querySelector('.lp-tab[aria-selected="true"]');
      if (cur && els.tabs.scrollWidth > els.tabs.clientWidth + 1) {
        const sr = els.tabs.getBoundingClientRect(), cr = cur.getBoundingClientRect();
        if (cr.left < sr.left || cr.right > sr.right) els.tabs.scrollLeft += (cr.left + cr.right) / 2 - (sr.left + sr.right) / 2;
      }
    }
    if (els.grid) {
      els.grid.innerHTML = '';
      displayKeysOf(leftPickerTab).forEach(function (key) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'lp-chip'; b.setAttribute('role', 'radio');
        b.setAttribute('data-mascot', key);
        const on = key === state.leftChar.key;
        b.setAttribute('aria-checked', on ? 'true' : 'false');
        const face = document.createElement('span');
        const ow = OWNER_OF[key] || 'oddling';
        face.className = 'face ' + (ow === 'oddling' ? ('face-' + key) : ('face-w-' + ow));
        const img = document.createElement('img');
        img.src = mascotFaceSrc(leftPickerTab, key); img.alt = ''; img.width = 28; img.height = 28; img.draggable = false;
        face.appendChild(img);
        const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = t('name_' + key);
        b.appendChild(face); b.appendChild(nm);
        b.addEventListener('pointerdown', function () { ensureLeftCharLoaded(key); });   // 20261229aq: 누르는 순간 미리 로드 시작 (click 보다 먼저)
        b.addEventListener('click', function () {
          // 🐾 2026-12-29 ak (사장님 UX 제보): 캐릭터 칩을 눌러도 서랍을 닫지 않는다 — 위 스테이지의 왼쪽 친구만 실시간 교체, 서랍은 열어 둔 채로 여러 마리를 연속 비교
          //   · 서랍이 닫힐 때: ✓ 완료 · ✕ 닫기 · 바깥 탭 · Escape → 그때 왼쪽 친구 편집 바로 돌아간다
          //   · 현재 선택된 칩에 강조 테두리(aria-checked) — 다시 그리지 않고 그 자리에서 표시만 옮긴다(스크롤 위치·눌린 자리 유지)
          setLeftCharKey(key);
          nudgeChar('left');   // 20261231bw: 왼쪽 친구를 새로 고르면 가볍게 한 번 까딱
          Array.prototype.forEach.call(els.grid.querySelectorAll('.lp-chip'), function (c) {
            c.setAttribute('aria-checked', c.getAttribute('data-mascot') === key ? 'true' : 'false');
          });
        });
        els.grid.appendChild(b);
      });
      els.grid.scrollTop = 0;
    }
  }
  // 20261229aq: 왼쪽 친구 고르기 서랍을 열면 그 탭 캐릭터 스프라이트를 미리 받아 둔다 — 첫 탭(선택 → ✓ 완료)에서 빈 화면 0
  //   · 같은 lazy 로더(ensureLeftCharLoaded)를 그대로 재사용 · 추가 이미지 0KB · 로드되는 즉시 afterSpriteLoaded() 로 그려진다
  function preloadLeftPickerTab(world) {
    if (!world) return;
    try { displayKeysOf(world).forEach(function (k) { ensureLeftCharLoaded(k); }); } catch (e) { /* noop */ }
  }
  function openLeftPicker() {
    if (videoInfo.active) return;
    if (inline) closeInline(false);
    closeFrameBar(); closeCharBar(); closeLeftBar();
    if (stickersOpen) closeStickerDrawer();
    leftPickerOpen = true;
    leftPickerTab = WORLD_OF[state.leftChar.key] || DEFAULT_TAB;
    const els = leftPickerEls();
    if (els.drawer) els.drawer.hidden = false;
    if (document.body) document.body.classList.add('left-picker-open');
    renderLeftPicker();
    preloadLeftPickerTab(leftPickerTab);
    positionLeftPicker();
    dirty = true;
  }
  function closeLeftPicker() {
    if (!leftPickerOpen) return;
    leftPickerOpen = false;
    const els = leftPickerEls();
    if (els.drawer) els.drawer.hidden = true;
    if (document.body) document.body.classList.remove('left-picker-open');
    dirty = true;
  }
  function bindLeftPicker() {
    const els = leftPickerEls();
    // 🐾 2026-12-29 ak: 서랍을 닫을 때는 왼쪽 친구 편집 바로 돌아간다 (✓ 완료 · ✕ · 바깥 탭 · Escape 모두)
    const closeAndReturn = function () {
      closeLeftPicker();
      if (state.leftMode === 'char' && !leftBarOpen()) openLeftBar();
    };
    if (els.close) els.close.addEventListener('click', function () { closeAndReturn(); });
    if (els.done) {
      els.done.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        closeAndReturn();
        // 20261229aq: [✓ 완료] 자리는 서랍이 닫히는 순간 그 아래 .panel 첫 줄의 [🐾 친구] 알약과 겹친다 —
        //   실폰 크롬이 같은 탭 click 을 그 알약으로 보내면 leftMode 가 photo 로 되돌아가 왼쪽 친구가 사라진다 → 500ms 동안 click 을 삼킨다
        swallowNextTap(500, '#left-bar');
      });
      els.done.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (e.detail === 0) closeAndReturn(); });
      els.done.addEventListener('mousedown', function (e) { e.preventDefault(); });
    }
    if (els.drawer) els.drawer.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    document.addEventListener('pointerdown', function (e) {
      if (!leftPickerOpen) return;
      if (els.drawer && els.drawer.contains(e.target)) return;
      if (stage.canvas && e.target === stage.canvas) return;
      closeAndReturn();
    }, true);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && leftPickerOpen) closeAndReturn(); });
  }

  // ============================================================
  // 6-D. ✨ 미니 스티커 서랍 — 탭해서 카드 중앙에 톡! · 손가락으로 끌어 이동 · 고른 스티커만 크기/회전/삭제
  //   · ✨ 스티커 알약(세계 탭 줄 오른쪽) → 하단 .panel 자리를 서랍이 통째로 덮는다 (캡컷식 텍스트 편집 패널과 같은 패턴!)
  //   · state.stickers[] 최대 15개 · 자동 임시저장(oddling_card_draft_v1)에 stickers[] 로 저장·복원 · ↺ 초기화 시 비워짐
  //   · 사진 출력(1280×960 JPEG) · 영상 저장(MP4/WebM) · GIF 는 renderScene 을 타므로 스티커가 그대로 선명하게 찍힌다
  // ============================================================
  function stickerEls() {
    return {
      drawer: document.getElementById('sticker-drawer'),
      toggle: document.getElementById('sticker-toggle'),
      tabs: document.getElementById('sticker-tabs'),
      chips: document.getElementById('sticker-chips'),
      scroll: document.getElementById('sticker-scroll'),
      count: document.getElementById('sticker-count'),
      hint: document.getElementById('sticker-hint'),
      ctrls: document.getElementById('sticker-ctrls'),
      minus: document.getElementById('sticker-minus'),
      plus: document.getElementById('sticker-plus'),
      rotL: document.getElementById('sticker-rot-l'),
      rotR: document.getElementById('sticker-rot-r'),
      del: document.getElementById('sticker-del'),
      done: document.getElementById('sticker-done'),
      close: document.getElementById('sticker-close'),
    };
  }
  function stickerById(id) {
    if (id == null) return null;
    for (let i = 0; i < state.stickers.length; i++) if (state.stickers[i].id === id) return state.stickers[i];
    return null;
  }
  function selectedSticker() { return stickersOpen ? stickerById(selectedStickerId) : null; }
  function stickerName(kind) {
    const d = STICKER_DEFS[kind];
    if (d && d.key) return t('name_' + d.key);   // 20261231bx: 캐릭터 스티커 — 캐릭터 이름
    return t('st_' + kind);
  }

  // ---- 20261231bx: 스티커 분류 4탭 — 기본 · 겨울·새해 · 스포츠 · 캐릭터 ----
  //   · 칩은 탭을 처음 누를 때 그림이 들어간 DOM 을 만든다 → 첫 화면은 기본 20종(벡터 canvas) 그대로, 이미지 요청 0건
  //   · 캐릭터 탭 칩 = 글씨 없는 투명 캐릭터 그림만 (aria-label·title 에만 이름) — 탭하면 카드에 스티커로 붙는다
  let stickerTab = 'basic';
  const stickerPaneBuilt = { basic: true, winter: false, sports: false, chars: false };
  function stickerPaneId(tab) { return tab === 'basic' ? 'sticker-chips' : 'sticker-pane-' + tab; }
  function buildStickerPane(tab) {
    if (tab === 'basic' || stickerPaneBuilt[tab]) return;
    const pane = document.getElementById(stickerPaneId(tab));
    if (!pane) return;
    stickerPaneBuilt[tab] = true;
    pane.innerHTML = '';
    const frag = document.createDocumentFragment();
    if (tab === 'winter' || tab === 'sports') {
      const list = tab === 'winter' ? STICKER_WINTER : STICKER_SPORTS;
      list.forEach(function (it) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sticker-chip img-chip'; b.setAttribute('data-sticker', it[0]);
        const im = document.createElement('img');
        im.className = 'sticker-prev'; im.alt = ''; im.width = 32; im.height = 32; im.draggable = false;
        im.src = STICKER_DEFS[it[0]].img;
        const sp = document.createElement('span'); sp.className = 'stk-nm'; sp.textContent = t('st_' + it[0]);
        b.appendChild(im); b.appendChild(sp);
        frag.appendChild(b);
      });
    } else if (tab === 'chars') {
      CHAR_STICKER_DEFS.forEach(function (m) {
        const id = 'ch_' + m.key;
        const d = STICKER_DEFS[id];
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sticker-chip char-chip'; b.setAttribute('data-sticker', id);
        const im = document.createElement('img');
        im.className = 'sticker-prev char-thumb'; im.alt = ''; im.width = 48; im.height = 48; im.draggable = false;
        im.src = d.thumb;
        b.appendChild(im);
        b.setAttribute('aria-label', t('name_' + d.key));
        b.setAttribute('title', t('name_' + d.key));
        frag.appendChild(b);
      });
    }
    pane.appendChild(frag);
    refreshStickerPaneText();
  }
  function refreshStickerPaneText() {
    ['winter', 'sports', 'chars'].forEach(function (tab) {
      if (!stickerPaneBuilt[tab]) return;
      const pane = document.getElementById(stickerPaneId(tab));
      if (!pane) return;
      pane.querySelectorAll('.sticker-chip').forEach(function (b) {
        const kind = b.getAttribute('data-sticker');
        if (tab === 'chars') {
          const d = STICKER_DEFS[kind]; if (!d) return;
          b.setAttribute('aria-label', t('name_' + d.key));
          b.setAttribute('title', t('name_' + d.key));
        } else {
          const sp = b.querySelector('.stk-nm'); if (sp) sp.textContent = t('st_' + kind);
        }
      });
    });
  }
  function setStickerTab(tab) {
    if (STICKER_TABS.indexOf(tab) < 0) tab = 'basic';
    stickerTab = tab;
    const els = stickerEls();
    if (els.tabs) els.tabs.querySelectorAll('.sticker-tab').forEach(function (b) {
      const on = b.getAttribute('data-stab') === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    STICKER_TABS.forEach(function (k) {
      const pane = document.getElementById(stickerPaneId(k));
      if (pane) pane.hidden = k !== tab;
      if (k === tab) buildStickerPane(k);
    });
    if (els.scroll) els.scroll.scrollTop = 0;
    syncStickerUI();
    dirty = true;
  }
  function stickerHintText() {
    const cur = selectedSticker();
    if (cur) return fmt(t('stickerSelHint'), { name: stickerName(cur.kind) });
    if (state.stickers.length >= STICKER_MAX) return t('stickerMax');
    return t('stickerHint');
  }
  // 드래그·탭 판정 — 맨 나중에 붙인 스티커(맨 앞)부터 역순으로 · 회전 반영 · 손가락 여유 +8
  function stickerHitAt(p) {
    if (!state.stickers.length) return null;
    const q = unviewPoint(p);
    for (let i = state.stickers.length - 1; i >= 0; i--) {
      const s = state.stickers[i];
      const d = STICKER_DEFS[s.kind];
      if (!d) continue;
      const hw = s.size / 2 + 8, hh = s.size * (d.h / d.w) / 2 + 8;
      const dx = q.x - s.x, dy = q.y - s.y;
      const cs = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
      const lx = dx * cs + dy * sn, ly = -dx * sn + dy * cs;
      if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return s;
    }
    return null;
  }
  function syncStickerUI() {
    const els = stickerEls();
    if (!els.drawer) return;
    refreshStickerPaneText();   // 20261230as: 지금까지 만들어진 탭(겨울·스포츠·캐릭터) 칩 이름도 새 언어로
    const n = state.stickers.length;
    const full = n >= STICKER_MAX;
    if (els.count) els.count.textContent = n + ' / ' + STICKER_MAX;
    if (els.drawer) {
      // 칩 모두 한 번에 비활성/활성 — 최대 15개가 되면 전부 꺼진다 (탭별 칩 포함)
      els.drawer.querySelectorAll('.sticker-chip').forEach(function (b) {
        b.disabled = full;
        b.setAttribute('aria-disabled', full ? 'true' : 'false');
      });
    }
    const cur = selectedSticker();
    // 20261229an: 정적 2줄 안내는 평상시 숨김(오른쪽 위 n / 15 카운터가 있다) · 선택했을 때(stickerSelHint)와 15개 꽉 찼을 때(stickerMax)만 한 줄 표시
    const showHint = !!cur || full;
    if (els.hint) {
      els.hint.textContent = stickerHintText();
      els.hint.hidden = !showHint;
    }
    els.drawer.classList.toggle('has-hint', showHint);
    if (els.ctrls) els.ctrls.classList.toggle('is-empty', !cur);
    [els.minus, els.plus, els.rotL, els.rotR, els.del].forEach(function (b) { if (b) b.disabled = !cur; });
    if (els.toggle) els.toggle.setAttribute('aria-pressed', stickersOpen ? 'true' : 'false');
    if (els.drawer) els.drawer.classList.toggle('has-sel', !!cur);
  }
  // 20261231by: 모바일(≤979px)은 서랍이 문서 좌표(position:absolute) — .panel 자리에 정확히 붙어 페이지 스크롤과 함께 움직인다
  //   · 예전엔 fixed + body overflow:hidden 이라 짧은 폰(360×640 등)에서 스크롤 잠김 → 상단 바가 잘린 채 안 움직였다
  //   · 데스크톱(≥980px)은 한 화면 고정이라 기존대로 fixed + 뷰포트 좌표 (CSS @media 980 과 짝)
  function mobileDrawerInFlow() {
    try { return !!(window.matchMedia && window.matchMedia('(max-width:979px)').matches); } catch (e) { return false; }
  }
  // 20261231by: 모바일 서랍(스티커·왼쪽 친구) 공통 배치 — 문서 좌표(position:absolute)로 .panel 위에 딱 붙이되,
  //   높이는 지금 보이는 뷰포트 안에 들어오게만 맞춘다 (페이지를 튀기지 않는다 → 열자마자 상단 바까지 그대로 보인다)
  //   · .panel 머리가 화면 위로 가려져 있으면(아래까지 스크롤한 상태) 머리·탭이 보이게끔만 살짝 올린다
  function placeFlowDrawer(d, panel) {
    const pr = panel.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const sx = window.pageXOffset || window.scrollX || 0;
    const sy = window.pageYOffset || window.scrollY || 0;
    const left = Math.round(pr.left + sx);
    const top = Math.round(pr.top + sy);
    const w = Math.max(120, Math.round(pr.width));
    let topV = Math.round(pr.top);
    if (topV < 4) { window.scrollBy(0, topV - 4); topV = 4; }
    const avail = vh ? (vh - topV - 4) : pr.height;
    let h = Math.round(pr.height);
    if (avail >= 120) h = Math.min(h, avail);
    d.style.left = left + 'px';
    d.style.top = top + 'px';
    d.style.width = w + 'px';
    d.style.height = Math.max(120, h) + 'px';
  }
  function positionStickerDrawer() {
    const els = stickerEls();
    const d = els.drawer;
    if (!d || d.hidden) return;
    const panel = document.querySelector('.panel');
    if (!panel) return;
    if (mobileDrawerInFlow()) { placeFlowDrawer(d, panel); return; }
    const pr = panel.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const left = Math.round(pr.left);
    const top = Math.max(4, Math.round(pr.top));
    let w = Math.round(pr.width);
    let h = Math.round(pr.bottom - top);
    if (vh) h = Math.min(h, vh - top - 4);
    if (vw) w = Math.min(w, vw - 8);
    d.style.left = left + 'px';
    d.style.top = top + 'px';
    d.style.width = Math.max(120, w) + 'px';
    d.style.height = Math.max(120, h) + 'px';
  }
  function openStickerDrawer() {
    if (videoInfo.active) return;   // 영상 녹화 중에는 편집 잠금
    if (inline) closeInline(false);
    closeFrameBar();
    closeCharBar();
    stickersOpen = true;
    const els = stickerEls();
    if (els.drawer) els.drawer.hidden = false;
    if (document.body) document.body.classList.add('sticker-drawer-open');
    positionStickerDrawer();
    // 열 때마다 맨 위(1줄째)부터 — 2줄 + 3번째 줄 살짝(peek)이 첫 화면 · 20261230as: 지금 골라 둔 분류 탭 그대로
    setStickerTab(stickerTab);
    if (els.scroll) els.scroll.scrollTop = 0;
    syncStickerUI();
    dirty = true;
  }
  function closeStickerDrawer() {
    if (!stickersOpen) return;
    stickersOpen = false;
    selectedStickerId = null;
    const els = stickerEls();
    if (els.drawer) els.drawer.hidden = true;
    if (document.body) document.body.classList.remove('sticker-drawer-open');
    syncStickerUI();
    dirty = true;
  }
  // 스티커 칩 탭 → 카드 중앙에 톡! (겹치지 않게 8자리 오프셋을 차례로) · 방금 붙인 스티커가 선택된다
  function addSticker(kind) {
    const d = STICKER_DEFS[kind];
    if (!d) return null;
    if (state.stickers.length >= STICKER_MAX) { syncStickerUI(); return null; }
    // 15개까지 겹치지 않게 카드 안에 퍼진 15자리 — 1~8은 기존 그대로(가운데 둘레) · 9~15는 카드 바깥 둘레로 넓게 퍼뜨려 서로 안 가림
    const offs = [[0, 0], [104, 66], [-108, 70], [110, -64], [-112, -68], [0, 104], [0, -100], [150, 0], [-330, 0], [330, 0], [0, 230], [0, -230], [260, 180], [-260, 180], [260, -180]];
    const o = offs[state.stickers.length % offs.length];
    const st = {
      id: ++stickerSeq, kind: kind,
      x: clamp(STAGE_W / 2 + o[0], 30, STAGE_W - 30),
      y: clamp(STAGE_H / 2 + o[1], 30, STAGE_H - 30),
      size: d.w, rot: d.rot0,
    };
    state.stickers.push(st);
    selectedStickerId = st.id;
    stickerKindPreload(kind);   // 20261230as: 이미지 스티커는 붙이는 순간 그때부터 받는다 (첫 화면 0건)
    dirty = true;
    syncStickerUI();
    return st;
  }
  function selectSticker(id) {
    if (id != null && !stickerById(id)) id = null;
    if (selectedStickerId === id) { syncStickerUI(); return; }
    selectedStickerId = id;
    dirty = true;
    syncStickerUI();
  }
  function stepStickerSize(dir) {
    const st = selectedSticker();
    if (!st) return;
    const d = STICKER_DEFS[st.kind];
    const f = dir > 0 ? STICKER_SIZE_STEP : 1 / STICKER_SIZE_STEP;
    st.size = Math.round(clamp(st.size * f, d.w * STICKER_SIZE_MIN, d.w * STICKER_SIZE_MAX) * 10) / 10;
    dirty = true;
  }
  function stepStickerRot(dir) {
    const st = selectedSticker();
    if (!st) return;
    st.rot = Math.round(((st.rot || 0) + dir * STICKER_ROT_STEP) * 1000) / 1000;
    dirty = true;
  }
  function deleteSelectedSticker() {
    const st = selectedSticker();
    if (!st) return;
    const i = state.stickers.indexOf(st);
    if (i >= 0) state.stickers.splice(i, 1);
    selectedStickerId = null;
    dirty = true;
    syncStickerUI();
  }
  // 칩 미리보기 — 같은 Canvas2D 벡터 아트를 128px 캔버스에 꽉 차게 (외부 이미지 0)
  function drawStickerPreviewCanvas(canvas, kind) {
    const d = STICKER_DEFS[kind];
    const ctx = canvas.getContext('2d');
    if (!d || !ctx) return;
    const cw = canvas.width, ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);
    const boxH = d.h / d.w * 100;
    const k = Math.min(cw * 0.84 / 100, ch * 0.84 / boxH);
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.scale(k, k);
    STICKER_ART[kind](ctx, 0);
    ctx.restore();
  }
  function initStickerPreviews() {
    document.querySelectorAll('canvas[data-sticker-prev]').forEach(function (cv) {
      drawStickerPreviewCanvas(cv, cv.getAttribute('data-sticker-prev'));
    });
  }
  function bindStickerDrawer() {
    const els = stickerEls();
    if (els.toggle) els.toggle.addEventListener('click', function () {
      if (stickersOpen) closeStickerDrawer(); else openStickerDrawer();
    });
    // 20261230as: 분류 탭 (기본 · 겨울·새해 · 스포츠 · 캐릭터) — 처음 누를 때 그 탭 칩을 만들고 이미지를 받는다
    if (els.tabs) els.tabs.addEventListener('click', function (e) {
      const tb = e.target && e.target.closest ? e.target.closest('.sticker-tab') : null;
      if (!tb) return;
      const tab = tb.getAttribute('data-stab');
      if (tab && tab !== stickerTab) setStickerTab(tab);
    });
    // 모든 탭의 칩을 받도록 서랍 전체에 위임 (탭 컨테이너가 아니라 drawer 에 건다)
    if (els.drawer) els.drawer.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('.sticker-chip') : null;
      if (!b || b.disabled) return;
      addSticker(b.getAttribute('data-sticker'));
    });
    if (els.close) els.close.addEventListener('click', function () { closeStickerDrawer(); });
    if (els.done) els.done.addEventListener('click', function () { closeStickerDrawer(); });
    if (els.minus) els.minus.addEventListener('click', function () { stepStickerSize(-1); });
    if (els.plus) els.plus.addEventListener('click', function () { stepStickerSize(1); });
    if (els.rotL) els.rotL.addEventListener('click', function () { stepStickerRot(-1); });
    if (els.rotR) els.rotR.addEventListener('click', function () { stepStickerRot(1); });
    if (els.del) els.del.addEventListener('click', function () { deleteSelectedSticker(); });
    // 20261230as: 손가락이 칩에 닿는 순간 미리 받아 둔다 → 탭하고 바로 그려진다 (캐릭터는 원본 스프라이트)
    if (els.drawer) els.drawer.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      const b = e.target && e.target.closest ? e.target.closest('.sticker-chip') : null;
      if (b && b.getAttribute('data-sticker')) stickerKindPreload(b.getAttribute('data-sticker'));
    });
    // 서랍 바깥 탭(캔버스 제외) → 닫힘 · Escape → 닫힘
    document.addEventListener('pointerdown', function (e) {
      if (!stickersOpen) return;
      if (els.drawer && els.drawer.contains(e.target)) return;
      if (els.toggle && els.toggle.contains(e.target)) return;
      if (stage.canvas && e.target === stage.canvas) return;   // 캔버스 탭은 bindStage 가 스티커 선택·해제를 처리
      closeStickerDrawer();
    }, true);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && stickersOpen && !inline) closeStickerDrawer();
    });
  }

  // ============================================================
  // 7. 오르골 (Web Audio API 합성 — 영상에 자동 믹스)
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
    // 🎆 새해 — 자체 작곡 새해 종소리·반짝 팡파르 (퍼블릭 도메인 멜로디 미사용)
    newyear: { beat: 0.34, notes: [
      ['G4', .5], ['C5', .5], ['E5', .5], ['G5', .5], ['E5', .5], ['G5', .5], ['C6', 1],
      ['A4', .5], ['C5', .5], ['F5', .5], ['A5', .5], ['F5', .5], ['A5', .5], ['C6', 1],
      ['B4', .5], ['D5', .5], ['G5', .5], ['B5', .5], ['G5', .5], ['B5', .5], ['D6', 1],
      ['C6', .5], ['G5', .5], ['E5', .5], ['G5', .5], ['C6', 1.5], ['C6', .75], ['E6', .75], ['C6', 1.5],
    ] },
    // 🌸 봄 벚꽃 — 자체 작곡 가벼운 생오르골 아르페지오 (C 메이저 펜타토닉)
    spring: { beat: 0.36, notes: [
      ['E5', .5], ['G5', .5], ['C6', .5], ['B5', .5], ['G5', .5], ['E5', 1],
      ['D5', .5], ['G5', .5], ['B5', .5], ['A5', .5], ['G5', .5], ['D5', 1],
      ['C5', .5], ['E5', .5], ['A5', .5], ['G5', .5], ['E5', .5], ['C5', 1],
      ['F5', .5], ['A5', .5], ['C6', .5], ['B5', .5], ['A5', .5], ['G5', .5], ['C6', 1.5],
    ] },
    // ❄️ 겨울 — 자체 작곡 포근한 생오르골 자장가 (F 메이저)
    winter: { beat: 0.42, notes: [
      ['F5', .75], ['E5', .25], ['D5', .5], ['C5', .5], ['A4', .5], ['C5', 1.5],
      ['D5', .5], ['F5', .5], ['A5', .5], ['G5', .5], ['F5', 1],
      ['E5', .5], ['G5', .5], ['C6', .5], ['A5', .5], ['G5', .5], ['E5', 1],
      ['F5', .5], ['A5', .5], ['C6', .5], ['A5', .5], ['G5', .5], ['F5', 1.5],
    ] },
  };
  let ac = null, gate = null, bus = null, recDest = null;

  function ensureAudio() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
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
  // 오르골 한 음 — 어느 AudioContext(실시간 ac / 오프라인 OfflineAudioContext)에서도 같은 음색으로 합성
  function toneOn(ctx, dest, t, freq, dur, vel) {
    const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = freq * 2.004;
    const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = freq * 4.02;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0004, t + Math.max(0.45, dur));
    const g2 = ctx.createGain(); g2.gain.value = 0.15;
    const g3 = ctx.createGain(); g3.gain.value = 0.045;
    o1.connect(g); o2.connect(g2); g2.connect(g); o3.connect(g3); g3.connect(g);
    g.connect(dest);
    const end = t + Math.max(0.45, dur) + 0.06;
    o1.start(t); o2.start(t); o3.start(t);
    o1.stop(end); o2.stop(end); o3.stop(end);
  }
  function tone(t, freq, dur, vel) { toneOn(ac, bus, t, freq, dur, vel); }
  function scheduleMelodyOn(ctx, dest, mel, startAt) {
    let t = startAt;
    for (let i = 0; i < mel.notes.length; i++) {
      const n = mel.notes[i][0], b = mel.notes[i][1];
      const dur = b * mel.beat;
      toneOn(ctx, dest, t, noteFreq(n) * 2, Math.max(0.5, dur * 2.1), 0.2);
      t += dur;
    }
    return t - startAt;
  }
  function scheduleMelody(mel, startAt) { return scheduleMelodyOn(ac, bus, mel, startAt); }
  function startRecAudio() {
    if (!ensureAudio()) return null;
    if (ac.state === 'suspended' && ac.resume) { try { ac.resume(); } catch (e) { /* noop */ } }
    try {
      if (!recDest) { recDest = ac.createMediaStreamDestination(); gate.connect(recDest); }
    } catch (e) { return null; }
    const mel = MELODIES[THEMES[state.theme].melody] || MELODIES.birthday;
    const start = ac.currentTime + 0.05;
    const end = start + VIDEO_MS / 1000 + 0.5;
    let t = start, guard = 0;
    while (t < end && guard < 8) { t += scheduleMelody(mel, t) + 0.25; guard++; }
    gate.gain.cancelScheduledValues(ac.currentTime);
    gate.gain.setValueAtTime(1, ac.currentTime);
    state.musicOn = true;
    return { stream: recDest.stream };
  }
  function stopRecAudio() {
    state.musicOn = false;
    if (ac && gate) {
      try {
        gate.gain.cancelScheduledValues(ac.currentTime);
        gate.gain.setTargetAtTime(0, ac.currentTime, 0.03);
      } catch (e) { /* noop */ }
    }
  }
  // 2순위 WebCodecs 경로용 — 오르골 멜로디를 OfflineAudioContext 로 7.0초 오프라인 렌더 (스피커 출력 없음)
  function renderMelodyOffline(sampleRate, seconds) {
    return new Promise(function (resolve, reject) {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC) { reject(new Error('OfflineAudioContext unavailable')); return; }
      let oac;
      try { oac = new OAC(2, Math.round(sampleRate * seconds), sampleRate); }
      catch (e) { reject(e); return; }
      const obus = oac.createGain(); obus.gain.value = 0.5;
      const ogate = oac.createGain();
      ogate.gain.setValueAtTime(1, 0);
      obus.connect(ogate); ogate.connect(oac.destination);
      const mel = MELODIES[THEMES[state.theme].melody] || MELODIES.birthday;
      let t = 0.05, guard = 0;
      while (t < seconds - 0.05 && guard < 8) { t += scheduleMelodyOn(oac, obus, mel, t) + 0.25; guard++; }
      // 끝부분 0.12초 페이드아웃 (뚝 끊김 클릭 방지)
      ogate.gain.setValueAtTime(1, Math.max(0, seconds - 0.12));
      ogate.gain.linearRampToValueAtTime(0.0001, seconds);
      let done = false;
      const finish = function (b) { if (done) return; done = true; resolve(b); };
      const fail = function (e) { if (done) return; done = true; reject(e); };
      oac.oncomplete = function (ev) { finish(ev.renderedBuffer); };
      try {
        const p = oac.startRendering();
        if (p && typeof p.then === 'function') p.then(finish, fail);
      } catch (e) { fail(e); }
    });
  }

  // ============================================================
  // 8. 출력 — 📷 사진 출력(PNG 1920×1440) / 🎬 영상 출력(12fps · 7초)
  // ============================================================
  const pngInfo = { lastSize: 0, lastType: '', lastW: 0, lastH: 0, lastFileName: '', count: 0,
    shareSize: 0, shareW: 0, shareH: 0, liteDataUrlLen: 0, canvasesReleased: false };
  const videoInfo = { active: false, startAt: 0, elapsed: 0, progress: 0, timer: null, rec: null, chunks: [],
    mime: '', ext: '', engine: '', mode: '', recSeq: null, count: 0, lastBlobSize: 0, lastMime: '', lastExt: '',
    lastFileName: '', lastDurationMs: 0, lastEngine: '' };
  let pngBusy = false;

  // 영상 인코딩 전용 화면 밖 캔버스 — 꼬리표 포함 장면을 이 캔버스에 그려 녹화·인코딩한다
  //   MP4(MediaRecorder·WebCodecs) 960×720 · WebM 폴백 1280×960 (둘 다 4:3 짝수 · yuv420p 안전)
  const recSurface = { canvas: null, ctx: null, w: 0, h: 0 };
  function ensureRecSurface(w, h) {
    w = w || VIDEO_W; h = h || VIDEO_H;
    if (!recSurface.canvas || recSurface.w !== w || recSurface.h !== h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      recSurface.canvas = c;
      recSurface.ctx = c.getContext('2d');
      recSurface.w = w; recSurface.h = h;
    }
    return recSurface.canvas;
  }

  // 저장 직후 공유하기 — 방금 만든 파일(blob)을 잡아 두었다가 OS 공유 시트 / 링크 복사로 보낸다
  // 20261231bc: 공유·초대 링크는 모두 초간단 모드(/card/easy/)로 (카톡 카드 KAKAO_SHARE.url 과 같은 도착지)
  const SHARE_URL = 'https://oddlingclub.com/card/easy/';
  // 🌍 20261229aq: 해외 완전체 — ?lang= · LINE/WhatsApp · 언어별 공유 링크
  // ⚡ 20261231bt~bv: /card/ 언어(ko·en·es·ja·zh) → /card/easy/ 언어 코드(en·es·jp·cn·없음) — 초간단 페이지도 5개국어(한·영·스페인어·일·중)
  function easyLangCode() {
    if (lang === 'en') return 'en';
    if (lang === 'es') return 'es';   // 🌍 20261231bv: es → es (더 이상 en 으로 뭉개지 않는다)
    if (lang === 'ja') return 'jp';
    if (lang === 'zh') return 'cn';
    return '';
  }
  // ⚡ 20261231bt: 상단 [초간단] 버튼 href — 지금 언어를 그대로 들려보낸다 (/card/?lang=ja → /card/easy/?lang=jp · ko 는 ?lang= 생략)
  function easyHref() {
    const lc = easyLangCode();
    return './easy/' + (lc ? '?lang=' + lc : '');
  }
  function syncEasyLink() {
    const a = document.getElementById('top-easy-btn');
    if (a) a.setAttribute('href', easyHref());
  }
  // ⚡ 20261231bu: 상단 [← 홈] 버튼에도 지금 언어(?lang=en|es|ja|zh · ko 는 생략)를 실어 홈까지 언어가 이어진다
  function syncHomeLink() {
    const a = document.querySelector('.topbar .brand');
    if (a) a.setAttribute('href', lang && lang !== 'ko' ? '../?lang=' + encodeURIComponent(lang) : '../');
  }
  function inviteUrl() {
    const lc = easyLangCode();
    if (lc) return SHARE_URL + '?lang=' + lc;
    return SHARE_URL;
  }
  function langFromQuery() {
    try {
      const raw = new URLSearchParams(location.search).get('lang');
      if (raw) { const v = String(raw).toLowerCase(); if (LANGS.indexOf(v) >= 0) return v; }
    } catch (e) { /* noop */ }
    return null;
  }
  function syncLangUrl() {
    try {
      const u = new URL(location.href);
      if (u.searchParams.get('lang') !== lang) {
        u.searchParams.set('lang', lang);
        history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      }
    } catch (e) { /* file:// 등에서는 무시 */ }
  }
  // 🌍 언어별 공유 버튼 — ko: 노란 카카오톡 / ja: 초록 LINE / en·es·zh: 초록 WhatsApp (노란 카카오 버튼 숨김)
  function isWaShareLang() { return lang === 'en' || lang === 'es' || lang === 'zh'; }
  function lineShareHref() {
    return 'https://line.me/R/msg/text/?' + encodeURIComponent(t('shareLineMsg') + '\n' + inviteUrl());
  }
  function waShareHref() {
    return 'https://wa.me/?text=' + encodeURIComponent(t('shareWaMsg') + '\n' + inviteUrl());
  }
  function syncShareChannels() {
    const k = document.getElementById('photo-modal-kakao');
    if (k) k.hidden = lang !== 'ko';
    const ln = document.getElementById('photo-modal-line');
    if (ln) { ln.hidden = lang !== 'ja'; ln.href = lineShareHref(); ln.textContent = t('modalLine'); ln.setAttribute('aria-label', t('lineAria')); }
    const wa = document.getElementById('photo-modal-wa');
    if (wa) { wa.hidden = !isWaShareLang(); wa.href = waShareHref(); wa.textContent = t('modalWa'); wa.setAttribute('aria-label', t('waAria')); }
  }
  // 💬 카카오톡 공유(카카오 JS SDK · Kakao.Share) — 카톡으로 초대하기
  //   · KAKAO_JS_KEY 는 공개 클라이언트용 JavaScript 키(프론트에 그대로 들어가는 값) — REST/Admin 키 아님
  //   · SDK 미로드·미초기화·실패 시에는 링크 복사로 조용히 폴백
  const KAKAO_JS_KEY = 'b16fc742999221899199e9d06a06b15d';
  const KAKAO_SHARE = {
    title: '캐릭터로 인사하기',
    description: '귀여운 캐릭터로 신년 인사하세요!',
    imageUrl: 'https://oddlingclub.com/assets/posters/06_hongmi_2027_newyear.jpg',
    imageWidth: 854, imageHeight: 480,   // 로지 새해 표지 원본 16:9 — 카톡이 1:1로 자르지 않게 비율 명시
    button: '나도 만들기 →',
    // 20261231ba: 카톡 카드·[나도 만들기 →] 버튼을 누르면 초간단 모드(/card/easy/)로 바로 도착
    url: 'https://oddlingclub.com/card/easy/'
  };
  // 내 카드(1280×960 JPEG · 4:3) — 사진 모달의 카톡 버튼이 올리는 진짜 카드 크기
  const KAKAO_CARD_W = EXPORT_W, KAKAO_CARD_H = EXPORT_H;
  function kakaoInit() {
    try {
      if (!window.Kakao || typeof window.Kakao.init !== 'function') return false;
      if (typeof window.Kakao.isInitialized === 'function' && !window.Kakao.isInitialized()) window.Kakao.init(KAKAO_JS_KEY);
      return !!(typeof window.Kakao.isInitialized === 'function' && window.Kakao.isInitialized());
    } catch (e) { console.warn('[card] Kakao.init 실패', e && e.message); return false; }
  }
  window.__oddlingKakaoLoad = kakaoInit;   // 카카오 JS SDK 로드 완료 훅
  // 카카오 JS SDK 는 한국어(ko)일 때만 동적으로 불러온다 — 해외(en·es·ja·zh) 방문은 카카오 외부 요청 0건
  let kakaoSdkRequested = false;
  function ensureKakaoSdk() {
    if (window.Kakao) { kakaoInit(); return; }
    if (kakaoSdkRequested) return;
    kakaoSdkRequested = true;
    try {
      const s = document.createElement('script');
      s.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
      s.async = true;
      s.onload = function () { if (window.__oddlingKakaoLoad) window.__oddlingKakaoLoad(); };
      document.head.appendChild(s);
    } catch (e) { /* noop */ }
  }
  function kakaoFallback() {
    copyText(SHARE_URL).then(function () {
      if (photoModalOpen()) setModalStatus(t('linkCopied')); else setStatus(t('linkCopied'));
    }, function () {
      if (photoModalOpen()) setModalStatus(t('shareFail')); else setStatus(t('shareFail'), true);
    });
  }
  // 카톡 피드 템플릿 — imageWidth/imageHeight 를 명시해야 카톡이 1:1 로 자르지 않고 원본 비율 그대로 띄운다
  function kakaoFeedTemplate(imageUrl, imageWidth, imageHeight) {
    return {
      objectType: 'feed',
      content: {
        title: KAKAO_SHARE.title,
        description: KAKAO_SHARE.description,
        imageUrl: imageUrl,
        imageWidth: imageWidth,
        imageHeight: imageHeight,
        link: { mobileWebUrl: KAKAO_SHARE.url, webUrl: KAKAO_SHARE.url }
      },
      buttons: [{
        title: KAKAO_SHARE.button,
        link: { mobileWebUrl: KAKAO_SHARE.url, webUrl: KAKAO_SHARE.url }
      }]
    };
  }
  // 로지 기본 표지(854×480)로 카톡 피드 보내기 — uploadImage 미지원·실패 시 폴백
  function sendKakaoDefaultPoster() {
    return window.Kakao.Share.sendDefault(kakaoFeedTemplate(KAKAO_SHARE.imageUrl, KAKAO_SHARE.imageWidth, KAKAO_SHARE.imageHeight));
  }

  // 💬 이 카드를 카톡으로 보내기 — 1탭 진짜 카드 카톡 공유 (Kakao.Share.uploadImage → sendDefault)
  //   ① 1280×960 JPEG(내 카드)를 카카오 서버에 업로드 → res.infos.original.url
  //   ② sendDefault 피드: 그 URL · imageWidth 1280 · imageHeight 960 (4:3) · 제목/설명 · [나도 만들기 →]
  //   · 카카오 이미지 업로드 한도: 5MB 이하 · 최대 100일 보관 후 자동 삭제 (공식 문서) · 우리 서버 저장 0
  //   · PC(팝업 방식)는 클릭 즉시 빈 창('sharer')을 미리 잡아 둬 await 뒤 팝업 차단을 피한다
  //   · SDK 미지원·업로드 실패 → 로지 기본 표지(854×480)로 폴백 + 정직한 안내 · SDK 자체가 없으면 링크 복사
  let kakaoCardBusy = false;
  const kakaoCardInfo = { lastUrl: '', lastW: 0, lastH: 0, fallback: false, error: '' };
  function modalKakaoCardFile() {
    const els = photoModalEls();
    let blob = photoModalState.cardBlob || null;
    if (!blob) {
      const src = els.img && els.img.getAttribute('src');
      if (src && src.indexOf('data:image/') === 0) blob = dataUrlToBlob(src);
    }
    if (!blob || !blob.size) return null;
    try { return new File([blob], photoModalState.fileName || 'oddling_card.jpg', { type: 'image/jpeg' }); }
    catch (e) { return null; }
  }
  function onKakaoCardClick() {
    if (kakaoCardBusy) return;
    const btn = photoModalEls().kakao;
    if (!kakaoInit() || !window.Kakao.Share || typeof window.Kakao.Share.sendDefault !== 'function') { kakaoFallback(); return; }
    const file = modalKakaoCardFile();
    if (!file) { kakaoFallback(); return; }

    // PC(데스크톱 팝업 방식)만 — 클릭과 같은 호출 스택에서 빈 창을 미리 열어 둔다 (await 뒤 팝업 차단 방지)
    const desktopPopup = !isMobileDevice() && !isInAppBrowser();
    let preWin = null;
    if (desktopPopup) {
      try { preWin = window.open('', 'sharer', 'width=480,height=700,scrollbars=yes,resizable=1'); } catch (e) { preWin = null; }
      if (!preWin) {   // 이미 팝업이 막힌 설정 — 정직하게 안내 + 링크 복사
        setModalStatus(t('kakaoCardBlocked'));
        copyText(SHARE_URL);
        return;
      }
    }
    function closePre() { try { if (preWin && !preWin.closed) preWin.close(); } catch (e) { /* noop */ } }

    kakaoCardBusy = true;
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    setModalStatus(t('kakaoCardUploading'));
    function done() {
      kakaoCardBusy = false;
      if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); }
    }

    if (typeof window.Kakao.Share.uploadImage !== 'function') {   // uploadImage 미지원 → 로지 기본 표지로 폴백
      let ok = true, ret;
      try { ret = sendKakaoDefaultPoster(); } catch (e) { ok = false; ret = null; }
      if (desktopPopup && !ret) ok = false;
      done();
      if (!ok) { closePre(); setModalStatus(t('kakaoCardBlocked')); copyText(SHARE_URL); return; }
      kakaoCardInfo.fallback = true;
      setModalStatus(t('kakaoCardFallback'));
      return;
    }

    // FileList 로 전달 (SDK 공식 시그니처) — DataTransfer 미지원 구형 브라우저는 File 배열로 시도
    let fileList = null;
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      fileList = dt.files;
    } catch (e) { fileList = null; }
    const payload = fileList && fileList.length ? fileList : [file];

    window.Kakao.Share.uploadImage({ file: payload }).then(function (res) {
      const info = res && res.infos && res.infos.original ? res.infos.original : null;
      const url = info && typeof info.url === 'string' ? info.url : '';
      if (!url) throw new Error('Kakao uploadImage: no original.url');
      const w = Number(info.width) || KAKAO_CARD_W, h = Number(info.height) || KAKAO_CARD_H;
      kakaoCardInfo.lastUrl = url; kakaoCardInfo.lastW = w; kakaoCardInfo.lastH = h; kakaoCardInfo.fallback = false; kakaoCardInfo.error = '';
      let ret;
      try { ret = window.Kakao.Share.sendDefault(kakaoFeedTemplate(url, w, h)); } catch (e2) { ret = null; }
      done();
      if (desktopPopup && !ret) {   // 그사이 팝업이 차단됨 → 정직한 안내
        closePre();
        setModalStatus(t('kakaoCardBlocked'));
        copyText(SHARE_URL);
        return;
      }
      setModalStatus('');
    }).catch(function (err) {
      console.warn('[card] 카톡 이미지 업로드 실패 — 로지 기본 표지로 폴백', err && (err.name || err.code || err.message || err));
      kakaoCardInfo.fallback = true; kakaoCardInfo.error = String((err && (err.code || err.message)) || err || '');
      let ret = null;
      try { ret = sendKakaoDefaultPoster(); } catch (e3) { ret = null; }
      done();
      if (desktopPopup && !ret) {   // 팝업 차단됨 → 정직하게 안내 + 링크 복사
        closePre();
        setModalStatus(t('kakaoCardBlocked'));
        copyText(SHARE_URL);
        return;
      }
      setModalStatus(t('kakaoCardFallback'));
    });
  }
  // ============================================================
  // 🎞️ 움직이는 카드 GIF → 카톡 1탭 (Kakao.Share.uploadImage → sendDefault)
  //   · 실측(2026-12-29): Kakao uploadImage 는 애니메이션 GIF 를 그대로 보존
  //     (HTTP 200 · content_type image/gif · 내려받은 파일이 원본과 바이트 동일 · n_frames 유지)
  //   · 브라우저 안에서 gifenc(MIT · vendor/gifenc.js · 외부 CDN 0)로 현재 카드를
  //     무음 480×360 · 2.5초(25프레임 · 10fps) 루프 GIF 로 만든다 (서버 0 · 0원)
  //   · 영상 출력 직후 노란 [💬 움직이는 카드로 카톡 보내기] 버튼 → uploadImage → sendDefault(480×360)
  // ============================================================
  const GIF_W = 480, GIF_H = 360, GIF_FPS = 10, GIF_FRAMES = 25, GIF_DELAY = 100;
  const GIF_MAX_BYTES = 4 * 1024 * 1024;   // 카카오 업로드 한도 5MB 이하 — 안전하게 4MB
  const gifInfo = { busy: false, lastSize: 0, lastFrames: 0, lastMs: 0, lastUrl: '', lastError: '', count: 0, ok: false };
  let gifBusy = false;
  function showGifKakaoButton() {
    const btn = document.getElementById('btn-gif-kakao');
    if (!btn) return;
    btn.hidden = false;
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
    btn.textContent = t('gifKakaoBtn');
  }
  function hideGifKakaoButton() {
    const btn = document.getElementById('btn-gif-kakao');
    if (btn) btn.hidden = true;
  }
  function toKakaoFileList(file) {
    try {
      const dt = new DataTransfer();
      dt.items.add(file);
      const fl = dt.files;
      if (fl && fl.length) return fl;
    } catch (e) { /* DataTransfer 미지원 구형 브라우저 → File 배열 */ }
    return [file];
  }
  // 현재 카드 그대로 480×360 · 25프레임(2.5초 · 10fps) 애니메이션 GIF Blob 을 만든다 (무음 · 서버 전송 0)
  function buildCardGif() {
    // 💃 2026-12-30 at: lazy 댄스 포즈(로지)가 아직 안 왔으면 먼저 받은 뒤 GIF 생성 (빈 캐릭터 프레임 방지)
    if (lazyPosesPending(state.mascot)) return ensureLazyPosesLoaded(state.mascot).then(buildCardGif);
    return new Promise(function (resolve, reject) {
      const G = window.GifEnc;
      if (!G || typeof G.GIFEncoder !== 'function' || typeof G.quantize !== 'function' || typeof G.applyPalette !== 'function') {
        reject(new Error('gifenc not loaded')); return;
      }
      const t0 = performance.now();
      const canvas = document.createElement('canvas');
      canvas.width = GIF_W; canvas.height = GIF_H;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) { reject(new Error('gif canvas 2d unavailable')); return; }

      const startTick = curTick();
      const prevRec = state.rec;
      state.rec = { active: true, startTick: startTick, seq: buildRecSeq() };   // 영상과 같은 포즈 순환으로 결정적 렌더
      const gif = G.GIFEncoder();
      const step = FPS / GIF_FPS;   // 12fps 원본 tick → 10fps GIF
      let palette = null;
      let i = 0;
      function finishErr(e) { state.rec = prevRec || null; gifInfo.lastError = String((e && e.message) || e); reject(e); }
      function next() {
        try {
          if (i >= GIF_FRAMES) {
            gif.finish();
            const bytes = gif.bytes();
            const blob = new Blob([bytes], { type: 'image/gif' });
            state.rec = prevRec || null;
            gifInfo.lastMs = Math.round(performance.now() - t0);
            gifInfo.lastFrames = GIF_FRAMES;
            gifInfo.lastSize = blob.size;
            resolve(blob);
            return;
          }
          const tick = startTick + Math.round(i * step);
          renderScene(ctx, canvas, tick, { stamp: true, anim: true });
          const rgba = ctx.getImageData(0, 0, GIF_W, GIF_H).data;
          if (!palette) {
            palette = G.quantize(rgba, 256);   // 첫 프레임에서 전역 팔레트 256색 추출
            const idx = G.applyPalette(rgba, palette, 'rgb565');
            gif.writeFrame(idx, GIF_W, GIF_H, { palette: palette, first: true, repeat: 0, delay: GIF_DELAY, dispose: 1 });
          } else {
            const idx = G.applyPalette(rgba, palette, 'rgb565');
            gif.writeFrame(idx, GIF_W, GIF_H, { delay: GIF_DELAY, dispose: 1 });
          }
          i++;
          setTimeout(next, 0);   // 프레임 사이 UI 양보 (진행 표시·탭 먹통 방지)
        } catch (e) { finishErr(e); }
      }
      setTimeout(next, 0);
    });
  }
  function onGifKakaoClick() {
    if (gifBusy) return;
    const btn = document.getElementById('btn-gif-kakao');
    if (!kakaoInit() || !window.Kakao.Share || typeof window.Kakao.Share.uploadImage !== 'function' || typeof window.Kakao.Share.sendDefault !== 'function') {
      setStatus(t('gifUploadFail'), true);
      copyText(SHARE_URL);
      return;
    }
    // PC(데스크톱 팝업 방식)만 — 클릭 스택에서 빈 창을 미리 열어 둔다 (GIF 생성·업로드 await 뒤 팝업 차단 방지)
    const desktopPopup = !isMobileDevice() && !isInAppBrowser();
    let preWin = null;
    if (desktopPopup) {
      try { preWin = window.open('', 'sharer', 'width=480,height=700,scrollbars=yes,resizable=1'); } catch (e) { preWin = null; }
      if (!preWin) { setStatus(t('kakaoCardBlocked'), true); copyText(SHARE_URL); return; }
    }
    function closePre() { try { if (preWin && !preWin.closed) preWin.close(); } catch (e) { /* noop */ } }

    gifBusy = true; gifInfo.busy = true; gifInfo.lastError = ''; gifInfo.ok = false;
    if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = t('gifBuilding'); }
    setStatus(t('gifBuilding'));
    function done() {
      gifBusy = false; gifInfo.busy = false;
      if (btn) { btn.disabled = false; btn.removeAttribute('aria-busy'); btn.textContent = t('gifKakaoBtn'); }
    }

    let stage = 'build';
    buildCardGif().then(function (blob) {
      gifInfo.lastSize = blob.size;
      if (blob.size > GIF_MAX_BYTES) throw new Error('gif too large: ' + blob.size + ' bytes');
      stage = 'upload';
      const file = new File([blob], 'oddling_moving_card.gif', { type: 'image/gif' });
      return window.Kakao.Share.uploadImage({ file: toKakaoFileList(file) });
    }).then(function (res) {
      const info = res && res.infos && res.infos.original ? res.infos.original : null;
      const url = info && typeof info.url === 'string' ? info.url : '';
      if (!url) throw new Error('Kakao uploadImage: no original.url');
      gifInfo.lastUrl = url;
      let ret = null;
      try { ret = window.Kakao.Share.sendDefault(kakaoFeedTemplate(url, GIF_W, GIF_H)); } catch (e2) { ret = null; }
      done();
      if (desktopPopup && !ret) {   // 그사이 팝업이 차단됨 → 정직한 안내
        closePre(); setStatus(t('kakaoCardBlocked'), true); copyText(SHARE_URL); return;
      }
      gifInfo.ok = true; gifInfo.count++;
      setStatus('');
    }).catch(function (err) {
      gifInfo.lastError = String((err && (err.code || err.message)) || err || '');
      console.warn('[card] 움직이는 카드 GIF → 카톡 실패', err && (err.code || err.message || err));
      done(); closePre();
      setStatus(t(stage === 'upload' ? 'gifUploadFail' : 'gifBuildFail'), true);
      copyText(SHARE_URL);
    });
  }
  // 빈 액자(사진 없음) 탭 → 사진 업로드(#photo-input) 열기
  function openPhotoPicker() {
    const pi = document.getElementById('photo-input');
    if (pi) pi.click();
  }
  const shareState = { blob: null, name: '', type: '', kind: '' };
  // 출력 직후 큰 공유 버튼 라벨 — 방금 만든 파일 종류에 맞게 (사진: '📤 사진 카톡·친구 보내기' / 영상: '📤 영상 카톡·친구 보내기')
  function renderShareLabel() {
    const btn = document.getElementById('btn-share');
    const lab = document.getElementById('share-btn-label');
    const kind = shareState.kind;
    const key = kind === 'photo' ? 'shareBtnPhoto' : (kind === 'video' ? 'shareBtnVideo' : 'shareBtn');
    const ariaKey = kind === 'photo' ? 'shareAriaPhoto' : (kind === 'video' ? 'shareAriaVideo' : 'shareAria');
    if (lab) lab.textContent = t(key);
    if (btn) btn.setAttribute('aria-label', t(ariaKey));
  }
  function setShareReady(blob, fileName, mime) {
    if (!blob || !blob.size) return;
    shareState.blob = blob; shareState.name = fileName;
    shareState.type = String(mime || blob.type || '').split(';')[0] || 'application/octet-stream';
    shareState.kind = /^image\//.test(shareState.type) ? 'photo' : (/^video\//.test(shareState.type) ? 'video' : '');
    renderShareLabel();
    const btn = document.getElementById('btn-share');
    if (btn) btn.hidden = false;
  }
  function clearShare() {
    shareState.blob = null; shareState.name = ''; shareState.type = ''; shareState.kind = '';
    renderShareLabel();
    const btn = document.getElementById('btn-share');
    if (btn) btn.hidden = true;
  }
  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-9999px'; ta.style.left = '-9999px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select(); ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      ta.remove();
      return ok ? Promise.resolve() : Promise.reject(new Error('copy failed'));
    } catch (e) { return Promise.reject(e); }
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }
  function shareFailed(err) {
    if (err && err.name === 'AbortError') return;   // 사용자가 공유 시트를 그냥 닫은 경우
    copyText(inviteUrl()).then(function () { setStatus(t('linkCopied')); },
      function () { setStatus(t('shareFail'), true); });
  }
  // 파일 공유(출력 직후 큰 '📤 공유하기')가 막혀 있을 때 — 링크 복사로 폴백하지 않고 정직한 안내 문구를 즉시 보여 준다
  function shareFileBlocked() {
    const msg = t('shareFileBlocked');
    setStatus(msg, true);
    if (photoModalOpen()) setModalStatus(msg); // 사진 모달이 열려 있으면 모달 안에도 같은 안내를 보여 준다
  }
  function shareFileFailed(err) {
    if (err && err.name === 'AbortError') return;   // 사용자가 공유 시트를 그냥 닫은 경우
    console.warn('[card] 파일 공유 실패', err && (err.name + ': ' + err.message));
    shareFileBlocked();
  }
  function onShareClick() {
    // 출력 직후 큰 '📤 공유하기' — 방금 만든 파일(사진 PNG · 영상 MP4/WebM)을 OS 공유 시트로 보낸다.
    //   카톡 인앱 브라우저 등에서 파일 공유가 막혀 있어도 절대 링크 복사('복사됨')로 속이지 않고 안내 문구를 띄운다.
    const blob = shareState.blob;
    if (!blob || !blob.size) { shareFileBlocked(); return; }
    const title = t('shareTitle');
    const text = t('shareText');
    let file = null;
    if (typeof File === 'function') {
      try { file = new File([blob], shareState.name || 'oddling_card', { type: shareState.type || 'application/octet-stream' }); } catch (e) { file = null; }
    }
    if (!file || typeof navigator.share !== 'function') { shareFileBlocked(); return; }
    let canFiles = false;
    if (typeof navigator.canShare === 'function') {
      try { canFiles = !!navigator.canShare({ files: [file] }); } catch (e) { canFiles = false; }
    } else {
      canFiles = true;   // canShare 가 없는 구현 — 한 번 시도해 보고 실패하면 안내 문구로
    }
    if (!canFiles) { shareFileBlocked(); return; }
    try {
      const p = navigator.share({ files: [file], title: title, text: text + '\n' + inviteUrl() });
      if (p && typeof p.catch === 'function') p.catch(shareFileFailed);
    } catch (e) { shareFileFailed(e); }
  }

  // 상단 📤 공유 버튼 — 모바일은 OS 공유 시트(navigator.share), PC·미지원은 클립보드에 복사 + 2초간 '✓ 복사됨' + 상태줄 '✓ 링크 복사됨! 카톡·문자에 붙여넣기'
  let topShareCopied = false;
  let topShareTimer = 0;
  function topShareUrl() { return location.href.split('#')[0]; }
  function renderTopShareBtn() {
    const btn = document.getElementById('top-share-btn');
    if (!btn) return;
    const lab = document.getElementById('top-share-label');
    if (lab) lab.textContent = topShareCopied ? t('topCopied') : t('topShare');
    btn.classList.toggle('is-copied', topShareCopied);
    btn.setAttribute('aria-label', t('topShareAria'));
  }
  function flashTopShareCopied() {
    topShareCopied = true;
    renderTopShareBtn();
    clearTimeout(topShareTimer);
    topShareTimer = setTimeout(function () { topShareCopied = false; renderTopShareBtn(); }, 2000);
  }
  /* 모바일(터치·모바일 UA)에서만 OS 공유 시트(navigator.share)를 띄운다 — PC는 바로 링크 복사 */
  function isMobileShareDevice() {
    const ua = navigator.userAgent || '';
    if (/Android|iPhone|iPad|iPod|Mobile|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\/|TikTok/i.test(ua)) return true;
    try {
      if (navigator.maxTouchPoints > 0 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
    } catch (e) { /* 무시 */ }
    return false;
  }
  function copyTopShareUrl() {
    copyText(topShareUrl()).then(function () {
      flashTopShareCopied();
      setStatus(t('linkCopied'));
    }, function () { setStatus(t('shareFail'), true); });
  }
  function onTopShareClick() {
    const payload = { title: t('topShareTitle'), text: t('topShareText'), url: topShareUrl() };
    if (isMobileShareDevice() && navigator.share) {
      try {
        navigator.share(payload).catch(function (err) {
          if (err && err.name === 'AbortError') return;   // 사용자가 공유 시트를 그냥 닫은 경우
          copyTopShareUrl();
        });
        return;
      } catch (e) { /* 공유 호출 자체가 막힌 환경 → 링크 복사 */ }
    }
    copyTopShareUrl();
  }

  function setStatus(text, warn) {
    const el = document.getElementById('export-status');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'export-status' + (warn ? ' warn' : '');
  }

  // ============================================================
  // 8-A. 사진 결과 모달 — 실제 <img>(data:image/png;base64) 를 풀 스크린 크림 종이 위에
  //   · 카톡 인앱·안드로이드 WebView 는 blob: <a download> 가 막혀 "지원하지 않는 형식" 팝업 → JS 는 저장 완료로 오표시
  //   · 그래서 사진 출력이 끝나면 항상 모달로 실제 <img> 를 띄우고, 꾹 눌러 저장·공유하게 안내한다 (5개 국어)
  //   · blob: 자동 다운로드는 일반 Chrome·Safari·PC 에서만 실행 (인앱에서는 건너뛴다)
  // ============================================================
  // 2026-12-29: 카카오톡 인앱 브라우저(KAKAOTALK UA)만 따로 — 📷 내 사진 1줄 팁 전용 (크롬·삼성 인터넷·사파리 등에선 절대 안 뜬다)
  function isKakaoInApp() {
    try { return /KAKAOTALK/i.test(navigator.userAgent || ''); } catch (e) { return false; }
  }
  function isInAppBrowser() {
    try {
      const ua = navigator.userAgent || '';
      // 카톡·네이버·인스타그램·페이스북·라인·틱톡 등 인앱 브라우저
      if (/KAKAOTALK|KAKAOSTORY|NAVER|Instagram|FBAN|FBAV|FB_IAB|FB4A|Line\/|TikTok|BytedanceWebview|DaumApps|Threads/i.test(ua)) return true;
      if (/;\s*wv\)/i.test(ua)) return true; // 일반 Android WebView (인앱 브라우저)
      return false;
    } catch (e) { return false; }
  }
  // ============================================================
  // 20261230au: Android 카톡 인앱 — [🎬 영상 저장] 원탭 [🌐 크롬으로 열어 저장] 안내
  //   · 카톡 인앱 웹뷰는 blob: <a download> 가 막혀(지원하지 않는 형식) 영상이 저장되지 않는다
  //   · 그래서 이 환경에서 [🎬 영상 저장] 을 누르면 녹화를 시작하지 않고, 짧은 안내 + 크롬 직행 버튼 시트를 띄운다
  //   · 일반 Chrome · 삼성 인터넷 · iOS Safari · 홈 화면 앱(standalone) 에서는 절대 안 뜬다 (0px 변화 · 기존 동작 그대로)
  // ============================================================
  let ksSheetOpen = false;
  let ksFallbackTimer = 0;
  let ksLastNav = '';
  function isAndroidKakaoInApp() {
    if (!isKakaoInApp()) return false;
    try { if (/iPhone|iPad|iPod/i.test(navigator.userAgent || '')) return false; } catch (e) { /* 무시 */ }
    try { if (a2hsIsStandalone()) return false; } catch (e) { /* 무시 */ }
    return true;
  }
  // 지금 화면 주소(https://oddlingclub.com/card/?... — 언어·버전 쿼리 유지) → 크롬 직행 intent(우선) · 카톡 외부 브라우저 열기(폴백)
  function kakaosaveUrls() {
    let target = '';
    try { target = location.origin + location.pathname + location.search; } catch (e) { target = ''; }
    if (!/^https?:\/\//i.test(target)) target = 'https://oddlingclub.com/card/';
    let intent = '', fallback = '';
    try {
      const scheme = target.indexOf('https:') === 0 ? 'https' : 'http';
      intent = 'intent://' + target.replace(/^https?:\/\//i, '') + '#Intent;scheme=' + scheme + ';package=com.android.chrome;end';
      fallback = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(target);
    } catch (e) { /* 무시 */ }
    return { target: target, intent: intent, fallback: fallback };
  }
  function openKakaoSaveSheet() {
    const sheet = document.getElementById('kakaosave-sheet');
    if (!sheet) return;
    const st = document.getElementById('kakaosave-status');
    if (st) { st.hidden = true; st.textContent = ''; }
    ksSheetOpen = true;
    sheet.hidden = false;
    const go = document.getElementById('kakaosave-go');
    if (go) { try { go.focus(); } catch (e) { /* 무시 */ } }
  }
  function closeKakaoSaveSheet() {
    const sheet = document.getElementById('kakaosave-sheet');
    if (!sheet || !ksSheetOpen) return;
    ksSheetOpen = false;
    clearTimeout(ksFallbackTimer); ksFallbackTimer = 0;
    sheet.hidden = true;
  }
  function ksTapLink(url) {
    try {
      const a = document.createElement('a');
      a.href = url; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      return true;
    } catch (e) { return false; }
  }
  // 원탭 → 크롬 intent 우선 → 1.2초 뒤에도 이 화면에 그대로면 카톡 공식 외부 브라우저 열기로 폴백
  function onKakaoSaveGo() {
    const u = kakaosaveUrls();
    if (!u.intent) return;
    ksLastNav = 'intent';
    ksTapLink(u.intent);
    clearTimeout(ksFallbackTimer);
    ksFallbackTimer = setTimeout(function () {
      ksFallbackTimer = 0;
      if (!ksSheetOpen) return;
      if (document.hidden) return;   // Chrome 이 이미 열림
      ksLastNav = 'fallback';
      const st = document.getElementById('kakaosave-status');
      if (st) { st.textContent = t('kakaosaveManual'); st.hidden = false; }
      ksTapLink(u.fallback);
    }, 1200);
  }
  function bindKakaoSave() {
    const sheet = document.getElementById('kakaosave-sheet');
    if (!sheet) return;
    sheet.addEventListener('click', function (e) { if (e.target === sheet) closeKakaoSaveSheet(); });
    const x = document.getElementById('kakaosave-x');
    if (x) x.addEventListener('click', closeKakaoSaveSheet);
    const close = document.getElementById('kakaosave-close');
    if (close) close.addEventListener('click', closeKakaoSaveSheet);
    const go = document.getElementById('kakaosave-go');
    if (go) go.addEventListener('click', onKakaoSaveGo);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ksSheetOpen) closeKakaoSaveSheet(); });
  }
  // ============================================================
  // 20261231bk: Firefox(Gecko) — 영상은 WebM만 나와 카톡에서 안 열린다 → [🎬 영상 저장] 대신 초깔끔 안내 시트
  //   · Firefox 데스크톱·Android Gecko만 해당(FxiOS = WebKit 이라 제외) · Chrome·삼성 인터넷·Safari·카톡 인앱은 그대로 통과
  //   · 제목 1줄 + 본문 1줄 + 버튼 2개(📸 사진으로 저장 · 모바일=크롬으로 열기 / PC=링크 복사) + ✕
  // ============================================================
  let ffSheetOpen = false;
  let ffCopiedTimer = 0;
  function isGeckoFirefox() {
    try {
      const ua = navigator.userAgent || '';
      return /Firefox\//i.test(ua) && !/FxiOS/i.test(ua);
    } catch (e) { return false; }
  }
  function syncFfSaveAlt() {
    const alt = document.getElementById('ffsave-alt');
    if (!alt) return;
    const isMob = isMobileDevice();
    alt.textContent = t(isMob ? 'ffChrome' : 'ffCopy');
    alt.setAttribute('data-mode', isMob ? 'chrome' : 'copy');
  }
  function openFirefoxSaveSheet() {
    const sheet = document.getElementById('ffsave-sheet');
    if (!sheet) return;
    ffSheetOpen = true;
    const alt = document.getElementById('ffsave-alt');
    if (alt) alt.classList.remove('is-copied');
    syncFfSaveAlt();
    sheet.hidden = false;
    const photo = document.getElementById('ffsave-photo');
    if (photo) { try { photo.focus(); } catch (e) { /* 무시 */ } }
  }
  function closeFirefoxSaveSheet() {
    const sheet = document.getElementById('ffsave-sheet');
    if (!sheet || !ffSheetOpen) return;
    ffSheetOpen = false;
    clearTimeout(ffCopiedTimer); ffCopiedTimer = 0;
    sheet.hidden = true;
  }
  function onFfSavePhoto() { closeFirefoxSaveSheet(); exportPng(); }
  function onFfSaveAlt() {
    const alt = document.getElementById('ffsave-alt');
    if (!alt) return;
    if (isMobileDevice()) {
      // 모바일 Firefox — Chrome 직행 intent (kakaosaveUrls 재사용)
      const u = kakaosaveUrls();
      if (u.intent) ksTapLink(u.intent);
      return;
    }
    // PC Firefox — 지금 주소(언어·버전 쿼리 유지)를 클립보드에 복사
    copyText(topShareUrl()).then(function () {
      alt.classList.add('is-copied');
      alt.textContent = t('ffCopied');
      clearTimeout(ffCopiedTimer);
      ffCopiedTimer = setTimeout(function () {
        if (!ffSheetOpen) return;
        alt.classList.remove('is-copied');
        syncFfSaveAlt();
      }, 1800);
    }, function () { /* 복사 실패 — 조용히 */ });
  }
  function bindFirefoxSave() {
    const sheet = document.getElementById('ffsave-sheet');
    if (!sheet) return;
    sheet.addEventListener('click', function (e) { if (e.target === sheet) closeFirefoxSaveSheet(); });
    const x = document.getElementById('ffsave-x');
    if (x) x.addEventListener('click', closeFirefoxSaveSheet);
    const photo = document.getElementById('ffsave-photo');
    if (photo) photo.addEventListener('click', onFfSavePhoto);
    const alt = document.getElementById('ffsave-alt');
    if (alt) alt.addEventListener('click', onFfSaveAlt);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ffSheetOpen) closeFirefoxSaveSheet(); });
  }
  // 스마트폰(안드로이드·아이폰·인앱 포함) 판별 — 모바일은 꾹 눌러 갤러리 저장 모달, PC는 자동 다운로드
  function isMobileDevice() {
    try {
      const ua = navigator.userAgent || '';
      if (/Android|iPhone|iPad|iPod|Mobile|Windows Phone|Opera Mini|IEMobile/i.test(ua)) return true;
      if (navigator.userAgentData && navigator.userAgentData.mobile) return true; // UA Client Hints
      if (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1) return true;     // iPadOS 13+ (Mac UA + 터치)
      if (window.matchMedia) {
        const coarse = window.matchMedia('(pointer: coarse)').matches;
        const fine = window.matchMedia('(pointer: fine)').matches;
        if (coarse && !fine) return true;                                        // 터치 전용 기기
      }
      return false;
    } catch (e) { return false; }
  }
  function photoModalEls() {
    return {
      modal: document.getElementById('photo-modal'),
      img: document.getElementById('photo-modal-img'),
      guide: document.getElementById('photo-modal-guide'),
      close: document.getElementById('photo-modal-close'),
      share: document.getElementById('photo-modal-share'),
      kakao: document.getElementById('photo-modal-kakao'),
      line: document.getElementById('photo-modal-line'),
      wa: document.getElementById('photo-modal-wa'),
      x: document.getElementById('photo-modal-x'),
      status: document.getElementById('photo-modal-status'),
    };
  }
  function photoModalOpen() {
    const m = document.getElementById('photo-modal');
    return !!(m && !m.hidden);
  }
  function setModalStatus(text) {
    const s = photoModalEls().status;
    if (!s) return;
    s.textContent = text || '';
    s.hidden = !text;
  }
  function openPhotoModal(dataUrl, fileName, inApp, shareBlob) {
    const els = photoModalEls();
    if (!els.modal || !els.img) return;
    if (inline) closeInline(false);
    closeFrameBar();
    // 실제 사진 <img> — data:image/jpeg;base64 (blob: 아님) 이라 인앱 WebView 에서도 꾹 눌러 저장·공유 가능
    els.img.src = dataUrl;
    els.img.alt = t('modalImgAlt');
    if (els.guide) els.guide.textContent = t('modalGuide');
    if (els.close) els.close.textContent = t('modalClose');
    if (els.x) els.x.setAttribute('aria-label', t('modalCloseAria'));
    if (els.kakao) { els.kakao.textContent = t('modalKakao'); els.kakao.setAttribute('aria-label', t('kakaoCardAria')); }
    // 📤 카톡·친구에게 보내기 — navigator.canShare({files}) 를 지원하는 스마트폰에서만 표시 (PC·미지원 인앱은 자동 숨김)
    photoModalState.shareBlob = null; photoModalState.shareFile = null;
    if (els.share) {
      els.share.textContent = t('modalShare');
      els.share.hidden = true;
      try {
        if (shareBlob && typeof File === 'function' && typeof navigator.canShare === 'function') {
          const f = new File([shareBlob], fileName || 'oddling_card.jpg', { type: 'image/jpeg' });
          if (navigator.canShare({ files: [f] })) { photoModalState.shareBlob = shareBlob; photoModalState.shareFile = f; els.share.hidden = false; }
        }
        // 🌍 해외(en·es·ja·zh): 웹 기본 공유(Share API) 버튼은 navigator.share 가 있으면 파일 공유가 안 돼도 노출 (링크+문구 공유)
        if (els.share.hidden && lang !== 'ko' && typeof navigator.share === 'function') els.share.hidden = false;
      } catch (e) { els.share.hidden = true; }
    }
    syncShareChannels();
    setModalStatus('');
    els.modal.hidden = false;
    photoModalState.open = true;
    photoModalState.fileName = fileName || '';
    photoModalState.inApp = !!inApp;
  }
  function closePhotoModal() {
    const els = photoModalEls();
    if (!els.modal || els.modal.hidden) return;
    els.modal.hidden = true;
    // data: URL 문자열·디코드된 이미지·공유 blob 메모리 즉시 해제 (안드로이드 WebView OOM 방지)
    if (els.img) { els.img.src = ''; els.img.removeAttribute('src'); }
    photoModalState.shareBlob = null; photoModalState.shareFile = null;
    if (els.share) els.share.hidden = true;
    setModalStatus('');
    photoModalState.open = false;
  }
  function bindPhotoModal() {
    const els = photoModalEls();
    if (!els.modal) return;
    if (els.x) els.x.addEventListener('click', closePhotoModal);
    if (els.close) els.close.addEventListener('click', closePhotoModal);
    if (els.kakao) els.kakao.addEventListener('click', onKakaoCardClick);
    // 📤 모달 안 카톡·친구 보내기 — navigator.share({files}) · 실패·취소는 거짓 토스트 없이 모달 유지
    if (els.share) els.share.addEventListener('click', function () {
      const f = photoModalState.shareFile;
      if (typeof navigator.share !== 'function') return;
      try {
        let payload;
        if (f) payload = { files: [f], title: t('shareTitle'), text: t('shareText') + '\n' + inviteUrl() };
        else if (lang !== 'ko') payload = { title: t('shareTitle'), text: t('shareText'), url: inviteUrl() };
        else return;
        const p = navigator.share(payload);
        if (p && typeof p.catch === 'function') p.catch(function () { /* 사용자가 취소했거나 막힌 경우 — 아무 안내도 바꾸지 않고 모달 그대로 */ });
      } catch (e) { /* 모달 유지 */ }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && photoModalOpen()) closePhotoModal(); });
    // 모달 안의 누름이 뒤 화면(프레임 바 닫힘 등)으로 새지 않게
    els.modal.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
  }
  const photoModalState = { open: false, fileName: '', inApp: false, autoDownload: false, shareBlob: null, shareFile: null };

  // 최종 저장 전용 흐름 — 파일 공유 시트/윈도우 공유창을 빼고 100% 안 막히는 저장만 (튕김 0)
  //   · 💻 PC(데스크톱): 1920×1440 PNG 자동 <a download> → 다운로드 폴더 저장 · 모달 없음 · 큰 공유 버튼 숨김
  //   · 📱 스마트폰(카톡·인스타·네이버 인앱 포함): 1280×960 경량 JPEG data: URL 풀스크린 모달(꾹 눌러 갤러리 저장) · 하단 ✕ 닫기만
  //   · 오프스크린 캔버스는 toBlob/toDataURL 직후 width=height=0 즉시 해제 · 모달 닫을 때 img.src='' (모바일 WebView OOM 방지)
  const LITE_W = 1280, LITE_H = 960;
  function dataUrlToBlob(dataUrl) {
    try {
      const parts = String(dataUrl).split(',');
      const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
      const bin = atob(parts[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: mime });
    } catch (e) { return null; }
  }
  function exportPng() {
    if (pngBusy || videoInfo.active) return;
    // 🖼️ lazy 배경 — 아직 안 불러온 배경 1장이 있으면 먼저 불러온 뒤 출력 (빈 배경으로 찍히지 않게)
    if (THEMES[state.theme] && THEMES[state.theme].bg && !images.bg[state.theme]) { ensureThemeLoaded(state.theme).then(function () { exportPng(); }); return; }
    // ✨ 20261230as: lazy 스티커 이미지(겨울·스포츠·캐릭터)가 아직 안 왔으면 먼저 받은 뒤 출력 (빈 스티커로 찍히지 않게)
    if (stickersPending()) { stickersLoadAll().then(function () { if (!pngBusy && !videoInfo.active) exportPng(); }); return; }
    // 💃 2026-12-30 at: 지금 캐릭터의 lazy 댄스 포즈(로지)가 아직 안 왔으면 먼저 받은 뒤 출력 (빈 캐릭터로 찍히지 않게)
    if (lazyPosesPending(state.mascot)) { ensureLazyPosesLoaded(state.mascot).then(function () { if (!pngBusy && !videoInfo.active) exportPng(); }); return; }
    pngBusy = true;
    clearShare();   // 사진 출력은 공유 버튼(#btn-share)을 쓰지 않는다 — 이전 파일의 공유 버튼도 내린다
    const fileName = 'oddling_card_' + state.mascot + '.jpg';
    const mobile = isMobileDevice();
    const inApp = isInAppBrowser();
    const tickNow = curTick();
    pngInfo.canvasesReleased = false;
    function releaseCanvas(cv) { try { cv.width = 0; cv.height = 0; } catch (e) { /* noop */ } }
    function finish() {
      pngBusy = false;
      pngInfo.canvasesReleased = true;
      pngInfo.count++;
    }

    if (mobile) {
      // 📱 스마트폰(모바일 Chrome · 카톡/인스타/네이버 인앱 포함) — 경량 모달만, blob 다운로드·OS 공유 시트 없음
      const lite = document.createElement('canvas');
      lite.width = LITE_W; lite.height = LITE_H;
      const lx = lite.getContext('2d');
      renderScene(lx, lite, tickNow, { stamp: true });
      let dataUrl = '';
      try { dataUrl = lite.toDataURL('image/jpeg', EXPORT_JPEG_Q); } catch (e) { dataUrl = ''; }
      releaseCanvas(lite);   // 1280×960 캔버스 메모리 즉시 해제 — data URL 문자열만 남긴다
      pngInfo.liteDataUrlLen = dataUrl.length;
      if (dataUrl) {
        // 📤 모달 카톡·친구 보내기용 파일 — canShare(files) 지원 스마트폰에서만 blob 생성 (메모리 절약)
        let shareBlob = null;
        try {
          if (typeof navigator.canShare === 'function' && typeof File === 'function') {
            const b = dataUrlToBlob(dataUrl);
            if (b) {
              const f = new File([b], fileName, { type: 'image/jpeg' });
              if (navigator.canShare({ files: [f] })) shareBlob = b;
            }
          }
        } catch (e) { shareBlob = null; }
        openPhotoModal(dataUrl, fileName, inApp, shareBlob);
        setStatus(t('pngReadyInApp'));
      } else {
        setStatus(t('errPng'), true);
        if (photoModalOpen()) setModalStatus(t('errPng'));
      }
      finish();
      return;
    }

    // 💻 PC(데스크톱) — 1280×960 JPEG(quality 0.88 · ~300KB) 자동 내려받기 → 다운로드 폴더 · 모달 없음 · 공유 버튼 없음 (카톡 전송 최적)
    const c = document.createElement('canvas');
    c.width = EXPORT_W; c.height = EXPORT_H;
    const x = c.getContext('2d');
    renderScene(x, c, tickNow, { stamp: true });
    c.toBlob(function (blob) {
      releaseCanvas(c); // 오프스크린 1280×960 캔버스 메모리 즉시 해제 (off.width = 0; off.height = 0)
      if (blob && blob.size) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = fileName;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        pngInfo.lastSize = blob.size; pngInfo.lastType = blob.type;
        pngInfo.lastW = EXPORT_W; pngInfo.lastH = EXPORT_H; pngInfo.lastFileName = fileName;
        setStatus(t('pngDone')); // ✅ 다운로드 폴더에 저장됐어요! 카톡방에 그대로 끌어다 놓으세요!
      } else {
        setStatus(t('errPng'), true);
      }
      finish();
    }, 'image/jpeg', EXPORT_JPEG_Q);
  }

  // ------------------------------------------------------------
  // 영상 출력 3단 폴백 — MP4 우선!
  //   1순위  MediaRecorder 네이티브 MP4(H.264+AAC)   → 실시간 7초 녹화 → oddling_card_{mascot}.mp4
  //   2순위  WebCodecs VideoEncoder(H.264) + AudioEncoder(AAC) + 로컬 mp4-muxer → 기기 안에서 빠르게 .mp4
  //   3순위  구형 브라우저용 WebM(MediaRecorder) → "이 기기는 MP4 미지원이라 WebM으로 저장됐어요" 안내
  //   외부 요청 0건 · 비용 0원 — 전부 브라우저 안에서 만든다
  //   (검증용: URL 에 ?wm=webcodecs | ?wm=rec | ?wm=webm 를 붙이면 해당 경로를 강제)
  // ------------------------------------------------------------
  // 🎬 카톡 전송·모바일 시청 최적 — 720×540(4:3 짝수 · yuv420p 안전 · Level 3.0 avc1.42001e/42E01E 호환) · 12fps · 7초
  //   · 비디오 1.2Mbps · 오디오 96kbps → 약 1.0MB 이하
  const VIDEO_W = 720, VIDEO_H = 540;
  const VIDEO_BITRATE = 1200000, AUDIO_BITRATE = 96000;
  const MP4_WC_W = VIDEO_W, MP4_WC_H = VIDEO_H;   // WebCodecs H.264 Baseline L3.0 (avc1.42001e / 42E01E 우선)
  const MP4_REC_W = VIDEO_W, MP4_REC_H = VIDEO_H; // MediaRecorder 네이티브 MP4 도 720×540
  const WEBM_W = VIDEO_W, WEBM_H = VIDEO_H;       // 최후 폴백 WebM 도 720×540

  function videoForceMode() {
    let m = '';
    try { m = (new URLSearchParams(location.search).get('wm') || '').toLowerCase(); } catch (e) { m = ''; }
    if (m === 'wc' || m === 'webcodecs') return 'webcodecs';
    if (m === 'rec' || m === 'mp4rec') return 'rec';
    if (m === 'webm') return 'webm';
    return 'auto';
  }

  // 1순위 후보 — MediaRecorder 네이티브 MP4 이되 반드시 H.264(avc1)+AAC(mp4a.40.2) 코덱이 명시된 것만.
  //   (맨 'video/mp4' 만 지원하는 Chromium 은 VP9/Opus 로 녹화돼 카톡 호환이 아님 → 2순위 WebCodecs 로 넘긴다)
  //   Safari 14.5+ 는 avc1.42E01E,mp4a.40.2 / avc1,mp4a.40.2 둘 다 true, Windows Chrome 도 true.
  function pickMp4RecordMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    const cands = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42001f,mp4a.40.2',
      'video/mp4;codecs=avc1.4d001f,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2'];
    for (let i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) { /* noop */ }
    }
    return '';
  }
  function pickWebmMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    const cands = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (let i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) { /* noop */ }
    }
    return '';
  }
  // 기존 이름 유지 (디버그 훅 supported) — MP4 우선
  function pickVideoMime() { return pickMp4RecordMime() || pickWebmMime(); }

  // 2순위 WebCodecs(+로컬 mp4-muxer) 지원 여부 — 한 번만 확인해 캐시
  const wcCaps = { checked: false, result: null };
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
    const vcands = [
      { codec: 'avc1.42001e', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } },
      { codec: 'avc1.42E01E', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } },
      { codec: 'avc1.42001f', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } },
      { codec: 'avc1.4d001f', width: MP4_WC_W, height: MP4_WC_H, bitrate: VIDEO_BITRATE, framerate: FPS, avc: { format: 'avc' } }
    ];
    const acands = [
      { codec: 'mp4a.40.2', sampleRate: 44100, numberOfChannels: 2, bitrate: AUDIO_BITRATE },
      { codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: AUDIO_BITRATE }
    ];
    let chain = Promise.resolve();
    let vcfg = null, acfg = null;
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

  function sleepMs(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // AAC 인코더가 isConfigSupported 로는 '지원'이라 해도 실제 인코딩이 실패하는 기기가 있다
  //   (예: Media Foundation AAC 가 없는 Windows). 2순위를 시작하기 전에 1프레임만 조용히 인코딩해 보고
  //   실패하면 3순위 WebM 으로 바로 내려간다.
  const aacProbe = { checked: false, ok: false };
  function probeAacEncoder(acfg) {
    if (aacProbe.checked) return Promise.resolve(aacProbe.ok);
    aacProbe.checked = true;
    aacProbe.ok = false;
    return new Promise(function (resolve) {
      let done = false, enc = null;
      const finish = function (ok) {
        if (done) return; done = true;
        aacProbe.ok = !!ok;
        try { if (enc && enc.state !== 'closed') enc.close(); } catch (e) { /* noop */ }
        resolve(aacProbe.ok);
      };
      const timer = setTimeout(function () { finish(false); }, 2500);
      try {
        enc = new window.AudioEncoder({
          output: function () { /* 결과는 쓰지 않는다 */ },
          error: function () { clearTimeout(timer); finish(false); }
        });
        enc.configure(acfg);
        const sr = acfg.sampleRate, n = 1024;
        const data = new Float32Array(n * 2);
        for (let i = 0; i < n; i++) { const v = Math.sin(2 * Math.PI * 440 * i / sr) * 0.2; data[i] = v; data[n + i] = v; }
        const ad = new window.AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2, timestamp: 0, data: data });
        enc.encode(ad);
        ad.close();
        enc.flush().then(function () { clearTimeout(timer); finish(true); }, function () { clearTimeout(timer); finish(false); });
      } catch (e) { clearTimeout(timer); finish(false); }
    });
  }

  function buildRecSeq() {
    const list = POSES[state.mascot];
    let start;
    if (state.auto) { start = poseForTick(curTick()).idx; }
    else start = state.poseIdx;
    const seq = [];
    for (let i = 0; i < list.length; i++) seq.push((start + i) % list.length);
    return seq;
  }

  function tickProgress() {
    if (!videoInfo.active) return;
    const el = performance.now() - videoInfo.startAt;
    videoInfo.elapsed = Math.min(el, VIDEO_MS);
    const p = Math.min(1, el / VIDEO_MS);
    videoInfo.progress = p;
    document.getElementById('progress-fill').style.width = (p * 100).toFixed(1) + '%';
    document.getElementById('progress-text').textContent =
      fmt(t('vidProgress'), { t: (videoInfo.elapsed / 1000).toFixed(1), dur: (VIDEO_MS / 1000).toFixed(1), p: Math.round(p * 100) });
    if (el >= VIDEO_MS) {
      clearInterval(videoInfo.timer); videoInfo.timer = null;
      document.getElementById('progress-text').textContent = t('vidFinishing');
      try { videoInfo.rec.stop(); } catch (e) { finishVideoStop(); }
    }
  }

  function wcProgress(p) {
    p = clamp(p, 0, 1);
    videoInfo.progress = p;
    videoInfo.elapsed = VIDEO_MS * p;
    document.getElementById('progress-fill').style.width = (p * 100).toFixed(1) + '%';
    document.getElementById('progress-text').textContent =
      fmt(t('vidProgress'), { t: (videoInfo.elapsed / 1000).toFixed(1), dur: (VIDEO_MS / 1000).toFixed(1), p: Math.round(p * 100) });
  }

  // 완성된 영상 Blob 을 저장(다운로드)한다 — MP4·WebM 공용
  //   · 🎬 영상 출력 = 갤러리/PC 저장 전용 (카톡 공유 버튼·노란 GIF 버튼·빨간 경고 없음 — 사진 카톡은 모달의 노란 [💬 이 카드를 카톡으로 보내기]로)
  function deliverVideoBlob(blob, ext, mime, engine) {
    if (!blob || !blob.size) {
      document.getElementById('progress').hidden = true;
      setStatus(t('errVid'), true);
      return;
    }
    const fileName = 'oddling_card_' + state.mascot + '.' + ext;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
    videoInfo.count++;
    videoInfo.lastBlobSize = blob.size;
    videoInfo.lastMime = mime;
    videoInfo.lastExt = ext;
    videoInfo.lastFileName = fileName;
    videoInfo.lastEngine = engine || '';
    videoInfo.lastDurationMs = Math.round(performance.now() - videoInfo.startAt);
    // 20261230ar: 저장 완료 뒤에는 진행률 칸을 닫고 → 상태 슬롯(2줄 예약)에 파일 정보+저장 안내를 한 번에 보여 준다 (조작판 높이 0px 변화)
    document.getElementById('progress').hidden = true;
    // 🎬 영상은 갤러리/PC 저장 전용 — 분홍 공유 버튼도 노란 GIF 버튼도 빨간 긴 경고도 없이 한 줄로 깔끔하게
    clearShare();
    hideGifKakaoButton();
    // 🦊 20261231bk: WebM 폴백(ext=webm)은 카톡이 "지원 안 되는 형식"으로 거부 → 상태줄 딱 1줄 경고
    if (ext === 'webm') setStatus(t('vidWebmWarn'), true);
    else setStatus(fmt(t('vidSavedOnly'), { file: fileName, mb: (blob.size / 1048576).toFixed(2) }));
    dirty = true;
  }

  function finishVideoStop() {
    clearInterval(videoInfo.timer); videoInfo.timer = null;
    stopRecAudio();
    state.rec = null;
    videoInfo.active = false;
    videoInfo.mode = '';
    document.getElementById('progress-fill').style.width = '100%';
    document.getElementById('btn-video').disabled = false;
    document.getElementById('btn-png').disabled = false;
    const blob = new Blob(videoInfo.chunks, { type: videoInfo.mime || 'video/webm' });
    if (!blob.size && videoInfo.engine === 'mediarecorder-mp4') {
      // 1순위 네이티브 MP4 가 빈 파일 → 2순위 WebCodecs / 3순위 WebM 으로 이어간다
      continueAfterRecMp4Fail();
      return;
    }
    deliverVideoBlob(blob, videoInfo.ext || 'webm', videoInfo.mime || 'video/webm', videoInfo.engine || 'mediarecorder-webm');
  }

  // 1순위(네이티브 MP4) · 3순위(WebM) 공용 — canvas.captureStream 실시간 녹화
  function startRecVideo(mime) {
    if (typeof MediaRecorder === 'undefined') return false;
    const wantMp4 = /mp4/i.test(mime || '');
    const canvas = ensureRecSurface(wantMp4 ? MP4_REC_W : WEBM_W, wantMp4 ? MP4_REC_H : WEBM_H);
    if (!canvas || !canvas.captureStream) return false;
    let stream;
    try { stream = canvas.captureStream(FPS); } catch (e) { return false; }
    const tracks = stream.getVideoTracks().slice(0, 1);
    const audio = startRecAudio();
    if (audio && audio.stream) audio.stream.getAudioTracks().forEach(function (t) { tracks.push(t); });
    const ms = new MediaStream(tracks);
    let rec;
    try {
      const opts = { videoBitsPerSecond: VIDEO_BITRATE, audioBitsPerSecond: AUDIO_BITRATE };
      if (mime) opts.mimeType = mime;
      rec = new MediaRecorder(ms, opts);
    } catch (e1) {
      try { rec = new MediaRecorder(ms); }
      catch (e2) { stopRecAudio(); return false; }
    }
    // 안전가드: MP4 컨테이너라도 실제 비디오 코덱이 H.264 가 아니면(vp9·vp8·av1·hevc) 1순위 실패로 보고 다음 단계로
    //   (코덱 정보를 생략한 'video/mp4' 만 돌려주는 구형 Safari 는 통과 — Safari 는 H.264/AAC 만 녹화)
    const actualMime = (rec.mimeType || mime || '').toLowerCase();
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
    videoInfo.elapsed = 0;
    videoInfo.progress = 0;
    videoInfo.recSeq = buildRecSeq();
    state.rec = { active: true, startTick: curTick(), seq: videoInfo.recSeq };

    document.getElementById('btn-video').disabled = true;
    document.getElementById('btn-png').disabled = true;
    document.getElementById('progress').hidden = false;
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('progress-text').textContent =
      fmt(t('vidProgress'), { t: '0.0', dur: (VIDEO_MS / 1000).toFixed(1), p: 0 });
    setStatus('');
    // 첫 프레임(꼬리표 포함)을 바로 그려 녹화 시작 전에 화면이 비지 않게 한다
    renderScene(recSurface.ctx, recSurface.canvas, curTick(), { stamp: true, anim: true });

    rec.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) videoInfo.chunks.push(ev.data); };
    rec.onerror = function (ev) {
      console.warn('[card] MediaRecorder 오류', ev && ev.error);
      // 1순위(네이티브 MP4)가 내부 오류로 실패하면(예: Windows Chrome 의 MediaRecorder MP4+AAC) 2순위 WebCodecs 로 자동 전환
      if (videoInfo.engine === 'mediarecorder-mp4' && videoInfo.mode === 'record') {
        rec.ondataavailable = null; rec.onerror = null; rec.onstop = null;
        continueAfterRecMp4Fail();
      }
    };
    rec.onstop = finishVideoStop;
    try { rec.start(200); } catch (e) {
      videoInfo.active = false; videoInfo.mode = ''; videoInfo.rec = null;
      state.rec = null; stopRecAudio();
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e3) { /* noop */ }
      document.getElementById('btn-video').disabled = false;
      document.getElementById('btn-png').disabled = false;
      document.getElementById('progress').hidden = true;
      return false;
    }
    videoInfo.timer = setInterval(tickProgress, 80);
    dirty = true;
    return true;
  }

  // 2순위 — WebCodecs + 로컬 mp4-muxer: 7초·12fps(84프레임)를 결정적으로 그려 H.264 + AAC 로 묶는다
  function runWebCodecsMp4(cfg) {
    return new Promise(function (resolve, reject) {
      const w = cfg.width, h = cfg.height, sr = cfg.sampleRate;
      const totalFrames = Math.round(VIDEO_MS / 1000 * FPS);   // 84
      const frameUs = 1e6 / FPS;
      const canvas = ensureRecSurface(w, h);
      const ctx = recSurface.ctx;
      const Mux = window.Mp4Muxer;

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
      videoInfo.recSeq = buildRecSeq();
      const startTick = curTick();
      state.rec = { active: true, startTick: startTick, seq: videoInfo.recSeq };

      document.getElementById('btn-video').disabled = true;
      document.getElementById('btn-png').disabled = true;
      document.getElementById('progress').hidden = false;
      document.getElementById('progress-fill').style.width = '0%';
      document.getElementById('progress-text').textContent =
        fmt(t('vidProgress'), { t: '0.0', dur: (VIDEO_MS / 1000).toFixed(1), p: 0 });
      setStatus('');

      let encErr = null;
      let target = null, muxer = null, venc = null, aenc = null;
      // 청크는 다음 청크의 타임스탬프로 정확한 duration 을 계산해 넣는다 (chunk.duration null 안전)
      let pendV = null, pendA = null;
      function pushV(chunk, meta) {
        const ts = chunk.timestamp;
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        if (pendV) {
          const d = ts - pendV.ts;
          muxer.addVideoChunkRaw(pendV.bytes, pendV.type, pendV.ts, d > 0 ? d : pendV.est, pendV.meta);
        }
        pendV = { bytes: bytes, type: chunk.type, ts: ts, meta: meta, est: Math.round(frameUs) };
      }
      function pushA(chunk, meta) {
        const ts = chunk.timestamp;
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        if (pendA) {
          const d = ts - pendA.ts;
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

      // UI 잠금이 먼저 그려진 뒤 시작
      setTimeout(function () {
        (async function () {
          try {
            // ---- 1) 비디오: 84 프레임을 순서대로 그려 H.264 인코딩 ----
            venc = new window.VideoEncoder({
              output: function (chunk, meta) { try { pushV(chunk, meta); } catch (e) { encErr = e; } },
              error: function (e) { encErr = e; }
            });
            venc.configure(cfg.video);
            for (let i = 0; i < totalFrames; i++) {
              if (encErr) throw encErr;
              renderScene(ctx, canvas, startTick + i, { stamp: true, anim: true });
              const vf = new window.VideoFrame(canvas, { timestamp: Math.round(i * frameUs), duration: Math.round(frameUs) });
              venc.encode(vf, { keyFrame: i === 0 || i % 12 === 0 });
              vf.close();
              while (venc.encodeQueueSize > 4) await sleepMs(4);
              if (i % 2 === 1 || i === totalFrames - 1) { wcProgress(0.8 * (i + 1) / totalFrames); await sleepMs(0); }
            }
            await venc.flush();
            venc.close(); venc = null;
            if (encErr) throw encErr;

            // ---- 2) 오디오: 오르골 멜로디를 OfflineAudioContext 로 렌더 → AAC 인코딩 ----
            wcProgress(0.85);
            const buf = await renderMelodyOffline(sr, VIDEO_MS / 1000);
            if (!buf) throw new Error('OfflineAudioContext unavailable');
            aenc = new window.AudioEncoder({
              output: function (chunk, meta) { try { pushA(chunk, meta); } catch (e) { encErr = e; } },
              error: function (e) { encErr = e; }
            });
            aenc.configure(cfg.audio);
            const ch0 = buf.getChannelData(0);
            const ch1 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : ch0;
            const total = buf.length;
            const CH = 1024;
            for (let off = 0; off < total; off += CH) {
              if (encErr) throw encErr;
              const n = Math.min(CH, total - off);
              const data = new Float32Array(n * 2);
              data.set(ch0.subarray(off, off + n), 0);
              data.set(ch1.subarray(off, off + n), n);
              const ad = new window.AudioData({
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

            // ---- 3) mp4-muxer 마무리 → Blob ----
            wcProgress(0.99);
            document.getElementById('progress-text').textContent = t('vidFinishing');
            flushPending();
            muxer.finalize();
            const blob = new Blob([target.buffer], { type: 'video/mp4' });
            state.rec = null;
            videoInfo.active = false;
            videoInfo.mode = '';
            document.getElementById('btn-video').disabled = false;
            document.getElementById('btn-png').disabled = false;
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
    videoInfo.active = false; videoInfo.mode = ''; videoInfo.rec = null; videoInfo.engine = '';
    state.rec = null;
    stopRecAudio();
    document.getElementById('btn-video').disabled = false;
    document.getElementById('btn-png').disabled = false;
    document.getElementById('progress').hidden = true;
  }

  // 1순위 MediaRecorder MP4 가 오류/빈 파일로 실패했을 때 — 2순위 WebCodecs → 3순위 WebM 으로 이어간다
  function continueAfterRecMp4Fail() {
    clearInterval(videoInfo.timer); videoInfo.timer = null;
    const r = videoInfo.rec;
    videoInfo.rec = null;
    try { if (r && r.state !== 'inactive') { r.onstop = null; r.stop(); } } catch (e) { /* noop */ }
    resetVideoBusy();
    const force = videoForceMode();
    if (force === 'auto' || force === 'webcodecs') beginWebCodecsVideo();
    else startWebmFallback();
  }

  // 3순위 — 구형 브라우저용 WebM
  function startWebmFallback() {
    if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
      resetVideoBusy();
      setStatus(t('vidUnsupported'), true);
      return;
    }
    if (startRecVideo(pickWebmMime())) return;
    resetVideoBusy();
    setStatus(t('vidUnsupported'), true);
  }

  function beginWebCodecsVideo() {
    // 지원 확인 동안 잠금 + 진행률 0%
    videoInfo.active = true; videoInfo.mode = 'detect';
    document.getElementById('btn-video').disabled = true;
    document.getElementById('btn-png').disabled = true;
    document.getElementById('progress').hidden = false;
    document.getElementById('progress-fill').style.width = '0%';
    document.getElementById('progress-text').textContent =
      fmt(t('vidProgress'), { t: '0.0', dur: (VIDEO_MS / 1000).toFixed(1), p: 0 });
    setStatus('');
    detectWebCodecsMp4().then(function (cfg) {
      if (!cfg) { resetVideoBusy(); startWebmFallback(); return; }
      probeAacEncoder(cfg.audio).then(function (aacOk) {
        if (!aacOk) {
          console.warn('[card] AAC 인코더 사용 불가 → WebM 폴백');
          resetVideoBusy();
          startWebmFallback();
          return;
        }
        runWebCodecsMp4(cfg).then(function () { /* 완료 */ }, function (err) {
          console.warn('[card] WebCodecs MP4 실패 → WebM 폴백', err);
          resetVideoBusy();
          startWebmFallback();
        });
      });
    });
  }

  function exportVideo() {
    if (videoInfo.active) return;
    // 20261230au: Android 카톡 인앱 — blob 저장이 막혀 있다 → 녹화 대신 [🌐 크롬으로 열어 저장] 안내 시트 (다른 브라우저·iOS·홈 화면 앱은 그대로 통과)
    if (isAndroidKakaoInApp()) { openKakaoSaveSheet(); return; }
    // 🦊 20261231bk: Firefox(Gecko) — 영상은 WebM만 나와 카톡에서 안 열린다 → 녹화 대신 초깔끔 안내 시트(사진 저장 · 크롬 열기)
    if (isGeckoFirefox()) { openFirefoxSaveSheet(); return; }
    // 🖼️ lazy 배경 — 먼저 불러온 뒤 녹화 시작
    if (THEMES[state.theme] && THEMES[state.theme].bg && !images.bg[state.theme]) { ensureThemeLoaded(state.theme).then(function () { exportVideo(); }); return; }
    // ✨ 20261230as: lazy 스티커 이미지가 아직 안 왔으면 먼저 받은 뒤 녹화 시작
    if (stickersPending()) { stickersLoadAll().then(function () { if (!videoInfo.active) exportVideo(); }); return; }
    // 💃 2026-12-30 at: 지금 캐릭터의 lazy 댄스 포즈(로지)가 아직 안 왔으면 먼저 받은 뒤 녹화 시작 (빈 캐릭터 프레임 방지)
    if (lazyPosesPending(state.mascot)) { ensureLazyPosesLoaded(state.mascot).then(function () { if (!videoInfo.active) exportVideo(); }); return; }
    clearShare();   // 새로 저장하는 영상의 공유 버튼이 되도록 이전 파일은 내린다
    hideGifKakaoButton();   // 새 영상이 끝나면 다시 노출
    const force = videoForceMode();
    // 1순위 — MediaRecorder 네이티브 MP4 (H.264+AAC)
    if (force === 'auto' || force === 'rec') {
      const mp4Mime = pickMp4RecordMime();
      if (mp4Mime && startRecVideo(mp4Mime)) return;
    }
    if (force === 'webm' || force === 'rec') { startWebmFallback(); return; }
    // 2순위 — WebCodecs + mp4-muxer (미지원·실패 시 3순위 WebM 으로)
    if (force === 'auto' || force === 'webcodecs') { beginWebCodecsVideo(); return; }
    startWebmFallback();
  }

  // ============================================================
  // 9. UI 연결
  // ============================================================
  // ---- 캐릭터 카테고리 탭 (복·인기 · 코믹 · 힐링 동물 · 오드링 · 공룡 · 동화 · 삑삑이) + 탭별 캐릭터 칩 ----
  // 2026-12-29 ah: 풀폭 1줄 가로 스크롤 · 더 보기 버튼 없음 · 생존 탭 제거
  function worldKeysOf(world) { const T = TAB_BY_KEY[world]; return T ? T.chars : []; }
  /* 🎲 캐릭터 칩 순서 랜덤 셔플 (Fisher-Yates) — 접속할 때마다. 한 접속 안에서는 탭별 순서를 유지한다. */
  function shuffleKeys(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  const mascotOrder = {};
  function displayKeysOf(world) {
    if (!mascotOrder[world]) mascotOrder[world] = shuffleKeys(worldKeysOf(world).slice());
    return mascotOrder[world];
  }
  function mascotFaceSrc(world, key) { return FACE_SRC[key] || ''; }
  function renderMascotChips(world) {
    const strip = document.getElementById('mascot-strip');
    if (!strip) return;
    strip.innerHTML = '';
    displayKeysOf(world).forEach(function (key) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'mascot-chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', key === state.mascot ? 'true' : 'false');
      b.setAttribute('data-mascot', key);
      b.setAttribute('data-name', t('name_' + key));
      const face = document.createElement('span');
      const ow = OWNER_OF[key] || 'oddling';
      face.className = 'face ' + (ow === 'oddling' ? ('face-' + key) : ('face-w-' + ow));
      const img = document.createElement('img');
      img.src = mascotFaceSrc(world, key);
      img.alt = ''; img.width = 28; img.height = 28; img.draggable = false;
      face.appendChild(img);
      const nm = document.createElement('span');
      nm.className = 'nm';
      nm.textContent = t('name_' + key);
      b.appendChild(face); b.appendChild(nm);
      strip.appendChild(b);
    });
    strip.scrollLeft = 0;
    refreshStripScrolls();
    centerChipIntoView(state.mascot);   /* 기본 진입(딥링크 없음): 지금 주인공(로지) 칩이 섞인 자리에서도 가로 스트립에 보이게 */
  }
  // 탭을 바꾼다 — 탭 표시 + 그 탭 칩 + (딥링크 캐릭터 || 기억한 캐릭터 || 첫 캐릭터) + 스프라이트 lazy load
  function centerTabIntoView(world) {
    const strip = document.getElementById('world-tabs');
    if (!strip) return;
    const tab = strip.querySelector('.world-tab[data-world="' + world + '"]');
    if (!tab) return;
    const sr = strip.getBoundingClientRect(), cr = tab.getBoundingClientRect();
    if (!sr.width || (cr.left >= sr.left - 1 && cr.right <= sr.right + 1)) return;
    const delta = (cr.left + cr.right) / 2 - (sr.left + sr.right) / 2;
    strip.scrollLeft = clamp(strip.scrollLeft + delta, 0, Math.max(0, strip.scrollWidth - strip.clientWidth));
    refreshStripScrolls();
  }
  function setWorld(world, charKey) {
    charKey = canonChar(charKey);   // 2026-12-29 ai: boya → boya7
    if (WORLD_KEYS.indexOf(world) < 0) world = DEFAULT_TAB;
    const changed = state.world !== world;
    state.world = world;
    document.querySelectorAll('.world-tab').forEach(function (el) {
      const on = el.getAttribute('data-world') === world;
      el.setAttribute('aria-selected', on ? 'true' : 'false');
      el.tabIndex = on ? 0 : -1;
    });
    const panel = document.querySelector('.panel');
    if (panel) panel.setAttribute('data-world', world);
    if (changed) renderMascotChips(world);
    const keys = worldKeysOf(world);
    const remembered = state.worldChar[world];
    const pick = (charKey && keys.indexOf(charKey) >= 0) ? charKey
      : (remembered && keys.indexOf(remembered) >= 0 ? remembered : keys[0]);
    setMascot(pick);
    dirty = true;
    centerTabIntoView(world);
    const worldP = ensureWorldLoaded(world);
    if (DINO[pick]) return worldP.then(function () { return ensureDinoLoaded(pick); });   // 🦕 공룡 딥링크·칩 진입: 4포즈 스프라이트 로드까지 기다린다
    if (CUTOUTS[pick]) return Promise.all([worldP, ensureCutLoaded(pick)]).then(function () { return undefined; });   // 🐾 1포즈 누끼 딥링크: 로드까지 기다린다
    if (LUCKY[pick]) return worldP.then(function () { return ensureLuckyLoaded(pick); });   // 💰 통실이·금복이·복호랑이·판다 딥링크: 스프라이트 로드까지 기다린다
    if (PACKS[pick]) return worldP.then(function () { return ensurePackLoaded(pick); });   // 🐶 보슬이 7포즈 · 🐈‍⬛ 아기 엠버 6포즈 딥링크: 포즈팩 로드까지 기다린다
    return worldP;
  }
  // ?world=comic&char=chonky · 예전 ?world=oddling&char=hongmi 딥링크 — 캐릭터가 속한 새 탭으로 자동 활성화
  function parseCardQuery() {
    let world = null, char = null;
    try {
      const q = new URLSearchParams(window.location.search || '');
      world = q.get('world'); char = q.get('char');
    } catch (e) { /* noop */ }
    if (char) {
      char = canonChar(char);   // 2026-12-29 ai: ?char=boya → boya7 (복·인기 7포즈 보슬이)
      const ct = WORLD_OF[char];
      if (ct) world = ct;           // 캐릭터가 속한 탭을 따른다
      else char = null;             // /card/ 에서 빠진 옛 키(생존 리오·로이 등) → 캐릭터 무시
    }
    if (world && WORLD_KEYS.indexOf(world) < 0) world = null;   // 없는 탭(생존 등) → 기본 화면
    if (!world && char) world = WORLD_OF[char] || null;
    if (!world && !char) return { world: null, char: null };
    return { world: world || DEFAULT_TAB, char: char };
  }
  function applyUrlSelection() {
    const sel = parseCardQuery();
    if (!sel.world && !sel.char) return Promise.resolve(false);
    return setWorld(sel.world || DEFAULT_TAB, sel.char || undefined).then(function () { return true; });
  }

  // ⚡ 20261230ay: /card/easy/ [✏️ 꾸미기] → 고른 카드 그대로 전체 편집기 열기
  //   · ?from=easy&char=hongmi&bg=party&to=사랑이&msg=신나는 새해!&left=rex&tpl=ny3
  //   · easy 의 배경 키(bg_felt_hanok·bg_party…) → /card/ 테마 키(felthanok·party…) 매핑
  //   · 저장본보다 URL 이 우선 · 모르는 값은 조용히 무시(기존 화면 그대로)
  function easyThemeKey(bg) {
    const raw = String(bg || '').replace(/^bg_/, '');
    const alias = { felt_hanok: 'felthanok', felt_snowvillage: 'feltsnow', felt_cafe: 'feltcafe',
      wool_meadow: 'woolmeadow', wool_pine: 'woolpine', wool_train: 'wooltrain', wool_cloud: 'woolcloud', wool_beach: 'woolbeach', wool_bakery: 'woolbakery',
      wool_snow: 'woolsnow', wool_desert: 'wooldesert', wool_coral: 'woolcoral', wool_autumn: 'woolautumn', wool_lotus: 'woollotus', wool_space: 'woolspace',
      wool_candy: 'woolcandy', wool_mushroom: 'woolmushroom', wool_dino: 'wooldino', wool_balloon: 'woolballoon', wool_block: 'woolblock', wool_book: 'woolbook' };
    const key = alias[raw] || raw;
    return THEMES[key] ? key : null;
  }
  function parseEasyQuery() {
    let q;
    try { q = new URLSearchParams(window.location.search || ''); } catch (e) { return null; }
    if ((q.get('from') || '').toLowerCase() !== 'easy') return null;
    const char = canonChar(q.get('char') || '');
    const left = canonChar(q.get('left') || '');
    return {
      char: (char && WORLD_OF[char]) ? char : null,
      left: (left && WORLD_OF[left] && left !== char) ? left : null,
      bg: easyThemeKey(q.get('bg')),
      to: normalizeName(q.get('to') || ''),
      msg: normalizeRibbon(q.get('msg') || '')
    };
  }
  function applyEasyQuery() {
    const ez = parseEasyQuery();
    if (!ez) return Promise.resolve(false);
    if (ez.bg) setTheme(ez.bg);
    if (ez.left) { setLeftCharKey(ez.left); setLeftMode('char'); }
    if (ez.to) state.name = ez.to;
    if (ez.msg) state.message = ez.msg;
    dirty = true;
    if (ez.char) return setWorld(WORLD_OF[ez.char], ez.char).then(function () { renderNow(); return true; });
    renderNow();
    return Promise.resolve(true);
  }

  // 고른 칩이 가로 스트립 밖에 있으면(딥링크·세계 전환) 가운데로 보이게 스크롤 — 세로 스크롤은 건드리지 않는다
  function centerChipIntoView(who) {
    const strip = document.getElementById('mascot-strip');
    if (!strip) return;
    const chip = strip.querySelector('.mascot-chip[data-mascot="' + who + '"]');
    if (!chip) return;
    const sr = strip.getBoundingClientRect(), cr = chip.getBoundingClientRect();
    if (cr.left >= sr.left - 1 && cr.right <= sr.right + 1) return;
    const delta = (cr.left + cr.right) / 2 - (sr.left + sr.right) / 2;
    strip.scrollLeft = clamp(strip.scrollLeft + delta, 0, Math.max(0, strip.scrollWidth - strip.clientWidth));
    refreshStripScrolls();
  }

  function setMascot(who) {
    who = canonChar(who);
    if (!POSES[who]) return;
    const prevLabels = POSES[state.mascot].map(function (p) { return p.labelKey; }).join('|');
    const nextLabels = POSES[who].map(function (p) { return p.labelKey; }).join('|');
    state.mascot = who;
    if (state.world) state.worldChar[state.world] = who;
    if (prevLabels !== nextLabels) state.poseIdx = 0;   // 포즈 이름 세트가 다르면 첫 포즈로
    else state.poseIdx = clamp(state.poseIdx, 0, POSES[who].length - 1);
    document.querySelectorAll('.mascot-chip').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-mascot') === who ? 'true' : 'false');
    });
    centerChipIntoView(who);
    buildPoseChips();
    clampChar();
    if (DINO[who]) ensureDinoLoaded(who);   // 🦕 공룡 칩을 누르면 그때 4포즈 스프라이트를 lazy load
    if (CUTOUTS[who]) ensureCutLoaded(who);   // 🐾 킨토·토리·티코 칩을 누르면 그때 1포즈 누끼를 lazy load
    if (LUCKY[who]) ensureLuckyLoaded(who);   // 🐷 통실이·🐱 금복이 칩을 누르면 그때 2포즈 스프라이트를 lazy load
    if (PACKS[who]) ensurePackLoaded(who);   // 🐶 보슬이 7포즈 · 🐈‍⬛ 아기 엠버 6포즈 칩을 누르면 그때 포즈팩을 lazy load
    dirty = true;
  }
  // 고른 배경 타일이 세로 스크롤 그리드 안에 보이게 위아래로 (20261231bw: 가로 알약 → 라운드 썸네일 그리드)
  function centerBgChip(key) {
    const strip = document.getElementById('bg-strip');
    if (!strip) return;
    const chip = strip.querySelector('.bg-chip[data-theme="' + key + '"]');
    if (!chip) return;
    const sr = strip.getBoundingClientRect(), cr = chip.getBoundingClientRect();
    if (!sr.height || (cr.top >= sr.top - 1 && cr.bottom <= sr.bottom + 1)) return;
    const delta = (cr.top + cr.bottom) / 2 - (sr.top + sr.bottom) / 2;
    strip.scrollTop = clamp(strip.scrollTop + delta, 0, Math.max(0, strip.scrollHeight - strip.clientHeight));
  }
  function setTheme(key) {
    if (!THEMES[key]) return;
    state.theme = key;
    state.customBgOn = false;   // 기존 배경 점 6개 중 하나를 누르면 원래 배경으로 복귀 (고른 내 배경은 세션 내 보관)
    document.querySelectorAll('.bg-chip').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-theme') === key ? 'true' : 'false');
    });
    syncBgDotUI();   // 내 배경 알약(.is-on) 해제
    ensureThemeLoaded(key);   // 🖼️ 고른 배경 1장만 그때 lazy load (첫 화면 +0KB)
    centerBgChip(key);
    dirty = true;
  }
  // 🖼️ 내 배경 — 기기 안에서만 읽는다 (objectURL · 서버 전송 0건 · localStorage 저장 0건)
  function syncBgDotUI() {
    // Row 5 의 작은 🖼️+ 아이콘은 [🖼️ 배경 사진] 알약 버튼으로 옮겨감 — 켜져 있으면 금색 테두리(.is-on)
    const btn = document.getElementById('bg-photo-btn');
    if (!btn) return;
    btn.classList.toggle('is-on', !!state.customBgOn);
    btn.setAttribute('aria-pressed', state.customBgOn ? 'true' : 'false');
  }
  function activateCustomBg() {
    if (!state.customBg) return;
    state.customBgOn = true;
    document.querySelectorAll('.bg-chip').forEach(function (el) {
      el.setAttribute('aria-checked', 'false');
    });
    syncBgDotUI();
    dirty = true;
  }
  function setCustomBg(img, url) {
    if (state.customBgUrl && state.customBgUrl !== url) { try { URL.revokeObjectURL(state.customBgUrl); } catch (e) { /* noop */ } }
    state.customBg = img; state.customBgUrl = url; state.customBgOn = true;
    document.querySelectorAll('.bg-chip').forEach(function (el) { el.setAttribute('aria-checked', 'false'); });
    syncBgDotUI();
    dirty = true;
  }
  function selectPose(i) {
    state.auto = false;
    state.poseIdx = i;
    const p = POSES[state.mascot] && POSES[state.mascot][i];
    if (p && p.lazy) ensureLazyPosesLoaded(state.mascot);   // 💃 댄스 동작 칩을 누르면 그때 그 스프라이트를 lazy load
    syncPoseChips();
    nudgeChar('mascot');   // 20261231bw: 포즈를 새로 고르면 가볍게 한 번 까딱
    dirty = true;
  }
  function syncPoseChips() {
    document.querySelectorAll('.pose-chip').forEach(function (el) {
      const isAuto = el.getAttribute('data-pose') === 'auto';
      const on = isAuto ? state.auto : (!state.auto && Number(el.getAttribute('data-pose')) === state.poseIdx);
      el.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  function buildPoseChips() {
    const strip = document.getElementById('pose-strip');
    if (!strip) return;
    strip.querySelectorAll('.pose-chip:not(.auto)').forEach(function (el) { el.remove(); });
    const list = POSES[state.mascot];
    list.forEach(function (p, i) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pose-chip';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.setAttribute('data-pose', String(i));
      b.setAttribute('data-label', p.labelKey);
      b.textContent = labelOf(p);
      b.addEventListener('click', function () { selectPose(i); });
      strip.appendChild(b);
    });
    syncPoseChips();
    refreshStripScrolls(); // 포즈 칩 수가 바뀌면 가로 스크롤 가능 여부·화살표도 다시 판정
  }
  function setPhoto(img, meta) {
    state.photo = img;
    state.photoName = (meta && meta.name) || '';
    state.isSample = !!(meta && meta.sample);
    state.photoTr = { zoom: 1, tx: 0, ty: 0 };
    if (state.leftMode === 'char') setLeftMode('photo');   // 🐾 2026-12-29 ai: 사진을 고르면 왼쪽 자리가 사진 모드로 돌아온다
    dirty = true;
  }

  // ============================================================
  // 8-B. 가로 칩 바(캐릭터·포즈) — PC 마우스 휠→가로 스크롤 · ‹/› 버튼 · 드래그 스크롤
  //   · 스크롤할 것이 있을 때만 양끝 화살표 노출 · 양쪽 끝에서는 각각 비활성
  //   · 터치 스와이프는 브라우저 기본 그대로
  // ============================================================
  const stripScrollers = [];
  function refreshStripScrolls() { for (let i = 0; i < stripScrollers.length; i++) stripScrollers[i].update(); }
  function syncStripHint() { refreshStripScrolls(); }
  function bindStripScroll(wrap, strip, prevBtn, nextBtn) {
    if (!wrap || !strip) return null;
    let target = null, raf = 0, animating = false;
    function maxScroll() { return Math.max(0, strip.scrollWidth - strip.clientWidth); }
    function scrollable() { return maxScroll() > 1; }
    function update() {
      const can = scrollable();
      const end = strip.scrollLeft >= maxScroll() - 4;
      wrap.classList.toggle('scrollable', can);
      wrap.classList.toggle('at-end', !can || end);
      wrap.classList.toggle('at-start', strip.scrollLeft <= 2);
      if (prevBtn) { prevBtn.hidden = !can; prevBtn.disabled = !can || strip.scrollLeft <= 2; }
      if (nextBtn) { nextBtn.hidden = !can; nextBtn.disabled = !can || end; }
    }
    function finishAnim() {
      target = null; animating = false; raf = 0;
      wrap.classList.remove('scrolling');
      update();
    }
    function tick() {
      raf = 0;
      if (target == null) { finishAnim(); return; }
      const cur = strip.scrollLeft, d = target - cur;
      if (Math.abs(d) < 1.2) { strip.scrollLeft = target; finishAnim(); return; }
      strip.scrollLeft = cur + d * 0.30; // 부드럽게 목표까지 감속 (scroll-snap 은 끔)
      update();
      // 브라우저 픽셀 반올림으로 더 진행하지 못하면 목표 자리로 맞추고 종료
      if (Math.abs(strip.scrollLeft - cur) < 0.05) { strip.scrollLeft = target; finishAnim(); return; }
      raf = requestAnimationFrame(tick);
    }
    function smoothTo(x) {
      target = clamp(x, 0, maxScroll());
      if (!animating) { animating = true; wrap.classList.add('scrolling'); raf = requestAnimationFrame(tick); }
    }
    function stopAnim() { if (raf) cancelAnimationFrame(raf); finishAnim(); }
    // 세로 휠 → 가로 scrollLeft 부드럽게 (가로 휠·트랙패드도 그대로)
    strip.addEventListener('wheel', function (e) {
      if (!scrollable() || e.ctrlKey || e.metaKey) return;
      let d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (!d) return;
      if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= strip.clientWidth;
      e.preventDefault();
      smoothTo((target != null ? target : strip.scrollLeft) + d);
    }, { passive: false });
    strip.addEventListener('scroll', function () { if (!animating) target = null; update(); }, { passive: true });
    if (prevBtn) prevBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); smoothTo(strip.scrollLeft - Math.max(96, strip.clientWidth * 0.7)); });
    if (nextBtn) nextBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); smoothTo(strip.scrollLeft + Math.max(96, strip.clientWidth * 0.7)); });
    // 마우스 드래그 스크롤 (칩을 끌어 옮기듯이 · 드래그 뒤 클릭은 무시)
    let md = null, suppressUntil = 0;
    strip.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !scrollable()) return;
      md = { id: e.pointerId, x: e.clientX, left: strip.scrollLeft, moved: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!md || e.pointerId !== md.id) return;
      const dx = e.clientX - md.x;
      if (!md.moved) {
        if (Math.abs(dx) < 5) return;
        md.moved = true; stopAnim(); wrap.classList.add('dragging');
      }
      e.preventDefault();
      strip.scrollLeft = clamp(md.left - dx, 0, maxScroll());
      update();
    });
    function endDrag(e) {
      if (!md || e.pointerId !== md.id) return;
      if (md.moved) suppressUntil = performance.now() + 120;
      md = null; wrap.classList.remove('dragging');
      if (!animating) update();
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    strip.addEventListener('click', function (e) { if (performance.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
    strip.addEventListener('dragstart', function (e) { e.preventDefault(); });
    if (window.ResizeObserver) new ResizeObserver(function () { update(); }).observe(strip);
    window.addEventListener('resize', update);
    update();
    const api = { update: update, smoothTo: smoothTo, strip: strip };
    stripScrollers.push(api);
    return api;
  }

  // ============================================================
  // 8-C. 📷 사진 파일 로더 — 3단 안전 복구 (#photo-input · #bg-input 공통 · 2026-12-29)
  //   · 안드로이드 삼성/크롬/카톡 인앱 카메라 원본(12~50MP · 4~30MB · EXIF 회전) 대응
  //   · ① createImageBitmap(EXIF from-image + 1400px 리사이즈) → ② objectURL Image → ③ FileReader dataURL
  //   · 결과는 긴 변 ≤1400px 캔버스(naturalWidth/Height 부여) — drawImage·임시저장 압축 모두 그대로 호환
  //   · 100% 기기 안에서만 처리 (서버 전송 0건)
  // ============================================================
  const PHOTO_FILE_MAX = 40 * 1024 * 1024;   // 40MB (고화소 카메라 JPG 대응 · 기존 25MB)
  const PHOTO_LOAD_MAX = 1400;               // 로딩 시 긴 변 최대 px (출력 1280×960 보다 여유 · 모바일 메모리 보호)
  let photoLoadSeq = 0, bgLoadSeq = 0;       // 최신 선택만 반영 (이전 선택의 늦은 완료 무시)
  let userPickedPhoto = false;               // 카메라에서 새 사진을 고름 → 늦게 끝난 임시저장 복원이 덮어쓰지 않게
  let userPickedBg = false;                  // 배경 사진도 동일

  // 그릴 수 있는 원본(ImageBitmap·Image·canvas) → 긴 변 ≤ PHOTO_LOAD_MAX 캔버스
  function photoDownscale(src, w, h) {
    const sw = w || src.width || src.naturalWidth || 0, sh = h || src.height || src.naturalHeight || 0;
    if (!sw || !sh) return null;
    const k = Math.min(1, PHOTO_LOAD_MAX / Math.max(sw, sh));
    const tw = Math.max(1, Math.round(sw * k)), th = Math.max(1, Math.round(sh * k));
    const cv = document.createElement('canvas');
    cv.width = tw; cv.height = th;
    let ctx = null;
    try { ctx = cv.getContext('2d'); } catch (e) { ctx = null; }
    if (!ctx) return null;
    ctx.drawImage(src, 0, 0, tw, th);
    try { cv.naturalWidth = tw; cv.naturalHeight = th; } catch (e) { /* noop */ }
    return cv;
  }
  function photoBitmapToCanvas(bmp) {
    if (!bmp) return null;
    const w = bmp.width || 0, h = bmp.height || 0;
    let out = null;
    if (w && h) { try { out = photoDownscale(bmp, w, h); } catch (e) { out = null; } }
    try { if (out && bmp.close) bmp.close(); } catch (e) { /* noop */ }
    return out;
  }
  // ① createImageBitmap — EXIF 회전 반영 + 디코딩 단계에서 1400px 로 축소 (가장 메모리 안전)
  function photoLoadStageBitmap(f) {
    return new Promise(function (resolve, reject) {
      if (typeof createImageBitmap !== 'function') { reject(new Error('no-createImageBitmap')); return; }
      let p;
      try {
        p = createImageBitmap(f, { imageOrientation: 'from-image', resizeWidth: PHOTO_LOAD_MAX, resizeQuality: 'high' });
      } catch (e) { reject(e); return; }
      Promise.resolve(p).then(function (bmp) {
        const out = photoBitmapToCanvas(bmp);
        if (out) resolve(out); else reject(new Error('bitmap-draw'));
      }, function () {
        // 옵션(리사이즈) 미지원 구형 WebView → 옵션 없이 한 번 더
        let p2;
        try { p2 = createImageBitmap(f); } catch (e2) { reject(e2 || new Error('bitmap-load')); return; }
        Promise.resolve(p2).then(function (bmp) {
          const out = photoBitmapToCanvas(bmp);
          if (out) resolve(out); else reject(new Error('bitmap-draw'));
        }, function (e2) { reject(e2 || new Error('bitmap-load')); });
      });
    });
  }
  // ② objectURL → Image → 1400px 축소
  function photoLoadStageObjectURL(f) {
    return new Promise(function (resolve, reject) {
      let url = '';
      try { url = URL.createObjectURL(f); } catch (e) { reject(e); return; }
      if (!url) { reject(new Error('no-objecturl')); return; }
      const img = new Image();
      img.onload = function () {
        let out = null;
        try { out = photoDownscale(img, img.naturalWidth || img.width, img.naturalHeight || img.height); } catch (e) { out = null; }
        try { URL.revokeObjectURL(url); } catch (e) { /* noop */ }
        if (out) resolve(out); else reject(new Error('objurl-draw'));
      };
      img.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } reject(new Error('objurl-load')); };
      img.src = url;
    });
  }
  // ③ FileReader.readAsDataURL → Image → 1400px 축소 (최후 폴백)
  function photoLoadStageFileReader(f) {
    return new Promise(function (resolve, reject) {
      if (typeof FileReader === 'undefined') { reject(new Error('no-filereader')); return; }
      let fr;
      try { fr = new FileReader(); } catch (e) { reject(e); return; }
      fr.onload = function () {
        const dataUrl = String(fr.result || '');
        if (!dataUrl) { reject(new Error('filereader-empty')); return; }
        const img = new Image();
        img.onload = function () {
          let out = null;
          try { out = photoDownscale(img, img.naturalWidth || img.width, img.naturalHeight || img.height); } catch (e) { out = null; }
          if (out) resolve(out); else reject(new Error('filereader-draw'));
        };
        img.onerror = function () { reject(new Error('filereader-load')); };
        img.src = dataUrl;
      };
      fr.onerror = function () { reject(fr.error || new Error('filereader-error')); };
      fr.onabort = function () { reject(new Error('filereader-abort')); };
      try { fr.readAsDataURL(f); } catch (e) { reject(e); }
    });
  }
  // 3단 순차 복구 — 모두 실패해야 reject (원인은 console.warn 에만 남긴다 · 화면 문구는 깔끔하게)
  function loadImageFileRobust(f) {
    return photoLoadStageBitmap(f).catch(function (e1) {
      return photoLoadStageObjectURL(f).catch(function (e2) {
        return photoLoadStageFileReader(f).catch(function (e3) {
          const err = new Error('photo-load-failed');
          err.cause = [String((e1 && e1.message) || e1), String((e2 && e2.message) || e2), String((e3 && e3.message) || e3)];
          try { console.warn('[card] 사진 열기 3단 모두 실패:', err.cause.join(' / ')); } catch (e) { /* noop */ }
          throw err;
        });
      });
    });
  }
  // 고른 파일 처리 (사진·배경 공통) — 타입·용량 검사 → 3단 로더 → 성공/실패 뒤에만 input.value 클리어
  function handlePickedPhotoFile(f, input, isBg) {
    if (!f || !input) return;
    // 빈 MIME(type === '') 은 일부 안드로이드 카메라 인텐트에서 오므로 허용한다
    if (f.type && f.type.indexOf('image/') !== 0) { setStatus(t('errPhotoType'), true); input.value = ''; return; }
    if (f.size > PHOTO_FILE_MAX) { setStatus(t('errPhotoSize'), true); input.value = ''; return; }
    const seq = isBg ? ++bgLoadSeq : ++photoLoadSeq;
    // 카메라에서 돌아온 직후 — 늦게 끝난 임시저장 복원이 새 사진을 덮어쓰지 않게 표시
    if (isBg) userPickedBg = true; else userPickedPhoto = true;
    loadImageFileRobust(f).then(function (img) {
      if (seq !== (isBg ? bgLoadSeq : photoLoadSeq)) return;   // 그사이 다른 사진을 골랐다 — 최신 선택이 처리한다
      if (isBg) setCustomBg(img, '');
      else setPhoto(img, { name: f.name || '' });
      setStatus('');
      // 동기 클리어 금지 — 로딩이 끝난 뒤에만 비운다 (인앱 WebView 파일 참조 보호 · 같은 사진 재선택 가능)
      try { input.value = ''; } catch (e) { /* noop */ }
    }).catch(function () {
      if (seq !== (isBg ? bgLoadSeq : photoLoadSeq)) return;
      if (isBg) userPickedBg = false; else userPickedPhoto = false;
      setStatus(t('errPhotoOpen'), true);
      try { input.value = ''; } catch (e) { /* noop */ }
    });
  }

  function bindUI() {
    // 캐릭터 얼굴 칩 (가로 스와이프 줄) — 칩은 세계 탭마다 다시 그리므로 스트립에 위임
    const mascotStrip = document.getElementById('mascot-strip');
    if (mascotStrip) mascotStrip.addEventListener('click', function (e) {
      const chip = e.target && e.target.closest ? e.target.closest('.mascot-chip') : null;
      if (chip) {
        setMascot(chip.getAttribute('data-mascot'));
        nudgeChar('mascot');   // 20261231bw: 캐릭터를 새로 고르면 가볍게 한 번 까딱
        ensureLazyPosesLoaded(state.mascot);   // 💃 로지 칩을 다시 누를 때도 댄스 2동작을 미리 받아 둔다 (첫 화면은 그대로 0건)
      }
    });
    // 캐릭터 탭 (복·인기 · 코믹 · 힐링 동물 · 오드링 · 공룡 · 동화 · 삑삑이 — 풀폭 1줄 가로 스크롤)
    document.querySelectorAll('.world-tab').forEach(function (el) {
      el.addEventListener('click', function () { setWorld(el.getAttribute('data-world')); });
    });
    // 탭 줄 가로 스크롤 — PC 휠·드래그 스크롤 (터치 스와이프는 기본)
    bindStripScroll(document.getElementById('tabs-row'), document.getElementById('world-tabs'), null, null);
    // 가로 스크롤 바(캐릭터·포즈) — 휠·‹/› 버튼·마우스 드래그
    bindStripScroll(document.getElementById('mascot-wrap'), document.getElementById('mascot-strip'),
      document.getElementById('mascot-prev'), document.getElementById('mascot-next'));
    bindStripScroll(document.getElementById('pose-wrap'), document.getElementById('pose-strip'),
      document.getElementById('pose-prev'), document.getElementById('pose-next'));
    // 🖼️ 배경 썸네일 그리드 44종 (20261231cd: 글로벌 양모 무대 1·2·3탄 18종 · 20261231bw: 세로 스크롤 그리드 — 스크롤 바인더 없음 · 타일 클릭 = 그 배경으로) · 내 배경을 쓰다 눌러도 원래 배경으로 복귀
    document.querySelectorAll('.bg-chip[data-theme]').forEach(function (el) {
      el.addEventListener('click', function () { setTheme(el.getAttribute('data-theme')); });
    });
    // 🖼️ 배경 사진 알약 — 사진이 없으면 선택창, 있으면(다른 배경 쓰는 중) 세션 내 그 사진으로 복귀, 이미 내 배경이면 다시 고르기
    const bgUploadBtn = document.getElementById('bg-photo-btn');
    const bgInput = document.getElementById('bg-input');
    if (bgUploadBtn && bgInput) {
      bgUploadBtn.addEventListener('click', function () {
        if (state.customBg && !state.customBgOn) { activateCustomBg(); return; }
        bgInput.click();
      });
      // 📷 사진·🖼️ 배경 공통 처리 — 3단 안전 로더 · input.value 클리어는 로딩 후 (2026-12-29)
      bgInput.addEventListener('change', function () {
        const f = bgInput.files && bgInput.files[0];
        handlePickedPhotoFile(f, bgInput, true);
      });
    }
    // 🐾 2026-12-29 ai: 왼쪽 자리 2모드 — [📷 내 사진] | [🖼️ 배경 사진] 옆의 작은 🐾 친구 알약 (사진 ↔ 친구 투샷 전환)
    const leftToggleBtn = document.getElementById('left-toggle');
    if (leftToggleBtn) {
      // 20261229aq: 🐾 친구 알약을 누르는 순간 왼쪽 친구 스프라이트를 미리 받기 시작 (click 보다 먼저)
      leftToggleBtn.addEventListener('pointerdown', function () { if (state.leftMode !== 'char') ensureLeftCharLoaded(state.leftChar.key); });
      leftToggleBtn.addEventListener('click', function () {
        setLeftMode(state.leftMode === 'char' ? 'photo' : 'char');
        if (state.leftMode === 'char') nudgeChar('left');
      });
    }
    syncLeftModeUI();
    // 자동 포즈
    document.getElementById('pose-auto').addEventListener('click', function () {
      state.auto = true; syncPoseChips(); nudgeChar('mascot'); dirty = true;
    });
    // 하단 메시지 입력칸(#msg-input)은 삭제됨 — 리본은 카드 위 리본을 톡! → 키보드 위 편집 바(또는 데스크톱 인라인)에서만 편집한다
    // (이름표·말풍선도 카드 위에서 톡! 편집 · 하단 패널은 사진·세계·캐릭터·포즈·조정·출력만)
    // 사진
    const photoInput = document.getElementById('photo-input');
    // 💡 카톡 인앱 브라우저에서만 — 📷 내 사진을 누르면 상태 줄에 1줄 친절 팁 (갤러리 사진은 바로 · 직접 촬영은 ⋮ → 다른 브라우저로 열기)
    //   · isKakaoInApp() 이 참일 때만 표시 — 크롬·삼성 인터넷·사파리(iOS)에선 0px · 아무것도 안 뜬다
    photoInput.addEventListener('click', function () {
      if (lang === 'ko' && isKakaoInApp()) setStatus(t('kakaoPhotoTip'));   // 20261229aq: ko + 실제 KAKAOTALK UA 일 때만
    });
    photoInput.addEventListener('change', function () {
      const f = photoInput.files && photoInput.files[0];
      handlePickedPhotoFile(f, photoInput, false);
    });
    // 캐릭터 크기·회전·뒤집기 버튼은 캐릭터 톡! 편집 바(#char-bar · bindCharBar)가 담당한다 (2026-12-29 ag)
    // 출력
    document.getElementById('btn-png').addEventListener('click', exportPng);
    document.getElementById('btn-video').addEventListener('click', exportVideo);
    // 저장 직후 공유하기
    const shareBtn = document.getElementById('btn-share');
    if (shareBtn) shareBtn.addEventListener('click', onShareClick);
    // 영상 출력 직후 노란 [💬 움직이는 카드로 카톡 보내기]
    const gifKakaoBtn = document.getElementById('btn-gif-kakao');
    if (gifKakaoBtn) gifKakaoBtn.addEventListener('click', onGifKakaoClick);
    // 상단 📤 공유 버튼 (페이지 링크 공유 / 복사)
    const topShareBtn = document.getElementById('top-share-btn');
    if (topShareBtn) topShareBtn.addEventListener('click', onTopShareClick);
    // 상단 ↺ 처음으로 버튼 (저장본 삭제 → 기본 화면)
    const topResetBtn = document.getElementById('top-reset-btn');
    if (topResetBtn) topResetBtn.addEventListener('click', onResetClick);
  }

  // ============================================================
  // 9-A. 언어 전환 UI (🌐 KO ▾ pill + 5개 언어 메뉴)
  //   · 고른 언어만 localStorage 'oddling_lang' 에 저장 (사진은 저장하지 않음)
  // ============================================================
  function updateLangPill() {
    const code = document.getElementById('lang-code');
    if (code) code.textContent = LANG_CODE[lang] || 'KO';
    const btn = document.getElementById('lang-btn');
    if (btn) btn.setAttribute('aria-label', t('langAria') + ' · ' + LANG_NAME[lang]);
    document.querySelectorAll('.lang-opt').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-lang') === lang ? 'true' : 'false');
    });
  }

  // 이름표 기본 이름 여부 — 2026-12-29부터 기본 이름표는 빈칸('')이다 (사진 이름표는 사용자가 직접 쓸 때만 그려진다)
  //   · LEGACY_DEFAULT_NAMES = 이전 버전이 자동으로 채우던 '뽀야'(Boya/ポヤ/波雅) — 저장본 복원 때 빈칸으로 이관한다
  const LEGACY_DEFAULT_NAMES = ['뽀야', 'Boya', 'ポヤ', '波雅'];
  function isDefaultName(v) {
    const s = String(v || '').trim();
    if (!s) return true;
    for (let i = 0; i < LANGS.length; i++) {
      const d = (I18N[LANGS[i]] || {}).nameDefault;
      if (d && d === s) return true;
    }
    return false;
  }
  function isLegacyDefaultName(v) {
    const s = String(v || '').trim();
    return !!s && LEGACY_DEFAULT_NAMES.indexOf(s) >= 0;
  }

  function applyLang(next, persist) {
    const prevLang = lang;
    const nextLang = LANGS.indexOf(next) >= 0 ? next : 'ko';
    if (inline) closeInline(false); // 언어가 바뀌면 열려 있던 인라인 편집은 확정하고 닫는다
    closeFrameBar();
    const untouchedName = isDefaultName(state.name);
    lang = nextLang;
    document.documentElement.lang = lang;
    document.title = t('docTitle');
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('metaDesc'));
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) { el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder'))); });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'))); });
    document.querySelectorAll('[data-i18n-title]').forEach(function (el) { el.setAttribute('title', t(el.getAttribute('data-i18n-title'))); });
    document.querySelectorAll('[data-i18n-alt]').forEach(function (el) { el.setAttribute('alt', t(el.getAttribute('data-i18n-alt'))); });
    // 🌍 언어 메뉴의 '한국어' 칸 — 한국어 화면에서만 한글, 다른 언어에서는 현지 표기(Korean / Coreano / 韓国語 / 韩语)
    const koOpt = document.querySelector('.lang-opt[data-lang="ko"]');
    if (koOpt) koOpt.textContent = lang === 'ko' ? '한국어' : t('langNameKo');
    document.querySelectorAll('.mascot-chip').forEach(function (el) {
      const nm = t('name_' + el.getAttribute('data-mascot'));
      el.setAttribute('data-name', nm);
      const lab = el.querySelector('.nm');
      if (lab) lab.textContent = nm;
    });
    if (untouchedName) state.name = t('nameDefault').slice(0, 10);   // '' — 기본 이름표 없음 (직접 쓴 이름은 언어를 바꿔도 그대로)
    buildPoseChips();
    syncStickerUI();   // ✨ 스티커 서랍 문구·칩 이름도 새 언어로
    if (leftPickerOpen) renderLeftPicker();   // 🐾 왼쪽 친구 고르기 서랍도 새 언어로
    syncLeftModeUI();
    updateLangPill();
    syncEasyLink();   // ⚡ 20261231bt: 상단 [초간단] 버튼에 지금 언어(?lang=en|jp|cn)를 실어 둔다
    syncHomeLink();   // ⚡ 20261231bu: 상단 [← 홈] 버튼에도 지금 언어(?lang=en|es|ja|zh)를 실어 둔다
    renderTopShareBtn();
    renderShareLabel();
    if (lang === 'ko') ensureKakaoSdk();   // 카카오 SDK 는 한국어일 때만
    syncShareChannels();                    // 🌍 언어별 공유 버튼 (ko 카카오 / ja LINE / en·es·zh WhatsApp)
    refreshA2hsSheet();                     // 📲 홈 화면에 추가 안내 팝업이 열려 있으면 단계 문구도 새 언어로
    syncFfSaveAlt();                        // 🦊 Firefox 안내 시트 보조 버튼 라벨(모바일 크롬 열기 / PC 링크 복사)도 새 언어로
    // 이전 언어로 남은 상태 문구는 지운다 (녹화 중이면 진행률은 계속 현재 언어로 갱신됨)
    if (prevLang !== lang) setStatus('');
    if (persist !== false) { saveLang(lang); syncLangUrl(); }   // ?lang= URL 도 함께 동기화 (받는 사람도 같은 언어로)
    dirty = true;
  }

  function openLangMenu(open) {
    const menu = document.getElementById('lang-menu');
    const btn = document.getElementById('lang-btn');
    if (!menu || !btn) return;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  function bindLangUI() {
    const pick = document.getElementById('lang-pick');
    const btn = document.getElementById('lang-btn');
    const menu = document.getElementById('lang-menu');
    if (!btn || !menu) return;
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      openLangMenu(menu.hidden);
    });
    menu.querySelectorAll('.lang-opt').forEach(function (opt) {
      opt.addEventListener('click', function (e) {
        e.stopPropagation();
        applyLang(opt.getAttribute('data-lang'), true);
        openLangMenu(false);
        btn.focus();
      });
    });
    document.addEventListener('click', function (e) {
      if (!menu.hidden && pick && !pick.contains(e.target)) openLangMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { openLangMenu(false); btn.focus(); }
    });
  }

  // ============================================================
  // 9-B. 💾 자동 임시저장 · 복원 · ↺ 초기화 (100% 기기 안 · 서버 0 · 0원)
  //   · 상태가 바뀌면 ~300ms debounce 로 자동 저장 (버튼 0개 눌러도 저장된다)
  //   · 글씨·설정(state) → localStorage 'oddling_card_draft_v1' (<10KB)
  //   · 이미지(내 사진 · 내 배경 사진) → IndexedDB 'oddling_card_db' / 'blobs' store (키 'photo' · 'bg', 1024px JPEG 압축 ~150~250KB)
  //   · 그냥 /card/ 로 열면 저장본을 100% 그대로 복원 · ?world=&char= 딥링크는 그 세계·캐릭터를 우선 적용(저장본은 덮어쓰지 않음)
  //   · IndexedDB 가 막혀 있어도 에러 0 — 글씨·설정부터 조용히 복원(이미지는 건너뜀)
  // ============================================================
  const DRAFT_LS_KEY = 'oddling_card_draft_v1';
  const DRAFT_DB = 'oddling_card_db';
  const DRAFT_STORE = 'blobs';
  const DRAFT_DEBOUNCE_MS = 300;
  const DRAFT_IMG_MAX = 1024;   // 임시저장 사진 최대 변 (JPEG 압축)
  const DRAFT_IMG_Q = 0.86;
  let draftReady = false;        // 복원·딥링크 반영 뒤 기준선을 잡은 다음에만 자동저장 시작
  let draftRestoring = false;    // 복원·리셋 중에는 자동저장 감시 정지
  let draftTimer = 0;
  let draftEpoch = 0;            // ↺ 초기화 때마다 ++ — 진행 중이던 비동기 저장을 무효화
  let draftLastSig = '';
  let draftLastPhotoRef = null;
  let draftLastBgRef = null;
  let draftPhotoDirty = false;
  let draftBgDirty = false;
  let draftImgBusy = false;
  let draftImgQueued = false;
  let draftWatchNext = 0;

  function draftNum(v, d) { const n = Number(v); return isFinite(n) ? n : d; }
  function draftRound(v, k) { const n = Number(v); return isFinite(n) ? Math.round(n * k) / k : 0; }

  // ---- IndexedDB (oddling_card_db · blobs) — 열기/넣기/읽기/지우기/비우기 ----
  function idbOpen() {
    return new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined' || !indexedDB) { reject(new Error('no-idb')); return; }
      let req;
      try { req = indexedDB.open(DRAFT_DB, 1); } catch (e) { reject(e); return; }
      let settled = false;
      const timer = setTimeout(function () { if (!settled) { settled = true; reject(new Error('idb-timeout')); } }, 2000);
      req.onupgradeneeded = function () {
        const db = req.result;
        try { if (!db.objectStoreNames.contains(DRAFT_STORE)) db.createObjectStore(DRAFT_STORE); } catch (e) { /* noop */ }
      };
      req.onerror = function () { if (!settled) { settled = true; clearTimeout(timer); reject(req.error || new Error('idb-open')); } };
      req.onblocked = function () { /* timer 가 정리한다 */ };
      req.onsuccess = function () { if (!settled) { settled = true; clearTimeout(timer); resolve(req.result); } };
    });
  }
  function idbPut(key, blob) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        try {
          const tx = db.transaction(DRAFT_STORE, 'readwrite');
          tx.oncomplete = function () { try { db.close(); } catch (e) { /* noop */ } resolve(true); };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) { /* noop */ } reject(tx.error || new Error('idb-tx')); };
          tx.objectStore(DRAFT_STORE).put(blob, key);
        } catch (e) { try { db.close(); } catch (e2) { /* noop */ } reject(e); }
      });
    });
  }
  function idbGet(key) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        try {
          const tx = db.transaction(DRAFT_STORE, 'readonly');
          let val = null;
          const rq = tx.objectStore(DRAFT_STORE).get(key);
          rq.onsuccess = function () { val = rq.result || null; };
          tx.oncomplete = function () { try { db.close(); } catch (e) { /* noop */ } resolve(val); };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) { /* noop */ } reject(tx.error || new Error('idb-tx')); };
        } catch (e) { try { db.close(); } catch (e2) { /* noop */ } reject(e); }
      });
    });
  }
  function idbDel(key) {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        try {
          const tx = db.transaction(DRAFT_STORE, 'readwrite');
          tx.oncomplete = function () { try { db.close(); } catch (e) { /* noop */ } resolve(true); };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) { /* noop */ } reject(tx.error || new Error('idb-tx')); };
          tx.objectStore(DRAFT_STORE).delete(key);
        } catch (e) { try { db.close(); } catch (e2) { /* noop */ } reject(e); }
      });
    });
  }
  function idbClear() {
    return idbOpen().then(function (db) {
      return new Promise(function (resolve, reject) {
        try {
          const tx = db.transaction(DRAFT_STORE, 'readwrite');
          tx.oncomplete = function () { try { db.close(); } catch (e) { /* noop */ } resolve(true); };
          tx.onerror = tx.onabort = function () { try { db.close(); } catch (e) { /* noop */ } reject(tx.error || new Error('idb-tx')); };
          tx.objectStore(DRAFT_STORE).clear();
        } catch (e) { try { db.close(); } catch (e2) { /* noop */ } reject(e); }
      });
    });
  }
  function blobToImage(blob) {
    return new Promise(function (resolve) {
      if (!blob) { resolve(null); return; }
      let url = '';
      try { url = URL.createObjectURL(blob); } catch (e) { resolve(null); return; }
      const img = new Image();
      img.onload = function () { resolve({ img: img, url: url }); };
      img.onerror = function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } resolve(null); };
      img.src = url;
    });
  }

  // ---- 지금 상태 스냅샷 (localStorage 에 들어가는 글씨·설정 — <10KB) ----
  function draftStateSnapshot() {
    const s = state;
    return {
      world: s.world,
      mascot: s.mascot,
      worldChar: Object.assign({}, s.worldChar),
      theme: s.theme,
      customBgOn: !!s.customBgOn,
      name: s.name,
      message: s.message,
      customBubble: s.customBubble,
      photoName: s.photoName,
      auto: !!s.auto,
      poseIdx: s.poseIdx | 0,
      photoTr: { zoom: draftRound(s.photoTr.zoom, 10000), tx: draftRound(s.photoTr.tx, 10000), ty: draftRound(s.photoTr.ty, 10000) },
      char: { scale: draftRound(s.char.scale, 1000), flip: s.char.flip === -1 ? -1 : 1, ox: draftRound(s.char.ox, 100), oy: draftRound(s.char.oy, 100), rotSteps: s.char.rotSteps | 0 },
      ribbonScale: draftRound(s.ribbonScale, 100), ribbonFont: s.ribbonFont, ribbonShape: s.ribbonShape, ribbonColor: s.ribbonColor,
      ribbonDock: s.ribbonDock === 'top' ? 'top' : 'bottom',
      legacyLayout: !!s.legacyLayout,
      ribbonOx: draftRound(s.ribbonOx, 100), ribbonOy: draftRound(s.ribbonOy, 100),
      frameScale: draftRound(s.frameScale, 100), frameRotSteps: s.frameRotSteps | 0, frameShape: s.frameShape,
      frameOx: draftRound(s.frameOx, 100), frameOy: draftRound(s.frameOy, 100),
      nameScale: draftRound(s.nameScale, 100),
      photoTagOx: draftRound(s.photoTagOx, 100), photoTagOy: draftRound(s.photoTagOy, 100),
      photoTagFont: s.photoTagFont, photoTagColor: s.photoTagColor,   // 📷 2026-12-29 ak: 사진 이름표·왼쪽 친구 말풍선 글씨체·글씨 색
      bubbleScale: draftRound(s.bubbleScale, 100), bubbleFont: s.bubbleFont, bubbleColor: s.bubbleColor,
      bubbleOx: draftRound(s.bubbleOx, 100), bubbleOy: draftRound(s.bubbleOy, 100),
      bubbleShape: s.bubbleShape, bubbleRotSteps: s.bubbleRotSteps | 0,
      photoTagShape: s.photoTagShape, photoTagRotSteps: s.photoTagRotSteps | 0,
      // 🐾 2026-12-29 ai: 왼쪽 자리 투샷 모드 (모드 + 왼쪽 친구 상태)
      leftMode: s.leftMode === 'char' ? 'char' : 'photo',
      leftChar: { key: s.leftChar.key, scale: draftRound(s.leftChar.scale, 1000), flip: s.leftChar.flip === -1 ? -1 : 1, ox: draftRound(s.leftChar.ox, 100), oy: draftRound(s.leftChar.oy, 100), rotSteps: s.leftChar.rotSteps | 0 },
      // ✨ 미니 스티커 20종 (최대 15개) — kind · 위치 · 크기 · 회전 그대로 저장·복원
      stickers: (s.stickers || []).slice(0, STICKER_MAX).map(function (st) {
        return { kind: st.kind, x: draftRound(st.x, 10), y: draftRound(st.y, 10), size: draftRound(st.size, 10), rot: draftRound(st.rot, 1000) };
      }),
    };
  }
  function draftBuildRecord() {
    return { v: 1, savedAt: Date.now(), hasPhoto: !!state.photo, hasBg: !!state.customBg, state: draftStateSnapshot() };
  }

  // ---- 저장: ~300ms debounce (상태 변화는 loop 의 draftWatch 가 감지) ----
  function draftSchedule() {
    if (!draftReady || draftRestoring) return;
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(function () { draftTimer = 0; flushDraft(); }, DRAFT_DEBOUNCE_MS);
  }
  function flushDraft() {
    if (draftTimer) { clearTimeout(draftTimer); draftTimer = 0; }
    if (!draftReady || draftRestoring) return;
    try { localStorage.setItem(DRAFT_LS_KEY, JSON.stringify(draftBuildRecord())); } catch (e) { /* 저장 불가(쿼터·차단) — 조용히 무시 */ }
    draftKickImages();
  }
  function draftDetect() {
    const sig = JSON.stringify(draftStateSnapshot());
    if (sig !== draftLastSig) { draftLastSig = sig; draftSchedule(); }
    if (state.photo !== draftLastPhotoRef) { draftLastPhotoRef = state.photo; draftPhotoDirty = true; draftSchedule(); }
    if (state.customBg !== draftLastBgRef) { draftLastBgRef = state.customBg; draftBgDirty = true; draftSchedule(); }
    if (draftPhotoDirty || draftBgDirty) draftKickImages();
  }
  function draftWatch() {
    if (!draftReady || draftRestoring) return;
    const now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (now < draftWatchNext) return;
    draftWatchNext = now + 120;
    draftDetect();
  }
  // 페이지를 숨기거나 닫는 순간 — debounce 를 기다리지 않고 바로 점검·저장한다 (바뀐 게 없으면 쓰지 않는다)
  function draftFlushNow() {
    if (!draftReady || draftRestoring) return;
    draftWatchNext = 0;
    draftDetect();
    if (draftTimer) flushDraft();
  }
  // 복원·딥링크 반영이 끝난 지금 상태를 '기준선'으로 — 그 전 상태 변화로 저장본을 덮어쓰지 않는다
  function draftBaseline() {
    draftPhotoDirty = false; draftBgDirty = false; draftImgQueued = false;
    draftLastPhotoRef = state.photo;
    draftLastBgRef = state.customBg;
    draftLastSig = JSON.stringify(draftStateSnapshot());
    draftWatchNext = 0;
    draftReady = true;
    // 복원이 끝나기 전에 카메라에서 사진을 막 골랐다면 — 기준선에 묻히지 않고 바로 임시저장한다
    if (userPickedPhoto && state.photo) { draftPhotoDirty = true; draftLastPhotoRef = null; draftSchedule(); }
    if (userPickedBg && state.customBg) { draftBgDirty = true; draftLastBgRef = null; draftSchedule(); }
  }

  // ---- 이미지: 1024px JPEG 로 압축해 IndexedDB 에 (localStorage 5MB 한도 회피) ----
  function draftCompressJpeg(img, maxSide, quality) {
    return new Promise(function (resolve) {
      try {
        const w0 = img.naturalWidth || img.width || 0, h0 = img.naturalHeight || img.height || 0;
        if (!w0 || !h0) { resolve(null); return; }
        const k = Math.min(1, maxSide / Math.max(w0, h0));
        const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d');
        x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);   // 투명 PNG 도 안전하게 흰 바탕
        x.drawImage(img, 0, 0, w, h);
        c.toBlob(function (b) { resolve(b || null); }, 'image/jpeg', quality);
      } catch (e) { resolve(null); }
    });
  }
  function draftSaveBlob(key, img, epoch) {
    if (!img) return idbDel(key).catch(function () {});
    return draftCompressJpeg(img, DRAFT_IMG_MAX, DRAFT_IMG_Q).then(function (b) {
      if (epoch !== draftEpoch) return false;   // ↺ 초기화 뒤에는 다시 쓰지 않는다
      if (!b) return idbDel(key).catch(function () {});
      return idbPut(key, b);
    }).catch(function () { /* IndexedDB 차단 — 조용히 건너뜀 */ });
  }
  function draftKickImages() {
    if (!draftReady || draftRestoring) return;
    if (draftImgBusy) { draftImgQueued = true; return; }
    if (!draftPhotoDirty && !draftBgDirty) return;
    draftImgBusy = true; draftImgQueued = false;
    const epoch = draftEpoch;
    const jobs = [];
    if (draftPhotoDirty) { draftPhotoDirty = false; jobs.push(draftSaveBlob('photo', state.photo, epoch)); }
    if (draftBgDirty) { draftBgDirty = false; jobs.push(draftSaveBlob('bg', state.customBg, epoch)); }
    Promise.all(jobs).then(function () {
      draftImgBusy = false;
      if (epoch !== draftEpoch) return;
      if (draftImgQueued || draftPhotoDirty || draftBgDirty) draftKickImages();
    });
  }

  // ---- 복원: 저장본 → 상태 + UI (값은 전부 검증·클램프해 이상한 저장본도 안전하게) ----
  function applyDraftState(s) {
    if (!s || typeof s !== 'object') throw new Error('bad-draft');
    // 2026-12-29 ah: 탭이 7개 카테고리로 바뀜 — 저장된 캐릭터의 새 탭을 우선 (옛 저장본 world:'oddling' + mascot:'hongmi' → 'popular')
    let world = (s.mascot && WORLD_OF[canonChar(s.mascot)]) ? WORLD_OF[canonChar(s.mascot)] : (WORLD_KEYS.indexOf(s.world) >= 0 ? s.world : DEFAULT_TAB);
    const wKeys = worldKeysOf(world);
    const canonMascot = canonChar(s.mascot);
    const mascot = wKeys.indexOf(canonMascot) >= 0 ? canonMascot : wKeys[0];
    state.worldChar = {};
    if (s.worldChar && typeof s.worldChar === 'object') {
      Object.keys(s.worldChar).forEach(function (w) {
        const sc = canonChar(s.worldChar[w]);
        const tw = WORLD_OF[sc] || (WORLD_KEYS.indexOf(w) >= 0 ? w : null);
        if (tw && worldKeysOf(tw).indexOf(sc) >= 0) state.worldChar[tw] = sc;
      });
    }
    state.message = normalizeRibbon(s.message || '');
    state.customBubble = String(s.customBubble == null ? '' : s.customBubble).replace(/[\r\n]+/g, ' ').slice(0, INLINE_LIMITS.bubble.maxlen);
    // 2026-12-29: 예전 자동 기본값 '뽀야(Boya/ポヤ/波雅)'만 빈칸으로 이관 · 사용자가 직접 쓴 state.name 은 그대로 보존
    { const savedName = s.name == null ? '' : normalizeName(s.name);
      state.name = isLegacyDefaultName(savedName) ? '' : savedName; }
    state.photoName = String(s.photoName || '');
    state.theme = THEMES[s.theme] ? s.theme : 'newyear';
    state.customBgOn = false;   // blob 을 불러온 뒤 setCustomBg 로 켠다
    state.photo = null;
    state.isSample = false;
    state.customBg = null; state.customBgUrl = '';
    const tr = s.photoTr || {};
    state.photoTr = { zoom: clamp(draftNum(tr.zoom, 1), 1, 3), tx: draftNum(tr.tx, 0), ty: draftNum(tr.ty, 0) };
    clampPhoto();
    const c = s.char || {};
    const cSteps = clamp(Math.round(draftNum(c.rotSteps, 0)), -CHAR_ROT_STEPS_MAX, CHAR_ROT_STEPS_MAX);
    state.char = {
      scale: clamp(draftNum(c.scale, 1), 0.55, 1.6), flip: c.flip === -1 ? -1 : 1,
      ox: draftNum(c.ox, 0), oy: draftNum(c.oy, 0),
      rotSteps: cSteps, rot: Math.round(cSteps * CHAR_ROT_STEP * 1e6) / 1e6,
    };
    clampChar();
    // 🐾 2026-12-29 ai: 왼쪽 자리 투샷 모드 복원 — 예전 저장본에는 없음(leftMode 없음) → 사진 모드 그대로
    state.leftMode = s.leftMode === 'char' ? 'char' : 'photo';
    { const lc = (s.leftChar && typeof s.leftChar === 'object') ? s.leftChar : {};
      const lSteps = clamp(Math.round(draftNum(lc.rotSteps, 0)), -CHAR_ROT_STEPS_MAX, CHAR_ROT_STEPS_MAX);
      state.leftChar = {
        key: (lc.key && POSES[canonChar(lc.key)]) ? canonChar(lc.key) : LEFT_DEFAULT,   // 20261229aq: 옛 저장본 boya → boya7
        scale: clamp(draftNum(lc.scale, 1), LEFT_SCALE_MIN, LEFT_SCALE_MAX), flip: lc.flip === -1 ? -1 : 1,
        ox: draftNum(lc.ox, 0), oy: draftNum(lc.oy, -LAYOUT_LIFT),
        rotSteps: lSteps, rot: Math.round(lSteps * CHAR_ROT_STEP * 1e6) / 1e6,
      };
      clampLeftChar();
      if (state.leftMode === 'char') ensureLeftCharLoaded(state.leftChar.key);
    }
    state.ribbonScale = clamp(draftNum(s.ribbonScale, 1), INLINE_LIMITS.ribbon.min, INLINE_LIMITS.ribbon.max);
    state.ribbonFont = CUTE_FONTS[s.ribbonFont] ? s.ribbonFont : '';
    state.ribbonShape = resolveRibbonShape(s.ribbonShape);   // 2026-12-29 ag: 새 5종 + 예전 paper/pill/gold/cloud/festive 매핑 폴백
    state.ribbonColor = TEXT_COLORS.indexOf(String(s.ribbonColor || '').toLowerCase()) >= 0 ? String(s.ribbonColor).toLowerCase() : TEXT_COLORS[0];
    // 2026-12-29: 리본 기본 자리 — 새 기본은 하단('bottom')이지만, 예전 임시저장본(ribbonDock 필드 없음)은 하던 자리('top'·윗자리 + 저장된 ribbonOx/Oy) 그대로 보존
    //   · 예전 저장본은 사진 틀·캐릭터 높이도 저장된 값(char.oy·frameOy) 그대로 — legacyLayout = 예전 것 표시
    state.ribbonDock = s.ribbonDock === 'bottom' ? 'bottom' : 'top';
    state.legacyLayout = s.legacyLayout === true || !(s.ribbonDock === 'bottom' || s.ribbonDock === 'top');
    autoLiftFrame = 0; autoLiftChar = 0; autoTagNudge = 0;   // 2026-12-29: 복원된 상태 기준으로 다음 프레임부터 다시 계산
    state.ribbonOx = draftNum(s.ribbonOx, 0); state.ribbonOy = draftNum(s.ribbonOy, 0);
    state.frameScale = Math.round(clamp(draftNum(s.frameScale, 1), FRAME_LIMITS.min, FRAME_LIMITS.max) * 100) / 100;
    const fSteps = clamp(Math.round(draftNum(s.frameRotSteps, 0)), -FRAME_ROT_STEPS_MAX, FRAME_ROT_STEPS_MAX);
    state.frameRotSteps = fSteps;
    state.frameRot = Math.round(fSteps * FRAME_ROT_STEP * 1e6) / 1e6;
    state.frameShape = FRAME_SHAPES.indexOf(s.frameShape) >= 0 ? s.frameShape : 'torn';
    state.frameOx = draftNum(s.frameOx, 0); state.frameOy = draftNum(s.frameOy, 0);
    clampFramePos();
    state.nameScale = clamp(draftNum(s.nameScale, 1), INLINE_LIMITS.name.min, INLINE_LIMITS.name.max);
    state.photoTagOx = draftNum(s.photoTagOx, 0); state.photoTagOy = draftNum(s.photoTagOy, 0);
    state.photoTagFont = CUTE_FONTS[s.photoTagFont] ? s.photoTagFont : '';   // 📷 2026-12-29 ak: 사진 이름표·왼쪽 친구 말풍선 글씨체·글씨 색 복원
    state.photoTagColor = TEXT_COLORS.indexOf(String(s.photoTagColor || '').toLowerCase()) >= 0 ? String(s.photoTagColor).toLowerCase() : TEXT_COLORS[0];
    clampPhotoTag();
    state.bubbleScale = clamp(draftNum(s.bubbleScale, 1), INLINE_LIMITS.bubble.min, INLINE_LIMITS.bubble.max);
    state.bubbleFont = CUTE_FONTS[s.bubbleFont] ? s.bubbleFont : '';
    state.bubbleColor = TEXT_COLORS.indexOf(String(s.bubbleColor || '').toLowerCase()) >= 0 ? String(s.bubbleColor).toLowerCase() : TEXT_COLORS[0];
    state.bubbleOx = draftNum(s.bubbleOx, 0); state.bubbleOy = draftNum(s.bubbleOy, 0);
    state.bubbleShape = resolveBubbleShape(s.bubbleShape);
    state.bubbleRotSteps = clamp(Math.round(draftNum(s.bubbleRotSteps, 0)), -BUBBLE_ROT_STEPS_MAX, BUBBLE_ROT_STEPS_MAX);
    state.photoTagShape = resolveBubbleShape(s.photoTagShape);
    state.photoTagRotSteps = clamp(Math.round(draftNum(s.photoTagRotSteps, 0)), -BUBBLE_ROT_STEPS_MAX, BUBBLE_ROT_STEPS_MAX);
    // ✨ 미니 스티커 복원 — 이상한 저장본도 검증·클램프 (최대 15개 · 아는 kind 만 · 좌표·크기 안전 범위)
    state.stickers = [];
    selectedStickerId = null;
    if (Array.isArray(s.stickers)) {
      for (let i = 0; i < s.stickers.length && state.stickers.length < STICKER_MAX; i++) {
        const it = s.stickers[i];
        if (!it || !STICKER_DEFS[it.kind]) continue;
        const d = STICKER_DEFS[it.kind];
        state.stickers.push({
          id: ++stickerSeq, kind: it.kind,
          x: clamp(draftNum(it.x, STAGE_W / 2), 0, STAGE_W),
          y: clamp(draftNum(it.y, STAGE_H / 2), 0, STAGE_H),
          size: clamp(draftNum(it.size, d.w), d.w * STICKER_SIZE_MIN, d.w * STICKER_SIZE_MAX),
          rot: draftNum(it.rot, d.rot0),
        });
        stickerKindPreload(it.kind);   // 20261230as: 저장본에 들어 있던 양모·캐릭터 스티커도 복원되면 그때 받는다
      }
    }
    const auto = s.auto !== false;
    const wantPose = Math.round(draftNum(s.poseIdx, 0));
    // UI 반영 — 세계 탭 + 캐릭터·포즈 칩 + 배경 점 + 틀 모양 + 뒤집기 버튼
    setWorld(world, mascot);
    state.poseIdx = clamp(wantPose, 0, Math.max(0, (POSES[state.mascot] || [1]).length - 1));
    state.auto = auto;
    // 💃 2026-12-30 at: 저장본이 댄스 동작(로지 dance_1·dance_2)에 고정돼 있으면 그 스프라이트만 복원 때 받는다 (기본 화면은 0건 그대로)
    if (!state.auto && POSES[state.mascot] && POSES[state.mascot][state.poseIdx] && POSES[state.mascot][state.poseIdx].lazy) ensureLazyPosesLoaded(state.mascot);
    syncPoseChips();
    setTheme(state.theme);
    document.querySelectorAll('.shape-btn').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-shape') === state.frameShape ? 'true' : 'false');
    });
    const flipBtn = document.getElementById('char-flip');
    if (flipBtn) flipBtn.setAttribute('aria-pressed', state.char.flip === -1 ? 'true' : 'false');
    if (state.ribbonFont && CUTE_FONTS[state.ribbonFont]) loadCuteFont(state.ribbonFont);
    if (state.bubbleFont && CUTE_FONTS[state.bubbleFont]) loadCuteFont(state.bubbleFont);
    if (state.photoTagFont && CUTE_FONTS[state.photoTagFont]) loadCuteFont(state.photoTagFont);
    syncBgDotUI();
    syncStickerUI();
    syncLeftModeUI();
    dirty = true;
    return { bgOn: !!s.customBgOn };
  }
  function restoreDraftFromStorage() {
    return new Promise(function (resolve) {
      let rec = null;
      try {
        const raw = localStorage.getItem(DRAFT_LS_KEY);
        if (!raw) { resolve(false); return; }
        rec = JSON.parse(raw);
      } catch (e) { rec = null; }
      if (!rec || typeof rec !== 'object' || !rec.state || typeof rec.state !== 'object') { resolve(false); return; }
      // 이미 카메라에서 사진·배경을 고른 뒤라면 — 복원이 새 사진을 지우거나 덮어쓰지 않게 건너뛴다
      if (userPickedPhoto || userPickedBg) { resolve(false); return; }
      draftRestoring = true;
      const epoch = draftEpoch;
      let meta;
      try { meta = applyDraftState(rec.state); }
      catch (e) {
        console.warn('[card] 임시저장 복원 실패 — 기본 화면으로 시작:', e && e.message);
        draftRestoring = false; resolve(false); return;
      }
      const jobs = [];
      if (rec.hasPhoto) {
        jobs.push(idbGet('photo').then(blobToImage).then(function (r) {
          if (!r) return;
          try { URL.revokeObjectURL(r.url); } catch (e) { /* noop */ }
          if (epoch !== draftEpoch) return;
          if (userPickedPhoto) return;   // 카메라에서 막 고른 사진이 있으면 늦게 끝난 복원이 덮어쓰지 않는다
          state.photo = r.img;
          state.isSample = false;
          dirty = true;
        }).catch(function () { /* IndexedDB 차단 — 사진 없이 계속 */ }));
      }
      if (rec.hasBg) {
        jobs.push(idbGet('bg').then(blobToImage).then(function (r) {
          if (!r) return;
          if (epoch !== draftEpoch || userPickedBg) { try { URL.revokeObjectURL(r.url); } catch (e) { /* noop */ } return; }
          if (meta.bgOn) setCustomBg(r.img, r.url);
          else { state.customBg = r.img; state.customBgUrl = r.url; state.customBgOn = false; syncBgDotUI(); }
          dirty = true;
        }).catch(function () { /* IndexedDB 차단 — 배경 없이 계속 */ }));
      }
      Promise.all(jobs).then(function () {
        if (epoch === draftEpoch) clampPhoto();
        draftRestoring = false;
        resolve(true);
      });
    });
  }

  // ---- ↺ 처음으로 (초기화) — 저장본 삭제 후 로지 + 2027 새해 해돋이 + 빈 사진 칸 ----
  function onResetClick() {
    let ok = false;
    try { ok = window.confirm(t('resetConfirm')); } catch (e) { ok = false; }
    if (!ok) return;
    resetCard(true);
  }
  function resetCard(showMsg) {
    if (videoInfo.active) return;   // 영상 녹화 중에는 초기화 잠금
    draftEpoch++;
    if (draftTimer) { clearTimeout(draftTimer); draftTimer = 0; }
    draftReady = false;
    draftRestoring = true;
    draftPhotoDirty = false; draftBgDirty = false; draftImgQueued = false;
    userPickedPhoto = false; userPickedBg = false;
    // 1) 저장본 삭제 (localStorage + IndexedDB)
    try { localStorage.removeItem(DRAFT_LS_KEY); } catch (e) { /* noop */ }
    try { idbClear().catch(function () {}); } catch (e) { /* noop */ }
    // 2) 열려 있던 편집 닫기
    if (inline) closeInline(true);
    closeFrameBar();
    closeCharBar();
    closeLeftBar();
    closeLeftChoice();
    closeLeftPicker();
    if (stickersOpen) closeStickerDrawer();
    openLangMenu(false);
    // 3) 내 배경 objectURL 해제
    if (state.customBgUrl) { try { URL.revokeObjectURL(state.customBgUrl); } catch (e) { /* noop */ } }
    // 4) 기본 상태
    state.worldChar = {};
    state.world = 'popular';
    state.mascot = 'hongmi';
    state.theme = 'newyear';
    state.customBg = null; state.customBgUrl = ''; state.customBgOn = false;
    state.name = '';   // 2026-12-29: 기본 이름표 없음 — 이름표는 사용자가 직접 쓸 때만
    state.message = '';
    state.customBubble = '';
    state.photo = null; state.photoName = ''; state.isSample = false;
    state.photoTr = { zoom: 1, tx: 0, ty: 0 };
    state.char = { scale: 1, flip: 1, ox: 0, oy: -LAYOUT_LIFT, rot: 0, rotSteps: 0 };
    state.leftMode = 'photo';
    state.leftChar = { key: LEFT_DEFAULT, scale: 1, flip: 1, ox: 0, oy: -LAYOUT_LIFT, rot: 0, rotSteps: 0 };   // 🐾 2026-12-29 ai: 투샷 모드 초기화
    state.legacyLayout = false;
    state.ribbonScale = 1.0; state.ribbonFont = ''; state.ribbonShape = 'none'; state.ribbonColor = '#ffffff'; state.ribbonDock = 'bottom'; state.ribbonOx = 0; state.ribbonOy = 0;
    state.frameScale = 1.0; state.frameRot = 0; state.frameRotSteps = 0; state.frameShape = 'torn'; state.frameOx = 0; state.frameOy = -LAYOUT_LIFT;
    state.nameScale = 1.0;
    state.photoTagOx = 0; state.photoTagOy = 0;
    state.photoTagFont = ''; state.photoTagColor = '#4a2c1c';   // 📷 2026-12-29 ak: 사진 이름표·왼쪽 친구 말풍선 글씨체·글씨 색 초기화
    autoLiftFrame = 0; autoLiftChar = 0; autoTagNudge = 0;   // 2026-12-29: 다줄 리본 자동 lift 초기화 (다음 프레임에 새 상태로 다시 계산)
    state.bubbleScale = 1.0; state.bubbleFont = ''; state.bubbleColor = '#4a2c1c'; state.bubbleOx = 0; state.bubbleOy = 0;
    state.bubbleShape = 'round'; state.bubbleRotSteps = 0; state.photoTagShape = 'round'; state.photoTagRotSteps = 0;   // 🗨️ 말풍선 모양·회전 기본값
    state.stickers = []; selectedStickerId = null;   // ✨ 미니 스티커도 깨끗이 비운다
    state.auto = true; state.poseIdx = 0;
    // 5) UI 되돌리기 (로지 · 새해 · 사진 틀 찢은 종이 · 빈 사진 칸)
    setWorld('popular', 'hongmi');
    state.poseIdx = 0; state.auto = true; syncPoseChips();
    setTheme('newyear');
    document.querySelectorAll('.shape-btn').forEach(function (el) {
      el.setAttribute('aria-checked', el.getAttribute('data-shape') === 'torn' ? 'true' : 'false');
    });
    const flipBtn = document.getElementById('char-flip');
    if (flipBtn) flipBtn.setAttribute('aria-pressed', 'false');
    syncBgDotUI();
    syncStickerUI();
    syncLeftModeUI();
    const shareBtn = document.getElementById('btn-share');
    if (shareBtn) shareBtn.hidden = true;
    setStatus(showMsg ? t('resetDone') : '');
    dirty = true;
    draftRestoring = false;
    draftBaseline();   // 저장본 없는 깨끗한 기본 상태를 기준선으로 (바로 다시 저장하지 않는다)
  }

  // ============================================================
  // 10. 시작
  // ============================================================
  function init() {
    stage.canvas = document.getElementById('stage');
    stage.ctx = stage.canvas.getContext('2d');
    bindUI();
    bindStage();
    bindZoomGuards();
    bindInline();
    bindFrameBar();
    bindCharBar();
    bindLeftBar();
    bindLeftChoice();
    bindLeftPicker();
    bindStickerDrawer();
    initStickerPreviews();
    bindPhotoModal();
    bindLangUI();
    bindA2hs();
    bindKakaoSave();
    bindFirefoxSave();
    kakaoInit();   // 카카오 JS SDK 가 이미 로드됐으면 바로 초기화(아니면 클릭·onload 때 재시도)
    renderMascotChips(state.world);   // 친구들 탭 = 기존 6마리 + 🦕 아기 공룡 5종 (정적 HTML 6개를 세계 목록으로 다시 그린다)
    // 🌍 ?lang=ko|en|es|ja|zh URL 파라미터가 localStorage 보다 최우선 — 공유 링크로 받은 사람도 같은 언어로 첫 화면
    const qLang = langFromQuery();
    applyLang(qLang || loadSavedLang(), !!qLang);
    // 2026-12-29: 기본 이름표 제거 — 첫 진입 state.name 은 빈칸('')이라 사진을 올려도 '보슬이' 이름표가 따라오지 않는다.
    //   · 사진을 올리면 사진 왼쪽 아래에 얇은 점선 '이름' 자리(미리보기 전용)가 뜨고, 톡! 누르면 그 자리 인라인 편집(최대 4줄·60자)으로 직접 쓸 수 있다.
    //   · 이름을 쓰지 않으면 저장 사진·영상에는 이름표 배경이 아예 그려지지 않는다.
    if (!state.name) state.name = t('nameDefault').slice(0, 10);
    // 채워진 리본·메시지의 시작값은 빈 상태(테마 기본 인사) — 리본은 카드 위 리본을 톡! 편집
    buildPoseChips();
    resizeStage();
    syncStripHint();

    preload().then(function () {
      // 💾 자동 임시저장 복원 — 그냥 /card/ 로 열면 저장본을 100% 그대로 되돌린다 (실패해도 조용히 기본 화면)
      return restoreDraftFromStorage().catch(function () { draftRestoring = false; return false; });
    }).then(function () {
      // 첫 진입 기본값 = 빈 안내 액자(사진 없음) — 보슬이 샘플 사진은 넣지 않는다. 빈 액자를 탭하면 사진 업로드(#photo-input)가 열린다.
      resizeStage();
      syncStripHint();
      t0 = performance.now(); tickBase = 0; lastTick = -1; dirty = true;   // ↺ 초기화 — 다음 프레임은 정지 tick(0)으로 한 장 그린다
      requestAnimationFrame(loop);
      // ?world=bbik&char=jinsang 딥링크 — 그 세계 스프라이트를 불러온 뒤 첫 프레임을 확정한다 (딥링크의 세계·캐릭터가 저장본보다 우선)
      // ⚡ 20261230ay: ?from=easy&char=…&bg=…&to=…&msg=… — /card/easy/ [✏️ 꾸미기] 가 넘긴 카드(캐릭터·배경·이름표·리본 문구)를 그대로 복원
      applyUrlSelection().then(function () { return applyEasyQuery(); }).then(function () {
        resizeStage();
        syncStripHint();
        requestAnimationFrame(function () {
          const m = renderScene(stage.ctx, stage.canvas, curTick());
          if (m) lastMascot = m;
          draftBaseline();   // 복원·딥링크 반영 뒤 상태를 기준선으로 — 딥링크 진입이 저장본을 덮어쓰지 않는다
          window.__unifiedReady = true;
          // 20261229aq: 기본 왼쪽 친구(금복이) 스프라이트는 첫 화면이 그려진 뒤 유휴 시간에 미리 받아 둔다 — 처음 🐾 친구를 눌러도 0ms 표시
          const warmLeftDefault = function () { try { if (state.leftMode !== 'char') ensureLeftCharLoaded(LEFT_DEFAULT); } catch (e) { /* noop */ } };
          if (typeof requestIdleCallback === 'function') requestIdleCallback(warmLeftDefault, { timeout: 2500 }); else setTimeout(warmLeftDefault, 1200);
        });
      });
    });

    // 탭을 숨기거나 닫는 순간 debounce 중인 저장을 바로 비운다 (모바일에서 앱을 내려도 저장 유지)
    window.addEventListener('pagehide', draftFlushNow);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') draftFlushNow(); });

    window.addEventListener('resize', function () { resizeStage(); positionInline(); positionFrameBar(); positionCharBar(); positionLeftBar(); positionLeftChoice(); positionLeftPicker(); positionStickerDrawer(); });
    if (window.ResizeObserver) new ResizeObserver(function () { resizeStage(); positionInline(); positionFrameBar(); positionCharBar(); positionLeftBar(); positionLeftChoice(); positionLeftPicker(); positionStickerDrawer(); }).observe(stage.canvas);
    if (window.visualViewport) {
      // 폰 키보드가 올라올 때 visualViewport 가 줄어든다 — 편집 바를 키보드 바로 위에 다시 붙이고(흔들림·가림 0) 페이지가 밀렸으면 맨 위로
      window.visualViewport.addEventListener('resize', function () {
        positionInline(); positionFrameBar();
        if (inline && useDockEditBar() && window.scrollY) { try { window.scrollTo(0, 0); } catch (e) { /* noop */ } }
      });
      window.visualViewport.addEventListener('scroll', function () {
        if (!inline || !useDockEditBar()) return;
        if (window.scrollY) { try { window.scrollTo(0, 0); } catch (e) { /* noop */ } }
        positionInline();
      });
    }
  }

  // 📌 전체 페이지 확대 방지 (2026-12-29) — 빠른 탭·두 손가락으로 웹페이지가 확 커지는 현상 차단
  //   · viewport maximum-scale=1·user-scalable=no + CSS touch-action:manipulation + 여기 dblclick/gesture 기본 동작 차단
  //   · #stage 캔버스 안의 두 손가락 핀치(사진 확대·스티커 크기)·두 번 탭 리셋은 그대로 동작 (여기서 block 안 함)
  function bindZoomGuards() {
    document.addEventListener('dblclick', function (e) {
      if (e.target && e.target.id === 'stage') return;   // 캔버스 두 번 탭 = 사진/캐릭터 리셋 (bindStage 가 처리)
      e.preventDefault();
    }, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
      document.addEventListener(ev, function (e) { e.preventDefault(); }, { passive: false });
    });
  }

  // ============================================================
  // 11. 📲 홈 화면에 추가 (20261230ar · 0원 · 0 외부 요청)
  //   · 맨 아래 작은 알약 + 1줄 팁 — 이미 홈 화면 앱(standalone)으로 열면 자동 숨김
  //   · Android Chrome: beforeinstallprompt 를 잡아 두었다가, 탭 한 번에 네이티브 설치창
  //   · iOS Safari · 카톡 인앱 · 기타 브라우저: 3단계 미니 안내 팝업
  // ============================================================
  let a2hsDeferred = null;
  let a2hsPrompting = false;
  let a2hsInstalled = false;
  let a2hsSheetOpen = false;

  function a2hsIsStandalone() {
    try {
      if (window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches || window.matchMedia('(display-mode: fullscreen)').matches)) return true;
    } catch (e) { /* 무시 */ }
    return window.navigator.standalone === true;   // iOS Safari 홈 화면 앱
  }
  function a2hsIsIOS() {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return true;
    return /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;   // iPadOS 13+ 데스크톱 UA
  }
  function a2hsPlatform() {
    const ua = navigator.userAgent || '';
    if (/KAKAOTALK/i.test(ua)) return 'kakao';
    if (a2hsIsIOS()) return 'ios';
    return 'other';
  }
  function a2hsStepBase() {
    const p = a2hsPlatform();
    return p === 'ios' ? 'a2hsIos' : (p === 'kakao' ? 'a2hsKakao' : 'a2hsGen');
  }
  function refreshA2hsSheet() {
    if (!a2hsSheetOpen) return;
    const base = a2hsStepBase();
    for (let i = 1; i <= 3; i++) {
      const el = document.getElementById('a2hs-s' + i);
      if (el) el.textContent = t(base + i);
    }
    // 20261230ar: '앱 검사 권장됨'(Google Play 프로텍트) 안심 한 줄 — Android 에서만 (iOS·데스크톱은 숨김)
    const safe = document.getElementById('a2hs-safe');
    if (safe) safe.hidden = !/Android/i.test(navigator.userAgent || '');
  }
  function syncA2hsBar() {
    const bar = document.getElementById('a2hs-btn');
    if (!bar) return;
    bar.hidden = a2hsInstalled || a2hsIsStandalone();
  }
  function openA2hsSheet() {
    const sheet = document.getElementById('a2hs-sheet');
    if (!sheet) return;
    const icon = document.getElementById('a2hs-icon');
    if (icon && !icon.getAttribute('src')) {
      const ds = icon.getAttribute('data-src');
      if (ds) icon.setAttribute('src', ds);   // 팝업을 열 때만 아이콘을 받는다 (첫 로딩 0KB)
    }
    a2hsSheetOpen = true;
    refreshA2hsSheet();
    sheet.hidden = false;
    const ok = document.getElementById('a2hs-ok');
    if (ok) { try { ok.focus(); } catch (e) { /* 무시 */ } }
  }
  function closeA2hsSheet() {
    const sheet = document.getElementById('a2hs-sheet');
    if (!sheet || !a2hsSheetOpen) return;
    a2hsSheetOpen = false;
    sheet.hidden = true;
  }
  function onA2hsClick() {
    if (a2hsDeferred && !a2hsPrompting) {
      const ev = a2hsDeferred;
      a2hsDeferred = null;   // prompt() 는 한 번만 — 그 다음 탭은 안내 팝업으로
      a2hsPrompting = true;
      try {
        const p = ev.prompt();
        const done = function (choice) {
          a2hsPrompting = false;
          if (choice && choice.outcome === 'accepted') { a2hsInstalled = true; syncA2hsBar(); }
        };
        const uc = ev.userChoice;
        if (uc && typeof uc.then === 'function') uc.then(done).catch(function () { a2hsPrompting = false; });
        else if (p && typeof p.then === 'function') p.then(done).catch(function () { a2hsPrompting = false; });
        else a2hsPrompting = false;
      } catch (e) { a2hsPrompting = false; openA2hsSheet(); }
      return;
    }
    openA2hsSheet();
  }
  // Android Chrome — 설치 가능해지는 순간 이벤트를 붙잡아 둔다 (탭 한 번에 네이티브 설치창)
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    a2hsDeferred = e;
  });
  window.addEventListener('appinstalled', function () {
    a2hsInstalled = true; a2hsDeferred = null; closeA2hsSheet(); syncA2hsBar();
  });

  function bindA2hs() {
    const btn = document.getElementById('a2hs-btn');
    if (btn) btn.addEventListener('click', onA2hsClick);
    const sheet = document.getElementById('a2hs-sheet');
    if (sheet) sheet.addEventListener('click', function (e) { if (e.target === sheet) closeA2hsSheet(); });
    const x = document.getElementById('a2hs-x');
    if (x) x.addEventListener('click', closeA2hsSheet);
    const ok = document.getElementById('a2hs-ok');
    if (ok) ok.addEventListener('click', closeA2hsSheet);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && a2hsSheetOpen) closeA2hsSheet(); });
    try {
      const mq = window.matchMedia('(display-mode: standalone)');
      if (mq && mq.addEventListener) mq.addEventListener('change', syncA2hsBar);
      else if (mq && mq.addListener) mq.addListener(syncA2hsBar);
    } catch (e) { /* 무시 */ }
    syncA2hsBar();
  }

  // 테스트·검증용 읽기 전용 훅 (상태·캔버스 해시만 노출)
  window.__unifiedDebug = {
    get ready() { return window.__unifiedReady === true; },
    get env() { return { inApp: isInAppBrowser(), mobile: isMobileDevice(), mobileShare: isMobileShareDevice() }; },
    get kakaoCard() { return Object.assign({}, kakaoCardInfo); },
    get fps() { return FPS; },
    get tick() { return curTick(); },
    // 20261231bw: 편집 캔버스 정지/까딱/영상 저장 중 연속 움직임 검증용
    get motion() {
      const pt = previewTick();
      return { previewTick: pt, restTick: PREVIEW_REST_TICK, wiggle: wiggle.active, wiggleKind: wiggle.kind, wiggleFrame: wiggle.frame,
        wiggleFrames: WIGGLE_FRAMES, recording: !!videoInfo.active, animate: !!videoInfo.active || wiggle.active, realTick: curTick() };
    },
    get lang() { return lang; },
    get a2hs() {
      const bar = document.getElementById('a2hs-btn');
      return { barShown: !!(bar && !bar.hidden), sheetOpen: a2hsSheetOpen, platform: a2hsPlatform(), deferred: !!a2hsDeferred, installed: a2hsInstalled, standalone: a2hsIsStandalone() };
    },
    get kakaosave() {
      const sheet = document.getElementById('kakaosave-sheet');
      const st = document.getElementById('kakaosave-status');
      const go = document.getElementById('kakaosave-go');
      const u = kakaosaveUrls();
      return { androidKakao: isAndroidKakaoInApp(), sheetOpen: ksSheetOpen, sheetVisible: !!(sheet && !sheet.hidden),
        title: t('kakaosaveTitle'), sub: t('kakaosaveSub'), note: t('kakaosaveNote'),
        goLabel: go ? go.textContent : '', intent: u.intent, fallback: u.fallback, target: u.target,
        lastNav: ksLastNav, statusVisible: !!(st && !st.hidden), status: st ? st.textContent : '' };
    },
    get ffsave() {
      const sheet = document.getElementById('ffsave-sheet');
      const alt = document.getElementById('ffsave-alt');
      const photo = document.getElementById('ffsave-photo');
      const u = kakaosaveUrls();
      return { firefox: isGeckoFirefox(), sheetOpen: ffSheetOpen, sheetVisible: !!(sheet && !sheet.hidden),
        title: t('ffTitle'), sub: t('ffSub'), photoLabel: photo ? photo.textContent : '', altLabel: alt ? alt.textContent : '',
        altMode: alt ? (alt.getAttribute('data-mode') || '') : '', intent: u.intent, target: u.target,
        copied: !!(alt && alt.classList.contains('is-copied')) };
    },
    get world() { return state.world; },
    get worlds() {
      return WORLD_KEYS.map(function (w) {
        const W = WORLDS[w];
        return { key: w, label: t('world_' + w), on: state.world === w,
          chars: worldKeysOf(w), loaded: !(W && W.order) || !!worldLoaded[w] };
      });
    },
    get dinoLoaded() { return Object.assign({}, dinoLoaded); },
    get dinoKeys() { return Object.keys(DINO); },
    get luckyLoaded() { return Object.assign({}, luckyLoaded); },
    get luckyPoses() { return { bokdwaji: POSES.bokdwaji, geumbok: POSES.geumbok, tiger: POSES.tiger, panda: POSES.panda }; },
    get pose() { return lastMascot ? lastMascot.pose.code : null; },
    get poseLabel() { return lastMascot ? labelOf(lastMascot.pose) : null; },
    get poseSay() { return lastMascot ? sayOf(lastMascot.pose) : null; },
    get dialogue() {
      const out = [];
      Object.keys(POSES).forEach(function (k) { POSES[k].forEach(function (p) { out.push({ who: k, code: p.code, say: sayOf(p) }); }); });
      Object.keys(THEMES).forEach(function (tk) { out.push({ theme: tk, say: themeMsg(tk), name: themeName(tk) }); });
      return out;
    },
    get state() {
      const rt = ribbonText();
      return {
        mascot: state.mascot, world: state.world, theme: state.theme, name: state.name, message: state.message,
        customBg: state.customBgOn, customBgW: state.customBg ? state.customBg.naturalWidth : 0, customBgH: state.customBg ? state.customBg.naturalHeight : 0,
        ribbonText: rt, hasRibbon: rt !== '',
        customBubble: state.customBubble, bubbleText: lastBubble ? lastBubble.text : null,
        ribbonScale: state.ribbonScale, frameScale: state.frameScale, nameScale: state.nameScale, bubbleScale: state.bubbleScale,
        ribbonFont: state.ribbonFont, bubbleFont: state.bubbleFont,
        ribbonShape: state.ribbonShape, ribbonColor: state.ribbonColor, bubbleColor: state.bubbleColor,
        frameOx: state.frameOx, frameOy: state.frameOy,
        frameRot: state.frameRot, frameShape: state.frameShape,
        ribbonOx: state.ribbonOx, ribbonOy: state.ribbonOy, ribbonLines: lastRibbon ? lastRibbon.lines : 0,
        autoLiftFrame: autoLiftFrameNow(), autoLiftChar: autoLiftCharNow(), autoTagNudge: autoTagNudgeNow(), photoTagOx: state.photoTagOx, photoTagOy: state.photoTagOy,
        bubbleOx: state.bubbleOx, bubbleOy: state.bubbleOy,
        bubbleShape: state.bubbleShape, bubbleRotSteps: state.bubbleRotSteps || 0,
        photoTagShape: state.photoTagShape, photoTagRotSteps: state.photoTagRotSteps || 0,
        photoTagFont: state.photoTagFont, photoTagColor: state.photoTagColor,
        hasPhoto: !!state.photo, isSample: state.isSample, photoName: state.photoName,
        photoW: state.photo ? (state.photo.naturalWidth || state.photo.width || 0) : 0, photoH: state.photo ? (state.photo.naturalHeight || state.photo.height || 0) : 0,
        auto: state.auto, poseIdx: state.poseIdx,
        flip: state.char.flip, charScale: state.char.scale, charOx: state.char.ox, charOy: state.char.oy, charRot: state.char.rot, charRotSteps: state.char.rotSteps,
        leftMode: state.leftMode, leftKey: state.leftChar.key, leftScale: state.leftChar.scale, leftFlip: state.leftChar.flip,
        leftOx: state.leftChar.ox, leftOy: state.leftChar.oy, leftRot: state.leftChar.rot || 0, leftRotSteps: state.leftChar.rotSteps || 0,
        frameRotSteps: state.frameRotSteps,
        photoZoom: state.photoTr.zoom, photoTx: state.photoTr.tx, photoTy: state.photoTr.ty,
        recordingLock: !!(state.rec && state.rec.active), musicOn: state.musicOn,
        audioState: ac ? ac.state : 'none',
      };
    },
    get recording() {
      return {
        active: videoInfo.active, elapsedMs: videoInfo.elapsed, progress: videoInfo.progress,
        count: videoInfo.count, lastBlobSize: videoInfo.lastBlobSize, lastMime: videoInfo.lastMime,
        lastExt: videoInfo.lastExt, lastEngine: videoInfo.lastEngine,
        lastFileName: videoInfo.lastFileName, lastDurationMs: videoInfo.lastDurationMs,
        latestMime: videoInfo.mime, mode: videoInfo.mode, engine: videoInfo.engine, supported: pickVideoMime(),
        mp4RecMime: pickMp4RecordMime(), webmMime: pickWebmMime(),
        webCodecs: wcCaps.checked ? (wcCaps.result ? { width: wcCaps.result.width, height: wcCaps.result.height,
          video: wcCaps.result.video.codec, audio: wcCaps.result.audio.codec, sampleRate: wcCaps.result.sampleRate } : null) : 'unchecked',
        aacProbe: aacProbe.checked ? aacProbe.ok : 'unchecked',
      };
    },
    detectVideo: detectWebCodecsMp4,
    get png() { return Object.assign({}, pngInfo); },
    get gif() {
      const b = document.getElementById('btn-gif-kakao');
      return Object.assign({}, gifInfo, { btnVisible: !!(b && !b.hidden), btnDisabled: !!(b && b.disabled), btnLabel: b ? b.textContent : '' });
    },
    buildGif: buildCardGif,
    get photoModal() {
      const els = photoModalEls();
      const open = photoModalOpen();
      const img = els.img;
      const out = { open: open, inApp: photoModalState.inApp, autoDownload: photoModalState.autoDownload, fileName: photoModalState.fileName,
        shareVisible: !!(els.share && !els.share.hidden), shareBlob: !!photoModalState.shareBlob, shareLabel: els.share ? els.share.textContent : '',
        shareBtnInModalHtml: !!els.share,
        kakaoLabel: els.kakao ? els.kakao.textContent : '', kakaoDisabled: !!(els.kakao && els.kakao.disabled), kakaoBusy: kakaoCardBusy };
      if (!open || !els.modal) return out;
      const r = els.modal.getBoundingClientRect();
      const ir = img ? img.getBoundingClientRect() : null;
      return Object.assign(out, {
        guide: els.guide ? els.guide.textContent : '',
        closeLabel: els.close ? els.close.textContent : '',
        status: els.status ? els.status.textContent : '',
        srcPrefix: img && img.getAttribute('src') ? img.getAttribute('src').slice(0, 22) : '',
        srcLen: img && img.getAttribute('src') ? img.getAttribute('src').length : 0,
        shareBtnInModal: !!document.getElementById('photo-modal-share'),
        imgNatural: img ? { w: img.naturalWidth, h: img.naturalHeight } : null,
        imgRect: ir ? { x: Math.round(ir.left), y: Math.round(ir.top), w: Math.round(ir.width), h: Math.round(ir.height) } : null,
        modalRect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight,
      });
    },
    get share() {
      const b = document.getElementById('btn-share');
      return { ready: !!(shareState.blob && shareState.blob.size), name: shareState.name, type: shareState.type,
        size: shareState.blob ? shareState.blob.size : 0,
        kind: shareState.kind, visible: !!(b && !b.hidden), label: b ? b.textContent.trim() : '', url: SHARE_URL };
    },
    get stamp() { return lastStamp ? Object.assign({}, lastStamp) : null; },
    get fonts() { return { list: Object.keys(CUTE_FONTS), loaded: Object.assign({}, fontFacesLoaded), ribbonFont: state.ribbonFont, bubbleFont: state.bubbleFont, photoTagFont: state.photoTagFont }; },
    get cutouts() { return { keys: Object.keys(CUTOUTS), loaded: Object.assign({}, cutLoaded), bbox: { kinto: POSES.kinto[0].bbox, tori: POSES.tori[0].bbox, tiko: POSES.tiko[0].bbox, maltese: POSES.maltese[0].bbox, panda: POSES.panda[0].bbox, tiger: POSES.tiger[0].bbox, penguin: POSES.penguin[0].bbox, otter: POSES.otter[0].bbox, capybara: POSES.capybara[0].bbox, quokka: POSES.quokka[0].bbox, fennec: POSES.fennec[0].bbox } }; },
    get bubble() { return lastBubble ? Object.assign({}, lastBubble) : null; },
    get bubbleCands() { return lastBubbleCands; },
    get ribbon() { return lastRibbon ? Object.assign({}, lastRibbon) : null; },
    get nameTag() { return null; },   // 20261229ao: 오른쪽 캐릭터 하단 이름표 삭제 — 호환용(null)
    get photoTag() { return lastPhotoTag ? Object.assign({}, lastPhotoTag) : null; },
    get stickers() {
      const drawer = document.getElementById('sticker-drawer');
      const toggle = document.getElementById('sticker-toggle');
      const dr = drawer ? drawer.getBoundingClientRect() : null;
      const tg = toggle ? toggle.getBoundingClientRect() : null;
      return {
        open: stickersOpen, selected: selectedStickerId, max: STICKER_MAX,
        kinds: STICKER_IDS.slice(),
        tab: stickerTab,
        tabs: Array.from(document.querySelectorAll('.sticker-tab')).map(function (b) { return { k: b.getAttribute('data-stab'), label: b.textContent, on: b.getAttribute('aria-selected') }; }),
        cats: { basic: STICKER_CATS.basic.length, winter: STICKER_CATS.winter.length, sports: STICKER_CATS.sports.length, chars: STICKER_CATS.chars.length },
        built: Object.assign({}, stickerPaneBuilt),
        panes: STICKER_TABS.map(function (k) { const p = document.getElementById(stickerPaneId(k)); return { k: k, hidden: p ? p.hidden : null, n: p ? p.querySelectorAll('.sticker-chip').length : 0 }; }),
        imgLoaded: Object.keys(stickerImgs).filter(function (u) { return stickerImgs[u].ok; }).length,
        imgTotal: Object.keys(stickerImgs).length,
        pending: stickersPending(),
        scroll: (function () { const sc = document.getElementById('sticker-scroll'); return sc ? { top: Math.round(sc.scrollTop), clientH: sc.clientHeight, scrollH: sc.scrollHeight, canScroll: sc.scrollHeight > sc.clientHeight + 1, atEnd: sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 1 } : null; })(),
        list: state.stickers.map(function (s) {
          const d = STICKER_DEFS[s.kind] || { w: 100, h: 100 };
          return { id: s.id, kind: s.kind, cat: d.cat || 'basic', type: d.type || null, x: Math.round(s.x * 10) / 10, y: Math.round(s.y * 10) / 10, size: Math.round(s.size * 10) / 10, rot: Math.round((s.rot || 0) * 1000) / 1000, w: Math.round(s.size), h: Math.round(s.size * (d.h / d.w)) };
        }),
        drawer: dr && !drawer.hidden ? { x: Math.round(dr.left), y: Math.round(dr.top), w: Math.round(dr.width), h: Math.round(dr.height) } : null,
        toggle: tg ? { x: Math.round(tg.left), y: Math.round(tg.top), w: Math.round(tg.width), h: Math.round(tg.height), pressed: toggle.getAttribute('aria-pressed') } : null,
        countText: (document.getElementById('sticker-count') || {}).textContent || '',
        hintText: (document.getElementById('sticker-hint') || {}).textContent || '',
        hintHidden: (function () { const h = document.getElementById('sticker-hint'); return h ? !!h.hidden : false; })(),
        chipsDisabled: Array.from(document.querySelectorAll('.sticker-chip')).filter(function (b) { return b.disabled; }).length,
        ctrlsDisabled: Array.from(document.querySelectorAll('#sticker-ctrls button')).filter(function (b) { return b.disabled; }).length,
      };
    },
    stickerPreview(kind, px) {
      const c = document.createElement('canvas'); c.width = c.height = px || 240;
      const x = c.getContext('2d'); const d = STICKER_DEFS[kind];
      if (d) {
        if (STICKER_ART[kind]) {
          const boxH = d.h / d.w * 100;
          const k = Math.min(c.width * 0.84 / 100, c.height * 0.84 / boxH);
          x.save(); x.translate(c.width / 2, c.height / 2); x.scale(k, k); STICKER_ART[kind](x, 0); x.restore();
        } else {
          // 20261230as: 이미지 스티커(겨울·스포츠 · 20261231bx 캐릭터) 미리보기 — 아직 안 받은 탭이면 빈 판
          const im = stickerImgGet(d.img);
          if (im) { const k = Math.min(c.width, c.height) * 0.84; x.drawImage(im, (c.width - k) / 2, (c.height - k) / 2, k, k); }
        }
      }
      return c.toDataURL('image/png');
    },
    get draft() {
      let rec = null;
      try { rec = JSON.parse(localStorage.getItem(DRAFT_LS_KEY) || 'null'); } catch (e) { rec = null; }
      return { ready: draftReady, restoring: draftRestoring, busy: draftImgBusy, pending: !!draftTimer,
        hasDraft: !!rec, hasPhoto: !!(rec && rec.hasPhoto), hasBg: !!(rec && rec.hasBg),
        savedAt: rec ? rec.savedAt : 0, saved: rec ? rec.state : null };
    },
    get themes() {
      return Object.keys(THEMES).map(function (k) {
        return { key: k, name: themeName(k), greeting: themeMsg(k), bare: themeMsgBare(k),
          procedural: THEMES[k].procedural || null, hasBgImage: !!THEMES[k].bg, melody: THEMES[k].melody };
      });
    },
    get nameSticker() { return null; },   // 20261229ao: 오른쪽 캐릭터 하단 이름표 삭제 — 호환용(null)
    get frameBar() {
      const els = frameBarEls();
      const open = !!(els.bar && !els.bar.hidden);
      const base = { open: open, scale: state.frameScale, min: FRAME_LIMITS.min, max: FRAME_LIMITS.max, step: FRAME_LIMITS.step,
        rot: state.frameRot, rotStep: FRAME_ROT_STEP, shape: state.frameShape,
        ox: Math.round(state.frameOx * 10) / 10, oy: Math.round(state.frameOy * 10) / 10,
        cx: Math.round((FRAME_GEO.cx + state.frameOx) * 10) / 10, cy: Math.round((FRAME_GEO.cy + state.frameOy - autoLiftFrameNow()) * 10) / 10,
        size: Math.round(FRAME_GEO.size * state.frameScale) };
      if (!open) return base;
      const r = els.bar.getBoundingClientRect(), s = stage.canvas.getBoundingClientRect();
      return Object.assign(base, { rect: { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top), w: Math.round(r.width), h: Math.round(r.height) } });
    },
    get charBar() {
      const els = charBarEls();
      const open = charBarOpen();
      const base = { open: open, scale: state.char.scale, rot: state.char.rot, rotSteps: state.char.rotSteps || 0, flip: state.char.flip };
      if (!open || !els.bar) return base;
      const r = els.bar.getBoundingClientRect(), s = stage.canvas.getBoundingClientRect();
      return Object.assign(base, { rect: { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top), w: Math.round(r.width), h: Math.round(r.height) },
        flipPressed: els.flip ? els.flip.getAttribute('aria-pressed') : null });
    },
    // 🐾 2026-12-29 ai: 왼쪽 친구(투샷 모드) — 박스·편집바·빈 액자 선택·친구 고르기 서랍 점검용
    get leftChar() {
      if (!lastLeft) return null;
      const L = lastLeft;
      return { key: L.key, cx: L.cx, groundY: L.groundY, topY: L.topY, staticTopY: L.staticTopY, staticBottomY: L.staticBottomY, halfW: L.halfW, bottomY: L.bottomY,
        shadowBottom: L.shadowBottom, rot: L.rot || 0, flipped: !!L.flipped, poseCode: L.pose ? L.pose.code : null, poseSay: L.pose ? sayOf(L.pose) : '', off: L.off, hop: L.hop };
    },
    get leftBar() {
      const els = leftBarEls();
      const open = leftBarOpen();
      const base = { open: open, key: state.leftChar.key, scale: state.leftChar.scale, rot: state.leftChar.rot, rotSteps: state.leftChar.rotSteps || 0, flip: state.leftChar.flip };
      if (!open || !els.bar) return base;
      const r = els.bar.getBoundingClientRect(), s = stage.canvas.getBoundingClientRect();
      return Object.assign(base, { rect: { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top), w: Math.round(r.width), h: Math.round(r.height) },
        flipPressed: els.flip ? els.flip.getAttribute('aria-pressed') : null,
        labels: { change: els.change ? els.change.textContent : '', tophoto: els.tophoto ? els.tophoto.textContent : '', done: els.done ? els.done.textContent : '' } });
    },
    get leftChoice() {
      const els = leftChoiceEls();
      const open = leftChoiceOpen();
      const base = { open: open, photoLabel: els.photo ? els.photo.textContent : '', charLabel: els.char ? els.char.textContent : '' };
      if (!open || !els.bar) return base;
      const r = els.bar.getBoundingClientRect(), s = stage.canvas.getBoundingClientRect();
      return Object.assign(base, { rect: { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top), w: Math.round(r.width), h: Math.round(r.height) } });
    },
    get leftPicker() {
      const els = leftPickerEls();
      const open = leftPickerOpen;
      const base = { open: open, tab: leftPickerTab,
        done: !!(els.done && els.done.getClientRects().length > 0), doneText: els.done ? els.done.textContent : '',
        close: !!(els.close && els.close.getClientRects().length > 0),
        tabs: els.tabs ? Array.from(els.tabs.querySelectorAll('.lp-tab')).map(function (b) { return { k: b.getAttribute('data-world'), label: b.textContent, on: b.getAttribute('aria-selected') }; }) : [],
        chips: els.grid ? Array.from(els.grid.querySelectorAll('.lp-chip')).map(function (b) { return { k: b.getAttribute('data-mascot'), label: b.querySelector('.nm').textContent, on: b.getAttribute('aria-checked') }; }) : [] };
      if (!open || !els.drawer) return base;
      const r = els.drawer.getBoundingClientRect();
      return Object.assign(base, { rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        title: (els.drawer.querySelector('.left-picker-title') || {}).textContent || '' });
    },
    get packs() {
      return { keys: Object.keys(PACKS), loaded: Object.assign({}, packLoaded),
        poses: Object.fromEntries(Object.keys(PACKS).map(function (k) { return [k, PACKS[k].poses.map(function (p) { return { code: p.code, label: labelOf(p), say: sayOf(p), src: p.src }; })]; })),
        images: Object.keys(images.poses).filter(function (k) { return Object.keys(PACKS).some(function (pk) { return k.indexOf(pk + '_') === 0; }); }) };
    },
    get bgLoaded() {
      return { keys: Object.keys(images.bg), themeLoaded: Object.keys(themeLoaded), pending: Object.keys(themeLoading),
        chips: document.querySelectorAll('.bg-chip').length, thumbsLoaded: Array.from(document.querySelectorAll('.bg-chip img')).filter(function (im) { return im.complete && im.naturalWidth > 0; }).length };
    },
    get inlineEdit() {
      const els = inlineEls();
      const base = { open: !!inline, kind: inline ? inline.kind : null, ribbonScale: state.ribbonScale, nameScale: state.nameScale, bubbleScale: state.bubbleScale,
        ribbonShape: state.ribbonShape, ribbonColor: state.ribbonColor, bubbleColor: state.bubbleColor, photoTagColor: state.photoTagColor,
        bubbleShape: state.bubbleShape, bubbleRotSteps: state.bubbleRotSteps || 0, photoTagShape: state.photoTagShape, photoTagRotSteps: state.photoTagRotSteps || 0,
        ribbonFont: state.ribbonFont, bubbleFont: state.bubbleFont, photoTagFont: state.photoTagFont,
        shapesVisible: (function () { const s = document.getElementById('inline-stylebar'); return !!(s && s.getClientRects().length > 0); })(),
        shapeChips: document.querySelectorAll('#inline-shapes .inline-shape').length, colorSwatches: document.querySelectorAll('#inline-colors .inline-color').length,
        colorsVisible: (function () { const s = document.getElementById('inline-colors'); return !!(s && s.getClientRects().length > 0); })(),
        fontsVisible: (function () { const s = document.getElementById('inline-fonts'); return !!(s && s.getClientRects().length > 0); })(),
        fontChips: document.querySelectorAll('#inline-fonts .inline-font').length,
        presetsVisible: (function () { const s = document.getElementById('inline-presets'); return !!(s && s.getClientRects().length > 0); })(),
        presetChips: document.querySelectorAll('#inline-presets .inline-preset').length,
        bubbleShapeChips: document.querySelectorAll('#bubble-shapes .inline-bshape').length,
        bubbleShapesVisible: (function () { const s = document.getElementById('bubble-shapes'); return !!(s && s.getClientRects().length > 0); })(),
        bubbleRotVisible: (function () { const s = document.querySelector('.bubble-rot'); return !!(s && s.getClientRects().length > 0); })() };
      if (!inline || !els.wrap || !els.input) return base;
      const r = els.wrap.getBoundingClientRect();
      const s = stage.canvas.getBoundingClientRect();
      return Object.assign(base, {
        value: els.input.value, maxLength: els.input.maxLength, focused: document.activeElement === els.input,
        textarea: els.input.tagName === 'TEXTAREA', lines: els.input.value.split('\n').length,
        inputH: Math.round(els.input.getBoundingClientRect().height),
        topBar: els.wrap.classList.contains('is-dock'),
        rect: { x: Math.round(r.left - s.left), y: Math.round(r.top - s.top), w: Math.round(r.width), h: Math.round(r.height) },
        vpRect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
        doneVisible: (function () { const dn = document.getElementById('inline-done'); return !!(dn && dn.getClientRects().length > 0); })(),
        stage: { w: Math.round(s.width), h: Math.round(s.height) },
      });
    },
    get poseDwell() { return { base: POSE_DWELL_FRAMES, fps: FPS, secondsPerPose: +(POSE_DWELL_FRAMES / FPS).toFixed(2) }; },
    get mascotBox() {
      if (!lastMascot) return null;
      const m = lastMascot;
      return { cx: m.cx, halfW: m.halfW, topY: m.topY, bottomY: m.bottomY, shadowBottom: m.shadowBottom, rot: m.rot || 0 };
    },
    // 고정 tick 한 장면을 그려 해시 (이름·메시지·포즈·뒤집기 반영을 결정적으로 비교)
    renderHash: function (tick) {
      const c = document.createElement('canvas');
      c.width = 480; c.height = 360;
      const x = c.getContext('2d');
      renderScene(x, c, tick);
      const d = x.getImageData(0, 0, 480, 360).data;
      let h = 2166136261;
      for (let i = 0; i < d.length; i += 8) { h ^= d[i]; h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(16);
    },
    // 20261231bw: 배경 단독 썸네일 (편집기 배경 타일 빌드용 · 화면 밖 캔버스 · 배경 이미지는 이미 받은 것만)
    bgThumb: function (themeKey, w, h) {
      const th = THEMES[themeKey];
      if (!th) return null;
      const im = images.bg[themeKey] || null;
      if (th.bg && !im) return null;
      const c = document.createElement('canvas'); c.width = w || 240; c.height = h || 180;
      const x = c.getContext('2d');
      x.setTransform(c.width / STAGE_W, 0, 0, c.height / STAGE_H, 0, 0);
      paintSceneBg(x, 0, th, im, null);
      return c.toDataURL('image/png');
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
