// scripts/post-trailers-discord.mjs
// Posta os trailers mais destacados no canal de mídia do Discord (servidor
// Wagnaoplay), separados do canal de notícias — nunca misturados.
//
// Como funciona:
//   - Lê o videos.js do repositório (window.VEX_VIDEOS, alimentado pelo robô
//     de notícias a cada 5 min a partir dos 9 canais BR no YouTube).
//   - Só entram trailers NOVOS de destaque: kind "Trailer" (título com a
//     palavra "trailer", mesma classificação do site), publicados nas
//     últimas 48 h, ainda não postados, no máximo 2 por rodada, mais
//     recentes primeiro. Na dúvida, posta menos: prefira 1 se só houver 1
//     realmente destacado.
//   - Cada trailer é postado no máximo 1 vez (estado em
//     discord-posted-videos.json, últimos 500 ids).
//   - O post usa o formato aprovado no teste manual: content com o título
//     em negrito + embed com título, resumo, link do YouTube e imagem de
//     capa (thumbnail maxresdefault, com fallback para hqdefault).
//   - Sem o segredo DISCORD_WEBHOOK_TRAILERS_URL, só registra e segue.
//     Uma falha de rede/webhook nunca derruba a rodada: registra e segue.
//   - NÃO mexe em videos.js nem em nenhum outro arquivo do site: só lê o
//     videos.js e grava o estado discord-posted-videos.json.
//
// Uso (workflow .github/workflows/discord-trailers.yml, a cada 15 min):
//   DISCORD_WEBHOOK_TRAILERS_URL=<segredo> node scripts/post-trailers-discord.mjs
//
// Regra do Wagner: só os trailers mais destacados, cada um separado —
// trailer vai só para o canal de mídia, notícia só para o canal de
// notícias. O valor do webhook nunca aparece em log, arquivo ou mensagem.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const VIDEOS_FILE = "videos.js";
const STATE_FILE = "discord-posted-videos.json";
const STATE_KEEP = 500; // ids guardados no arquivo de estado
const MAX_PER_RUN = 1; // no máximo 1 trailer por rodada (redução forte pedida pelo Wagner em 11/12/2026: não inundar o Discord; na dúvida, posta menos)
const MIN_INTERVAL_MIN = 180; // no máximo 1 trailer a cada 3 horas (redução aprovada pelo Wagner em 11/12/2026 à noite: só os realmente grandes)
const RECENT_HOURS = 48; // só trailers publicados nas últimas 48 h
const WEBHOOK_URL = process.env.DISCORD_WEBHOOK_TRAILERS_URL || "";
const DISCORD_COLOR = 16766730; // dourado, igual ao das notícias

