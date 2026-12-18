// 追加到工作台图集。冷却部件共用霜花，机器人共用面罩，四位搭档的专属饰品各用一组材质。
module.exports=({tile,gem,star,repeat})=>{
  const color=c=>!c||c==='none'?'none':c[0]==='#'?c:'url(#'+c+')';
  const path=(d,c)=>'<path d="'+d+'" fill="'+color(c)+'"/>';
  const line=(d,c,w=4)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
  const box=(x,y,w,h,c,r=7)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color(c)+'"/>';
  const oval=(x,y,r,c,h=r)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+h+'" fill="'+color(c)+'"/>';
  const around=(n,x,y,f)=>repeat(n,i=>'<g transform="rotate('+360*i/n+' '+x+' '+y+')">'+f(i)+'</g>');
  const snow=(x,y)=>around(6,x,y,()=>line('M'+x+' '+y+'v-22m-7 5 7 6 7-6','#ecffff',4));
  const visor=(x,y)=>box(x-26,y-14,52,28,'enamel',14)+line('M'+(x-10)+' '+(y-3)+'v7m20-7v7','#83fff7',6);
  const fan=(x,y)=>oval(x,y,27,'enamel')+around(5,x,y,()=>path('M'+x+' '+y+'q-21-19 3-23q14 5-3 23','ice'))+oval(x,y,7,'gold');
  const chip=(face,tint='enamel')=>around(4,72,72,()=>repeat(5,i=>box(39+15*i,14,7,24,'gold',3)))+
    box(26,26,92,92,tint,14)+box(37,37,70,70,'enamel',9)+face;
  const bolt=path('M77 39 47 78H68L62 107 98 61H77L87 39Z','gold');
  const drop=(x,y,r)=>path('M'+x+' '+y+'q-'+(2*r)+' '+(2.8*r)+' 0 '+(3*r)+'q'+(2*r)+' -3 0 -'+(3*r),'jade');
  const bug=path('M45 51 34 42M45 66H30M45 80 35 91M85 51 97 42M85 66H100M85 80 97 91M56 46 50 33M74 46 80 33')+
    oval(65,67,22,'plum',27)+box(45,48,40,19,'enamel',10)+line('M57 56l3 2m13 0 3-2','#fffab2',5)+path('M65 68V92');
  const pages=path('M27 14H85L113 42V129H27Z','steel')+path('M85 14V42H113Z','ice');
  return {
    lipo:tile(path('M43 27V12H61V30M88 28V12H106V30','gold')+path('M30 23H115Q135 74 115 123H30Q10 76 30 23Z','steel')+
      path('M26 36H119Q129 73 119 109H26Q15 74 26 36Z','enamel')+path('M46 87 70 44Q76 34 83 47L104 91Q106 100 96 100H48Q37 99 46 87Z','flare')+
      line('M74 59V76M74 87V88','#541e3d',7)+oval(24,101,16,'jade')+oval(10,77,7,'jade')+star(30,96,6),7),
    cryolite:tile(path('M12 58 43 18 97 13 130 49 119 97 72 132 28 105Z','ice')+
      path('M12 58 53 48 97 13 99 57 130 49M53 48 40 88 72 132 97 90 99 57 53 48M28 105 40 88 97 90 119 97','jade')+
      snow(70,69)+star(100,26,13)+star(29,82,8),3),
    xp:tile(oval(72,73,57,'gold')+oval(72,73,48,'enamel')+path('M35 71 72 31 109 71H88V103H56V71Z','jade')+
      line('M60 61 72 48 84 61','#fff',4)+star(108,33,13)+star(36,104,8),0),
    malware:tile(pages+bug+path('M41 105H77M41 115H64')+oval(104,100,25,'ruby')+line('M104 85V101M104 111v1','#fff7ce',7)),
    chiller:tile(box(18,33,109,88,'enamel')+path('M18 33 36 20H115L127 33Z','steel')+
      box(25,40,66,72,'ice')+fan(58,76)+box(97,43,22,24,'jade')+repeat(4,i=>path('M99 '+(79+i*8)+'h17'))+star(24,38,14),-4),
    cryogun:tile(path('M19 83 41 79 51 122 27 125Z','enamel')+box(24,25,52,24,'ice',12)+box(13,51,78,40,'steel',12)+
      box(47,47,37,47,'ice')+path('M83 54 109 46V90L83 82Z','enamel')+box(102,42,13,53,'jade')+snow(65,71)+star(127,67,12),-16),
    roomba:tile(path('M19 75V91C19 136 126 136 126 91V75Z','enamel')+oval(72,73,54,'steel',37)+
      oval(72,56,20,'enamel',12)+oval(72,51,17,'jade',8)+visor(72,86)+star(23,45,13),-6),
    uav:tile(path('M24 33 72 58 120 33 128 46 87 75 120 94 111 105 71 86 32 105 22 94 57 75 16 46Z','enamel')+
      [31,113].map(x=>[35,94].map(y=>oval(x,y,23,'ice',9)+oval(x,y,7,'gold')).join('')).join('')+
      box(45,51,54,39,'steel',16)+oval(72,94,20,'enamel')+oval(72,94,11,'jade')+star(75,89,6),-7),
    robodog:tile(path('M26 65 14 46 22 42 39 58M41 85 22 106 30 123H47L41 109 57 88M83 85 94 119H111L102 87','enamel')+
      box(23,52,83,44,'ice',17)+path('M39 78 50 84 45 104 54 120H39L30 103ZM77 80 94 76 89 102 95 123H78L70 103Z','steel')+
      oval(40,82,9,'gold')+oval(83,82,9,'gold')+path('M83 52 81 22 104 36 121 21 123 51','gold')+box(74,36,58,44,'steel',17)+visor(103,58),2),
    leak:tile(box(14,28,116,59,'jade')+repeat(4,i=>box(21+27*i,40,20,31,'enamel',3))+
      repeat(11,i=>box(20+10*i,77,6,12,'gold',1))+drop(40,83,10)+drop(81,68,17)+drop(109,95,8)+star(76,101,8),-14),
    dirtydata:tile(path('M16 40 69 16 127 42 73 65Z','gold')+path('M16 40 73 65V128L16 101Z','flare')+
      path('M73 65 127 42V101L73 128Z','ruby')+path('M16 40 36 30 87 56 74 65 64 61V88Q52 103 48 86V64Q40 76 35 58L35 50Z','jade')+
      line('M90 78l19 16m-19 0 19-27','#fff7cd',6),3),
    rootkit:tile(box(24,13,83,112,'enamel')+path('M34 23 92 35V111L34 125Z','plum')+oval(76,78,6,'gold')+
      path('M62 64Q95 27 130 64Q95 105 62 64Z','gold')+oval(96,64,11,'enamel',17)+star(99,58,6)),
    underclock:tile(chip(oval(72,72,29,'ice')+path('M72 49V72L56 76')+path('M69 66H90V87H104L79 111 54 87H69Z','jade'),'steel'),-6),
    condenser:tile(['#392d51','#54bcf4','#dbffff'].map((c,i)=>line('M29 21V41H95Q120 41 120 58Q120 75 95 75H47Q25 75 25 94Q25 111 47 111H110V127',c,[21,14,4][i])).join('')+
      box(15,12,28,19,'steel')+box(94,112,30,19,'steel')+star(70,74,12)),
    coldplate:tile(box(21,28,103,95,'enamel',17)+box(22,20,99,93,'steel',17)+
      box(33,31,77,73,'ice',14)+oval(72,68,29,'enamel')+snow(72,68)+oval(39,37,11,'jade')+oval(107,101,11,'jade'),-13),
    charger:tile(box(33,19,78,89,'steel',15)+box(43,30,58,71,'enamel',8)+bolt+path('M30 89H114L134 112V125H10V112Z','ice')+
      box(51,103,42,10,'jade',5)+oval(29,106,5,'gold')+oval(115,106,5,'gold'),0),
    firmware:tile(chip(path('M72 56V45')+oval(72,45,6,'ruby')+box(43,57,58,41,'steel',12)+visor(72,76),'jade')),
    miner:tile(box(13,32,118,82,'enamel')+box(18,37,108,56,'steel')+fan(47,65)+fan(99,65)+
      line('M25 103h21m9 0h3','#59f4d3',5)+oval(99,102,26,'gold')+path('M87 115 110 90M84 92Q98 83 114 104','steel'),-5),
    jailbreak:tile(chip(line('M55 67V54C55 24 91 25 91 48','#392d51',15)+line('M55 67V54C55 24 91 25 91 48','#fff0af',8)+
      box(46,60,53,41,'flare')+path('M76 60 65 77H80L70 101')+star(97,47,12),'plum'),8),
    allnight:tile(oval(73,71,56,'enamel')+path('M83 26Q47 79 108 92C70 131 10 66 66 31Z','gold')+
      star(95,46,12)+star(108,68,7)+path('M64 83H110V107Q107 127 89 127Q68 127 64 108ZM110 90Q138 87 119 108H110Z','ice')+
      line('M79 74q9-7 1-15m16 15q7-4 2-9','#fff8c9',4),-4),
    gacha:tile(chip(path('M41 71A31 31 0 0 1 103 71Z','plum')+path('M41 71H103A31 31 0 0 1 41 71Z','steel')+
      oval(72,71,14,'gold')+star(72,71,12)+star(107,29,16),'gold'),13),
    glasscannon:tile(chip(oval(72,72,31,'ruby')+
      path('M71 97Q44 92 57 59Q64 77 72 40Q105 82 84 94L74 78Z','gold'),'ruby')+
      line('M16 28 39 51 19 80M128 110 102 102 107 78','#d7ffff',5)+star(117,31,14),7),
    course:tile(path('M54 89H90L95 112H113V122H31V112H49Z','steel')+box(12,23,120,81,'steel',10)+box(20,31,104,64,'enamel')+
      path('M56 41 95 64 56 85Z','jade')+star(113,34,12),0),
    docs:tile(box(20,22,99,107,'enamel')+path('M34 14H121V115H34Q14 115 22 127V27Q22 14 34 14Z','ice')+
      path('M38 14V115M54 37H104M54 49H92')+oval(82,83,24,'gold')+line('M69 84 78 92 95 72','#634889',7)+
      path('M100 100V132L111 124 121 132V100Z','ruby')),
    mentor:tile(path('M15 48 72 14 129 48V121H15Z','flare')+box(30,29,84,78,'#fff5d8')+
      oval(55,59,12,'ice')+path('M36 89Q53 60 74 89ZM81 52H102M81 63H95','ice')+
      path('M15 49 72 88 129 49V121H15Z','gold')+path('M15 121 62 83Q72 76 82 83L129 121','flare')+gem(102,86,32,true),-5),
    malachite:tile(path('M16 76 27 34 71 10 116 37 131 77 101 120 54 132Z','jade')+
      path('M16 76 42 61 72 33 116 37 94 61 101 100 54 132 51 91Z','#167570')+
      path('M33 75 76 40 104 39 82 64 92 94 58 116 63 88Z','#71f6b2')+
      path('M48 74 76 51 72 73 80 91 67 99 70 85Z','#157864')+star(38,49,17)+star(103,93,10)),
    // 鲸娘 · 贝壳、舱门、鲸尾
    w_conch:tile(path('M21 27Q84 74 114 39L131 47 116 86Q106 125 54 117Q26 108 30 85Q7 77 21 27Z','ice')+
      path('M25 36Q37 64 57 74Q58 46 92 52Q126 62 106 96Q90 116 67 99Q52 78 76 69Q96 65 94 84L82 86M34 84 57 74M44 110 62 92')+
      oval(109,46,19,'steel')+star(106,41,11)+star(38,81,8),-10),
    w_vault:tile(box(18,19,109,108,'enamel',16)+box(24,23,95,94,'ice',13)+box(15,39,17,25,'gold')+
      box(15,79,17,25,'gold')+oval(76,70,35,'enamel')+oval(76,70,26,'jade')+
      around(5,76,70,()=>line('M76 70V49','#fff5c1',6))+oval(76,70,11,'gold')+star(115,25,10),-6),
    w_bone:tile(path('M27 20Q45 86 72 86Q95 86 117 20')+oval(72,75,18,'gold')+
      path('M72 81Q51 46 10 52Q28 95 60 95L64 118Q72 133 80 118L84 95Q116 95 134 52Q93 46 72 81Z','steel')+
      path('M28 63 52 80M116 63 92 80')+gem(72,94,20,true)+star(96,41,10),0),
    // Claude 娘 · 金箔、红蜡、琥珀镜
    c_scroll:tile(path('M34 18H121Q130 18 127 38H112V109Q110 126 94 126H21Q10 126 12 104H27V33Z','gold')+
      path('M27 104V35Q24 14 43 18H115Q103 21 104 38V108L96 122Q83 119 85 104Z','#fff2cd')+
      path('M43 40H91M43 53H82M43 66H70M43 79H66')+
      path('M80 84 77 125 93 113 107 125 102 84Z','ruby')+oval(91,84,21,'ruby')+star(91,84,14),11),
    c_amulet:tile(oval(72,27,17,'gold')+oval(72,27,8,'enamel')+path('M72 26Q99 45 123 43Q122 106 72 132Q21 106 21 43Q45 45 72 26Z','gold')+
      path('M72 42 109 55Q101 96 72 114Q43 96 35 55Z','ruby')+line('M52 73 67 88 93 61','#fffbcd',9)+star(113,49,10),0),
    c_lens:tile(box(15,32,114,83,'enamel',13)+path('M40 32 52 18H86L99 32Z','gold')+
      oval(72,74,36,'gold')+oval(72,74,27,'ruby')+around(6,72,74,()=>path('M72 47 85 79'))+
      oval(72,74,12,'enamel')+star(59,59,10)+line('M25 55V43H38M104 104H117V92','#fff8df',4),-5),
    // GPT 娘 · 龙鳞、场记板、手写屏
    g_palette:tile(path('M71 15C0 16-10 125 67 128C85 128 89 116 78 105C61 84 85 73 102 79C144 99 144 14 71 15Z','jade')+
      oval(55,88,10,'enamel',13)+[[34,63,'ruby'],[52,41,'gold'],[81,36,'ice'],[107,52,'plum']].map(([x,y,c])=>oval(x,y,11,c)).join('')+
      path('M72 115Q81 100 88 102L121 63Q135 57 131 72L97 110Q102 125 65 129Z','gold')+path('M65 129Q72 100 88 102L97 110Q101 128 65 129Z','plum'),0),
    g_clapper:tile(box(19,48,108,78,'enamel')+box(19,49,108,21,'jade',3)+
      repeat(4,i=>path('M'+(22+i*26)+' 68l12-18h13l-12 18Z','#fff6c8'))+
      '<g transform="rotate(-18 19 48)">'+box(19,29,108,20,'enamel',3)+repeat(4,i=>path('M'+(22+i*26)+' 30l12 18h13l-12-18Z','#fff6c8'))+'</g>'+
      path('M59 78 92 98 59 116Z','jade')+star(114,87,10),4),
    g_tablet:tile(box(13,26,116,92,'enamel',11)+box(21,34,99,70,'jade')+
      line('M72 68C36 15 16 119 72 68C110 20 123 114 72 68Z','#f4ffcd',8)+
      path('M69 121 76 106 123 51Q135 47 134 61L87 116Z','steel')+path('M69 121 76 106 87 116Z','gold')+star(37,44,12),-7),
    // Gemini 娘 · 黄道、成对耳坠、交叠星轨
    m_astro:tile(oval(72,72,57,'gold')+oval(72,72,50,'enamel')+
      around(12,72,72,i=>line('M72 25v'+(i%3===0?11:5),'#ffebaf',3))+
      line('M45 49Q72 62 99 49M45 94Q72 82 99 94M59 56V88M85 56V88','#fff3bd',7)+
      gem(107,43,24,true)+gem(38,101,20)+star(64,74,6),-14),
    m_earring:tile([39,102].map((x,i)=>oval(x,32,16,'gold',21)+oval(x,31,9,'enamel',14)+
      line('M'+x+' 49V77','#453161',10)+line('M'+x+' 49V77','#ffdf92',5)+
      oval(x,60,7,i?'gold':'jade')+gem(x,93,33,!!i)+star(x+18,72,7)).join(''),-8),
    m_core:tile(oval(72,72,48,'enamel')+
      [-38,38].map((a,i)=>'<g transform="rotate('+a+' 72 72)"><ellipse cx="72" cy="72" rx="66" ry="26" stroke="'+
      (i?'#76fafa':'#ffe0a1')+'" stroke-width="5" fill="none"/></g>').join('')+
      gem(57,60,39)+gem(90,84,36,true)+star(37,105,11)+star(108,37,12),0)
  };
};
