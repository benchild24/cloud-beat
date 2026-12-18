"""Retopologised costume, coiffure and facial features for sculpt.py."""
from math import sin, cos, pi, atan2
from mathutils import Vector

TAU = pi*2
PALETTES = {
    # Dark cloth, warm lining, brow, lash
    'whale':  ('232846','fff1dc','553651','281c37'),
    'claude': ('5e2e3a','fff1cf','a24427','341722'),
    'gpt':    ('45346b','fff5ec','815183','331d42'),
    'gemini': ('29205e','ebeaff','423277','271940')
}

def tailor(lib, hero, field):
    global S, lite, id_, navy, cream, gold
    S, lite, id_ = lib, field, hero
    navy, cream, brow, ink = map(S.rgb, PALETTES[hero])
    gold = S.rgb('ffbf65')
    from eyes import face
    from coiffure import hairdo
    face(S, hero, lite, sweep, brow, ink)
    hairdo(S, hero, lite)
    clothes()
    if hero=='claude': beret()
    if hero=='whale': bonnet()

def sweep(name, path, colors, surface='silk', bone='Head', bind=None,
          axis=(1,0,0), n=10, sub=1, budget=0):
    # Thin lid margins, lip contours and the limbs.
    pts, tint = [], []
    u = Vector(axis).normalized()
    for j, p in enumerate(path):
        t = j/(len(path)-1)
        a, b = path[max(j-1,0)], path[min(len(path)-1,j+1)]
        tangent = (Vector(b[:3])-Vector(a[:3])).normalized()
        v = tangent.cross(u).normalized()
        u = v.cross(tangent).normalized()
        for i in range(n):
            phi = TAU*i/n
            w, f = cos(phi), sin(phi)
            pts.append(Vector(p[:3])+u*w*p[3]+v*f*(p[4] if len(p)>4 else p[3]))
            tint.append(colors(t,w,f) if callable(colors) else colors)
    faces = S.grid(n,len(path))
    faces += [tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))]
    obj = S.mesh(name,pts,faces,tint)
    if sub:
        S.subd(obj,sub)
    S.export(obj,bone,surface,bind=bind,budget=budget)

def beret():
    # An asymmetric wool crown, with a turned-under edge and compression folds
    # beside the leather sweatband. Local coordinates on the existing Beret bone.
    rows = [(-.083,.32,.31,'4b2433'),(-.068,.43,.425,'582335'),(-.026,.48,.467,'743139'),
            (-.006,.485,.468,'672436'),(.004,.493,.477,'ffb059'),(.013,.493,.478,'ffbb62'),
            (.018,.489,.474,'a43721'),(.029,.511,.491,'8d2f23'),(.065,.54,.51,'b83d26'),
            (.134,.525,.50,'c34327'),(.203,.432,.419,'ec6330'),(.238,.283,.279,'f47639'),
            (.251,.106,.118,'e55827'),(.253,.035,.046,'be3b27')]
    pts, colors, n = [], [], 64
    for y,w,d,tone in rows:
        for i in range(n):
            a = TAU*i/n
            h = S.fade(y/.24)
            ease = S.bell((y-.082)/.066,0)
            crease = .5*sin(6*a+1.2*h)+.4*cos(9*a-2*h)+.1*sin(16*a)
            q = 1+.028*ease*crease
            pts.append((w*sin(a)*q-.121*h-.012, y+.014*ease*crease-.016*h*cos(a),d*cos(a)*q-.037*h))
            colors.append(S.rgb(tone)*(1+ease*.14*crease))
    faces = S.grid(n,len(rows))+[tuple(range(n)),tuple(range(len(pts)-n,len(pts)))]
    obj = S.mesh('Wool felt • turned rim',pts,faces,colors)
    S.subd(obj,2)
    S.export(obj,'Beret','cloth',budget=2048 if lite else 5730)

def bonnet():
    # Each pleat has depth, a return behind the fold, warm rolled piping and
    # a second navy band at the roots. All coordinates follow the head arc.
    pts, colors = [], []
    rows = [(.458,-.034,'1c2144'),(.49,.044,'22234e'),(.516,.051,'414b83'),
            (.52,.044,'fed7a4'),(.527,.031,'fff5db'),(.584,.012,'fff8ef'),
            (.604,.028,'f9d9bd'),(.61,.024,'fffaf0'),(.613,.001,'fff1dc'),
            (.597,-.011,'f6dfd1'),(.523,-.028,'dfb9ab'),(.487,-.052,'484479')]
    n = len(rows)
    steps = 124
    for j in range(steps+1):
        t = j/steps
        a = (t-.5)*2.83
        for r,z,tone in rows:
            scallop = S.fade((r-.51)/.10)
            wave = cos(15*TAU*t)
            fold = cos(30*TAU*t+a*.44)
            d = r+.018*scallop*wave+.005*fold*scallop
            # The hair is fuller toward the ears. Roll the last folds back.
            pts.append((sin(a)*d*1.021,cos(a)*d-.032,
                        .172+z+.029*scallop*fold+.026*abs(sin(a))**3))
            colors.append(S.rgb(tone)*(1+scallop*(.10*wave+.17*fold)))
    faces = S.grid(n,steps+1)+[tuple(range(n)),tuple(range(len(pts)-n,len(pts)))]
    obj = S.mesh('Gathered lace • headband',pts,faces,colors)
    S.subd(obj,1)
    S.export(obj,'Head','cloth',budget=2354 if lite else 5820)

