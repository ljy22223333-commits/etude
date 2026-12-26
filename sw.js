'use strict';
/* 예전에 쓰던 서비스 워커를 거둔다. 지금은 index.html이 직접 푼다. 열려 있는 옛 화면이 닫힐 때까지 기다린다 */
self.addEventListener('activate', e => e.waitUntil(self.registration.unregister()));
