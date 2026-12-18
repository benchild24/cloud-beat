"""Layered coiffures. All guides are in Head space, with +Z toward the face.
The crown is an underlay. Visible locks have a broad, shallow folded face, a
turned edge, a concave return and an independent point, including on field LOD.
"""
from math import sin, cos, pi, sqrt
from mathutils import Vector

# Shadow, local colour, sky-facing colour, translucent ends.
DYES = {
    'whale':  ('191940','273b8b','4869cb','73c9ff'),
    'claude': ('782138','c84b25','f78136','ffca6f'),
    'gpt':    ('4d387b','9881c9','d5bbf4','f9deff'),
    'gemini': ('211352','4141ba','6966f9','bb87ff')
}
# Azimuth, elevation, angular half-width. The bends of the guides and the
# split between the ends are drawn separately for each parting.
FRINGE = {
    'whale': [
        (-.37,-.50,-.69,-.90,-.82,-.117,.307),
        (.35,.54,.73,.88,.77,-.098,.337),
        (-.25,-.30,-.39,-.59,-.694,.034,.269),
        (.18,.35,.46,.54,.657,.068,.297),
        (.03,-.078,-.146,-.133,.047,-.103,.242),
        (.13,.164,.224,.265,.203,.051,.162),
        (-.24,-.206,-.267,-.316,-.281,.071,.076),
        (.07,-.007,-.08,-.071,.093,-.051,.079)
    ],
    'claude': [
        (-.69,-.819,-.944,-.91,-.786,-.083,.31),
        (-.19,.37,.74,.96,.815,-.14,.386),
        (-.51,-.633,-.601,-.65,-.503,.084,.241),
        (-.43,-.16,.248,.49,.718,.075,.367),
        (-.35,-.32,-.135,.085,.426,.046,.276),
        (-.35,-.409,-.383,-.28,-.14,.147,.131),
        (-.24,-.08,.30,.534,.613,.036,.081),
        (-.39,-.338,-.211,-.035,.239,.029,.084)
    ],
    'gpt': [
        (-.21,-.52,-.785,-.936,-.862,-.166,.344),
        (.45,.637,.80,.99,.854,-.128,.34),
        (.06,-.24,-.42,-.596,-.744,.089,.265),
        (.33,.46,.493,.66,.733,.048,.272),
        (.31,.15,-.019,-.105,-.329,-.029,.241),
        (.395,.382,.26,.338,.51,.197,.157),
        (.117,-.058,-.28,-.378,-.506,.105,.083),
        (.367,.179,.087,.038,-.141,-.052,.068)
    ],
    'gemini': [
        (-.45,-.61,-.813,-.847,-.76,-.169,.361),
        (.53,.72,.91,.84,.78,-.105,.343),
        (-.36,-.52,-.45,-.473,-.657,.126,.274),
        (.23,.324,.48,.55,.696,.116,.256),
        (-.14,-.055,-.194,-.195,-.066,-.038,.239),
        (.086,.201,.184,.002,.159,-.065,.208),
        (.211,.31,.359,.386,.49,.063,.091),
        (-.154,-.14,-.312,-.365,-.285,.019,.089)
    ]
}

def spline(guide, t):
    n = len(guide)-1
    i = min(int(n*t), n-1)
    u = t*n-i
    a,b,c,d = [guide[min(n,max(0,i+j))] for j in (-1,0,1,2)]
    return tuple(y+.5*u*((z-x)+u*((2*x-5*y+4*z-w)+u*(3*y-3*z+w-x))) for x,y,z,w in zip(a,b,c,d))


