# Oddling Club — Season 1 · Oddling 12 (Shuffled Gallery Prototype)

GitHub Pages에 그대로 올릴 수 있는 **정적** 인터랙티브 갤러리 프로토타입입니다. (빌드 도구·서버·결제 없음 · 0원)

## 폴더 구성

```
oddling12_gallery_site/
├── index.html                 # 단일 페이지 (HTML + CSS + JS 인라인)
├── featured.json              # ★ 맨 위 대표 영상 1개 파일 설정 (여기만 고치면 교체)
├── README.md                  # 이 문서
├── preview_hero_pc.jpg        # 로컬 미리보기 스크린샷 1280×800 (사장님 검수용)
├── preview_hero_mobile.jpg    # 로컬 미리보기 스크린샷 390×844
└── assets/
    ├── icon.jpg               # 512×512 브랜드 아이콘 (ODDLING_CLUB_ICON_1x1.png 리사이즈)
    ├── hero.jpg               # 1200×675 헤더 배경 (ODDLING_CLUB_BANNER_16x9.png 리사이즈)
    ├── visit_sample.jpg       # 360×250 Visit Your Spot 샘플 결과 컷 (블러 처리한 베란다 벤치에서 잘라 상단 배경 추가 블러)
    ├── featured_demo.mp4      # 대표 영상(웹 경량) · H.264/AAC 1280×720 23.58s 4.9MB (원본: downloads/oddling_v4_full_with_opening_0won/ODDLING_SPARK_V4_OPENING_16x9_23S.mp4 · 오프닝 V3 + 종이오림 댄스)
    ├── featured_demo.webm     # 같은 영상의 VP9/Opus 폴백 4.8MB (오픈소스 Chromium·Firefox용 · mp4를 읽는 브라우저는 받지 않음)
    ├── featured_poster.jpg    # 대표 영상 포스터 1280×720 · 168KB (오프닝 V3 로고 정착 프레임 t=1.95s · 로드 전·모션 최소화 설정 시 정지컷)
    ├── cards/001~012.jpg      # 4:5 (600×750) 웹 최적화 카드 썸네일 · 각 62~113KB
    ├── cards/013.jpg          # #013 HONGMI (홍미) — 2027 정미년 붉은 아기 양 · 도감 맨 1번 칸 (600×750)
    ├── wallpapers/001~012.jpg # 9:16 (1080×1920) 고화질 배경화면 · 각 326~428KB
    ├── wallpapers/013.jpg     # #013 HONGMI — 2027 새해 해돋이 + 한복 세배 컷아웃 (1080×1920, 상세 모달용)
                               #   하단에 "© RIO STUDIO · Personal Use Only" 워터마크 각인
```

- 모든 이미지는 `downloads/…` 원본을 **읽기만 해서** 새로 생성한 사본입니다. 원본 파일은 수정하지 않았습니다.
- 카드·배경화면 파일명은 도감 번호(`001`~`013`)와 1:1 대응합니다.
- `cards/001.jpg`는 2026-12-28 **뉴엠버(v2.0 「CINDER CROWN」)** 정본으로 교체됐습니다. 대외 표기는 그대로 **`#001 EMBER`**. (아래 로스터 표 참고)

## 대표 영상 — Featured Showcase (`featured.json` 1줄 교체)

페이지 맨 위 정중앙에 `16:9`(또는 `9:16`) 반응형 플레이어 · 배지 · 제목 · 링크가 뜹니다. **영상을 바꿀 때는 `featured.json`만 고치면 됩니다** (HTML·JS 수정 불필요).

```json
{
  "type": "mp4",
  "src": "assets/featured_demo.mp4",
  "webm": "assets/featured_demo.webm",
  "youtube": "Jn2IU7pMn3U",
  "poster": "assets/featured_poster.jpg",
  "aspect": "auto",
  "badge": "NEW · Watch & Dance!",
  "title": "Oddling Club — Ember's Spark-Spark Dance",
  "subtitle": "오프닝 V3 + 종이오림 댄스 (23.6s) · 새 EMBER 첫 공개",
  "link": "https://www.youtube.com/channel/UCBu5fu33LDCP-v6metCyOow",
  "linkLabel": "More on @OddlingClub"
}
```

