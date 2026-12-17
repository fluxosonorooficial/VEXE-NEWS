// scripts/auditar-capas.mjs
// Auditoria de capas das materias recentes (16/12/2026).
// Regra: capa conferida APARECENDO (arquivo local decodificavel, com dimensoes
// reais, e cadeia de exibicao funcionando), nao so a URL da origem respondendo.
// Origem que bloqueia o proxy (ex.: Gematsu 403 no weserv) derrubava o leitor
// interno: o fallback antigo era relativo ('og/<id>.jpg') e, sob
// /noticia/<id>/, virava /noticia/<id>/og/<id>.jpg (404). Cadeia nova: proxy
// da capa local -> /og/<id>.jpg absoluto -> proxy da origem -> origem.
// Uso: node scripts/auditar-capas.mjs [--limite 40] [--live] [--falhar]
import fs from 'node:fs';
import path from 'node:path';
const SITE = 'https://vexgamenews.com.br';
const args = process.argv.slice(2);
const limite = Math.max(1, Number(args[args.indexOf('--limite') + 1]) || 9999);
const live = args.includes('--live');
const falhar = args.includes('--falhar');
function jpegDim(buf) { if(buf.length>24&&buf[0]===0x89&&buf[1]===0x50)return{w:buf.readUInt32BE(16),h:buf.readUInt32BE(20)};
  if (!buf || buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}
function proxy(u, w) {
  return 'https://images.weserv.nl/?url=' + encodeURIComponent(String(u).replace(/^https?:\/\//, '')) + '&w=' + w + '&h=' + Math.round(w * 9 / 16) + '&fit=cover&output=webp&q=72';
}
function photon(u){try{const x=new URL(u);return x.hostname.endsWith('.wp.com')?'':'https://i0.wp.com/'+x.hostname+x.pathname+'?w=1200'}catch{return ''}} async function testa(url) {
  if (!url) return { ok: false, status: 0, tipo: '' };
  try {
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0 VEXGAME-NEWS-auditoria-capas', Referer: SITE + '/' } });
    const tipo = r.headers.get('content-type') || '';
    const buf = Buffer.from(await r.arrayBuffer());
    return { ok: r.ok && /^image\//.test(tipo) && buf.length > 3000, status: r.status, tipo, bytes: buf.length };
  } catch (e) {
    return { ok: false, status: 0, tipo: String(e && e.message || e).slice(0, 80) };
  }
}
const dados = JSON.parse(fs.readFileSync('articles.json', 'utf8'));
const lista = (Array.isArray(dados) ? dados : dados.articles || []).slice(0, limite);
const quebradas = [];
for (const a of lista) {
  const ogPath = path.join('og', a.id + '.jpg');
  let og = { existe: false, bytes: 0, w: 0, h: 0 };
  if (fs.existsSync(ogPath)) {
    const buf = fs.readFileSync(ogPath);
    const dim = jpegDim(buf);
    og = { existe: true, bytes: buf.length, w: dim ? dim.w : 0, h: dim ? dim.h : 0 };
  }
  const localOk = og.existe && og.bytes > 3000 && og.w >= 600 && og.h >= 300;
  let host = '';
  try { host = new URL(a.image).host; } catch {}
  const linha = { id: a.id, titulo: String(a.title || '').slice(0, 70), host, og, localOk };
  if (live) {
    const localUrl = SITE + '/og/' + a.id + '.jpg';
    linha.proxyOrigem = await testa(a.image ? proxy(a.image, 1200) : '');
    linha.proxyLocal = await testa(proxy(localUrl, 1200));
    linha.localLive = await testa(localUrl);
    linha.leitorAntigoRisco = !linha.proxyOrigem.ok;
    linha.photon = await testa(a.image ? photon(a.image) : ''); linha.cadeiaNovaOk = linha.proxyLocal.ok || linha.localLive.ok || linha.proxyOrigem.ok || linha.photon.ok;
  }
  const ok = localOk && (!live || linha.cadeiaNovaOk);
  if (!ok) quebradas.push(a.id);
  console.log(JSON.stringify(linha));
}
console.log('RESUMO limite=' + limite + ' live=' + live + ' quebradas=' + JSON.stringify(quebradas));
if (falhar && quebradas.length) process.exit(1);
