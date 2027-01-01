// Posta no servidor VEXGAME NEWS (canais noticias/jogos-gratuitos/promocoes/trailers)
// usando os webhooks do mascote Vex guardados nos secrets DISCORD_VEX_*_WEBHOOK.
// Canal sem secret e pulado (nao falha). Ledgers proprios (discord-posted-vex-*.json)
// evitam repetir post ja feito neste servidor, sem mexer nos ledgers do servidor antigo.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const only = (process.env.VEX_CHANNEL || 'todos').trim().toLowerCase();
const force = process.env.VEX_FORCE === '1';
let failures = 0;
const wanted = (name) => only === 'todos' || only === name;

function seedLedger(vexFile, oldFile) {
  if (fs.existsSync(vexFile)) return;
  let seed = { posted: [] };
  try {
    seed = JSON.parse(fs.readFileSync(oldFile, 'utf8'));
    if (Array.isArray(seed.posted)) seed.posted = [];
    else if (seed.posted && typeof seed.posted === 'object') seed.posted = {};
    if ('digest_slots' in seed) seed.digest_slots = [];
    if ('lastDate' in seed) seed.lastDate = '';
  } catch { /* mantem seed padrao */ }
  fs.writeFileSync(vexFile, JSON.stringify(seed, null, 2) + '\n');
}

// Reaproveita os scripts existentes trocando, so durante a execucao, o ledger
// deles pelo ledger VEX e o webhook pelo secret VEX. Restaura o ledger antigo.
function runDelegated({ channel, secret, oldEnv, script, oldLedger, vexLedger }) {
  if (!wanted(channel)) return;
  const url = process.env[secret];
  if (!url) { console.log(`[vex:${channel}] secret ${secret} ausente, pulando.`); return; }
  seedLedger(vexLedger, oldLedger);
  const backup = fs.existsSync(oldLedger) ? fs.readFileSync(oldLedger, 'utf8') : null;
  fs.copyFileSync(vexLedger, oldLedger);
  try {
    const r = spawnSync(process.execPath, [script], {
      stdio: 'inherit',
      env: { ...process.env, [oldEnv]: url },
    });
    if (r.status !== 0) { failures++; console.error(`[vex:${channel}] script saiu com codigo ${r.status}`); }
  } finally {
    if (fs.existsSync(oldLedger)) fs.copyFileSync(oldLedger, vexLedger);
    if (backup !== null) fs.writeFileSync(oldLedger, backup);
  }
}

