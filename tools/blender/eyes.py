"""Orbital inserts, lid margins and expression shapes in the local head frame."""
from math import pi, sin, cos, sqrt

# centre, opening radii, outer corner lift, lower arc, iris radii, iris lift
EYES = {
    'whale':  (.178,-.203,.112,.090,-.006,.95,.088,.102,.003),
    'claude': (.177,-.189,.110,.087, .001,.91,.087,.100,.004),
    'gpt':    (.179,-.194,.112,.086, .006,.95,.090,.100,.002),
    'gemini': (.177,-.198,.109,.094, .001,.96,.089,.105,.003)
}


def face(S, hero, lite, sweep, brow, ink):
    whale, artist, dragon, twins = [hero==s for s in EYES]
    cx, cy, width, height, tilt, drop, rx, ry, lift = EYES[hero]
    umber = S.rgb('96434c' if not dragon else '944364')
    cocoa = S.rgb('592038' if not artist else '772932')
    blush = S.rgb('df8a7b')
    cream = S.rgb('fffdf6')
    count = 18 if lite else 32
    for k in (-1,1):
        # The top and bottom rims have different curvature and cant. Keep the
        # cornea inside the opening even at the sharply raised outer corner.
        h = height*(1+(.049*k if artist else .035*k if twins else 0))
        def bounds(u):
            arc = max(0,1-u*u)
            line = cy + tilt*u + .003*u*u
            top = h*arc**.50*(1+.064*u)
            bottom = drop*h*arc**.52*(1-.025*u)
            return line-bottom, line+top

        def eye_z(x,y):
            u = (k*x-cx)/width
            lo,hi = bounds(u)
            b = max(0,4*(y-lo)*(hi-y)/(hi-lo+.00001)**2)
            return S.front(x,y)+.0031+.015*b*max(0,1-u*u)

        def patch(lens=False):
            pts, colors, faces, tex = [], [], [], []
            steps = (8 if lite else 14) if lens else (6 if lite else 10)
            # Eye white and the iris have separate, nested curved surfaces.
            # The lens is trimmed here, which also works in plain GLB viewers.
            for i in range(count+1):
                a = -cos(pi*i/count)
                x = k*(cx-.005+rx*a) if lens else k*(cx+width*a)
                u = (k*x-cx)/width
                lo,hi = bounds(u)
                y0 = cy+lift
                if lens:
                    span = ry*sqrt(max(.00001,1-a*a))
                    lo,hi = max(lo,y0-span), min(hi,y0+span)
                for j in range(steps+1):
                    y = S.mix(lo,hi,j/steps)
                    z = eye_z(x,y)
                    if lens:
                        b = (y-y0)/ry
                        z += .0028+.0045*(1-a*a-b*b)
                        tex.extend([.5+.5*a*k,.5-.5*b])
                        colors.append(cream.lerp(S.rgb('ffffff'),.85))
                    else:
                        shadow = .31*S.fade((j/steps-.61)*2.6)+.11*u**4
                        colors.append(cream.lerp(S.rgb('b883ad'),shadow))
                    pts.append((x,y,z))
                    if i and j:
                        m = len(pts)-1
                        face = (m-steps-2,m-1,m,m-steps-1)
                        faces.append(face if k==1 else tuple(reversed(face)))
            obj = S.mesh('Iris • curved lens' if lens else 'Sclera • orbital cup',pts,faces,colors,False)
            S.export(obj,'Head',('lensL' if k<0 else 'lensR') if lens else 'eye')
            if lens:
                S.parts[-1]['uv'] = [round(t,6) for t in tex]
                uv = obj.data.uv_layers.new(name='Iris')
                for loop in obj.data.loops:
                    i = 2*loop.vertex_index
                    uv.data[loop.index].uv = (tex[i],1-tex[i+1])
        patch()
        patch(True)

        # A closed, lenticular strip follows the lid. Its width is measured
        # perpendicular to the actual curve so it stays full on the outer turn.
        def line(name, path, tint, material='eye', depth=.49, smooth=False):
            guide = [(x,y,S.front(x,y)+z,r,max(.0003,r*depth)) for x,y,z,r in path]
            sweep(name,guide,tint,material,axis=(0,1,0),n=5 if lite else 7,
                  sub=int(smooth and not lite),budget=145 if smooth else 0)
        def edge(u,upper=True):
            return k*(cx+width*u),bounds(u)[upper]
        top,fold,bottom,corner,shade = [],[],[],[],[]
        for j in range(count+1):
            t = j/count
            u = -cos(pi*t)
            x,y = edge(u)
            w = .0008+(.0082 if whale else .0088)*sin(pi*t)**.76
            w += .0039*S.bell((t-.734)/.155,0)+.0018*S.fade((t-.85)/.15)
            top.append((x,y+.004-.006*S.fade((t-.89)/.11),.009,w))
            if .19<t<.77:
                fold.append((x,y+.031+.002*sin(6*t),.003,.0003+.00073*sin(pi*(t-.19)/.58)))
                shade.append((x,y+.018,.004,.001+.0024*sin(pi*(t-.17)/.62)))
            x,y = edge(u,False)
            bottom.append((x,y,.005,.00021+.00112*sin(pi*t)**.66))
            if t>.58:
                corner.append((x,y+.002*S.fade((t-.9)/.1),.007,.00031+.0018*S.fade((t-.58)/.32)))
        line('Lid • rose shadow',shade,S.rgb('e49383'))
        line('Upper eyelid • velvet',top,ink,depth=.77)
        line('Supratarsal fold',fold,S.rgb('bc635c'))
        line('Lower rim',bottom,S.rgb('c88881'))
        line('Outer waterline',corner,cocoa)
        for j,u in enumerate((.855,.669)):
            x,y = edge(u)
            length = (.028,.017)[j]
            turn = (.011,.016)[j]
            path = []
            for s in (0,.24,.52,.8,1):
                path.append((x+k*s*length,y+.003+turn*s**1.9,.010+.018*s,
                             (.008-.002*j)*(1-s)**.86+.00025))
            line('Lash • swept tip',path,ink,depth=.71,smooth=True)
        # A short reflected arc on the ink is visible without a second outline.
        line('Lid • reflected colour',[(x,y+.004,z+.011,.002*sin(pi*j/10)+.0002)
             for j,(x,y,z,r) in enumerate(top[int(.38*count):int(.38*count)+11])],
             ink.lerp(brow,.53))

        eyebrow = []
        for j in range(15):
            t = j/14
            x = k*(.097+.168*t)
            y = (-.046-.014*t+.017*sin(pi*t) if whale else
                 -.044+.002*t+.023*sin(pi*t)+.008*k if artist else
                 -.068+.021*t+.02*sin(pi*t) if dragon else
                 -.045+.004*t+.019*sin(pi*t)-.009*k)
            eyebrow.append((x,y,.004,.0008+(.0062 if dragon else .0058)*sin(pi*t)**.69*(1.27-.49*t)))
        line('Brow',eyebrow,brow,'detail')
        freckles = [(.197,-.212),(.222,-.203),(.253,-.217),(.273,-.196),(.236,-.23)]
        for j,(a,b) in enumerate(freckles if artist else [(.219,-.225),(.234,-.222),(.248,-.219)]):
            x = k*a
            y = b-.084+(.006*sin(4*j+k) if artist else 0)
            d = (.0016+.0009*sin(2*j)) if artist else .0047 if dragon else .0075
            q = .0031 if artist else .0022
            path = [(x+k*t*d*.6,y+t*d,S.front(x+k*t*d*.6,y+t*d)+.003,q*(1-.36*t*t)) for t in (-1,-.48,.48,1)]
            sweep('Freckles' if artist else 'Blush',path,
                  S.rgb('bd654b') if artist else S.rgb('ef9396'),'detail',n=6,sub=0)
        # Hide alternate curves under the skin in viewers without our shader.
        for mode in ('blink','joy','ouch'):
            path = []
            steps = 11 if lite else 16
            for j in range(steps+1):
                t = j/steps
                x = k*(cx+.112*(2*t-1))
                y = cy+tilt*(t-.5)+(-.024*sin(pi*t) if mode=='blink' else
                               .04*sin(pi*t) if mode=='joy' else .069*(t-.5))
                if mode=='ouch':
                    x = k*(.114+.154*abs(2*t-1))
                path.append((x,y,-.039,.001+.010*sin(pi*t)**.65))
            line('Lid • '+mode,path,ink,mode)

    # Offset curves and corner heights keep the smile readable at field scale.
    for mode in ('mouth','pain'):
        path = []
        for j in range(29):
            u = j/14-1
            x = (.032 if whale else .041 if artist else .035 if dragon else .042)*u
            y = (-.334+.012*u*u if whale else
                 -.326+.014*u*u+.003*u-.002*cos(pi*u) if artist else
                 -.326+.006*u+.01*u*u+.002*u**3 if dragon else
                 -.327+.009*u*u+.012*(1-abs(sin(pi*u))**1.28))
            if mode=='pain': y = -.295-.014*u*u
            r = .00085+.00323*(1-u*u)**.53
            path.append((x,y,S.front(x,y)+(.004 if mode=='mouth' else -.039),r,r*.91))
        sweep('Smile • '+mode,path,umber if not dragon else cocoa,mode,axis=(0,1,0),n=8,sub=0)
    pts, colors = [], []
    for j in range(7):
        for i in range(19):
            u, v = i/9-1, j/6
            x = .047*u
            y = -.302+.004*u*u-(.048*(1-u*u)**.64+.002)*v
            pts.append((x,y,S.front(x,y)-.038))
            colors.append(S.rgb('913343') if v<.6 else S.rgb('f98480'))
    faces = [(i,i+19,i+20,i+1) for i in range(114) if i%19!=18]
    S.export(S.mesh('Laugh',pts,faces,colors,False),'Head','joy')
