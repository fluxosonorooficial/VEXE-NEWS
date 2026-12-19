// Posta 1 vez cada jogo grátis atual da Epic
// (deals.js > free_games.epic_current) no canal
// 『📲』jogos-gratuitos do Discord, com frase top específica.
// Anti-duplicata: discord-posted-free-games.json
// (chave: link oficial + prazo). Só marca após o Discord aceitar.
// Webhook "Jogos Grátis" desse canal: segredo DISCORD_WEBHOOK_URL
// (confirmado em 11/12/2026). Se um dia existir
// DISCORD_WEBHOOK_FREE_GAMES_URL, ele tem preferência.
import { readFile, writeFile } from 'node:fs/promises';
const WEBHOOK = process.env.DISCORD_WEBHOOK_FREE_GAMES_URL || process.env.DISCORD_WEBHOOK_URL;
function siteUrl(g) { const slug = String(g.title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); return 'https://vexgamenews.com.br/promocao/' + slug + '/'; }
const STATE = 'discord-posted-free-games.json';
const MAX_PER_RUN = 3;
if (!WEBHOOK) {
console.log('::warning::Nenhum webhook de jogos grátis configurado: nenhum jogo postado e nenhum marcado como postado.');
process.exit(0);
}
function fraseTop(g) {
const t = `${g.title} ${g.description || ''}`.toLowerCase();
const temas = [
[/plateup|restaurante|cozinha|culin|chef|comida/, 'Chama a galera, monta a cozinha e serve todo mundo antes que o relógio — e o prazo do resgate — acabe! 🍽️'],
[/corrida|carro|velocidade|pista|racing/, `Pé no fundo: ${g.title} de graça é largada que não se perde! 🏎️`],
[/terror|horror|medo|assombr|zumbi|zombie/, `Apaga a luz e segura o coração: ${g.title} de graça é susto garantido! 👻`],
[/espaço|espaco|galáxia|galaxia|planeta|nave|ficção científica/, `Prepare a nave: ${g.title} de graça é viagem que vale cada estrela! 🚀`],
[/futebol|esporte|basquete|tênis|tenis|golfe/, `Entra em campo: ${g.title} de graça é vitória antes do apito final! 🏆`],
[/cidade|constru|construa|gerencie|simulador|simulação|fazenda/, `Mãos à obra: ${g.title} de graça é o começo perfeito da sua próxima criação! 🏗️`],
[/quebra-cabeça|puzzle|enigmas|lógica/, `Afia a mente: ${g.title} de graça é desafio que prende até a última peça! 🧩`],
[/luta|combate|batalha|guerra|tiro|shooter|fps/, `Prepara o reflexo: ${g.title} de graça é batalha que começa no resgate! ⚔️`],
[/aventura|rpg|mundo aberto|explor|jornada|reino|magia/, `A jornada começa agora: ${g.title} de graça é aventura que não espera! 🗺️`],
[/cooperativo|coop|multiplayer|amigos|equipe/, `Chama a galera: ${g.title} de graça fica ainda melhor em equipe! 🤝`],
];
for (const [re, frase] of temas) if (re.test(t)) return frase;
return `${g.title} de graça é aquele resgate que você faz agora e agradece depois! 🎮`;
}
const raw = await readFile('deals.js', 'utf8');
const json = raw.replace(/^\s*window\.VEX_DEALS\s*=\s*/, '').replace(/;\s*$/, '');
const deals = JSON.parse(json);
const lista = deals.free_games && Array.isArray(deals.free_games.epic_current)
? deals.free_games.epic_current : [];
const dealsGames = lista.map((g) => ({
title: g.title,
url: g.link || g.url,
image: g.image,
until: g.until,
untilLabel: g.untilLabel,
originalPrice: g.originalLabel || g.originalPrice,
description: g.description || '',
}));
/* Raiz do atraso: buscar direto na Epic, sem depender de deals.js velho. deals.js so entra de reserva se a Epic falhar e ele tiver menos de 2h. */ async function epicDireto() { const url = 'https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR'; const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }); if (!res.ok) throw new Error('Epic HTTP ' + res.status); const json = await res.json(); const elements = json?.data?.Catalog?.searchStore?.elements || []; const agora = Date.now(); const out = []; for (const el of elements) { const offers = el?.promotions?.promotionalOffers?.[0]?.promotionalOffers || []; const offer = offers.find((o) => o?.discountSetting?.discountPercentage === 0 && Date.parse(o.startDate) <= agora && agora < Date.parse(o.endDate)); if (!offer || !el.title) continue; const slug = el?.catalogNs?.mappings?.[0]?.pageSlug || el?.offerMappings?.[0]?.pageSlug || el?.productSlug || el?.urlSlug; if (!slug) continue; const imgs = el.keyImages || []; const image = imgs.find((i) => i.type === 'OfferImageWide')?.url || imgs.find((i) => i.type === 'Thumbnail')?.url || imgs[0]?.url || ''; out.push({ title: el.title, description: el.description || '', url: 'https://store.epicgames.com/pt-BR/p/' + slug, image, until: offer.endDate, untilLabel: new Date(offer.endDate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' }), originalPrice: el.price?.totalPrice?.fmtPrice?.originalPrice || '' }); } return out; } let games = []; for (let tentativa = 1; tentativa <= 3 && !games.length; tentativa++) { try { games = await epicDireto(); } catch (e) { console.warn('Epic direto falhou (tentativa ' + tentativa + '): ' + e.message); } if (!games.length && tentativa < 3) await new Promise((r) => setTimeout(r, 20000)); } if (games.length) { console.log('Fonte: Epic direto, ' + games.length + ' jogo(s) gratis vigente(s).'); } else { const m = String(deals.generated_at || '').match(/(\d{2})\/(\d{2})\/(\d{4}),\s*(\d{2}):(\d{2}):(\d{2})/); const gerado = m ? Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4] + 3, +m[5], +m[6]) : 0; const idadeMin = gerado ? Math.round((Date.now() - gerado) / 60000) : Infinity; if (idadeMin <= 120) { games = dealsGames; console.log('Fonte: deals.js de reserva (' + idadeMin + ' min).'); } else { console.warn('Epic sem resposta e deals.js velho (' + idadeMin + ' min): nada postado; proxima execucao tenta de novo.'); } } let state = { posted: [] };
try { state = JSON.parse(await readFile(STATE, 'utf8')); } catch {}
if (!Array.isArray(state.posted)) state.posted = [];
const done = new Set(state.posted.map((p) => p.key)); const doneTitulos = new Set(state.posted.filter((p) => Date.now() - Date.parse(p.postedAt || p.at || 0) < 14 * 864e5).map((p) => String(p.title || '').toLowerCase()));
const now = Date.now();
const keyOf = (g) => `epic|${g.url}|${g.until || ''}`.toLowerCase();
const pending = games.filter((g) => {
if (!g.title || !g.url) return false;
if (/misterioso|mystery/i.test(g.title)) return false;
const until = g.until ? Date.parse(g.until) : NaN;
if (Number.isFinite(until) && now >= until) return false;
return !done.has(keyOf(g)) && !doneTitulos.has(g.title.toLowerCase());
}).slice(0, MAX_PER_RUN);
if (!pending.length) {
console.log('Nenhum jogo grátis novo para postar.');
process.exit(0);
}
async function post(payload) {
for (let attempt = 0; attempt < 2; attempt++) {
const res = await fetch(WEBHOOK, {
method: 'POST',
headers: { 'Content-Type': 'application/json' },
body: JSON.stringify(payload),
});
if (res.ok) return;
if (res.status === 429 && attempt === 0) {
const data = await res.json().catch(() => ({}));
await new Promise((r) => setTimeout(r, (data.retry_after || 2) * 1000));
continue;
}
throw new Error(`Discord HTTP ${res.status}`);
}
}
for (const g of pending) {
const embed = {
title: `🎮 Jogo grátis na Epic: ${g.title}`,
url: g.url,
description: [
`*${fraseTop(g)}*`,
'',
g.untilLabel ? `**Resgate até ${g.untilLabel}**` : '**Grátis por tempo limitado**',
g.originalPrice ? `Preço original: ~~${g.originalPrice}~~ → **Grátis**` : '**Grátis**',
'',
`🎁 [Resgatar na Epic Games](${g.url})`,
`📰 [Ver no VEXGAME NEWS](${siteUrl(g)})`,
].join('\n'),
color: 0x00c853,
footer: { text: 'VEXGAME NEWS • Jogos grátis' },
};
if (g.image) embed.image = { url: g.image };
await post({ username: 'VEXGAME NEWS', avatar_url: 'https://vexgamenews.com.br/og/vex-avatar-jogos-gratis.png', embeds: [embed] });
state.posted.push({ key: keyOf(g), title: g.title, url: g.url, until: g.until || null, postedAt: new Date().toISOString() });
state.posted = state.posted.slice(-200);
await writeFile(STATE, JSON.stringify(state, null, 2) + '\n');
console.log(`Postado: ${g.title}`);
await new Promise((r) => setTimeout(r, 1500));
}
