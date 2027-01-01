// Posta 1x/dia as melhores promoções de deals.js no canal 『🎮』promoções.
// Top 2 por plataforma (PC, Xbox, PlayStation, Nintendo), sem repetir a
// mesma oferta no mesmo preço (estado em discord-posted-promos.json).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const WEBHOOK = process.env.DISCORD_WEBHOOK_PROMOS_URL;
const DRY = process.env.DRY_RUN === '1';const FORCE = process.env.VEX_FORCE === '1';const SINGLE = ['1', 'true'].includes(String(process.env.SINGLE_TOP || '').toLowerCase());const PROMO_TITLE = process.env.PROMO_TITLE || '';
if (!WEBHOOK && !DRY) { console.log('Sem DISCORD_WEBHOOK_PROMOS_URL; nada a fazer.'); process.exit(0); }

const raw = readFileSync('deals.js', 'utf8');
const data = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
const GROUPS = [
  ['🖥️ PC', [['steam_br','Steam'],['nuuvem_br','Nuuvem'],['ig_br','Instant Gaming'],['gog_br','GOG']]],
  ['🟢 Xbox', [['xbox_br','Xbox']]],
  ['🔵 PlayStation', [['playstation_br','PlayStation']]],
  ['🔴 Nintendo', [['nintendo_br','Nintendo']]],
];
const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');const money = s => Number(String(s || '').replace(/[^0-9,]/g, '').replace(',', '.')) || 0;
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\((xbox|nintendo|playstation|ps4|ps5|steam|pc)\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/* Estilos variados (pedido do Wagner em 25/12/2026: nunca a mesma mensagem).
   Gira pelo dia + posicao do card: cada oferta sai diferente da vizinha e do dia anterior. */
const FRASES = {
  90: ['Quase de graça, esse preço não dura! 😱', 'Isso aqui é praticamente um presente! 🎁', 'Preço de banana em jogo bom, corre! 🍌', 'Se piscar, perde. Simples assim! 👀'],
  75: ['Descontão daqueles que a gente ama! 🔥', 'O preço despencou bonito aqui! 📉', 'Achado forte pra biblioteca! 💎', 'Esse desconto tá pedindo pra ser aproveitado! ⚡'],
  60: ['Preço caiu forte, vale conferir! 👀', 'Corte caprichado no preço! ✂️', 'Oferta que faz a carteira sorrir! 😄', 'Bom momento pra garantir esse! 🎯'],
  0: ['Oferta boa pra garantir na biblioteca! 🎮', 'Preço amigo, jogo garantido! 🤝', 'Pra quem tava esperando baixar, baixou! 📉', 'Vale o clique, confia! 🖱️'],
};
const diaDoAno = Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 864e5);
const phrase = (d, i) => { const pool = d >= 90 ? FRASES[90] : d >= 75 ? FRASES[75] : d >= 60 ? FRASES[60] : FRASES[0]; return pool[(diaDoAno + i) % pool.length]; };
const deadline = d => {
  const v = d.until|| d.ends_at || d.deadline;
  if (!v) return String.fromCharCode(10) + 'Prazo não informado pela loja';
  const t = new Date(v);
  return isNaN(t) ? '' : `\n⏰ Até ${t.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' (Brasília)'}`;
};

const STATE = 'discord-posted-promos.json';
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { lastDate: '', posted: {} };
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
if (state.lastDate === today && !DRY && !SINGLE && !FORCE) { console.log('Já postou hoje (' + today + '); anti-flood.'); process.exit(0); }

const picked = []; const all = [];
const seenTitles = new Set();
for (const [label, stores] of GROUPS) {
  const pool = [];
  for (const [key, store] of stores) for (const d of (data[key] || [])) {
    const price = money(d.saleLabel || d.price), old = money(d.normalLabel || d.old_price), disc = Number(d.discount);
    if (!(price > 0 && old > price && disc >= 50) || !d.title || !(d.link || d.url)) continue;
    if (/\b(dlc|season pass|moedas|coins|creditos|créditos|office|windows|antivirus|microsoft 365)\b/i.test(d.title)) continue;
    pool.push({ ...d, price, old, disc, store, label, id: key + '|' + norm(d.title) });
  }
  pool.sort((a, b) => b.disc - a.disc || a.price - b.price); all.push(...pool);
  let n = 0;
  for (const d of pool) {
    if (n >= 2) break;
    if (seenTitles.has(norm(d.title))) continue;
    if (state.posted[d.id] === d.price) continue; // mesma oferta, mesmo preço
    seenTitles.add(norm(d.title)); picked.push(d); n++;
  }
}
if (SINGLE) { const want = norm(PROMO_TITLE); const cand = all.filter(d => !want || norm(d.title).includes(want)).sort((a, b) => b.disc - a.disc || b.old - a.old); picked.length = 0; if (cand[0]) picked.push(cand[0]); } if (!picked.length) { console.log('Nenhuma oferta nova elegível hoje.'); process.exit(0); }
console.log('Selecionadas:', picked.map(d => `${d.label} ${d.title} ${d.disc}% ${brl(d.price)}`).join(' | '));

