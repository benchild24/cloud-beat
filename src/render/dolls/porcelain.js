import * as T from 'three';

// Coordinates in the blank strip identify the different surface finishes.
// The inset facial features are meshes, including the alternate lid curves.
export function porcelain(uniforms,ink=false,projection=false) {
  return new T.ShaderMaterial({
    uniforms,vertexColors:true,side:ink?T.BackSide:T.DoubleSide,
    transparent:!!projection,defines:{...(ink&&{OUTLINE:1}),
      ...(projection==='starlight'?{STARLIGHT:1}:projection&&{PROJECTION:1})},
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      uniform float edge,expression;
      varying vec2 tile;
      varying vec3 dye,N,point,viewPoint;
      void main(){
        #include <skinbase_vertex>
        vec3 objectNormal=normal;
        #include <skinnormal_vertex>
        vec3 transformed=position;
        bool lens=uv.x>.30 && uv.x<.50 && uv.y>.40 && uv.y<.94;
        bool detail=lens || (uv.y>.965 && uv.x<.52);
        if(detail){
          // Bind-space lift for recessed lid and lip shapes. Cull the previous
          // expression before the outline and colour passes use the same skin.
          int tag=lens?2:int(uv.x/.06+.5);
          int mood=int(expression+.5);
          bool show=tag<=2 ? mood==0 : tag==3 || (tag==4 && mood<=1)
             || (tag>=5 && tag<=7 && tag-4==mood) || (tag==8 && mood==3);
          if(!show){gl_Position=vec4(2.,2.,2.,1.);return;}
          if(tag>=5) transformed.z+=.046;
        }
        // Turn the far orbital plane slightly toward the camera. Sclera,
        // cornea, liner and the surrounding skin share the exact deformation.
        // Fade to the physical surface before either profile is reached.
        if((detail || uv.y<.377) && position.z>.108){
          vec3 temple=normalize(mat3(modelViewMatrix)*mat3(skinMatrix)*vec3(1.,0.,0.));
          float turn=-sign(position.x)*temple.z;
          float threeQuarter=smoothstep(.16,.69,turn)*(1.-smoothstep(.75,.966,turn));
          float x=abs(position.x);
          float falloff=(1.-smoothstep(.315,.457,x))*(1.-smoothstep(.113,.238,abs(position.y-1.156)));
          transformed.z+=.024*threeQuarter*falloff*smoothstep(.069,.329,x);
        }
        #include <skinning_vertex>
        N=normalize(normalMatrix*objectNormal);
        point=position;
        dye=color.rgb;tile=uv;
        #ifdef OUTLINE
          if(detail){gl_Position=vec4(2.,2.,2.,1.);return;}
        #endif
        viewPoint=(modelViewMatrix*vec4(transformed,1.)).xyz;
        #ifdef OUTLINE
          // Extrude in the image plane. Foreshortened faces and nonuniform
          // bone scales otherwise produce heavy lines on only one side.
          float width=edge*length(modelViewMatrix[0].xyz);
          viewPoint.xy+=N.xy*width/max(.83,length(N.xy));
          viewPoint.z-=width*.48;
        #endif
        gl_Position=projectionMatrix*vec4(viewPoint,1.);
      }`,
    fragmentShader:`
      uniform sampler2D portrait;
      uniform float flash,expression,scan,dissolve;
      varying vec2 tile;
      varying vec3 dye,N,point,viewPoint;
      vec3 bakedNormal(vec3 n){
        // A shared sRGB atlas contains a non-colour tangent map in the second
        // tile. Reverse the hardware transfer function for that tile only.
        vec3 texel=texture2D(portrait,tile+vec2(.5,0.)).rgb;
        vec3 bump=sRGBTransferOETF(vec4(texel,1.)).rgb*2.-1.;
        vec3 dx=dFdx(viewPoint),dy=dFdy(viewPoint);
        vec2 stx=dFdx(tile),sty=dFdy(tile);
        vec3 T=dx*sty.y-dy*stx.y;
        T=normalize(T-n*dot(n,T));
        T*=sign(stx.x*sty.y-sty.x*stx.y);
        return normalize(n*bump.z+T*bump.x+cross(n,T)*bump.y);
      }
      void main(){
        bool skin=tile.y<.377;
        bool lens=tile.x>.30 && tile.x<.50 && tile.y>.40 && tile.y<.94;
        bool detail=tile.y>.965 && tile.x<.52;
        bool face=skin||detail||lens;
        vec3 paint=skin||detail?dye:texture2D(portrait,tile).rgb*dye;
        vec3 n=normalize(N);
        if(skin && point.z>.075)n=normalize(mix(n,bakedNormal(n),smoothstep(.075,.211,point.z)));
        float key=dot(n,normalize(vec3(-.52,.67,.65)));
        float grazing=pow(1.-clamp(abs(n.z),0.,1.),2.7);
        float alpha=1.;
        vec3 c;
        #ifdef OUTLINE
          c=paint*vec3(.125,.076,.145)+vec3(.017,.009,.031);
        #else
          float lit=.19*smoothstep(-.31,-.09,key)+.54*smoothstep(-.61,.89,key)+.27*smoothstep(.12,.84,key);
          vec3 light=mix(vec3(.435,.386,.647),vec3(1.16,1.092,1.05),lit);
          bool comb=tile.x<.30 && tile.y>.4 && tile.y<.94;
          bool hair=comb || (tile.y>.965 && abs(tile.x-.94)<.012);
          bool metal=tile.y>.965 && abs(tile.x-.9)<.012;
          c=paint*light;
          float bounce=smoothstep(-.1,.94,n.y+.65*n.x);
          float spot=dot(n,normalize(vec3(-.33,.41,.851)));
          if(skin){
            // Warm penumbra, soft wrap and a peach return at the terminator.
            float wrap=.7*smoothstep(-.68,.97,key)+.30*smoothstep(-.26,.08,key);
            float scatter=1.-smoothstep(.02,.65,abs(key+.19));
            c=paint*mix(vec3(.895,.659,.64),vec3(1.056,1.025,.995),wrap);
            c+=vec3(.086,.022,.014)*scatter+vec3(.049,.026,.019)*max(-n.y,0.);
            c+=vec3(.11,.046,.029)*grazing;
            float nose=(1.-smoothstep(.012,.041,abs(point.x)))*(1.-smoothstep(.009,.043,abs(point.y-1.108)));
            c+=vec3(.042,.027,.018)*nose*pow(max(spot,0.),24.);
          }
          if(detail)c=paint*(.957+.09*lit);
          if(lens){
            // The painted caustic follows the cornea. A small sky reflection
            // travels over it as the head turns, even in the combat projection.
            vec3 reflected=reflect(vec3(0.,0.,-1.),n);
            float windowLight=pow(max(dot(reflected,normalize(vec3(.41,.57,.75))),0.),28.);
            c=paint*(.99+.09*lit)+vec3(.081,.113,.159)*windowLight;
          }
          if(!face && !hair && !metal){
            // Very fine woven diffuse modulation, filtered out at field size.
            vec2 yarn=vec2(point.x+.47*point.z,point.y-.38*point.z)*812.;
            float fade=1.-smoothstep(1.45,3.08,max(fwidth(yarn.x),fwidth(yarn.y)));
            c*=1.+.026*fade*sin(yarn.x)*cos(yarn.y);
            float cloth=1.-smoothstep(.0,.8,abs(n.z));
            c+=paint*vec3(.091,.069,.09)*cloth;
            c+=grazing*mix(vec3(.025,.026,.066),vec3(.38,.275,.204),bounce);
          }
          if(hair){
            // One interrupted halo in head space, crossing the whole fan.
            // Its facets are anchored in azimuth, never in the UV of a lock.
            float a=atan(point.x,point.z+.038);
            float scallop=sin(17.*a+.67)+.47*sin(32.*a-.5)+.19*cos(63.*a);
            float arc=point.y+.051*(1.-cos(a))+.006*scallop-1.565;
            float width=.019+.007*cos(12.*a)+.005*sin(34.*a);
            float aa=clamp(.66*fwidth(arc),.001,.016);
            float facets=.46+.38*sin(14.*a+.49)+.22*cos(37.*a)+.14*sin(71.*a);
            float band=1.-smoothstep(width-aa,width+aa+.005,abs(arc));
            float glint=1.-smoothstep(.002,.009+aa,abs(arc-.033-.004*sin(a*49.)));
            float shine=band*(.055+.945*smoothstep(.13,.81,facets))+.82*glint*smoothstep(.51,.85,facets);
            float glow=1.-smoothstep(.012,.088,abs(arc));
            float sky=.42+.58*smoothstep(-.38,.76,key);
            float satin=.64+.36*smoothstep(.07,.74,n.z);
            c=paint*mix(vec3(.52,.484,.753),vec3(1.17,1.113,1.11),.67*lit+.33*sky);
            float radius=length(point.xz+vec2(0.,.04));
            float halo=(1.-smoothstep(.56,.72,radius))*(.6+.4*smoothstep(-.81,.25,cos(a)));
            c+=(.238*shine+.047*glow)*halo*satin*sky*(vec3(.49,.51,.74)+paint*.8);
            c+=mix(vec3(.036,.042,.094),vec3(.35,.263,.21),bounce)*grazing*.56;
            c+=paint*vec3(.038,.074,.135)*max(-n.y,0.);
          }
          if(metal)c+=vec3(.66,.47,.147)*smoothstep(.84,.989,spot);
          #ifdef STARLIGHT
            // 星尘贴在蒙皮上，面部留出眼睛与表情。靛蓝暗部衬出天青色轮廓。
            float wave=.5+.5*sin(point.y*3.8+point.x*2.6-scan*2.);
            vec3 sky=mix(vec3(.112,.037,.46),vec3(.012,.41,.81),wave);
            vec2 p=point.xy*10.+point.z*vec2(3.,-2.);
            float seed=fract(sin(dot(floor(p),vec2(41.13,71.7)))*4375.1);
            float spark=step(.87,seed)*(1.-smoothstep(.035,.16,length(fract(p)-.5)));
            vec3 rim=vec3(.31,.94,1.4)*(.65+.35*wave);
            c=mix(c*vec3(.66,.85,1.16),sky,face?.16:.51);
            c+=rim*(grazing*1.22+(face?0.:spark*(.65+.48*cos(scan*5.+seed*124.))));
            alpha=(.66+.15*grazing+(face?.16:0.))*dissolve;
          #elif defined(PROJECTION)
            // Horizontal lines stay aligned across the body, clothes and hair.
            float line=sin(viewPoint.y*93.-scan*7.);
            float pass=pow(.5+.5*cos(viewPoint.y*5.-scan*5.4),12.);
            vec3 rim=mix(vec3(.10,.88,1.12),vec3(.73,.38,1.27),.5+.5*sin(point.y*4.+scan));
            c=mix(c,vec3(.035,.39,.88),face?.22:.55)*(.90+.21*line);
            c+=rim*(.61*pass+1.43*grazing)+vec3(.025,.072,.13);
            alpha=(.60+.15*line+.21*grazing+(face?.08:0.))*dissolve;
          #endif
        #endif
        gl_FragColor=vec4(mix(c,vec3(1.,.84,.68),flash),alpha);
        #include <colorspace_fragment>
      }`
  });
}