def hairdo(S, hero, lite):
    whale, artist, dragon, twin = [hero==name for name in DYES]
    shadow, local, day, end = map(S.rgb,DYES[hero])
    # Upper fan is convex. The narrow return folds under the edge instead
    # of mirroring the front. A small off-centre crest catches diffuse light.
    section = ([(-1,0),(-.79,.56),(-.28,.96),(.31,.85),(.84,.38),(1,0),(.28,-.35),(-.57,-.28)]
        if lite else [(-1,0),(-.962,.23),(-.79,.56),(-.52,.86),(-.28,.96),(.02,.905),
        (.31,.85),(.62,.67),(.84,.38),(.97,.12),(1,0),(.87,-.17),(.28,-.35),(-.57,-.28),(-.92,-.14)])
    def sheet(name, evaluate, seed, bind=None, slim=False, length=1, dye=end):
        rows = round((13 if lite else 21)*length)
        if slim:
            rows = max(8,int(rows*.75))
        samples = section if not slim else [(-1,0),(-.52,.84),(.24,.91),(.86,.36),(1,0),(0,-.41)]
        n = len(samples)
        pts, tint, comb = [], [], []
        for j in range(rows+1):
            t = j/rows
            for u,v in samples:
                x,y,z = evaluate(t,u,v)
                pts.append((x,y,z))
                # Vary the broad masses and the cool return along their width.
                # Do not paint a specular stripe down the axis of a lock.
                f = S.fade((v+.21)/1.2)
                light = .38+.38*f+.125*cos(seed*3.32)+.13*sin(t*4+seed)
                c = shadow.lerp(local,S.clamp(light))
                q = (.067+.46*f+.17*cos(seed*2.7)+.056*u)*(.22+.78*S.fade(t/.41))
                c = c.lerp(day,S.clamp(q))
                c = c.lerp(dye,(.12+.64*f)*S.fade((t-.44)/.59)*(.98 if y<-.3 else .51))
                if slim:
                    c = c.lerp(day,.09).lerp(dye,.035+.21*t*t)
                tint.append(c)
                comb.extend([.5+.5*u,t])
        # Fair the edges along the flow, never across the fold. The inner
        # return at a tight curl needs a shorter arc than the outside edge.
        pts = list(map(Vector,pts))
        for _ in range(1 if name.startswith('Bangs') else 3):
            pts = pts[:n]+[.22*prev+.56*p+.22*nxt for prev,p,nxt in
                            zip(pts,pts[n:],pts[2*n:])]+pts[-n:]
        faces = S.grid(n,rows+1)+[tuple(reversed(range(n))),tuple(range(n*rows,n*(rows+1)))]
        obj = S.mesh(name,pts,faces,tint)
        obj.data.attributes.new('Comb','FLOAT2','POINT').data.foreach_set('vector',comb)
        # Keep the designed edge loops. The points are sampled from cubics,
        # so silhouette detail doesn't depend on the topology simplifier.
        S.export(obj,'Head','locks',bind=bind)

    # Cut back at the hairline, higher at the brow and lower at the occiput.
    pts, colors = [], []
    n, rows = (44,12) if lite else (80,18)
    for j in range(rows):
        for i in range(n):
            a = 2*pi*i/n
            bottom = -.49+1.15*S.fade((cos(a)+.115)/.96)-.46*S.fade(-cos(a)*1.6)
            phi = S.mix(bottom,1.564,j/(rows-1))
            fold = .008*cos(6*a+phi*2)+.004*sin(11*a-phi*2.7)
            r = .473+fold-.037*S.fade((-phi-.29)/.72)
            pts.append(((r+.013)*sin(a)*cos(phi),(.448+fold)*sin(phi),-.035+r*cos(a)*cos(phi)))
            colors.append(shadow.lerp(local,.35+.17*sin(phi)+.08*cos(6*a+phi*2)))
    crown = S.mesh('Underlayer • cut hairline',pts,S.grid(n,rows)+[tuple(range(n*(rows-1),n*rows))],colors)
    S.export(crown,'Head','silk',budget=490 if lite else 965)

    for i,(root,temple,mid,turn,point,angle,width) in enumerate(FRINGE[hero]):
        # The fringe turns back toward the brow before the tapered end.
        angle -= (.105 if i>=2 else .081) + (.084 if whale and i in (4,7) else 0)
        slim = i>=6
        raised = [.003,.008,.021,.027,.038,.046,.054,.064][i]
        guide = [(root,1.519,.77*width), (temple,1.092+.029*cos(i),width*1.24),
                 (mid,.61+angle*.32,width*1.14),(turn,.213+.76*angle,width*.63),
                 (point,angle,.0005)]
        def fringe(t,u,v):
            a,phi,w = spline(guide,t)
            w = max(.0002,w)
            # Tilt and curl the hem of the fan. Narrow graces cut across a
            # broad lock and break free over the brow.
            w *= 1-.24*S.fade((t-.67)/.33)
            a += w*u
            phi += (.038*sin(i*3.34+.7)+.046*(point-turn))*u*sin(pi*t)
            taper = max(.0001,1-t**5)**.69
            d = (.037 if slim else .055)*taper
            r = .479+(.018+raised)*S.fade(t/.43)+d*v*sin(pi*t*.83)
            r -= (.065+.88*raised)*S.fade((t-.61)/.39)
            y = r*sin(phi)-(.05 if artist else .006)*(1-S.fade(t/.59))
            return ((r+.019)*sin(a)*cos(phi),y,-.023+(r-.012*S.fade(t/.68))*cos(a)*cos(phi))
        sheet('Bangs • %02d'%i,fringe,i,slim=slim,length=1.22)

    def blade(name, guide, seed, bind=None, side=1, slim=False, length=1, dye=end):
        # Transport a frame from the broad middle in both directions. A
        # projection from a fixed horizontal axis flips at an upward hook.
        frames = {}
        steps = 60
        def orient(i, previous):
            t = i/steps
            roll = spline(guide,t)[5]
            a = Vector(spline(guide,max(0,t-.001))[:3])
            b = Vector(spline(guide,min(1,t+.001))[:3])
            tangent = (b-a).normalized()
            target = Vector((-sin(roll),0,cos(roll)))
            target -= tangent*target.dot(tangent)
            if previous is None:
                normal = target.normalized()
            else:
                old, normal = frames[previous]
                normal = old.rotation_difference(tangent) @ normal
                if target.dot(normal)>.22:
                    normal = normal.lerp(target.normalized(),.13).normalized()
            frames[i] = tangent, normal
        half = steps//2
        orient(half,None)
        for direction in (-1,1):
            for i in range(1,half+1):
                m = half+direction*i
                orient(m,m-direction)
        def sample(t,u,v):
            x,y,z,w,d,roll = spline(guide,t)
            i = min(int(t*steps),steps-1)
            tangent,normal = [a.lerp(b,t*steps-i).normalized() for a,b in zip(frames[i],frames[i+1])]
            across = normal.cross(tangent).normalized()
            taper = 1-.39*S.fade((t-.71)/.29)
            q = Vector((x,y,z))+taper*(across*(u*max(.00012,w))+normal*(v*max(.00014,d)))
            return (side*q.x,q.y,q.z)
        sheet(name,sample,seed,bind,slim,length,dye)

    # Fan from the whorl. Each main section has its own silhouette, length,
    # lateral sweep and rest pivot. Mid-height wisps overlap two neighbours.
    count = 6 if whale else 9
    spread = 1.24 if whale else 1.36
    for j in range(count):
        a = (2*j/(count-1)-1)*spread
        swing = .123*sin(3.24*j+1.37)+.036
        h = abs(a)/spread
        base = -.92 if whale else -.532 if artist else -.929 if dragon else -.369
        tail = base+.087*cos(2.34*j+.52)+.033*h
        width = (.195 if whale else .15)*(.966+.098*cos(4.1*j))
        drift = (-.16 if j%3 else .26) if artist else .18 if whale else (.24 if j%2 else -.292)
        def rear(radius, y, turn, w, d, twist=0):
            theta = a+turn
            return (radius*sin(theta),y,-.042-radius*cos(theta),width*w,d,pi+theta+twist)
        guide = [rear(.011,.451,swing,.24,.024),
                 rear(.219,.422,.17+swing,.68,.055),
                 rear(.404,.305,.125+swing,.92,.063),
                 rear(.506,.088,swing,1.07,.062),
                 rear(.5+.017*sin(j*3),-.14,swing*.08,1.06,.073),
                 rear(.435+.037*cos(2*j),tail*.61,-swing,.97,.069,-swing),
                 rear(.46+(.065 if dragon else .022)*sin(j*3),tail*.89,-.45*swing,.68,.049,.13),
                 rear(.424+(.095 if dragon else .005),tail,.35*drift,.36,.029,.27),
                 rear(.329 if artist else .497,tail+(.033 if artist else -.061),drift,.001,.0001,.48)]
        bone = 'RearLock'+str(j)
        blade('Nape fan • %02d'%j,guide,20+j,bone,length=1.29)
        if j%2==1:
            turn = .23 if j%4==1 else -.27
            guide = [rear(.297,.367,-turn,.21,.016),rear(.476,.266,-turn*.68,.64,.044),
                     rear(.554,.013,-turn*.5,.68,.044),rear(.551,tail*.36,turn*.24,.54,.035),
                     rear(.554,tail*.58,turn,.42,.022,-.23),
                     rear(.573,tail*.717,turn*.97,.21,.013,-.46),
                     rear(.601,tail*.786,turn*.32,.001,.0001,-.66)]
            blade('Overlapping flick • %02d'%j,guide,53+j,bone,length=1.)

    for k,side in [(-1,'L'),(1,'R')]:
        pivot = 'SideWaves'+side
        def lock(label, guide, seed, bone='Head', **kwargs):
            blade(label+' • '+side,guide,seed+.18*k,bone,k,**kwargs)

        tuck = .07 if dragon else -.051 if twin else -.012+.035*k if artist else 0
        edge = (.301,-.291,.318) if whale else (.313,-.262-tuck,.33) if artist else (
               (.369,-.406+.029*k,.265) if dragon else (.341,-.262,.312))
        # The cheek fans peel away from the face, split, and turn back in.
        # Their rolled axes follow the temple rather than framing it as tubes.
        lock('Temple veil',[
            (.076,.453,.04,.042,.027,-.24),(.265,.399,.096,.127,.065,-.65),
            (.417,.263,.157,.161,.078,-1.02),(.492,.065,.151,.152,.071,-1.29),
            (.487,-.114,.176,.131,.065,-1.07),(.452,-.207-tuck,.225,.084,.046,-.65),
            (.42,-.251-tuck,.281,.061,.031,-.38),(.413 if dragon else .379,-.29-tuck,.31,.029,.019,-.28),
            (*edge,.0001,.0001,-.23)],31,length=1.3)
        lock('Cheek petal',[
            (.157,.413,.096,.039,.021,-.44),(.278,.344,.231,.091,.043,-.61),
            (.38,.186,.304,.097,.048,-.83),(.416,.024,.309,.08,.042,-.76),
            (.406,-.115,.294,.063,.029,-.73),(.385,-.191-tuck*.49,.302,.039,.022,-.55),
            (.342 if dragon else .319,-.247-tuck,.322,.0001,.0001,-.39)],32,length=1.2)
        lock('Temple accent',[
            (.253,.343,.212,.012,.009,-.63),(.377,.227,.332,.029,.012,-.78),
            (.423,.061,.362,.027,.011,-.7),(.419,-.068,.344,.018,.008,-.81),
            (.423,-.164,.306,.012,.006,-.55),(.458,-.226,.28,.0001,.0001,-.29)],37,slim=True)
        lock('Temple split',[
            (.396,.251,.145,.017,.014,-1.25),(.507,.118,.227,.055,.031,-1.16),
            (.529,-.075,.218,.063,.032,-1.28),(.49,-.207,.228,.047,.022,-1.02),
            (.481,-.265-tuck,.277,.028,.018,-.53),(.554,-.304-tuck,.309,.0001,.0001,-.25)],36)
        lock('Flyaway',[
            (.278,.356,.185,.006,.004,-.85),(.479,.291,.166,.016,.009,-1.07),
            (.58,.105,.059,.024,.011,-1.13),(.601,-.064,.099,.011,.007,-1.19),
            (.563,-.162,.161,.0001,.0001,-.73)],42,slim=True)
        # A receding sweep bridges the part above the ears. Its pointed end
        # crosses the hanging fan at an angle, breaking the radial divisions.
        lock('Swept crown',[
            (.124,.43,-.003,.041,.023,-1.46),(.329,.372,.041,.103,.049,-1.45),
            (.485,.241,.036,.131,.061,-1.53),(.556,.085,-.031,.128,.055,-1.68),
            (.581,-.043,-.116,.091,.038,-1.83),(.593,-.112,-.223,.044,.021,-1.93),
            (.566,-.146,-.331,.0001,.0001,-2.12)],56,length=1.16)
        lock('Wind tip',[
            (.374,.341,.046,.009,.006,-1.29),(.522,.247,-.053,.026,.017,-1.72),
            (.608,.109,-.146,.029,.013,-1.78),(.629,-.035,-.222,.017,.012,-2.04),
            (.575,-.133,-.336,.0001,.0001,-2.27)],61,slim=True)

        if whale:
            waves = [
                ('SideMantle',[(.215,.373,-.118,.105,.05,-1.99),(.445,.211,-.189,.146,.088,-1.91),
                    (.523,-.112,-.221,.172,.096,-1.78),(.462,-.448,-.251,.164,.092,-1.47),
                    (.555,-.755,-.187,.136,.067,-.84),(.508,-.927,-.087,.085,.043,-.54),
                    (.359,-.999,-.033,.0001,.0001,-.37)]),
                ('RearWave',[(.408,.213,-.221,.059,.033,-1.49),(.523,-.156,-.291,.123,.073,-1.41),
                    (.487,-.492,-.281,.119,.062,-1.2),(.579,-.726,-.217,.15,.06,-.71),
                    (.582,-.947,-.134,.081,.036,-.44),(.49,-1.04,-.054,.029,.021,-.26),
                    (.386,-1.021,.005,.0001,.0001,-.12)]),
                ('OuterLoop',[(.368,.19,-.108,.061,.05,-1.32),(.545,-.187,-.178,.107,.063,-1.48),
                    (.704,-.405,-.137,.076,.045,-.91),(.718,-.543,-.055,.063,.032,-.54),
                    (.636,-.675,.033,.047,.024,-.78),(.504,-.69,.054,.0001,.0001,-.98)]),
                ('OuterFork',[(.473,.093,.009,.088,.052,-1.19),(.506,-.253,.009,.118,.065,-1.14),
                    (.43,-.509,.035,.114,.059,-.66),(.513,-.693,.082,.108,.05,-.24),
                    (.489,-.844,.086,.059,.031,-.59),(.347,-.908,.07,.0001,.0001,-.41)]),
                ('LowerCurl',[(.431,-.284,-.094,.074,.047,-.94),(.519,-.526,-.059,.104,.057,-.74),
                    (.54,-.723,.031,.092,.054,-.55),(.625,-.84,.084,.054,.035,-.67),
                    (.722,-.781,.093,.029,.016,-.55),(.737,-.683,.08,.0001,.0001,-.44)]),
                ('FaceCurl',[(.422,.12,.094,.063,.023,-1.33),(.496,-.175,.137,.097,.056,-1.09),
                    (.408,-.369,.145,.066,.042,-.4),(.424,-.503,.154,.05,.029,-.36),
                    (.501,-.57,.142,.031,.018,-.57),(.573,-.51,.114,.0001,.0001,-.89)])]
            for j,(label,guide) in enumerate(waves):
                lock(label,guide,62+j,label+'Pivot'+str(k),length=1.04)
            lock('Sea spray',[(.528,-.151,-.051,.012,.008,-.45),(.665,-.32,.036,.028,.014,-.61),
                (.677,-.501,.088,.019,.011,-.51),(.6,-.608,.132,.0001,.0001,-.8)],76,
                 'OuterLoopPivot'+str(k),slim=True)
        else:
            low = (-.587+.026*k if artist else -.365 if twin else -.899-.033*k)
            bend = -.093 if artist else .075 if twin else .124
            lock('Side cascade',[
                (.19,.402,-.106,.072,.028,-1.54),(.394,.282,-.134,.154,.056,-1.79),
                (.491,.047,-.114,.176,.074,-1.67),(.52,-.197,-.084,.182,.087,-1.55),
                (.512,low*.73,-.043,.151,.062,-1.12),(.493+bend*.61,low*.953,.017,.097,.046,-.69),
                (.5+bend*1.24,low,.084,.04,.022,-.42),
                (.489+bend*1.81,low+.078,.145,.0001,.0001,-.56)],43,pivot,length=1.37)
            lock('Side undercut',[
                (.361,.283,-.106,.043,.026,-1.68),(.498,.039,-.158,.126,.061,-1.8),
                (.544,low*.42,-.207,.133,.077,-1.91),(.54,low*.77,-.099,.097,.06,-1.31),
                (.482+bend*.81,low-.06,-.035,.062,.033,-.83),
                (.442+bend,low-.108,.105,.0001,.0001,-.32)],46,pivot)
            lock('Forelock • curl',[
                (.389,.223,.104,.028,.021,-1.34),(.496,.068,.091,.101,.048,-1.38),
                (.503,low*.35,.098,.125,.068,-1.17),(.455,low*.65,.129,.085,.044,-.74),
                (.48,low*.846,.151,.042,.032,-.61),
                (.588,low*.84,.167,.0001,.0001,-.46)],47,pivot)
            lock('Side split',[
                (.456,.157,-.041,.017,.008,-1.55),(.563,.016,-.017,.046,.026,-1.49),
                (.589,low*.41,.039,.048,.021,-1.17),(.582,low*.62,.1,.024,.015,-.94),
                (.629,low*.72,.166,.0001,.0001,-.6)],45,pivot,slim=True)
            if not twin:
                lock('Loose end',[
                    (.431,-.063,.141,.016,.011,-1.21),(.471,-.299,.193,.028,.014,-.9),
                    (.399,.71*low,.19,.033,.014,-.7),(.386,low+.009,.194,.021,.009,-.47),
                    (.454,low-.062,.222,.0001,.0001,-.58)],48,pivot,slim=True)

        if twin:
            # One full, tied ponytail in profile. Overlap the three sheets on
            # a shared sweep, then separate only the tapered, dyed ends.
            comet = S.rgb('ff8cdb' if k<0 else '59fafa')
            for j,(out,depth,low,w) in enumerate([
                    (-.048,-.154,-.569,.164),(.037,0,-.714,.197),(-.028,.139,-.598,.15)]):
                lock('Comet plume %d'%j,[
                    (.372,.223,-.131,.071,.052,-.74),(.51,.321,-.166+depth*.26,.104,.067,-.81),
                    (.632+out*.52,.356,-.186+depth*.56,w*.84,.096,-1.06),
                    (.722+out,.227,-.226+depth*.88,w,.118,-1.25),
                    (.755+out,.014,-.286+depth,w*1.06,.131,-1.36),
                    (.732+out,low*.37,-.333+depth,w,.122,-1.14),
                    (.663+out,low*.692,-.349+depth,w*.79,.094,-.95),
                    (.653+out,low*.889,-.335+depth*.95,w*.54,.063,-.77),
                    (.707+out,low*.98,-.301+depth,.053,.027,-.71),
                    (.79+out,low,-.226+depth,.0001,.0001,-.6)],
                    71+j,'Tendril'+side,length=1.66,dye=comet)
            lock('Folded fringe',[
                (.505,.298,-.115,.02,.015,-1.04),(.682,.331,-.128,.067,.033,-.98),
                (.789,.165,-.153,.079,.045,-1.07),(.829,-.047,-.192,.086,.042,-1.12),
                (.8,-.237,-.223,.07,.034,-1.17),(.739,-.403,-.244,.047,.028,-1.06),
                (.715,-.526,-.249,.0001,.0001,-.88)],
                77,'Tendril'+side,length=1.36,dye=comet)
