// Tarihî odak ağaçları (4): Fransa, Normandiya, Kiev Rus'u ve Song.
// Fransa ile Normandiya birbirine bağlıdır: Mortemer, Varaville ve 1066 karşı tarafın oyuncusuna duyurulur.
'use strict';

(function () {
  const { E, F, mutex, finish, byName, nm, alive } = G.focusKit;
  const V = G.vassal, YEAR = 24 * 365;
  const N = t => G.S.nations[t];

  const X = {
    // tarihî düklükler vasal olarak kurulur (toprak bizdeyse)
    duchies: tags => ({ text: `Vasal düklükler kurulur: ${tags.map(t => V.DUCHIES[t].name).join(', ')}`, fn: n => {
      for (const t of tags) {
        if (alive(t)) continue;
        const d = V.DUCHIES[t], ps = G.S.provinces.filter(p => p.owner === n.tag && p.ctrl === n.tag && !G.econ.isCapital(p) && (d.provs.includes(p.name) || d.provs.includes(p.home)));
        if (ps.length) V.create(n.tag, ps.map(p => p.id), { loyalty: 70 });
      }
    } }),
    loyalAll: (v, label) => ({ text: `Bütün vasalların sadakati ${v > 0 ? '+' : ''}${v}`, fn: n => { for (const o of V.list(n.tag)) V.mod(o.tag, v, label); } }),
    loyal: (tag, v, label) => ({ text: `${nm(tag)} sadakati ${v > 0 ? '+' : ''}${v}`, fn: n => { if (alive(tag) && N(tag).overlord === n.tag) V.mod(tag, v, label); } }),
    ally: tag => ({ text: `${nm(tag)} ile ittifak`, fn: n => { if (alive(tag) && !n.overlord && !N(tag).overlord && !G.atWar(n.tag, tag) && !G.dip.allied(n.tag, tag)) G.dip.ally(n.tag, tag); } }),
    marry: tag => ({ text: `${nm(tag)} hanedanıyla evlilik`, fn: n => { const o = N(tag); if (o && o.alive && n.marriages && !n.marriages.has(tag) && !G.atWar(n.tag, tag)) G.dyn.marry(n.tag, tag); } }),
    forceVassal: tag => ({ text: `${nm(tag)} (ayaktaysa) vasalımız olur; savaştaysak barışla`, fn: n => {
      const v = N(tag);
      if (!v || !v.alive || v.overlord || G.sameRealm(tag, n.tag) || tag === G.S.player) return;
      if (G.atWar(n.tag, tag)) G.makePeace(n.tag, tag, false, `${v.name}, ${n.name} ile barış yaptı ve ona biat etti.`);
      if (G.atWar(n.tag, tag)) return;
      G.depth.protect(n.tag, tag);
    } }),
    breakFree: () => ({ text: 'Efendimizden barışla kopuş: bağımsızlık', fn: n => {
      if (!n.overlord) return;
      const lord = n.overlord;
      n.overlord = null; n.tribute = 0.25; G.labelsDirty = true; G.mapDirty = true;
      G.log(`${n.name} artık kimseye diz çökmüyor.`, 'good', [n.tag, lord]);
    } }),
    // Hastings: orduların İngiltere kıyısına çıkışı
    hastings: () => ({ text: 'İngiltere ile savaş; dört ordu Lewes kıyısına çıkar', fn: n => {
      if (!alive('ENG') || G.sameRealm('ENG', n.tag)) return;
      if (n.overlord) { N('NMD').overlord = null; G.labelsDirty = true; }
      n.truces.ENG = 0; N('ENG').truces[n.tag] = 0;
      if (!G.atWar(n.tag, 'ENG')) G.declareWar(n.tag, 'ENG', true);
      const p = byName('Lewes'), at = p ? p.id : G.spawnPoint(n.tag);
      for (let i = 0; i < 4; i++) { const a = G.createArmy(n.tag, at, 11000); a.gear = G.econ.need(a); a.name = `İstila Ordusu ${i + 1}`; }
      N('ENG').stability = Math.max(0, (N('ENG').stability ?? 60) - 15);
      for (const a of G.S.armies) if (a.tag === 'ENG') a.men = Math.round(a.men * 0.8);
      G.command.organize(n.tag);
    } }),
    // İngiliz tacı: ayakta ve yenilmişse bütün topraklar geçer
    crownEngland: () => ({ text: 'İngiltere yenildiyse (Londra elimizdeyse) bütün krallık bizim olur', fn: n => {
      const L = byName('Londra');
      if (!L || L.ctrl !== n.tag) { n.manpower += 15000; return; }
      for (const p of G.S.provinces) if (p.owner === 'ENG') { G.transferProvince(p.id, n.tag); p.unrest = 45; }
      G.checkElimination(); G.labelsDirty = true;
    } }),
    calmCul: (cul, label) => ({ text: `${label}: huzursuzluk biter`, fn: n => { for (const p of G.S.provinces) if (p.owner === n.tag && p.cul === cul) p.unrest = 0; } }),
    weaken: (tag, v) => ({ text: `${nm(tag)}: istikrar −${v}`, fn: () => { if (alive(tag)) N(tag).stability = Math.max(0, (N(tag).stability ?? 60) - v); } }),
    mod: (label, years, vals) => ({ text: `${years} yıl: ${G.modText(vals)}`, fn: n => G.addMod(n, label, years, vals) }),
    steppe: v => ({ text: `Kıpçak ve Peçeneklerle ilişki ${v > 0 ? '+' : ''}${v}`, fn: n => { for (const t of ['KIP', 'PEC']) if (alive(t)) G.dip.add(n.tag, t, v); } }),
    civ: (names, k) => ({ text: `${names.join(', ')}: +${k} atölye`, fn: n => { for (const c of names) { const p = byName(c); if (p && p.owner === n.tag) p.civ = (p.civ || 0) + k; } } }),
  };

  // ================================================================ FRANSA
  const FRA = [
    F('fra_henri', 5, 0, 'Küçük Krallık', 'crown', 1040,
      'Capet kralı I. Henri\'nin sözü Paris ile Orléans arasında geçiyor. Dükler ve kontlar ondan zengin, ondan kalabalık. Ama Reims\'te kutsal yağla taç giyen yalnızca o.',
      [E.stab(5), E.gold(100)]),
    F('fra_dukler', 2, 1, 'Büyük Vasallar', 'banner', 1040,
      'Tarihî yol: Blois, Anjou, Flandre ve Toulouse kontları kendi topraklarında kral gibi yaşıyor. Onları vasal olarak tanımak krala az gelir ama çok kılıç getirir.',
      [X.duchies(['FLA', 'BLO', 'ANJ', 'TOU']), E.stab(8), E.envoy()], ['fra_henri'], { hist: true, ai: () => false }),
    F('fra_tac', 4, 1, 'Tek Krallık, Tek Efendi', 'castle', 1040,
      'Alternatif tarih: Hiçbir kont kendi parasını basmayacak, kendi mahkemesini kurmayacak. Kralın baillileri her kaleye giriyor.',
      [E.tax(0.08), E.stab(-6), E.forts(3)], ['fra_henri'], { alt: true }),
    F('fra_kiev', 7, 1, 'Kiev\'den Gelen Kraliçe', 'scroll', 1049,
      '1051: Henri, akrabalık yasağına takılmayan bir gelini ta Kiev\'de buldu: Bilge Yaroslav\'ın kızı Anna. Kraliçe okuma yazma biliyor; kocası haç çiziyor.',
      [X.marry('KIE'), E.rel(['KIE'], 40), E.stab(4)], ['fra_henri']),
    F('fra_baris', 9, 1, 'Tanrı\'nın Ateşkesi', 'scroll', 1041,
      '1041: Piskoposlar perşembeden pazartesiye savaşmayı yasakladı. Köylü nefes alıyor, tüccar yola çıkıyor.',
      [E.stab(6), E.trade(0.05)], ['fra_henri']),
    F('fra_valesdunes', 6, 2, 'Val-ès-Dunes', 'sword', 1047,
      '1047: Normandiya\'nın asi baronları genç dük William\'ı devirmek istedi. Kral ordusuyla yetişti ve dükü kurtardı. Bir gün pişman olacak mı?',
      [X.loyal('NMD', 25, 'Val-ès-Dunes borcu'), E.atk(0.04)], ['fra_henri'],
      { notify: { NMD: 'Kral Henri ordusuyla yetişti; asi baronlar Val-ès-Dunes\'te ezildi. Dükümüz tahtını krala borçlu.' } }),
    F('fra_mortemer', 5, 3, 'Dükün Kanatlarını Kırp', 'axe', 1054,
      'Alternatif tarih: 1054\'te Mortemer\'de, 1057\'de Varaville\'de kralın orduları dükü yenemedi. Bu kez bütün krallık yürüyor: Normandiya\'nın kaleleri kralın olacak.',
      [E.atk(0.06), E.armies(2, 'Kraliyet Ordusu'), X.loyal('NMD', -20, 'Kralın ordusu sınırda'), E.siege(0.1)], ['fra_valesdunes'],
      { alt: true, notify: { NMD: 'Kral Henri ordularını sınırımıza yığdı: dükün gücünü kırmak istiyor.' } }),
    F('fra_uzlas', 7, 3, 'Normandiya ile Uzlaş', 'shield', 1054,
      'Tarihî yol: İki yenilginin ardından kral barış yaptı. Dük kendi evinin efendisi, ama taca bağlılığı sürüyor.',
      [X.loyal('NMD', 20, 'Kralla uzlaşma'), E.def(0.06), E.stab(4)], ['fra_valesdunes'], { hist: true }),
    F('fra_saban', 9, 2, 'Ormanları Aç', 'coin', 1045,
      'Ağır saban ve üç tarla: Beauce ve Picardie\'de köyler büyüyor, ormanlar tarlaya dönüyor.',
      [E.tax(0.06), E.mpm(0.08), E.tech('agir_saban', 'Ağır Saban')], ['fra_baris']),
    F('fra_philippe', 6, 4, 'I. Philippe', 'crown', 1060,
      '1060: Henri öldü. Sekiz yaşındaki Philippe\'in adı Yunanca; annesi Anna\'nın armağanı. Naip Flandre kontu Baudouin.',
      [E.reign('I. Philippe', { born: 1052, dyn: 'Capet', sk: { adm: 3, dip: 3, mil: 2 } }), E.stab(-3), E.heir('VI. Louis', 1081)], null, { reqAny: ['fra_mortemer', 'fra_uzlas'] }),
    F('fra_1066', 8, 4, 'Vasalın Tacı', 'dragon', 1066,
      '1066: Fransa kralının bir vasalı İngiltere tahtına oturdu. Manş\'ın iki yakasını tutan bu adam artık kralın en büyük derdi.',
      [E.cb(['ENG']), E.def(0.05), E.forts(2)], ['fra_uzlas']),
    F('fra_vexin', 7, 5, 'Vexin\'i Al', 'spear', 1077,
      '1077: Vexin kontu manastıra çekildi. Epte kıyısındaki bu küçük toprak, Paris ile Rouen arasındaki kilit. Kral, Saint-Denis\'nin kızıl sancağını eline aldı.',
      [E.def(0.05), E.mp(8000), E.gold(120)], ['fra_philippe']),
    F('fra_aquitaine', 3, 3, 'Güneyin Kapısı', 'banner', 1058,
      'Akitanya dükü Endülüs seferlerinden altınla dönüyor. Kral güneyle bağları sıkılaştırıyor.',
      [E.trade(0.08), E.rel(['LEO'], 30), E.gold(150)], null, { reqAny: ['fra_dukler', 'fra_tac'] }),
    F('fra_barbastro', 3, 4, 'Barbastro Seferi', 'sword', 1064,
      '1064: Papanın çağrısıyla Fransız şövalyeler Pireneler\'i aştı ve Barbastro\'yu aldı. Haçlı seferlerinin provası.',
      [E.atk(0.05), E.cap(1000), E.rel(['PAP'], 40)], ['fra_aquitaine']),
    F('fra_bertrade', 5, 6, 'Bertrade Skandalı', 'scroll', 1092,
      '1092: Philippe karısını boşadı ve Anjou kontunun karısını kaçırdı. Papa onu aforoz etti; kral yine de vazgeçmedi.',
      [E.stab(-6), E.rel(['PAP'], -40), E.gold(200)], ['fra_philippe']),
    F('fra_clermont', 4, 7, 'Clermont\'da Haç', 'banner', 1095,
      'Tarihî yol: Kasım 1095. Papa II. Urbanus Clermont\'da konuştu ve bütün Fransa "Deus vult!" diye bağırdı. Kralın kardeşi Hugues, Toulouse kontu Raymond ve binlerce şövalye doğuya yürüyor.',
      [E.rel(['PAP', 'BYZ'], 50), E.stab(10), E.armies(2, 'Haçlı Ordusu'), E.org(0.08)], ['fra_bertrade'], { hist: true }),
    F('fra_gallikan', 6, 7, 'Kralın Kilisesi', 'castle', 1095,
      'Alternatif tarih: Papa kralı yargılayamaz. Fransa piskoposlarını kral seçer; kilisenin öşrü krallığın hazinesine akar.',
      [E.tax(0.1), E.rel(['PAP'], -60), E.gold(400)], ['fra_bertrade'], { alt: true }),
    F('fra_louis', 5, 8, 'Şişman Louis', 'crown', 1108,
      '1108: VI. Louis tahta çıktı. Ömrünü Île-de-France\'ın haydut baronlarıyla savaşarak geçirecek: "Kralın kolu uzundur."',
      [E.reign('VI. Louis', { born: 1081, dyn: 'Capet', sk: { adm: 5, dip: 4, mil: 5 } }), E.stab(10), X.loyalAll(10, 'Şişman Louis')], null, { reqAny: ['fra_clermont', 'fra_gallikan'] }),
    F('fra_puiset', 4, 9, 'Le Puiset Kalesi', 'castle', 1111,
      '1111: Kral, yolları soyan Hugues du Puiset\'in kalesini üç kez kuşattı, üçüncüsünde yerle bir etti.',
      [E.siege(0.12), E.tax(0.06), E.calm(null, 'Bütün krallık')], ['fra_louis']),
    F('fra_suger', 6, 9, 'Saint-Denis Okulu', 'scroll', 1112,
      'Başrahip Suger\'in çevresinde yeni bir mimari ve yeni bir krallık düşüncesi doğuyor: ışıkla dolu kiliseler, kutsal bir taç.',
      [E.research(0.15), E.stab(6), E.tech('gotik', 'Sivri Kemer ve Gotik Yapı')], ['fra_louis']),
    F('fra_oriflamme', 5, 10, 'Oriflamme', 'dragon', 1118,
      'Kızıl sancak açıldığında dükler, kontlar ve kentler kralın ardında toplanıyor. Artık herkes bir Fransa\'dan söz ediyor.',
      [E.cap(2500), E.atk(0.08), E.armies(3, 'Oriflamme Ordusu'), E.cb(['ENG', 'HRE'])], null, { reqAny: ['fra_puiset', 'fra_suger'] }),
  ];
  mutex(FRA, ['fra_dukler', 'fra_tac']);
  mutex(FRA, ['fra_mortemer', 'fra_uzlas']);
  mutex(FRA, ['fra_clermont', 'fra_gallikan']);

  // ================================================================ NORMANDİYA
  const mine = n => n.tag === G.S.player;   // bağımsızlık ve istila yalnızca oyuncunun dükü için (yapay zekâda İngiltere'nin ağacı yürütür)
  const NMD = [
    F('nmd_pic', 5, 0, 'Çocuk Dük', 'crown', 1040,
      '1040: On iki yaşındaki William\'ın üç koruyucusu da öldürüldü; biri dükün yatağının yanında. Geceleri amcası onu köylü kulübelerine kaçırıyor.',
      [E.def(0.06), E.stab(3)]),
    F('nmd_kaleler', 3, 1, 'Motte ve Bailey', 'castle', 1041,
      'Toprak tepe, ahşap kule, çevresinde avlu: bir haftada yükselen kaleler. Normanların en korkunç silahı.',
      [E.forts(3), E.tech('ahsap_hisar', 'Ahşap Hisar'), E.def(0.05)], ['nmd_pic']),
    F('nmd_sovalye', 7, 1, 'Mızrak Koltuk Altında', 'spear', 1042,
      'Norman şövalyeleri mızrağı koltuk altına sıkıştırıp tek vücut halinde hücum etmeyi öğreniyor.',
      [E.atk(0.08), E.tech('uzengi', 'Üzengi')], ['nmd_pic']),
    F('nmd_valesdunes', 5, 2, 'Val-ès-Dunes', 'sword', 1047,
      '1047: Batının baronları ayaklandı. William at sırtında gece boyu kaçtı, krala sığındı ve onunla birlikte geri döndü. On dokuz yaşında, artık gerçek dük.',
      [E.stab(15), E.mpm(0.1), E.calm(null, 'Bütün dükalık'), E.rel(['FRA'], 30)], null, { reqAny: ['nmd_kaleler', 'nmd_sovalye'] }),
    F('nmd_matilda', 3, 3, 'Flandreli Matilda', 'scroll', 1050,
      'Papa akrabalık gerekçesiyle yasakladı; William yine de evlendi. Af karşılığında Caen\'de iki manastır yükseliyor.',
      [E.stab(6), E.rel(['PAP'], 15), X.civ(['Caen'], 2)], ['nmd_valesdunes']),
    F('nmd_bec', 1, 3, 'Bec Manastırı', 'scroll', 1048,
      'Pavialı Lanfranc ve ardından Aostalı Anselmus Bec\'te ders veriyor. Avrupa\'nın en keskin kafaları Normandiya\'ya akıyor.',
      [E.research(0.15), E.tax(0.05)], ['nmd_valesdunes']),
    F('nmd_varaville', 6, 4, 'Mortemer ve Varaville', 'axe', 1054,
      'Tarihî yol: Kral Henri iki kez geldi, iki kez yenildi. Varaville\'de gelgit Fransız ordusunu ikiye böldü; William karşı kıyıdan izledi, sonra vurdu. Artık kimseye diz çökmüyor.',
      [X.breakFree(), E.atk(0.06), E.stab(6), E.rel(['FRA'], -40)], ['nmd_valesdunes'], { hist: true, avail: mine, notify: { FRA: 'Dük William ordularımızı Varaville\'de yendi ve bağlılığını hiçe sayıyor!' } }),
    F('nmd_sadik', 8, 4, 'Kralın Sağ Kolu', 'shield', 1054,
      'Alternatif tarih: William savaş yerine sadakati seçiyor. Kralın ordularını yöneten dük, bir gün kralı da yönetebilir.',
      [E.rel(['FRA'], 60), E.gold(250), E.cap(1500), E.envoy()], ['nmd_valesdunes'], { alt: true }),
    F('nmd_maine', 4, 5, 'Maine Kontluğu', 'banner', 1063,
      '1063: William, Le Mans\'ı ve Maine\'i ele geçirdi. Güney sınırı güvende.',
      [E.siege(0.1), E.mp(8000), E.cb(['ANJ', 'FRA'])], ['nmd_varaville']),
    F('nmd_yemin', 6, 5, 'Harold\'ın Yemini', 'scroll', 1064,
      '1064: Kıyıya vuran Harold Godwinson, kutsal emanetlerin üzerine el koyup William\'ın taht hakkını tanıdı. En azından Normanlar böyle anlatıyor.',
      [E.cb(['ENG']), E.rel(['PAP'], 40), E.gold(200)], null, { reqAny: ['nmd_varaville', 'nmd_sadik'] }),
    F('nmd_donanma', 5, 6, 'Dives Tersaneleri', 'ship', 1066,
      '1066 yazı: Yedi yüz gemi, üç bin at, prefabrik bir kale. Rüzgâr günlerce ters esiyor; asker sabırla bekliyor.',
      [E.armies(2, 'Norman Şövalyeleri'), E.naval(0.15), E.org(0.08)], ['nmd_yemin']),
    F('nmd_hastings', 4, 7, 'Hastings', 'sword', 1066,
      'Tarihî yol: 14 Ekim 1066. Sahte geri çekilme Sakson kalkan duvarını dağıttı. Gün batarken Harold ölü, taç William\'ın.',
      [X.hastings(), E.atk(0.06)], ['nmd_donanma'], { hist: true, avail: mine, notify: { ENG: 'Dük William yedi yüz gemiyle Lewes kıyısına çıktı!' } }),
    F('nmd_italya', 6, 7, 'Güneye, Guiscard\'a', 'ship', 1066,
      'Alternatif tarih: Neden soğuk bir ada? Hauteville kardeşler güneyde krallık kuruyor. Normandiya\'nın kılıçları Palermo\'nun altınına yelken açıyor.',
      [E.rel(['NRM'], 80), X.ally('NRM'), E.trade(0.15), E.gold(500), E.cb(['SIC', 'ZIR'])], ['nmd_donanma'], { alt: true }),
    F('nmd_fatih', 4, 8, 'Fatih William', 'crown', 1067,
      'Noel günü Westminster\'da taç: tören sırasında dışarıda evler yanıyor. Bir dük, kral oldu.',
      [X.crownEngland(), E.stab(8), E.cap(2000)], ['nmd_hastings']),
    F('nmd_harrying', 3, 9, 'Kuzeyin Yakılması', 'axe', 1069,
      '1069-70 kışı: York ile Durham arasında ne ev kaldı ne ambar. Dokuz yıl boyunca tarlalar ekilmeyecek.',
      [X.calmCul('ingiliz', 'İngiliz illeri'), E.stab(-6), E.forts(4)], ['nmd_fatih']),
    F('nmd_domesday', 5, 9, 'Domesday Kitabı', 'coin', 1086,
      '1086: Her öküz, her değirmen, her domuz yazıldı. Hiçbir kral ülkesini bu kadar iyi tanımadı.',
      [E.tax(0.15), E.research(0.05)], ['nmd_fatih']),
    F('nmd_kral', 7, 8, 'İki Sicilya\'nın Naibi', 'coin', 1072,
      'Palermo\'nun ipek atölyeleri, Arap coğrafyacılar, Yunan kâtipler. Rouen\'in kiliselerini Sicilya altını yükseltiyor.',
      [E.trade(0.15), E.research(0.1), E.merchant()], ['nmd_italya']),
    F('nmd_miras', 5, 10, 'Oğulların Mirası', 'crown', 1087,
      '1087: William öldü. Büyük oğul Robert Kısaçorap\'a Normandiya, Rufus\'a İngiltere. Üçüncü oğul Henry\'ye yalnızca gümüş kaldı: "Sabret, hepsi senin olacak."',
      [E.reign('II. Robert', { born: 1051, dyn: 'Normandiya', sk: { adm: 2, dip: 3, mil: 5 } }), E.heir('I. Henry', 1068), E.gold(200)], null, { reqAny: ['nmd_domesday', 'nmd_harrying', 'nmd_kral'] }),
    F('nmd_hacli', 4, 11, 'Dükün Haçı', 'banner', 1096,
      '1096: Robert dükalığı on bin marka rehin verip haçlı seferine çıktı. Antakya surlarında ilk ön saftaydı.',
      [E.armies(2, 'Haçlı Normanlar'), E.rel(['PAP', 'BYZ'], 50), E.org(0.1)], ['nmd_miras']),
    F('nmd_tinchebray', 6, 11, 'Tinchebray', 'helm', 1106,
      '1106: Küçük kardeş kazandı. Henry, Robert\'i ömür boyu zindana attı ve babasının bütün topraklarını birleştirdi.',
      [E.reign('I. Henry', { born: 1068, dyn: 'Normandiya', sk: { adm: 6, dip: 4, mil: 4 } }), E.tax(0.1), E.stab(8)], ['nmd_miras']),
  ];
  mutex(NMD, ['nmd_varaville', 'nmd_sadik']);
  mutex(NMD, ['nmd_hastings', 'nmd_italya']);

  // ================================================================ KİEV RUS'U
  const KIE = [
    F('kie_bilge', 5, 0, 'Bilge Yaroslav', 'crown', 1040,
      'Peçenekleri 1036\'da Kiev surları önünde ezen Yaroslav, şehri Konstantinopolis\'e benzetiyor: Altın Kapı, Ayasofya, dört yüz kilise.',
      [E.stab(8), E.gold(120)]),
    F('kie_pravda', 3, 1, 'Russkaya Pravda', 'scroll', 1040,
      'Rus\'un ilk yazılı yasası: Kan davasının yerini para cezası alıyor. Bir sakalın, bir dişin, bir hayatın bedeli belli.',
      [E.tax(0.08), E.stab(6)], ['kie_bilge']),
    F('kie_avrupa', 7, 1, 'Avrupa\'nın Kayınpederi', 'crown', 1043,
      'Kızı Elisaveta Norveç\'e, Anastasia Macaristan\'a, Anna Fransa\'ya gelin gidiyor. Kiev sarayında sürgün prensler dolaşıyor.',
      [X.marry('NOR'), X.marry('HUN'), X.marry('FRA'), E.rel(['NOR', 'HUN', 'FRA', 'POL'], 30), E.envoy()], ['kie_bilge']),
    F('kie_1043', 9, 1, 'Çargrad Seferi', 'ship', 1043,
      '1043: Bir Rus tüccarı Konstantinopolis\'te öldürüldü. Yaroslav\'ın oğlu Vladimir dört yüz gemiyle Boğaz\'a yürüdü; Rum ateşi ve fırtına filoyu yuttu.',
      [E.cb(['BYZ']), E.naval(0.15), E.armies(1, 'Varegler'), E.rel(['BYZ'], -40)], ['kie_bilge'], { notify: { BYZ: 'Kiev prensi dört yüz gemiyle Boğaz\'a doğru yelken açtı!' } }),
    F('kie_ayasofya', 3, 2, 'Kiev Ayasofyası', 'castle', 1045,
      'On üç kubbe, altın mozaikler ve Rus\'un ilk kütüphanesi. Rahipler gece gündüz Yunancadan Slavcaya çeviriyor.',
      [E.research(0.15), E.tech('medrese', 'Medrese ve Katedral Okulları')], ['kie_pravda']),
    F('kie_ilarion', 2, 3, 'Metropolit İlarion', 'scroll', 1051,
      'Tarihî yol: 1051\'de Yaroslav ilk kez bir Rus\'u metropolit yaptı. "Lütuf yasadan üstündür" diyen İlarion, Rus halkını yeni bir seçilmiş millet sayıyor.',
      [E.stab(10), E.missionary(), E.rel(['BYZ'], -15)], ['kie_ayasofya'], { hist: true }),
    F('kie_roma', 4, 3, 'Roma ile Yakınlaşma', 'scroll', 1051,
      'Alternatif tarih: Kızları Katolik krallara verilen Yaroslav, papadan taç istiyor. Batı\'nın kapıları açılıyor, Bizans öfkeli.',
      [E.rel(['PAP', 'HRE', 'POL', 'HUN'], 45), E.rel(['BYZ'], -50), E.trade(0.1)], ['kie_ayasofya'], { alt: true }),
    F('kie_vasiyet', 4, 4, 'Yaroslav\'ın Vasiyeti', 'scroll', 1054,
      'Tarihî yol: 1054. "Ağabeyinizin sözünü benim sözüm gibi dinleyin." Kiev İzyaslav\'a, Çernigov Svyatoslav\'a, Pereyaslavl Vsevolod\'a. Üç kardeş birlikte yönetiyor, şimdilik.',
      [E.reign('I. İzyaslav', { born: 1024, dyn: 'Rurik', sk: { adm: 3, dip: 3, mil: 3 } }), E.mpm(0.12), E.stab(-8), E.forts(3)], null, { reqAny: ['kie_ilarion', 'kie_roma'], hist: true }),
    F('kie_tekprens', 6, 4, 'Tek Miras, Tek Prens', 'crown', 1054,
      'Alternatif tarih: Yaroslav ülkeyi oğullarına bölmüyor. Taht babadan oğula geçecek; kardeşler prens değil, vali olacak.',
      [E.reign('II. Svyatoslav', { born: 1027, dyn: 'Rurik', sk: { adm: 5, dip: 3, mil: 5 } }), E.stab(10), E.tax(0.08), E.rel(['PLT'], -20)], null, { reqAny: ['kie_ilarion', 'kie_roma'], alt: true }),
    F('kie_bozkir', 8, 3, 'Yılan Setleri', 'castle', 1046,
      'Dinyeper boyunca yüzlerce verstlik toprak set ve nöbet kuleleri. Bozkır atlısı burada yavaşlıyor.',
      [E.def(0.1), E.forts(3)], ['kie_avrupa']),
    F('kie_polotsk', 2, 5, 'Büyücü Prens Vseslav', 'dragon', 1067,
      '1067: Kurt kılığında dolaştığı söylenen Polotsklu Vseslav, Novgorod\'un çanlarını söktü. Üç kardeş Nemiga\'nın karlı kıyısında onunla hesaplaştı.',
      [X.forceVassal('PLT'), E.cb(['PLT', 'LIT']), E.atk(0.04)], null, { reqAny: ['kie_vasiyet', 'kie_tekprens'] }),
    F('kie_alta', 7, 5, 'Alta\'dan Sonra', 'axe', 1068,
      '1068: Kumanlar üç kardeşi Alta kıyısında bozdu. Kiev halkı silah istedi; prens vermeyince sarayı bastı.',
      [E.stab(-5), E.mp(15000), E.mpm(0.1), E.org(0.05)], null, { reqAny: ['kie_vasiyet', 'kie_tekprens'] }),
    F('kie_kumanbaris', 6, 6, 'Kuman Gelini', 'scroll', 1094,
      'Tarihî yol: 1094. Svyatopolk, Kuman hanı Tugorkan\'ın kızıyla evlendi. Barış pahalı ama kervanlar yürüyor.',
      [X.steppe(70), E.trade(0.1), E.stab(4)], ['kie_alta'], { hist: true }),
    F('kie_kumansavas', 8, 6, 'Bozkıra Yürü', 'sword', 1080,
      'Alternatif tarih: Beklemek yok. Rus atlıları ilk kez Kumanların yazlık otlaklarına kadar iniyor.',
      [E.cb(['KIP', 'PEC']), E.atk(0.08), E.speed(0.08), E.armies(2, 'Bozkır Ordusu')], ['kie_alta'], { alt: true }),
    F('kie_novgorod', 3, 6, 'Novgorod Ticareti', 'coin', 1070,
      'Kuzeyin kürkü, balı ve balmumu Baltık\'tan Karadeniz\'e akıyor. Novgorodlu tüccarlar huş kabuğuna hesap yazıyor.',
      [E.trade(0.15), E.merchant()], ['kie_polotsk']),
    F('kie_kuzey', 1, 6, 'Kuzey Ormanları', 'banner', 1070,
      'Yerleşimciler Volga\'nın yukarısına, Vyatiçi ormanlarına ilerliyor. Haraçtan vergiye, kulübeden kente.',
      [E.mpm(0.1), E.cb(['FIN', 'VOL', 'LIT']), E.tech('kafile', 'Yerleşimci Kafileleri')], ['kie_polotsk']),
    F('kie_lyubec', 4, 7, 'Lyubeç Kurultayı', 'scroll', 1097,
      'Tarihî yol: 1097. "Neden Rus toprağını kendimiz yok ediyoruz? Herkes atasının toprağını tutsun." Haçı öptüler; bir hafta sonra bir prensin gözleri oyuldu.',
      [E.stab(6), E.def(0.08), X.loyalAll(20, 'Lyubeç yemini')], null, { reqAny: ['kie_novgorod', 'kie_kumanbaris', 'kie_kumansavas'], hist: true }),
    F('kie_otokrat', 6, 7, 'Bütün Rus\'un Otokratı', 'crown', 1097,
      'Alternatif tarih: Prensler toplanmıyor, prensler itaat ediyor. Kiev\'in elçisi Bizans\'tan mor kaftan ve çift başlı kartal getiriyor.',
      [E.tax(0.12), E.cap(2000), E.stab(-6), E.rel(['BYZ'], 20)], null, { reqAny: ['kie_novgorod', 'kie_kumanbaris', 'kie_kumansavas'], alt: true }),
    F('kie_salnitsa', 7, 8, 'Salnitsa', 'helm', 1111,
      '27 Mart 1111: Rahipler ilahi söyleyerek ordunun önünde yürüdü. Monomakh Don kıyısında Kumanları ezdi; haberi "Roma\'ya kadar" ulaştı.',
      [E.atk(0.08), E.cb(['KIP']), E.stab(6), X.weaken('KIP', 20)], null, { reqAny: ['kie_lyubec', 'kie_otokrat'] }),
    F('kie_monomakh', 5, 9, 'Vladimir Monomakh', 'crown', 1113,
      '1113: Kiev ayaklandı, tefeciler yağmalandı. Halk altmış yaşındaki Monomakh\'ı çağırdı. Faizi sınırladı, oğullarına bir öğüt kitabı yazdı ve Rus\'u son kez birleştirdi.',
      [E.reign('Vladimir Monomakh', { born: 1053, dyn: 'Rurik', sk: { adm: 6, dip: 5, mil: 6 } }), E.stab(15), E.calm(null, 'Bütün Rus'), E.cap(1500)], null, { reqAny: ['kie_lyubec', 'kie_otokrat'] }),
    F('kie_ucuncu', 5, 10, 'Monomakh Şapkası', 'dragon', 1116,
      'Tuna\'ya inen Rus orduları, Bizans\'tan gelen altın işlemeli taç: Kuzeyin prensi artık bir imparatorla eşit konuşuyor.',
      [E.cb(['BYZ', 'BUL', 'HUN']), E.armies(3, 'Büyük Drujina'), E.trade(0.1)], ['kie_monomakh']),
  ];
  mutex(KIE, ['kie_ilarion', 'kie_roma']);
  mutex(KIE, ['kie_vasiyet', 'kie_tekprens']);
  mutex(KIE, ['kie_kumanbaris', 'kie_kumansavas']);
  mutex(KIE, ['kie_lyubec', 'kie_otokrat']);

  // ================================================================ SONG
  const SNG = [
    F('sng_renzong', 5, 0, 'Renzong\'un Çağı', 'crown', 1040,
      'Yüz milyon tebaa, dünyanın en büyük kenti Kaifeng, kâğıt para ve basılı kitap. Ama kuzeyde Liao, batıda kendini imparator ilan eden Tangut Li Yuanhao var.',
      [E.gold(200), E.stab(5)]),
    F('sng_xia', 2, 1, 'Batı Xia Savaşı', 'sword', 1040,
      '1040: Sanchuankou\'da Song ordusu pusuya düştü. Fan Zhongyan ve Han Qi batı sınırına koşuyor: açık savaş değil, kale kale ilerlemek gerek.',
      [E.cb(['XIA']), E.def(0.08), E.forts(3)], ['sng_renzong']),
    F('sng_qingli', 5, 1, 'Qingli Reformları', 'scroll', 1043,
      '1043: Fan Zhongyan on maddelik bir program sundu: liyakat, dürüst sınav, daha az memur. "Dünyanın derdiyle herkesten önce dertlen."',
      [E.tax(0.06), E.research(0.06), E.stab(-3)], ['sng_renzong']),
    F('sng_matbaa', 8, 1, 'Bi Sheng\'in Harfleri', 'scroll', 1041,
      '1041-48 arasında halktan biri, Bi Sheng, pişmiş kilden oynar harfler yaptı. Gutenberg\'den dört yüz yıl önce.',
      [E.research(0.15), E.tech('kagit', 'Kâğıt')], ['sng_renzong']),
    F('sng_wujing', 3, 2, 'Wujing Zongyao', 'helm', 1044,
      '1044: Saray için hazırlanan askerlik ansiklopedisi. İçinde dünyanın ilk yazılı barut tarifi var.',
      [E.siege(0.12), E.tech('talimname', 'Askerî Talimname'), E.atk(0.04)], ['sng_xia']),
    F('sng_haraclibaris', 1, 2, 'Pahalı Barış', 'coin', 1044,
      '1044: Her yıl ipek, gümüş ve çay karşılığında Yuanhao kendini Song\'un "tebaası" sayacak. Savaştan ucuz, gururdan pahalı.',
      [E.gold(-150), E.rel(['XIA', 'LIA'], 60), E.trade(0.1)], ['sng_xia']),
    F('sng_jiaozi', 8, 2, 'Jiaozi: Kâğıt Para', 'coin', 1045,
      'Siçuan\'ın demir sikkeleri çok ağır. Tüccarların kâğıt senetlerini artık devlet basıyor.',
      [E.trade(0.12), E.tech('senet', 'Senet ve Havale')], ['sng_matbaa']),
    F('sng_quanzhou', 10, 2, 'Quanzhou Limanı', 'ship', 1050,
      'Bölmeli gövdeli cönkler Seylan\'a, Basra\'ya gidiyor. Limanda Arap tüccarların kendi mahallesi, kendi camisi var.',
      [E.naval(0.12), E.merchant(), X.civ(['Quanzhou', 'Guangzhou', 'Mingzhou'], 1)], ['sng_matbaa']),
    F('sng_nong', 5, 2, 'Güneyde Nong Zhigao', 'axe', 1052,
      '1052: Zhuang önderi Nong Zhigao Guangzhou\'yu kuşattı. Yüzü dövmeli general Di Qing, Kunlun geçidini bir gecede aşıp onu bozdu.',
      [E.calm(null, 'Bütün imparatorluk'), E.org(0.06)], ['sng_qingli']),
    F('sng_shenzong', 5, 3, 'Genç İmparator Shenzong', 'crown', 1067,
      '1067: On dokuz yaşındaki Shenzong bir soruyla tahta çıktı: Bu kadar zenginken neden bu kadar güçsüzüz?',
      [E.reign('Shenzong', { born: 1048, dyn: 'Zhao', sk: { adm: 5, dip: 3, mil: 4 } }), E.gold(200)], ['sng_nong']),
    F('sng_yeniyasa', 4, 4, 'Wang Anshi\'nin Yeni Yasaları', 'scroll', 1069,
      'Tarihî yol: Köylüye devlet kredisi, angarya yerine vergi, her on haneden bir milis. Zengin toprak sahipleri küplere biniyor.',
      [E.tax(0.15), E.mpm(0.15), E.stab(-8)], ['sng_shenzong'], { hist: true }),
    F('sng_simaguang', 6, 4, 'Sima Guang\'ın Öğüdü', 'shield', 1069,
      'Alternatif tarih: "Dünyanın serveti sabittir; devletin aldığı halktan eksilir." İmparator tarihçiyi dinliyor: az vergi, az savaş, çok huzur.',
      [E.stab(18), E.trade(0.12), E.research(0.08)], ['sng_shenzong'], { alt: true }),
    F('sng_daiviet', 7, 5, 'Güney Seferi', 'spear', 1075,
      '1075: Lý Thường Kiệt Yongzhou\'yu yakıp yıktı. Song\'un karşı seferi Như Nguyệt ırmağında durdu; sıtma, oktan çok adam öldürdü.',
      [E.cb(['DAI', 'DAL', 'CHM']), E.armies(2, 'Güney Ordusu')], null, { reqAny: ['sng_yeniyasa', 'sng_simaguang'] }),
    F('sng_besyol', 3, 5, 'Beş Koldan Xia\'ya', 'sword', 1081,
      '1081: Beş ordu aynı anda Tangut topraklarına girdi. Tarihte Lingzhou önünde açılan setler orduyu boğdu. Bu kez ikmal hazır mı?',
      [E.cb(['XIA']), E.atk(0.08), E.armies(3, 'Batı Seferi Ordusu')], null, { reqAny: ['sng_yeniyasa', 'sng_simaguang'] }),
    F('sng_mengxi', 9, 4, 'Mengxi Söyleşileri', 'scroll', 1088,
      '1088: Shen Kuo pusulanın gerçek kuzeyden saptığını, dağların denizden doğduğunu yazdı. Su Song aynı yıl on iki metrelik su saatini kurdu.',
      [E.research(0.12), E.tech('pusula', 'Pusula')], ['sng_jiaozi']),
    F('sng_yuanyou', 5, 6, 'Yuanyou Dönüşü', 'crown', 1085,
      '1085: Shenzong öldü, dokuz yaşındaki Zhezong adına büyükanne Gao yönetiyor. Yeni Yasalar bir bir kaldırılıyor; sekiz yıl sonra bir bir geri gelecek.',
      [E.reign('Zhezong', { born: 1077, dyn: 'Zhao', sk: { adm: 3, dip: 3, mil: 3 } }), E.stab(5)], null, { reqAny: ['sng_daiviet', 'sng_besyol'] }),
    F('sng_huizong', 5, 7, 'Ressam İmparator', 'crown', 1100,
      '1100: Huizong tahta çıktı. Kuşları, taşları ve kendi el yazısıyla ünlü; danışmanı Cai Jing hazineyi bahçelere harcıyor.',
      [E.reign('Huizong', { born: 1082, dyn: 'Zhao', sk: { adm: 2, dip: 4, mil: 1 } }), E.research(0.1), E.gold(-150), E.stab(4)], ['sng_yuanyou']),
    F('sng_denizittifaki', 4, 8, 'Denizdeki Antlaşma', 'ship', 1115,
      'Tarihî yol: Elçiler gizlice denizi aşıp Curçenlerle anlaştı: Liao\'yu birlikte yıkacağız, on altı vilayet bizim olacak. Kaplanla kurda karşı.',
      [E.cb(['LIA']), E.rel(['JUR'], 80), E.rel(['LIA'], -80), E.armies(3, 'Kuzey Seferi Ordusu')], ['sng_huizong'], { hist: true, notify: { LIA: 'Song elçileri denizi aşıp Curçenlerle bize karşı anlaştı!' } }),
    F('sng_liaodostluk', 6, 8, 'Eski Düşman, Yeni Set', 'shield', 1115,
      'Alternatif tarih: Yüz yıllık Chanyuan barışı bozulmasın. Liao yıkılırsa sıradaki biziz. Kitan atlısı ve Song kalesi yan yana.',
      [X.ally('LIA'), E.rel(['LIA'], 80), E.def(0.15), E.cb(['JUR']), E.forts(5)], ['sng_huizong'], { alt: true, notify: { LIA: 'Song imparatoru Curçenlere karşı bizimle omuz omuza duracağını bildirdi.' } }),
    F('sng_barut', 3, 7, 'Barut Atölyeleri', 'dragon', 1090,
      'Kaifeng cephaneliğinde "zehirli duman topları" ve "yıldırım bombaları" dolduruluyor.',
      [E.siege(0.15), E.def(0.06), E.tech('ates_mizragi', 'Ateş Mızrağı')], ['sng_besyol']),
    F('sng_onalti', 4, 9, 'On Altı Vilayet', 'banner', 1118,
      '938\'de kaybedilen Yanjing ve on altı vilayet: her Song imparatorunun rüyası. Çin Seddi\'nin güneyi yeniden tek elde.',
      [E.cb(['LIA', 'JUR', 'XIA']), E.atk(0.1), E.cap(2500)], ['sng_denizittifaki']),
    F('sng_okyanus', 8, 7, 'Büyük Filo', 'ship', 1105,
      'Pusula, bölmeli gövde, dümen: hepsi elimizde. Güney denizlerinin haritası çiziliyor.',
      [E.naval(0.15), E.trade(0.15), E.tech('acik_deniz', 'Açık Deniz Seyri')], ['sng_mengxi']),
  ];
  mutex(SNG, ['sng_yeniyasa', 'sng_simaguang']);
  mutex(SNG, ['sng_denizittifaki', 'sng_liaodostluk']);

  G.FOCUS_TREES.FRA = finish(FRA);
  G.FOCUS_TREES.NMD = finish(NMD);
  G.FOCUS_TREES.KIE = finish(KIE);
  G.FOCUS_TREES.SNG = finish(SNG);
  G.SPECIAL_TAGS.push('FRA', 'NMD', 'KIE', 'SNG');

  // İngiltere'nin ağacındaki Norman istilası, Normandiya'yı oyuncu yönetiyorsa kendiliğinden başlamaz
  const inv = G.FOCUS_TREES.ENG.filter(f => /Normandiya Dükü William İngiltere/.test(f.effectText));
  for (const f of inv) {
    const old = f.effect;
    f.effect = n => {
      if (G.S.player !== 'NMD') return old(n);
      N('NMD').claims.add('ENG');
      G.ui.showEvent('İngiltere Tahtı Boşaldı', 'Edward öldü ve Harold Godwinson taç giydi. Söz verilen taht çalındı! Savaş gerekçemiz var; "Hastings" odağı ordularımızı Manş\'ın ötesine taşır.', [{ text: 'Gemileri hazırlayın' }]);
    };
  }

  // ================================================================ ulus profilleri
  Object.assign(G.PROFILES, {
    FRA: {
      title: 'Fransa Krallığı', kind: 'Majör krallık · Krallık', difficulty: 'Orta',
      ruler: { name: 'I. Henri', born: 1008, sk: { adm: 3, dip: 3, mil: 3 },
        traits: [['Kutsal yağ', 'Reims\'te taç giyen tek kral; dükler ona el kaldırmaya çekinir'], ['Boş hazine', 'Kendi toprağı Paris ile Orléans arası'], ['Bekâr kral', 'Gelini Kiev\'den gelecek']] },
      heir: null, capital: 'Paris',
      history: ['987\'de Hugues Capet seçimle tahta çıktı; Karolenj hanedanı sona erdi. O günden beri kral, dükler arasında yalnızca birinci.',
        'I. Henri 1031\'de tahta annesinin ve kardeşinin isyanını bastırarak oturdu; yardım eden Normandiya düküydü.',
        'Şimdi o dükün oğlu, on iki yaşındaki William, krallığın hem en değerli vasalı hem en büyük sorunu olmaya aday.',
        'Tarihte Capetler iki yüz yılda bir avuç kaleden Avrupa\'nın en güçlü krallığını kuracak. Siz bunu seksen yılda yapabilir misiniz?'],
      goals: [['1047', 'Val-ès-Dunes: genç dükü kurtarmak'], ['1051', 'Kievli Anna ile evlilik'], ['1060', 'I. Philippe'], ['1066', 'Bir vasal İngiltere kralı oluyor'], ['1095', 'Clermont\'da haçlı çağrısı'], ['1108', 'Şişman Louis ve baronların sonu']],
      paths: ['Büyük vasallar mı, tek efendili krallık mı?', 'Normandiya\'yı ezmek mi, uzlaşmak mı?', 'Haçlı Fransa mı, kralın kilisesi mi?'],
      rivals: ['ENG', 'HRE'], friends: ['KIE', 'PAP'],
    },
    NMD: {
      title: 'Normandiya Dükalığı', kind: 'Minör krallık · Fransa\'nın vasalı', difficulty: 'Zor', regency: 4,
      ruler: { name: 'Piç William', born: 1028, sk: { adm: 5, dip: 3, mil: 6 },
        traits: [['Gayrimeşru', 'Tabakçı kızının oğlu; baronlar onu küçümsüyor'], ['Demir irade', 'Çocukluğu suikastlardan kaçarak geçti'], ['Geleceğin fatihi', 'Tarihte 1066\'da İngiltere tahtına oturacak']] },
      heir: null, capital: 'Rouen',
      history: ['911\'de Viking reisi Rollo, Fransa kralından Seine\'in ağzını aldı. Yüz yılda torunları Fransızca konuşan, at üstünde savaşan Hristiyan düklere dönüştü.',
        'Dük Robert 1035\'te Kudüs yolunda öldü. Geriye yedi yaşında gayrimeşru bir oğul kaldı: William.',
        'Beş yıldır dükalık kan içinde: koruyucular öldürülüyor, baronlar izinsiz kaleler dikiyor. Çocuk dük hayatta kalırsa kuzeyin haritası değişecek.',
        'Yalnızca birkaç ilden ibaretsiniz ve Fransa kralına bağlısınız. Vasallar sayfasındaki bağımsızlık yolu ya da odak ağacınız sizi özgürlüğe götürür.'],
      goals: [['1047', 'Val-ès-Dunes: gerçek dük olmak'], ['1057', 'Varaville: kraldan kopuş'], ['1063', 'Maine\'in fethi'], ['1066', 'Hastings'], ['1086', 'Domesday Kitabı'], ['1106', 'Tinchebray']],
      paths: ['Krala başkaldırmak mı, sağ kolu olmak mı?', 'İngiltere tacı mı, Sicilya\'nın altını mı?'],
      rivals: ['ENG', 'FRA'], friends: ['NRM', 'PAP'],
    },
    KIE: {
      title: 'Kiev Rus\'u', kind: 'Majör krallık · Büyük Prenslik', difficulty: 'Kolay',
      ruler: { name: 'Bilge Yaroslav', born: 978, sk: { adm: 6, dip: 6, mil: 4 },
        traits: [['Bilge', 'Kitap kurdu, yasa koyucu, şehir kurucu'], ['Avrupa\'nın kayınpederi', 'Çocukları yarım düzine saraya dağılacak'], ['Topal', 'Eski bir savaş yarası; kılıcı oğulları taşıyor']] },
      heir: { name: 'I. İzyaslav', born: 1024, sk: { adm: 3, dip: 3, mil: 3 }, note: 'Üç kardeşin en büyüğü. Kiev halkı onu iki kez kovacak, o iki kez geri dönecek.' },
      capital: 'Kiev',
      history: ['Vareg reisi Rurik\'in torunları, Baltık\'tan Karadeniz\'e uzanan nehir yolunu tek elde topladı. 988\'de Vladimir Dinyeper\'de vaftiz oldu.',
        'Yaroslav kardeşleriyle on yıl savaştı; 1036\'da Peçenekleri Kiev önünde ezip tek hükümdar kaldı.',
        'Ülke Avrupa\'nın en genişi, ama bozkırdan yeni bir güç geliyor: Kumanlar. Ve büyük prensin altı oğlu var.',
        'Tarihte Rus, Yaroslav\'ın ölümünden sonra prensliklere bölünecek. Bunu önlemek sizin elinizde.'],
      goals: [['1043', 'Konstantinopolis\'e son sefer'], ['1051', 'İlk Rus metropolit'], ['1054', 'Yaroslav\'ın vasiyeti'], ['1068', 'Alta bozgunu ve Kiev ayaklanması'], ['1097', 'Lyubeç kurultayı'], ['1113', 'Vladimir Monomakh']],
      paths: ['Kendi metropolitimiz mi, Roma\'nın tacı mı?', 'Üç kardeş mi, tek prens mi?', 'Kumanlarla evlilik mi, bozkır seferi mi?', 'Prensler kurultayı mı, otokrasi mi?'],
      rivals: ['KIP', 'POL', 'BYZ'], friends: ['FRA', 'HUN', 'NOR'],
    },
    SNG: {
      title: 'Song Hanedanı', kind: 'Majör krallık · İmparatorluk', difficulty: 'Orta',
      ruler: { name: 'Renzong', born: 1010, sk: { adm: 4, dip: 5, mil: 2 },
        traits: [['Merhametli', 'Öldüğünde düşman Liao imparatoru bile ağlayacak'], ['Bilginlerin imparatoru', 'Çin tarihinin en parlak kadrosu onun sarayında'], ['Varissiz', 'Bütün oğulları küçük yaşta öldü']] },
      heir: { name: 'Yingzong', born: 1032, sk: { adm: 3, dip: 2, mil: 2 }, note: 'İmparatorun kuzeninin oğlu; saraya evlatlık alındı.' },
      capital: 'Kaifeng',
      history: ['960\'ta general Zhao Kuangyin elli yıllık parçalanmayı bitirdi. Askerler bir daha darbe yapamasın diye orduyu sivillerin emrine verdi.',
        '1005\'te Chanyuan barışı: Kuzeydeki Liao\'ya her yıl gümüş ve ipek. Barış sürdü, hazine doldu, ordu paslandı.',
        '1038\'de Tangut hükümdarı Li Yuanhao kendini imparator ilan etti. Batı sınırı yanıyor.',
        'Dünyanın en zengin, en kalabalık, en bilgili devletisiniz. Barut, matbaa, pusula ve kâğıt para sizde. Tek eksik: kazanan bir ordu.'],
      goals: [['1044', 'Xia ile barış'], ['1048', 'Oynar harfli matbaa'], ['1069', 'Wang Anshi\'nin Yeni Yasaları'], ['1081', 'Beş koldan Xia seferi'], ['1088', 'Su Song\'un saati, Mengxi Söyleşileri'], ['1115', 'Curçenlerin yükselişi']],
      paths: ['Yeni Yasalar mı, Sima Guang mı?', 'Curçenlerle ittifak mı, Liao ile omuz omuza mı?'],
      rivals: ['XIA', 'LIA', 'DAI'], friends: ['GOR'],
    },
  });
})();