def clothes():
    whale, artist, twin = id_=='whale', id_=='claude', id_=='gemini'
    # Single branching quad cage. Cut matching 16-edge armholes out of the
    # torso and bridge each towards the deltoid, elbow, wrist and palm.
    n = 24
    body = [( .346,.134,.104),(.489,.202,.139),(.575,.184,.139),
            (.652,.181,.134),(.71,.183,.137),(.779,.194,.123),
            (.837,.161,.098),(.854,.118,.081),(.87,.083,.069),
            (.89,.069,.065),(.924,.071,.064),(.955,.105,.089),(.996,.138,.11)]
    pts, colors, sleeve = [], [], []
    skin = S.rgb('ffdac0')
    fabric = navy if whale else cream if artist else S.rgb('6971dc') if twin else S.rgb('eee1ff')
    for j,(y,w,d) in enumerate(body):
        for i in range(n):
            a = TAU*i/n
            pts.append((w*sin(a),y,.013+d*cos(a)))
            colors.append(fabric if j<7 else skin.lerp(S.rgb('c16c6c'),.2+.46*S.fade((y-.85)/.083)))
            sleeve.append(0.)
    faces = [q for q in S.grid(n,len(body)) if not
             (q[0]//n in [4,5] and 3<=q[0]%12<9)]
    faces += [tuple(reversed(range(n))),tuple(range(len(pts)-n,len(pts)))]
    for k,side in [(-1,'L'),(1,'R')]:
        def index(l,j):
            return j*n+(l*k)%n
        last = [index(i,4) for i in range(3,10)]+[index(9,5)]
        last += [index(i,6) for i in range(9,2,-1)]+[index(3,5)]
        # y, lateral centre, front, x and z radii, shoulder inclination,
        # gathers. The wrist is narrower than the heel of the hand.
        rings = [
            (.761,.183,.028,.058,.079,.076,.004),
            (.749,.209,.037,.076,.088,.052,.006),
            (.72,.225,.041,.079,.084,.029,.006),
            (.681,.231,.043,.067,.073,.013,.003),
            (.648,.234,.045,.056,.063,.001,.002),
            (.63,.234,.046,.057,.062,0,.006),
            (.603,.237,.046,.068,.075,0,.005),
            (.566,.239,.047,.071,.073,0,.005),
            (.548,.24,.048,.057,.058,0,.003),
            (.531,.242,.049,.038,.039,0,0),
            (.512,.244,.052,.026,.027,0,0),
            (.494,.245,.054,.032,.032,0,0),
            (.474,.249,.059,.037,.034,0,0),
            (.448,.249,.057,.033,.029,0,0),
            (.435,.246,.055,.021,.019,0,0),
            (.43,.244,.054,.008,.007,0,0)]
        for j,(y,x,z,w,d,tilt,fold) in enumerate(rings):
            loop = []
            for i in range(16):
                a = TAU*(i-3)/16
                u, v = -cos(a), -sin(a)
                t = cos(6*a+.7*j)
                # Soft upper arm, a short, full forearm and a round mitten.
                fullness = 1.14 if j<8 else 1.03 if j<11 else 1.21
                w0, d0 = w*fullness, d*fullness
                loop.append(len(pts))
                pts.append((k*(x+u*(w0+t*fold)),y+tilt*u+.49*fold*sin(a*3),z+v*(d0+t*fold)))
                fabric_tint = fabric*(.94+.055*t+.035*cos(3*a+j*.4))
                colors.append(fabric_tint if j<10 else skin.lerp(S.rgb('f39486'),.14+.35*S.fade((j-11)/4)))
                sleeve.append(1.)
            for i in range(16):
                h = (i+1)%16
                faces.append((last[i],last[h],loop[h],loop[i]))
            last = loop
        faces.append(tuple(last))
        sweep('Thumb '+side,[(k*.242,.489,.067,.014),(k*.224,.48,.079,.016),
              (k*.222,.467,.089,.014),(k*.227,.458,.088,.006)],skin,'detail','Pivot',
              'Elbow'+side,n=8,budget=64 if lite else 224)
        leg = [(k*.118,.418,0,.077,.071),(k*.132,.337,.006,.087,.08),
               (k*.136,.269,.005,.079,.071),(k*.136,.213,.008,.073,.074),
               (k*.136,.188,.005,.075,.071),(k*.136,.162,-.001,.08,.077),
               (k*.136,.122,-.009,.064,.064),(k*.136,.078,.004,.046,.043)]
        sweep('Stocking '+side,leg,cream,'cloth','Pivot','leg'+side,n=14,budget=380 if lite else 938)
    obj = S.mesh('Shoulder to fingertips', pts, faces, colors)
    mask = obj.data.attributes.new('Sleeve','FLOAT','POINT')
    mask.data.foreach_set('value',sleeve)
    S.subd(obj,1 if lite else 2)
    S.export(obj,'Pivot','cloth',bind='blouse',budget=2976 if lite else 8380)
    S.parts[-1]['mask'] = [round(v.value,5) for v in obj.data.attributes['Sleeve'].data]

    # Rolled collar, gold piping and returning inner hem. Each surface loops
    # back under the edge so that both a profile and an underside have depth.
    def lathe(name,rows,color,material,bind,n,fold,cap,uv=False):
        pts, colors = [], []
        for j,(y,w,d,v,amp) in enumerate(rows):
            for i in range(n):
                phi = TAU*(i/n-.5)
                a = phi*fold+(.19*sin(phi*4)+.4*cos(5*phi))*(1-v)
                pleat = .82*cos(a)+.24*cos(2*a)
                q = 1+amp*pleat
                dip = v**2*(.021*cos(phi)-.007*cos(3*phi)+.009*cos(a))
                if bind=='Body':
                    dip = -.021*cos(phi)+.008*cos(4*phi)
                pts.append((w*q*sin(phi),y+dip,.01+d*q*cos(phi)))
                colors.append(color*(.94+.06*pleat-.12*abs(amp)*max(0,-pleat)))
        faces = [tuple(reversed(face)) for face in S.grid(n,len(rows))]
        obj = S.mesh(name,pts,faces,colors,False)
        if uv:
            attr = obj.data.attributes.new('Length','FLOAT','POINT')
            attr.data.foreach_set('value',[r[3] for r in rows for i in range(n)])
        S.subd(obj,1)
        S.export(obj,'Pivot',material,bind=bind,budget=cap)
        if uv:
            S.parts[-1]['uv'] = [v for vertex,attr in zip(obj.data.vertices,obj.data.attributes['Length'].data)
                                 for v in (.5+atan2(vertex.co.x,-vertex.co.y-.01)/TAU,attr.value)]

    lathe('Scalloped collar',[(.867,.071,.073,0,0),(.884,.078,.079,0,0),(.892,.094,.088,0,0),
        (.877,.143,.128,0,.012),(.847,.19,.146,0,.023),(.823,.214,.167,0,.031),
        (.82,.209,.165,0,.032),(.835,.166,.135,0,.023)],cream,'cloth','Body',40,10,560 if lite else 1460)
    lathe('Collar piping',[(.831,.209,.165,0,.031),(.826,.216,.171,0,.032),
        (.818,.213,.169,0,.032),(.817,.205,.162,0,.032)],gold,'gold','Body',40,10,244 if lite else 670)
    if whale:
        return
    lathe('Bodice and overskirt',[(.85,.078,.07,0,0),(.836,.131,.095,.057,.003),
        (.806,.188,.132,.119,.011),(.753,.223,.158,.178,.015),(.698,.206,.155,.245,.021),
        (.659,.205,.158,.282,.008),(.641,.204,.157,.297,.003),(.602,.205,.158,.344,.001),
        (.588,.216,.166,.354,.014),(.549,.243,.191,.418,.036),(.482,.272,.218,.538,.052),
        (.408,.308,.239,.642,.056),(.329,.36,.274,.759,.063),(.255,.405,.307,.876,.065),
        (.211,.431,.32,.957,.079),(.195,.433,.321,.995,.084),(.191,.43,.319,1,.085),
        (.194,.421,.31,.999,.085),(.218,.4,.296,.969,.082)],
        S.rgb('ffffff'),'brocade','skirt',80,16,3450 if lite else 9120,True)
    lathe('Gathered underdress',[(.259,.36,.27,.76,.062),(.209,.405,.295,.922,.085),
        (.181,.433,.319,.979,.084),(.166,.435,.319,1,.09),(.162,.428,.314,1,.095),
        (.173,.415,.302,1,.094),(.196,.392,.285,1,.076)],
        cream,'cloth','Flounce',80,16,1336 if lite else 3690)
    lathe('Underdress piping',[(.178,.435,.32,1,.089),(.17,.442,.323,1,.094),
        (.163,.44,.32,1,.094),(.159,.434,.316,1,.095)],gold,'gold','Flounce',
        80,16,640 if lite else 1680)
