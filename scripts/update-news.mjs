// update-news.mjs — Atualização automática do VEXGAME NEWS (GitHub Pages)
// Versão 5 (v5): texto completo MAIS RÁPIDO e com prioridade para as BR.
//   - O limite de texto completo por rodada subiu de 2 novas + 2 antigas
//     para 12 novas + 6 antigas (18 por rodada), com o mesmo teto de 120s.
//     Motivo: quando o agendamento do GitHub falha algumas rodadas,
//     entram ~19 notícias novas de uma vez e só 2 ganhavam texto — o
//     total com texto completo caía de 62 para 41 e depois para 25.
//   - Fila de texto completo com prioridade BR: matérias brasileiras
//     primeiro (corpo direto do RSS, sem tradução e sem gastar cota),
//     depois as gringas. Dentro de cada grupo, as mais novas primeiro.
// Matérias BR já chegam em PT-BR com texto completo — sem tradução,
// sem gastar a cota gratuita — e entram no site junto com as gringas.
// ---------------------------------------------------------------------------
// Roda no GitHub Actions a cada 5 minutos (e manualmente, quando quiser).
// O que ele faz:
//   1. Baixa os RSS das fontes gringas (IGN, Eurogamer, VG247, Rock Paper
//      Shotgun, GameSpot, PC Gamer, GamesRadar+, Kotaku, Polygon) e das
//      fontes brasileiras (IGN Brasil, Adrenaline, Eurogamer PT, Canaltech
//      Games, Flow Games, EiNerd, MeuPS, PSX Brasil, GameVicio e Critical
//      Hits). Adrenaline e Canaltech têm feeds gerais, então
//      só entram as matérias de games (categoria "Games" no Adrenaline,
//      link /games/ no Canaltech).
//   2. Compara com as notícias que já estão no site (articles.json) e
//      traduz SÓ as novas gringas — título e resumo — para PT-BR.
//      As novas BR não passam por tradução nenhuma: título, resumo e
//      texto já estão em português (source_br=true) e não contam no
//      limite de 12 traduções por rodada.
//   2b. Capa de cada matéria: usa a imagem do RSS e, quando ela falta,
//       busca a og:image da matéria. Kotaku e GameSpot são servidos via
//       proxy images.weserv.nl, porque o navegador bloqueia o hotlink
//       direto deles (Cloudflare/anti-robô) e a capa ficava em branco.
//       Matérias antigas sem capa também são corrigidas (até 10/rodada).
//   2c. Texto completo: as 12 primeiras matérias novas e as 6 matérias
//       antigas sem texto ganham o corpo completo em PT-BR por rodada,
//       com prioridade para as BR (corpo direto do RSS, sem tradução).
//       Nas BR, o corpo vem direto do RSS ou da página original, já em
//       português, sem traduzir — por isso ele conta no limite de 12+6
//       corpos por rodada, mas NÃO no limite de tradução.
//       Se a fonte bloquear ou a tradução falhar, a matéria fica só com
//       o resumo e é tentada de novo depois (24h para bloqueio, 6h para
//       tradução).
//   3. Regrava articles.js / articles.json / full-articles.js na raiz do
//      repositório, o sitemap.xml com a home + uma URL por matéria, o
//      feed.xml (RSS 2.0) com as matérias atuais, e as páginas estáticas
//      de compartilhamento noticia/<id>/index.html — uma por matéria da
//      lista final, com og:image real e JSON-LD (schema.org NewsArticle).
//      O GitHub Pages reconstrói o site sozinho.
//   3b. Por que as páginas noticia/<id>/ existem: os robôs de prévia do
//      WhatsApp, Discord, Facebook e X NÃO executam JavaScript — sem a
//      página estática, o link da matéria abre um 404 para o robô e a
//      prévia sai sem imagem. A página tem og:title, og:description,
//      og:image, og:url e Twitter Card, e redireciona o visitante para
//      /?noticia=<id>. Sem elas, compartilhar no Discord não mostra imagem.
//   4. NUNCA publica matéria em inglês: se a tradução falhar, a matéria
//      fica de fora desta rodada e é tentada de novo na próxima.
//
// Tradução gratuita, sem chave paga e sem segredo obrigatório:
//   - 1º Google Translate (endpoint público, sem chave) — melhor qualidade.
//   - 2º MyMemory (sem chave; com o e-mail do dono no segredo opcional
//     MYMEMORY_EMAIL a cota diária sobe de 5 mil para 50 mil caracteres).
//   - Se os dois falharem, a matéria é pulada (nunca em inglês, nunca
//     inventada). O resumo, quando só ele falha, usa uma frase genérica
//     em PT-BR que não inventa nenhum fato.
//
// Uso local (teste):
//   node scripts/update-news.mjs --dry-run            (não grava nada)
//   node scripts/update-news.mjs --no-translate       (só testa os feeds)
//   node scripts/update-news.mjs --existing ./        (pasta com articles.json)
//   MYMEMORY_EMAIL=voce@email.com node scripts/update-news.mjs
//
// Sem dependências: só Node 20+ (fetch embutido). Não precisa npm install.

import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd(); // no Actions, o job roda na raiz do repositório
const MAX_ARTICLES = 200;
const MAX_NEW_PER_RUN = 12; // protege as cotas gratuitas de tradução (só as gringas contam)
const MAX_BR_NEW_PER_RUN = 12; // matérias BR novas por rodada (já em PT-BR, sem tradução — o limite aqui é só para não virar o site de uma vez)
const MAX_FULL_NEW_PER_RUN = 12; // v5: texto completo — 12 matérias novas por rodada (era 8). Quando o agendamento falha e entram ~19 novas de uma vez, 2 por rodada não davam conta e o total com texto caía rodada após rodada.
const MAX_FULL_BACKFILL_PER_RUN = 6; // v5: texto completo — 6 matérias antigas sem texto por rodada (era 4). O teto de tempo (BODY_BUDGET_MS, 120s) continua valendo: se estourar, o resto fica para a próxima rodada.
const BODY_FETCH_TIMEOUT_MS = 12000; // buscar a página da matéria: 1 tentativa curta
const BODY_MAX_CHARS = 6000; // corpo em inglês: no máximo 6 mil caracteres (o resto é cortado no fim de um parágrafo)
const BODY_CHUNK_CHARS = 1200; // tradução do corpo: em pedaços de até 1.200 caracteres
const BODY_BUDGET_MS = 120000; // teto total do trabalho de texto completo por rodada (busca + tradução)
const BODY_RETRY_BLOCKED_HOURS = 24; // fonte bloqueou (403/tempo esgotado/sem texto): só tenta de novo depois de 24h
const BODY_RETRY_TRANSLATE_HOURS = 6; // tradução do corpo falhou: tenta de novo depois de 6h
const MAX_IMAGE_BACKFILL_PER_RUN = 10; // matérias antigas sem capa corrigidas por rodada
const DELAY_MS = 400; // pausa entre chamadas de tradução
const FETCH_TIMEOUT_MS = 30000;
const OG_FETCH_TIMEOUT_MS = 8000; // capa: 1 tentativa curta por matéria
const IMAGE_FETCH_BUDGET_MS = 90000; // teto total de busca de capas por rodada

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has("--dry-run");
const NO_TRANSLATE = args.has("--no-translate");
const existingDir = (() => {
  const i = process.argv.indexOf("--existing");
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : ROOT;
})();

// ---------------------------------------------------------------- feeds
const FEEDS = [
  // IGN bloqueia robôs no próprio site (página de desafio anti-robô);
  // o espelho oficial via FeedBurner funciona sem bloqueio.
  { source: "IGN", url: "https://feeds.feedburner.com/ign/games-all" },
  { source: "Eurogamer", url: "https://www.eurogamer.net/feed" },
  { source: "VG247", url: "https://www.vg247.com/feed" },
  { source: "Rock Paper Shotgun", url: "https://www.rockpapershotgun.com/feed" },
  { source: "GameSpot", url: "https://www.gamespot.com/feeds/news/" },
  { source: "PC Gamer", url: "https://www.pcgamer.com/rss/" },
  { source: "GamesRadar+", url: "https://www.gamesradar.com/rss" },
  { source: "Kotaku", url: "https://kotaku.com/rss" },
  { source: "Polygon", url: "https://www.polygon.com/rss/index.xml" },
];

