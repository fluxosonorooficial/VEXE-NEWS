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
/* Estilos variados (pedido do Wagner em 25/12/2026: nunca a mesma mensagem).
   Gira pelo total ja postado, entao o proximo jogo nunca repete o estilo anterior. */
function montarEmbed(g, indice) {
const prazo = g.untilLabel ? g.untilLabel : null;
const preco = g.originalPrice || null;
const resgatar = `🎁 [Resgatar na Epic Games](${g.url})`;
const site = `📰 [Ver no VEXGAME NEWS](${siteUrl(g)})`;
const frase = fraseTop(g);
const estilos = [
{ color: 0xff5722, footer: 'VEXGAME NEWS • Corre que acaba', title: `⏰ SÓ ATÉ ${prazo ? prazo.toUpperCase() : 'LOGO'}: ${g.title} de graça!`, linhas: [`**O relógio tá correndo.** ${frase}`, '', preco ? `De ~~${preco}~~ por **R$ 0**. Depois do prazo, volta a custar.` : 'Depois do prazo, volta a custar.', '', resgatar, site] },
{ color: 0xffc107, footer: 'VEXGAME NEWS • Achado do dia', title: preco ? `💸 De ${preco} por R$ 0: ${g.title}` : `💸 R$ 0 hoje: ${g.title}`, linhas: ['Isso aqui é daqueles resgates que a gente faz sorrindo.', '', prazo ? `⏳ **Grátis até ${prazo}**` : '⏳ **Grátis por tempo limitado**', '', resgatar, site] },
{ color: 0x9c27b0, footer: 'VEXGAME NEWS • Conta pra gente', title: `👀 Você pegaria ${g.title} de graça?`, linhas: ['Porque hoje dá. Sem pegadinha, é resgatar e guardar na biblioteca.', '', `*${frase}*`, '', prazo ? `⏳ Até **${prazo}**` : '⏳ Por tempo limitado', '', resgatar, site] },
{ color: 0x00bcd4, footer: 'VEXGAME NEWS • Direto ao ponto', title: `🎁 ${g.title} — GRÁTIS`, linhas: [prazo ? `**Até ${prazo}.**` : '**Por tempo limitado.**', preco ? `~~${preco}~~ → **Grátis**` : '**Grátis**', '', resgatar] },
{ color: 0xe91e63, footer: 'VEXGAME NEWS • Presente do dia', title: `🎀 Presente de hoje: ${g.title}`, linhas: ['A Epic abriu a caixa e saiu esse aqui.', '', `*${frase}*`, '', prazo ? `🎁 Resgate até **${prazo}**` : '🎁 Resgate por tempo limitado', preco ? `Valor: ~~${preco}~~` : '', '', resgatar, site] },
{ color: 0x4caf50, footer: 'VEXGAME NEWS • Biblioteca crescendo', title: `📚 +1 na biblioteca: ${g.title}`, linhas: ['Mesmo se não for jogar hoje, resgata e deixa guardado. Jogo grátis bom é jogo garantido.', '', prazo ? `⏳ **Até ${prazo}**` : '⏳ **Tempo limitado**', preco ? `~~${preco}~~ → **R$ 0**` : '', '', resgatar, site] },
{ color: 0x3f51b5, footer: 'VEXGAME NEWS • Alerta de resgate', title: `🚨 ALERTA DE RESGATE: ${g.title}`, linhas: ['**Status:** grátis na Epic agora.', prazo ? `**Prazo:** ${prazo}` : '**Prazo:** tempo limitado', preco ? `**Economia:** ${preco}` : '', '', frase, '', resgatar, site] },
{ color: 0xff9800, footer: 'VEXGAME NEWS • Não dorme no ponto', title: `😱 ${g.title} caiu pra R$ 0!`, linhas: ['Sim, você leu certo. Zero reais.', '', `*${frase}*`, '', prazo ? `⏰ Corre: só até **${prazo}**` : '⏰ Corre: tempo limitado', '', resgatar, site] },
{ color: 0x009688, footer: 'VEXGAME NEWS • Dica do Vex', title: `🦊 O Vex achou: ${g.title} grátis`, linhas: ['Passando pra avisar antes que acabe, do jeitinho que a galera gosta.', '', prazo ? `⏳ **Resgate até ${prazo}**` : '⏳ **Resgate por tempo limitado**', preco ? `De ~~${preco}~~ por **nada**` : '', '', resgatar, site] },
{ color: 0xf44336, footer: 'VEXGAME NEWS • Última chamada', title: `🔥 Última chamada pro grátis: ${g.title}`, linhas: [prazo ? `Quando virar **${prazo}**, acabou.` : 'Quando o prazo virar, acabou.', '', frase, '', preco ? `Preço normal: ~~${preco}~~` : '', '', resgatar, site] },
{ color: 0x673ab7, footer: 'VEXGAME NEWS • Mistério revelado', title: `🎭 O misterioso era ${g.title}!`, linhas: ['E ele veio de graça. Quem esperou, se deu bem.', '', `*${frase}*`, '', prazo ? `⏳ **Até ${prazo}**` : '⏳ **Tempo limitado**', '', resgatar, site] },
{ color: 0x2196f3, footer: 'VEXGAME NEWS • Jogo grátis', title: `🎮 Jogo grátis na Epic: ${g.title}`, linhas: [`*${frase}*`, '', prazo ? `**Resgate até ${prazo}**` : '**Grátis por tempo limitado**', preco ? `Preço original: ~~${preco}~~ → **Grátis**` : '**Grátis**', '', resgatar, site] },
];
const e = estilos[indice % estilos.length];
return { title: e.title, url: g.url, description: e.linhas.join('\n').replace(/\n{3,}/g, '\n\n'), color: e.color, footer: { text: e.footer } };
}
for (const g of pending) {
const embed = montarEmbed(g, state.posted.length);
if (g.image) embed.image = { url: g.image };
await post({ username: 'VEXGAME NEWS', avatar_url: 'https://vexgamenews.com.br/og/vex-avatar-jogos-gratis.png', embeds: [embed] });
state.posted.push({ key: keyOf(g), title: g.title, url: g.url, until: g.until || null, postedAt: new Date().toISOString() });
state.posted = state.posted.slice(-200);
await writeFile(STATE, JSON.stringify(state, null, 2) + '\n');
console.log(`Postado: ${g.title}`);
await new Promise((r) => setTimeout(r, 1500));
}