| 필드 | 설명 |
|---|---|
| `type` | `"mp4"`(경량 Web/MP4 플레이어) 또는 `"youtube"`(YouTube 임베드) |
| `src` | mp4일 때 영상 경로 (`"assets/....mp4"`) |
| `webm` | (선택) 같은 영상의 WebM 폴백. `mp4 → webm` 순서의 `<source>`로 넣어 오픈소스 Chromium·Firefox도 재생 |
| `youtube` | youtube일 때 영상 ID(`Jn2IU7pMn3U`) 또는 URL(`https://www.youtube.com/shorts/...`) |
| `poster` | (선택) 로드 전·모션 최소화 시 보여 줄 정지컷 |
| `aspect` | `"auto"`(mp4 실측 비율로 16:9/9:16 자동) · `"16:9"` · `"9:16"` |
| `badge` / `title` / `subtitle` | 배지 문구 · 제목 · 부제 (빈 문자열이면 숨김) |
| `link` / `linkLabel` | 하단 링크 버튼 URL · 문구 |
| `soundLabel` | (선택) 소리 꺼짐 상태 버튼 문구 (기본 `Tap for sound`) |
| `enabled` | `false`면 대표 영상 영역 숨김 |

**교체 예시**

- YouTube `#8` `EMBER × NIMBO` 듀오(`Jn2IU7pMn3U`)로 바꾸기 → `"type": "youtube"` 한 단어만 변경 (이미 `youtube` 필드에 ID가 들어 있음)
- `오프닝 V3`(16:9, 2.6s) mp4를 쓰려면 `"type": "mp4"`, `"src": "assets/오프닝파일.mp4"`, `"webm": ""`
- 9:16 쇼츠는 `"aspect": "9:16"` (또는 mp4면 `"auto"`로 실측 감지)

**동작**

- mp4: **무음 자동재생 · 루프 · `playsinline`**(iOS·Android 인라인 재생) · 우하단 **`Tap for sound`** 버튼을 누르면 소리 ON(다시 누르면 음소거) · 자동재생이 막힌 브라우저에서는 **`Tap to play`** 오버레이가 대신 뜬다.
- youtube: `youtube-nocookie.com/embed/{id}` · `autoplay=1&mute=1&loop=1&playlist={id}&controls=0`으로 시작하고, `Tap for sound`를 누르면 `mute=0&controls=1`로 다시 붙어 소리와 컨트롤이 켜진다.
- `prefers-reduced-motion`(모션 최소화)이면 자동재생하지 않고 포스터 + `Tap to play` 버튼만 보여 준다.
- 처음 화면 밖으로 스크롤되면 일시정지, 다시 보이면 이어 재생(IntersectionObserver).
- `featured.json`을 `fetch(…, {cache:'no-store'})`로 읽는다 — `file://`로 열면 못 읽어 같은 내용의 인라인 기본값(`FEATURED_FALLBACK`)으로 동작한다. GitHub Pages(`https`)에서는 정상 적용.

## 로스터 (#001~#013 · 도감은 #013 HONGMI가 맨 1번)

