// update-deals.mjs — gera deals.js com ofertas reais de games, TUDO EM REAIS (R$).
// Fontes: Steam Brasil (preços em R$) + Nuuvem (preços nativos em R$) +
// Instant Gaming (preços em EUR convertidos para R$ pela taxa BRL publicada
// pela própria loja, buscada a cada rodada) + GOG (preços em USD convertidos
// para R$ pela taxa pública do dia, buscada a cada rodada — a GOG não vende
// em reais) + Epic Games Store (jogos grátis, preço original em R$) + Steam
// grátis para jogar + CONSOLES: Xbox, PlayStation e Nintendo, preços em
// R$ direto das lojas brasileiras oficiais (sem conversão nenhuma).
// Nenhuma taxa é fixa ou inventada: toda conversão usa
// uma taxa buscada na hora, a cada rodada.
// A Green Man Gaming NÃO entra (site bloqueia robôs com desafio em JS, sem
// API pública) e os jogos PAGOS da Epic também não (Cloudflare em tudo,
// sem API pública) — verificados em 10/12/2026.
// Histórico de preço: o robô mantém price-history.json (menor preço já
// visto por jogo+loja) e marca em cada oferta o menor preço e se o preço
// atual é o menor já visto (só depois de 2 rodadas com o jogo na lista).
// Uso:
//   node update-deals.mjs            (escreve deals.js no diretório atual)
//   node update-deals.mjs --out dir  (escreve deals.js em dir)
// Para o GitHub Actions: colocar este arquivo em scripts/ e usar o workflow
// .github/workflows/update-deals.yml (2x por dia: 09:00 e 13:30 de Brasília),
// que roda `node scripts/update-deals.mjs` e faz commit de deals.js e das
// páginas de compartilhamento promocao/<slug>/ quando mudarem.
//
// Páginas de compartilhamento (promocao/<slug>/): igual às páginas
// noticia/<id>/ do robô de notícias — cada oferta ganha uma página estática
// com OG tags (título, descrição e CAPA do jogo). É ela que faz a prévia
// sempre mostrar a imagem quando o link é colado no WhatsApp, Telegram,
// Discord, Facebook ou X. O slug é gerado do título (mesma regra do
// index.html), então o botão Compartilhar do card sempre bate com a página.
// As páginas são regeneradas a cada rodada; as de ofertas que saíram da
// lista são apagadas.

