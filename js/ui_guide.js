// Rehber: ilk yılın görevleri, "şimdi ne yapmalıyım" uyarıları, haber filtresi ve Yardım sayfası
'use strict';

(function () {
  const U = G.ui, $ = id => document.getElementById(id);
  const me = () => G.S.nations[G.S.player];
  const goto = pid => { const p = G.S.provinces[pid]; G.map.glide = { x: p.x, y: p.y, scale: Math.max(G.map.cam.scale, 26) }; };
  const near = () => [...(G.ai.neighbors()[G.S.player] || [])].filter(t => G.S.nations[t] && G.S.nations[t].alive && !G.sameRealm(t, G.S.player));

  // ------------------------------------------------------------ görevler
  const STEPS = [
    { id: 'odak', t: 'Bir ulusal odak seçin', d: 'Odaklar ülkenizin yolunu çizer; her biri 42 gün sürer.', ok: n => n.focus.cur || n.focus.done.size, go: () => U.showFocus() },
    { id: 'tekn', t: 'Araştırma yerlerini doldurun', d: 'Boş yer, boşa geçen yıldır. Yılına yakın buluşlar hızlı biter.', ok: n => n.research.length >= n.slots, go: () => U.showTech() },
    { id: 'insa', t: 'Bir bina kurun', d: 'Atölye altın ve inşaat, silahhane teçhizat verir. Başkentten başlayın.', ok: (n, g) => n.build.length || g.built, go: () => U.toggleProduction() },
    { id: 'elci', t: 'Bir komşuya elçi gönderin', d: 'Haritada bir ülkeye sağ tıklayın. İlişki 50 olunca ittifak kurulabilir.', ok: (n, g) => n.envoyTo.size || g.envoy, go: () => { const t = near().filter(x => !G.atWar(x, G.S.player)).sort((a, b) => G.dip.opinion(b, G.S.player) - G.dip.opinion(a, G.S.player))[0]; if (t) U.showDiplomacy(t); } },
    { id: 'zaman', t: 'Zamanı başlatın', d: 'Boşluk: duraklat / devam. 1–5: hız.', ok: () => G.S.hour > 24, go: () => U.togglePause(false) },
    { id: 'ordu', t: 'Bir orduyu yürütün', d: 'Orduya sol tıklayın, sonra gideceği ile sağ tıklayın.', ok: (n, g) => g.moved || G.S.armies.some(a => a.tag === n.tag && a.path.length), go: () => { const a = G.S.armies.find(x => x.tag === G.S.player); if (a) { goto(a.prov); G.selectArmies([a], false); } } },
    { id: 'gerekce', t: 'Bir hedef belirleyin', d: 'Zayıf bir komşuya savaş gerekçesi hazırlayın ya da bir ittifak kurun. Odaklar da gerekçe verir.', ok: n => n.justify || n.claims.size || n.enemies.size || n.allies.size, go: () => { const t = near().filter(x => !G.dip.allied(x, G.S.player)).sort((a, b) => G.dip.power(a) - G.dip.power(b))[0]; if (t) U.showDiplomacy(t); } },
  ];
  const state = () => (G.S.guide ||= { done: [], closed: false });

  U.refreshGuide = function () {
    const el = $('guide');
    if (!G.S || !me() || !el) return;
    const g = state(), n = me();
    if (n.build.length) g.built = true;
    if (n.envoyTo.size) g.envoy = true;
    for (const s of STEPS) if (!g.done.includes(s.id) && s.ok(n, g)) g.done.push(s.id);
    if (g.done.length >= STEPS.length && !g.closed) {
      g.closed = true; n.gold += 80; n.stability = Math.min(100, (n.stability ?? 60) + 5);
      U.toast('İlk görevler tamam: +80 altın, +5 istikrar', 'good');
    }
    const busy = ['dipwin', 'panel', 'pagewin', 'prodwin', 'navywin', 'focuswin', 'techwin', 'warpanel', 'battlepanel', 'peacewin'].some(id => { const e = $(id); return e && !e.classList.contains('hidden'); });
    el.classList.toggle('hidden', g.closed || busy || !!G.S.over);
    if (el.classList.contains('hidden')) return;
    const key = g.done.join() + g.min;
    if (el.dataset.key === key) return;
    el.dataset.key = key;
    const next = STEPS.find(s => !g.done.includes(s.id));
    el.innerHTML = `<div class="gd-head"><b>İlk adımlar</b><span>${g.done.length} / ${STEPS.length}</span>
        <button data-min title="${g.min ? 'Aç' : 'Küçült'}">${g.min ? '▾' : '▴'}</button><button data-x title="Rehberi kapat">✕</button></div>
      ${g.min ? '' : STEPS.map(s => { const ok = g.done.includes(s.id); return `<div class="gd-step ${ok ? 'ok' : s === next ? 'next' : ''}"><i>${ok ? '✓' : ''}</i><div><b>${s.t}</b>${s === next ? `<p>${s.d}</p><button data-go="${s.id}">Göster</button>` : ''}</div></div>`; }).join('')}`;
    el.onclick = e => {
      if (e.target.closest('[data-x]')) { g.closed = true; U.refreshGuide(); }
      else if (e.target.closest('[data-min]')) { g.min = !g.min; U.refreshGuide(); }
      else { const b = e.target.closest('[data-go]'); if (b) STEPS.find(s => s.id === b.dataset.go).go(); }
    };
  };

  // ------------------------------------------------------------ uyarılar: [simge, tür, metin, tıklayınca]
  U.alerts = function () {
    const S = G.S, n = me(), out = [], P = S.provinces;
    if (!n || !n.alive) return out;
    const add = (ico, cls, text, go) => out.push({ ico, cls, text, go });
    const b = n.lastBudget, inc = b ? b.income : 20;
    if (n.gold < 0) add('◉', 'bad', 'Hazine boş: askerler firar ediyor. Ordu terhis edin, garnizonları küçültün ya da atölyeleri ticarete ayırın.', () => U.openPage('ekonomi'));
    else if (b && b.net < 0 && n.gold < -b.net * 12) add('◉', 'warn', `Bir yıl içinde paramız biter (ayda ${b.net.toFixed(1)}).`, () => U.openPage('ekonomi'));
    const mine = S.armies.filter(a => a.tag === n.tag), enc = mine.filter(a => a.encircled);
    if (enc.length) add('⚠', 'bad', `${enc.length} ordumuz kuşatıldı ve her gün eriyor.`, () => { goto(enc[0].prov); G.selectArmies(enc, false); });
    const siege = G.provsOf(n.tag).filter(p => p.siege && G.atWar(n.tag, p.siege.by));
    if (siege.length) add('♜', 'bad', `Kuşatma altında: ${siege.slice(0, 3).map(p => p.name).join(', ')}`, () => goto(siege[0].id));
    if (S.rival && S.rival.plot) add('⚔', 'bad', `Bize karşı birlik kuruluyor: ${S.rival.plot.members.map(t => S.nations[t].name).join(', ')}`, () => U.showDiplomacy(S.rival.plot.members[0]));
    const angry = G.provsOf(n.tag).filter(p => p.unrest > 70);
    if (angry.length) add('🔥', 'bad', `İsyan eşiğinde: ${angry.slice(0, 3).map(p => p.name).join(', ')}${angry.length > 3 ? ` ve ${angry.length - 3} il daha` : ''}. Garnizon ya da ordu gönderin.`, () => { goto(angry[0].id); U.showProvince(angry[0].id); });
    const dis = G.vassal.list(n.tag).filter(v => (v.loyalty ?? 60) < 30);
    if (dis.length) add('♛', 'warn', `Sadakati düşük: ${dis.map(v => v.name).join(', ')}`, () => U.openPage('vasallar'));
    if ((n.threat || 0) > 45) add('☠', 'warn', `Tehdit düzeyimiz ${Math.round(n.threat)}: komşular bize karşı birleşebilir. Fetihlere ara verin.`, () => U.openPage('siralama'));
    if (b && b.men > b.limit) add('⚑', 'warn', 'Asker sınırını aştık: fazla askerin maaşı dört kat.', () => U.openPage('ordular'));
    if (!n.focus.cur && G.focus.tree(n.tag).some(f => G.focus.canStart(n, f))) add('❖', 'tip', 'Ulusal odak seçilmedi.', () => U.showFocus());
    if (n.research.length < n.slots && G.tech.LIST.some(t => G.tech.available(n.tag, t))) add('⚗', 'tip', `${n.slots - n.research.length} araştırma yeri boş.`, () => U.showTech());
    const ready = [...n.claims].filter(t => S.nations[t] && S.nations[t].alive && G.dip.canDeclare(n.tag, t)[0]);
    if (ready.length && !n.enemies.size) add('✊', 'tip', `Savaş ilan edebiliriz: ${ready.slice(0, 4).map(t => S.nations[t].name).join(', ')}`, () => U.showDiplomacy(ready[0]));
    if (n.gold > 200 + inc * 5 && !n.build.length) add('⚒', 'tip', 'Hazine dolu, inşaat kuyruğu boş. Altı aylık geliri aşan altın israf olur.', () => U.toggleProduction());
    if (n.envoyTo.size < n.envoys && near().length) add('✉', 'tip', `${n.envoys - n.envoyTo.size} elçi boşta. Bir ülkeye sağ tıklayıp gönderin.`, () => { const t = near().filter(x => !G.atWar(x, n.tag) && !n.envoyTo.has(x))[0]; if (t) U.showDiplomacy(t); });
    if (n.tradeAt && n.tradeAt.length < n.merchants && G.trade.ROUTES.some(r => G.trade.canSend(n.tag, r.id)[0])) add('⚖', 'tip', 'Boşta tüccarımız var: Ticaret kipinden bir yola gönderin.', () => { const bt = document.querySelector('[data-bar=ticaret]'); if (bt) bt.click(); });
    return out;
  };
  U.refreshAlerts = function () {
    const el = $('alerts');
    if (!el || !G.S) return;
    const list = U.alerts();
    U._al = list;
    const html = list.map((a, i) => `<button class="al ${a.cls}" data-i="${i}" title="${G.esc(a.text)}">${a.ico}</button>`).join('');
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
    el.classList.toggle('hidden', !list.length);
  };
  const baseInit = U.initGame;
  U.initGame = function () {
    baseInit();
    if (!$('alerts')) {
      const a = document.createElement('div'); a.id = 'alerts'; document.body.appendChild(a);
      a.onclick = e => { const b = e.target.closest('[data-i]'); if (b && U._al[+b.dataset.i]) U._al[+b.dataset.i].go(); };
      const g = document.createElement('div'); g.id = 'guide'; document.body.appendChild(g);
      setInterval(() => { if (G.S && !$('topbar').classList.contains('hidden')) { U.refreshGuide(); U.refreshAlerts(); } }, 700);
    }
    $('guide').dataset.key = '';
    U.refreshGuide(); U.refreshAlerts();
  };

  // ------------------------------------------------------------ haber filtresi
  // Küçük haberler (kırsal il ele geçirme, muharebe başlangıcı) balon çıkarmaz; aynı ay içindekiler tek satırda toplanır.
  const store = { get: () => { try { return localStorage.getItem('strateji_haber'); } catch (e) { return null; } }, set: v => { try { localStorage.setItem('strateji_haber', v); } catch (e) { /* yok say */ } } };
  U.newsLevel = store.get() || 'normal';
  const LEVELS = { az: 'Yalnızca önemliler', normal: 'Normal', hepsi: 'Hepsi' };
  const minor = t => (/muharebesi başladı|inşaat|tamamlandı|eğitimini|terfi etti|kalesi kuşatıldı/.test(t) || (/ele geçirdi|geri aldı/.test(t) && !/kalesini/.test(t)));
  const major = t => /savaş ilan|barış|teslim|karşı birleşti|isyan|bastırıldı|öldü|tahta|kalesini ele|imha edildi|bağımsız|Hazine boş|vasal|katıldı|ayrıldı/.test(t);
  const kind = t => (/muharebe|kale|ordu|Ordu|ele geçirdi|geri aldı|imha|savaş|Savaş|barış|teslim|kuşat/.test(t) ? 'savas' : /ittifak|elçi|ilişki|garanti|vasal|evlilik|birli/.test(t) ? 'dip' : 'ic');
  const baseLog = U.addLog;
  U.addLog = function (date, text, cls) {
    const mine = cls === 'good' || cls === 'war', last = U.logHistory[0];
    const m = mine && text.match(/^(.+) (\S+)'\S+ (ele geçirdi|geri aldı)\.$/);
    if (m && last && last.who === m[1] + m[3] && last.month === date.replace(/^\d+ /, '')) {
      last.list.push(m[2]); last.date = date;
      last.text = `${m[1]} ${last.list.length} ili ${m[3]}: ${last.list.slice(-6).join(', ')}${last.list.length > 6 ? '…' : ''}.`;
      return;
    }
    const quiet = U.newsLevel === 'hepsi' ? false : U.newsLevel === 'az' ? !major(text) : minor(text);
    if (mine && quiet) {
      U.logHistory.unshift({ date, text, cls });
      if (U.logHistory.length > 400) U.logHistory.length = 400;
    } else baseLog(date, text, cls);
    const e = U.logHistory[0];
    e.kind = kind(text); e.mine = mine;
    if (m) { e.who = m[1] + m[3]; e.month = date.replace(/^\d+ /, ''); e.list = [m[2]]; }
  };
  U.newsTab = 'biz';
  const TABS = { biz: ['Bizim haberlerimiz', e => e.mine], savas: ['Savaş', e => e.kind === 'savas'], dip: ['Diplomasi', e => e.kind === 'dip'], dunya: ['Dünya', e => !e.mine], hepsi: ['Hepsi', () => true] };
  U.PAGES.olaylar = function () {
    const f = TABS[U.newsTab][1], list = U.logHistory.filter(f);
    return `<div class="nw-bar"><div>${Object.entries(TABS).map(([k, v]) => `<button data-nt="${k}" class="${k === U.newsTab ? 'on' : ''}">${v[0]} <small>${U.logHistory.filter(v[1]).length}</small></button>`).join('')}</div>
        <label>Haber balonları <select id="nw-level">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === U.newsLevel ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
      ${list.length ? `<div class="ev-list">${list.slice(0, 150).map(e => `<div class="ev-item ${e.cls}"><span class="date">${G.esc(e.date)}</span>${G.esc(e.text)}</div>`).join('')}</div>` : '<p class="muted">Bu başlıkta haber yok.</p>'}`;
  };
  U.PAGE_BIND.olaylar = function (el) {
    el.querySelectorAll('[data-nt]').forEach(b => b.onclick = () => { U.newsTab = b.dataset.nt; U.renderPage(); });
    el.querySelector('#nw-level').onchange = e => { U.newsLevel = e.target.value; store.set(U.newsLevel); };
  };

  // ------------------------------------------------------------ yardım
  U.PAGE_TITLES.yardim = 'Yardım';
  const HELP = [
    ['Temel kontroller', [['Sol tık', 'İl, ordu ya da filo seç'], ['Sağ tık', 'Seçili orduyu yürüt; seçim yoksa ülkenin diplomasi sayfası'], ['Shift + sürükle', 'Kutuyla ordu seç'], ['Ctrl + sağ tık', 'Denizden çıkarma'], ['WASD, oklar, ekran kenarı', 'Haritayı kaydır'], ['Tekerlek, Q / E', 'Yakınlaştır'], ['Boşluk, 1–5', 'Duraklat, hız'], ['Esc', 'Her şeyi kapat'], ['Ctrl + S', 'Hızlı kayıt'], ['F1 ya da H', 'Bu sayfa']]],
    ['Kısayollar', [['T', 'Teknoloji'], ['P', 'Üretim ve inşaat'], ['N', 'Donanma'], ['V', 'Vasallar'], ['K', 'Savaş durumu'], ['L', 'Olaylar'], ['O', 'Komuta çubuğu']]],
  ];
  const TOPICS = [
    ['Para nereye gidiyor?', 'Vergi, ticaret, maden ve çiftlik gelir getirir. Ordu maaşı, garnizon, il sayısıyla artan yönetim ve bina bakımı gider yazar. Altı aylık gelirden fazlasını biriktirirseniz saray israf eder; altını kullanın.'],
    ['Asker sınırı', 'Şehirleriniz kaç asker besleyebilirse sınır odur. Aşan askerin maaşı dört katına çıkar. Savaşta maaşlar dörtte bir artar.'],
    ['Savaş nasıl açılır?', 'Ülkeye sağ tıklayın, savaş gerekçesi hazırlayın (18–30 gün), sonra savaş ilan edin. Odaklar ve bazı olaylar bedava gerekçe verir.'],
    ['Savaş nasıl biter?', 'İl işgal ettikçe savaş skoru artar. Barış masasında illeri tek tek alabilir, vasal kurabilir ya da geri verebilirsiniz.'],
    ['Kışın ve uzak seferde ordu', 'Aralık–şubat arasında kuzeyde ve dağlarda, yazın çölde düşman toprağındaki ordular her gün erir. Kalabalık yığmayın, kışı kendi topraklarınızda geçirin.'],
    ['Tehdit ve koalisyonlar', 'Her fetih komşuların gözünde tehdidinizi artırır. Yüksek tehdit, uzun barış ve dolu hazine size karşı birlik kurulmasına yol açar. Önce uyarı gelir: hazırlanabilir, önderi satın alabilir ya da ilk vuran olabilirsiniz.'],
    ['İsyanlar', 'Farklı din, yeni fetih ve düşük istikrar huzursuzluk doğurur. Garnizon, ordu, misyoner ve asimilasyon yatıştırır.'],
    ['Vasallar', 'Haraç ve asker verirler, savaşlarınıza katılırlar. Sadakat 20\'nin altına inerse ayaklanabilirler. Siz vasalsanız Vasallar sayfasından bağımsızlık yolunu izleyin.'],
    ['Komutanlar', 'Yaşlanır, tecrübe kazanır ve ölürler. Deneyimli bir komutanın ölümü ordunun kapasitesini düşürür.'],
    ['Senaryo sonu', '1120\'de oyun durur ve sıralamadaki yeriniz açıklanır. İsterseniz oynamaya devam edersiniz.'],
  ];
  U.PAGES.yardim = () => `<div class="hp-grid">${HELP.map(([t, r]) => `<section><h3>${t}</h3><table>${r.map(([k, v]) => `<tr><td><kbd>${k}</kbd></td><td>${v}</td></tr>`).join('')}</table></section>`).join('')}
      <section class="hp-w"><h3>Oyunun mantığı</h3>${TOPICS.map(([t, d]) => `<details><summary>${t}</summary><p>${d}</p></details>`).join('')}
      <button id="hp-guide">İlk adımlar rehberini yeniden aç</button></section></div>`;
  U.PAGE_BIND.yardim = el => { el.querySelector('#hp-guide').onclick = () => { G.S.guide = { done: [], closed: false }; $('guide').dataset.key = ''; U.closePage(); U.refreshGuide(); }; };
  window.addEventListener('keydown', e => {
    if (!G.S || !$('modal').classList.contains('hidden') || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
    if (e.key === 'F1' || ((e.key === 'h' || e.key === 'H') && !e.ctrlKey)) { e.preventDefault(); U.openPage('yardim'); }
  });

  U.showWelcome = function () {
    const S = G.S, n = me(), wars = [...n.enemies].map(t => S.nations[t].name);
    U.showEvent(n.name, `${n.ruler} adına hüküm sürüyorsunuz. Yıl 1040. ` +
      (wars.length ? `Ülkeniz ${wars.join(', ')} ile savaşta! ` : '') +
      (n.overlord ? `${S.nations[n.overlord].name} tacının vasalısınız ve haraç ödüyorsunuz; Vasallar sayfasında bağımsızlık yolu var. ` : '') +
      'Sol üstteki "İlk adımlar" ilk yılınızı gösterir. Üst çubuğun altındaki simgeler ilgi bekleyen işlerdir: üzerine gelince ne olduğunu söyler, tıklayınca oraya götürür.', [{ text: 'Tarihi yazmaya başla' }]);
  };
})();