| 번호 | 이름 | 한글 | 원본 |
|---|---|---|---|
| #013 | HONGMI | 홍미 | 카드 `assets/cards/013.jpg` ← `downloads/oddling_2027_red_sheep_0won/01_RED_SHEEP_CANON_FRONT_STUDIO.png` (720×720 → 4:5 크롭 600×750) · 배경화면 `wallpapers/013.jpg` ← 같은 폴더 `02_RED_SHEEP_HANBOK_SEBAE.png` 컷아웃 + 2027 새해 해돋이 합성(`work/oddling_home_hongmi_0won/build_hongmi_assets.py`) · 도감 맨 첫 번째 칸 · 2027 정미년 붉은 아기 양 |
| #001 | EMBER | 엠버 | 카드 `assets/cards/001.jpg` ← `downloads/ember_v2_official_sheet_0won/01_FRONT_CANON_V2.png` (뉴엠버 v2.0 「CINDER CROWN」 · 864×1152 → 4:5 크롭 600×750) · 배경화면 `wallpapers/001.jpg`는 기존 v1 원본(`downloads/ember_phone_wallpaper_0won/EMBER_LOCKSCREEN_BRIGHT_STONEMALLOW_9x16.png`) 그대로 |
| #002 | NIMBO | 님보 | `downloads/ember_weird_friends_0won/03_RAINCLOUD_PANGOLIN.png` |
| #003 | SEALO | 씰로 | `downloads/top3_mascots_0won/01_WAX_SEAL_SNAIL_M1.png` |
| #004 | PINO | 피노 | `downloads/top3_mascots_0won/02_MUSICBOX_HEDGEHOG_C1.png` |
| #005 | LUMO | 루모 | `downloads/top3_mascots_0won/03_AMBER_COTTON_BAT_M9.png` |
| #006 | ORBI | 오비 | `downloads/ember_weird_friends_0won/01_GLASS_BELLY_MOTH.png` |
| #007 | KINTO | 킨토 | `downloads/ember_weird_friends_0won/02_KINTSUGI_AXOLOTL.png` |
| #008 | TORI | 토리 | `downloads/ember_weird_friends_0won/04_LANTERN_MOLE.png` |
| #009 | HANJI | 한지 | `downloads/ember_weird_friends_0won/05_LANTERN_SHELL_TURTLE.png` |
| #010 | TIKO | 티코 | `downloads/ember_weird_friends_0won/06_HOURGLASS_OWL.png` |
| #011 | PONGO | 퐁고 | `downloads/ember_weird_friends_0won/07_BUBBLE_FISH_FERRET.png` |
| #012 | UMBO | 움보 | `downloads/ember_weird_friends_0won/08_UMBRELLA_DUMBO.png` |

## 동작 (전부 클라이언트 사이드 · 데모)

