// update-deals.mjs — gera deals.js com ofertas reais de games, TUDO EM REAIS (R$).
// Fontes: Steam Brasil (preços em R$) + Nuuvem (preços nativos em R$) +
// Instant Gaming (preços em EUR convertidos para R$ pela taxa BRL publicada
// pela própria loja, buscada a cada rodada — nunca uma taxa inventada ou
// fixa) + Epic Games Store (jogos grátis, preço original em R$) + Steam
// grátis para jogar. Nenhum preço é inventado e nada é convertido de dólar:
// não há seção em US$ nem conversão de câmbio. A Green Man Gaming NÃO
// entra: o site dela bloqueia robôs com desafio em JavaScript e não tem
// API pública (só para afiliados) — verificado em 10/12/2026.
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
    const img = d.image || "https://vexgamenews.com.br/capa-site.jpg";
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
<meta property="og:image" content="${escHtml(img)}">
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
async function main() {
  const outIdx = process.argv.indexOf("--out");
  const outDir = outIdx >= 0 ? process.argv[outIdx + 1] : ".";
  const fs = await import("node:fs");
  const path = await import("node:path");
  const prev = readPrevDeals(fs, path, outDir);
  const steam = await steamDeals().catch((e) => { console.error("Steam falhou:", e.message); return []; });
  const nuuvem = await nuuvemDeals().catch((e) => {
    console.error("Nuuvem falhou:", e.message);
    const fb = nuuvemFallback(prev);
    if (fb.length) console.log(`Nuuvem: usando ${fb.length} ofertas da rodada anterior (geradas em ${prev.generated_at})`);
    return fb;
  });
  const ig = await igDeals().catch((e) => { console.error("Instant Gaming falhou:", e.message); return []; });
  const epic = await epicFreeGames().catch((e) => { console.error("Epic grátis falhou:", e.message); return { current: [], upcoming: [] }; });
  const f2p = await steamFreeToPlay().catch((e) => { console.error("Steam F2P falhou:", e.message); return []; });
  // Mesmo jogo em duas lojas: o segundo ganha o nome da loja no título,
  // para o slug da página de compartilhamento e o id do botão não
  // colidirem (a primeira ocorrência, da Steam, fica como está — os links
  // de compartilhamento antigos continuam valendo).
  const seenTitles = new Set();
  for (const d of [...steam, ...nuuvem, ...ig]) {
    const key = d.title.toLowerCase();
    if (seenTitles.has(key)) d.title = `${d.title} (${d.store})`;
    else seenTitles.add(key);
  }
  const now = new Date();
  const generated = now.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) + " (Brasília)";
  const payload = { generated_at: generated, steam_br: steam, nuuvem_br: nuuvem, ig_br: ig, free_games: { epic_current: epic.current, epic_upcoming: epic.upcoming, steam_f2p: f2p } };
  fs.writeFileSync(path.join(outDir, "deals.js"), "window.VEX_DEALS = " + JSON.stringify(payload, null, 1) + ";\n");
  const allDeals = [
    ...steam,
    ...nuuvem,
    ...ig,
    ...epic.current,
    ...epic.upcoming.map((d) => ({ ...d, _soon: true })),
    ...f2p,
  ];
  await writeSharePages(fs, path, outDir, allDeals);
  console.log(`deals.js (tudo em R$): Steam BRL ${steam.length} | Nuuvem BRL ${nuuvem.length} | IG BRL ${ig.length} | Epic grátis agora ${epic.current.length} | Epic em breve ${epic.upcoming.length} | Steam F2P ${f2p.length} | gerado ${generated}`);
  console.log("Epic grátis:", epic.current.map((d) => `${d.title} até ${d.untilLabel}`).join(" | ") || "(nenhum no momento)");
  console.log("Steam:", steam.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("Nuuvem:", nuuvem.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
  console.log("IG:", ig.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
}
main();
