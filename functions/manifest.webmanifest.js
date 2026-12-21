// Public: lets customers add the shop to their phone's home screen like an app.
// Served from code because the Worker build only copies set folders to the site.
export function onRequestGet() {
  const m = {
    name: 'Ummi Fashion Style', short_name: 'Ummi Fashion', start_url: '/?source=app', scope: '/', display: 'standalone',
    background_color: '#f6f4f8', theme_color: '#3a0a30', lang: 'en-IN',
    description: 'Premium Pakistani suits and dress material with home delivery across India.',
    icons: [
      { src: '/img/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
      { src: '/img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
    ],
  };
  return new Response(JSON.stringify(m), { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=86400' } });
}