- **맨 위 대표 영상 (Featured Showcase)** — `featured.json`이 정하는 1개 영상(기본: 오프닝 V3 + 종이오림 댄스 V4 · 새 EMBER 완편, 16:9 23.58s 무음 루프) + 배지 `NEW · Watch & Dance!` + 제목 + `More on @OddlingClub` 링크. 자세한 교체법은 위 「대표 영상」 절.
- **랜덤 셔플** — 페이지를 열 때마다 Fisher–Yates로 12장 카드 순서를 완전히 섞고, 상단 `Shuffle` 버튼으로 다시 섞을 수 있습니다.
- **도감 모달** — 카드 클릭 → 고화질 9:16 미리보기 · `#번호` · 영문/한글 이름 · 한 줄 결함/매력(영·한) · `📸 이 친구와 사진 찍기` 버튼(`./card/`로 이동, 5개 국어) · 이전/다음(키보드 ←/→, 모바일 스와이프).
- **① Download Wallpaper (Free · 9:16)** — `assets/wallpapers/{id}.jpg` 다운로드, 이 기기 다운로드 횟수 `localStorage` 데모 카운터.
- **② Stickers / Emoji Pack** — `Coming Soon` 슬롯(비활성).
- **③ Print Your Size (Poster / Frame / Sticker)** — POD 연결 자리(마플샵 · Printful · Redbubble 연동 예정 안내) + 관심 클릭 로컬 집계.
- **④ Vote to Keep ❤** — **1인당 최대 3마리(MAX 3 PICKS)**. 상단 바 `My Picks: X / 3` 항상 표시. 3마리를 고른 뒤 4번째를 누르면 토스트 `You can pick up to 3 Oddlings! Uncheck one to swap.`가 뜨고 선택되지 않습니다.
- **탭 전환** — `Shuffle View` / `🏆 Rankings` / `📍 Visit Your Spot`. Rankings는 `#1~#12` 순위 보드로 `1~3위 ALIVE · Next Film`, `4~9위 SAFE`, `10~12위 AT RISK` 구역 배지가 붙습니다. 상단에 `Demo Preview — Live scores open on launch` 배지를 표시합니다.
- **📍 Visit Your Spot (MVP 주문 폼 미리보기 · 100% 로컬)** — `Send a photo of your spot — an Oddling visits you.`
  1. **Choose Your Spot** — `🪴 Balcony / Pot` · `🪟 Window` · `🪑 Desk / Table` · `🛏️ Bedside` (단일 선택, 다시 누르면 해제)
  2. **Pick Oddlings** — 기존 카드 썸네일 12마리 중 **최대 3마리(MAX 3)**. 4번째는 토스트와 흔들림으로 차단
  2b. **Pose (포즈 5버튼)** — `Pick Oddlings` 바로 아래에 칩 5개: `😴 Sleepy` · `👀 Curious` · `😄 Happy` · `🫣 Peeking` · `✨ Magic` (기본 `😄 Happy`). 현재 선택된 배지에 적용되고 머리말에 `#001 EMBER · Happy`처럼 대상 배지·포즈 표시. 포즈는 한 단어 문자열로 기록되어 합성 프롬프트로 전달됩니다 (4방향 시트·3D GLB 없음, 지금은 위치·크기·반전·기울기만)
  3. **Upload Your Spot Photo** — `input type=file`을 `URL.createObjectURL`로 **이 브라우저 탭 안에서만** 9:16 프레임에 미리보기. 서버 업로드 없음 · 3줄 촬영 가이드 포함
  3b. **Placement editor (사진 위치·확대 + Oddling 위치·크기 · 0원 순수 클라이언트 · 서버 전송 0건)** — 9:16 프레임 바로 아래에 위치(모바일 390px 기준)
      - **모드 토글 1줄:** `🖼️ Move Photo` / `🧸 Move Oddling`
      - **Move Photo:** 프레임 안을 마우스/손가락으로 끌면 사진 구도 이동(Pan) · `Photo Zoom` 슬라이더 `100% ~ 220%`(기본 100%) · `Reset Photo` 버튼 · **두 손가락 핀치(Pinch)로 실시간 확대/축소**(거리 비율 `currDist / startDist`, 슬라이더·리드아웃 동기화, 넘침 클램프 재계산)
      - **Move Oddling:** 2번에서 고른 Oddling(최대 3마리)이 `#001 EMBER` 둥근 썸네일 배지로 9:16 프레임 위에 표시(**사진 업로드 전에도 기본 프리뷰 안내 위에 보임**). 배지를 끌어 원하는 자리로 이동, 배지를 탭하면 선택(금색 링) → `Oddling Size` 슬라이더 `40% ~ 160%`(기본 100%, 선택한 배지에 적용) · `Tilt` 슬라이더 `-30° ~ +30°`(기본 `0°`, `rotate(Ndeg)`) · `↔ Flip` 토글(좌우 반전 `scaleX(-1)`) · `Reset Position` 버튼(전체 기본 자리·100%·0°·반전 해제) · **두 손가락 핀치로 선택 배지 크기 실시간 조절**(40%~160%, 슬라이더·리드아웃 동기화, 프레임 경계 클램프)
      - **핀치(Pinch):** `#visit-frame` 안에서 `activePointers` Map이 포인터를 추적, 2개 이상이면 핀치 모드(두 손가락 거리 비율) · 두 손가락 중 하나를 떼면 **점프 없이** 남은 손가락 단손가락 드래그로 자연스럽게 복귀
      - 프레임·배지 모두 `touch-action: none` + Pointer Events(마우스·터치·펜 동일). 배지는 프레임 밖으로 나가지 않게 자동 클램프(기울기 회전 반영), 사진도 실제 넘침 한도 안에서만 이동
      - 도움말: `Pinch with 2 fingers to zoom · drag with 1 finger to move.`
      - 키보드: Tab으로 배지 포커스 → Enter/Space 선택, 화살표 = 2%씩 이동(Shift = 5%)
      - 프레임 아래 리드아웃: `Photo 125% · x +12% · y -6%`
  3c. **구조화 상태(다음 단계 연동용)** — 좌표는 `visit.edit`(메모리 전용)에 보관되고 `window.OddlingVisitEdit.getState()` 및 주문 요약 모달의 `data-state`(JSON)로 노출됩니다. `photo.cropZoom{zoomPct,xPct,yPct}`, `placement[{id,name,xPct,yPct,sizePct,flip,tilt,pose,poseLabel}]` — `[SLOT]` 주석 자리에 Cloudflare + NB3 합성 프롬프트로 그대로 전달. `flip:true`는 좌우 반전, `tilt`는 도(°) 단위(-30~+30), `pose`는 `sleepy|curious|happy|peeking|magic`(기본 `happy`)
  4. **Choose a Visit Pack** — Single Visit `$2.99` / 3-Pack Visits `$6.99` (Best value) / Relay Pack `$3.99` · 하단 `Clear defect? 1 free remake. Taste reroll? $0.99.`
  5. **3-Layer Guarantee** — ① Photo Preview OK first ② 1 Free Remake ③ $0.99 Taste Reroll
  6. **Preview Order Summary** 모달 — 고른 상황·캐릭터·사진·**`Photo crop/zoom`(예: `125% (x:+12%, y:-6%)`)**·**`Placement`(예: `#001 EMBER @ (42%, 63%) · 90% · Happy · flipped · tilt +12°`, 최대 3줄 — 포즈 단어 항상 표시, 반전/기울기는 켜진 배지에만 표시)**·티어·가격 요약. 결제 연동 없음(안내 문구 표시)
  7. **Checkout Opening Soon — Join Early Access** — 이메일 형식만 로컬 검증 후 `localStorage`(`oddling12_visit_early_v1`)에만 저장. 외부 전송 0건