// Trailers já postados à mão pelo Wagner no canal de mídia (teste manual
// de 11/12/2026, 01:38–01:39 — GTA VI, The Witcher 4 e BioShock: Memento
// Mori). Vêm semeados no estado para nunca serem repostados, caso um
// canal BR suba os mesmos vídeos depois.
const MANUAL_SEED_IDS = ["rz1B4B2yBZY", "9m71sMCwWFU", "MY6Kkd5XR3Q"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Limpeza de entidades HTML (mesma do robô de notícias — o bug das
// entidades "&eacute;" aparecendo como texto nos resumos do site não pode
// vazar para o Discord).
const DISCORD_NAMED_ENTITIES = { '&aacute;':'á','&eacute;':'é','&iacute;':'í','&oacute;':'ó','&uacute;':'ú','&agrave;':'à','&egrave;':'è','&igrave;':'ì','&ograve;':'ò','&ugrave;':'ù','&acirc;':'â','&ecirc;':'ê','&icirc;':'î','&ocirc;':'ô','&ucirc;':'û','&atilde;':'ã','&otilde;':'õ','&ccedil;':'ç','&ordm;':'º','&ordf;':'ª','&laquo;':'«','&raquo;':'»','&hellip;':'…','&mdash;':'—','&ndash;':'–' };
function decodeEntities(s) {
  return String(s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ");
}
export function discordText(s) {
  let out = decodeEntities(String(s || ""));
  for (const [ent, ch] of Object.entries(DISCORD_NAMED_ENTITIES)) out = out.split(ent).join(ch);
  return out.replace(/\s+/g, " ").trim();
}

function youtubeThumbUrl(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`;
}

// Confere se a capa maxresdefault existe (nem todo vídeo tem: devolve 404
// e cai para hqdefault, que existe para todo vídeo público). Outro erro
// HTTP ou falha de rede mantém a maxresdefault.
export async function verifyYoutubeThumb(url) {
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

// Lê o videos.js do repositório (window.VEX_VIDEOS = [...]).
export function loadVideos(root) {
  const raw = readFileSync(join(root, VIDEOS_FILE), "utf8");
  const json = raw.split("window.VEX_VIDEOS = ", 2)[1];
  if (!json) throw new Error(`formato inesperado em ${VIDEOS_FILE}`);
  return JSON.parse(json.replace(/;\s*$/, ""));
}

// "Destacado" = trailer de verdade (kind "Trailer" — título com a palavra
// "trailer", mesma classificação do site), publicado recentemente.
export function isHighlightTrailer(video, nowMs) {
  if (!video || video.kind !== "Trailer") return false;
  if (!video.video_id || !video.link) return false;
  const pub = Date.parse(video.published_at || "");
  if (Number.isNaN(pub)) return false;
  return nowMs - pub <= RECENT_HOURS * 60 * 60 * 1000;
}

// Candidatos da rodada: destacados, recentes, ainda não postados,
// mais recentes primeiro, no máximo MAX_PER_RUN.
// Peso do canal: com 1 trailer a cada 3 horas, os canais grandes
// (PlayStation/Xbox/Nintendo/IGN) passam na frente — só os realmente
// grandes entram; dentro do mesmo peso, o mais recente primeiro.
const CHANNEL_WEIGHT = { "PlayStation Brasil": 5, "Xbox Brasil": 5, "Nintendo Blast": 4, "IGN Brasil": 4, "GameBlast": 3, "Combo Infinito": 3, "Flow Games Trailers": 3, "PSX Brasil": 2, "Omelete Z": 2 };
export function pickCandidates(videos, postedSet, nowMs = Date.now()) {
  return videos
    .filter((v) => isHighlightTrailer(v, nowMs) && !postedSet.has(String(v.video_id)))
    .sort((a, b) => ((CHANNEL_WEIGHT[b.channel] || 1) - (CHANNEL_WEIGHT[a.channel] || 1)) || (new Date(b.published_at) - new Date(a.published_at)))
    .slice(0, MAX_PER_RUN);
}

export async function postTrailerToDiscord(video) {
  const title = discordText(video.title);
  const desc = discordText(video.summary || "").slice(0, 300);
  const image = await verifyYoutubeThumb(youtubeThumbUrl(video.video_id));
  const payload = {
    content: `🎬 **${title}**`,
    embeds: [{
      title,
      description: desc,
      url: video.link,
      color: DISCORD_COLOR,
      image: { url: image },
    }],
  };
  const res = await fetch(WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`Discord HTTP ${res.status}`);
}

async function main() {
  console.log(`== VEXGAME NEWS — trailers para o Discord (${new Date().toISOString()}) ==`);
  try {
    if (!WEBHOOK_URL) {
      console.log("  Discord trailers: sem webhook configurado (DISCORD_WEBHOOK_TRAILERS_URL) — nada postado.");
      return;
    }
    const videos = loadVideos(ROOT);
    console.log(`  Discord trailers: ${videos.length} vídeos no videos.js.`);

    const statePath = join(ROOT, STATE_FILE);
    let posted = [];
    let lastPostedAt = null;
    let stateExists = existsSync(statePath);
    if (stateExists) {
      try {
        const state = JSON.parse(readFileSync(statePath, "utf8"));
        posted = state.posted || [];
        lastPostedAt = state.last_posted_at || null;
      } catch { posted = []; }
    }
    // Cadência calma: no máximo 1 trailer a cada 3 horas.
    const minsSinceLast = lastPostedAt ? (Date.now() - Date.parse(lastPostedAt)) / 60000 : Infinity;
    if (minsSinceLast < MIN_INTERVAL_MIN) {
      console.log(`  Discord trailers: último trailer há ${Math.round(minsSinceLast)} min (< ${MIN_INTERVAL_MIN} min) — aguardando a vez, nada postado.`);
      return;
    }
    // Primeira rodada: semeia os 3 trailers que o Wagner já postou à mão
    // no canal de mídia, para nunca repostá-los.
    if (!stateExists) posted = [...MANUAL_SEED_IDS];
    const postedSet = new Set(posted.map(String));

    const candidates = pickCandidates(videos, postedSet);
    if (!candidates.length) {
      console.log("  Discord trailers: nenhum trailer destacado novo — nada postado.");
    } else {
      let sent = 0;
      for (const video of candidates) {
        try {
          await postTrailerToDiscord(video);
          posted.push(video.video_id);
          sent++;
          console.log(`  Discord trailers: postado: "${discordText(video.title).slice(0, 70)}..." (${video.channel})`);
        } catch (e) {
          console.log(`  Discord trailers: FALHOU ao postar "${discordText(video.title).slice(0, 60)}...": ${e.message} (fica para a próxima rodada)`);
        }
        await sleep(500);
      }
      console.log(`  Discord trailers: ${sent} post(s) enviado(s).`);
    }

    // Grava o estado sempre que ele não existe (semeia os manuais) ou
    // quando houve postagem — sem ele, a próxima rodada repostaria tudo.
    if (!stateExists || candidates.length) {
      const kept = [...new Set(posted.map(String))].slice(-STATE_KEEP);
      const sentAny = candidates.some((v) => posted.map(String).includes(String(v.video_id)));
      writeFileSync(statePath, JSON.stringify({ updated: new Date().toISOString(), last_posted_at: sentAny ? new Date().toISOString() : lastPostedAt, posted: kept }, null, 2) + "\n");
      console.log(`  Discord trailers: estado gravado em ${STATE_FILE} (${kept.length} ids guardados).`);
    }
  } catch (e) {
    // Uma falha aqui nunca pode derrubar nada: só registra e segue.
    console.log(`  Discord trailers: ERRO (nada postado, próxima rodada tenta de novo): ${e.message}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
