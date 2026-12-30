// "Aral Kuzeyi 2" gibi yalnızca yön ekiyle türetilmiş il adlarının yerine gerçek yer, nehir ve bölge adları.
// (js/data/world.js üretilen dosya olduğu için adlar yüklenirken burada değiştirilir.)
'use strict';

(function () {
  const T = `
653:Irgız|2340:Büyük Üzen|2341:Oyıl|2383:Yergeni|2386:Narın Kum|2389:Temir|2391:Şalkar|2425:Eltonsuyu|2452:Kalaus|2453:Ahtuba|2479:Kuma|2482:Üstyurt|2484:Küçük Aral|2485:Karsakpay|2486:Karakum Bozkırı|2487:Çiyeli|2488:Karatav|2518:Mangıstav|2519:Beyneu|2523:Kızılkum|2555:Uçkuduk
996:Mandal Gobi|2441:Hentey|2505:Arvayheer
1008:Barguzin|2177:Angara|2179:Severobaykal|2221:Kuta|2222:Kaçug|2224:Vitim|2267:Uda|2272:Bount|2274:Çita|2312:Oka|2313:İrkut|2314:Uda Vadisi|2358:Hilok|2405:Mörön|2407:Orhon Ağzı
1525:Langanes|1594:Snæfellsnes|1664:Mýrdalur
1526:Rana|1596:Vefsn|1666:Snåsa|1735:Ångermanland|1804:Dovre|1870:Sogn
1600:Kainuu|1601:Kuusamo|1671:Oulujärvi|1738:Pielinen|1740:Suojärvi|1668:Västerbotten|1736:Ostrobotniya|1872:Päijänne
1743:Kargopol|1808:Onega|1811:Moşa|1874:Vaga|1935:Tihvin|1936:Kubena|1938:Ustyug|1995:Şelon|1998:Suhona|2051:Bejetsk|2052:Uglich|2054:Galiç Merya|2104:Velikiye Luki|2105:Voloko Lamskiy|2195:Bryansk|2196:Kolomna|2241:Mstislavl|2246:Voronej|2291:Yelets|2334:Belgorod Bozkırı|2335:Oskol|2336:Tihaya Sosna|2381:Hopyor
1940:Vetluga|1942:Çeptsa|1943:Çerdın|2000:Unja|2001:Vyatka|2003:Glazov|2004:Kama Başı|2056:Yoşkar|2057:Urjum|2058:Malmıj|2060:Çusovaya|2107:Mokşa|2108:Arça|2110:Burayevo|2154:Alabuga|2155:Ufa|2198:Zey|2199:Miyas|2249:Sızran|2250:Buguruslan|2252:Orenburg Bozkırı|2292:Tsna|2293:Hopyor Başı|2294:Volsk|2338:Medveditsa
2119:Tara|2159:İset|2160:Kurgan|2162:Kızılyar|2163:İşim Ovası|2164:Barabin|2165:Çanı Gölü|2166:Karasuk|2202:Presnogor|2203:Ubagan|2205:Burabay|2207:Pavlodar|2209:Burla|2211:Obi Başı|2255:Ayat|2257:Atbasar|2301:Kostanay|2302:Derjavin|2304:Seleti|2307:Teletsk|2346:Arganatı|2350:Çağan|2393:Nura|2394:Şiderti|2395:Bayanavul|2396:Abralı|2398:Narım|2399:Markaköl|2429:Torgay Çölü|2431:Kengir|2434:Ayagöz|2436:Tarbagatay|2459:Karsak|2461:Ağadır|2462:Şet|2489:Betpakdala|2491:Saryesik|2495:Sauyr
2170:Mariinsk|2171:Çulım|2172:Açinsk|2173:Yenisey Boyu|2174:Tayşet|2175:Çuna|2214:Kuznetsk|2215:Tuba|2216:Mana|2217:Biryusa|2263:Tom|2310:Tojin|2352:Çuy|2353:Möngün
2194:Slonim
2275:Onon|2315:Aga|2316:Borzya|2361:Uldza|2409:Kerulen Başı|2410:Baldjuna|2472:Halhin Gol|2473:Arşan
2277:Argun|2278:Şilka|2318:Gen|2319:Kuduer|2364:Haylar|2412:Yakeshi|2442:Choybalsan|2471:Matad|2474:Taonan|2508:Erenhot|2511:Bairin|2542:Sonid|2543:Abag|2544:Aohan|2571:Duolun|2596:Gubeikou
2320:Nen|2369:Aygun|2416:Zeya Ağzı|2445:Beian|2446:Yiçun|2448:Bikin|2449:Horskiy|2475:Suihua|2476:Tieli|2477:Sanjiang|2478:İman|2514:Mişan|2547:Olga
2354:Achit Nuur|2401:Bayan Ölgiy|2438:Zavhan|2439:Uliastay|2499:Altay Gobi|2502:Bayanhongor
2379:Samara Suyu|2380:Lugan|2423:Balta|2424:İnhul|2451:Kalmius
2463:Lepsi|2464:Dzungar Kapısı|2492:Karatal|2493:Koksu|2525:Çu|2527:Taldıkorgan|2528:İli|2529:Kuldja|2581:Nurata|2582:Cizak|2583:Narın|2603:Alay|2615:Pamir|2631:Karakurum|2632:Keriya|2633:Niya|2647:Aksay Çin
2480:Kızlar|2483:Aybuğur|2521:Hocaeli|2522:Kerder|2551:Sarıkamış|2552:Ürgenç Çölü|2553:Tamdı
2497:Karamay|2498:Burultokay|2500:Barköl|2533:İyvü|2584:Kuça Yolu|2586:Lop Nor|2589:Şazhou Yolu
2563:Ejin|2591:Jiayu|2594:Yin Dağları|2612:Alaşan|2626:Zhongwei
2579:Balkan|2599:Etrek|2627:Câcerm|2628:Tecen|2645:Câm
2629:Şibirgan|2666:Kûhistan|2689:Farah|2690:Uruzgan|2692:Bannu|2722:Hâmûn|2723:Zâbül|2724:Kurram|2753:Germsir|2754:Çagay|2756:Sibi|2795:Hâş|2833:Pencgûr|2870:Gvâdar
2640:Tsaydam|2677:Golok|2644:Bistam|2646:Nubra|2693:Rudok|2759:Mustang|2801:Seti
2659:Guyuan|2660:Qingzhou Tepeleri|2661:Luzhou|2679:Huaiyin|2705:Junzhou|2707:Caizhou|2765:Garzê|2766:Shizhou|2804:Sizhou|2805:Lizhou|2841:Zunyi|2874:Hongshui|2875:Tingzhou|2876:Pingtan
2680:Mişriyye|2708:Tafilelt Vahaları|2709:Saura|2682:Mzab|2710:Vargla|2711:Suf
2697:Namtso|2702:Yushu|2727:Lhatse|2728:Şentsa|2729:Sog|2730:Çamdo|2731:Batang|2762:Powo
2714:Cebel Nefûse|2741:Cufra|2716:Matruh|2744:Celu|2745:Kufra Yolu|2786:Ferâfre|2789:Teymâ|2827:Ulâ|2866:Berenis|2867:Hâil|2868:Kasîm|2903:Dafîna|2979:Sevâkin
2721:Yâsûc|2725:Dolpa|2738:Tidikelt|2739:Ghat|2778:Murzuk Yolu|2755:Kelat|2799:Bahavalpur|2834:Hâran|2757:Sirsa
2768:Vâdî Nûn|2808:Sâkiye|2992:Tagant|2993:Adrar|3024:Assaba|3051:Hodh
2831:Dehnâ|2869:Sudeyr|2838:Naga Tepeleri|2840:Nujiang|2911:Lincang|2912:Yuanjiang|2952:Kengtung|2953:Muang Sing|2871:Barmer|2909:Tripura|2951:Çin Tepeleri
2966:Djado|3003:Fachi|3004:Tibesti Eteği|3033:Agadem|3086:Mandara|3116:Bornu|3141:Adamava
2975:Kerma|2976:Abri|3042:Bayuda|2988:Chiang Rai|3022:Mae Hong Son|3013:Vâdî Devâsir|3046:Şerure|3071:Şebve|3018:Müşkas|3154:Sokotra
3027:Ansongo|3135:Dagomba|3136:Borgu|3044:Barka|3070:Atbara|3095:Gedaref|3125:Kordofan|3072:Dawei
3074:Gambiya|3100:Kazamans|3101:Kaabu|3131:Bambuk
3096:Dahlak|3163:Harar|3164:Berbera|3168:Ogaden|3169:Haud|3149:Gojjam|3150:Danakil
3180:Deli|3188:Rokan|3201:Kotawaringin|3228:Lombok
2119:Tobol Ağzı|2523:Mınbulak|2661:Shangdang|2805:Chenzhou|3044:Suakin Ardı|3141:Logone|3168:Şebelle
1523:Vestfirðir|1524:Tjörnes|1665:Vatnajökull|1528:Salten|1595:Brønnøy|1597:Lofoten|1598:Ofoten|1667:Fjällsjö|1803:Romsdal|1805:Orkdal|1871:Østerdalen|1933:Telemark|1669:Umeå Kıyısı|1670:Kemi|1672:Repola|1673:Uhtua|1737:Kalajoki|1739:Lieksa|1741:Zaonejye|1807:Petroy|1806:Keuruu|1934:Kymi
1809:Vodla|1810:Kenozero|1812:Velsk|1813:Şenkursk|1873:Vıtegra|1875:Haritonovo|1876:Totma|1877:Yug|1937:Solvıçe|1994:Luga|1996:Borovichi|1997:Ustyujna|2053:Kostroma|2106:Gorohovets|2240:Volkovısk|2242:Starodub|2243:Sevsk|2244:Pronsk|2245:Zaraysk|2247:Şatsk|2331:Ovruç|2332:Korosten|2333:Vorskla|2376:Belgorod Kievskiy|2377:Porosye
1999:Makaryev|2002:İj|2005:Solikamsk|2055:Kerjenets|2059:Kungur|2061:Sılva|2109:Mamadış|2111:Krasnoufimsk|2112:Üfaley|2152:Alatır|2153:Çistay|2156:Say|2157:Çelebi|2197:Simbir|2248:Karsun|2251:Dim|2253:Beloretsk|2295:Hvalınsk|2337:Balaşov|2339:Yeruslan
2130:Boguçanı|2169:Kemer|2212:Salair|2213:Kondoma|2218:Nijneudinsk|2219:Zima|2264:Şorya|2265:Kızır|2266:Hamsara|2308:Ulagan|2309:Turan Tuva|2355:Tes|2356:Erzin
2158:Tura|2161:Yalutor|2167:Berdsk|2168:Suzun|2200:Miyas Ağzı|2201:Troytsk|2204:Petuhovo|2206:Ulutav Eteği|2208:Kupino|2210:Kamen|2256:Sarıköl|2258:Akköl|2259:İrtiş Ovası|2260:Yamış Gölü|2261:Barnaul|2262:Biya|2300:Jetikara|2303:Esil|2305:Semey Ormanları|2306:Aley|2344:Karabutak|2345:Naurzum|2347:Ereymentau|2348:Ölenti|2349:Çingiztau|2351:Çulışman|2392:Arkalık|2397:Çar|2430:Jezdi|2432:Atasu|2433:Tokrau|2435:Kalbı|2437:Kökpekti|2460:Janaarka|2465:Çuguçak|2490:Mointı
2180:Bauntov|2220:Tulun|2223:Olhon|2225:Muya|2268:Alzamay|2269:Balagan|2270:Kudin|2271:Kabansk|2273:Romanov|2311:Darhat|2357:Bulgan|2359:Krasnıy Çikoy|2404:Tesiyn|2406:Tarbagatay Moğol|2408:Yöröö
2254:Magnit|2296:Tok|2297:Sakmara|2298:Uy|2299:Bredi|2342:İlek|2343:Orsk|2382:İlovlya|2384:Elton|2385:Aralsor|2387:Kalmıkkova|2388:Uil|2390:Mugoçar|2426:Ganyuşkino|2427:Kosçagıl|2428:Bayganin|2454:Donıztau|2455:Çagray|2456:Barsakelmes|2457:Arıskum|2458:Kızılorda Bozkırı|2481:Buzaçı|2524:Suzak|2550:Karınjarık|2556:Çardara|2276:Aginsk|2360:Tsagaan Ovoo
2279:Yilehuli|2317:Priargunsk|2362:Manzhouli|2363:Mergel|2365:Oroçen|2411:Hulun Nor|2443:Zhalantun|2507:Sühbaatar|2509:Ujimqin|2510:Balin Dağları|2512:Jarud|2513:Horçin|2545:Tongliao|2569:Siziwang|2570:Zhenglan|2572:Ongniud|2573:Naiman|2574:Yiwulü|2595:Damao|2597:Huifa
2366:Jagdaqi|2367:Huma|2370:Bureya|2372:Komsomol|2373:Gorin|2413:Ganhe|2414:Nenjiang|2415:Wudalianchi|2417:Arhara|2418:Birobican|2419:Nanay|2420:Hungari|2444:Keşan|2447:Fuyuan|2515:Hanka|2516:Terney|2546:Jilin|2575:Suyfun|2598:Tonghua|2378:İngulets|2422:Bugeac
2400:Ukok|2402:Hyargas|2403:Telmen|2466:Bulgan Gol|2467:Baytag|2468:Şarga|2501:Biger|2503:Arts Bogd|2440:Erdenet|2469:Övörhangay|2470:Töv|2504:Bogd|2506:Deren|2539:Dornogobi
2494:Borotala|2526:Merke|2557:Talas|2604:Maralbaşı|2614:Karategin|2616:Yengisar|2496:Manas|2530:Kuytun|2531:Jimsar|2532:Mori|2558:Bay|2559:Bugur|2585:Korla|2587:Hami Çölü|2605:Şayar|2517:Kabarda|2520:Kongrat|2580:Derveze|2602:Dargan
2562:Badain|2588:Xingxingxia|2590:Yumen|2611:Minle|2613:Jilantay|2623:Yang Geçidi|2624:Subei|2625:Qilian|2642:Yanchi|2630:Yasin|2641:Huizhou|2657:Balong|2658:Tongde|2703:Dzaçuka
2643:Avrâs|2663:Laguat|2683:Tuggurt|2684:Vâdî Rîg|2662:Yizhou|2678:Dengzhou|2704:Bazhou|2706:Tangzhou|2732:Maozhou|2767:Lizhou (Hunan)|2842:Shaowu|2914:Liuzhou|2681:Ayn Sefra|2733:Tata|2734:Tabalbala|2735:Tuat
2685:Rutbe|2686:Tabas|2832:Câsk|2688:Nehbandân|2691:Tank|2752:Nîmrûz|2796:Kalât|2694:Ngari|2695:Kailaş|2699:Amdo Bozkırı|2700:Baqên|2726:Dangra|2761:Tingri|2764:Markam
2712:Nefta|2713:Nâlût|2742:Hûn|2715:Derne|2717:Alameyn|2743:Sidre|2746:Vâdî Natrûn|2747:Maân|2785:Kufra|2787:Bahariyye|2788:Vâhât|2828:Cebel Şammar|2865:Dahla|2941:Râbiğ|3011:Tokar|2740:Şâti|2777:İllizi|2780:Sebha|2820:Vâv|2856:Tassili|2857:Katrûn
2758:Mathura|2760:Lo Manthang|2763:Zayul|2802:Subansiri|2839:Patkai|2794:Hafer|2829:Kasîm Çölü|2830:Zülfî|2904:Aflâc|2905:Harac|2906:Yebrîn|2907:Katar|2797:Mastung|2798:Kaçhi|2835:Lasbela|2836:Amarkot
2803:Zhongdian|2873:Zhanyi|2913:Luoping|2807:Tarfaya|2917:Zemmur|2991:Akcuct|2994:Tişit|2837:Phalodi|2872:Çindvin|2910:Kalay|2949:Vehîbe Kumları|3019:Cezîr|3020:Hallâniyat|3047:Remletü's-Sebateyn|3097:Mukallâ|2950:Tamralipta
2961:Kidal|2998:Menaka|3054:Hombori|3055:İn Gall|3080:Bandiagara|3108:Yatenga|3134:Bobo|2977:Nubya Çölü|3043:Butana|2989:Hưng Hóa|2990:Trarza|3023:Brakna|3050:Bakel|3075:Bundu|3102:Kedugu|3103:Khasso|3130:Futa Calon|3132:Mande|3133:Bure
3021:Chanda|3034:Termit|3062:Bahr el-Gazel|3115:Gombe|3117:Bagirmi|3140:Bauçi|3142:Sarh|3159:Guéra|3045:Hedarib|3126:Fazogli|3147:Bahr el-Arab|3098:Kanchanaburi|3129:Ratanakiri|3155:Kampot|3127:Tacura|3148:Benishangul
3128:Mohâ|3151:Zeyla|3152:Tuhayt|3153:Sanaag|3162:Awdal|3165:Nugaal|3179:Gayo|3210:Banjar|2805:Dingzhou|2641:Huining|2678:Shanzhou|2914:Yishan|2758:Baran`;
  const P = window.WORLD.provinces, used = new Set(P.map(p => p.name)), renamed = {};
  for (const it of T.split(/[|\n]/)) {
    const i = it.indexOf(':');
    if (i < 0) continue;
    const p = P[+it.slice(0, i)], name = it.slice(i + 1).trim();
    if (!p || !/(Kuzey|Güney|Doğu|Batı)(i|su|sı|doğusu|batısı)( \d+)?$/.test(p.name) || used.has(name)) continue;
    renamed[p.name] = name; p.name = name; used.add(name);
  }
  for (const p of P) if (p.home && renamed[p.home]) p.home = renamed[p.home];
})();
