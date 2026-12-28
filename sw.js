/* Oddling Club — 초간단 no-op Service Worker (₩0 · 캐싱 없음 · 데이터 수집 없음)
 * 목적: Android/PC Chrome 이 "설치 가능한 앱(PWA)"으로 인정하도록 최소 등록만 한다.
 *   · install → 바로 활성화   · activate → 페이지를 곧바로 제어
 *   · fetch → 아무것도 가로채지 않음(respondWith 없음 → 브라우저 기본 네트워크 그대로)
 *   · Cache Storage 미사용 → 사진·카드 등 어떤 데이터도 기기에 캐시하지 않는다
 */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function () {
  /* 통과 전용: 응답을 바꾸거나 캐시하지 않는다 */
});
