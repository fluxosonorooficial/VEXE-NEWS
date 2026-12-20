// Posta 1x/dia as melhores promoções de deals.js no canal 『🎮』promoções.
// Top 2 por plataforma (PC, Xbox, PlayStation, Nintendo), sem repetir a
// mesma oferta no mesmo preço (estado em discord-posted-promos.json).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const WEBHOOK = process.env.DISCORD_WEBHOOK_PROMOS_URL;
const DRY = process.env.DRY_RUN === '1';const SINGLE = ['1', 'true'].includes(String(process.env.SINGLE_TOP || '').toLowerCase());const PROMO_TITLE = process.env.PROMO_TITLE || '';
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
const phrase = d => d >= 90 ? 'Quase de graça — esse preço não dura! 😱' : d >= 75 ? 'Descontão daqueles que a gente ama! 🔥' : d >= 60 ? 'Preço caiu forte, vale conferir! 👀' : 'Oferta boa pra garantir na biblioteca! 🎮';
const deadline = d => {
  const v = d.until|| d.ends_at || d.deadline;
  if (!v) return String.fromCharCode(10) + 'Prazo nao informado pela loja';
  const t = new Date(v);
  return isNaN(t) ? '' : `\n⏰ Até ${t.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' (Brasilia)'}`;
};

const STATE = 'discord-posted-promos.json';
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : { lastDate: '', posted: {} };
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
if (state.lastDate === today && !DRY && !SINGLE) { console.log('Já postou hoje (' + today + '); anti-flood.'); process.exit(0); }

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

const embeds = picked.map(d => ({
  title: `${d.label} · ${d.title}`.slice(0, 256),
  url: (d.link || d.url),
  description: `${phrase(d.disc)}\n~~${brl(d.old)}~~ → **${brl(d.price)}** (-${d.disc}%) na ${d.store}${deadline(d)}\n🛒 [Ver na loja](${(d.link || d.url)}) · 🌐 [Promoções no site](https://vexgamenews.com.br/?aba=deals)`,
  color: 0x8b5cf6,
  ...(d.image ? { image: { url: d.image } } : {}),
  footer: { text: 'VEXGAME NEWS · preço conferido na loja, pode mudar' },
}));
const res = await fetch(WEBHOOK + '?wait=true', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    username: 'VEXGAME NEWS Promoções',
    avatar_url: 'https://vexgamenews.com.br/og/vex-avatar-promocoes.png?v=2',
    content: SINGLE ? '🔥 **Promoção top do dia** — corre que preço de promoção voa! 🎮' : '🔥 **Melhores promoções do dia** — PC, Xbox, PlayStation e Nintendo. Corre que preço de promoção voa! 🎮',
    embeds,
  }),
});
if (!res.ok) { console.error('Discord respondeu', res.status, await res.text()); process.exit(1); }
for (const d of picked) state.posted[d.id] = d.price;
if (!SINGLE) state.lastDate = today;
writeFileSync(STATE, JSON.stringify(state, null, 2) + '\n');
console.log('Postado no canal de promoções:', picked.length, 'ofertas em', today);
