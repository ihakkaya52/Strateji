// Canlı rakipler: zorluk, tehdit (saldırganlık) ve koalisyonlar, zenginleşince savaşan yapay zekâ,
// tarihî yükselişler (Selçuklu, Norman, Rûm). Tarihî toprak değişiklikleri yalnızca iki tarafı da yapay zekâ yönetiyorsa işler.
'use strict';

G.rivals = {};
(function () {
  const RV = G.rivals, D = G.dip;
  const YEAR = 24 * 365;
  const N = t => G.S.nations[t];
  const alive = t => !!(N(t) && N(t).alive);
  const strength = t => D.power(t);

  // ------------------------------------------------------------ zorluk
  RV.LEVELS = {
    kolay: { name: 'Kolay', desc: 'Komşular ihtiyatlı, gelir +%15.', need: 2.3, calm: 14, foe: 0.7, atk: 0.92, income: 1.15 },
    normal: { name: 'Normal', desc: 'Zengin ya da yayılmacı bir devletin karşısında komşular birleşir.', need: 1.5, calm: 8, foe: 0.95, atk: 1, income: 1 },
    zor: { name: 'Zor', desc: 'Komşular fırsat kollar, koalisyonlar daha erken ve daha güçlü kurulur.', need: 1.2, calm: 5, foe: 1.25, atk: 1.08, income: 0.92 },
  };
  // yenilgiden sonra soluklanma: oyuncu toprak kaybettiyse yeni düşmanlar bir süre beklemeye geçer
  const MERCY = { kolay: 9, normal: 5, zor: 1 };
  RV.mercy = () => { const r = G.S.rival; return !!r && r.lastLoss != null && G.S.hour - r.lastLoss < MERCY[G.S.difficulty || 'normal'] * YEAR; };
  RV.trackLoss = function () {
    const S = G.S, r = S.rival ||= { calmSince: S.hour, plot: null, next: S.hour + 2 * YEAR }, now = G.provsOf(S.player).length;
    if (r.provs != null && r.provs - now >= Math.max(1, r.provs * 0.03)) r.lastLoss = S.hour;
    r.provs = now;
  };
  // Dandanakan kuşağı: oyuncu Selçuklu'yu seçtiyse Mesud'un ordusu susuz ve bitkin başlar
  RV.start = function () {
    const S = G.S;
    if (S.player !== 'SEL' || !alive('GAZ')) return;
    const k = { kolay: 0.45, normal: 0.6, zor: 0.85 }[S.difficulty || 'normal'];
    for (const a of S.armies) if (a.tag === 'GAZ') { a.men = Math.round(a.men * k); a.org = 45; }
    N('GAZ').manpower *= k; N('GAZ').stability = 40;
  };
  RV.level = () => RV.LEVELS[(G.S && G.S.difficulty) || 'normal'];
  const baseBudget = G.econ.budget;
  G.econ.budget = function (n, provs, armies) {
    const b = baseBudget(n, provs, armies);
    if (n.tag === G.S.player) {
      const add = b.income * (RV.level().income - 1);
      b.tax += add; b.income += add; b.net += add;
    }
    return b;
  };
  const basePower = G.armyPower;
  G.armyPower = function (a, att, ph, frac) {
    const v = basePower(a, att, ph, frac), S = G.S;
    return a.tag !== S.player && N(a.tag).enemies.has(S.player) ? v * RV.level().atk : v;
  };

  // ------------------------------------------------------------ tehdit: fetihler komşuları korkutur, zamanla unutulur
  const baseMod = D.modifiers;
  D.modifiers = function (a, b, only) {
    const out = baseMod(a, b, only), nb = N(b);
    if (nb && nb.threat > 15 && !G.sameRealm(a, b)) out.push([`Yayılmacı komşu (tehdit ${Math.round(nb.threat)})`, -Math.round(Math.min(45, nb.threat * 0.4))]);
    return out;
  };
  RV.track = function () {
    const S = G.S;
    for (const p of S.provinces) {
      if (!p.owner) continue;
      if (p.thOwner && p.thOwner !== p.owner) {
        const n = N(p.owner);
        if (n && !n.rebel && p.core !== p.owner && !G.sameRealm(p.thOwner, p.owner)) n.threat = Math.min(150, (n.threat || 0) + G.provinceWeight(p) * 1.6);
      }
      p.thOwner = p.owner;
    }
    for (const n of Object.values(S.nations)) {
      if (n.threat) n.threat = n.threat < 0.5 ? 0 : n.threat * 0.982;
      if (n.enemies.size) n.lastWar = S.hour;
    }
  };

  // Hedefe karşı birleşebilecek bağımsız ülkeler: komşular ve komşuların komşuları (düşmanca ya da kaygılı olanlar)
  RV.candidates = function (target) {
    const S = G.S, nbs = G.ai.neighbors(), near = new Set();
    for (const t of G.realm(target)) for (const x of nbs[t] || []) near.add(x);
    for (const x of [...near]) if ((nbs[x] || new Set()).size < 30) for (const y of nbs[x] || []) near.add(y);
    const direct = new Set(G.realm(target).flatMap(t => [...(nbs[t] || [])]));
    return [...near].filter(t => alive(t) && t !== S.player && !N(t).overlord && !N(t).rebel && !G.sameRealm(t, target) &&
      !N(t).enemies.size && !D.allied(t, target) && (N(t).truces[target] || 0) < S.hour && !(t === 'PAP' && N(target).religion === 'katolik') &&
      !(G.faction && G.faction.of(t) && G.faction.of(t) === G.faction.of(target)) && D.opinion(t, target) < 60)
      .map(t => ({ t, pow: strength(t), direct: direct.has(t), op: D.opinion(t, target) }));
  };
  // want: hedefin gücünün katı. En kötü ilişkili doğrudan komşudan başlayarak güç toplanır.
  RV.gather = function (target, want, max = 6) {
    const goal = strength(target) * want;
    const c = RV.candidates(target).sort((a, b) => (b.direct - a.direct) || (a.op - a.pow / 4000) - (b.op - b.pow / 4000));
    const out = [];
    let sum = 0;
    for (const x of c) {
      if (sum >= goal || out.length >= max) break;
      // küçük ülkeler büyük bir güce karşı ancak yanlarında başkası varsa çıkar
      if (x.pow < goal * 0.04) continue;
      out.push(x.t); sum += x.pow;
    }
    if (!out.length || !out.some(t => c.find(x => x.t === t).direct)) return null;
    out.sort((a, b) => (c.find(x => x.t === b).direct - c.find(x => x.t === a).direct) || strength(b) - strength(a));
    return { leader: out[0], members: out, pow: sum, enough: sum >= goal * 0.75 };
  };
  RV.strike = function (co, target, why) {
    const S = G.S;
    const mem = co.members.filter(t => alive(t) && !N(t).enemies.size && !N(t).overlord && !G.sameRealm(t, target) && !D.allied(t, target));
    if (!mem.length || !alive(target)) return false;
    const lead = mem[0];
    for (const t of mem) { D.add(t, target, -30); for (const u of mem) if (u !== t) D.add(t, u, 15); }
    G.declareWar(lead, target, true);
    const war = G.findWar(lead, target);
    if (!war) return false;
    war.coalition = true;
    for (const t of mem.slice(1)) if (!war.att.has(t) && !war.def.has(t)) G.joinWar(war, t, true);
    // koalisyon seferberliği: üyeler hazinelerini açar
    for (const t of mem) { const n = N(t); n.gold += 60; n.manpower += 8000; if (G.canRecruit(t)) { n.queue.push({ done: S.hour + 20 * 24 }); n.manpower -= G.RECRUIT_COST; } }
    N(target).threat = (N(target).threat || 0) * 0.45;
    G.log(`${mem.map(t => N(t).name).join(', ')} ${G.ek(N(target).name, 'a')} karşı birleşti: ${why}`, 'war', [target, ...mem]);
    if (target === S.player) G.ui.showEvent('Koalisyon Savaşı!', `${mem.map(t => N(t).name).join(', ')} bize savaş ilan etti. ${why} Önderleri ${N(lead).name}; onunla barışınca bütün koalisyon dağılır.`, [{ text: 'Ordular sınıra!' }]);
    return true;
  };

  // ------------------------------------------------------------ oyuncunun rakipleri
  // Uzun süren barış, dolu hazine ve büyük topraklar komşuların iştahını kabartır. Önce uyarı gelir, sonra savaş.
  RV.player = function () {
    const S = G.S, me = S.player, n = N(me), L = RV.level();
    if (!n || !n.alive || n.overlord || S.time.y < 1042) return;
    const r = S.rival ||= { calmSince: S.hour, plot: null, next: S.hour + 2 * YEAR };
    if (n.enemies.size) { r.calmSince = S.hour; r.plot = null; return; }
    const plot = r.plot;
    if (plot) {
      if (S.hour < plot.at) return;
      r.plot = null; r.next = S.hour + 3 * YEAR;
      const ok = plot.members.filter(t => alive(t) && D.opinion(t, me) < 60);
      if (!ok.length || !ok.some(t => plot.direct.includes(t))) { G.log('Bize karşı kurulan birlik dağıldı.', 'good', [me]); return; }
      ok.sort((a, b) => (plot.direct.includes(b) - plot.direct.includes(a)) || strength(b) - strength(a));
      RV.strike({ members: ok }, me, plot.why);
      return;
    }
    if (S.hour < r.next || RV.mercy()) return;
    const calm = (S.hour - r.calmSince) / YEAR, threat = n.threat || 0;
    // ihtimal: sakin geçen yıllar, tehdit ve dolu hazineyle artar
    const heat = Math.max(0, calm - L.calm) * 0.02 + Math.max(0, threat - 45) * 0.0025 + (n.gold > 2500 && calm > 3 ? 0.01 : 0);
    if (!heat || G.rng() > Math.min(0.2, heat)) return;
    const co = RV.gather(me, L.foe + Math.min(0.3, threat / 300));
    if (!co) return;
    const nbs = new Set(G.realm(me).flatMap(t => [...(G.ai.neighbors()[t] || [])]));
    const why = threat > 45 ? 'Fetihlerimiz komşularımızı korkuttu.' : n.gold > 2500 ? 'Dolu hazinemiz komşularımızın iştahını kabarttı.' : 'Uzun barışı zayıflık sandılar.';
    r.plot = { members: co.members, direct: co.members.filter(t => nbs.has(t)), at: S.hour + 150 * 24, why };
    const lead = co.leader, price = Math.max(80, Math.round((n.lastBudget ? n.lastBudget.income : 20) * 5 / 10) * 10);
    G.ui.showEvent('Sınırda Hazırlık Var', `Casuslarımız haber veriyor: ${co.members.map(t => N(t).name).join(', ')} bize karşı birleşiyor. ${why} Beş ay içinde saldırabilirler.`, [
      { text: 'Orduları toplayın, hazırız', sub: '+8.000 insan gücü; sınır kalelerinin surları onarılır', action: () => { n.manpower += 8000; for (const p of G.provsOf(me)) if (p.fort) p.walls = 100; } },
      { text: `${N(lead).name} sarayına altın gönderin`, sub: `${price} altın: önderleri büyük olasılıkla birlikten ayrılır`, disabled: n.gold < price, action: () => {
        n.gold -= price; N(lead).gold += price; D.add(me, lead, 60);
        if (S.rival.plot && G.rng() < 0.75) { S.rival.plot.members = S.rival.plot.members.filter(t => t !== lead); G.ui.toast(`${N(lead).name} birlikten ayrıldı.`, 'good'); }
        else G.ui.toast(`${N(lead).name} altını aldı ama hazırlığı sürdürüyor.`, 'war');
      } },
      { text: 'Önce biz vuralım', sub: 'Hepsine karşı savaş gerekçesi kazanırız', action: () => { for (const t of co.members) n.claims.add(t); } },
    ]);
  };

  // ------------------------------------------------------------ yapay zekâ büyükleri de dengelenir
  RV.world = function () {
    const S = G.S;
    for (const n of Object.values(S.nations)) {
      if (!n.alive || n.tag === S.player || n.overlord || n.enemies.size || !(n.threat > 55) || G.rng() > (n.threat - 45) / 700) continue;
      const co = RV.gather(n.tag, 1.15);
      if (co && co.enough) RV.strike(co, n.tag, 'fetihleri dengeyi bozdu.');
    }
  };
  // Zengin ve güçlü yapay zekâ parasını savaşa yatırır: asker toplar ve fırsat kollar
  RV.appetite = n => {
    const inc = n.lastBudget ? n.lastBudget.income : 20;
    const rich = G.clamp((n.gold - inc * 3) / (inc * 6 + 50), 0, 1);
    const calm = G.clamp(((G.S.hour - (n.lastWar || 0)) / YEAR - 3) / 6, 0, 1);
    return 1 + rich * 1.5 + calm;
  };

  // ------------------------------------------------------------ tarihî yükselişler
  RV.sustain = function () {
    const S = G.S;
    // Normanlar: şövalye akını sürer (yalnızca yapay zekâdayken)
    const nr = N('NRM');
    if (alive('NRM') && S.player !== 'NRM') {
      nr.gold = Math.max(nr.gold, 60);
      if (S.time.y < 1100 && G.nationStats('NRM').men < 24000 && G.rng() < 0.12) { const sp = G.spawnPoint('NRM'); if (sp != null) { const a = G.createArmy('NRM', sp, 9000); a.gear = G.econ.need(a); } }
    }
    // Selçuklu: Türkmen göçü 1040-1092 arasında orduyu besler
    const se = N('SEL');
    if (alive('SEL') && S.player !== 'SEL' && S.time.y < 1092) {
      se.manpower += 1500; se.gold += 6;
      if (G.nationStats('SEL').men < 70000 && G.rng() < 0.2) { const sp = G.spawnPoint('SEL'); if (sp != null) { const a = G.createArmy('SEL', sp, 10000); a.gear = G.econ.need(a); } }
    }
  };

  RV.monthly = function () { RV.trackLoss(); RV.track(); RV.sustain(); RV.player(); RV.world(); };
  const baseDip = D.monthly;
  D.monthly = function () { baseDip(); RV.monthly(); };
})();
