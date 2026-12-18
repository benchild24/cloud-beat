// 背包专用长幅原画。以未旋转的占格作画，CSS 连同整件物品旋转，不拉伸方形图集。
// SVG 放在独立的图片文档中，渐变名不会与别的格子冲突。
const cache = new Map();
const repeat = (n, f) => Array.from({length:n},(_,i)=>f(i)).join('');
const color = c => c[0]==='#' || c==='none' ? c : 'url(#'+c+')';
const box = (x,y,w,h,c,r=4) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+color(c)+'"/>';
const disk = (x,y,r,c) => '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color(c)+'"/>';
const line = (d,c='#263657',w=3) => '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
const polygon = (d,c) => '<path d="'+d+'" fill="'+color(c)+'"/>';
const shift = (x,y,art) => '<g transform="translate('+x+' '+y+')">'+art+'</g>';
const star = (x,y) => shift(x,y,polygon('M0 -10Q1 0 9 0Q0 0 0 10Q-1 0 -9 0Q0 0 0 -10Z','#fff9ac'));
const mat = {
  navy:['#697c9b','#203356','#413768'], white:['#ffffee','#c4e1f3','#7193be'],
  gold:['#fffed5','#ffd363','#db632e'], aqua:['#ecfffc','#4be6d4','#319ac1'],
  lilac:['#ffeafa','#b497ff','#615ac9'], rose:['#ffd9bb','#ff9770','#ca445e'],
  blue:['#c0f4ff','#6396ff','#473486']
};
const defs=Object.entries(mat).map(([id,[a,b,c]])=>'<linearGradient id="'+id+'" x2=".17" y2="1"><stop stop-color="'+a+'"/><stop offset=".45" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>').join('');
const fan=(x,y,r,col)=>shift(x,y,'<g transform="scale('+r/30+')">'+disk(0,0,31,'white')+disk(0,0,27,'navy')+
  repeat(7,i=>'<g transform="rotate('+i*360/7+')">'+polygon('M0 0Q-18-18 -3-24Q11-26 0 0Z',col)+'</g>')+disk(0,0,8,'gold')+'</g>');
const lens=(x,y,r,col='blue')=>disk(x,y,r,'navy')+disk(x,y,r*.8,'white')+disk(x,y,r*.68,col)+disk(x-r*.19,y-r*.23,r*.22,'#f3ffff');
const mount = () => box(12,149,73,34,'navy',9)+box(21,137,56,28,'white')+
  box(35,40,26,116,'navy')+box(40,43,14,107,'white')+box(43,34,111,26,'navy')+
  box(45,36,105,13,'white')+lens(48,48,23,'aqua')+box(120,13,63,66,'navy',10)+
  box(126,18,50,54,'white',8)+disk(151,46,16,'navy')+disk(151,46,7,'gold')+
  line('M24 177H68M69 69Q66 115 57 129','#79ffeb',4);
const speaker = x => box(x-28,15,56,70,'navy',8)+disk(x,33,11,'gold')+disk(x,33,6,'navy')+
  disk(x,62,20,'white')+disk(x,62,15,'navy')+disk(x,62,8,'aqua');

