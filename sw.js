/* VEXGAME NEWS — Service Worker v41 (21/12/2026: correção ortográfica da notícia 5798; /noticia/ em network-first) (17/12/2026: Photon na cadeia de capas) (16/12/2026: capa oficial local no card/Destaque/leitor/pagina; antes: mobile compacto, topo menor, filtro grudado sem cobrir card e cards enxutos; 15/12/2026: Destaque no tamanho e modelo de antes, so enquadramento sem cortar logo, selo nem personagem, desktop e mobile)
 * Estratégia:
 *  - App shell (estático): cache-first — carrega rápido e funciona offline.
 *  - Dados de notícias (articles.js, articles.json, full-articles.js,
 *    deals.js, videos.js): NETWORK-FIRST com cache:'no-store' — a rede
 *    sempre vence e o cache HTTP do navegador é ignorado, então o
 *    visitante nunca vê notícia velha por causa de cache. O cache só
 *    entra se a rede falhar. Toda vez que o site abre, o SW novo apaga
 *    os caches velhos (activate) e busca os dados frescos.
 *  - Qualquer outro recurso: rede com fallback para o cache.
 * Para atualizar o cache do shell, mude CACHE_NAME (ex.: vexgame-v32)
 * e publique o sw.js novo junto com os arquivos alterados.
 */

const CACHE_NAME = 'vexgame-v50';

// Shell do app: arquivos estáticos que mudam raramente.
const SHELL_FILES = [
  '/',
  '/index.html',
  '/vex-avatar.webp',
  '/capa-site.jpg', '/mobile-v36.css?v=36'
];

// Dados e HTML que mudam com frequência: sempre tentar a rede primeiro.
// O index.html entrou aqui em 09/12/2026: com cache-first ele ficava velho
// no celular do visitante depois de cada atualização do site.
const NETWORK_FIRST = [
  'manifest.json',
  'articles.js',
  'articles.json',
  'full-articles.js',
  'deals.js',
  'videos.js',
  'vex-canal.js',
  'nostalgia-canal.js',
  'index.html'
];

function isNetworkFirst(url) {
  // A home (/) é o index.html — também network-first.
  if (url.pathname === '/' || url.pathname === '/index.html') return true; 
  if (url.pathname.startsWith('/noticia/') || url.pathname.startsWith('/promocao/') || url.pathname.startsWith('/sobre/') || url.pathname.startsWith('/contato/') || url.pathname.startsWith('/privacidade/') || url.pathname.startsWith('/termos/')) return true;
  // Ícones do app/splash: network-first (12/12/2026). Com cache-first o
  // celular guardava o ícone antigo e a splash velha voltava mesmo
  // reinstalando o app, porque o manifest/ícone vinham do cache do SW.
  if (/\/(icon-[^/]+|apple-touch-icon[^/]*)\.png$/.test(url.pathname)) return true;
  return NETWORK_FIRST.some(function (name) {
    return url.pathname.endsWith('/' + name);
  });
}

// Instala: pré-carrega o shell e assume na hora (skipWaiting), para o
// visitante receber a versão nova sem precisar fechar todas as abas.
self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(SHELL_FILES.map(function (u) { return new Request(u, { cache: 'reload' }); })); })
      .catch(function (err) {
        // Se algum arquivo do shell falhar, o SW ainda instala;
        // o cache-first completa o cache sob demanda depois.
        console.warn('[VEXGAME SW] Falha ao pré-carregar shell:', err);
      })
  );
});

// Ativa: apaga caches antigos (ex.: vexgame-v32) e assume o controle
// das páginas já abertas.
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME) {
          return caches.delete(key);
        }
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  // Só intercepta GET de mesma origem (http/https). Deixa passar
  // POST, requisições de outras origens (ex.: fontes externas) e
  // esquemas como chrome-extension:.
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // 1) Dados de notícias: NETWORK-FIRST, ignorando o cache HTTP do
  // navegador (o GitHub Pages manda cache de 10 min; sem o no-store
  // o navegador podia devolver o arquivo velho mesmo buscando a rede).
  if (isNetworkFirst(url)) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' })
        .then(function (response) {
          // Guarda uma cópia fresca no cache para uso offline.
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(event.request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          // Sem rede: usa a última cópia em cache (pode estar
          // desatualizada, mas é melhor que página quebrada).
          return caches.match(event.request);
        })
    );
    return;
  }

  // 2) Shell e demais recursos de mesma origem: CACHE-FIRST.
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (response) {
        // Guarda no cache apenas respostas válidas.
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, copy);
          });
        }
        return response;
      });
    })
  );
});
