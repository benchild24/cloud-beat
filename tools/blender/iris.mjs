// Artwork for the two *trimmed corneas* in the GLB. The upper shadow and
// bottom caustic sit behind the pupil. Catchlights stay in screen-left order.
export function iris(id,side) {
  const dragon=id==='gpt', twin=id==='gemini', sun=id==='claude';
  const [rim,deep,mid,light,glow,haze]=({
    whale:['111633','192356','2956c7','4cddff','eeffcf','938dfd'],
    claude:['411528','7f251f','e56614','ffc029','fffebb','ff8e8d'],
    gpt:['12243d','15395a','0b998e','4ef8c7','faffc5','7ae6ff'],
    gemini:side<0?['151346','2c2277','4241e3','25cdff','e8fffe','9f81ff']:
      ['3e1748','72277e','e345ae','ff8d9e','fff6af','f8a8ff']
  })[id];
  const star=(x,y,r,color,op=1)=>`<path transform="translate(${x} ${y}) scale(${r})"
    fill="#${color}" opacity="${op}" d="M0 -1.18Q.1 -.21 .93 0Q.17 .13 0 1.2Q-.15 .23 -.93 0Q-.13 -.15 0 -1.18Z"/>`;
  const rayCount=sun?26:20;
  const rays=Array.from({length:rayCount},(_,j)=>{
    const a=(j+.43)*360/rayCount+Math.sin(j*26)*3;
    const r=113+Math.sin(j*427)*22;
    return `<path d="M244 468L254 ${256+r}L262 462Z" transform="rotate(${a} 256 256)" fill="#${j%3===1?glow:light}" opacity="${.13+.066*Math.cos(j*2)}"/>`;
  }).join('');
  const pupil=`<ellipse cx="256" cy="249" rx="${dragon?108:sun?101:110}" ry="132"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">
    <defs>
      <linearGradient id="depth" x2="0" y2="1">
       <stop stop-color="#${rim}"/><stop offset=".32" stop-color="#${deep}"/>
       <stop offset=".59" stop-color="#${mid}"/><stop offset=".83" stop-color="#${light}"/><stop offset="1" stop-color="#${glow}"/>
      </linearGradient>
      <linearGradient id="pupil" x2=".1" y2="1">
       <stop stop-color="#${rim}"/><stop offset=".6" stop-color="#${rim}"/><stop offset="1" stop-color="#${mid}"/>
      </linearGradient>
      <linearGradient id="ring" x2="0" y2="1"><stop stop-color="#${rim}"/><stop offset=".68" stop-color="#${rim}"/><stop offset="1" stop-color="#${mid}"/></linearGradient>
      <radialGradient id="sun"><stop stop-color="#fffef2"/><stop offset=".35" stop-color="#${glow}"/><stop offset="1" stop-color="#${light}" stop-opacity="0"/></radialGradient>
      <radialGradient id="sky"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#${haze}" stop-opacity="0"/></radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#ring)"/>
    <ellipse cx="256" cy="256" rx="232" ry="245" fill="url(#depth)"/>
    <path d="M35 192Q236 245 479 176Q454 32 264 7Q95 14 35 192Z" fill="#${rim}" opacity=".43"/>
    <path d="M33 266Q139 182 219 216Q77 256 49 331Z M457 256Q388 202 309 222Q427 252 459 303Z" fill="#${haze}" opacity=".32"/>
    ${rays}
    <ellipse cx="248" cy="424" rx="170" ry="99" opacity=".81" fill="url(#sun)"/>
    <path d="M63 335Q199 492 446 330Q307 514 152 441Z" fill="#${glow}" opacity=".42"/>
    <g fill="url(#pupil)" stroke="#${mid}" stroke-width="9">${pupil}</g>
    <path d="M201 326Q257 380 311 326Q260 397 201 326Z" fill="#${light}" opacity=".63"/>
    <ellipse cx="174" cy="146" rx="100" ry="96" fill="url(#sky)" opacity=".58"/>
    <ellipse cx="386" cy="283" rx="65" ry="61" fill="url(#sky)" opacity=".43"/>
    <path d="M96 160Q140 70 237 94Q142 100 96 160Z" fill="#${haze}" opacity=".46"/>
    <g fill="#fffefa">
      <ellipse cx="163" cy="152" rx="49" ry="43" transform="rotate(-28 163 152)"/>
      <circle cx="107" cy="206" r="12"/><circle cx="199" cy="204" r="6"/>
      <ellipse cx="380" cy="333" rx="15" ry="11" transform="rotate(-29 380 333)"/>
      <circle cx="353" cy="370" r="7"/>
    </g>
    ${star(373,239,twin?45:29,'ffffff')}${star(141,325,19,glow,.95)}
    ${star(299,398,13,'ffffff',.92)}
    ${twin?star(239,248,30,light,.82):''}
    <path d="M197 430Q253 401 294 430Q237 454 197 430Z" fill="#${glow}"/>
  </svg>`);
}
