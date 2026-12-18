// 工作台配件、宝石和双生星光。以三倍分辨率绘制后缩进图集。
const fills={
  enamel:['#657d99','#222b51','#4f416b'],ice:['#e6ffff','#7bc7f6','#4051b7'],
  steel:['#fffce7','#a6c5e9','#415385'],flare:['#fff787','#ff9740','#bb303b'],
  gold:['#fffad5','#ffdc70','#db792e'],jade:['#caffe4','#50eacc','#156780'],
  ruby:['#fff7c2','#ff7437','#a4125e'],plum:['#ffc9ef','#ed438c','#540b70']
};
const gradients=Object.entries(fills).map(([name,[a,b,c]])=>`<linearGradient id="${name}" x2=".28" y2="1">
  <stop stop-color="${a}"/><stop offset=".47" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('');
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const star=(x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r/10})" stroke="#efac57" stroke-width="1" fill="#fffed1" d="M0 -12Q2 -2 10 0Q2 2 0 12Q-2 2 -10 0Q-2 -2 0 -12"/>`;
function tile(body,angle=-9){
  return Buffer.from(`<svg width="432" height="432" viewBox="0 0 144 144" xmlns="http://www.w3.org/2000/svg">
    <defs>${gradients}</defs><g stroke="#392d51" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"
    transform="rotate(${angle} 72 72)">${body}</g></svg>`);
}
const station=tile(`
  <path stroke-width="8" fill="none" d="M35 89C5 138 87 147 104 105"/>
  <rect x="12" y="38" width="85" height="70" rx="13" fill="url(#flare)"/>
  <rect x="13" y="47" width="77" height="62" rx="12" fill="url(#enamel)"/>
  <rect x="23" y="57" width="56" height="22" rx="5" fill="#162135" stroke="#8d98b2" stroke-width="2"/>
  <path d="M31 72V66M39 72V63M47 72V61M55 72V66" stroke="#5bfde1"/>
  <circle cx="67" cy="67" r="4" stroke="none" fill="#ffad53"/>
  <circle cx="36" cy="93" r="10" fill="url(#gold)"/><path d="M36 91L40 86" stroke-width="3"/>
  <path d="M58 90H77M58 98H71" stroke="#9094b7" stroke-width="3"/>
  <g transform="rotate(31 102 78)">
    <path d="M96 55V32H112V55" fill="url(#steel)"/>
    <rect x="88" y="49" width="32" height="57" rx="10" fill="url(#flare)"/>
    <path d="M88 62H120M94 69H114M95 77H113"/><path d="M94 91V96" stroke="#ffeda2"/>
    <path d="M97 25C88 15 103 16 98 6M108 24C100 14 117 13 110 4" fill="none" stroke="#f47439"/>
  </g>${star(37,24,10)}`, -6);
const bits=tile(`
  <rect x="19" y="20" width="91" height="106" rx="15" fill="url(#ice)"/>
  <rect x="25" y="26" width="79" height="88" rx="10" fill="url(#enamel)"/>
  ${repeat(6,i=>`<g transform="translate(${39+i%3*24},${36+Math.floor(i/3)*38})">
    <path d="M-6 31V11L-3 7V0H3V7L6 11V31Z" fill="url(#steel)" stroke-width="2.5"/>
    <path d="M-6 20H6" stroke="#ffe174"/></g>`)}
  <rect x="51" y="113" width="25" height="10" rx="3" fill="url(#gold)" stroke-width="2.5"/>
  <g transform="rotate(28 104 76)">
    <path d="M100 99V126L104 135L108 126V99" fill="url(#steel)"/>
    <rect x="92" y="32" width="24" height="72" rx="9" fill="url(#ice)"/>
    <rect x="89" y="33" width="30" height="14" rx="6" fill="url(#gold)"/>
    <path d="M100 56V82" stroke="#eefeff"/><path d="M94 91H114"/></g>${star(83,12,9)}`);
const caseArt=tile(`
  <rect x="46" y="18" width="52" height="40" rx="9" fill="none" stroke-width="12"/>
  <path d="M46 43V27Q46 18 57 18H88Q98 18 98 27V43" fill="none" stroke="#ffca68" stroke-width="6"/>
  <rect x="12" y="38" width="120" height="82" rx="14" fill="url(#jade)"/>
  <rect x="13" y="62" width="118" height="51" rx="10" fill="url(#enamel)"/>
  <path d="M20 53H124" stroke="#b3ffed"/>
  ${[28,116].map(x=>`<rect x="${x-7}" y="58" width="14" height="23" rx="4" fill="url(#gold)" stroke-width="3"/>`).join('')}
  <path d="M72 45L104 58Q105 112 72 126Q39 112 40 58Z" fill="url(#gold)"/>
  <path d="M72 56L95 65Q96 98 72 115Q48 98 49 65Z" fill="url(#jade)" stroke-width="2.5"/>
  <path d="M58 83L69 94L86 73" stroke="#faffdf" fill="none" stroke-width="8"/>${star(119,28,10)}`);
const chip=tile(`
  ${repeat(4,i=>`<g transform="rotate(${90*i} 72 72)">${repeat(5,j=>`<rect x="${36+16*j}" y="9" width="9" height="23" rx="3" fill="url(#gold)" stroke-width="2.7"/>`)}</g>`)}
  <rect x="23" y="23" width="98" height="98" rx="16" fill="url(#enamel)"/>
  <rect x="32" y="32" width="80" height="80" rx="12" fill="url(#flare)" stroke="#ffc96c" stroke-width="3"/>
  <path d="M35 73L72 33H51Q35 33 35 47Z" fill="#fff" opacity=".52" stroke="none"/>
  <path d="M76 36L45 78L67 76L57 110L102 62L79 65L95 36Z" fill="url(#gold)" stroke="#883346"/>
  <path d="M81 41L58 70H68" stroke="#fff" fill="none" stroke-width="4"/>
  ${star(113,27,10)}`, -17);
const opal=tile(`
  <path d="M77 9Q88 35 103 45L107 27Q147 86 105 120Q70 148 34 116Q5 86 34 43L40 64Q44 41 77 9Z" fill="url(#gold)"/>
  <path d="M74 24L106 54L117 88L99 115L66 126L36 103L29 78L48 48Z" fill="url(#ruby)" stroke="#91364a" stroke-width="3"/>
  <g stroke="#ffe592" stroke-width="1.8">
    <path d="M74 24L73 54L48 48L29 78L52 74L36 103L66 126L59 99L99 115L86 96L117 88L95 65L106 54Z" fill="#ff7040"/>
    <path d="M73 54L95 65L86 96L59 99L52 74Z" fill="url(#gold)"/>
    <path d="M52 74L73 54L48 48Z" fill="#fff6cb"/><path d="M59 99L86 96L66 126Z" fill="#de233e"/>
  </g><path d="M58 92Q56 80 74 64L73 81L83 72Q87 95 70 98Z" stroke="none" fill="#fffbd0"/>
  ${star(46,49,12)}${star(112,109,9)}${star(15,69,6)}`, 5);
const spinel=tile(`
  <path d="M11 56L35 22L101 17L133 50L75 130Z" fill="url(#plum)" stroke-width="6"/>
  <g stroke="#ffb0de" stroke-width="2">
    <path d="M11 56L35 22L49 53L70 20L98 49L101 17L133 50L75 130Z" fill="#ae267b"/>
    <path d="M11 56L49 53L75 130Z" fill="#f75592"/><path d="M49 53L98 49L75 130Z" fill="url(#plum)"/>
    <path d="M98 49L133 50L75 130Z" fill="#81136a"/>
    <path d="M11 56L35 22L49 53Z" fill="#ffd3ee"/><path d="M49 53L70 20L98 49Z" fill="#fff0f5"/>
    <path d="M101 17L98 49L133 50Z" fill="#ff8abd"/>
  </g><path d="M35 22L70 20L49 53Z" fill="#fff" opacity=".36" stroke="none"/>
  <path d="M36 28L23 47L44 46" fill="none" stroke="#fff" stroke-width="5"/>
  ${star(93,48,16)}${star(35,94,9)}${star(121,20,7)}`, -6);
// 量子加密模块：双轨电子、镀金边缘连接器和中央的锁芯。
const qcrypto=tile(`
  <path d="M20 38L100 20L123 39V114L40 129L20 115Z" fill="url(#enamel)"/>
  <path d="M20 36L102 21L123 37L41 54Z" fill="url(#ice)"/>
  <path d="M21 38L41 54V128L21 113Z" fill="url(#steel)"/>
  <path d="M41 54L123 37V113L41 129Z" fill="url(#enamel)"/>
  ${repeat(6,i=>`<path d="M${51+i*12} ${115-i*2.3}v10h7v-11Z" stroke-width="2" fill="url(#gold)"/>`)}
  <path d="M48 64L61 61M47 81H68M47 101L65 97M113 47L102 56M116 86L100 90" fill="none" stroke="#83e7f4" stroke-width="3"/>
  <g stroke-width="3" fill="none">
    <ellipse cx="72" cy="69" rx="65" ry="20" transform="rotate(-32 72 69)" stroke="#60e7ec"/>
    <ellipse cx="73" cy="64" rx="64" ry="19" transform="rotate(29 73 64)" stroke="#c6afff"/>
  </g>
  <circle cx="24" cy="107" r="7" fill="url(#jade)" stroke-width="3"/>
  <circle cx="125" cy="91" r="7" fill="url(#plum)" stroke-width="3"/>
  <path d="M62 66V47Q62 27 80 27T98 47V63" stroke-width="13" fill="none"/>
  <path d="M62 66V47Q62 27 80 27T98 47V63" stroke-width="7" stroke="#fff1be" fill="none"/>
  <rect x="52" y="56" width="56" height="45" rx="12" fill="url(#gold)"/>
  <path d="M74 79a9 9 0 1 1 12 0l3 13H71Z" fill="url(#enamel)" stroke-width="2"/>
  <path d="M57 71Q57 61 68 61" stroke="#fff" fill="none"/>
  ${star(36,27,11)}${star(111,15,8)}${star(112,100,8)}`, -5);

// 一对琢面星。施法、换位和天赋沿用同一对轮廓与切面。
function gem(x,y,r,blue=false) {
  return `<g transform="translate(${x} ${y}) scale(${r/60})">
    <path d="M0 -65Q11 -12 60 0Q11 11 0 65Q-11 12 -60 0Q-11 -12 0 -65Z"
      fill="url(#${blue?'jade':'gold'})" stroke="#392659" stroke-width="6"/>
    <path d="M0 -54L10 -10L49 0H0V54L-10 10L-49 0H0Z" fill="${blue?'#4d9bfc':'#f38b51'}" stroke="none"/>
    <path d="M0 -43L6 -6L35 0L6 6L0 36L-6 6L-35 0L-6 -6Z" fill="white" stroke="none"/>
  </g>`;
}
const stars={
  'star-dawn':tile(gem(72,72,60),0), 'star-dusk':tile(gem(72,72,60,true),0),
  m_context:tile(`
    <path d="M29 30Q12 31 13 48V124L104 113Q115 113 115 99V19Z" fill="url(#plum)"/>
    <path d="M31 35Q22 37 23 46V118L119 105V20Z" fill="#fff1da"/>
    <path d="M30 42L126 25V105L30 123Z" fill="url(#enamel)"/>
    <path d="M48 40V118M40 51L40 109" stroke="#94eaff"/>${gem(86,74,41,true)}${star(119,30,14)}`),
  m_flash:tile(`
    <path d="M9 81Q22 26 84 27V10L130 38L83 62V46Q38 41 9 81Z" fill="url(#gold)"/>
    <path d="M134 61Q118 118 60 117V134L14 105L61 81V96Q107 101 134 61Z" fill="url(#jade)"/>
    ${gem(72,71,28)}${star(27,29,10)}${star(120,114,8)}`,-13),
  m_guard:tile(`
    <path d="M72 9L128 32L123 82Q115 113 72 136Q29 113 21 82L16 32Z" fill="url(#gold)"/>
    <path d="M72 22L116 40L112 80Q105 101 72 122Q39 101 32 80L28 40Z" fill="url(#ice)"/>
    <path d="M72 28V115Q42 98 38 78L34 44Z" fill="#eefaff" stroke="none"/>
    <path d="M72 94Q28 61 57 52Q66 50 72 59Q82 45 95 56Q108 69 72 94Z" fill="url(#plum)"/>${star(112,35,16)}`),
  m_link:tile(`
    <g fill="none" transform="rotate(-24 72 72)">
      <rect x="13" y="50" width="76" height="44" rx="22" stroke-width="18"/>
      <rect x="13" y="50" width="76" height="44" rx="22" stroke="#ffe580" stroke-width="10"/>
      <rect x="55" y="50" width="76" height="44" rx="22" stroke-width="18"/>
      <rect x="55" y="50" width="76" height="44" rx="22" stroke="#6ce6ff" stroke-width="10"/>
    </g>${gem(36,88,30)}${gem(109,55,30,true)}${star(64,35,12)}${star(86,110,10)}`),
  m_crack:tile(`
    <circle cx="68" cy="69" r="53" fill="url(#ice)"/>
    <circle cx="68" cy="69" r="42" fill="url(#enamel)"/>
    <path d="M38 88L56 50L79 78L99 51" fill="none" stroke="#c9f9ff"/>
    ${gem(56,50,20)}${gem(80,78,16,true)}${star(38,89,9)}${star(99,51,10)}
    <path d="M104 110L127 134" stroke-width="22"/><path d="M104 110L127 134" stroke="#ffbc5b" stroke-width="13"/>
    ${star(113,30,17)}`,0),
  m_three:tile(`
    <path d="M72 26L28 104H116Z" fill="url(#enamel)" stroke-width="10"/>
    <path d="M72 26L28 104H116Z" fill="none" stroke="#d2efff"/>
    ${gem(72,38,32)}${gem(35,99,30,true)}${gem(109,99,30,true)}${star(72,78,13)}`,0),
  m_pro:tile(`
    <rect x="32" y="22" width="80" height="108" rx="19" fill="url(#enamel)"/>
    <rect x="42" y="33" width="60" height="86" rx="10" fill="url(#jade)"/>
    <rect x="56" y="10" width="32" height="13" rx="5" fill="url(#steel)"/>
    <path d="M81 32L42 82H67L60 121L105 62H79Z" fill="url(#gold)"/>
    ${gem(111,37,24)}${star(27,95,15)}`,12),
};
const expansion=require('./expansion-icons.cjs')({tile,gem,star,repeat});
module.exports={heatgun:station,screwdriver:bits,pentest:caseArt,overvolt:chip,fireopal:opal,spinel,qcrypto,...stars,...expansion};
