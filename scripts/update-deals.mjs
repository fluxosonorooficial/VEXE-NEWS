// update-deals.mjs — gera deals.js com ofertas reais de games, TUDO EM REAIS (R$).
// Fontes: Steam Brasil (preços em R$) + Epic Games Store (jogos grátis, preço
// original em R$) + Steam grátis para jogar. Nenhum preço é inventado e nada
// é convertido de dólar: não há seção em US$ nem conversão de câmbio.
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
  const rows = [...html.matchAll(/data-ds-appid="(\d+)"/g)].map((m) => m[1]);
  const names = [...html.matchAll(/<span class="title">([^<]+)<\/span>/g)].map((m) => m[1]);
  const finals = [...html.matchAll(/discount_final_price">([^<]+)</g)].map((m) => m[1]);
  const origs = [...html.matchAll(/discount_original_price">([^<]+)</g)].map((m) => m[1]);
  const seen = new Set();
  const out = [];
  for (let i = 0; i < Math.min(rows.length, names.length, finals.length, origs.length); i++) {
    const appid = rows[i];
    if (seen.has(appid)) continue;
    seen.add(appid);
    const sale = parseBRL(finals[i]);
    const normal = parseBRL(origs[i]);
    if (sale == null || normal == null || normal <= sale) continue;
    const discount = Math.round((1 - sale / normal) * 100);
    if (discount < 20) continue;
    out.push({ appid, title: names[i].trim(), sale, normal, discount });
  }
  out.sort((a, b) => b.discount - a.discount || b.normal - a.normal);
  const top = out.slice(0, 32);
  // Verifica a capa de cada jogo (header.jpg, fallback capsule_231x87.jpg).
  for (const d of top) {
    const header = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.appid}/header.jpg`;
    const capsule = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${d.appid}/capsule_231x87.jpg`;
    d.image = (await headOk(header)) ? header : (await headOk(capsule)) ? capsule : null;
    d.store = "Steam";
    d.currency = "BRL";
    d.link = `https://store.steampowered.com/app/${d.appid}/?cc=br`;
    d.saleLabel = fmtBRL(d.sale);
    d.normalLabel = fmtBRL(d.normal);
    delete d.appid; delete d.sale; delete d.normal;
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
  const appids = [...html.matchAll(/data-ds-appid="(\d+)"/g)].map((m) => m[1]);
  const names = [...html.matchAll(/<span class="title">([^<]+)<\/span>/g)].map((m) => m[1]);
  const seen = new Set();
  const out = [];
  for (let i = 0; i < Math.min(appids.length, names.length) && out.length < 8; i++) {
    if (seen.has(appids[i])) continue;
    seen.add(appids[i]);
    const header = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appids[i]}/header.jpg`;
    out.push({
      title: names[i].trim(),
      image: (await headOk(header)) ? header : null,
      store: "Steam",
      link: `https://store.steampowered.com/app/${appids[i]}/?cc=br`,
    });
  }
  return out;
}
async function main() {
  const outIdx = process.argv.indexOf("--out");
  const outDir = outIdx >= 0 ? process.argv[outIdx + 1] : ".";
  const steam = await steamDeals().catch((e) => { console.error("Steam falhou:", e.message); return []; });
  const epic = await epicFreeGames().catch((e) => { console.error("Epic grátis falhou:", e.message); return { current: [], upcoming: [] }; });
  const f2p = await steamFreeToPlay().catch((e) => { console.error("Steam F2P falhou:", e.message); return []; });
  const now = new Date();
  const generated = now.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }) + " (Brasília)";
  const payload = { generated_at: generated, steam_br: steam, free_games: { epic_current: epic.current, epic_upcoming: epic.upcoming, steam_f2p: f2p } };
  const fs = await import("node:fs");
  const path = await import("node:path");
  fs.writeFileSync(path.join(outDir, "deals.js"), "window.VEX_DEALS = " + JSON.stringify(payload, null, 1) + ";\n");
  const allDeals = [
    ...steam,
    ...epic.current,
    ...epic.upcoming.map((d) => ({ ...d, _soon: true })),
    ...f2p,
  ];
  await writeSharePages(fs, path, outDir, allDeals);
  console.log(`deals.js (tudo em R$): Steam BRL ${steam.length} | Epic grátis agora ${epic.current.length} | Epic em breve ${epic.upcoming.length} | Steam F2P ${f2p.length} | gerado ${generated}`);
  console.log("Epic grátis:", epic.current.map((d) => `${d.title} até ${d.untilLabel}`).join(" | ") || "(nenhum no momento)");
  console.log("Steam:", steam.slice(0, 5).map((d) => `${d.title} -${d.discount}% ${d.saleLabel}`).join(" | "));
}
main();
