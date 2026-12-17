// Substitui o service worker do app que ficava neste endereço: apaga a cópia
// offline e se remove, para que o aviso de mudança apareça. Não toca nos dados
// do usuário (IndexedDB) nem no cache da versão antiga em ./antigo/.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) if (nome.endsWith(self.registration.scope)) await caches.delete(nome);
      await self.registration.unregister();
      for (const aba of await self.clients.matchAll({ type: 'window' })) aba.navigate(aba.url).catch(() => {});
    })(),
  );
});
