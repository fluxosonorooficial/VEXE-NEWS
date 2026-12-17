/* VEXGAME NEWS - jogo gratis da Epic troca sozinho na virada do horario.
   Fonte oficial: a mesma API da Epic que o robo de promocoes usa.
   Reclassifica free_games pelo relogio (from/until) e, na virada
   (quinta 13h Brasilia e viradas diarias do evento), busca o jogo
   atual direto na Epic e remonta a area. O contador regressivo
   existente continua contando ate o proximo jogo / fim do resgate. */
(function () {
  if (window.__vexEpicAuto) return;
  window.__vexEpicAuto = 1;
  var EPIC = 'https://store-site-backend-static-ipv4.ak.epicgames.com/freeGamesPromotions?locale=pt-BR&country=BR&allowCountries=BR';
  var origRender = window.renderDeals;
  var timer = null, fetching = false, lastFetch = 0;
  function fg() { var d = window.VEX_DEALS; return d ? (d.free_games = d.free_games || {}) : null; }
  function t(s) { var n = Date.parse(s || ''); return isNaN(n) ? 0 : n; }
  function label(iso) {
    try { return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)).replace(',', ' as'); }
    catch (e) { return ''; }
  }
  function normalize() {
    var d = fg(); if (!d) return;
    var now = Date.now();
    var cur = (d.epic_current || []).filter(function (g) { return !t(g.until) || t(g.until) > now; });
    var up = [];
    (d.epic_upcoming || []).forEach(function (g) {
      if (t(g.until) && t(g.until) <= now) return;
      if (t(g.from) && t(g.from) <= now && !/misterioso/i.test(g.title || '')) {
        if (!cur.some(function (c) { return c.title === g.title; })) cur.unshift(g);
      } else up.push(g);
    });
    d.epic_current = cur; d.epic_upcoming = up;
  }
  function nextBoundary() {
    var d = fg(); if (!d) return 0;
    var now = Date.now(), best = 0;
    (d.epic_current || []).concat(d.epic_upcoming || []).forEach(function (g) {
      [g.from, g.until].forEach(function (s) { var n = t(s); if (n > now && (!best || n < best)) best = n; });
    });
    return best;
  }
  function schedule() {
    clearTimeout(timer);
    var b = nextBoundary(); if (!b) return;
    var delay = Math.min(b - Date.now() + 1500, 2147483647);
    if (delay > 0) timer = setTimeout(function () { refresh(true); }, delay);
  }
  function stale() {
    var d = fg(); if (!d) return false;
    var now = Date.now();
    var hasCur = (d.epic_current || []).some(function (g) { return !t(g.until) || t(g.until) > now; });
    var due = (d.epic_upcoming || []).some(function (g) { return t(g.from) && t(g.from) <= now; });
    return !hasCur || due;
  }
  function rerender() { normalize(); schedule(); if (typeof origRender === 'function') origRender(); if (typeof window.renderEpicCountdown === 'function') window.renderEpicCountdown(); }
  function refresh(force) {
    if (fetching) return;
    if (!force && Date.now() - lastFetch < 60000) return;
    fetching = true; lastFetch = Date.now();
    fetch(EPIC, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('epic ' + r.status);
      return r.json();
    }).then(function (j) {
      var els = (j && j.data && j.data.Catalog && j.data.Catalog.searchStore && j.data.Catalog.searchStore.elements) || [];
      var now = Date.now(), cur = [], up = [];
      els.forEach(function (el) {
        var p = el.promotions; if (!p) return;
        var offers = [];
        (p.promotionalOffers || []).forEach(function (x) { (x.promotionalOffers || []).forEach(function (o) { offers.push(o); }); });
        (p.upcomingPromotionalOffers || []).forEach(function (x) { (x.promotionalOffers || []).forEach(function (o) { offers.push(o); }); });
        offers.filter(function (o) { return o.discountSetting && o.discountSetting.discountPercentage === 0; }).forEach(function (o) {
          var img = (el.keyImages || []).filter(function (i) { return /OfferImageWide|DieselStoreFrontWide|Thumbnail/i.test(i.type || ''); })[0] || (el.keyImages || [])[0];
          var slug = el.productSlug || el.urlSlug || ((el.catalogNs && el.catalogNs.mappings && el.catalogNs.mappings[0] && el.catalogNs.mappings[0].pageSlug) || '');
          var old = '';
          try { old = el.price.totalPrice.fmtPrice.originalPrice || ''; } catch (e) {}
          var g = { title: el.title, store: 'Epic Games', platform: 'PC', image: img ? img.url : '', link: slug ? 'https://store.epicgames.com/pt-BR/p/' + String(slug).replace(/\/home$/, '') : 'https://store.epicgames.com/pt-BR/free-games', price: 'Gratis', old_price: old, discount: '-100%', from: o.startDate, fromLabel: label(o.startDate), until: o.endDate, untilLabel: label(o.endDate) };
          if (t(o.startDate) <= now && t(o.endDate) > now) cur.push(g);
          else if (t(o.startDate) > now) up.push(g);
        });
      });
      var d = fg();
      if (cur.length && d) {
        d.epic_current = cur;
        if (up.length) d.epic_upcoming = up.sort(function (a, b) { return t(a.from) - t(b.from); });
        rerender();
      }
    }).catch(function () { setTimeout(function () { refresh(true); }, 60000); })
      .then(function () { fetching = false; });
  }
  if (typeof origRender === 'function') {
    window.renderDeals = function () { normalize(); schedule(); if (stale()) refresh(false); return origRender.apply(this, arguments); };
  }
  setTimeout(function () {
    if (!window.VEX_DEALS) return;
    normalize(); schedule(); refresh(true);
    if (document.querySelector('#dealsGrid') && typeof origRender === 'function') origRender();
  }, 800);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && window.VEX_DEALS) { normalize(); schedule(); if (stale()) refresh(true); }
  });
})();