// ------------------------------------------------------- feeds brasileiros
// Testados em 09/12/2026 (curl, com User-Agent de navegador): só entram
// os que devolveram RSS de verdade com itens. Fontes BR já publicam em
// PT-BR — título, resumo e corpo não precisam de tradução e não gastam
// a cota gratuita. Cada uma tem sua particularidade:
//   - IGN Brasil: feed próprio (br.ign.com/rss), imagem em <enclosure> e
//     texto no <description> (às vezes curto, aí o corpo vem da página).
//   - Adrenaline: feed geral do site — só entram os itens com categoria
//     "Games" (29 de 40 no teste), para não entrar notícia de tecnologia.
//   - Eurogamer PT: feed de Portugal (eurogamer.pt) — português de
//     Portugal, mas português: sem tradução. Imagem em media:content.
//     O resumo do RSS é só um teaser, então o corpo vem da página.
//   - Canaltech: feed geral — só entram links /games/ (12 de 50 no
//     teste). O <description> já traz o corpo quase completo.
//   - Flow Games: site BR só de games, <content:encoded> com o corpo
//     completo. Só 10 itens por rodada, mas todos de games.
// NÃO entraram (testado, sem feed usável): TecMundo e Voxel (feed vazio,
// HTTP 204), Eurogamer Brasil (não responde), Jovem Nerd e Omelete
// (feed 404), The Enemy (certificado inválido / não responde a robôs).
const BR_FEEDS = [
  { source: "IGN Brasil", url: "https://br.ign.com/rss" },
  { source: "Adrenaline", url: "https://adrenaline.com.br/feed/", filter: "games-category" },
  { source: "Eurogamer PT", url: "https://www.eurogamer.pt/feed" },
  { source: "Canaltech", url: "https://canaltech.com.br/rss", filter: "games-link" },
  { source: "Flow Games", url: "https://flowgames.gg/feed" },
  { source: "EiNerd", url: "https://www.einerd.com/feed/" },
  { source: "MeuPS", url: "https://meups.com.br/feed/" },
  { source: "PSX Brasil", url: "https://psxbrasil.com.br/feed/" },
  { source: "GameVicio", url: "https://www.gamevicio.com/feed", filter: "games-category" },
  { source: "Critical Hits", url: "https://criticalhits.com.br/feed/" },
];

// ---------------------------------------------------------------- util
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8230;/g, "…")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function stripHtml(s) {
  return decodeEntities(s.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim());
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? decodeEntities(m[1].trim()) : "";
}

function attr(block, name, attrName) {
  const m = block.match(new RegExp(`<${name}[^>]*${attrName}="([^"]+)"`, "i"));
  return m ? decodeEntities(m[1]) : "";
}

function normalizeLink(link) {
  try {
    const u = new URL(link);
    u.search = "";
    u.hash = "";
    return u.toString().replace(/\/$/, "");
  } catch {
    return link.trim().replace(/\?.*$/, "").replace(/\/$/, "");
  }
}

// ------------------------------------------------------------- capa (imagem)
// Kotaku e GameSpot bloqueiam o hotlink direto no navegador (Cloudflare /
// anti-robô): a URL existe e o curl retorna 200, mas no navegador a capa
// fica em branco e o card cai para o gradiente. O proxy images.weserv.nl
// busca a imagem no servidor e a entrega com cabeçalhos cross-origin —
// é o mesmo padrão do snapshot com capas (80/80), onde só Kotaku (11) e
// GameSpot (10) foram proxados e as outras 59 ficaram diretas.
const PROXY_HOSTS = ["kotaku.com", "gamespot.com"];

function isProxyHost(host) {
  const h = (host || "").toLowerCase().replace(/^www\./, "");
  return PROXY_HOSTS.includes(h);
}

function proxyImageUrl(url) {
  try {
    const u = new URL(url);
    // O weserv recebe só host+caminho, sem query (a query de tamanho
    // das fontes — ?w=300, ?w=636 — não faz sentido proxada).
    return `https://images.weserv.nl/?url=${u.host}${u.pathname}&w=1200`;
  } catch {
    return null;
  }
}