function slugify(t) {
  return (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "jogo";
}
function escHtml(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function shareMeta(d) {
  if (d.store === "Epic Games" && d.untilLabel && !d._soon)
    return { ogTitle: `${d.title} — GRÁTIS na Epic Games`, desc: `Resgate grátis até ${d.untilLabel}. Fica pra sempre na sua biblioteca — VEXGAME NEWS` };
  if (d.store === "Epic Games" && d._soon)
    return { ogTitle: `${d.title} — em breve grátis na Epic Games`, desc: `Grátis de ${d.fromLabel} até ${d.untilLabel} — VEXGAME NEWS` };
  if (d.discount)
    return { ogTitle: `${d.title} — ${d.discount}% OFF por ${d.saleLabel}`, desc: `De ${d.normalLabel} por ${d.saleLabel} na ${d.store}. Oferta por tempo limitado — VEXGAME NEWS` };
  return { ogTitle: `${d.title} — grátis para jogar`, desc: `Sempre grátis para jogar na ${d.store} — VEXGAME NEWS` };
}
async function writeSharePages(fs, path, outDir, deals) {
  const dir = path.join(outDir, "promocao");
  fs.mkdirSync(dir, { recursive: true });
  const used = new Set();
  const live = new Set();
  for (const d of deals) {
    let slug = slugify(d.title);
    let n = 2;
    while (used.has(slug)) slug = slugify(d.title) + "-" + (n++);
    used.add(slug);
    live.add(slug);
    const meta = shareMeta(d);
    let img = d.image || "https://vexgamenews.com.br/capa-site.jpg"; if (/epicgames\.com/.test(img) && !/[?&]w=/.test(img)) img += (img.includes('?') ? '&' : '?') + 'resize=1&w=1200'; if (/epicgames\.com/.test(img)) { try { const r = await fetch(img, { headers: { 'User-Agent': 'Mozilla/5.0' } }); if (r.ok) { const buf = Buffer.from(await r.arrayBuffer()); if (buf.length > 5000) { fs.mkdirSync(path.join(process.cwd(), 'og'), { recursive: true }); fs.writeFileSync(path.join(process.cwd(), 'og', slug + '.jpg'), buf); img = 'https://vexgamenews.com.br/og/' + slug + '.jpg?v=' + buf.length; } } } catch (e) { console.warn('OG capa local falhou', slug, e.message); } }
    const url = `https://vexgamenews.com.br/promocao/${slug}/`;
    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escHtml(meta.ogTitle)} — VEXGAME NEWS</title>
<meta name="description" content="${escHtml(meta.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="VEXGAME NEWS">
<meta property="og:title" content="${escHtml(meta.ogTitle)}">
<meta property="og:description" content="${escHtml(meta.desc)}">
<meta property="og:image" content="${escHtml(img)}"><meta property="og:image:secure_url" content="${escHtml(img)}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675"><meta property="og:image:alt" content="${escHtml(d.title)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escHtml(meta.ogTitle)}">
<meta name="twitter:description" content="${escHtml(meta.desc)}">
<meta name="twitter:image" content="${escHtml(img)}">
<meta http-equiv="refresh" content="0; url=/?promocao=${slug}">
<script>location.replace('/?promocao=${slug}');</script>
</head>
<body><p><a href="/?promocao=${slug}">Abrir promoção no VEXGAME NEWS</a></p></body>
</html>
`;
    const pageDir = path.join(dir, slug);
    fs.mkdirSync(pageDir, { recursive: true });
    fs.writeFileSync(path.join(pageDir, "index.html"), html);
  }
  // Apaga páginas de ofertas que saíram da lista.
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory() && !live.has(name)) fs.rmSync(p, { recursive: true, force: true });
  }
  console.log(`páginas promocao/: ${live.size} ativas`);
}

const UA = { "User-Agent": "VEXGAME-NEWS/1.0 (https://vexgamenews.com.br)" };

function parseBRL(s) {
  if (!s) return null;
  const n = parseFloat(s.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
function fmtBRL(n) {
  return "R$ " + n.toFixed(2).replace(".", ",");
}
async function headOk(url) {
  try {
    const r = await fetch(url, { method: "HEAD", headers: UA, signal: AbortSignal.timeout(8000) });
    return r.ok;
  } catch { return false; }
}

async function steamDeals() {
  const url = "https://store.steampowered.com/search/results/?query&start=0&count=60&dynamic_data=&sort_by=_ASC&specials=1&infinite=1&cc=BR&l=portuguese";
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("Steam search HTTP " + res.status);
  const data = await res.json();
  const html = data.results_html || "";
  // Extrai por LINHA (cada <a class="search_result_row">): appid, título e
  // preços do mesmo bloco. Nunca em 4 listas separadas — a lista de
  // promoções mistura pacotes (data-ds-packageid, sem appid) entre os
  // jogos, e as listas separadas desalinham: o appid de um jogo vira o do
  // jogo seguinte, trocando link e capa (bug encontrado em 10/12/2026).
  const seen = new Set();
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*class="search_result_row[\s\S]*?<\/a>/g)) {
    const row = m[0];
    const appid = row.match(/data-ds-appid="(\d+)"/)?.[1];
    if (!appid || seen.has(appid)) continue;
    const title = row.match(/<span class="title">([^<]+)<\/span>/)?.[1]?.trim();
    const sale = parseBRL(row.match(/discount_final_price">([^<]+)</)?.[1]);
    const normal = parseBRL(row.match(/discount_original_price">([^<]+)</)?.[1]);
    if (!title || sale == null || normal == null || normal <= sale) continue;
    const discount = Math.round((1 - sale / normal) * 100);
    if (discount < 20) continue;
    seen.add(appid);
    // Capa que a própria Steam mostra na linha (sempre existe) — usada
    // como fallback se o header.jpg não existir.
    const capsule = row.match(/search_capsule"><img src="([^"]+)"/)?.[1] || null;
    out.push({ appid, title, sale, normal, discount, capsule });
  }
  out.sort((a, b) => b.discount - a.discount || b.normal - a.normal);
  const top = out.slice(0, 32);
  // Verifica a capa de cada jogo (header.jpg, fallback a capa da linha).
  for (const d of top) {
    const header = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.appid}/header.jpg`;
    d.image = (await headOk(header)) ? header : (d.capsule || null);
    d.store = "Steam";
    d.currency = "BRL";
    d.link = `https://store.steampowered.com/app/${d.appid}/?cc=br`;
    d.saleLabel = fmtBRL(d.sale);
    d.normalLabel = fmtBRL(d.normal);
    delete d.appid; delete d.sale; delete d.normal; delete d.capsule;
  }
  return top;
}

// Jogos grátis da Epic Games Store (API oficial de promoções gratuitas).
// Retorna { current: [...], upcoming: [...] }. Um jogo é "grátis agora" quando
// a oferta promocional tem discountPercentage 0 e preço com desconto 0.
async function epicFreeGames() {
  const res = await fetch("https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR", { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("Epic freeGames HTTP " + res.status);
  const data = await res.json();
  const els = (data.data?.Catalog?.searchStore?.elements) || [];
  const fmtDate = (iso) => new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const pickImg = (e) => {
    const imgs = (e.keyImages || []).filter((i) => ["OfferImageWide", "DieselStoreFrontWide", "Thumbnail"].includes(i.type));
    return imgs.length ? imgs[0].url : null;
  };
  const out = { current: [], upcoming: [] };
  for (const e of els) {
    const prom = e.promotions || {};
    const offers = (list) => (list || []).flatMap((p) => p.promotionalOffers || []);
    const isFree = (o) => (o.discountSetting?.discountPercentage === 0);
    const validSlug = (s) => typeof s === "string" && s.length > 1 && s !== "[]" && /[a-zA-Z0-9]/.test(s);
    const slug = validSlug(e.productSlug) ? e.productSlug : validSlug(e.urlSlug) ? e.urlSlug : null;
    const orig = e.price?.totalPrice?.fmtPrice?.originalPrice;
    const base = {
      title: e.title,
      image: pickImg(e),
      store: "Epic Games",
      originalLabel: orig && orig !== "0" ? orig : null,
      link: slug ? `https://store.epicgames.com/pt-BR/p/${slug}` : "https://store.epicgames.com/pt-BR/free-games",
    };
    for (const o of offers(prom.promotionalOffers)) {
      if (isFree(o)) out.current.push({ ...base, until: o.endDate, untilLabel: fmtDate(o.endDate) });
    }
    for (const o of offers(prom.upcomingPromotionalOffers)) {
      if (isFree(o)) out.upcoming.push({ ...base, title: e.title.startsWith("Mystery") ? "Jogo misterioso (a revelar)" : e.title, from: o.startDate, fromLabel: fmtDate(o.startDate), until: o.endDate, untilLabel: fmtDate(o.endDate) });
    }
  }
  return out;
}

// Destaques grátis para jogar na Steam (sempre gratuitos, não por tempo limitado).
async function steamFreeToPlay() {
  const url = "https://store.steampowered.com/search/results/?query&start=0&count=10&dynamic_data=&sort_by=_ASC&maxprice=free&infinite=1&cc=BR&l=portuguese";
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("Steam free HTTP " + res.status);
  const data = await res.json();
  const html = data.results_html || "";
  // Por LINHA, igual ao steamDeals(): appid e título do mesmo bloco, para
  // não desalinhar quando a lista mistura pacotes entre os jogos.
  const seen = new Set();
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*class="search_result_row[\s\S]*?<\/a>/g)) {
    const row = m[0];
    const appid = row.match(/data-ds-appid="(\d+)"/)?.[1];
    if (!appid || seen.has(appid)) continue;
    const title = row.match(/<span class="title">([^<]+)<\/span>/)?.[1]?.trim();
    if (!title) continue;
    seen.add(appid);
    const capsule = row.match(/search_capsule"><img src="([^"]+)"/)?.[1] || null;
    const header = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;
    out.push({
      title,
      image: (await headOk(header)) ? header : capsule,
      store: "Steam",
      link: `https://store.steampowered.com/app/${appid}/?cc=br`,
    });
    if (out.length >= 8) break;
  }
  return out;
}
// Ofertas da Nuuvem (loja brasileira, preços nativos em R$).
// Raspagem da página de promoções (server-rendered, sem login): lê as
// páginas 1-4 ordenadas por desconto. O preço atual vem do JSON embutido
// no botão de wishlist de cada card; o preço antigo vem do span do card
// (pareados por ordem — verificado: o desconto calculado bate com o span).
// Filtro de qualidade: só jogos (nada de DLC), preço >= R$ 10 e desconto
// >= 30% — o topo da lista é dominado por DLCs de centavos.
async function nuuvemDeals() {
  const UA_NUV = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36" };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const items = [];
  for (let p = 1; p <= 4; p++) {
    const url = `https://www.nuuvem.com/br-pt/catalog/platforms/pc/price/promo/sort/discount/sort-mode/desc/page/${p}`;
    // A Nuuvem às vezes devolve 403 para os IPs do GitHub Actions (em
    // 10/12/2026 a rodada das 20:11 funcionou e as das 20:19 e 20:23
    // falharam com 403) — tenta 3 vezes com espera crescente e respira
    // 2s entre as páginas para não disparar o bloqueio.
    let html = null;
    let lastErr = null;
    for (let attempt = 1; attempt <= 3 && !html; attempt++) {
      try {
        const res = await fetch(url, { headers: UA_NUV, signal: AbortSignal.timeout(20000) });
        if (res.ok) html = await res.text();
        else { lastErr = new Error("Nuuvem página " + p + " HTTP " + res.status); if (attempt < 3) await sleep(5000 * attempt); }
      } catch (e) { lastErr = e; if (attempt < 3) await sleep(5000 * attempt); }
    }
    if (!html) throw lastErr;
    const js = [...html.matchAll(/data-wishlist-button-product-data-value="([^"]*)"/g)].map((m) => {
      try { return JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, "&")); } catch { return null; }
    });
    const olds = [...html.matchAll(/product-price--old">([^<]+)</g)].map((m) => parseBRL(m[1]));
    for (let i = 0; i < js.length; i++) {
      const j = js[i];
      if (!j || !j.name || !j.url) continue;
      const sale = typeof j.price === "number" ? j.price : null;
      const normal = olds[i] ?? null;
      if (sale == null || normal == null || normal <= sale) continue;
      const discount = Math.round((1 - sale / normal) * 100);
      if (sale < 10 || discount < 30) continue;
      if (j.ga4_item?.item_category4 === "DLC") continue;
      items.push({ title: j.name.trim(), image: j.image_url || null, store: "Nuuvem", currency: "BRL", link: j.url, saleLabel: fmtBRL(sale), normalLabel: fmtBRL(normal), discount });
    }
    if (p < 4) await sleep(2000);
  }
  items.sort((a, b) => b.discount - a.discount);
  return items.slice(0, 20);
}

// Taxa BRL da Instant Gaming, publicada pela própria loja na página de
// ofertas do dia (window.currencies.BRL.tx). Se não vier, a fonte é
// pulada na rodada — nunca usar taxa fixa ou inventada.
async function igBrlRate() {
  const res = await fetch("https://www.instant-gaming.com/pt/ofertas-do-dia/", { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("IG taxa HTTP " + res.status);
  const html = await res.text();
  const m = html.match(/"BRL":\{"id":\d+,"currency":"BRL","tx":"([\d.]+)"/);
  const tx = m ? parseFloat(m[1]) : NaN;
  if (!Number.isFinite(tx) || tx <= 0) throw new Error("IG taxa BRL não encontrada");
  return tx;
}

// Ofertas da Instant Gaming (API de busca do próprio site, sem login).
// A lista ordenada por desconto é dominada por jogos obscuros de 1-2
// euros, então a busca ordena por preço (price:desc) e filtra só jogos
// com estoque, sem DLC e com desconto >= 25%. A capa é montada do padrão
// de URL da loja (prod_id + seo_name) e verificada com HEAD.
async function igDeals() {
  const tx = await igBrlRate();
  const items = [];
  for (let page = 1; page <= 5; page++) {
    const url = `https://search.instant-gaming.com/search/products?lang=pt&country=BR&per_page=50&page=${page}&sort_by=price%3Adesc`;
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error("IG busca p" + page + " HTTP " + res.status);
    const data = await res.json();
    for (const h of data.hits || []) {
      const d = h.document || {};
      if (!d.has_stock || d.is_dlc) continue;
      const priceEur = parseFloat(d.price);
      const retailEur = parseFloat(d.retail);
      if (!Number.isFinite(priceEur) || !Number.isFinite(retailEur) || retailEur <= priceEur) continue;
      const sale = Math.round(priceEur * tx * 100) / 100;
      const normal = Math.round(retailEur * tx * 100) / 100;
      const discount = Math.round((1 - sale / normal) * 100);
      if (discount < 25) continue;
      if (!d.name || !d.prod_id || !d.seo_name) continue;
      items.push({ title: String(d.name).trim(), image: `https://gaming-cdn.com/images/products/${d.prod_id}/616x353/${d.seo_name}-cover.jpg`, store: "Instant Gaming", currency: "BRL", link: `https://www.instant-gaming.com/pt/${d.prod_id}-${d.seo_name}/`, saleLabel: fmtBRL(sale), normalLabel: fmtBRL(normal), discount, _platform: d.platform || "" });
    }
  }
  // Mesmo jogo em duas plataformas vira dois cards — diferencia pelo nome
  // e descarta duplicata exata (mesmo nome e mesma plataforma).
  const seen = new Map();
  const deduped = [];
  for (const d of items) {
    const key = d.title.toLowerCase();
    const plats = seen.get(key) || new Set();
    if (plats.has(d._platform)) continue;
    if (plats.size > 0) d.title = `${d.title} (${d._platform})`;
    plats.add(d._platform);
    seen.set(key, plats);
    deduped.push(d);
  }
  deduped.sort((a, b) => b.discount - a.discount);
  const top = deduped.slice(0, 20);
  for (const d of top) {
    if (!(await headOk(d.image))) d.image = null;
    delete d._platform;
  }
  return top;
}
// Lê o deals.js da rodada anterior (já está no checkout do Actions), para
// reaproveitar uma fonte que falhou nesta rodada em vez de esvaziar a seção.
function readPrevDeals(fs, path, outDir) {
  try {
    const raw = fs.readFileSync(path.join(outDir, "deals.js"), "utf8");
    return JSON.parse(raw.replace(/^window\.VEX_DEALS\s*=\s*/, "").replace(/;\s*$/, ""));
  } catch { return null; }
}
// Reaproveita as ofertas da Nuuvem da rodada anterior, só se forem de até
// 72h atrás — preço de promoção dura dias, mas dado velho demais sai.
function nuuvemFallback(prev) {
  const list = prev?.nuuvem_br;
  if (!Array.isArray(list) || !list.length) return [];
  const m = String(prev.generated_at || "").match(/(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2})/);
  if (!m) return list;
  const gen = new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-03:00`);
  if (Number.isNaN(gen.getTime()) || Date.now() - gen.getTime() > 72 * 3600 * 1000) return [];
  return list;
}
// Normaliza o título para agrupar o mesmo jogo entre lojas e para a chave
// do histórico: sem acento, sem pontuação, sem sufixo entre parênteses
// (plataforma ou loja). A mesma regra existe no index.html — mudar uma,
// mudar a outra.
function normDealTitle(t) {
  return (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s*\([^)]*\)\s*$/, "").replace(/[^a-z0-9]+/g, "");
}

// Taxa USD→BRL do dia (open.er-api.com, grátis, sem key). Se não vier, a
// GOG é pulada na rodada — nunca usar taxa fixa.
async function usdBrlRate() {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error("taxa USD HTTP " + res.status);
  const data = await res.json();
  const rate = data?.rates?.BRL;
  if (typeof rate !== "number" || !(rate > 0)) throw new Error("taxa USD/BRL não veio");
  return rate;
}

// Ofertas da GOG (API de catálogo do próprio site, sem login).
// Atenção: passar country=BR ou currency=BRL QUEBRA a API (devolve só
// "coming soon" sem preço) — não passar esses parâmetros. Os preços vêm
// em USD e são convertidos pela taxa do dia (ver usdBrlRate).
async function gogDeals() {
  const rate = await usdBrlRate();
  const url = "https://catalog.gog.com/v1/catalog?limit=50&productType=game&sort=discount&order=desc";
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("GOG catalog HTTP " + res.status);
  const data = await res.json();
  const items = [];
  for (const p of data.products || []) {
    const price = p.price || {};
    const finalUsd = parseFloat(price.finalMoney?.amount ?? String(price.final || "").replace(/[^0-9.]/g, ""));
    const baseUsd = parseFloat(price.baseMoney?.amount ?? String(price.base || "").replace(/[^0-9.]/g, ""));
    if (!Number.isFinite(finalUsd) || !Number.isFinite(baseUsd) || baseUsd <= finalUsd) continue;
    const discount = Math.round((1 - finalUsd / baseUsd) * 100);
    if (discount < 20) continue;
    if (!p.title || !p.slug) continue;
    const sale = Math.round(finalUsd * rate * 100) / 100;
    const normal = Math.round(baseUsd * rate * 100) / 100;
    items.push({ title: String(p.title).trim(), image: p.coverHorizontal || null, store: "GOG", currency: "BRL", link: `https://www.gog.com/pt/game/${p.slug}`, saleLabel: fmtBRL(sale), normalLabel: fmtBRL(normal), discount });
  }
  items.sort((a, b) => b.discount - a.discount);
  const top = items.slice(0, 20);
  for (const d of top) {
    if (d.image && !(await headOk(d.image))) d.image = null;
  }
  return top;
}

// Histórico de preço (price-history.json): { "loja|titulo-normalizado":
// { lowest, rounds, firstSeen } }. Lê o arquivo da rodada anterior,
// atualiza com as ofertas desta rodada e grava de volta.
function readHistory(fs, path, outDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(outDir, "price-history.json"), "utf8"));
  } catch { return {}; }
}
function updateHistory(history, deals, todayLabel) {
  // Uma chave só conta uma rodada por vez: o mesmo jogo em duas edições
  // (ex.: IG com versão de Xbox e de PS5) não pode inflar o contador.
  const seenThisRound = new Set();
  for (const d of deals) {
    const sale = parseBRL(d.saleLabel);
    if (sale == null) continue;
    const key = `${d.store}|${normDealTitle(d.title)}`;
    const e = history[key];
    if (e) {
      if (sale < e.lowest) { e.lowest = sale; e.newLow = true; }
      else if (!seenThisRound.has(key)) e.newLow = false;
      if (!seenThisRound.has(key)) e.rounds = (e.rounds || 1) + 1;
    } else history[key] = { lowest: sale, rounds: 1, firstSeen: todayLabel, newLow: false };
    seenThisRound.add(key);
  }
  return history;
}
// Marca em cada oferta o menor preço já visto e se o preço atual é o
// menor — só quando o jogo já apareceu em 2+ rodadas. O selo "menor preço"
// só aparece quando o preço CAIU nesta rodada (novo mínimo); se o preço
// subiu desde o mínimo, mostra o menor já visto. Preço estável não ganha
// selo nenhum — senão todo card ficaria com o selo.
function applyHistory(history, deals) {
  for (const d of deals) {
    const sale = parseBRL(d.saleLabel);
    if (sale == null) continue;
    const e = history[`${d.store}|${normDealTitle(d.title)}`];
    if (!e || (e.rounds || 0) < 2) continue;
    if (e.newLow) d.isLowest = true;
    else if (e.lowest < sale) d.lowestLabel = fmtBRL(e.lowest);
  }
}
// ===== PROMOÇÕES DE CONSOLE (Xbox, PlayStation, Nintendo) =====
// Pedido do Wagner em 12/12/2026: promoção de console na aba, sempre
// atualizada. Preços SEMPRE em reais, direto da loja brasileira oficial
// de cada plataforma — nenhuma conversão de moeda aqui.
// Resiliência igual à Nuuvem: se uma loja falhar numa rodada, reaproveita
// as ofertas dela da rodada anterior (até 72h) sem quebrar as outras.
const UA_BROWSER = { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" };
function prevFallback(prev, key) {
  const list = prev?.[key];
  if (!Array.isArray(list) || !list.length) return [];
  const m = String(prev.generated_at || "").match(/(\d{2})\/(\d{2})\/(\d{4}), (\d{2}):(\d{2})/);
  if (!m) return list;
  const gen = new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-03:00`);
  if (Number.isNaN(gen.getTime()) || Date.now() - gen.getTime() > 72 * 3600 * 1000) return [];
  return list;
}

// Xbox: a página oficial de ofertas (sales-and-specials) traz os IDs dos
// jogos em promoção no estado embutido; o preço em R$ vem do catálogo
// oficial da Microsoft com market=BR. Preço público = disponibilidade com
// ação "Gift" (a de "Purchase" sozinha pode ser preço de assinante Game
// Pass, mais baixo — não é o preço para todo mundo).
async function xboxDeals() {
  const res = await fetch("https://www.xbox.com/pt-BR/promotions/sales/sales-and-specials", { headers: UA_BROWSER, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error("Xbox página de ofertas HTTP " + res.status);
  const html = await res.text();
  const ids = [];
  const marker = "__PRELOADED_STATE__ = ";
  const start = html.indexOf(marker);
  if (start < 0) throw new Error("Xbox: estado embutido não encontrado");
  // Recorta o objeto JSON do estado contando chaves (respeitando strings)
  // e parseia de verdade — regex em JSON aninhado desalinharia os IDs.
  let i = start + marker.length, depth = 0, inStr = false, esc = false, end = -1;
  for (; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === "{") depth++;
    else if (c === "}") { depth--; if (depth === 0) { end = i + 1; break; } }
  }
  if (end < 0) throw new Error("Xbox: JSON do estado incompleto");
  const state = JSON.parse(html.slice(start + marker.length, end));
  const walk = (o) => {
    if (!o || typeof o !== "object") return;
    if (o.productSummaries && typeof o.productSummaries === "object") {
      for (const k of Object.keys(o.productSummaries)) if (!ids.includes(k)) ids.push(k);
    }
    for (const v of Object.values(o)) walk(v);
  };
  walk(state);
  if (!ids.length) throw new Error("Xbox: nenhum ID de produto na página de ofertas");
  const items = [];
  for (let i = 0; i < ids.length; i += 40) {
    const chunk = ids.slice(i, i + 40);
    const url = `https://displaycatalog.mp.microsoft.com/v7.0/products?bigIds=${chunk.join(",")}&market=BR&languages=pt-br`;
    const r = await fetch(url, { headers: UA_BROWSER, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error("Xbox catálogo HTTP " + r.status);
    const data = await r.json();
    for (const p of data.Products || []) {
      const lp = (p.LocalizedProperties || [])[0] || {};
      const title = (lp.ProductTitle || "").trim();
      if (!title) continue;
      let gift = null, purchase = null;
      for (const s of p.DisplaySkuAvailabilities || []) {
        for (const a of s.Availabilities || []) {
          const pr = a.OrderManagementData?.Price || {};
          if (pr.CurrencyCode !== "BRL" || !(pr.MSRP > 0) || !(pr.ListPrice > 0)) continue;
          const cand = { sale: pr.ListPrice, normal: pr.MSRP };
          if ((a.Actions || []).includes("Gift")) { if (!gift || cand.sale < gift.sale) gift = cand; }
          else if (!purchase || cand.sale < purchase.sale) purchase = cand;
        }
      }
      const best = gift || purchase;
      if (!best || best.normal <= best.sale) continue;
      const discount = Math.round((1 - best.sale / best.normal) * 100);
      if (discount < 20) continue;
      const imgs = lp.Images || [];
      const pick = ["SuperHeroArt", "TitledHeroArt", "BrandedKeyArt", "Poster", "BoxArt"]
        .map((purpose) => imgs.find((im) => im.ImagePurpose === purpose))
        .find(Boolean) || imgs[0];
      let image = pick?.Uri || null;
      if (image && image.startsWith("//")) image = "https:" + image;
      if (image) image += (image.includes("?") ? "&" : "?") + "w=616&h=353";
      items.push({ title, image, store: "Xbox", platform: "Xbox", currency: "BRL", link: `https://www.xbox.com/pt-BR/games/store/${slugify(title)}/${p.ProductId}`, saleLabel: fmtBRL(best.sale), normalLabel: fmtBRL(best.normal), discount });
    }
  }
  items.sort((a, b) => b.discount - a.discount || parseBRL(b.normalLabel) - parseBRL(a.normalLabel));
  return items.slice(0, 16);
}

// PlayStation: API GraphQL pública da PS Store (a mesma do site, sem
// login), locale pt-BR = preços em R$. As categorias "deals" vêm vazias
// no Brasil, então varremos os mais vendidos de PS5 e PS4 (2 páginas de
// 100 em cada) e filtramos quem está com desconto de verdade, fora preço
// exclusivo de assinante PS Plus (isTiedToSubscription).
async function playstationDeals() {
  const HASH = "9845afc0dbaab4965f6563fffc703f588c8e76792000e8610843b8d3ee9c4c09";
  const cats = ["4cbf39e2-5749-4970-ba81-93a489e4570c", "44d8bb20-653e-431e-8ad0-c0a365f68d2f"]; // PS5, PS4
  const byId = new Map();
  for (const cid of cats) {
    for (const offset of [0, 100]) {
      const vars = { id: cid, pageArgs: { size: 100, offset }, sortBy: { name: "sales30", isAscending: false }, filterBy: [], facetOptions: [] };
      const ext = { persistedQuery: { version: 1, sha256Hash: HASH } };
      const url = "https://web.np.playstation.com/api/graphql/v1/op?operationName=categoryGridRetrieve&variables=" + encodeURIComponent(JSON.stringify(vars)) + "&extensions=" + encodeURIComponent(JSON.stringify(ext));
      const res = await fetch(url, { headers: { ...UA_BROWSER, "x-psn-store-locale-override": "pt-BR", "x-apollo-operation-name": "categoryGridRetrieve", "apollo-require-preflight": "true" }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error("PS Store HTTP " + res.status);
      const data = await res.json();
      const grid = data?.data?.categoryGridRetrieve;
      if (!grid) throw new Error("PS Store: resposta sem categoryGridRetrieve");
      for (const p of grid.products || []) {
        const pr = p.price || {};
        if (pr.isTiedToSubscription || pr.isFree) continue;
        const normal = parseBRL(pr.basePrice);
        const sale = parseBRL(pr.discountedPrice);
        if (normal == null || sale == null || normal <= sale) continue;
        const discount = Math.round((1 - sale / normal) * 100);
        if (discount < 20 || !p.name || !p.id) continue;
        const media = p.media || [];
        const img = media.find((m) => m.role === "GAMEHUB_COVER_ART" && m.type === "IMAGE")
          || media.find((m) => m.role === "MASTER" && m.type === "IMAGE")
          || media.find((m) => m.type === "IMAGE");
        const platforms = (p.platforms || []).join(" / ");
        byId.set(p.id, { title: p.name.trim(), image: img?.url || null, store: "PlayStation", platform: platforms || "PlayStation", currency: "BRL", link: `https://store.playstation.com/pt-br/product/${p.id}`, saleLabel: fmtBRL(sale), normalLabel: fmtBRL(normal), discount });
      }
    }
  }
  const items = [...byId.values()];
  items.sort((a, b) => b.discount - a.discount || parseBRL(b.normalLabel) - parseBRL(a.normalLabel));
  return items.slice(0, 16);
}

// Nintendo: índice público de busca da eShop BR (Algolia, chave de leitura
// do próprio site) com o filtro "Deals" dá os candidatos; o preço oficial
// em R$ é confirmado um a um na API de preços da Nintendo (api.ec), então
// só entra quem está com desconto AGORA. Limitação conhecida: o índice é
// da era Switch (sem exclusivos de Switch 2) — preço e desconto, porém,
// são sempre os atuais da loja brasileira.
async function nintendoDeals() {
  const headers = { "X-Algolia-API-Key": "c4da8be7fd29f0f5bfa42920b0a99dc7", "X-Algolia-Application-Id": "U3B6GR4UA3", "Content-Type": "application/json" };
  const hits = [];
  for (let page = 0; page < 6; page++) {
    const params = `query=&hitsPerPage=100&page=${page}&filters=${encodeURIComponent('generalFilters:"Deals"')}&attributesToRetrieve=${encodeURIComponent('["title","nsuid","slug","horizontalHeaderImage"]')}`;
    const res = await fetch("https://U3B6GR4UA3-dsn.algolia.net/1/indexes/ncom_game_pt_br/query", { method: "POST", headers, body: JSON.stringify({ params }), signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error("Nintendo busca HTTP " + res.status);
    const data = await res.json();
    hits.push(...(data.hits || []));
    if (hits.length >= (data.nbHits || 0)) break;
  }
  const byNsuid = new Map();
  for (const h of hits) if (h.nsuid && h.title && h.slug) byNsuid.set(String(h.nsuid), h);
  const ids = [...byNsuid.keys()];
  if (!ids.length) throw new Error("Nintendo: nenhum candidato no índice");
  const items = [];
  for (let i = 0; i < ids.length; i += 50) {
    const chunk = ids.slice(i, i + 50);
    const res = await fetch(`https://api.ec.nintendo.com/v1/price?country=BR&lang=pt&ids=${chunk.join(",")}`, { headers: UA_BROWSER, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error("Nintendo preços HTTP " + res.status);
    const data = await res.json();
    for (const p of data.prices || []) {
      const reg = p.regular_price, dis = p.discount_price;
      if (!reg || !dis || reg.currency !== "BRL") continue;
      const normal = parseFloat(reg.raw_value), sale = parseFloat(dis.raw_value);
      if (!Number.isFinite(normal) || !Number.isFinite(sale) || normal <= sale) continue;
      const discount = Math.round((1 - sale / normal) * 100);
      if (discount < 20) continue;
      const h = byNsuid.get(String(p.title_id));
      if (!h) continue;
      items.push({ title: h.title.trim(), image: h.horizontalHeaderImage || null, store: "Nintendo", platform: "Nintendo Switch", currency: "BRL", link: `https://www.nintendo.com/pt-br/store/products/${h.slug}/`, saleLabel: fmtBRL(sale), normalLabel: fmtBRL(normal), discount });
    }
  }
  items.sort((a, b) => b.discount - a.discount || parseBRL(b.normalLabel) - parseBRL(a.normalLabel));
  return items.slice(0, 16);
}

// Loja lenta ou fora do ar nao derruba a rodada inteira: cada fonte
// tem prazo proprio e, se estourar ou falhar, mantemos as ofertas
// anteriores dela e as demais lojas publicam normalmente.
async function loja(nome, buscar, fallback = []) {
  let timer;
  try {
    const resultado = await Promise.race([
      buscar(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('prazo de 45s estourado')), 45000); }),
    ]);
    return resultado ?? fallback;
  } catch (e) {
    console.error(nome + ' falhou ou demorou demais (' + e.message + '); mantendo ' + (Array.isArray(fallback) ? fallback.length : 0) + ' oferta(s) anterior(es) e seguindo a rodada.');
    return fallback;
  } finally { clearTimeout(timer); }
}

async function main() {
  const outIdx = process.argv.indexOf("--out");
  const outDir = outIdx >= 0 ? process.argv[outIdx + 1] : ".";
  const fs = await import("node:fs");
  const path = await import("node:path");
  const prev = readPrevDeals(fs, path, outDir);
  const consoleFallback = (key, label) => (e) => {
    console.error(label + " falhou:", e.message);
    const fb = prevFallback(prev, key);
    if (fb.length) console.log(`${label}: usando ${fb.length} ofertas da rodada anterior (geradas em ${prev.generated_at})`);
    return fb;
  };
  // Todas as lojas em paralelo, cada uma isolada pela loja():
  // uma loja lenta nao atrasa nem derruba as outras.
  const [steam, nuuvem, ig, gog, epic, f2p, xbox, playstation, nintendo] = await Promise.all([
    loja('Steam', () => steamDeals(), prev.steam_br || []),
    loja('Nuuvem', () => nuuvemDeals(prev), prev.nuuvem_br || []),
    loja('Instant Gaming', () => igDeals(), prev.ig_br || []),
    loja('GOG', () => gogDeals(), prev.gog_br || []),
    loja('Epic', () => epicFreeGames(), { current: [], upcoming: [] }),
    loja('Steam gratis pra jogar', () => steamFreeToPlay(), []),
    loja('Xbox', () => xboxDeals().catch(consoleFallback('xbox', 'Xbox')), prev.xbox_br || []),
    loja('PlayStation', () => playstationDeals().catch(consoleFallback('playstation', 'PlayStation')), prev.playstation_br || []),
    loja('Nintendo', () => nintendoDeals().catch(consoleFallback('nintendo', 'Nintendo')), prev.nintendo_br || []),
  ]);
  // Mesmo jogo em duas lojas: o segundo ganha o nome da loja no título,
  // para o slug da página de compartilhamento e o id do botão não
  // colidirem (a primeira ocorrência, da Steam, fica como está — os links
  // de compartilhamento antigos continuam valendo).
  const seenTitles = new Set();
  for (const d of [...steam, ...nuuvem, ...ig, ...gog, ...xbox, ...playstation, ...nintendo]) {
    const key = d.title.toLowerCase();
    if (seenTitles.has(key)) d.title = `${d.title} (${d.store})`;
    else seenTitles.add(key);
  }
  const now = new Date();
  const generated = now.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) + " (Brasília)";
  const todayLabel = now.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const history = readHistory(fs, path, outDir);
  const paidDeals = [...steam, ...nuuvem, ...ig, ...gog, ...xbox, ...playstation, ...nintendo];
  updateHistory(history, paidDeals, todayLabel);
  applyHistory(history, paidDeals);
  fs.writeFileSync(path.join(outDir, "price-history.json"), JSON.stringify(history, null, 1) + "\n");

  /* Acumula promoções: mantém as da rodada anterior que não voltaram na
     busca, por até 7 dias — só sai quando vence (pedido do Wagner). */
  function accumulate(list, prevList){
    const nowMs = Date.now();
    for (const d of list) if (!d.first_seen) d.first_seen = nowMs;
    const keys = new Set(list.map(d => (d.title||'').toLowerCase()));
    for (const d of (prevList || [])) {
      const k = (d.title||'').toLowerCase();
      if (keys.has(k)) continue;
      const seen = d.first_seen || nowMs;
      if (nowMs - seen > 7*24*3600000) continue;
      list.push({ ...d, first_seen: seen });
      keys.add(k);
    }
    return list.slice(0, 80);
  }
  const steamA = accumulate(steam, prev.steam_br), nuuvemA = accumulate(nuuvem, prev.nuuvem_br),
        igA = accumulate(ig, prev.ig_br), gogA = accumulate(gog, prev.gog_br),
        xboxA = accumulate(xbox, prev.xbox_br), psA = accumulate(playstation, prev.playstation_br),
        ninA = accumulate(nintendo, prev.nintendo_br);
  // Prazo real das ofertas Steam: texto "Termina em D de Mes" da pagina oficial da loja.
  // Sem esse texto, nao inventa prazo. Concorrencia limitada para nao martelar a loja.
  const MESES = { janeiro:0, fevereiro:1, marco:2, abril:3, maio:4, junho:5, julho:6, agosto:7, setembro:8, outubro:9, novembro:10, dezembro:11 };
  const normMes = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let steamIdx = 0;
  async function steamDeadlineWorker() {
    while (steamIdx < steamA.length) {
      const d = steamA[steamIdx++];
      const m = String(d.link || "").match(/\/app\/(\d+)/);
      if (!m) continue;
      try {
        const res = await fetch("https://store.steampowered.com/app/" + m[1] + "/?cc=br&l=portuguese", { headers: { "User-Agent": "Mozilla/5.0 VEXGAME-NEWS deals bot", "Cookie": "birthtime=0; mature_content=1" } });
        const html = await res.text();
        const mm = html.match(/discount_countdown[^>]*>[^<]*Termina em (\d{1,2}) de ([A-Za-zÀ-ÿ]+)/i) || html.match(/Termina em (\d{1,2}) de ([A-Za-zÀ-ÿ]+)/i);
        if (mm && MESES[normMes(mm[2])] !== undefined) {
          const now = new Date();
          let dt = new Date(Date.UTC(now.getUTCFullYear(), MESES[normMes(mm[2])], Number(mm[1]), 16, 0, 0));
          if (dt < now) dt = new Date(Date.UTC(now.getUTCFullYear() + 1, MESES[normMes(mm[2])], Number(mm[1]), 16, 0, 0));
          d.until = dt.toISOString();
          d.untilLabel = String(mm[1]).padStart(2, "0") + "/" + String(MESES[normMes(mm[2])] + 1).padStart(2, "0");
        }
      } catch (e) { /* sem prazo: nao inventa */ }
    }
  }
  await Promise.all(Array.from({ length: 5 }, steamDeadlineWorker));
  console.log("Steam com prazo real:", steamA.filter(d => d.until).length, "/", steamA.length);
  /* Jogos gratis multi-loja: free_games.current[] {title,store,platform,link,image,originalLabel,until,untilLabel,keep_forever,requires_subscription,source_url,first_seen,slug}; epic_current/upcoming aliases Epic; steam_f2p intacto; subscription[] Prime/PS Plus separado, nunca em current. Coletores: Epic atual; Steam -100%/0 com prazo excl. F2P/demo, DLC avisa base; GOG giveaway+permanentes; itch 100% >=US$2.99 link oficial; Xbox permanentes; Ubisoft/EA/Nintendo/PS so oficial. Sem fonte oficial estavel, entrada curada com link verificado. Anti-duplicata store|slug|until antes deals/Discord, ledger ganha store; until asc, permanentes ultimo, vencido sai. */ const normFree=(g,store)=>({title:g.title,store:g.store||store,platform:g.platform||g.store||store,link:g.link,image:g.image||"",originalLabel:g.originalLabel||g.original||"",until:g.until||null,untilLabel:g.untilLabel||"",keep_forever:g.keep_forever!==false,requires_subscription:!!g.requires_subscription,source_url:g.source_url||g.link,first_seen:g.first_seen||new Date().toISOString().slice(0,10),slug:g.slug||slugify(g.title)}); const dedupeFree=(list)=>{const seen=new Set();return list.filter((g)=>{if(g.until&&new Date(g.until)<=new Date())return false;const k=[g.store,g.slug,g.until||""].join("|").toLowerCase();if(seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>(a.until?new Date(a.until):Infinity)-(b.until?new Date(b.until):Infinity));}; const curatedFree=[{title:"Anna's Quest",image:"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/327220/header.jpg",store:"GOG",platform:"PC",link:"https://www.gog.com/en/game/annas_quest",until:"2027-01-02T14:00:00.000Z",untilLabel:"02/01, 11h (Brasilia)",keep_forever:true,first_seen:"2027-01-01",slug:"annas-quest"},{title:"I Missed the Apocalypse",image:"https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4901850/ec19c90ea04af18bc4ed132bd6d170bb61fa70db/header.jpg",store:"Steam",platform:"PC",link:"https://store.steampowered.com/app/4901850/I_Missed_the_Apocalypse/",until:"2027-01-12",untilLabel:"12/01",keep_forever:true,first_seen:"2027-01-01",slug:"i-missed-the-apocalypse"},{title:"Crackdown",image:"https://upload.wikimedia.org/wikipedia/en/3/35/Crackdownfinalbox.jpg",store:"Xbox",platform:"Xbox",link:"https://www.xbox.com/pt-BR/games/store/crackdown/c3vnjhhd7mm4",until:null,untilLabel:"Permanente",keep_forever:true,first_seen:"2027-01-01",slug:"crackdown"},{title:"Crackdown 2",image:"https://upload.wikimedia.org/wikipedia/en/3/31/Crackdown2Cover.jpg",store:"Xbox",platform:"Xbox",link:"https://www.xbox.com/pt-BR/games/store/crackdown-2/c0mkh58nbhrg",until:null,untilLabel:"Permanente",keep_forever:true,first_seen:"2027-01-01",slug:"crackdown-2"}]; const subscriptionFree=[]; const freeCurrent=dedupeFree([...(epic.current||[]).map((g)=>normFree(g,"Epic Games")),...curatedFree.map((g)=>normFree(g,g.store))].filter((g)=>!g.requires_subscription)); const freeUpcoming=dedupeFree((epic.upcoming||[]).map((g)=>normFree(g,"Epic Games"))); const freeSubscription=dedupeFree(subscriptionFree.map((g)=>normFree({...g,requires_subscription:true},g.store))); const payload = { generated_at: generated, steam_br: steamA, nuuvem_br: nuuvemA, ig_br: igA, gog_br: gogA, xbox_br: xboxA, playstation_br: psA, nintendo_br: ninA, free_games: { current: freeCurrent, epic_current: freeCurrent.filter((g) => g.store === "Epic Games"), epic_upcoming: freeUpcoming, steam_f2p: f2p, subscription: freeSubscription } };
  fs.writeFileSync(path.join(outDir, "deals.js"), "window.VEX_DEALS = " + JSON.stringify(payload, null, 1) + ";\n");
  const allDeals = [
    ...steam,
    ...nuuvem,
    ...ig,
    ...gog,
    ...xbox,
    ...playstation,
    ...nintendo,
    ...freeCurrent,
    ...epic.upcoming.map((d) => ({ ...d, _soon: true })),
    ...f2p,
  ];
  await writeSharePages(fs, path, outDir, allDeals);
  console.log(`deals.js (tudo em R$): Steam BRL ${steam.length} | Nuuvem BRL ${nuuvem.length} | IG BRL ${ig.length} | GOG BRL ${gog.length} | Xbox BRL ${xbox.length} | PlayStation BRL ${playstation.length} | Nintendo BRL ${nintendo.length} | Epic grátis agora ${epic.current.length} | Epic em breve ${epic.upcoming.length} | Steam F2P ${f2p.length} | gerado ${generated}`);
  console.log("Epic grátis:", epic.current.map((d) => `${d.title} até ${d.untilLabel}`).join(" | ") || "(nenhum no momento)");
  console.log("Steam:", steam.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("Nuuvem:", nuuvem.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("IG:", ig.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("GOG:", gog.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("Xbox:", xbox.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("PlayStation:", playstation.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("Nintendo:", nintendo.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log(`histórico de preço: ${Object.keys(history).length} jogos acompanhados`);
}
main();
