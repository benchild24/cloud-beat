import * as T from 'three';

// 纹样在世界坐标里绘制，半径来自碰撞波前，外沿留给泡沫、胶片齿孔和泛光。
const vertex=`
varying vec2 coord;
void main(){
  coord=position.xy*2.56;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragment=`
varying vec2 coord;
uniform float age,life,progress;
uniform vec3 dye;
uniform int kind;
const float TAU=6.2831853;
float satur(float v){return clamp(v,0.,1.);}
float strip(float x,float w){return 1.-smoothstep(w*.46,w,abs(x));}
float glow(float x,float k){return exp(-k*abs(x));}
float tick(float x){return abs(fract(x+.5)-.5);}
float film(float x,float y,float rate) {
  return strip(tick(x*rate),.285)*strip(y,.013);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec4 rnd=fract(sin(dot(i,vec2(127.1,311.7))+vec4(0.,127.1,311.7,438.8))*43758.54);
  return mix(mix(rnd.x,rnd.y,f.x),mix(rnd.z,rnd.w,f.x),f.y);
}
void main(){
  vec2 p=coord;
  float r=length(p),a=atan(p.y,p.x), q=a/TAU;
  float o=0.;vec3 col=vec3(0.);
  if(kind==0) {
    // 饭团炸开的汤色波纹与白米花边，波前使用实际碰撞半径。
    if(r>1.14)discard;
    float aa=max(.006,fwidth(r));
    float edge=strip(r-.982,.016+aa);
    float ripple=strip(r-.76-.033*sin(9.*a+age*8.),.01+aa);
    float grains=length(vec2(tick(q*24.+age*.45)*.63,(r-.889)*.78));
    float rice=1.-smoothstep(.026,.044+aa,grains);
    float band=glow(r-.925,12.);
    col=mix(vec3(1.,.49,.109),vec3(1.,.963,.73),min(1.,edge+rice));
    col+=vec3(.14,.44,.53)*ripple;
    o=.8*edge+.59*ripple+rice+.39*band+.09*(1.-smoothstep(.55,1.,r));
  } else if(kind==1) {
    // 分镜冻结。铜色画框、电影胶片的双排孔、蓝白冰晶光带。
    vec2 b=abs(p);float box=max(b.x,b.y),t=abs(b.x-b.y);
    if(box>1.13)discard;
    float space=1.-smoothstep(.99,1.,box);
    float outer=strip(box-1.,.008), inner=strip(box-.926,.005);
    float filmBase=strip(box-.965,.043);
    float holes=film(b.x>b.y?p.y:p.x,box-.969,11.);
    float corner=strip(box-1.,.021)*(1.-smoothstep(.135,.264,t));
    float inset=strip(box-.874,.006)*(1.-smoothstep(.022,.09,t));
    float wipe=glow(p.y+1.2-min(2.7,age*4.),11.)*space;
    float ice=strip(tick(8.*p.x),.016)+strip(tick(8.*p.y),.016);
    float seq=tick((b.x>b.y?p.y:p.x)*.82+age*.226);
    float gleam=glow(seq,22.)*glow(box-.993,43.);
    float facet=noise(floor(p*17.)+vec2(0.,12.));
    col=vec3(.071,.511,.962)+ice*.314+facet*.095;
    col=mix(col,vec3(.056,.09,.22),filmBase*.846);
    col+=holes*vec3(1.65,1.27,.659)+outer*vec3(1.46,.794,.251)+vec3(.86,1.,1.)*(inner+inset+wipe+gleam);
    col+=corner*vec3(1.8,.829,.149);
    o=space*(.08+.063*facet+.064*ice)+.59*filmBase+holes*.48+outer+inner*.59+corner+inset+wipe*.69+gleam+.378*glow(box-.995,27.);
  } else if(kind==2 || kind==3) {
    // 视频回放的时间码沿圆周滚动，双生的星轨沿相反方向旋转。
    float phase=age*.133;
    float cut=smoothstep(.018,.05,tick(q*3.+phase));
    float pulse=.5+.5*sin(6.*a+age*4.);
    float rim=strip(r-.975,.019)*cut+strip(r-.919,.007);
    float line=strip(r-.746,.015)*smoothstep(.142,.36,tick(4.*q-phase*2.));
    float slots=film(q-phase,r-.857,51.);
    float flare=glow(r-.961,27.)*(.72+.29*pulse);
    float star=strip(tick(6.*q-phase),.024)*strip(r-.997,.093);
    float field=1.-smoothstep(.625,1.,r);
    col=mix(vec3(.399,.112,.961),vec3(.025,.961,1.),.5+.5*sin(a*2.-age*3.));
    if(kind==3)col=mix(vec3(1.,.427,.127),vec3(.069,.777,1.),.5+.5*cos(a-age*4.));
    col+=vec3(.499,.5,.44)*rim+vec3(.855,.787,.663)*star+slots*.32+flare*.31;
    o=rim+line*.853+slots*.81+flare*.637+star+.178*field;
  } else if(kind==5) {
    // 双生星盘。八枚四角星、两条反向流转的细弧和内接八边形。
    float k=q*8.-age*.69;
    float e=r-1., aa=max(.005,fwidth(r));
    float arc=strip(e+.057,.005+aa)*smoothstep(.037,.22,tick(k+age*1.67));
    float rim=strip(e,.01+aa);
    float spoke=tick(k)*.7854;
    float gem=1.-smoothstep(.27,.34,sqrt(spoke)+sqrt(abs(e+.011))*.85);
    float poly=strip(r*cos(.3927-spoke)-.80,.004+aa);
    float aura=glow(e+.018,16.);
    vec3 sky=mix(vec3(.15,.085,.69),vec3(.07,.77,1.18),.5+.5*cos(3.*a-age*6.));
    col=sky*(.65+.58*aura)+dye*(.81*rim+.55*poly)+vec3(1.34,.92,.38)*(gem+arc);
    o=gem+rim+arc*.93+poly*.63+aura*.45+.14*strip(e+.17,.186);
  } else {
    // 音波、落点与完美节拍。把频谱向内收，保留精确的命中外沿。
    float bass=.5+.5*sin(13.*a-age*14.)*cos(7.*a+age*7.);
    float bars=strip(tick(q*64.),.263)*step(.816-.092*bass,r)*step(r,.917);
    float aa=max(.01,.7*fwidth(r));
    float edge=strip(r-.981,.021+aa);
    float inner=strip(r-.661-.089*sin(a*6.+age*9.),.017+aa)*(.42+.32*cos(a*8.));
    float shine=glow(r-.96,21.);
    col=dye*(1.02+.716*bars)+vec3(.72,.79,.67)*edge+shine*.35;
    o=edge*.8+.557*shine+inner*.653+.452*bars*satur(progress*6.);
  }
  float alpha=satur(o)*life;
  if(alpha<.004)discard;
  gl_FragColor=vec4(col,alpha);
  #include <colorspace_fragment>
}`;

export class Sigils {
  constructor(parent){
    this.parent=parent;this.pool=[];this.plane=new T.PlaneGeometry();
    this.n=0;
  }
  begin(){this.n=0;}
  place(kind,x,z,r,age,life,progress=0,color=[1,1,1],y=.074) {
    if(r<.072||life<.001||this.n>=36)return;
    let obj=this.pool[this.n];
    if(!obj) {
      const material=new T.ShaderMaterial({
        vertexShader:vertex,fragmentShader:fragment,depthWrite:false,transparent:true,
        uniforms:{kind:{value:0},age:{value:0},life:{value:0},progress:{value:0},dye:{value:new T.Vector3()}}
      });
      obj=new T.Mesh(this.plane,material);obj.rotation.x=-Math.PI/2;
      obj.renderOrder=.72;this.pool.push(obj);this.parent.add(obj);
    }
    ++this.n;
    const u=obj.material.uniforms;
    u.kind.value=kind;u.age.value=age;u.life.value=life;u.progress.value=progress;u.dye.value.fromArray(color);
    obj.position.set(x,y,z);obj.scale.setScalar(r*2.56);obj.visible=true;
    return obj;
  }
  dispose(){for(const obj of this.pool)obj.material.dispose();this.plane.dispose();}
  end(){for(let i=this.n;i<this.pool.length;i++)this.pool[i].visible=false;}
}