async function runNews() {
  const channel = 'noticias';
  if (!wanted(channel)) return;
  const url = process.env.DISCORD_VEX_NEWS_WEBHOOK;
  if (!url) { console.log('[vex:noticias] secret DISCORD_VEX_NEWS_WEBHOOK ausente, pulando.'); return; }
  const ledgerFile = 'discord-posted-vex-news.json';
  let ledger = { posted: [], last_posted_at: null };
  try { ledger = { ...ledger, ...JSON.parse(fs.readFileSync(ledgerFile, 'utf8')) }; } catch { /* primeiro uso */ }
  if (!force && ledger.last_posted_at && Date.now() - Date.parse(ledger.last_posted_at) < 2 * 3600e3) {
    console.log('[vex:noticias] ultimo post ha menos de 2h, pulando.'); return;
  }
  const data = JSON.parse(fs.readFileSync('articles.json', 'utf8'));
  const articles = (Array.isArray(data) ? data : data.articles || [])
    .filter((a) => a && a.id && a.title)
    .sort((a, b) => Date.parse(b.published_at || 0) - Date.parse(a.published_at || 0));
  const posted = new Set(ledger.posted.map(String));
  const article = articles.find((a) => !posted.has(String(a.id)) &&
    (force || Date.now() - Date.parse(a.published_at || 0) < 72 * 3600e3));
  if (!article) { console.log('[vex:noticias] nenhuma materia nova para postar.'); return; }
  const link = `https://vexgamenews.com.br/noticia/?id=${article.id}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: 'VEXGAME NEWS',
      avatar_url: 'https://vexgamenews.com.br/vex-avatar.webp',
      embeds: [{
        title: String(article.title).slice(0, 256),
        description: String(article.excerpt || '').slice(0, 500),
        url: link,
        color: 0x8b5cf6,
        ...(article.image ? { image: { url: article.image } } : {}),
        footer: { text: 'VEXGAME NEWS - vexgamenews.com.br' },
      }],
    }),
  });
  if (!res.ok) { failures++; console.error(`[vex:noticias] webhook respondeu ${res.status}`); return; }
  ledger.posted = [...ledger.posted, String(article.id)].slice(-500);
  ledger.last_posted_at = new Date().toISOString();
  fs.writeFileSync(ledgerFile, JSON.stringify(ledger, null, 2) + '\n');
  console.log(`[vex:noticias] postado: ${article.title}`);
}

await runNews();
runDelegated({ channel: 'jogos-gratuitos', secret: 'DISCORD_VEX_FREE_GAMES_WEBHOOK', oldEnv: 'DISCORD_WEBHOOK_URL', script: 'scripts/post-free-games-discord.mjs', oldLedger: 'discord-posted-free-games.json', vexLedger: 'discord-posted-vex-free-games.json' });
runDelegated({ channel: 'promocoes', secret: 'DISCORD_VEX_PROMOS_WEBHOOK', oldEnv: 'DISCORD_WEBHOOK_PROMOS_URL', script: 'scripts/post-promos-discord.mjs', oldLedger: 'discord-posted-promos.json', vexLedger: 'discord-posted-vex-promos.json' });
runDelegated({ channel: 'trailers', secret: 'DISCORD_VEX_TRAILERS_WEBHOOK', oldEnv: 'DISCORD_WEBHOOK_TRAILERS_URL', script: 'scripts/post-trailers-discord.mjs', oldLedger: 'discord-posted-videos.json', vexLedger: 'discord-posted-vex-videos.json' });
if (failures) process.exit(1);


// Forcar trailers fora do resumo 12h/18h: posta 1 trailer real agora,
// respeitando o ledger VEX para nao repetir.
if (force && wanted('trailers') && process.env.DISCORD_VEX_TRAILERS_WEBHOOK) {
  const ledgerFile = 'discord-posted-vex-videos.json';
  let ledger = { posted: [], digest_slots: [] };
  try { ledger = { ...ledger, ...JSON.parse(fs.readFileSync(ledgerFile, 'utf8')) }; } catch { /* primeiro uso */ }
  const raw = fs.readFileSync('videos.js', 'utf8');
  const videos = JSON.parse(raw.slice(raw.indexOf('['), raw.lastIndexOf(']') + 1));
  const posted = new Set((ledger.posted || []).map(String));
  const video = videos
    .filter((v) => v && v.id && v.title && /trailer/i.test(v.type || 'Trailer'))
    .sort((a, b) => Date.parse(b.published_at || 0) - Date.parse(a.published_at || 0))
    .find((v) => !posted.has(String(v.id)));
  if (!video) {
    console.log('[vex:trailers] nenhum trailer novo para forcar.');
  } else {
    const res = await fetch(process.env.DISCORD_VEX_TRAILERS_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'VEXGAME NEWS',
        avatar_url: 'https://vexgamenews.com.br/vex-avatar.webp',
        content: `🎬 **${String(video.title).slice(0, 200)}**\nhttps://www.youtube.com/watch?v=${video.id}`,
      }),
    });
    if (!res.ok) { console.error(`[vex:trailers] webhook respondeu ${res.status}`); process.exit(1); }
    ledger.posted = [...(ledger.posted || []), String(video.id)].slice(-500);
    ledger.last_posted_at = new Date().toISOString();
    ledger.updated = ledger.last_posted_at;
    fs.writeFileSync(ledgerFile, JSON.stringify(ledger, null, 2) + '\n');
    console.log(`[vex:trailers] postado (forcado): ${video.title}`);
  }
}