- **법적 보호 문구** — 하단 고정 바에 한·영 두 줄 항상 표시.
- **YouTube** — 상단(및 히어로·푸터)에 `@OddlingClub` 링크 → `https://www.youtube.com/channel/UCBu5fu33LDCP-v6metCyOow`

### 데모 수치 범위 (중요)

- 픽·다운로드·관심·순위는 **이 기기의 `localStorage`(`oddling12_demo_v1`)만** 사용합니다. 서버 집계 없음.
- Visit Your Spot의 선택 상태(상황·캐릭터·티어·사진 미리보기)는 **메모리(탭)에만** 존재하고, 얼리액세스 이메일만 `localStorage`(`oddling12_visit_early_v1`)에 저장합니다. 결제·업로드·네트워크 전송은 0건입니다.
- 순위 데모 점수 = `❤ Pick × 3 + ⬇ Download × 1` (동점이면 도감 번호 순). **가짜 투표 수치는 표시하지 않습니다.**
- 켜 둔 뒤 실제 서버 집계로 바꿀 자리는 `index.html` 안의 `[SLOT]` 주석과 `recordEvent()` 함수입니다.

## GitHub Pages 배포 (승인 후)

1. `work/oddling12_gallery_site/` 폴더 내용을 저장소(예: `oddling-club` 또는 `docs/`)에 복사해 push.
2. 저장소 Settings → Pages → Branch `main` / `/ (root)` (또는 `/docs`) 선택.
3. `index.html`이 루트에 있으므로 별도 빌드 없이 바로 열립니다.
4. 상대 경로(`assets/...`)만 사용하므로 하위 경로 배포(`/oddling12/`)에서도 동작합니다.
