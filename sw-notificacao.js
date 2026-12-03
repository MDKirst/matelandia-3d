// Service worker só para as notificações (vândalos nos comércios). O Android Chrome não deixa o site
// mostrar notificação sem um. Não guarda nada em cache nem intercepta o site: o jogo carrega igual.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
// tocar na notificação traz o jogo para a frente (ou abre de novo)
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
