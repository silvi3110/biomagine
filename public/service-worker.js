/**
 * SERVICE WORKER (PWA)
 * ---------------------
 * Este archivo permite que la aplicación funcione como PWA:
 * - Cachea archivos estáticos para carga más rápida
 * - Permite la instalación desde el navegador
 * - Mejora la experiencia en dispositivos móviles
 */

const CACHE_NAME = 'bioimage-gestion-v4';
const ASSETS = [
  '/',
  '/index.html',
  '/styles.css',
  '/icons.js',
  '/app.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

// Instalación: guardar archivos en caché
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    })
  );
  self.skipWaiting();
});

// Activación: limpiar cachés antiguas
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Interceptar peticiones: red primero, caché como respaldo
self.addEventListener('fetch', (event) => {
  if (event.request.url.includes('/api/')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, clone);
        });
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
