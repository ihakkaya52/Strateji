// Kararlı olaylar: tarihî olayların gerçek seçenekleri ve oyun boyunca tekrar eden saray, halk, din, ticaret ve savaş olayları.
// Her seçenek bedelini ve kazancını düğmenin altında söyler: fx parçalarının metinleri birleştirilir.
'use strict';

(function () {
  const YEAR = 24 * 365, MONTH = 24 * 30;
  const N = t => G.S.nations[t];
  const alive = t => !!(N(t) && N(t).alive);
  const me = () => G.S.player;
  const nm = t => (N(t) ? N(t).name : t);
  const sg = v => (v < 0 ? '−' : '+');
  const pc = v => `${sg(v)}%${Math.round(Math.abs(v) * 100)}`;

  // ------------------------------------------------------------ süreli etkiler
  const FIELD = { tax: ['taxMult', 'vergi'], trade: ['tradeMult', 'ticaret'], mp: ['mpMult', 'insan gücü'], atk: ['atkMult', 'saldırı'], def: ['defMult', 'savunma'],
    org: ['orgMult', 'örgütlenme'], research: ['researchMult', 'araştırma'], build: ['buildMult', 'inşaat'], farm: ['farmMult', 'tarım'], prod: ['prodMult', 'silah üretimi'] };
  G.addMod = function (n, label, years, vals) {
    const m = { label, until: G.S.hour + years * YEAR, vals };
    (n.mods ||= []).push(m);
    for (const [k, v] of Object.entries(vals)) if (k === 'stab') n.stabBonus = (n.stabBonus || 0) + v; else n[FIELD[k][0]] = (n[FIELD[k][0]] ?? 1) + v;
  };
  G.modText = vals => Object.entries(vals).map(([k, v]) => (k === 'stab' ? `istikrar ${sg(v)}${Math.abs(v)}` : `${FIELD[k][1]} ${pc(v)}`)).join(', ');
  const expire = function () {
    const S = G.S;
    for (const n of Object.values(S.nations)) {
      if (!n.mods || !n.mods.length) continue;
      for (const m of n.mods.slice()) {
        if (m.until > S.hour) continue;
        n.mods.splice(n.mods.indexOf(m), 1);
        for (const [k, v] of Object.entries(m.vals)) if (k === 'stab') n.stabBonus -= v; else n[FIELD[k][0]] -= v;
      }
    }
  };

  // ------------------------------------------------------------ etki parçaları: [metin, işlev(n), koşul(n)?]
  // para miktarları ülkenin gelirine göre ölçeklenir (ay cinsinden)
  const inc = n => Math.max(8, (n.lastBudget && n.lastBudget.income) || G.econ.budget(n).income);
  const amt = (n, mo) => Math.max(10, Math.round(inc(n) * mo / 5) * 5);
  const X = {
    pay: mo => n => { const g = amt(n, mo); return [`−${g} altın`, () => { n.gold -= g; }, n.gold >= g]; },
    earn: mo => n => { const g = amt(n, mo); return [`+${g} altın`, () => { n.gold += g; }]; },
    stab: v => n => [`istikrar ${sg(v)}${Math.abs(v)}`, () => { n.stability = G.clamp((n.stability ?? 60) + v, 0, 100); }],
    men: mo => n => { const v = Math.max(500, Math.round(G.monthlyManpower(n.tag) * Math.abs(mo) * 0.33 / 500) * 500); return [`${sg(mo)}${G.fmtNum(v)} insan gücü`, () => { n.manpower = Math.max(0, n.manpower + Math.sign(mo) * v); }]; },
    mod: (label, years, vals) => n => [`${years} yıl: ${G.modText(vals)}`, () => G.addMod(n, label, years, vals)],
    rel: (t, v) => () => [`${nm(t)} ile ilişki ${sg(v)}${Math.abs(v)}`, () => { if (alive(t)) G.dip.add(me(), t, v); }],
    unrest: (list, v) => () => [`${list.length === 1 ? list[0].name : `${list.length} il`}: huzursuzluk ${sg(v)}${Math.abs(v)}`, () => { for (const p of list) p.unrest = G.clamp((p.unrest || 0) + v, 0, 100); }],
    unrestAll: v => n => [`bütün illerde huzursuzluk ${sg(v)}${Math.abs(v)}`, () => { for (const p of G.provsOf(n.tag)) p.unrest = G.clamp((p.unrest || 0) + v, 0, 100); }],
    claim: t => n => [`${nm(t)}: savaş gerekçesi`, () => { if (alive(t) && !G.sameRealm(t, n.tag)) n.claims.add(t); }],
    threat: v => n => [`komşuların gözünde tehdit ${sg(v)}${Math.abs(v)}`, () => { n.threat = Math.max(0, (n.threat || 0) + v); }],
    loyal: (t, v, label) => () => [`${nm(t)} sadakati ${sg(v)}${Math.abs(v)}`, () => G.vassal.mod(t, v, label, 4)],
    skill: (k, v) => n => [`hükümdar: ${{ adm: 'yönetim', dip: 'diplomasi', mil: 'askerlik' }[k]} ${sg(v)}${Math.abs(v)}`, () => { n.rulerSk[k] = G.clamp((n.rulerSk[k] ?? 3) + v, 1, 6); }],
    army: name => n => [`yeni ordu: ${name}`, () => G.focus.spawnArmies(n, 1, name)],
    build: (p, kind) => () => [`${p.name}: ${{ farm: 'çiftlik', civ: 'atölye', fort: 'kale', mine: 'maden' }[kind]}`, () => { if (kind === 'fort') p.fort = Math.min(G.econ.MAX_FORT, (p.fort || 0) + 1); else p[kind] = (p[kind] || 0) + 1; }],
    gamble: (chance, okText, ok, badText, bad) => n => {
      const a = ok.map(f => f(n)), b = bad.map(f => f(n));
      return [`%${Math.round(chance * 100)} ihtimalle ${a.map(x => x[0]).join(', ')}; yoksa ${b.map(x => x[0]).join(', ')}`, () => {
        const win = G.rng() < chance;
        for (const x of win ? a : b) x[1]();
        G.ui.toast(win ? okText : badText, win ? 'good' : 'war');
      }];
    },
    later: (days, id) => () => [null, () => { (G.S.evq ||= []).push({ at: G.S.hour + days * 24, id }); }],
    none: () => ['etkisi yok', () => {}],
  };
  G.eventFx = X;

  // seçeneği düğmeye çevirir
  const option = (n, [text, ...fx]) => {
    const parts = fx.map(f => f(n));
    return { text, sub: parts.map(p => p[0]).filter(Boolean).join(' · '), disabled: parts.some(p => p[2] === false), action: () => { for (const p of parts) p[1](); G.mapDirty = true; } };
  };
  const show = (title, text, list, note) => {
    const n = N(me()), opts = list.map(o => option(n, o));
    if (opts.every(o => o.disabled)) opts.push({ text: 'Elimizden bir şey gelmez', sub: 'istikrar −4', action: () => { n.stability = Math.max(0, (n.stability ?? 60) - 4); } });
    G.ui.showEvent(title, text + (note ? `\n\n${note}` : ''), opts);
  };
  G.events.show = show;

  // ------------------------------------------------------------ tarihî olayların seçenekleri (oyuncunun ülkesine göre)
  // Genel kalıp: tarihin akışını benimse / fırsata çevir / tedbir al
  const CH = {
    dandanakan: t => (t === 'BUY' ? [['Sınıra asker yığın', X.pay(1.5), X.mod('Doğu sınırı seferberliği', 3, { def: 0.1 })], ['Tuğrul Bey\'e hediyeler gönderin', X.pay(2), X.rel('SEL', 40)], ['Türkmenler birbirini yer', X.stab(3)]]
      : [['Tuğrul Bey\'e hil\'at gönderin', X.pay(1.5), X.rel('SEL', 50)], ['Gaznelilere sahip çıkın', X.rel('GAZ', 40), X.rel('SEL', -30)], ['Halk için dua edin', X.stab(4)]]),
    macbeth: t => (t === 'SCO' ? [['Yaşasın Kral Macbeth!', X.mod('Macbeth\'in sert barışı', 5, { stab: 6, tax: 0.05 })], ['Moray askerlerini toplayın', X.men(5), X.stab(-3)], ['Roma\'ya hac adağı', X.pay(2), X.rel('PAP', 40), X.stab(5)]]
      : [['Yeni kralı tanıyın', X.rel('SCO', 35)], ['Duncan\'ın oğullarını koruyun', X.rel('SCO', -30), X.claim('SCO')], ['Kuzeyin işi kuzeyde kalsın', X.stab(2)]]),
    delyan: t => (t === 'BYZ' ? [['Tagmataları gönderin', X.pay(2), X.mod('Bulgar seferi', 2, { atk: 0.1 })], ['Vergileri hafifletin', X.mod('Balkan vergi affı', 4, { tax: -0.08, stab: 8 })], ['Varangları paralı tutun', X.pay(5), X.army('Varang Muhafızları')]]
      : t === 'BUL' ? [['Samuil\'in tacı bizimdir!', X.men(6), X.stab(8)], ['Peçeneklere elçi yollayın', X.rel('PEC', 60), X.earn(2)]]
        : [['Delyan\'a el altından altın', X.pay(2), X.rel('BUL', 50), X.rel('BYZ', -20)], ['İmparatorla dayanışma', X.rel('BYZ', 35)], ['Bizans\'ın zayıf anı', X.claim('BYZ'), X.threat(8)]]),
    melfi: t => (t === 'BYZ' ? [['Bu barbarlar Apulia\'dan atılacak!', X.pay(2), X.mod('İtalya seferi', 3, { atk: 0.08 })], ['Normanları maaşa bağlayın', X.pay(4), X.rel('NRM', 60), X.men(2)], ['Lombard prenslerini kışkırtın', X.rel('SAL', 40), X.rel('BEN', 40), X.pay(1.5)]]
      : t === 'NRM' ? [['Toprak kılıcındır', X.mod('Norman hırsı', 6, { atk: 0.08, mp: 0.1 })], ['Papalıkla barışın', X.rel('PAP', 60), X.stab(6)]]
        : [['Kaleleri onarın', X.pay(2), X.mod('Norman korkusu', 4, { def: 0.12 })], ['Normanları paralı asker tutun', X.pay(3), X.army('Norman Paralı Askerleri')], ['Papa\'dan yardım isteyin', X.rel('PAP', 35)]]),
    schism: t => (t === 'BYZ' ? [['Patrik haklı: Ortodoksluğun onuru', X.stab(8), X.rel('PAP', -40)], ['Bir uzlaşma heyeti gönderin', X.pay(2), X.rel('PAP', 30), X.stab(-5)], ['Latin kiliselerini kapatın', X.earn(4), X.rel('PAP', -60), X.rel('HRE', -30)]]
      : t === 'PAP' ? [['Aforoz geçerlidir', X.stab(8), X.rel('BYZ', -40)], ['Mektupla yumuşatın', X.rel('BYZ', 30), X.stab(-4)]]
        : t === 'KIE' ? [['Konstantinopolis\'in yanında', X.rel('BYZ', 50), X.stab(4)], ['İki kiliseyle de iyi geçinin', X.pay(1.5), X.rel('PAP', 30), X.rel('BYZ', 10)]]
          : [['Roma\'nın yanındayız', X.rel('PAP', 45), X.rel('BYZ', -20)], ['Kendi piskoposlarımızı güçlendirin', X.mod('Millî kilise', 6, { tax: 0.05 }), X.rel('PAP', -20)]]),
    hardrada: t => (t === 'NOR' ? [['Danimarka tacı bizimdir', X.mod('Hardrada\'nın hırsı', 6, { atk: 0.1, tax: -0.05 }), X.claim('DEN')], ['Doğudan gelen hazineyi dağıtın', X.earn(8), X.stab(6)], ['Oslo\'yu kurun', X.pay(3), X.mod('Oslo pazarı', 10, { trade: 0.12 })]]
      : [['Kıyı bekçilerini artırın', X.pay(1.5), X.mod('Kıyı beyleri', 6, { def: 0.08 })], ['Hardrada\'ya armağan', X.pay(2), X.rel('NOR', 45)], ['Norveç\'in düşmanlarını destekleyin', X.rel('DEN', 40), X.rel('NOR', -30)]]),
    lumphanan: t => (t === 'SCO' ? [['Yaşasın Canmore', X.mod('Canmore düzeni', 6, { tax: 0.06, stab: 4 })], ['Highland beylerini sindirin', X.pay(2), X.men(4), X.stab(-4)]] : [['Malcolm\'a destek', X.pay(1.5), X.rel('SCO', 50)], ['Sınır kalelerini güçlendirin', X.pay(2), X.mod('Kuzey sınırı', 5, { def: 0.1 })]]),
    yaroslav: () => [['Bir oğluna kız verin', X.pay(2), X.rel('KIE', 50)], ['Kardeşleri birbirine düşürün', X.pay(1), X.rel('KIE', -25), X.claim('KIE')], ['Kürk yolunu güvenceye alın', X.mod('Kürk ticareti', 6, { trade: 0.08 })]],
    alta: t => (t === 'KIE' ? [['Halka silah dağıtın', X.men(8), X.stab(-8)], ['Kuman hanına haraç', X.pay(5), X.rel('KIP', 60)], ['Sınır kaleleri yaptırın', X.pay(3), X.mod('Bozkır hattı', 8, { def: 0.12 })]] : [['Kiev\'in kapılarına!', X.men(5), X.threat(5)], ['Ganimeti paylaşın', X.earn(5), X.stab(4)]]),
    thaton: t => (t === 'PAG' ? [['Tapınaklar yükselsin', X.pay(3), X.stab(10)], ['Mon zanaatkârları çalışsın', X.mod('Mon ustaları', 8, { build: 0.15, trade: 0.08 })]] : [['Son nefesimize kadar', X.men(8), X.stab(5)], ['Kutsal kitapları kaçırın', X.mod('Sürgündeki bilgelik', 8, { research: 0.1 })]]),
    wanganshi: t => (t === 'SNG' ? [['Yeni Yasalar sürsün', X.mod('Yeni Yasalar', 12, { tax: 0.1, mp: 0.1, stab: -8 })], ['Muhafazakârları dinleyin', X.stab(12), X.mod('Eski usul', 6, { tax: -0.04 })], ['Yalnızca ordu reformu', X.mod('Baojia milisleri', 10, { mp: 0.15, stab: -3 })]] : [['Song\'un borçlarına bakın', X.claim('SNG'), X.threat(5)], ['Çin tüccarlarını çekin', X.mod('Kuzey pazarları', 6, { trade: 0.1 })]]),
    jin: t => (t === 'JUR' ? [['Altın İmparatorluk doğdu', X.men(8), X.stab(10)], ['Kitan soylularını kazanın', X.pay(2), X.mod('Kitan kâtipleri', 10, { tax: 0.1 })]] : t === 'LIA' ? [['Beş başkentten asker', X.men(8), X.stab(-6)], ['Aguda\'yı imparator tanıyın', X.pay(5), X.rel('JUR', 60), X.stab(-8)]]
      : [['Deniz yoluyla Jin\'e elçi', X.pay(2), X.rel('JUR', 60), X.rel('LIA', -40)], ['Liao\'ya bağlı kalın', X.rel('LIA', 40)], ['Kaleleri onarın', X.pay(3), X.mod('Kuzey hattı', 6, { def: 0.12 })]]),
    murabit: t => (t === 'LAM' ? [['Ribâtın disiplini', X.mod('Ribât disiplini', 10, { org: 0.15, atk: 0.05 })], ['Altın yolunu tutun', X.mod('Sicilmâse altını', 8, { trade: 0.2 })]] : [['Fakihleri dinleyin', X.stab(6), X.rel('LAM', 25)], ['Zenâte atlılarını tutun', X.pay(3), X.army('Zenâte Atlıları')], ['Sınırı kapatın', X.mod('Kapalı sınır', 5, { def: 0.12, trade: -0.08 })]]),
    marakes: t => (t === 'LAM' ? [['Surları yükseltin', X.pay(4), X.mod('Merakeş', 12, { def: 0.08, tax: 0.08 })], ['Zeynep en-Nefzâviyye\'nin öğüdü', X.skill('adm', 1), X.stab(5)]] : [['Tâşfîn\'e biat edin', X.rel('LAM', 60), X.stab(-4)], ['Dağlara çekilin', X.mod('Atlas geçitleri', 6, { def: 0.15 })]]),
    gana: t => (t === 'GHA' ? [['Kaya-Magan\'ın ordusu', X.men(8), X.stab(4)], ['İslam\'ı kabul edenleri koruyun', X.rel('LAM', 50), X.stab(-5)]] : [['Tuz karşılığı altın', X.earn(5)], ['Kervanları güneye çevirin', X.mod('Yeni kervan yolu', 8, { trade: 0.12 })]]),
    toledo: t => (t === 'LEO' ? [['İki dinin imparatoru', X.mod('İki Dinin İmparatoru', 8, { stab: 8, tax: 0.05 })], ['Camiyi katedral yapın', X.stab(6), X.rel('PAP', 40), X.unrestAll(5)], ['Çeviri okulları açın', X.pay(3), X.mod('Toledo çevirmenleri', 12, { research: 0.15 })]] : [['Murâbıtlara yazın', X.rel('LAM', 60)], ['Alfonso\'ya haraç (parias)', X.pay(5), X.rel('LEO', 60)], ['Surları güçlendirin', X.pay(3), X.mod('Uç kaleleri', 6, { def: 0.15 })]]),
    zallaka: t => (t === 'LAM' ? [['Endülüs\'te kalın', X.claim('LEO'), X.stab(4)], ['Ganimeti dağıtın', X.earn(6), X.men(3)]] : t === 'LEO' ? [['El Cid\'i geri çağırın', X.pay(3), X.army('El Cid\'in Şövalyeleri')], ['Fransız şövalyeleri isteyin', X.rel('FRA', 40), X.men(5)]] : [['Yûsuf\'a şükran', X.rel('LAM', 40)], ['Kendi ordunuzu kurun', X.pay(3), X.men(5)]]),
    tavaif: t => [['Şairler ağlasın, ordular yürüsün', X.men(4), X.stab(t === 'LAM' ? 6 : -3)], ['Mu\'temid\'in hazinesini kurtarın', X.earn(5)], ['Uzlaşın', X.rel(t === 'LAM' ? 'LEO' : 'LAM', 40)]],
    melfi1059: t => (t === 'PAP' || t === 'NRM' ? [['Papanın kılıcı', X.men(5), X.rel('HRE', -20)], ['Haraç belirleyin', X.earn(4)]] : [['Antlaşmayı tanımayın', X.claim('NRM'), X.rel('PAP', -25)], ['Durumu kabullenin', X.rel('NRM', 30), X.stab(-3)], ['İtalya kalelerini doldurun', X.pay(3), X.mod('Katepanlık', 6, { def: 0.12 })]]),
    sicilyafethi: t => (t === 'SIC' ? [['Emîrler birleşin!', X.men(8), X.stab(8)], ['Zîrîlerden yardım', X.rel('ZIR', 60), X.pay(2)]] : [['Haçlı sancağı gönderin', X.pay(2), X.rel('NRM', 40), X.stab(4)], ['Müslüman tüccarları koruyun', X.mod('Palermo tüccarları', 6, { trade: 0.1 }), X.rel('SIC', 40)]]),
    bari: t => (t === 'BYZ' ? [['İtalya kayıp, Balkanları tutun', X.pay(2), X.mod('Dıraç hattı', 8, { def: 0.12 })], ['Venedik\'e ayrıcalık verin', X.rel('VEN', 70), X.mod('Venedik ayrıcalıkları', 10, { trade: -0.1, stab: 5 })]] : [['Güneyin yeni düzeni', X.stab(5)], ['Bizans mirasını devralın', X.mod('Rum kâtipler', 10, { tax: 0.06, research: 0.05 })]]),
    dirac: t => (t === 'BYZ' ? [['Venedik donanmasını çağırın', X.pay(4), X.rel('VEN', 50), X.mod('Venedik desteği', 4, { def: 0.12 })], ['Kilise altınını eritin', X.earn(8), X.stab(-10)], ['Heinrich\'e altın: Normanları arkadan vursun', X.pay(5), X.rel('HRE', 50), X.rel('NRM', -20)]] : t === 'VEN' ? [['Bizans\'ın yanında', X.rel('BYZ', 60), X.mod('Altın Boynuz imtiyazı', 12, { trade: 0.2 })], ['Tarafsız kalın', X.stab(4)]] : [['Konstantinopolis\'e!', X.men(6), X.claim('BYZ')], ['Yalnızca Dıraç', X.earn(4), X.stab(4)]]),
    sicilya1091: () => [['Üç dilli ada', X.mod('Sicilya hoşgörüsü', 10, { trade: 0.1, research: 0.05 })], ['Piskoposluklar kurun', X.rel('PAP', 40), X.stab(5)], ['Göçenlere kapı açın', X.men(5)]],
    kudus: t => (['HRE', 'FRA', 'PAP', 'BYZ'].includes(t) ? [['Deus vult!', X.stab(10), X.men(3)], ['Hacılar için hanlar yapın', X.pay(3), X.mod('Hac yolu', 10, { trade: 0.1, stab: 3 })], ['Krallığa asker gönderin', X.pay(2), X.rel('KUD', 70)]] : [['Kudüs geri alınacak!', X.claim('KUD'), X.men(5)], ['Ateşkes arayın', X.rel('KUD', 40), X.stab(-6)], ['Mültecileri yerleştirin', X.pay(3), X.men(8), X.stab(3)]]),
    isfahan: t => [['Sultana elçi gönderin', X.pay(1.5), X.rel('SEL', 40)], ['Sınırı tahkim edin', X.pay(3), X.mod('Selçuklu korkusu', 5, { def: 0.12 })], ['Mülteci kâtipleri alın', X.mod('İranlı kâtipler', 8, { tax: 0.05 })]],
    bagdat: t => [['Sultanı kutlayın', X.pay(2), X.rel('SEL', 50)], ['Selçuklu karşıtlarını besleyin', X.pay(2), X.rel('SEL', -40), X.mod('Uç birlikleri', 5, { def: 0.1 })], ['Kaçan Deylemlileri asker yazın', X.men(5)]],
    malazgirt: t => (t === 'BYZ' ? [['Bütün gücümüzle doğuya!', X.pay(4), X.men(8), X.mod('Doğu seferberliği', 3, { atk: 0.08 })], ['Kaleleri savunun', X.mod('Akritai', 5, { def: 0.18, tax: -0.05 })], ['Batıdan paralı şövalye isteyin', X.pay(7), X.army('Frank Şövalyeleri'), X.rel('PAP', 30)]]
      : [['Anadolu yolu açıldı', X.men(3)], ['İmparatora yardım gönderin', X.pay(3), X.rel('BYZ', 60)], ['Zaferi kutlayın', X.rel('SEL', 40), X.stab(3)]]),
    atsiz: () => [['Hac yollarının güvenliğini isteyin', X.pay(1.5), X.rel('SEL', 30), X.stab(3)], ['Bu bir hakarettir', X.claim('SEL'), X.rel('SEL', -40)], ['Bizi ilgilendirmez', X.none]],
    meliksah: t => [['Boşluktan yararlanın', X.claim('SEL'), X.men(4)], ['Taziye elçisi gönderin', X.pay(1.5), X.rel('SEL', 40)], ['Kaçan bilginleri ağırlayın', X.pay(2), X.mod('Nizamiye bilginleri', 10, { research: 0.12 })]],
    salerno: () => [['Guiscard\'ı tanıyın', X.rel('NRM', 40)], ['Lombard sürgünlerini alın', X.men(3), X.rel('NRM', -20)], ['Salerno hekimlerini çağırın', X.pay(2), X.mod('Salerno tıp okulu', 10, { research: 0.08, mp: 0.05 })]],
  };
  CH.urfa = CH.antakya = CH.kudus;
  G.events.CHOICES = CH;

  G.events.check = function () {
    const S = G.S, t = S.time;
    for (const e of G.events.list) {
      if (S.firedEvents.has(e.id) || !(t.y > e.date.y || (t.y === e.date.y && (t.m > e.date.m || (t.m === e.date.m && t.d >= e.date.d))))) continue;
      S.firedEvents.add(e.id);
      if (!e.cond(S)) continue;
      e.effect(S);
      G.mapDirty = true; G.labelsDirty = true;
      if (e.who.includes(S.player) && alive(S.player)) show(e.title, e.text, CH[e.id] ? CH[e.id](S.player) : [['Tarih böyle yazıldı', X.stab(3)], ['Dersini çıkarın', X.mod('Tarihten ders', 3, { research: 0.05 })]]);
      else G.log(`${e.title}: ${e.text.split('.')[0]}.`, 'info', e.who);
    }
  };

  // ------------------------------------------------------------ tekrar eden olaylar
  // ctx(n): olay uygunsa bağlamını döndürür (yoksa null). w: ağırlık. every: en erken kaç yıl sonra tekrarlanır.
  const own = n => G.provsOf(n.tag).filter(p => p.ctrl === n.tag);
  const pick = a => (a.length ? G.pick(a) : null);
  const cities = n => own(n).filter(p => p.kind !== 'rural');
  const near = n => [...(G.ai.neighbors()[n.tag] || [])].filter(t => alive(t) && !G.sameRealm(t, n.tag) && !G.atWar(t, n.tag));
  const mus = n => G.rel.family(n.religion) === 'islam', chr = n => G.rel.family(n.religion) === G.rel.family('katolik');
  const priest = n => (mus(n) ? 'ulema' : chr(n) ? 'piskoposlar' : 'rahipler');
  const temple = n => (mus(n) ? 'cami ve medrese' : chr(n) ? 'katedral' : 'tapınak');
  const region = (n, p) => own(n).filter(q => q === p || p.nb.includes(q.id));
  const vas = n => G.vassal.list(n.tag).map(v => v.tag);
  const peace = n => !n.enemies.size;

  const EV = [
    // ---- halk ve tarım
    { id: 'kitlik', w: 3, ctx: n => pick(own(n)), title: 'Kıtlık', text: (n, p) => `İki yıldır yağmur yok. ${p.name} ve çevresinde ambarlar boş; köylüler tohumluklarını yiyor.`,
      opts: (n, p) => [['Ambarları açın', X.pay(2.5), X.unrest(region(n, p), -15), X.stab(3)], ['Zenginlerin tahılına el koyun', X.stab(-6), X.unrest(region(n, p), -10), X.men(1)], ['Kadere sabredin', X.men(-4), X.unrest(region(n, p), 30)]] },
    { id: 'bereket', w: 2.5, ctx: n => pick(own(n).filter(p => p.kind === 'rural')), title: 'Bereketli Hasat', text: (n, p) => `${p.name} kırlarında başaklar ağırlıktan eğildi. Yaşlılar böyle bir yıl hatırlamıyor.`,
      opts: (n, p) => [['Fazlayı satın', X.earn(2.5)], ['Kötü günler için saklayın', X.mod('Dolu ambarlar', 4, { stab: 5, mp: 0.05 })], ['Yeni tarlalar açın', X.pay(1), X.build(p, 'farm')]] },
    { id: 'veba', w: 1.6, every: 14, ctx: n => pick(cities(n)), title: 'Salgın', text: (n, p) => `${p.name} şehrinde ateşli bir hastalık yayılıyor. Hekimler çaresiz, ölüler geceleyin gömülüyor.`,
      opts: (n, p) => [['Kapıları kapatın', X.mod('Karantina', 1, { trade: -0.25, tax: -0.05 }), X.men(-2)], ['Hekimlere ve hastanelere altın', X.pay(4), X.men(-1), X.mod('Şifahaneler', 6, { research: 0.05 })], ['Dua ve alaylar', X.men(-7), X.stab(4), X.later(200, 'veba2')]] },
    { id: 'veba2', w: 0, ctx: n => pick(cities(n)), title: 'Salgın Geri Döndü', text: () => 'Kalabalık dua alayları hastalığı köylere taşıdı. İkinci dalga ilkinden beter.',
      opts: n => [['Köyleri ayırın', X.pay(2), X.men(-3)], ['Bekleyin, geçer', X.men(-8), X.unrestAll(8)]] },
    { id: 'sel_baskini', w: 1.8, ctx: n => pick(cities(n).filter(p => p.civ > 0)), title: 'Büyük Yangın', text: (n, p) => `${p.name} çarşısında çıkan yangın üç gün sürdü. Atölyelerin yarısı kül oldu.`,
      opts: (n, p) => [['Taştan yeniden kurun', X.pay(3.5), X.mod('Taş çarşılar', 10, { trade: 0.06 })], ['Halk kendi yaralarını sarsın', X.unrest([p], 25), X.mod('Kül olan çarşı', 3, { trade: -0.08 })]] },
    { id: 'eskiya', w: 2.4, ctx: n => pick(own(n).filter(p => p.kind === 'rural')), title: 'Yollarda Eşkıya', text: (n, p) => `${p.name} geçitlerinde kervanlar soyuluyor. Çetenin başında eski bir asker var.`,
      opts: (n, p) => [['Asker gönderin', X.pay(1), X.unrest(region(n, p), -10)], ['Reislerini orduya alın', X.men(2), X.stab(-3)], ['Görmezden gelin', X.mod('Güvensiz yollar', 3, { trade: -0.1 })]] },
    { id: 'gocmen', w: 2, ctx: n => pick(own(n).filter(p => p.kind === 'rural')), title: 'Göçmenler Kapıda', text: (n, p) => `Savaştan kaçan binlerce kişi ${p.name} sınırında toprak istiyor.`,
      opts: (n, p) => [['Toprak verin', X.men(6), X.unrest([p], 15)], ['Orduya yazın', X.men(4), X.stab(-2)], ['Geri çevirin', X.stab(1)]] },
    { id: 'vergi', w: 2.4, ctx: n => (n.stability < 70 ? pick(cities(n)) : null), title: 'Vergi Şikâyeti', text: (n, p) => `${p.name} ileri gelenleri saraya geldi: "Tahsildarlar bir vergiyi iki kez alıyor."`,
      opts: (n, p) => [['Tahsildarları cezalandırın', X.stab(6), X.mod('Temiz defterler', 4, { tax: -0.03 })], ['Bir yıllık vergi affı', X.pay(3), X.unrestAll(-12)], ['Dilekçeyi reddedin', X.earn(1.5), X.unrest(region(n, p), 25)]] },
    // ---- saray
    { id: 'entrika', w: 2.4, ctx: () => true, title: 'Saray Entrikası', text: n => `${n.ruler} için hazırlanan yemekte zehir bulundu. İpuçları saraydaki güçlü bir aileye uzanıyor.`,
      opts: () => [['Aileyi sürgün edin', X.stab(-5), X.earn(3)], ['Sessizce affedin, borçlu kalsınlar', X.gamble(0.6, 'Aile sadakat yemini etti.', [X.stab(8)], 'Aile affı zayıflık saydı.', [X.stab(-10)])], ['Suçluları alenen yargılayın', X.pay(1), X.mod('Korku düzeni', 4, { stab: 4, tax: 0.03 })]] },
    { id: 'vezir', w: 2.2, every: 10, ctx: () => true, title: 'Yetenekli Bir Kâtip', text: () => 'Sıradan bir ailenin çocuğu olan genç bir kâtip, yıllardır çözülemeyen hesapları bir haftada düzene soktu. Soylular onu küçümsüyor.',
      opts: () => [['Onu başdanışman yapın', X.skill('adm', 1), X.stab(-6)], ['Hazineye verin', X.mod('Usta defterdar', 6, { tax: 0.08 })], ['Soyluları dinleyin', X.stab(5)]] },
    { id: 'veliaht', w: 1.8, every: 9, ctx: n => (n.heir && G.dyn.age(n, n.heir.born) >= 8 && G.dyn.age(n, n.heir.born) < 26 ? n.heir : null), title: 'Veliahdın Eğitimi', text: (n, h) => `${h.name} büyüyor. Hocaları soruyor: Geleceğin hükümdarı neyi öğrenmeli?`,
      opts: (n, h) => [['Kılıç ve at', () => ['veliaht: askerlik +1', () => { h.sk.mil = Math.min(6, h.sk.mil + 1); }]], ['Defter ve kanun', () => ['veliaht: yönetim +1', () => { h.sk.adm = Math.min(6, h.sk.adm + 1); }]], ['Dil ve nezaket', () => ['veliaht: diplomasi +1', () => { h.sk.dip = Math.min(6, h.sk.dip + 1); }]]] },
    { id: 'hastalik', w: 1.5, every: 8, ctx: n => (G.dyn.age(n) > 45 ? true : null), title: 'Hükümdar Hasta', text: n => `${n.ruler} yataktan kalkamıyor. Saray fısıltılarla dolu; elçiler ihtiyatla soruyor.`,
      opts: () => [['En iyi hekimleri çağırın', X.pay(2), X.gamble(0.8, 'Hükümdar iyileşti.', [X.stab(4)], 'Hastalık iz bıraktı.', [X.skill('mil', -1)])], ['Hastalığı gizleyin', X.gamble(0.5, 'Kimse duymadı.', [X.stab(1)], 'Söylenti yayıldı.', [X.stab(-9)])]] },
    { id: 'soylular', w: 2.2, ctx: n => (n.stability < 75 ? true : null), title: 'Soyluların Talebi', text: () => 'Büyük toprak sahipleri kendi aralarında toplandı ve ortak bir mektup gönderdi: Ya ayrıcalıklarımızı tanı ya da askerimizi bekleme.',
      opts: () => [['Ayrıcalıkları tanıyın', X.mod('Soylu ayrıcalıkları', 8, { tax: -0.08, mp: 0.1, stab: 5 })], ['Reddedin', X.stab(-8), X.men(-3)], ['Aralarını bozun', X.pay(2.5), X.gamble(0.65, 'Soylular birbirine düştü.', [X.stab(5)], 'Oyun ortaya çıktı.', [X.stab(-10)])]] },
    { id: 'turnuva', w: 1.6, ctx: n => peace(n) || null, title: 'Büyük Şölen', text: n => `Komşu saraylardan konuklar geldi. ${n.ruler} cömertliğini göstermeli mi?`,
      opts: n => { const f = near(n).slice(0, 2); return [['Unutulmaz bir şölen verin', X.pay(3), X.stab(5), ...f.map(t => X.rel(t, 20))], ['Ölçülü kutlayın', X.pay(1), X.stab(2)], ['Savaş oyunları düzenleyin', X.pay(2), X.mod('Talimli savaşçılar', 3, { org: 0.1 })]]; } },
    { id: 'sair', w: 1.2, every: 12, ctx: () => true, title: 'Bir Destan Yazılıyor', text: n => `Ünlü bir şair, ${G.ek(n.name, 'ın')} tarihini anlatan büyük bir eser için saraydan destek istiyor.`,
      opts: () => [['Beyit başına altın', X.pay(3), X.mod('Destan', 12, { stab: 6 })], ['Hocalık yapsın', X.pay(1), X.mod('Saray okulu', 6, { research: 0.06 })], ['Kapıyı gösterin', X.stab(-2)]] },
    // ---- din
    { id: 'mabet', w: 2, every: 10, ctx: n => pick(cities(n)), title: 'Yeni Bir Mabet', text: (n, p) => `${p.name} şehrinin ${priest(n)} takımı büyük bir ${temple(n)} yaptırmak istiyor.`,
      opts: (n, p) => [['Görkemli olsun', X.pay(5), X.mod('Görkemli mabet', 15, { stab: 6 }), X.unrest(region(n, p), -20)], ['Sade bir yapı', X.pay(2), X.stab(4)], ['Taşlar kaleye lazım', X.stab(-4), X.pay(1), X.build(p, 'fort')]] },
    { id: 'vaiz', w: 2, ctx: n => pick(cities(n)), title: 'Ateşli Bir Vaiz', text: (n, p) => `${p.name} meydanında bir vaiz, sarayın lüksünü günah sayıyor. Dinleyenleri her gün artıyor.`,
      opts: (n, p) => [['Saraya davet edin', X.gamble(0.6, 'Vaiz sarayı övdü.', [X.stab(7)], 'Vaiz sarayı da azarladı.', [X.stab(-5)])], ['Susturun', X.unrest(region(n, p), 22), X.stab(2)], ['Haklı: sarayın masrafını kısın', X.mod('Sade saray', 4, { tax: 0.04, stab: 3 }), X.rel(near(n)[0] || n.tag, -5)]] },
    { id: 'azinlik', w: 2, ctx: n => pick(own(n).filter(p => p.relig && p.relig !== n.religion)), title: 'Başka İnançtan Tebaa', text: (n, p) => `${p.name} halkı (${(G.RELIGIONS[p.relig] || {}).name || ''}) kendi ibadethanesini onarmak için izin istiyor. ${priest(n)} karşı çıkıyor.`,
      opts: (n, p) => [['İzin verin', X.unrest(region(n, p), -30), X.stab(-3)], ['Ek vergi karşılığı izin', X.earn(1.5), X.unrest(region(n, p), -10)], ['Yasaklayın', X.unrest(region(n, p), 25), X.stab(4)]] },
    { id: 'kalinti', w: 1.2, every: 15, ctx: () => true, title: 'Kutsal Emanet', text: n => `Bir tüccar, ${mus(n) ? 'Peygamber\'e ait olduğunu söylediği bir hırkayı' : chr(n) ? 'bir azizin kemiklerini' : 'atalardan kalma kutsal bir kılıcı'} satmak istiyor. Gerçek mi, bilinmez.`,
      opts: () => [['Satın alın', X.pay(3), X.gamble(0.7, 'Halk emanete akın ediyor.', [X.mod('Kutsal emanet', 12, { stab: 7 })], 'Sahte olduğu anlaşıldı.', [X.stab(-6)])], ['Tüccarı kovun', X.stab(1)]] },
    // ---- ticaret ve bilgi
    { id: 'tuccar', w: 2.4, ctx: n => pick(cities(n)), title: 'Yabancı Tüccarlar', text: (n, p) => `Uzak ülkelerden gelen tüccarlar ${G.ek(p.name, 'da')} kalıcı bir mahalle ve düşük gümrük istiyor.`,
      opts: (n, p) => [['Ayrıcalık verin', X.mod('Tüccar mahallesi', 8, { trade: 0.15, tax: -0.03 })], ['Kendi tüccarlarımızı koruyun', X.stab(4), X.mod('Yerli loncalar', 5, { prod: 0.08 })], ['Peşin ödeme isteyin', X.earn(3), X.mod('Küskün tüccarlar', 3, { trade: -0.05 })]] },
    { id: 'maden', w: 1.4, every: 8, ctx: n => pick(own(n).filter(p => G.econ.MINEABLE.includes(p.res) && p.mine < G.econ.MAX_MINE)), title: 'Yeni Bir Damar', text: (n, p) => `${p.name} dağlarında çobanlar parlak taşlar buldu. Ustalar zengin bir damar olduğunu söylüyor.`,
      opts: (n, p) => [['Hemen ocak açın', X.pay(1.5), X.build(p, 'mine')], ['Kazma hakkını satın', X.earn(3.5)]] },
    { id: 'usta', w: 1.7, ctx: n => pick(cities(n)), title: 'Gezgin Mimar', text: (n, p) => `Ünlü bir mimar ${G.ek(p.name, 'dan')} geçiyor. Bir yıl kalmayı kabul edebilir.`,
      opts: (n, p) => [['Kale yaptırın', X.pay(2), X.build(p, 'fort')], ['Çarşı yaptırın', X.pay(2), X.build(p, 'civ')], ['Çıraklar yetiştirsin', X.pay(1), X.mod('Mimar ocağı', 6, { build: 0.15 })]] },
    { id: 'bilgin', w: 1.6, ctx: () => true, title: 'Sürgündeki Bilgin', text: () => 'Kitapları yakılan bir bilgin sığınma istiyor. Onu kovan hükümdar elçisini de peşinden gönderdi.',
      opts: n => { const t = near(n)[0]; return [['Kapımız açık', X.mod('Sürgün bilgin', 8, { research: 0.1 }), ...(t ? [X.rel(t, -20)] : [])], ['Geri gönderin', ...(t ? [X.rel(t, 30)] : [X.stab(1)]), X.stab(-2)]]; } },
    { id: 'kalpazan', w: 1.6, ctx: () => true, title: 'Kalp Para', text: () => 'Pazarlarda hafif ve karışık paralar dolaşıyor. Darphane ustalarından şüpheleniliyor.',
      opts: () => [['Bütün parayı yeniden basın', X.pay(3), X.mod('Sağlam para', 8, { trade: 0.1 })], ['Biz de ayarı düşürelim', X.earn(5), X.mod('Ayarı bozuk para', 6, { trade: -0.12, stab: -4 })], ['Birkaç ustayı asın', X.stab(1), X.mod('Şüpheli para', 2, { trade: -0.05 })]] },
    // ---- diplomasi
    { id: 'elci', w: 2.2, ctx: n => pick(near(n)), title: 'Komşudan Armağan', text: (n, t) => `${nm(t)} sarayı bir elçiyle ipekler ve soylu atlar gönderdi. Karşılığında dostluk bekliyorlar.`,
      opts: (n, t) => [['Daha değerlisini gönderin', X.pay(2), X.rel(t, 55)], ['Teşekkür edin', X.rel(t, 20), X.earn(0.7)], ['Armağanı geri çevirin', X.rel(t, -30), X.stab(3)]] },
    { id: 'sinir', w: 2.2, ctx: n => pick(near(n)), title: 'Sınır Kavgası', text: (n, t) => `${nm(t)} sınırında otlak yüzünden kan döküldü. İki taraf da karşısındakini suçluyor.`,
      opts: (n, t) => [['Kan bedelini ödeyin', X.pay(1), X.rel(t, 20), X.stab(-2)], ['Tazminat isteyin', X.gamble(0.5, 'Komşumuz ödedi.', [X.earn(2)], 'Elçimiz aşağılandı.', [X.claim(t), X.rel(t, -30)])], ['Akına akınla karşılık', X.earn(1.5), X.rel(t, -50), X.claim(t), X.threat(6)]] },
    { id: 'multeci_prens', w: 1.6, every: 7, ctx: n => pick(near(n)), title: 'Kaçak Prens', text: (n, t) => `${nm(t)} hanedanından bir prens kapımıza sığındı. Tahtın gerçek sahibinin kendisi olduğunu söylüyor.`,
      opts: (n, t) => [['Hakkını savunun', X.claim(t), X.rel(t, -40)], ['Altın karşılığı teslim edin', X.earn(3.5), X.rel(t, 25), X.stab(-4)], ['Sarayda misafir edin', X.pay(1), X.skill('dip', 1), X.rel(t, -15)]] },
    { id: 'arabulucu', w: 1.4, ctx: n => { const w = (G.S.wars || []).find(w => !w.att.has(n.tag) && !w.def.has(n.tag) && alive(w.a) && alive(w.b) && near(n).includes(w.a)); return w ? [w.a, w.b] : null; }, title: 'Arabuluculuk', text: (n, [a, b]) => `${nm(a)} ile ${nm(b)} savaşıyor. İki taraf da bizden destek istiyor.`,
      opts: (n, [a, b]) => [[`${nm(a)} tarafına yardım`, X.pay(1.5), X.rel(a, 45), X.rel(b, -30)], [`${nm(b)} tarafına yardım`, X.pay(1.5), X.rel(b, 45), X.rel(a, -30)], ['İkisine de silah satın', X.earn(3), X.rel(a, -8), X.rel(b, -8)]] },
    // ---- vasallar
    { id: 'vasal_talep', w: 3, every: 3, ctx: n => pick(vas(n)), title: 'Vasalın Dileği', text: (n, t) => `${nm(t)} hükümdarı haracın ağır olduğunu, bu yıl ödeyemeyeceğini bildirdi.`,
      opts: (n, t) => [['Bu yıl bağışlayın', X.pay(1.5), X.loyal(t, 18, 'Bağışlanan haraç')], ['Oğlunu rehin alın', X.loyal(t, -8, 'Rehin prens'), X.men(2), X.stab(2)], ['Son kuruşuna kadar', X.earn(2.5), X.loyal(t, -22, 'Zorla alınan haraç')]] },
    { id: 'vasal_kavga', w: 2, every: 5, ctx: n => { const v = vas(n); return v.length > 1 ? [v[Math.floor(G.rng() * v.length)], v].map((x, i, a) => (i ? x.find(t => t !== a[0]) : x)) : null; }, title: 'Vasallar Arasında Kavga', text: (n, [a, b]) => `${nm(a)} ile ${nm(b)} bir kale yüzünden birbirine girdi. İkisi de efendisinin hükmünü bekliyor.`,
      opts: (n, [a, b]) => [[`${nm(a)} haklı`, X.loyal(a, 15, 'Lehine hüküm'), X.loyal(b, -15, 'Aleyhine hüküm')], [`${nm(b)} haklı`, X.loyal(b, 15, 'Lehine hüküm'), X.loyal(a, -15, 'Aleyhine hüküm')], ['Kale tacındır', X.earn(1), X.loyal(a, -8, 'El konan kale'), X.loyal(b, -8, 'El konan kale')]] },
    // ---- savaş ve ordu
    { id: 'maas', w: 3, ctx: n => (n.enemies.size ? true : null), title: 'Askerler Maaş İstiyor', text: () => 'Sefer uzadı. Ordugâhta askerler kazan kaldırmaya hazırlanıyor.',
      opts: () => [['İkramiye dağıtın', X.pay(2), X.mod('Memnun asker', 1, { atk: 0.05, org: 0.1 })], ['Yağma izni verin', X.earn(1.5), X.unrestAll(6), X.threat(5)], ['Elebaşlarını asın', X.men(-1), X.stab(-3)]] },
    { id: 'gonullu', w: 2.6, ctx: n => (n.enemies.size ? pick(cities(n)) : null), title: 'Gönüllüler', text: (n, p) => `${p.name} gençleri savaşa katılmak için toplandı. Silahları yok ama yürekleri var.`,
      opts: () => [['Silah verin', X.pay(1.5), X.army('Gönüllüler')], ['İkmalde çalışsınlar', X.mod('Gönüllü taşıyıcılar', 2, { org: 0.12 })], ['Evlerine, tarlaya', X.stab(3), X.men(2)]] },
    { id: 'casus', w: 2.2, ctx: n => (n.enemies.size ? pick([...n.enemies].filter(alive)) : null), title: 'Düşman Sarayında Bir Dost', text: (n, t) => `${nm(t)} sarayından bir kâtip, ordularının planlarını satmak istiyor.`,
      opts: (n, t) => [['Satın alın', X.pay(2.5), X.gamble(0.7, 'Planlar gerçekti.', [X.mod('Ele geçen planlar', 1, { atk: 0.12, def: 0.08 })], 'Bu bir tuzaktı.', [X.stab(-4)])], ['Yanlış bilgi verin', X.gamble(0.4, 'Düşman yanıltıldı.', [X.mod('Yanıltılan düşman', 1, { def: 0.15 })], 'İşe yaramadı.', [X.none])], ['Haini geri gönderin', X.rel(t, 25), X.stab(3)]] },
    { id: 'talim', w: 1.8, ctx: n => (peace(n) ? true : null), title: 'Paslanan Kılıçlar', text: () => 'Barış uzun sürdü. Komutanlar askerin gevşediğinden, gençlerin ata binmeyi unuttuğundan yakınıyor.',
      opts: () => [['Büyük bir av düzenleyin', X.pay(1.5), X.mod('Av talimi', 4, { org: 0.1, atk: 0.03 })], ['Paralı eğitmen getirin', X.pay(3), X.mod('Yabancı eğitmenler', 5, { atk: 0.06 })], ['Barışın tadını çıkarın', X.mod('Uzun barış', 3, { tax: 0.04, atk: -0.04 })]] },
    { id: 'huzursuz', w: 3, ctx: n => pick(own(n).filter(p => p.unrest > 45)), title: 'Kaynayan Şehir', text: (n, p) => `${p.name} sokaklarında gece toplantıları yapılıyor. Vali ayaklanmadan korkuyor.`,
      opts: (n, p) => [['Vali değişsin, söz dinlensin', X.pay(1.5), X.unrest(region(n, p), -30)], ['Elebaşlarını toplayın', X.gamble(0.6, 'Ayaklanma önlendi.', [X.unrest(region(n, p), -40)], 'Tutuklamalar halkı çıldırttı.', [X.unrest(region(n, p), 30)])], ['Vergiyi yarıya indirin', X.mod('Yatıştırma vergisi', 3, { tax: -0.05 }), X.unrest(region(n, p), -45)]] },
  ];
  const BY = {};
  for (const e of EV) BY[e.id] = e;
  G.events.RANDOM = EV;

  const fire = function (e) {
    const S = G.S, n = N(S.player), c = e.ctx(n);
    if (!c) return false;
    (S.evLast ||= {})[e.id] = S.hour;
    S.evNext = S.hour + G.rand(5, 11) * MONTH;
    show(e.title, e.text(n, c), e.opts(n, c));
    return true;
  };
  G.events.fire = id => fire(BY[id]);

  G.events.monthlyPlay = function () {
    const S = G.S, n = N(S.player);
    expire();
    if (!n || !n.alive || S.over) return;
    for (const q of (S.evq || []).slice()) if (q.at <= S.hour) { S.evq.splice(S.evq.indexOf(q), 1); if (BY[q.id]) { fire(BY[q.id]); return; } }
    S.evNext ??= S.hour + 4 * MONTH;
    if (S.hour < S.evNext) return;
    const last = S.evLast || {};
    const can = EV.filter(e => e.w > 0 && (last[e.id] == null || S.hour - last[e.id] > (e.every || 5) * YEAR)).map(e => ({ e, w: e.w * (e.ctx(n) ? 1 : 0) })).filter(x => x.w);
    let r = G.rng() * can.reduce((s, x) => s + x.w, 0);
    for (const x of can) { r -= x.w; if (r <= 0) { fire(x.e); return; } }
  };
  const baseDip = G.dip.monthly;
  G.dip.monthly = function () { baseDip(); G.events.monthlyPlay(); };
})();