function draw(id,w) {
  const mid=w/2;
  if(id==='arm')return mount();
  if(id==='macrokb'||id==='keycap'){
    const n=w===300?16:10, s=(w-46)/n;
    return box(9,21,w-18,64,'navy',10)+box(9,14,w-18,62,'white',10)+
      repeat(3,j=>repeat(n,i=>box(22+i*s,23+13*j,s-2,11,(i+j)%9===0?'rose':i%4===0?'aqua':'#fffefa',2)))+
      box(23,62,w*.2,9,'blue')+box(w*.27,62,w*.46,9,'gold')+box(w*.77,62,w*.23-22,9,'lilac')+
      line('M26 80H'+(w-26),'#a3fff4',2);
  }
  if(['curved','monitor4k','pro8k','g_tablet','c_lens','pad','wrist'].includes(id)){
    const stand=['curved','monitor4k','pro8k'].includes(id);
    const mood={g_tablet:'lilac',c_lens:'rose',pad:'aqua',wrist:'white',pro8k:'lilac'}[id]||'blue';
    return (stand?box(mid-14,62,28,26,'white')+box(mid-47,83,94,7,'navy'):'')+
      box(10,12,w-20,64,'navy',12)+box(16,17,w-32,52,mood,8)+
      (id==='wrist'?repeat(3,i=>disk(36+i*14,41,5,'rose'))+star(152,45):
        polygon('M18 65L'+mid*.6+' 31L'+mid+' 55L'+mid*1.36+' 26L'+(w-19)+' 65Z','lilac')+
        polygon('M18 65L'+mid+' 44L'+(w-19)+' 65Z','aqua')+disk(mid+17,32,9,'gold')+star(44,32))+
      (id==='pro8k'?repeat(7,i=>box(182+i*13,25,11,28,['white','gold','aqua','rose','lilac','blue','navy'][i],1))+star(158,39):'')+
      (id==='curved'?line('M15 56Q150 79 284 56','#e9fcfc',3):'')+
      (id==='g_tablet'?line('M125 87L188 37','#1a2746',11)+line('M125 87L188 37','#ffecac',6):'')+
      (id==='c_lens'?line('M35 43V29H53M165 43V29H147M35 50V61H53M165 50V61H147','#fff',4)+disk(100,44,11,'none'):'');
  }
  if(['subwoofer','monitorsp','stadium'].includes(id)){
    return speaker(42)+speaker(w-42)+box(69,24,w-138,57,'navy',7)+
      (id==='subwoofer'?lens(mid,51,24,'rose'):repeat(w===300?14:5,i=>box(77+i*10,57-14*sinHeight(i),7,12+14*sinHeight(i),i%2?'aqua':'gold',2)));
  }
  if(id==='uav'){
    return line('M34 31L166 63M34 63L166 31','#293455',14)+line('M34 31L166 63M34 63L166 31','#739cdd',8)+
      [32,168].map(x=>[28,64].map(y=>box(x-25,y-4,50,9,'white',5)+disk(x,y,10,'navy')+disk(x,y,5,'gold')).join('')).join('')+
      box(69,25,62,38,'white',17)+box(77,35,46,19,'navy',10)+line('M90 42V47M110 42V47','#8cffeb',5)+lens(100,68,18,'aqua');
  }
  if(id==='tower5g'||id==='backbone'||id==='m_core'){
    const twin=id==='m_core';
    return line('M21 47Q'+mid+' 98 '+(w-21)+' 47','#293654',10)+line('M21 47Q'+mid+' 98 '+(w-21)+' 47','#5af4ff',5)+
      repeat(3,i=>shift(37+(mid-37)*i,0,twin?lens(0,47,i===1?34:23,i===2?'gold':'lilac')+star(0,47):
        polygon('M-21 83L-3 28H3L21 83Z','white')+line('M-16 76L9 50M16 76L-9 50')+disk(0,28,11,id==='tower5g'?'rose':'aqua')+
        line('M-18 16Q-31 26 -18 39M18 16Q31 26 18 39','#6079d4',5)));
  }
  if(id==='printer'){
    return box(48,8,104,33,'white')+line('M63 18H134M63 25H109')+box(13,29,174,49,'navy',12)+
      box(13,27,174,28,'white',9)+box(128,34,35,12,'aqua')+box(37,58,126,13,'navy')+
      polygon('M55 65H146L158 91H42Z','white')+line('M71 76H136','#549de6',4)+line('M72 84H116','#ff8665',4);
  }
  if(id==='w_vault')return box(17,16,166,70,'gold',12)+box(24,22,152,55,'blue',9)+
    repeat(2,i=>box(33+i*114,19,17,65,'gold'))+lens(100,50,30,'aqua')+star(100,50);
  if(id==='chiller')return box(12,19,176,65,'navy',11)+box(13,13,174,62,'white',10)+
    fan(51,44,27,'aqua')+box(92,20,86,48,'navy',8)+box(98,25,74,37,'aqua')+
    line('M104 34H160V43H105V53H160','#245591',7)+line('M104 33H160V42H105V52H160','#dcfffc',3)+
    disk(165,79,4,'gold')+star(86,16);
  if(id==='cloudsrv')return box(12,19,176,64,'navy',12)+
    repeat(3,i=>box(14,12+i*21,172,19,'white',6)+disk(26,21+i*21,4,i===1?'gold':'aqua')+
      line('M39 '+(21+i*21)+'h77','#687db2',5))+
    polygon('M120 69C97 66 102 41 119 40C121 16 158 13 163 38C189 37 196 70 174 70Z','blue')+
    line('M144 59V37M134 47L144 37L154 47','#edffff',5);
  if(['ln2','cryostorm'].includes(id))return box(35,22,136,58,'navy',22)+box(41,25,118,51,id==='ln2'?'aqua':'lilac',19)+
    box(15,34,27,28,'white')+box(12,25,13,45,'gold')+box(57,20,14,61,'white')+box(131,20,14,61,'white')+
    (id==='cryostorm'?line('M20 64Q0 98 111 76T172 23','#67f6ff',6)+star(145,20)+star(176,71):'')+
    repeat(3,i=>'<g transform="rotate('+i*60+' 101 50)">'+line('M101 30V70M95 34L101 40L107 34M95 66L101 60L107 66','#fff',4)+'</g>');
  const metal = {gpu5090:'gold',gpu4090:'lilac',miner:'rose',psu:'gold',archive:'lilac',aircool:'aqua',dualpsu:'gold',ups:'aqua'}[id]||'white';
  const body=box(10,21,w-20,64,'navy',10)+box(10,14,w-20,62,metal,9)+box(18,20,w-36,49,'navy',8);
  if(['cloudsrv','rack','switch','nas','archive','ups','dualpsu'].includes(id)){
    const n=id==='switch'?8:id==='rack'?7:4, dx=(w-53)/n;
    return body+repeat(n,i=>box(26+i*dx,26,dx-5,36,metal)+box(31+i*dx,32,dx-15,17,'navy',2)+disk(26+i*dx+dx/2-3,56,3,i%2?'aqua':'gold'))+
      line('M41 79H'+(w-41),'#6cfae2',3);
  }
  const n=id==='radiator'?4:id==='gpu5090'?3:id==='projector'||id==='psu'?1:2;
  return body+repeat(n,i=>id==='projector'?lens(143,45,31):fan(49+i*(w-98)/Math.max(1,n-1),45,n===3?22:27,id==='miner'?'gold':metal==='white'?'aqua':metal))+
    (n<3?repeat(4,i=>line('M'+(mid-10+i*7)+' 33v23','#cad9ec',3)):'')+
    (id.startsWith('gpu')?box(42,79,87,9,'gold',2):'')+star(w-22,21);
}
const sinHeight=i=>1+Math.sin(i*1.8);
export function equipmentArt(id,w,h) {
  if (!cache.has(id)) {
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w*100+' '+h*100+'"><defs>'+defs+
      '</defs><g stroke="#293253" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">'+draw(id,w*100)+'</g></svg>';
    cache.set(id,'data:image/svg+xml,'+encodeURIComponent(svg));
  }
  return '<img draggable="false" alt="" data-art="'+id+'" src="'+cache.get(id)+'">';
}
