// update-news.mjs — Atualização automática do VEXGAME NEWS (GitHub Pages)
// ---------------------------------------------------------------------------
// Roda no GitHub Actions a cada 15 minutos (e manualmente, quando quiser).
// O que ele faz:
//   1. Baixa os RSS das fontes gringas (IGN, Eurogamer, VG247, Rock Paper
//      Shotgun, GameSpot, PC Gamer, GamesRadar+, Kotaku, Polygon).
//   2. Compara com as notícias que já estão no site (articles.json) e
//      traduz SÓ as novas — título e resumo — para PT-BR.
//   3. Regrava articles.js / articles.json / full-articles.js na raiz do
//      repositório. O GitHub Pages reconstrói o site sozinho.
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

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd(); // no Actions, o job roda na raiz do repositório
const MAX_ARTICLES = 80;
const MAX_NEW_PER_RUN = 12; // protege as cotas gratuitas de tradução
const DELAY_MS = 400; // pausa entre chamadas de tradução
const FETCH_TIMEOUT_MS = 30000;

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

function categorize(title) {
  const t = title.toLowerCase();
  if (/\breview\b|\banálise\b|reviewed/.test(t)) return "Reviews";
  if (/\btrailer\b/.test(t)) return "Trailers";
  if (/\bdeal\b|\bdiscount\b|\bsale\b|\boferta\b|\bdesconto\b|free\b.*\bgame\b/.test(t)) return "Ofertas";
  if (/\besports?\b|tournament|championship/.test(t)) return "Esports";
  if (/\blaunch\b|launches\b|released\b|release date\b|coming out|lançamento/.test(t)) return "Lançamentos";
  return "Notícias";
}

function parseFeed(xml, source) {
  // Os feeds usam <![CDATA[...]]> em título/descrição. Sem remover os
  // marcadores, o stripHtml comeria o texto inteiro como se fosse tag.
  xml = xml.replace(/<!\[CDATA\[/g, "").replace(/\]\]>/g, "");
  const items = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const b of blocks) {
    const title = stripHtml(tag(b, "title"));
    const link = tag(b, "link") || attr(b, "link", "href");
    if (!title || !link) continue;
    const rawDesc = tag(b, "description") || tag(b, "content:encoded") || "";
    const excerpt = stripHtml(rawDesc).slice(0, 220);
    const pubRaw = tag(b, "pubDate") || tag(b, "updated") || tag(b, "dc:date") || "";
    const parsed = pubRaw ? new Date(pubRaw) : new Date();
    if (Number.isNaN(parsed.getTime())) continue;
    const published_at = parsed.toISOString();
    const image =
      attr(b, "media:content", "url") ||
      attr(b, "media:thumbnail", "url") ||
      attr(b, "enclosure", "url") ||
      (rawDesc.match(/<img[^>]+src="([^"]+)"/i) || [])[1] ||
      null;
    items.push({
      title,
      excerpt,
      source,
      link: normalizeLink(link),
      published_at: new Date(published_at).toISOString(),
      image: image ? decodeEntities(image) : null,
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
  console.log(`Existentes no site: ${existing.length} matérias (maior id: ${maxId})`);

  // 2. Baixar os feeds.
  const stats = {};
  let fresh = [];
  for (const feed of FEEDS) {
    try {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; VEXGAME-NEWS/1.0; +https://fluxosonorooficial.github.io/VEXE-NEWS/)" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const xml = await res.text();
      if (!/<item>/i.test(xml)) throw new Error("resposta não é RSS (possível bloqueio anti-robô)");
      const items = parseFeed(xml, feed.source);
      stats[feed.source] = { ok: true, items: items.length };
      fresh.push(...items);
      console.log(`  ${feed.source}: ${items.length} itens`);
    } catch (e) {
      stats[feed.source] = { ok: false, error: String(e.message || e) };
      console.log(`  ${feed.source}: FALHOU — ${e.message}`);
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

  // 4. Traduzir só as novas (no máximo MAX_NEW_PER_RUN por rodada).
  const toTranslate = news.slice(0, MAX_NEW_PER_RUN);
  const translated = [];
  let translatedCount = 0, failedCount = 0;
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
    translated.push({
      id: ++maxId,
      title: titlePt,
      excerpt: excerptPt || GENERIC_SUMMARY,
      source: item.source,
      category: categorize(item.title),
      published_at: item.published_at,
      link: item.link,
      image: item.image,
      has_body: false,
      has_summary: true,
    });
    console.log(`    -> OK: "${titlePt.slice(0, 70)}..."`);
  }
  if (news.length > MAX_NEW_PER_RUN) {
    console.log(`  (${news.length - MAX_NEW_PER_RUN} matérias novas ficaram para a próxima rodada — limite de ${MAX_NEW_PER_RUN}/rodada para proteger a cota gratuita)`);
  }

  // 5. Montar a lista final: novas traduzidas + antigas, máx. 80.
  const merged = [...translated, ...existing]
    .sort((a, b) => new Date(b.published_at) - new Date(a.published_at))
    .slice(0, MAX_ARTICLES);
  const keptIds = new Set(merged.map((a) => String(a.id)));
  const full = {};
  for (const a of merged) {
    if (existingFull[String(a.id)]) full[String(a.id)] = existingFull[String(a.id)];
    else if (translated.some((t) => t.id === a.id)) {
      full[String(a.id)] = { summary: a.excerpt, key_points: [] };
    }
  }
  // Remover entradas de matérias que saíram da lista.
  for (const k of Object.keys(full)) if (!keptIds.has(k)) delete full[k];

  const stamp = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const articlesJs =
    `// ${merged.length} notícias em PT-BR — atualizado automaticamente em ${stamp} (Brasília) pelo GitHub Actions.\n` +
    `window.VEX_ARTICLES = ${JSON.stringify(merged)};\n`;
  const fullJs =
    `// Matérias completas em PT-BR — atualizado automaticamente em ${stamp} (Brasília).\n` +
    `// Matérias novas trazem o resumo em PT-BR; as demais abrem com o resumo e o link da fonte original.\n` +
    `window.VEX_FULL = ${JSON.stringify(full, null, 0)};\n`;

  console.log("== RESUMO ==");
  console.log(`  feeds ok: ${Object.values(stats).filter((s) => s.ok).length}/${FEEDS.length}`);
  console.log(`  novas encontradas: ${news.length} | traduzidas: ${translatedCount} | sem tradução (puladas): ${failedCount}`);
  console.log(`  total no site após esta rodada: ${merged.length}`);
  console.log(`  exemplo: ${translated[0] ? `"${translated[0].title}"` : "(nenhuma matéria nova traduzida)"}`);

  if (DRY_RUN) { console.log("  --dry-run: nada foi gravado."); return; }
  // Sem matéria nova traduzida, o conteúdo é idêntico ao anterior:
  // não gravar nada evita 1 commit vazio a cada 15 minutos.
  const sameArticles = JSON.stringify(merged) === JSON.stringify(existing);
  const sameFull = JSON.stringify(full) === JSON.stringify(existingFull);
  if (sameArticles && sameFull) {
    console.log("  Sem mudanças no conteúdo — nada gravado, nenhum commit.");
    return;
  }
  writeFileSync(join(ROOT, "articles.js"), articlesJs);
  writeFileSync(join(ROOT, "articles.json"), JSON.stringify(merged, null, 2));
  writeFileSync(join(ROOT, "full-articles.js"), fullJs);
  console.log("  Arquivos gravados: articles.js, articles.json, full-articles.js");
}

main().catch((e) => { console.error("ERRO FATAL:", e); process.exit(1); });