if (DRY) { console.log('DRY_RUN: nada postado.'); process.exit(0); }

const ESTILOS = [
  { color: 0x8b5cf6, footer: 'VEXGAME NEWS · preço conferido na loja, pode mudar', titulo: d => `${d.label} · ${d.title}`, corpo: (d, i) => `${phrase(d.disc, i)}\n~~${brl(d.old)}~~ → **${brl(d.price)}** (-${d.disc}%) na ${d.store}${deadline(d)}` },
  { color: 0xff5722, footer: 'VEXGAME NEWS · achado do dia', titulo: d => `🔥 -${d.disc}% em ${d.title} (${d.store})`, corpo: (d, i) => `De ~~${brl(d.old)}~~ por **${brl(d.price)}**. ${phrase(d.disc, i)}${deadline(d)}` },
  { color: 0xffc107, footer: 'VEXGAME NEWS · economia de verdade', titulo: d => `💸 ${d.title} por ${brl(d.price)}`, corpo: (d, i) => `Você economiza **${brl(d.old - d.price)}** nessa aqui. ${phrase(d.disc, i)}${deadline(d)}` },
  { color: 0x00bcd4, footer: 'VEXGAME NEWS · direto ao ponto', titulo: d => `${d.label} · ${d.title} — ${brl(d.price)}`, corpo: d => `**-${d.disc}%** na ${d.store} (era ${brl(d.old)}).${deadline(d)}` },
  { color: 0xe91e63, footer: 'VEXGAME NEWS · dica do Vex', titulo: d => `🦊 O Vex achou: ${d.title} com -${d.disc}%`, corpo: (d, i) => `${phrase(d.disc, i)} Sai por **${brl(d.price)}** na ${d.store}, contra ${brl(d.old)} do preço cheio.${deadline(d)}` },
  { color: 0x4caf50, footer: 'VEXGAME NEWS · biblioteca crescendo', titulo: d => `📚 +1 na biblioteca? ${d.title}`, corpo: (d, i) => `Por **${brl(d.price)}** (-${d.disc}% na ${d.store}) fica fácil dizer sim. ${phrase(d.disc, i)}${deadline(d)}` },
  { color: 0xf44336, footer: 'VEXGAME NEWS · corre que voa', titulo: d => `😱 ${d.title} caiu pra ${brl(d.price)}!`, corpo: (d, i) => `Era ${brl(d.old)}, agora tá **${brl(d.price)}** na ${d.store}. ${phrase(d.disc, i)}${deadline(d)}` },
  { color: 0x3f51b5, footer: 'VEXGAME NEWS · alerta de oferta', titulo: d => `🚨 ${d.label} · ${d.title}`, corpo: d => `**Preço:** ${brl(d.price)} (-${d.disc}%)\n**Loja:** ${d.store}\n**Preço cheio:** ${brl(d.old)}${deadline(d)}` },
];
const embeds = picked.map((d, i) => {
  const e = ESTILOS[(diaDoAno + i) % ESTILOS.length];
  return {
    title: e.titulo(d).slice(0, 256),
    url: (d.link || d.url),
    description: `${e.corpo(d, i)}\n🛒 [Ver na loja](${(d.link || d.url)}) · 🌐 [Promoções no site](https://vexgamenews.com.br/?aba=deals)`,
    color: e.color,
    ...(d.image ? { image: { url: d.image } } : {}),
    footer: { text: e.footer },
  };
});
const CABECALHOS = [
  '🔥 **Melhores promoções do dia** — PC, Xbox, PlayStation e Nintendo. Corre que preço de promoção voa! 🎮',
  '💸 **Caçada de ofertas de hoje** — os descontos mais fortes de cada plataforma, num lugar só! 🎯',
  '🦊 **O Vex garimpou pra você** — promoção boa em todas as plataformas, confere aí! 👀',
  '📉 **Preços caíram** — seleção do dia pra encher a biblioteca gastando pouco! 📚',
  '⚡ **Rodada de ofertas no ar** — PC, Xbox, PlayStation e Nintendo, sem enrolação! 🎮',
  '🎁 **Achados do dia** — desconto de verdade, conferido na loja. Aproveita! 🔥',
];
const res = await fetch(WEBHOOK + '?wait=true', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'VEXGAME NEWS Promoções',
    avatar_url: 'https://vexgamenews.com.br/og/vex-avatar-promocoes.png?v=2',
    content: SINGLE ? '🔥 **Promoção top do dia** — corre que preço de promoção voa! 🎮' : CABECALHOS[diaDoAno % CABECALHOS.length],
    embeds,
  }),
});
if (!res.ok) { console.error('Discord respondeu', res.status, await res.text()); process.exit(1); }
for (const d of picked) state.posted[d.id] = d.price;
if (!SINGLE) state.lastDate = today;
writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
console.log('Postado no canal de promoções:', picked.length, 'ofertas em', today);
