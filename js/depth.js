// Derinlik: vasal oyuncunun bağımsızlık yolu, yapay zekânın barışta vasal kurması, seçimli imparatorluk,
// komutanların yaşlanıp ölmesi, kış ve yıpranma.
'use strict';

G.depth = {};
(function () {
  const DP = G.depth, V = G.vassal, D = G.dip, U = G.ui, WF = G.war;
  const YEAR = 24 * 365, MONTH = 24 * 30;
  const N = t => G.S.nations[t];
  const alive = t => !!(N(t) && N(t).alive);
  const provs = t => G.nationStats(t).provs;

  // ================================================================ 1) VASAL OYUNCU
  // Destekçiler: efendimizle arası kötü olan bağımsız ülkeler; altınla gizli söz verirler, savaş açınca katılırlar.
  DP.supportCost = t => Math.round((50 + D.power(t) / 1500) / 5) * 5;
  DP.patrons = function (me) {
    const lord = N(me).overlord;
    if (!lord) return [];
    const near = new Set();
    for (const t of [me, ...G.realm(lord)]) for (const x of G.ai.neighbors()[t] || []) near.add(x);
    return [...near].filter(t => alive(t) && !N(t).overlord && !N(t).rebel && !G.sameRealm(t, me) && !D.allied(t, lord))
      .map(t => ({ t, op: D.opinion(t, lord), mine: D.opinion(t, me), pow: D.power(t) })).sort((a, b) => (a.op - a.mine) - (b.op - b.mine)).slice(0, 5);
  };
  DP.canSupport = function (me, t) {
    const n = N(me), x = DP.patrons(me).find(q => q.t === t);
    if ((n.backers || []).includes(t)) return [false, 'Zaten söz verdi.'];
    if (!x) return [false, 'Artık uygun değil.'];
    const c = DP.supportCost(t);
    if (x.op - x.mine > -20) return [false, `Efendimizi bizden çok seviyor (ona ${Math.round(x.op)}, bize ${Math.round(x.mine)}). İlişkimiz en az 20 puan daha iyi olmalı.`];
    if (n.gold < c) return [false, `${c} altın gerekir.`];
    return [true, `${c} altın: bağımsızlık savaşında yanımızda savaşır.`];
  };
  DP.support = function (me, t) {
    if (!DP.canSupport(me, t)[0]) return false;
    const n = N(me);
    const c = DP.supportCost(t);
    n.gold -= c; N(t).gold += c;
    (n.backers ||= []).push(t);
    D.add(me, t, 10);
    // sır sızabilir
    if (G.rng() < 0.2) { V.mod(me, -15, 'Gizli mektuplar ele geçti', 4); D.add(me, n.overlord, -30); U.toast('Mektuplarımız efendimizin eline geçti!', 'war'); }
    return true;
  };
  DP.power = function (me) {
    const lord = N(me).overlord;
    const own = G.nationStats(me).men + N(me).manpower * 0.3;
    const back = (N(me).backers || []).filter(alive).reduce((s, t) => s + D.power(t) * 0.7, 0);
    return { us: own + back, lord: Math.max(1, D.power(lord) - own) };
  };
  // Barışla ayrılma: efendi zayıf, meşgul ya da biz güçlüysek razı olur
  DP.askChance = function (me) {
    const L = N(N(me).overlord), p = DP.power(me);
    return G.clamp(0.05 + (p.us / p.lord - 0.5) * 0.22 + (L.enemies.size ? 0.12 : 0) + ((L.stability ?? 60) < 35 ? 0.12 : 0) + (L.regency > G.S.hour ? 0.1 : 0) + D.opinion(N(me).overlord, me) / 600, 0.02, 0.85);
  };
  DP.canAsk = function (me) {
    const n = N(me);
    if (n.askedFree && G.S.hour - n.askedFree < 2 * YEAR) return [false, 'İki yılda bir istenebilir.'];
    return [true, `Kabul ihtimali %${Math.round(DP.askChance(me) * 100)}. Reddederse ilişkimiz bozulur.`];
  };
  DP.ask = function (me) {
    const n = N(me), lord = n.overlord, ok = G.rng() < DP.askChance(me);
    n.askedFree = G.S.hour;
    if (ok) {
      n.overlord = null; n.backers = []; n.stability = Math.min(100, (n.stability ?? 60) + 10);
      G.log(`${n.name} barış yoluyla bağımsız oldu.`, 'good', [me, lord]);
      G.labelsDirty = true; G.mapDirty = true;
    } else D.add(me, lord, -25);
    return ok;
  };
  DP.canRevolt = function (me) {
    const n = N(me);
    if (n.enemies.size) return [false, 'Önce süren savaşlar bitmeli.'];
    if ((n.truces[n.overlord] || 0) > G.S.hour) return [false, 'Son yeminimiz üzerinden yeterince zaman geçmedi.'];
    const oath = (n.loyalty ?? 60) >= 50;
    return [true, oath ? 'Bağlılık yeminini bozmak istikrarı 15 düşürür.' : 'Sadakatimiz zaten kalmadı: halk arkamızda (+5 istikrar).'];
  };
  DP.revolt = function (me) {
    if (!DP.canRevolt(me)[0]) return false;
    const n = N(me), lord = n.overlord;
    n.stability = G.clamp((n.stability ?? 60) + ((n.loyalty ?? 60) >= 50 ? -15 : 5), 0, 100);
    const back = (n.backers || []).filter(t => alive(t) && !N(t).overlord && !D.allied(t, lord) && !G.atWar(t, me));
    n.backers = [];
    V.rebel(me);
    const war = G.findWar(me, lord);
    if (war) for (const t of back) if (!war.att.has(t) && !war.def.has(t)) G.joinWar(war, t, war.att.has(me));
    if (back.length) G.log(`${back.map(t => N(t).name).join(', ')} bağımsızlık savaşımıza katıldı.`, 'good', [me, ...back]);
    return true;
  };

  const card = U.PAGES.vasallar, bind = U.PAGE_BIND.vasallar;
  U.PAGES.vasallar = function () {
    const S = G.S, me = S.player, n = N(me);
    let top = '';
    if (n.overlord) {
      const p = DP.power(me), pat = DP.patrons(me), [aok, awhy] = DP.canAsk(me), [rok, rwhy] = DP.canRevolt(me);
      const r = p.us / p.lord, w = Math.round(100 * p.us / (p.us + p.lord));
      const fac = V.factors(me).map(([l, x]) => `<div class="vs-f"><span>${G.esc(l)}</span><b class="${x > 0 ? 'good' : x < 0 ? 'bad' : ''}">${x > 0 ? '+' : ''}${Math.round(x)}</b></div>`).join('');
      top = `<div class="vs-free"><h3 class="pg-h">Bağımsızlık yolu</h3>
        <div class="vf-bar" title="Bizim ve destekçilerimizin gücü / efendimizin gücü"><div style="width:${w}%">${w}%</div><span>${G.esc(N(n.overlord).name)}</span></div>
        <p>${r > 1.1 ? 'Efendimizden güçlüyüz: bir savaş kazanılabilir.' : r > 0.7 ? 'Güçler yakın: destekçi bulursak kazanabiliriz.' : 'Tek başımıza yenemeyiz: destekçi arayın, ordu kurun ya da efendimizin başı dertteyken davranın.'}</p>
        <div class="vf-acts"><button data-df="ask" ${aok ? '' : 'disabled'}>🕊 Bağımsızlık iste<small>${G.esc(awhy)}</small></button>
          <button data-df="revolt" ${rok ? '' : 'disabled'}>⚔ Bağımsızlık savaşı aç<small>${G.esc(rwhy)}</small></button></div>
        <h4>Gizli destekçiler</h4>
        ${pat.length ? pat.map(x => { const [ok, why] = DP.canSupport(me, x.t), has = (n.backers || []).includes(x.t); return `<div class="vf-pat">${U.flag(x.t)} <span class="link" data-nation="${x.t}">${G.esc(N(x.t).name)}</span><small>${has ? 'Savaşta yanımızda' : G.esc(why)}</small>${has ? '<b class="good">✓</b>' : `<button data-df="sup" data-t="${x.t}" ${ok ? '' : 'disabled'}>Söz al</button>`}</div>`; }).join('') : '<p class="muted">Çevremizde uygun bir ülke yok.</p>'}
        <details class="vs-fac"><summary>Sadakatimizi belirleyenler</summary>${fac}</details></div>`;
    }
    return top + electHtml(me) + card();
  };
  U.PAGE_BIND.vasallar = function (el) {
    bind(el);
    const me = G.S.player;
    el.querySelectorAll('[data-df]').forEach(b => b.onclick = () => {
      const k = b.dataset.df, lord = N(me).overlord;
      if (k === 'ask') { const ok = DP.ask(me); U.showEvent(ok ? 'Bağımsızız!' : 'İstek Reddedildi', ok ? `${N(lord).name} bağlılık yeminimizden vazgeçti. Artık kendi yolumuzu kendimiz çizeceğiz.` : `${N(lord).name} elçimizi soğuk karşıladı: "Yemin yemindir."`, [{ text: ok ? 'Yaşasın bağımsızlık!' : 'Bekleyeceğiz' }]); }
      else if (k === 'sup') DP.support(me, b.dataset.t);
      else if (k === 'revolt') U.showEvent('Bağımsızlık Savaşı', `${N(lord).name} tacına karşı ayaklanacağız. Kazanırsak bağımsız oluruz; yenilirsek yeniden vasal oluruz.`, [{ text: 'Sancakları açın!', action: () => { DP.revolt(me); U.closePage(); U.refreshTop(); } }, { text: 'Henüz değil' }]);
      else if (k === 'bribe') DP.bribe(b.dataset.t);
      U.renderPage(); U.refreshTop();
    });
  };

  // ================================================================ 2) YAPAY ZEKÂ BARIŞTA VASAL KURAR
  DP.aiVassals = function () {
    const S = G.S;
    for (const n of Object.values(S.nations)) {
      if (!n.alive || n.tag === S.player || n.overlord || n.rebel || n.enemies.size) continue;
      const w = provs(n.tag), cnt = V.list(n.tag).length;
      // geniş devlet uzak ve yabancı toprakları vasala bırakır
      if (w > 40 && cnt < 8 && G.rng() < 0.012 * (w / 60)) {
        const nc = G.cul.get(n.culture);
        const c = V.candidates(n.tag).filter(x => x.provs.length >= 3 && x.provs.length < w * 0.25 && x.provs.some(p => p.conquered || (p.cul && nc && (G.cul.get(p.cul) || {}).group !== nc.group)));
        if (c.length) { V.create(n.tag, G.pick(c).provs.map(p => p.id)); continue; }
      }
      // küçük komşu koruma ister
      if (w > 15 && cnt < 8 && G.rng() < 0.01) {
        const t = [...(G.ai.neighbors()[n.tag] || [])].find(x => alive(x) && !N(x).major && !N(x).overlord && !N(x).rebel && !N(x).enemies.size && x !== S.player && provs(x) <= 5 && G.rel.sameFamily(N(x).religion, n.religion) && D.opinion(x, n.tag) > 15 && D.power(x) < D.power(n.tag) * 0.12);
        if (t) DP.protect(n.tag, t);
        continue;
      }
      // sadık ve eski vasalı ilhak eder
      if (G.rng() < 0.01) { const v = V.list(n.tag).find(x => x.tag !== S.player && !V.DUCHIES[x.tag] && V.kind(x) !== 'halife' && x.loyalty > 75 && provs(x.tag) <= 6 && V.canAnnex(n.tag, x.tag)[0]); if (v) V.annex(n.tag, v.tag); }
    }
    // küçük oyuncuya güçlü komşudan himaye teklifi
    const me = S.player, p = N(me);
    if (p && p.alive && !p.overlord && !p.enemies.size && provs(me) <= 8 && G.rng() < 0.01) {
      const l = [...(G.ai.neighbors()[me] || [])].find(x => alive(x) && !N(x).overlord && !G.atWar(x, me) && D.power(x) > D.power(me) * 4 && G.rel.sameFamily(N(x).religion, p.religion));
      if (l) U.showEvent('Himaye Teklifi', `${N(l).name} bizi koruması altına almayı öneriyor: haraç ve asker karşılığında bütün düşmanlarımıza karşı yanımızda olacak.`, [
        { text: 'Kabul edin', sub: 'vasal oluruz · +150 altın · istikrar −5', action: () => { DP.protect(l, me); p.gold += 150; p.stability = Math.max(0, (p.stability ?? 60) - 5); } },
        { text: 'Nazikçe reddedin', sub: 'ilişki −15', action: () => D.add(l, me, -15) },
        { text: 'Özgür doğduk!', sub: 'istikrar +6 · ilişki −45', action: () => { p.stability = Math.min(100, (p.stability ?? 60) + 6); D.add(l, me, -45); } }]);
    }
  };
  DP.protect = function (lord, tag) {
    const n = N(tag);
    for (const t of [...n.allies]) { n.allies.delete(t); if (N(t)) N(t).allies.delete(tag); }
    for (const v of V.list(tag)) v.overlord = lord;
    n.overlord = lord; n.loyalty = 65; n.tribLevel = 'hafif'; n.vassalSince = G.S.hour; n.justify = null;
    D.add(lord, tag, 30);
    G.log(`${n.name}, ${N(lord).name} himayesine girdi.`, 'info', [lord, tag]);
    G.labelsDirty = true; G.mapDirty = true;
  };

  // ================================================================ 3) SEÇİMLİ İMPARATORLUK
  // Roma Kralı'nı prensler seçer: imparator ölünce her büyük vasal sadakatine göre oy verir.
  const isElective = n => n && n.tag === 'HRE' && n.alive && !n.focus.done.has('hre_hereditary');
  DP.electors = () => V.list('HRE').filter(v => V.DUCHIES[v.tag] || provs(v.tag) >= 4).sort((a, b) => provs(b.tag) - provs(a.tag)).slice(0, 9);
  DP.votes = function () {
    const h = N('HRE').heir, skill = h ? (h.sk.adm + h.sk.dip + h.sk.mil) / 3 - 3 : -2;
    return DP.electors().map(v => { const s = (v.loyalty ?? 60) + skill * 5 + ((v.bribed || 0) > G.S.hour ? 25 : 0) + (h ? 0 : -10); return { v, s, yes: s >= 50 }; });
  };
  DP.BRIBE = 45;
  DP.bribe = function (t) {
    const n = N('HRE'), v = N(t);
    if (n.gold < DP.BRIBE || (v.bribed || 0) > G.S.hour) return false;
    n.gold -= DP.BRIBE; v.gold += DP.BRIBE; v.bribed = G.S.hour + 6 * YEAR;
    return true;
  };
  function electHtml(me) {
    const n = N(me);
    if (!isElective(n)) return '';
    const vs = DP.votes(), yes = vs.filter(x => x.yes).length;
    if (!vs.length) return '';
    return `<div class="vs-free"><h3 class="pg-h">Prenslerin seçimi</h3>
      <p>Taç babadan oğula kendiliğinden geçmez. ${G.esc(n.ruler)} ölünce prensler ${n.heir ? `<b>${G.esc(n.heir.name)}</b>` : 'yeni bir aday'} için oy verir. Çoğunluk yoksa taht karışır ve sadakatsiz prensler karşı kral çıkarabilir.</p>
      <div class="vf-bar"><div style="width:${Math.max(8, 100 * yes / vs.length)}%">${yes} oy</div><span>${vs.length - yes} karşı</span></div>
      ${vs.map(x => `<div class="vf-pat">${U.flag(x.v.tag)} <span class="link" data-nation="${x.v.tag}">${G.esc(x.v.name)}</span><small>sadakat ${Math.round(x.v.loyalty ?? 60)}${(x.v.bribed || 0) > G.S.hour ? ' · armağan aldı (+25)' : ''}</small><b class="${x.yes ? 'good' : 'bad'}">${x.yes ? 'Evet' : 'Hayır'}</b>${(x.v.bribed || 0) > G.S.hour ? '' : `<button data-df="bribe" data-t="${x.v.tag}" ${n.gold < DP.BRIBE ? 'disabled' : ''} title="Altı yıl boyunca oyuna +25">${DP.BRIBE} altın armağan</button>`}</div>`).join('')}</div>`;
  }
  const baseDie = G.dyn.die;
  G.dyn.die = function (n) {
    const elect = isElective(n) ? DP.votes() : null;
    baseDie(n);
    if (!elect || elect.length < 3) return;
    const yes = elect.filter(x => x.yes).length, me = n.tag === G.S.player, no = elect.filter(x => !x.yes).map(x => x.v);
    for (const x of elect) x.v.bribed = 0;
    if (yes * 2 > elect.length) {
      n.stability = Math.min(100, (n.stability ?? 60) + 5);
      if (me) U.showEvent('Prensler Seçti', `${elect.length} prensten ${yes} tanesi ${G.ek(n.ruler, 'a')} oy verdi. Aachen'da taç giydi.`, [{ text: 'Vivat rex!', sub: 'istikrar +5' }]);
      return;
    }
    n.stability = Math.max(0, (n.stability ?? 60) - 15);
    const worst = no.filter(v => v.alive && v.overlord === 'HRE' && v.tag !== G.S.player && !v.enemies.size).sort((a, b) => (a.loyalty ?? 60) - (b.loyalty ?? 60))[0];
    if (!me) { G.log(`Alman prensleri ${G.ek(n.ruler, 'u')} tanımakta ayak sürüyor.`, 'info', ['HRE']); if (worst && worst.loyalty < 35 && !n.enemies.size) V.rebel(worst.tag, { title: 'Karşı Kral' }); return; }
    const price = Math.max(80, no.length * 60);
    U.showEvent('Çoğunluk Sağlanamadı', `Prenslerin yalnızca ${yes} / ${elect.length} oyu ${G.ek(n.ruler, 'dan')} yana. ${no.slice(0, 3).map(v => v.name).join(', ')} başka bir aday istiyor.`, [
      { text: 'Oyları satın alın', sub: `−${price} altın`, disabled: n.gold < price, action: () => { n.gold -= price; for (const v of no) V.mod(v.tag, 10, 'Seçim armağanı', 4); } },
      { text: 'Ayrıcalık fermanı imzalayın', sub: 'karşı oy verenler: haraç kalıcı olarak azalır, sadakat artar', action: () => { for (const v of no) { v.privileges = Math.min(V.MAX_PRIV, (v.privileges || 0) + 1); V.mod(v.tag, 12, 'Seçim fermanı', 5); } } },
      { text: 'Taç Tanrı\'dan gelir!', sub: worst ? `${worst.name} karşı kral çıkarır: savaş` : 'istikrar −8', action: () => { if (worst) V.rebel(worst.tag, { title: 'Karşı Kral', threshold: 40 }); else n.stability = Math.max(0, n.stability - 8); } }]);
  };

  // ================================================================ 4) KOMUTANLARIN ÖMRÜ
  const born = g => (g.born ??= G.S.time.y - (24 + (g.skill || 1) * 3 + Math.floor(G.rng() * 22)));
  DP.ageOf = g => G.S.time.y - born(g);
  const chance = age => (age < 45 ? 0.0006 : age < 55 ? 0.002 : age < 62 ? 0.006 : age < 70 ? 0.014 : 0.03);
  const replace = function (tag, old, cb, why) {
    const h = G.makeLeader(tag, false);
    // yanında yetişen halefi: ustasının tecrübesinden bir şeyler almıştır
    h.skill = G.clamp(Math.max(h.skill, old.skill - 2), 1, 4); h.xp = 0;
    h.born = G.S.time.y - 26 - Math.floor(G.rng() * 14);
    cb(h);
    if (tag === G.S.player) G.log(`Komutan ${old.name} ${why} öldü (${DP.ageOf(old)} yaşında, ${'★'.repeat(old.skill)}). Yerine ${h.name} geçti (${'★'.repeat(h.skill)}).`, old.skill >= 3 ? 'war' : 'info', [tag]);
  };
  DP.commanders = function () {
    const S = G.S;
    for (const a of S.armies) {
      const g = a.general;
      if (!g) continue;
      const war = a.inCombat != null && S.hour - a.inCombat < MONTH ? 0.004 : 0;
      if (G.rng() < chance(DP.ageOf(g)) + war) replace(a.tag, g, h => { a.general = h; a.maxMen = G.command.capFor(h.skill) + (N(a.tag).capBonus || 0); }, war && DP.ageOf(g) < 55 ? 'savaşta yaralanıp' : 'eceliyle');
    }
    for (const m of S.marshals || []) if (m.leader && G.rng() < chance(DP.ageOf(m.leader))) replace(m.tag, m.leader, h => { h.skill = Math.max(2, h.skill); m.leader = h; }, 'eceliyle');
  };

  // ================================================================ 5) KIŞ VE YIPRANMA
  // Yalnızca kendi diyarı dışındaki ordular yıpranır. Günlük kayıp oranı ve sebebi.
  DP.CROWD = 45000;
  DP.attrition = function (a, load) {
    const S = G.S, p = S.provinces[a.prov];
    if (a.fleet != null || a.encircled || !p || G.sameRealm(p.ctrl, a.tag)) return null;
    const m = S.time.m, lat = p.lat ??= G.unprojLat(p.y), t = p.terrain, out = [];
    const winter = m === 11 || m <= 1;
    let v = 0;
    if (winter && (lat > 45 || ((t === 'dag' || t === 'tepe') && lat > 34))) { v += lat > 54 ? 0.004 : lat > 45 ? 0.0022 : 0.0016; if (t === 'dag' || t === 'tayga' || t === 'tundra') v += 0.0015; out.push('kış'); }
    if (t === 'col') { v += m >= 4 && m <= 8 ? 0.0035 : 0.0012; out.push('çöl'); }
    const men = load ? load[a.prov + a.tag] : a.men, cap = DP.CROWD * (p.kind === 'rural' ? 0.8 : 1.3);
    if (men > cap) { v += Math.min(0.006, 0.002 * (men / cap)); out.push('kalabalık'); }
    if (!v) return null;
    if (a.general && a.general.trait === 'lojistik') v *= 0.5;
    const n = N(a.tag);
    if (t === 'col' && ['misir', 'arap', 'berberi', 'magrip'].includes(n.culture)) v *= 0.5;
    if (n.cav > 0.5 && t === 'bozkir') v *= 0.6;
    return { v, why: out.join(', ') };
  };
  const baseDaily = WF.daily;
  WF.daily = function () {
    baseDaily();
    const S = G.S, load = {};
    for (const a of S.armies) if (a.fleet == null) load[a.prov + a.tag] = (load[a.prov + a.tag] || 0) + a.men;
    for (const a of S.armies.slice()) {
      const x = DP.attrition(a, load);
      a.attr = x ? x.why : null;
      if (!x) continue;
      WF.kill(a, a.men * x.v, null);
      a.org = Math.max(20, a.org - 1.5);
    }
  };
  const baseSpeed = G.armySpeed;
  G.armySpeed = a => baseSpeed(a) * (a.attr && a.attr.includes('kış') ? 0.8 : 1);

  const baseAlerts = U.alerts;
  U.alerts = function () {
    const out = baseAlerts(), hit = G.S.armies.filter(a => a.tag === G.S.player && a.attr);
    if (hit.length) out.splice(out.findIndex(x => x.cls === 'tip') < 0 ? out.length : out.findIndex(x => x.cls === 'tip'), 0, { ico: '❄', cls: 'warn', text: `${hit.length} ordumuz yıpranıyor (${[...new Set(hit.map(a => a.attr))].join('; ')}). Kendi topraklarınızda dinlendirin ya da dağıtın.`, go: () => { const p = G.S.provinces[hit[0].prov]; G.map.glide = { x: p.x, y: p.y, scale: Math.max(G.map.cam.scale, 26) }; G.selectArmies(hit, false); } });
    return out;
  };

  const baseMonthly = D.monthly;
  D.monthly = function () { baseMonthly(); DP.aiVassals(); DP.commanders(); };
})();