// --- Imagens que não são imagem ---------------------------------------
// Feeds às vezes entregam o link de um VÍDEO no campo de imagem (ex.:
// PSX Brasil e Flow Games mandam youtube.com/embed/<id>). O card
// tentava carregar uma página HTML como foto e a capa quebrava. Regra:
// embed de vídeo vira a capa do vídeo; URL que não parece imagem vira
// null e o fluxo cai para a og:image da matéria (ou fica sem capa —
// nunca URL quebrada guardada).
const IMAGE_EXT_RE = /\.(jpg|jpeg|png|webp|gif|avif|bmp)(\?|#|$)/i;

function youtubeVideoId(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const m = s.match(/(?:youtube\.com\/(?:embed\/|shorts\/|watch\?(?:[^#]*&)?v=)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/i);
  return m ? m[1] : null;
}

function youtubeThumbUrl(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
}

// Confere se a capa maxresdefault do YouTube existe de verdade (nem
// todo vídeo tem: os mais antigos ou sem miniatura HD devolvem 404).
// Se for 404, cai para hqdefault, que existe para todo vídeo público.
// Outro erro HTTP ou falha de rede mantém a maxresdefault.
async function verifyYoutubeThumb(url) {
  if (!url || !url.startsWith("https://i.ytimg.com/vi/") || !url.endsWith("/maxresdefault.jpg")) return url;
  try {
    const res = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(8000) });
    if (res.ok) return url;
    if (res.status === 404) return url.replace(/\/maxresdefault\.jpg$/, "/hqdefault.jpg");
    return url;
  } catch {
    return url;
  }
}

// Normaliza a URL da capa: resolve relativa contra o link da matéria,
// troca http por https, converte embed de vídeo para a capa do vídeo,
// descarta o que não é imagem e proxa Kotaku / GameSpot. Devolve null
// quando não há capa usável — nunca inventa URL.
function normalizeImageUrl(raw, link) {
  if (!raw) return null;
  let url = decodeEntities(String(raw).trim());
  if (!url || url.startsWith("data:")) return null;
  try {
    url = new URL(url, link).toString();
  } catch {
    return null;
  }
  if (!/^https?:\/\//i.test(url)) return null;
  url = url.replace(/^http:\/\//i, "https://");
  // Vídeo no lugar da imagem: vira a capa do vídeo (maxresdefault; a
  // conferência com fallback para hqdefault acontece em resolveImage e
  // no reparo das antigas, que são assíncronos).
  const ytId = youtubeVideoId(url);
  if (ytId) return youtubeThumbUrl(ytId);
  if (/\.svg(\?|$)/i.test(url)) return null;
  if (/\/logo[-_.]/i.test(url) || /placeholder/i.test(url)) return null;
  if (url.includes("images.weserv.nl")) return url; // já proxada: idempotente
  // A URL precisa parecer imagem: sem extensão de imagem no caminho, é
  // página HTML (ou outro arquivo) — não serve como capa. Devolve null
  // para o fluxo tentar a og:image da matéria.
  try {
    const path = new URL(url).pathname;
    if (!IMAGE_EXT_RE.test(path)) return null;
  } catch {
    return null;
  }
  try {
    const host = new URL(url).hostname;
    if (isProxyHost(host)) return proxyImageUrl(url);
  } catch {
    return null;
  }
  return url;
}

// Busca a og:image (ou twitter:image) da página da matéria. Só 1 tentativa
// curta: Kotaku e GameSpot devolvem 403 para robôs, então para eles o
// caminho confiável é a imagem do RSS, não esta função.
async function fetchOgImage(link) {
  try {
    const res = await fetch(link, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(OG_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const html = await res.text();
    const m =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
      html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i) ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image["']/i);
    return m ? normalizeImageUrl(m[1], link) : null;
  } catch {
    return null;
  }
}

function categorize(title) {
  const t = title.toLowerCase();
  if (/\breview\b|\banálise\b|reviewed/.test(t)) return "Reviews";
  if (/\btrailer\b/.test(t)) return "Trailers";
  if (/\bdeal\b|\bdiscount\b|\bsale\b|\boferta\b|\bdesconto\b|free\b.*\bgame\b/.test(t)) return "Ofertas";
  if (/\besports?\b|tournament|championship/.test(t)) return "Esports";
  if (/\blaunch\b|launches\b|released\b|release date\b|coming out|lançamento/.test(t)) return "Lançamentos";
  return "Notícias";
}

function parseFeed(xml, source, opts = {}) {
  // Os feeds usam <![CDATA[...]]> em título/descrição. Sem remover os
  // marcadores, o stripHtml comeria o texto inteiro como se fosse tag.
  xml = xml.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
  const items = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const b of blocks) {
    const title = stripHtml(tag(b, "title"));
    const link = tag(b, "link") || attr(b, "link", "href");
    if (!title || !link) continue;
    // Filtros dos feeds gerais: Adrenaline só entra com categoria Games;
    // Canaltech só entra com link /games/. Sem isso, o site encheria de
    // notícia de tecnologia que não é de games.
    if (opts.filter === "games-category") {
      const cats = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((m) => m[1].trim().toLowerCase());
      if (!cats.some((c) => c.includes("game"))) continue;
    }
    if (opts.filter === "games-link" && !/\/games\//i.test(link)) continue;
    const rawDesc = tag(b, "description") || tag(b, "content:encoded") || "";
    // Para o corpo: content:encoded (quando existe) traz o texto completo
    // — o description do Adrenaline, por exemplo, é só um teaser de 119
    // caracteres, enquanto o content:encoded tem 17 parágrafos.
    const rawBodyHtml = tag(b, "content:encoded") || rawDesc;
    const excerpt = stripHtml(rawDesc).slice(0, 220);
    const pubRaw = tag(b, "pubDate") || tag(b, "updated") || tag(b, "dc:date") || "";
    const parsed = pubRaw ? new Date(pubRaw) : new Date();
    if (Number.isNaN(parsed.getTime())) continue;
    const published_at = parsed.toISOString();
    // Imagem do RSS: media:content costuma ser a capa em tamanho real.
    // Exceção GameSpot: o media:content é só uma miniatura (w=300); a
    // imagem da descrição (w=636) é maior e é a mesma usada no snapshot
    // com capas. Por isso, no GameSpot a descrição ganha.
    const mediaImg =
      attr(b, "media:content", "url") ||
      attr(b, "media:thumbnail", "url") ||
      attr(b, "enclosure", "url") ||
      null;
    const descImg = (rawDesc.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || null;
    const image = source === "GameSpot" ? descImg || mediaImg : mediaImg || descImg;
    items.push({
      title,
      excerpt,
      source,
      source_br: Boolean(opts.br), // matéria brasileira: já em PT-BR, sem tradução
      link: normalizeLink(link),
      published_at: new Date(published_at).toISOString(),
      image: image ? decodeEntities(image) : null,
      // HTML cru do RSS (content:encoded quando existe, senão o
      // description). Nas fontes BR ele já traz o corpo da matéria em
      // português — o texto completo pode vir daqui sem nem abrir a
      // página original.
      rawHtml: rawBodyHtml || null,
    });
  }
  return items;
}

// ------------------------------------------------------- tradução gratuita
async function googleTranslate(text) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=pt&dt=t&q=" +
    encodeURIComponent(text);
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 VEXGAME-NEWS/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Google gtx HTTP ${res.status}`);
  const data = await res.json();
  const out = (data?.[0] || []).map((x) => x?.[0] || "").join("");
  if (!out) throw new Error("Google gtx: resposta vazia");
  return out;
}

async function myMemoryTranslate(text) {
  const email = process.env.MYMEMORY_EMAIL || "";
  const url =
    "https://api.mymemory.translated.net/get?q=" +
    encodeURIComponent(text) +
    "&langpair=en|pt-BR" +
    (email ? `&de=${encodeURIComponent(email)}` : "");
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 VEXGAME-NEWS/1.0" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  const out = data?.responseData?.translatedText || "";
  if (!out || /MYMEMORY WARNING/i.test(out)) throw new Error("MyMemory: cota esgotada ou sem tradução");
  return out;
}

// Devolve null quando nenhum tradutor gratuito conseguiu — o chamador decide.
async function translatePt(text) {
  const clean = text.trim();
  if (!clean) return null;
  if (/[\u00c0-\u00ff]/.test(clean) && !/[a-z]{4,}/i.test(clean.replace(/[\u00c0-\u00ff]/g, ""))) {
    // texto já parece PT-BR; não traduzir à toa
  }
  for (const fn of [googleTranslate, myMemoryTranslate]) {
    try {
      const out = (await fn(clean)).trim();
      // Guarda: tradução idêntica ao original = tradutor não traduziu.
      if (out && out.toLowerCase() !== clean.toLowerCase()) return out;
    } catch (e) {
      console.log(`    [tradutor] ${e.message}`);
    }
    await sleep(DELAY_MS);
  }
  return null;
}

const GENERIC_SUMMARY =
  "Confira a matéria completa na fonte original — o link está no final desta página.";

// ------------------------------------------------- texto completo (corpo)
// O leitor do site mostra FULL[id].body quando existe; sem ele, mostra só
// o resumo e o aviso "o texto completo ainda não estava no snapshot".
// Por isso o script agora também busca o corpo da matéria original:
//   1. Baixa a página da matéria (1 tentativa curta, 12s).
//   2. Extrai SÓ os parágrafos do texto — tira menu, newsletter, rodapé,
//      links relacionados, anúncios e banners de cookie.
//   3. Traduz o corpo para PT-BR em pedaços, com o mesmo fluxo gratuito
//      (Google, depois MyMemory). Se qualquer pedaço falhar, o corpo
//      inteiro é descartado: nunca sai meio em inglês, nunca inventado.
//   4. Se a fonte bloquear (403, tempo esgotado, página de desafio) ou
//      não houver texto extraível, a matéria fica só com o resumo e é
//      tentada de novo depois (24h para bloqueio, 6h para falha de
//      tradução). Fontes que bloqueiam robôs de forma permanente
//      (Kotaku e GameSpot, testado) não comem as vagas das outras:
//      o adiamento fica guardado em body_retry_after na entrada da
//      matéria em full-articles.js (o leitor ignora esse campo).

const BODY_JUNK_PATTERNS = [
  /image credit/i,
  /^image:/i,
  /^graphic:/i,
  /affiliate commission/i,
  /when you purchase through links/i,
  /support independent journalism/i,
  /add to favorites/i,
  /jump links/i,
  /keep up to date with the most important stories/i,
  /weekly digests/i,
  /subscribe/i,
  /newsletter/i,
  /sign up/i,
  /\bcookie\b/i,
  /all rights reserved/i,
  /^by\s+\S+.*published/i,
  /published\s+(on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*/i,
  /alert\(|console\.error|a\]:text-inherit/i,
  /^read more/i,
  /^also read/i,
  /^related:/i,
  /^up next/i,
];

function isJunkParagraph(t) {
  if (!t || t.length < 50) return true;
  if (t.startsWith("{") || t.includes("=>")) return true;
  if ((t.match(/ : /g) || []).length >= 2) return true; // lista de links relacionados
  return BODY_JUNK_PATTERNS.some((re) => re.test(t));
}

function extractArticleBody(html) {
  // Escopo: <article> quando existe; senão <main>; senão a página toda.
  let scope = html;
  const article = html.match(/<article[\s\S]*?<\/article>/i);
  if (article) scope = article[0];
  else {
    const main = html.match(/<main[\s\S]*?<\/main>/i);
    if (main) scope = main[0];
  }
  // Tira blocos que nunca são texto da matéria (script, menu, rodapé,
  // figuras/legendas, formulários de newsletter, conteúdo relacionado).
  scope = scope.replace(/<(script|style|noscript|aside|nav|footer|header|figure|figcaption|form)[\s\S]*?<\/\1>/gi, " ");
  const paras = [...scope.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => stripHtml(m[1]))
    .filter((t) => t);
  const kept = [];
  for (const t of paras) {
    if (isJunkParagraph(t)) continue;
    // Depois de 3 parágrafos bons, um parágrafo sem ponto final costuma
    // ser o título de uma matéria relacionada — dali para frente não é
    // mais o texto desta matéria.
    if (kept.length >= 3 && !/[.!?…""'’]$/.test(t.trim())) break;
    kept.push(t);
    if (kept.join("\n\n").length >= BODY_MAX_CHARS) break;
  }
  let body = kept.join("\n\n");
  if (body.length > BODY_MAX_CHARS) {
    // Corta no fim de um parágrafo, sem deixar parágrafo pela metade.
    body = body.slice(0, BODY_MAX_CHARS);
    body = body.slice(0, body.lastIndexOf("\n\n"));
  }
  // Mínimo para valer como "texto completo": 3 parágrafos e 700 caracteres.
  if (kept.length < 3 || body.length < 700) return null;
  return body;
}

async function fetchArticleBody(link) {
  // Devolve { ok: true, body } ou { ok: false, reason }.
  // reason: "blocked" (403/429, tempo esgotado, página de desafio),
  // "notext" (abriu, mas não há texto de matéria extraível) ou "error".
  let res;
  try {
    res = await fetch(link, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(BODY_FETCH_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, reason: "blocked" };
  }
  if (!res.ok) return { ok: false, reason: res.status === 403 || res.status === 429 ? "blocked" : "error" };
  let html;
  try {
    html = await res.text();
  } catch {
    return { ok: false, reason: "error" };
  }
  // Página de desafio anti-robô / paywall costuma ser bem curta.
  if (html.length < 5000) return { ok: false, reason: "blocked" };
  const body = extractArticleBody(html);
  if (!body) return { ok: false, reason: "notext" };
  return { ok: true, body };
}

const PT_STOPWORDS = new Set(
  "de que o a os as em para com não é um uma se por dos das como mais mas ao aos seu sua seus suas ele ela eles foi são está estão esse essa isso também muito quando onde entre sobre após antes durante sem até já ainda só era eram tem têm pode podem vai vão ser estar".split(" ")
);

function looksPortuguese(text) {
  const words = text.toLowerCase().match(/[a-zà-ú]+/g) || [];
  if (words.length < 20) return false;
  let hits = 0;
  for (const w of words) if (PT_STOPWORDS.has(w)) hits++;
  return hits >= 10 && hits / words.length >= 0.04;
}

function splitBodyChunks(body) {
  const paras = body.split("\n\n");
  const chunks = [];
  let cur = "";
  for (const p of paras) {
    const next = cur ? `${cur}\n\n${p}` : p;
    if (next.length > BODY_CHUNK_CHARS && cur) { chunks.push(cur); cur = p; }
    else cur = next;
  }
  if (cur) chunks.push(cur);
  return chunks;
}

// Traduz o corpo inteiro; devolve null se qualquer pedaço falhar ou se o
// resultado não parecer PT-BR. Tudo-ou-nada: nunca publica corpo parcial.
async function translateBodyToPt(bodyEn) {
  const chunks = splitBodyChunks(bodyEn);
  const out = [];
  for (const chunk of chunks) {
    const t = await translatePt(chunk);
    if (!t) return null;
    out.push(t);
  }
  const pt = out.join("\n\n");
  if (!looksPortuguese(pt)) return null;
  if (pt.toLowerCase() === bodyEn.toLowerCase()) return null;
  return pt;
}

// Pontos principais tirados do próprio corpo traduzido (primeira frase dos
// 3 primeiros parágrafos) — nada inventado, nada de outra fonte.
function buildKeyPoints(bodyPt) {
  const kps = [];
  for (const p of bodyPt.split("\n\n").slice(0, 3)) {
    const first = (p.split(/(?<=[.!?])\s/)[0] || p).trim();
    if (first.length > 30) kps.push(first.length > 180 ? `${first.slice(0, 177).trimEnd()}…` : first);
  }
  return kps;
}

// ------------------------------------------------------- corpo BR (sem traduzir)
// Matéria brasileira já está em português: o corpo vem direto, sem passar
// por Google/MyMemory. Primeiro tenta o HTML do RSS (Adrenaline e
// Canaltech já trazem o corpo quase completo; Flow Games traz o corpo
// inteiro no content:encoded). Se o RSS só tiver um teaser (Eurogamer PT,
// e às vezes a IGN Brasil), o corpo vem da página original — mesma
// extração, sem tradução, validado com looksPortuguese.
function bodyFromRssHtml(rawHtml) {
  if (!rawHtml) return null;
  const body = extractArticleBody(rawHtml);
  if (body && looksPortuguese(body)) return body;
  // Nem todo feed usa <p>: IGN Brasil e Adrenaline (description) trazem
  // o texto corrido, sem tags de parágrafo. Nesse caso, monta o corpo a
  // partir do texto puro, agrupando frases em parágrafos.
  const plain = stripHtml(rawHtml);
  if (plain.length < 700) return null;
  const sentences = plain.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter((s) => s.length >= 25);
  const clean = sentences.filter((s) => !BODY_JUNK_PATTERNS.some((re) => re.test(s)));
  if (clean.length < 6) return null;
  const paras = [];
  let cur = "";
  for (const s of clean) {
    const next = cur ? `${cur} ${s}` : s;
    if (next.length > 600 && cur) { paras.push(cur); cur = s; }
    else cur = next;
  }
  if (cur) paras.push(cur);
  if (paras.length < 3) return null;
  let out = paras.join("\n\n");
  if (out.length > BODY_MAX_CHARS) out = out.slice(0, BODY_MAX_CHARS);
  if (!looksPortuguese(out)) return null;
  return out;
}

async function fetchBrBody(link) {
  // Como fetchArticleBody, mas sem traduzir: devolve o corpo em PT-BR
  // direto da página, ou { ok: false, reason } quando não dá.
  const fetched = await fetchArticleBody(link);
  if (!fetched.ok) return fetched;
  if (!looksPortuguese(fetched.body)) return { ok: false, reason: "notext" };
  return fetched;
}

// ------------------------------------------------------------------ sitemap
// Sitemap do site: home + uma URL por matéria (https://vexgamenews.com.br/noticia/<id>/).
// Regra: <lastmod> é a data (YYYY-MM-DD) do published_at de cada matéria;
// a home usa a data da matéria mais recente e changefreq daily, as notícias
// usam weekly. Gerado a partir da lista final de artigos, no mesmo ponto
// em que o script grava articles.js / articles.json / full-articles.js —
// ou seja, o sitemap só muda quando o conteúdo muda, e nunca sai vazio
// ou desatualizado em relação ao site. Sem dependências novas.
const SITE_URL = "https://vexgamenews.com.br";

function buildSitemap(articles) {
  const esc = (s) =>
    String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const day = (d) => {
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString().slice(0, 10);
  };
  const valid = articles.filter((a) => a && a.id != null && day(a.published_at));
  const newest = valid.length
    ? valid.reduce((m, a) => (a.published_at > m ? a.published_at : m), valid[0].published_at)
    : new Date().toISOString();
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
  lines.push("  <url>");
  lines.push(`    <loc>${SITE_URL}/</loc>`);
  lines.push(`    <lastmod>${day(newest)}</lastmod>`);
  lines.push("    <changefreq>daily</changefreq>");
  lines.push("    <priority>1.0</priority>");
  lines.push("  </url>");
  for (const a of valid) {
    lines.push("  <url>");
    lines.push(`    <loc>${esc(`${SITE_URL}/noticia/${a.id}/`)}</loc>`);
    lines.push(`    <lastmod>${day(a.published_at)}</lastmod>`);
    lines.push("    <changefreq>weekly</changefreq>");
    lines.push("    <priority>0.8</priority>");
    lines.push("  </url>");
  }
  lines.push("</urlset>");
  return lines.join("\n") + "\n";
}

// ------------------------------------------------------------------ feed RSS
// Feed RSS 2.0 do site (feed.xml na raiz), para o Google Notícias e
// leitores de RSS: um <item> por matéria da lista final, com título,
// resumo e imagem reais em PT-BR, link para a página de compartilhamento
// noticia/<id>/ e <pubDate> em RFC-822 a partir do published_at. A
// imagem vai em <media:content> (xmlns:media declarado no <rss>).
// Gerado a cada rodada, no mesmo ponto em que o script grava
// articles/sitemap — ou seja, o feed só muda quando o conteúdo muda.
// Sem dependências novas.
function buildRss(articles) {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  const rfc822 = (d) => {
    const dt = new Date(d);
    return Number.isNaN(dt.getTime()) ? null : dt.toUTCString();
  };
  const valid = articles.filter((a) => a && a.id != null && rfc822(a.published_at));
  const newest = valid.length
    ? valid.reduce((m, a) => (a.published_at > m ? a.published_at : m), valid[0].published_at)
    : new Date().toISOString();
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">');
  lines.push("  <channel>");
  lines.push("    <title>VEXGAME NEWS</title>");
  lines.push(`    <link>${SITE_URL}/</link>`);
  lines.push("    <description>Notícias de games em português, atualizadas a cada 5 minutos — lançamentos, trailers, ofertas e reviews.</description>");
  lines.push("    <language>pt-BR</language>");
  lines.push(`    <lastBuildDate>${rfc822(newest)}</lastBuildDate>`);
  for (const a of valid) {
    const link = `${SITE_URL}/noticia/${a.id}/`;
    const desc = (a.excerpt || "").trim() || "Notícia de games em português no VEXGAME NEWS.";
    const image = shareOgImage(a);
    lines.push("    <item>");
    lines.push(`      <title>${esc(a.title || "VEXGAME NEWS")}</title>`);
    lines.push(`      <link>${link}</link>`);
    lines.push(`      <description>${esc(desc)}</description>`);
    lines.push(`      <pubDate>${rfc822(a.published_at)}</pubDate>`);
    lines.push(`      <guid isPermaLink="true">${link}</guid>`);
    if (image) lines.push(`      <media:content url="${esc(image)}" medium="image" />`);
    lines.push("    </item>");
  }
  lines.push("  </channel>");
  lines.push("</rss>");
  return lines.join("\n") + "\n";
}

// ------------------------------------------------------------------ páginas de compartilhamento
// Uma página estática por matéria: noticia/<id>/index.html, com Open Graph
// + Twitter Card + redirecionamento para /?noticia=<id>.
// Regras:
//   - Só cria/atualiza as páginas das matérias da lista final (merged);
//     páginas antigas de matérias que saíram da lista NÃO são apagadas
//     (o link antigo continua funcionando com a imagem certa).
//   - A página só é reescrita quando o conteúdo muda (título, resumo ou
//     imagem) — o commit fica pequeno e o git não vê arquivo "novo" à toa.
//   - og:image é SEMPRE a imagem real da matéria: o campo image do
//     articles.json já vem com o tratamento weserv para Kotaku/GameSpot;
//     quando ele é um embed de vídeo (YouTube), usa a imagem real da
//     página original (SHARE_IMAGE_FIX) ou a miniatura do trailer.
//     Nunca usa imagem genérica.
// Sem dependências novas.
const SHARE_IMAGE_FIX = {
  1251: "https://flowgames.gg/wp-content/uploads/2026/12/flow-games-awards-2026.jpg",
  1269: "https://flowgames.gg/wp-content/uploads/2026/12/fallout-shelter-nova-serie-trailer.jpg",
};

function shareOgImage(a) {
  if (SHARE_IMAGE_FIX[a.id]) return SHARE_IMAGE_FIX[a.id];
  const raw = String(a.image || "").trim();
  if (!raw) return `${SITE_URL}/vex-avatar.webp`;
  if (/\/embed\//.test(raw) || /\.mp4(\?|$)/i.test(raw)) {
    const emb = raw.match(/\/embed\/([A-Za-z0-9_-]{6,})/);
    if (emb) return `https://i.ytimg.com/vi/${emb[1]}/hqdefault.jpg`;
    return `${SITE_URL}/vex-avatar.webp`;
  }
  return raw;
}

// JSON-LD (schema.org NewsArticle) da página de compartilhamento — é o
// que o Google Notícias usa para entender a matéria. Montado com
// JSON.stringify para escapar corretamente títulos com aspas, e com os
// "<" escapados (\u003c) para que nenhum trecho do título possa fechar
// o <script> antes da hora. Todos os valores vêm do artigo real
// (título, imagem, data e categoria em PT-BR); nada é inventado.
function buildJsonLd(a, image, pageUrl) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: a.title || "VEXGAME NEWS",
    image: image,
    datePublished: a.published_at,
    dateModified: a.published_at,
    author: { "@type": "Organization", name: "VEXGAME NEWS" },
    publisher: {
      "@type": "Organization",
      name: "VEXGAME NEWS",
      logo: { "@type": "ImageObject", url: `${SITE_URL}/vex-avatar.webp` },
    },
    articleSection: a.category || "Notícias",
    inLanguage: "pt-BR",
    mainEntityOfPage: pageUrl,
  };
  return JSON.stringify(ld).replace(/</g, "\\u003c");
}

function buildSharePage(a) {
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  const title = a.title || "VEXGAME NEWS";
  const desc = (a.excerpt || "").trim() || "Notícia de games em português no VEXGAME NEWS.";
  const image = shareOgImage(a);
  const pageUrl = `${SITE_URL}/noticia/${a.id}/`;
  const target = `${SITE_URL}/?noticia=${a.id}`;
  const t = esc(title), d = esc(desc), img = esc(image);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${t} — VEXGAME NEWS</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${pageUrl}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="VEXGAME NEWS">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="${img}">
<meta property="og:url" content="${pageUrl}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${img}">
<script type="application/ld+json">${buildJsonLd(a, image, pageUrl)}</script>
<meta http-equiv="refresh" content="0; url=${target}">
<script>window.location.replace(${JSON.stringify(target)});</script>
<style>body{background:#0b0b14;color:#f2f2f8;font-family:system-ui,sans-serif;text-align:center;padding:40px 16px}a{color:#ff8fa3}</style>
</head>
<body>
<p>Você está sendo levado para a matéria…</p>
<p><a href="${target}">Ler matéria: ${t} →</a></p>
</body>
</html>
`;
}

function writeSharePages(articles) {
  let created = 0, updated = 0, unchanged = 0;
  for (const a of articles) {
    if (!a || a.id == null || !a.title) continue;
    const dir = join(ROOT, "noticia", String(a.id));
    const file = join(dir, "index.html");
    const html = buildSharePage(a);
    let prev = null;
    try {
      if (existsSync(file)) prev = readFileSync(file, "utf-8");
    } catch { prev = null; }
    if (prev === html) { unchanged++; continue; }
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, html);
    if (prev === null) created++;
    else updated++;
  }
  return { created, updated, unchanged };
}

// ------------------------------------------------------------------ main
async function main() {
  console.log(`== VEXGAME NEWS — atualização automática (${new Date().toISOString()}) ==`);

  // 1. Notícias que já estão no site (para não retraduzir nem duplicar).
  let existing = [];
  let existingFull = {};
  const articlesJsonPath = join(existingDir, "articles.json");
  const fullPath = join(existingDir, "full-articles.js");
  if (existsSync(articlesJsonPath)) {
    try {
      existing = JSON.parse(readFileSync(articlesJsonPath, "utf8"));
    } catch { existing = []; }
  }
  if (existsSync(fullPath)) {
    const m = readFileSync(fullPath, "utf8").match(/window\.VEX_FULL\s*=\s*(\{[\s\S]*\});?\s*$/);
    if (m) { try { existingFull = JSON.parse(m[1]); } catch { existingFull = {}; } }
  }
  const seenLinks = new Set(existing.map((a) => normalizeLink(a.link)));
  let maxId = existing.reduce((m, a) => Math.max(m, a.id || 0), 0);
  // Foto do conteúdo ANTES do reparo/backfill: sem ela, a comparação de
  // "sem mudanças" no final compararia a lista já alterada com ela mesma
  // e as capas corrigidas nunca seriam gravadas.
  const existingBefore = JSON.stringify(existing);
  console.log(`Existentes no site: ${existing.length} matérias (maior id: ${maxId})`);

  // 2. Baixar os feeds — gringos e brasileiros.
  const stats = {};
  let fresh = [];
  const allFeeds = [
    ...FEEDS.map((f) => ({ ...f, br: false })),
    ...BR_FEEDS.map((f) => ({ ...f, br: true })),
  ];
  for (const feed of allFeeds) {
    try {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; VEXGAME-NEWS/1.0; +https://fluxosonorooficial.github.io/VEXE-NEWS/)" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      if (!/<item>/i.test(xml)) throw new Error("resposta não é RSS (possível bloqueio anti-robô)");
      const items = parseFeed(xml, feed.source, { br: feed.br, filter: feed.filter });
      stats[feed.source] = { ok: true, items: items.length, br: feed.br };
      fresh.push(...items);
      console.log(`  ${feed.source}${feed.br ? " (BR)" : ""}: ${items.length} itens`);
    } catch (e) {
      stats[feed.source] = { ok: false, error: String(e.message || e), br: feed.br };
      console.log(`  ${feed.source}${feed.br ? " (BR)" : ""}: FALHOU — ${e.message}`);
    }
  }
  if (fresh.length === 0) {
    console.log("ERRO: nenhum feed respondeu. Nada foi alterado.");
    process.exit(1);
  }

  // 3. Deduplicar por link e separar as novas.
  const byLink = new Map();
  for (const item of fresh) if (!byLink.has(item.link)) byLink.set(item.link, item);
  const news = [...byLink.values()]
    .filter((i) => !seenLinks.has(i.link))
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  console.log(`Itens únicos nos feeds: ${byLink.size} | novos (ainda não no site): ${news.length}`);

  // 3b. Mapa link -> capa do RSS (já normalizada, com proxy quando preciso).
  // Serve para as matérias novas e para o backfill das antigas sem capa.
  const rssImageByLink = new Map();
  for (const item of byLink.values()) {
    const img = normalizeImageUrl(item.image, item.link);
    if (img) rssImageByLink.set(item.link, img);
  }
  // Mapa link -> HTML cru do RSS. Nas fontes BR, o corpo em português
  // pode vir daqui sem abrir a página original (Adrenaline, Canaltech
  // e Flow Games já trazem o texto no feed).
  const rssBodyByLink = new Map();
  for (const item of byLink.values()) {
    if (item.source_br && item.rawHtml) rssBodyByLink.set(item.link, item.rawHtml);
  }
  const imageBudget = { startedAt: Date.now(), spent: 0 };
  function imageBudgetLeft() {
    return Date.now() - imageBudget.startedAt < IMAGE_FETCH_BUDGET_MS;
  }
  const imgStats = { newDirect: 0, newWeserv: 0, newOg: 0, newMissing: 0, backfilled: 0, backfillWeserv: 0, backfillFailed: 0, repaired: 0 };
  async function resolveImage(item) {
    // O link salvo no articles.json pode ter "/" no final e o do RSS não
    // (ou vice-versa) — normalizar antes de procurar no mapa, senão
    // a capa do RSS nunca casa com a matéria antiga.
    const key = normalizeLink(item.link);
    // 1º: imagem do RSS (a mais confiável — Kotaku/GameSpot não deixam
    // buscar a página da matéria, que dá 403 para robôs).
    const rssImg = rssImageByLink.get(key) || normalizeImageUrl(item.image, item.link);
    // Capa de vídeo do YouTube: confere se a maxresdefault existe; se
    // for 404, cai para hqdefault (verifyYoutubeThumb só mexe nisso).
    if (rssImg) return { img: await verifyYoutubeThumb(rssImg), viaOg: false };
    // 2º: og:image da página (só se ainda houver orçamento de tempo).
    if (!imageBudgetLeft()) return { img: null, viaOg: false };
    const og = await fetchOgImage(item.link);
    return { img: og ? await verifyYoutubeThumb(og) : null, viaOg: Boolean(og) };
  }
  function tallyNewImage(img, viaOg) {
    if (!img) { imgStats.newMissing++; return; }
    if (viaOg) imgStats.newOg++;
    if (img.includes("images.weserv.nl")) imgStats.newWeserv++;
    else imgStats.newDirect++;
  }

  // 4. Matérias novas: as BR entram direto (já em PT-BR, sem tradução
  // e sem gastar a cota); as gringas passam pela tradução (no máximo
  // MAX_NEW_PER_RUN por rodada — o limite de tradução só conta elas).
  const brNews = news.filter((i) => i.source_br).sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  const foreignNews = news.filter((i) => !i.source_br).sort((a, b) => new Date(b.published_at) - new Date(a.published_at));
  const toTranslate = foreignNews.slice(0, MAX_NEW_PER_RUN);
  const toAddBr = brNews.slice(0, MAX_BR_NEW_PER_RUN);
  const translated = [];
  let translatedCount = 0, failedCount = 0, brCount = 0;
  // 4a. Brasileiras: título e resumo já estão em português — entram como
  // estão, com source_br=true. Sem chamada de tradução, sem cota gasta.
  for (const item of toAddBr) {
    console.log(`  BR (sem tradução): "${item.title.slice(0, 70)}..."`);
    const { img: coverImg, viaOg } = await resolveImage(item);
    tallyNewImage(coverImg, viaOg);
    brCount++;
    translated.push({
      id: ++maxId,
      title: item.title,
      excerpt: item.excerpt || GENERIC_SUMMARY,
      source: item.source,
      source_br: true,
      category: categorize(item.title),
      published_at: item.published_at,
      link: item.link,
      image: coverImg || null,
      has_body: false,
      has_summary: true,
    });
    console.log(`    -> OK (BR): "${item.title.slice(0, 70)}..."${coverImg ? ` | capa: ${coverImg.includes("weserv") ? "weserv" : "direta"}` : " | sem capa (gradiente)"}`);
  }
  if (brNews.length > MAX_BR_NEW_PER_RUN) {
    console.log(`  (${brNews.length - MAX_BR_NEW_PER_RUN} matérias BR novas ficaram para a próxima rodada — limite de ${MAX_BR_NEW_PER_RUN}/rodada)`);
  }
  // 4b. Gringas: traduzir título e resumo para PT-BR.
  for (const item of toTranslate) {
    console.log(`  Traduzindo: "${item.title.slice(0, 70)}..."`);
    if (NO_TRANSLATE) { failedCount++; console.log("    [modo --no-translate: pulada]"); continue; }
    const titlePt = await translatePt(item.title);
    if (!titlePt) {
      // REGRA DO SITE: nada em inglês. Sem título em PT-BR, fica fora
      // desta rodada e é tentada de novo na próxima (o feed ainda tem ela).
      failedCount++;
      console.log("    -> sem tradução, pulada nesta rodada");
      continue;
    }
    let excerptPt = null;
    if (item.excerpt) excerptPt = await translatePt(item.excerpt);
    translatedCount++;
    const { img: coverImg, viaOg } = await resolveImage(item);
    tallyNewImage(coverImg, viaOg);
    translated.push({
      id: ++maxId,
      title: titlePt,
      excerpt: excerptPt || GENERIC_SUMMARY,
      source: item.source,
      category: categorize(item.title),
      published_at: item.published_at,
      link: item.link,
      image: coverImg || null,
      has_body: false,
      has_summary: true,
    });
    console.log(`    -> OK: "${titlePt.slice(0, 70)}..."${coverImg ? ` | capa: ${coverImg.includes("weserv") ? "weserv" : "direta"}` : " | sem capa (gradiente)"}`);
  }
  if (foreignNews.length > MAX_NEW_PER_RUN) {
    console.log(`  (${foreignNews.length - MAX_NEW_PER_RUN} matérias novas ficaram para a próxima rodada — limite de ${MAX_NEW_PER_RUN}/rodada para proteger a cota gratuita)`);
  }
  // Ordem final das novas: mais recentes primeiro (o merge depois ordena
  // por data mesmo; o texto completo usa a fila BR-primeiro/mas novas
  // primeiro, definida na seção 4c).
  translated.sort((a, b) => new Date(b.published_at) - new Date(a.published_at));

  // 4b. Reparar e preencher capas das matérias que já estavam no site.
  // Reparar (sem buscar nada, só reescrever a URL): capa direta de Kotaku
  // ou GameSpot vira weserv — é o caso do herói "Stranger Than Heaven"
  // (id 1222), que tinha a URL direta e aparecia em branco no navegador.
  // Embed de vídeo vira a capa do vídeo; capa que não é imagem (ex.:
  // URL de página HTML) é limpa para o backfill tentar RSS/og:image
  // nesta mesma rodada — nunca fica URL quebrada guardada.
  for (const a of existing) {
    if (!a.image) continue;
    const fixed = normalizeImageUrl(a.image, a.link);
    if (!fixed) {
      console.log(`  Capa inválida removida: "${a.title.slice(0, 60)}..." (${a.source}) — era ${String(a.image).slice(0, 70)}`);
      a.image = null;
      imgStats.repaired++;
      continue;
    }
    const verified = await verifyYoutubeThumb(fixed);
    if (verified !== a.image) { a.image = verified; imgStats.repaired++; }
  }
  // Backfill (até MAX_IMAGE_BACKFILL_PER_RUN por rodada): matérias antigas
  // sem capa tentam primeiro a imagem do RSS desta rodada e, se não houver,
  // a og:image da página. Sem capa encontrada, fica o gradiente.
  const imageless = existing.filter((a) => !a.image);
  const toBackfill = imageless.slice(0, MAX_IMAGE_BACKFILL_PER_RUN);
  for (const a of toBackfill) {
    const { img, viaOg } = await resolveImage(a);
    if (img) {
      a.image = img;
      imgStats.backfilled++;
      if (viaOg) imgStats.newOg++;
      if (img.includes("images.weserv.nl")) imgStats.backfillWeserv++;
      console.log(`  Backfill capa: "${a.title.slice(0, 60)}..." -> ${img.includes("weserv") ? "weserv" : "direta"}`);
    } else {
      imgStats.backfillFailed++;
      console.log(`  Backfill capa: "${a.title.slice(0, 60)}..." -> sem capa encontrada`);
    }
    await sleep(200);
  }
  if (imageless.length > toBackfill.length) {
    console.log(`  (${imageless.length - toBackfill.length} matérias antigas sem capa ficaram para a próxima rodada — limite de ${MAX_IMAGE_BACKFILL_PER_RUN}/rodada)`);
  }
  console.log(`  Capas: novas diretas ${imgStats.newDirect} | novas via weserv ${imgStats.newWeserv} | via og:image ${imgStats.newOg} | novas sem capa ${imgStats.newMissing} | backfill ok ${imgStats.backfilled} (weserv ${imgStats.backfillWeserv}) | backfill sem capa ${imgStats.backfillFailed} | reparadas ${imgStats.repaired}`);

  // 4c. Texto completo em PT-BR — matérias novas e backfill gradual.
  // Limite duro v5: 12 novas + 6 antigas por rodada (era 8+4). O corpo é
  // longo e a tradução gratuita tem cota, mas 2+2 não dava conta quando
  // o agendamento falha e entram ~19 novas de uma vez — o total com
  // texto caía de 62 para 41 e depois para 25 em poucas rodadas. O teto
  // de tempo (BODY_BUDGET_MS, 120s) continua valendo: se estourar, o
  // resto fica para a próxima rodada.
  const bodyStats = { newOk: 0, newBlocked: 0, newNoText: 0, newTransFail: 0, backfillOk: 0, backfillBlocked: 0, backfillNoText: 0, backfillTransFail: 0, skippedRetry: 0 };
  const bodyBudgetStart = Date.now();
  const bodyBudgetLeft = () => Date.now() - bodyBudgetStart < BODY_BUDGET_MS;
  const bodyResults = new Map(); // id -> { body, key_points } ou { retryAfter }
  const retryAfterIso = (hours) => new Date(Date.now() + hours * 3600 * 1000).toISOString();
  function retryBlocked(id) {
    const entry = existingFull[String(id)];
    if (!entry || !entry.body_retry_after) return false;
    if (new Date(entry.body_retry_after).getTime() > Date.now()) { bodyStats.skippedRetry++; return true; }
    return false;
  }
  const BR_SOURCE_NAMES = new Set(["IGN Brasil", "Adrenaline", "Eurogamer PT", "Canaltech", "Flow Games", "EiNerd", "MeuPS", "PSX Brasil", "GameVicio", "Critical Hits"]);
  const isBrArticle = (a) => a.source_br === true || BR_SOURCE_NAMES.has(a.source);
  async function tryFullBody(article, isNew) {
    const label = isNew ? "novo" : "backfill";
    const isBr = isBrArticle(article);
    // v5: o corpo BR vindo do RSS é quase de graça (sem abrir página, sem
    // traduzir) — tenta ele ANTES de checar o orçamento de tempo, para
    // que uma BR nunca perca a vez por falta de orçamento gasto com
    // traduções de corpos gringos.
    if (isBr) {
      const rssHtml = rssBodyByLink.get(normalizeLink(article.link)) || article.rawHtml || null;
      const rssBody = bodyFromRssHtml(rssHtml);
      if (rssBody) {
        console.log(`  Texto completo (${label}): "${article.title.slice(0, 60)}..." (${article.source} — BR)`);
        bodyResults.set(article.id, { body: rssBody, key_points: buildKeyPoints(rssBody) });
        if (isNew) bodyStats.newOk++; else bodyStats.backfillOk++;
        console.log(`    -> OK: texto completo em PT-BR direto do RSS (${rssBody.length} caracteres, sem tradução)`);
        return;
      }
    }
    if (!bodyBudgetLeft()) { console.log(`  Texto completo (${label}): "${article.title.slice(0, 50)}..." -> sem orçamento de tempo nesta rodada`); return; }
    console.log(`  Texto completo (${label}): "${article.title.slice(0, 60)}..." (${article.source}${isBr ? " — BR" : ""})`);
    // BR: corpo já em português — o RSS já foi tentado acima; resta a
    // página original, sem traduzir. O corpo BR conta no limite de 12+6
    // corpos por rodada, mas NÃO no limite de tradução (não há tradução
    // nenhuma aqui).
    if (isBr) {
      const fetched = await fetchBrBody(article.link);
      if (!fetched.ok) {
        const hours = fetched.reason === "blocked" || fetched.reason === "notext" ? BODY_RETRY_BLOCKED_HOURS : BODY_RETRY_TRANSLATE_HOURS;
        bodyResults.set(article.id, { retryAfter: retryAfterIso(hours) });
        if (isNew) { if (fetched.reason === "blocked") bodyStats.newBlocked++; else if (fetched.reason === "notext") bodyStats.newNoText++; else bodyStats.newTransFail++; }
        else { if (fetched.reason === "blocked") bodyStats.backfillBlocked++; else if (fetched.reason === "notext") bodyStats.backfillNoText++; else bodyStats.backfillTransFail++; }
        console.log(`    -> corpo não buscável (${fetched.reason}); fica só com o resumo, nova tentativa em ${hours}h`);
        return;
      }
      bodyResults.set(article.id, { body: fetched.body, key_points: buildKeyPoints(fetched.body) });
      if (isNew) bodyStats.newOk++; else bodyStats.backfillOk++;
      console.log(`    -> OK: texto completo em PT-BR da página original (${fetched.body.length} caracteres, sem tradução)`);
      return;
    }
    const fetched = await fetchArticleBody(article.link);
    if (!fetched.ok) {
      const hours = fetched.reason === "blocked" || fetched.reason === "notext" ? BODY_RETRY_BLOCKED_HOURS : BODY_RETRY_TRANSLATE_HOURS;
      bodyResults.set(article.id, { retryAfter: retryAfterIso(hours) });
      if (isNew) { if (fetched.reason === "blocked") bodyStats.newBlocked++; else if (fetched.reason === "notext") bodyStats.newNoText++; else bodyStats.newTransFail++; }
      else { if (fetched.reason === "blocked") bodyStats.backfillBlocked++; else if (fetched.reason === "notext") bodyStats.backfillNoText++; else bodyStats.backfillTransFail++; }
      console.log(`    -> corpo não buscável (${fetched.reason}); fica só com o resumo, nova tentativa em ${hours}h`);
      return;
    }
    if (!bodyBudgetLeft()) { console.log("    -> sem orçamento de tempo para traduzir o corpo nesta rodada"); return; }
    const bodyPt = await translateBodyToPt(fetched.body);
    if (!bodyPt) {
      bodyResults.set(article.id, { retryAfter: retryAfterIso(BODY_RETRY_TRANSLATE_HOURS) });
      if (isNew) bodyStats.newTransFail++; else bodyStats.backfillTransFail++;
      console.log("    -> tradução do corpo falhou; fica só com o resumo, nova tentativa em 6h");
      return;
    }
    bodyResults.set(article.id, { body: bodyPt, key_points: buildKeyPoints(bodyPt) });
    if (isNew) bodyStats.newOk++; else bodyStats.backfillOk++;
    console.log(`    -> OK: texto completo em PT-BR (${bodyPt.length} caracteres)`);
  }
  // v5 — ordem da fila de texto completo: BR primeiro (o corpo vem do
  // RSS, sem tradução e sem gastar cota), depois as gringas; dentro de
  // cada grupo, as mais novas primeiro. Assim, numa rodada com muitas
  // notícias novas acumuladas, as BR — que são as mais baratas de
  // completar — não ficam esperando atrás das gringas.
  function sortBodyQueue(list) {
    return [...list].sort((a, b) => {
      const aBr = isBrArticle(a) ? 0 : 1;
      const bBr = isBrArticle(b) ? 0 : 1;
      if (aBr !== bBr) return aBr - bBr;
      return new Date(b.published_at) - new Date(a.published_at);
    });
  }
  // Novas: até 12 nesta rodada, BR primeiro, mais novas primeiro.
  const newBodyQueue = sortBodyQueue(translated).slice(0, MAX_FULL_NEW_PER_RUN);
  console.log(`  Fila de texto completo (novas): ${newBodyQueue.length} na vez — BR ${newBodyQueue.filter((a) => isBrArticle(a)).length} | gringas ${newBodyQueue.filter((a) => !isBrArticle(a)).length}`);
  for (const item of newBodyQueue) await tryFullBody(item, true);
  // Backfill: matérias que ficaram sem texto completo, pulando as que
  // estão no período de espera (bloqueio ou falha de tradução recente).
  // Mesma ordem da fila: BR primeiro, mais novas primeiro.
  const backfillCandidates = sortBodyQueue(
    [...existing]
      .filter((a) => !(existingFull[String(a.id)] && existingFull[String(a.id)].body))
      .filter((a) => !translated.some((t) => t.id === a.id))
      .filter((a) => !retryBlocked(a.id))
  ).slice(0, MAX_FULL_BACKFILL_PER_RUN);
  for (const a of backfillCandidates) await tryFullBody(a, false);
  console.log(`  Texto completo: novos ok ${bodyStats.newOk} | novos bloqueados ${bodyStats.newBlocked} | novos sem texto ${bodyStats.newNoText} | novos sem tradução ${bodyStats.newTransFail} | backfill ok ${bodyStats.backfillOk} | backfill bloqueados ${bodyStats.backfillBlocked} | backfill sem texto ${bodyStats.backfillNoText} | backfill sem tradução ${bodyStats.backfillTransFail} | adiados (aguardando retry) ${bodyStats.skippedRetry}`);

  // 5. Montar a lista final: novas traduzidas + antigas, máx. 80.
  const merged = [...translated, ...existing]
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, MAX_ARTICLES);
  const keptIds = new Set(merged.map((a) => String(a.id)));
  const full = {};
  for (const a of merged) {
    const id = String(a.id);
    const br = bodyResults.get(a.id);
    const prev = existingFull[id];
    if (br && br.body) {
      // Texto completo conseguido nesta rodada (novo ou backfill).
      full[id] = { body: br.body, summary: (prev && prev.summary) || a.excerpt, key_points: br.key_points };
    } else if (prev) {
      full[id] = { ...prev };
      if (br && br.retryAfter) full[id].body_retry_after = br.retryAfter;
    } else if (translated.some((t) => t.id === a.id) || (br && br.retryAfter)) {
      full[id] = { summary: a.excerpt, key_points: [] };
      if (br && br.retryAfter) full[id].body_retry_after = br.retryAfter;
    }
  }
  // Remover entradas de matérias que saíram da lista.
  for (const k of Object.keys(full)) if (!keptIds.has(k)) delete full[k];
  // O selo "Matéria completa" do leitor depende de FULL[id].body, não do
  // has_body antigo — sincroniza o campo com a realidade (antes, 60
  // matérias diziam has_body:true sem ter corpo em full-articles.js).
  for (const a of merged) a.has_body = Boolean(full[String(a.id)] && full[String(a.id)].body);

  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const articlesJs =
    `// ${merged.length} notícias em PT-BR — atualizado automaticamente em ${stamp} (Brasília) pelo GitHub Actions.\n` +
    `window.VEX_ARTICLES = ${JSON.stringify(merged)};\n`;
  const fullJs =
    `// Matérias completas em PT-BR — atualizado automaticamente em ${stamp} (Brasília).\n` +
    `// Matérias com "body" abrem com o texto completo em português; as demais trazem o resumo em PT-BR e o link da fonte original. O texto completo chega aos poucos (12 novas + 6 antigas por rodada, BR primeiro). Fontes BR (IGN Brasil, Adrenaline, Eurogamer PT, Canaltech, Flow Games, EiNerd, MeuPS, PSX Brasil, GameVicio e Critical Hits) já publicam em português: entram com texto completo sem tradução.\n` +
    `window.VEX_FULL = ${JSON.stringify(full, null, 0)};\n`;

  const brTotal = merged.filter((a) => isBrArticle(a)).length;
  console.log("== RESUMO ==");
  console.log(`  feeds ok: ${Object.values(stats).filter((s) => s.ok).length}/${allFeeds.length} (gringas ${Object.values(stats).filter((s) => s.ok && !s.br).length}/${FEEDS.length} | BR ${Object.values(stats).filter((s) => s.ok && s.br).length}/${BR_FEEDS.length})`);
  console.log(`  novas encontradas: ${news.length} (BR ${brNews.length} | gringas ${foreignNews.length}) | BR adicionadas: ${brCount} | gringas traduzidas: ${translatedCount} | sem tradução (puladas): ${failedCount}`);
  console.log(`  capas: novas com capa ${imgStats.newDirect + imgStats.newWeserv} (diretas ${imgStats.newDirect}, weserv ${imgStats.newWeserv}, via og:image ${imgStats.newOg}) | novas sem capa ${imgStats.newMissing} | backfill ${imgStats.backfilled} | reparadas ${imgStats.repaired}`);
  console.log(`  texto completo: novos ${bodyStats.newOk} | backfill ${bodyStats.backfillOk} | bloqueados/sem texto ${bodyStats.newBlocked + bodyStats.backfillBlocked + bodyStats.newNoText + bodyStats.backfillNoText} | sem tradução ${bodyStats.newTransFail + bodyStats.backfillTransFail} | adiados ${bodyStats.skippedRetry}`);
  console.log(`  total no site após esta rodada: ${merged.length} (BR ${brTotal} | gringas ${merged.length - brTotal}) (com texto completo: ${merged.filter((a) => a.has_body).length})`);
  // Matérias que ficaram sem capa (ficam com o gradiente no card, nunca
  // com URL quebrada): lista explícita no log para acompanhar.
  const noCover = merged.filter((a) => !a.image);
  if (noCover.length) console.log(`  sem capa no site: ${noCover.length} — ${noCover.map((a) => `${a.id} (${a.source})`).join(", ")}`);
  else console.log("  sem capa no site: 0 — todas as matérias têm imagem.");
  console.log(`  exemplo: ${translated[0] ? `"${translated[0].title}"` : "(nenhuma matéria nova traduzida)"}`);

  if (DRY_RUN) { console.log("  --dry-run: nada foi gravado."); return; }
  // Sem matéria nova traduzida, o conteúdo é idêntico ao anterior:
  // não gravar nada evita 1 commit vazio a cada 5 minutos.
  const sameArticles = JSON.stringify(merged) === existingBefore;
  const sameFull = JSON.stringify(full) === JSON.stringify(existingFull);
  if (sameArticles && sameFull) {
    console.log("  Sem mudanças no conteúdo — nada gravado, nenhum commit.");
    return;
  }
  writeFileSync(join(ROOT, "articles.js"), articlesJs);
  writeFileSync(join(ROOT, "articles.json"), JSON.stringify(merged, null, 2));
  writeFileSync(join(ROOT, "full-articles.js"), fullJs);
  // Sitemap gerado da lista final de artigos, no mesmo ponto em que o
  // conteúdo muda: ele acompanha exatamente o que foi publicado.
  writeFileSync(join(ROOT, "sitemap.xml"), buildSitemap(merged));
  // Feed RSS gerado da mesma lista final, no mesmo ponto: um item por
  // matéria, com link, resumo, data e imagem em PT-BR.
  writeFileSync(join(ROOT, "feed.xml"), buildRss(merged));
  // Páginas de compartilhamento: uma por matéria da lista final, com
  // og:image real — sem elas, Discord/WhatsApp abrem 404 e a prévia
  // sai sem imagem. Só reescreve o que mudou.
  const share = writeSharePages(merged);
  console.log("  Arquivos gravados: articles.js, articles.json, full-articles.js, sitemap.xml, feed.xml");
  console.log(`  Páginas de compartilhamento: ${share.created} novas, ${share.updated} atualizadas, ${share.unchanged} sem mudança (lista: ${merged.length})`);
}

main().catch((e) => { console.error("ERRO FATAL:", e); process.exit(1); });
