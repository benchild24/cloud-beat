import * as T from 'three';

// Small cast-specific details orbit outside the face. One reusable pass, also
// used by the standalone showroom. Their timing is independent of game damage.
export function accents() {
  const uniforms={u:{value:0},kind:{value:0}};
  const geometry=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  geometry.instanceCount=12;
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 p;
      varying float fade,idx;
      uniform float u;
      uniform int kind;
      void main(){
        idx=float(gl_InstanceID);
        float side=mod(idx,2.)*2.-1.;
        float phase=clamp((u-.04*mod(idx,4.))*1.26,0.,1.);
        float a=idx*.937+phase*3.34;
        fade=smoothstep(.03,.28,phase)*(1.-smoothstep(.62,.964,phase));
        vec3 q=vec3(side*(1.14+.52*phase+.28*sin(a)),.24+phase*3.32+.56*cos(a),.89+.49*sin(a));
        if(kind==1){
          q=vec3(side*(1.23+.44*phase),2.+(mod(floor(idx/2.),2.)*2.-1.)*(1.35+.4*phase),.88);
          if(idx>=4.)fade=0.;
        }
        float scale=(kind==1?.54:kind==0?.31:.36)*(.67+.31*cos(a))*fade;
        vec2 stretch=vec2(kind==0?.58:1.,1.);
        float roll=kind==1?0.:.47*sin(a);
        p=position.xy*2.;
        q.xy+=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*position.xy*scale*stretch;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      varying vec2 p;
      varying float fade,idx;
      uniform int kind;
      void main(){
        float r=length(p);
        vec2 q=abs(p);
        float star=1.-smoothstep(.18,.24,q.x*q.y*2.+.206*(q.x+q.y));
        vec3 tint=mod(idx,2.)>.5?vec3(.16,.92,1.):vec3(1.,.45,.21);
        float alpha=star;
        if(kind==0){
          float grain=length(vec2(p.x+.19*p.y*p.y,p.y));
          alpha=1.-smoothstep(.85,.97,grain);
          tint=mix(vec3(.96,.54,.16),vec3(1.,.97,.83),smoothstep(-.88,.09,p.y));
          tint+=.27*star;
        }else if(kind==1){
          vec2 h=p*vec2(mod(idx,2.)*2.-1.,mod(floor(idx/2.),2.)*2.-1.);
          alpha=1.-smoothstep(.12,.2,abs(max(h.x,h.y)-.75));
          tint=vec3(1.,.79,.26);
        }else{
          tint=mix(tint,vec3(1.),1.-smoothstep(.0,.5,r));
        }
        gl_FragColor=vec4(tint,alpha*fade);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  return {mesh,update(kind,u){mesh.visible=u>0&&u<1;uniforms.u.value=u;uniforms.kind.value=kind;},
    dispose(){geometry.dispose();material.dispose();}};
}
