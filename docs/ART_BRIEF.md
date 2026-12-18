# 美术与音乐任务单（给 Codex）

## 分工

- **Codex**：所有“看得见、听得见”的东西。
  - 美术：角色、怪物、Boss、物品图标、场景。
  - 技能和武器特效、命中反馈。
  - UI 的样子：HUD、商店、菜单、过场。
  - 音乐和音效。
  - 画面配合音乐的效果：节拍脉冲、按小节变化的灯光、Boss 登场演出。
- **Claude**：机制、玩法、数值、游戏性。
  - 物品和系列的效果。
  - 关卡、怪物行为、Boss 招式。
  - 经济和难度。
  - 商店和背包的交互规则。
- 两边同时改这个目录，所以要守住各自的文件（见下面的“文件边界”），需要对方配合的写在本文件最后。
- 用户的目标：比土豆兄弟好玩 10 倍，画面比哈迪斯、北欧之烬、塞尔达好 5 倍。两边会一轮一轮持续打磨。

## 先读

- `docs/DESIGN.md`：玩法、关卡、物品体系。
- `src/game/items.js`、`src/game/levels.js`：每件物品和每只怪的名字、描述、行为。
- 本文件的“本轮任务”。

## 画风

- 动漫 × 吉卜力治愈风：明亮、柔和、手绘质感。战斗紧张时画面跟着音乐变得更有冲击力。
- 怪物是“赛博可爱”：电脑故障、垃圾邮件、弹窗拟人化，不吓人。
- 物品是可爱的电脑配件小物件。不要画真实品牌的 logo，名字里的品牌只是文字。
- 角色素材授权不可商用，只做本地原型。

## 文件边界

- **Codex 负责的文件**：
  - `src/render/`、`src/audio/`、`public/`、`tools/`、`docs/art/`。
  - `src/ui/*.css`、`src/ui/art.js`、`src/ui/gallery.js`。
  - `src/game/game.js` 里 `// ---------------- 绘制 ----------------` 之后的绘制段。
- **Codex 可以改样子、不能改规则的文件**：`src/ui/shop.js`、`src/ui/hud.js`、`src/ui/screens.js`、`src/main.js`。
  - 可以改：DOM 结构、样式、动画，以及调用渲染和音频的代码。
  - 不能改：价格、概率、合成规则、拖拽放置规则、关卡流程。
- **Claude 负责的文件**（另外 `sim/` 是 Claude 的数值模拟脚本）：
  - `src/game/` 下除了绘制段以外的全部：`game.js` 的逻辑部分、`items.js`、`levels.js`、`backpack.js`、`loot.js`、`data.js`、`save.js`。
  - 例外：`levels.js` 里怪物的 `frames` 和 `tint` 字段归 Codex。
- **音乐接口**（如果要重写音频，请保留，玩法代码在用）：
  - 时钟：`music.onStep(step, time)`、`music.beatOffset()`、`music.beatFloat()`、`music.songTime()`、`music.stepDur` / `beatDur` / `barDur`、`music.ctx`。
  - 发声和状态：`music.weaponNote(voice, step, time, toneIdx, octave, vel)`、`music.sfx(name, opts)`、`music.setMode('normal'|'boss'|'cafe')`、`music.setIntensity(0–3)`。
  - BPM 可以改，但改了要告诉 Claude，因为关卡长度是按小节算的。
- **渲染钩子**：
  - `world.setArea(areaId)`：每关开始时调用，areaId 是 `meadow` / `town` / `neon` / `server`。
  - 每关的 `area` 字段在 `levels.js` 的 `LEVELS` 里。

## 本轮任务（第 3 轮）

第 2 轮的美术做得很好，Claude 已经检查过：build 通过，美术检查通过，战斗、Boss、商店都正常，控制台没有报错。这一轮重点是**音乐**和**画面跟着音乐动**。

1. **音乐重做**（`src/audio/`，接口见上面“音乐接口”，必须保留）：
   - 每个场景一套配器和主旋律变奏（草原：木吉他 / 长笛；小镇：手风琴 / 钢琴；霓虹：合成器 / 贝斯；机房：芯片音 / 低频脉冲）。BPM 保持 96 不变。
   - 关内分层：刷怪越多、到 Boss 越近，层次越厚。小 Boss 登场有一段短小的变奏。
   - 大 Boss 有专属段落；Boss 狂暴（`e.enraged`）时更紧张。
   - 商店是轻松的咖啡馆音乐。
   - 武器声部：背包里武器越多，乐队越热闹（武器音符已经按和弦发声，见 `music.weaponNote`）。进化武器、橙色武器的音色要更华丽。
   - 音效：三合一、进化、系列成型、开宝箱、拾取橙色物品、完美踩拍、受伤，各自要有辨识度。
2. **画面跟着音乐动**：
   - 场景灯光、植被、霓虹招牌按拍子和小节呼吸；强拍更明显。
   - 完美踩拍时整个画面有一下漂亮的反馈（不要晃得太厉害）。
   - Boss 的攻击预警要卡在拍点上，让玩家能“听着闪”。
3. **新武器特效检查**：8 件进化武器在战斗里要明显比原武器华丽。高品阶（蓝、橙）的武器特效也要更华丽。
4. **性能**：怪物多（150 只以上）+ 特效全开时保持流畅；如果需要降级，请自动按帧率降。
5. **还没做的**：
   - 结算画面（胜利和失败）。
   - 第 10 关通关后的结局演出。
   - 怪物图鉴里新怪和 Boss 的头像。

## 本轮任务（第 11 轮）：脚下节拍器、技能特效

用户试玩第 10 轮后的反馈（原话要点）：
- 脚下的收缩光圈**看不清，根本按不准节拍**。
- 想要角色正下方踩着一个节拍器，造型美化，和角色融为一体。
- 技能要酷炫，比如一刀斩、幻影分身、饭团大爆炸炸出很多小饭团，别的技能也加特效。

1. **脚下节拍器（最重要，替换收缩光圈）**
   - 角色脚下踩一个圆盘状节拍器（像唱片或表盘，可以带一个装饰小摆锤），和角色风格统一：可爱、发光、有质感。每个角色可以换配色或花纹。
   - **读法要一眼明白**：圆盘外圈有一个固定的“判定缺口”，放在正前方、朝屏幕下方。即将到来的音符是外圈上的**大而亮的音符点**，沿圆周转向缺口。点到达缺口的那一刻按空格。提前量约 2 拍。
   - 数据：音符在 `game.chart.notes`，`t` 为歌曲时间，用 `music.songTime()` 算剩余时间。重拍 `type === 'a'` 用金色大点，普通拍用白色或青色点。`state` 1 为完美、2 为不错、3 为漏拍。
   - 判定时缺口闪光：完美金色、不错白色、漏拍灰色加轻微抖动。每一拍圆盘轻轻弹一下，和音乐同步。
   - 可读性要求：高对比，点要粗大，被特效和怪物挡住时依然看得见（可以始终画在最上层）。镜头远时也要清楚。
   - 取消收缩光圈。底部节拍条默认隐藏，可在设置里打开。
   - 验收：自己用这个节拍器打一整关，只看角色不看屏幕底部，截图和完美率写进进度记录。
2. **技能特效**（数据都已提供，只需要画）
   - **鲸鱼娘 · 饭团大爆炸**：大饭团滚到头会大爆炸，再向四周炸出 6 个小饭团（`game.onigiri` 里 `small: true`，各自滚一小段后也会炸一小圈米粒）。爆炸要有冲击波、米粒雨、海苔碎片、可爱的“砰”字特效。
   - **Claude 娘 · 一刀斩**：分镜冻结结束的一瞬间，框里所有怪挨一刀。新列表 `game.slashes = [{ x, z, half, ang, t, dur }]`（0.5 秒），请画一道贯穿整个分镜框的巨大刀光，加画面瞬间黑白或反色、纸片碎裂。冻结期间分镜框也要更有电影感。
   - **龙娘 · 幻影分身**：`game.clones` 的录像分身要做成半透明发光的幻影，带残影拖尾和扫描线；出现和消失都要有特效。
   - **Gemini 娘**：星链（`game.starLink`）做成流动的星光锁链；双子换位（`game.swaps`）加闪现残影。
   - 所有大招释放时加一个短的角色立绘切入（0.4 秒以内，不能挡操作）。
3. 第 10 轮遗留：Gemini 娘侧面的头发仍有点像触手，顺手修一下。

## 本轮任务（第 10 轮）：节拍提示挪到角色身上、三合一动画、AI 配装按钮、大饭团、角色头型

用户最新意见（原话要点）：
- 节拍条在最下面、角色在中间，眼睛顾不过来。要让玩家同时看到角色位置和该按的音符。
- 三合一要有更酷炫的动画。
- 加一个 AI 自动购买、自动摆背包的按钮（Claude 已做好逻辑）。
- 鲸鱼娘的技能改成和饭团有关（她很爱吃大米饭）。Claude 已改成“大饭团”。
- **3D 模型的头太扁了**。头应该圆圆的、很可爱，而不是吓人。龙娘和其他几个都太丑，脸要圆圆的、可爱。参考链接是 B 站的《免费 3D 模型 蓝色大肥鱼》（作者水原镜，Warudo 渲染）。那就是 `ref/dafeiyu/` 里这个大肥鱼模型的同一类风格，请以它为准。

1. **节拍提示跟着角色走**（最重要）：
   - 每个即将到来的音符（`game.chart.notes`，`t` 为歌曲时间，用 `music.songTime()` 算剩余时间）在角色脚下画一个**收缩光圈**，正好在判定时刻收到角色脚下的判定圈上。提前量约 1 拍半。
   - 重拍（`type === 'a'`）的光圈更大、金色；判定结果（`state` 1 完美 / 2 不错 / 3 漏拍）在角色身上即时反馈。
   - 底部节拍条缩小成可选的辅助，或者干脆隐藏。目标是眼睛只看角色就能玩。
   - 光圈不能挡住弹幕和怪物：细线、半透明，只在角色附近。
2. **三合一动画**：三件飞到一起、闪光、升阶，有音效和一点顿帧。合成发生在 `mergeTriples()` 里，商店的 `changed()` 和局内 `gainItem` 都会触发，返回值是合成事件列表。
3. **AI 配装按钮**：商店里新加了 `.auto-build` 按钮（`shop.autoPlay()`），请做好看。完成后有一个整体重新摆放的过程，可以做物品飞到新位置的动画。
4. **大饭团**（鲸鱼娘新技能，替换金币浪潮）：
   - `game.onigiri` = `[{ x, z, r, size, spin, t, dur }]`，`t < 0` 时还没出手。巨大的三角饭团（带海苔）朝怪物滚过去。
   - 滚到头炸成一圈米粒：`game.rings` 里 `rice: true` 的那一圈。
   - 地上的饭粒：`pickups` 里 `rice: true`，吃到回 1 血。
   - 鲸鱼娘的施法演出（`sigils.js` 的金币浪潮）、技能图标 `skill-whale` 和描述都要换成饭团主题，要可爱、好吃。
5. **角色头型和脸（用户很不满意，务必做好）**：
   - **头要圆**：近乎球形的大头，顶部和后脑饱满，侧面看不能是扁的或往后削的；两颊鼓鼓、肉肉的，下巴圆。
   - **五官位置偏低**：大眼睛在头部纵向的中线附近或略低，鼻子几乎看不见，小嘴。整体是“软萌”，不是成熟或犀利。
   - **不要吓人**：避免细长上挑的眼型、粗重眼线、过多眼白、瞳孔过小、阴影过重；龙娘可以有一点小傲娇，但先要可爱。
   - **身体也要圆润**：Q 版二头身左右，短手短脚，肚子和手臂肉肉的。
   - 请**实际打开 `ref/dafeiyu/` 的模型**，测量它的头身比、头的长宽高比例、眼睛位置和脸颊弧度，四个角色都向这个比例靠拢，再保留各自的发型、配饰和性格。
   - 验收：`docs/art/models-v4/` 放每个角色的正面、3/4、侧面近景，加一张和 `ref/dafeiyu` 同角度的并排对比。

## ⚠ 用户最新反馈（最高优先级，第 7 轮做完后马上专门做一轮）：角色建模不合格

用户原话：“建模建的一坨屎，脸像是贴图上去的。人物的脸要圆润，头型圆润，包括身体。要有 3A 游戏的建模水平。”

问题和要求：
- **脸不能是贴在平面或球面上的图**。五官要有真实的立体感：
  - 脸颊、下巴、额头要有起伏；眼窝和眼睛要贴合曲面，或者用几何体做出眼睛。
  - 鼻尖、嘴型要有微小的体积；侧面和 3/4 视角都不能露出“贴片”感。
- **头型圆润**：Q 版大头，但轮廓饱满、平滑，没有棱角和多边形折线。用细分曲面（Subdivision）加雕刻，法线平滑，没有接缝。
- **身体圆润**：躯干、手臂、腿是连续平滑的整体，不是拼起来的圆柱和方块。脖子、肩、手腕、腰的过渡要自然。
- **质感**：参考 3A 级风格化角色（原神、塞尔达旷野之息、哈迪斯的角色质量）。卡通渲染加边缘光，头发是成片的体积，衣服有厚度和褶皱。
- 参考 `ref/dafeiyu/` 的 Q 版大飞鱼模型的比例和圆润度，但质量要更高。
- 用 Blender（`.tools/blender-4.5.9-windows-x64/blender.exe`）认真建：雕刻、重拓扑、烘焙法线，再导出战斗用的低模。战斗模型可以控制在 4 万三角面以内，展台模型可以更精细。
- **验收**：每个角色在选人页截正面、3/4 侧面、侧面三张近景，放到 `docs/art/models-v2/`，并和第 4 轮的旧图并排对比。自己先挑一遍刺，确认达到 3A 水准再交。

## 本轮任务（第 7 轮）：战斗感、音乐和节拍合一、打击感、大招、背包界面、建模

用户试玩后的意见（原话要点）：
- 背景音乐战斗感不强，要向土豆兄弟学（学它的劲头，不要抄它的曲子）。
- 音乐和节拍是割裂的，拍子没踩在点上。玩家不应该盯着下面的节拍条，听音乐就能自然地踩。
- 要更多音效和打击感（顿帧）；放大招要酷炫。
- 背包界面太小：先看到背包，其它都是次要的；属性用更酷的方式展示；系列放在侧面。
- 界面要干净，少写字，用 UI 本身表达怎么用。
- 3D 建模还有点丑，脖子的过渡不自然。

Claude 的新玩法见 `docs/DESIGN.md` 的 v0.5。按优先级：

1. **音乐和节拍合一**（最重要）：
   - 谱面就是鼓谱。`game.chart.notes` 提前 2 小节生成，每个音符有 `t`（歌曲时间）、`type`（`'a'` 重拍 / `'t'` 普通拍）、`step`（十六分位置）、`lv`（谱面等级 0–6）。
   - 请让配乐的底鼓 / 军鼓**严格打在每个谱面音符上**：`a` 用底鼓 + 镲或重音，`t` 用军鼓或底鼓。没有音符的地方鼓组留白或只用很轻的踩镲，让玩家“听到哪里该按”。
   - 主旋律和贝斯要更有战斗感：更强的律动、失真合成器或吉他、上行的紧张感。Boss 战和狂暴要明显更激烈。
   - 连击档位（`run.resonance` 0–7）越高，配乐加层越多。连击中断时短暂抽掉一层。
   - 节拍轨改成**单轨**（K 键已经去掉），按键提示读 `game.inputConfig`（`{ beat, beatLabel, skill, skillLabel, lanes }`），不要再按函数参数个数判断。
   - 节拍条可以更低调，因为音乐本身就是提示。
2. **打击感和音效**：
   - 命中、暴击、击杀、精英 / Boss 死亡、护甲叮、中毒发作、减速、机器人开火、升级、互换物品都要有音效。
   - 顿帧接口：`game.hitStop(秒)`，最长 0.12 秒；Claude 已在暴击精英 / Boss 和击杀精英 / Boss 时默认调用，你可以在表现层再加。
   - 配合屏幕震动、命中闪白、击退粒子。
3. **大招演出**：四个角色的技能释放要有电影感，比如短暂的镜头推近、慢动作（可以用 `hitStop`）、全屏调色、专属大特效。`world.art.release(charId, x, z, perfect)` 是入口。
4. **背包 / 商店界面重做**（`src/ui/shop.js` 的表现和 CSS 可以改；购买、拖动、互换、出售、镶嵌、合成的逻辑请保留）：
   - 背包居中、放大，是视觉主角。物品现在有 1–4 格（1×2、1×3、L 形、2×2），图标要按形状铺满所占的格子，不要缩在一格里。
   - 属性做成好看的面板（图标 + 数字，或者雷达图）；系列（套装进度）放在侧边。
   - 描述精简：图标、数字、颜色优先，文字越少越好。“代价”（负面属性）用红色。
   - 角色专属物品（`ITEMS[id].excl`、`owner`）用角色色的特殊边框，并显示三件套进度（`EXCL_SETS`）。
   - 升级三选一（`r.pendingUps` 次）做得更爽快。
5. **战斗 HUD**：
   - 左上角伤害排行：`game.damageRanking('level', 4)` → `[{ key, id, name, dmg, pct }]`，用 `icon(id)` 加条形图。
   - 经验条：`run.xp`、`xpNeed(run.plv)`（从 `levels.js` 导入）、等级 `run.plv + 1`。
6. **新表现**：
   - 中毒的怪：`e.poisoned > 0`，`e.tox` 是毒量；冒绿泡或紫雾。
   - 减速的怪：`e.slowT > 0`，`e.slowK` 是减速比例；结霜、拖影。
   - 机器人：`game.drones` = `[{ uid, id, x, z, face, fireT }]`，`id` 为 roomba 扫地机器人、uav 航拍无人机、robodog 四足机械狗；`fireT > 0` 时是开火动作。
7. **新物品配图**（25 件）：
   - 武器：lipo、malware、chiller、cryogun、roomba、uav、robodog
   - 饰品：leak、dirtydata、rootkit、underclock、condenser、coldplate、charger、firmware、miner、jailbreak、allnight、gacha、glasscannon、course、docs、mentor
   - 宝石：malachite、cryolite
   - 角色专属 12 件：w_conch、w_vault、w_bone、c_scroll、c_amulet、c_lens、g_palette、g_clapper、g_tablet、m_astro、m_earring、m_core
   - 多格物品（见 `items.js` 的 SHAPES）的图要画成对应形状。
8. **角色建模打磨**：脖子到下巴、肩膀的过渡要自然（Q 版可以几乎没有脖子，但不能像插在身体上）。四个角色都检查一遍，可以用 Blender。

## 怎么验证

- `npm run build` 能通过。
- 开发服务器 5190，控制台不能有报错。
- 调试：
  - `__game.startRun('claude')` 开一局。
  - `__game.game.levelBar = 43` 马上见大 Boss。
  - 在商店里设 `__game.game.run.levelIdx = 6`，再点“开始下一关”，就能看后面的场景。

## 进度记录

每做完一项写一行：做了什么、改了哪些文件、还有什么没做。

2026-12-16　美术进度，预览见[美术清单](art/README.md)。

- 四位搭档的脸部、发型、服装和关节动画已重做。近看、旋转和六种动作在选人页与展台共用 `src/render/dolls`。Gemini 仍仅供预览。
- 9 种小怪、10 位首领各有三维造型和四段动作。蠕虫碎片复用小号虫体，小首领复用对应怪物。模型分配看 `src/render/foes/stage.js`。二维图集只作后备，保留关卡表原始 frames 和 tint。
- 四个场景已经使用 `World.setArea` 切换。地表、灯光和场外建筑在 `src/render/world.js` 和 `districts.js`。
- 109 件物品均已配图。图集使用 `src/render/collection.js` 的固定索引。技能、天赋、道具、10 类攻击和 8 种进化装备已接入 `src/render/effects`、`src/ui` 和战斗绘制。
- 背包的合成、进化连线、六件套反馈在 `src/ui/celebrate.js`。同一轮触发的通知合并展示。商店仍沿用原有合成音效。本轮只改美术，场景配乐和进化专属音效未改。
- `game.js` 的绘制段之前还有表现层调用，合并逻辑改动时请保留 `world.foes`、`world.art`、`hud.cast`、`satPos` 中的物品编号和品阶、光束与闪电的 `artId` 和 `tier`。数值、伤害规则与触发时机保持原样。
- 构建后已逐关切换并检查 10 位首领。批量检查可运行 `node tools/check-art.mjs`。

### 2026-12-16　第 3 轮 · 配乐与战斗演出

本轮保留 96 BPM 和原有音乐接口，未改动 `src/game/`。下面列出本轮改动及验证范围。

- **配乐**　`src/audio/music.js`、`src/audio/score.js`、`src/main.js`。草原用木吉他与长笛，小镇用手风琴与钢琴，霓虹用合成器与贝斯，机房用芯片音与低频脉冲。随敌群密度和关卡进程叠加声部，另写了小首领变奏、大首领与狂暴段落、咖啡馆和结局尾奏。
- **武器与音效**　`src/audio/music.js`、`src/ui/hud.js`、`src/ui/shop.js`、`src/main.js`。武器分声像演奏，橙装和进化武器增加泛音。三合一、进化、六件套成型、开箱、拾取橙装、完美踩拍和受伤各有独立音效。已在游戏中逐项触发。
- **试听**　[54 秒立体声样带](art/round3.wav) 由游戏音源离线渲染。前 40 秒每段 5 秒，依次为草原、小镇、霓虹、机房、小首领、大首领、狂暴、咖啡馆。40–45 秒为进化武器合奏，45–54 秒依次为上述七种音效、预警和出招。各段均有信号，未发现削波。
- **场景与踩拍**　`src/render/world.js`、`src/render/meadow.js`、`src/render/districts.js`、`src/main.js`、`src/ui/polish.css`。灯光、植被、招牌和机柜灯跟拍，小节首拍加重。完美踩拍从玩家位置扩散金绿色光晕，遵循减少动态效果设置。
- **首领预警**　`src/audio/cues.js`、`src/render/effects/battle.js`、`src/ui/hud.js`、`src/ui/polish.css`。按现有招式和冻结状态预排声音，主要攻击提前一拍提示，出招拍落低鼓。补了冲锋方向、扇形、环形、螺旋、传送、减速与关闭按钮雨的地面提示。怪群密集时显示玩家位置标记。
- **武器特效**　`src/render/effects/battle.js`、`src/render/effects/light.js`。强化蓝、橙品阶。八种进化分别加入棱镜分束、键帽尾迹、双层频谱环、双股电弧、陨星群、扫描架、冰晶和时钟光盘。见[同场景进化前后对照](art/round3-weapons.jpg)，每组左侧为原武器，右侧为进化武器。
- **性能**　`src/render/world.js`、`src/render/foes/stage.js`、`src/render/billboards.js`、`src/render/effects/battle.js`、`src/main.js`。帧率持续偏低时分两档减少草量、像素数和装饰特效，最低档关闭泛光，远处普通怪使用模型烘焙图。帧率稳定后逐档恢复。近处怪物、精英和首领保留三维模型。
- **结算、结局与图鉴**　`src/ui/screens.js`、`src/ui/journal.css`、`src/main.js`。胜利和失败采用不同场景。第 10 关胜利后播放三小节的十盏灯依次亮起与天亮演出，可跳过，减少动态效果时直接进入结算。图鉴分列 9 种小怪、9 位小首领、10 位大首领。小首领复用对应怪物头像，首领解锁暂按已通关记录补全，未推算击败数。
- **本轮追加的系统升级卡片**　`src/ui/art.js`、`src/ui/shop.js`、`src/ui/upgrades.css`。用现有图集为 12 种升级分别配图，重做四档卡面和商店已选升级列表，检查了桌面和窄屏布局。另在 `public/favicon.ico` 补了音符站点图标。
- **验证**　`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 全部通过。美术检查新增 12 种升级图标校验，音乐脚本新增时钟、编曲、武器、拾取和预警检查。5190 端口的 Chrome 调试场景无控制台错误，仍有 Vite 大包提示和显卡着色器编译警告。
- **实测范围**　RTX 4060、1366 × 768，狂暴首领与怪群合计 166–172 只，同时装备 8 件进化武器，最高画质采样 8.5 秒，平均 60 FPS，95% 的帧耗时不超过 16.8 毫秒。另用模拟帧耗时验证两档降级及恢复。关卡、商店和结局通过调试跳关检查，尚未从头连续通完十关，也未在低配真机复测。第 4 轮角色重建另列。

### 2026-12-16　第 4 轮 · 四位搭档重建

- **角色和装备**　[四人动作对照](art/round4/motions.webp)。在 `tools/blender/` 以「大肥鱼」女仆装重做鲸鱼娘，保留鳍耳、头饰、花边和鲸尾。其余三位从同一基础身体制作。Claude 有星芒画家帽、分镜板和笔，GPT 有龙角、翼尾、镜头和胶片裙，Gemini 有渐变双马尾、异色瞳和双星。另画了眨眼、受击和庆祝表情。
- **模型交付**　`public/models/` 含四套近景版与战斗版 GLB。鲸鱼娘、Claude、GPT、Gemini 的战斗版依次为 37,787、27,226、27,646、27,438 个三角面，大小 1.33–1.68 MB。每档一个蒙皮网格、一张内嵌贴图、六段骨骼动画。Blender 4.5.9 已逐个导入检查，精细版另存为四个可编辑的 `.blend`。重建从脚本开始，见[制作及导出说明](../tools/blender/README.md)。
- **游戏接入**　`src/render/dolls/`、`src/render/effects/replay.js`、`src/render/billboards.js` 和 `game.js` 的绘制段。切换搭档时按需加载近景和战斗模型，标题页没有角色 GLB 请求。叠加踩拍点头、发束裙摆惯性、描边、脚下阴影、技能光效与立体分身。重烘了选人、HUD、图鉴和[商店](art/round4/shop.webp)共用的头像，更新[离线展台](art/showroom.html)。
- **整体打磨**　`src/render/foes/`、`src/render/dolls/sculpt.js`、`src/render/world.js`。统一怪物和首领的描边、眼睛高光、面罩与金属边，补充女王装饰，重导 19 个敌方 GLB。战斗的抗锯齿采样适配 Windows Chrome。
- **同步新玩法**　`src/ui/polish.css`、`src/ui/hud.js`、`src/render/effects/battle.js`、`src/audio/cues.js`。补了[难度卡](art/round4/difficulty.webp)、K 重音、切分音和[护盾](art/round4/shield.webp)、过热、护甲反馈，把踩拍判定移到节拍条上方。关闭按钮雨读取 Claude 提供的 `hitBeat` 和 `hitTime`。在 `tools/workbench-icons.cjs` 和 `src/render/collection.js` 增补[六个图标](art/round4/workbench.webp)，重打包图集和图册，目前覆盖 115 件物品。
- **署名**　已在根目录 README、[游戏制作名单](art/round4/credits.webp)、[模型说明](../public/models/NOTICE.md)及 GLB 元数据写明上善无形、ZipZipPipe、PekolandBBQ、素材来源与修改。角色改编美术沿用 CC BY-NC-SA 4.0，仅限本地非商业原型。读取了参考模型和制作说明，建模及运行时代码独立编写，未移植参考项目的 AGPL 代码。
- **浏览器检查**　5190 端口 Chrome 逐位查看六种动作、近看、背面和[四区战斗](art/round4/fields.webp)，另查三位可玩角色的技能、回放分身、女王、商店、窄屏难度卡和离线展台。[原图和性能记录](art/round4/)由 `tools/review-art.mjs` 生成。战斗采用独立调试局布置敌群。Gemini 仅在测试页用鲸鱼娘的玩法验证外观，出战按钮仍禁用。
- **验证**　`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 全部通过。美术检查已覆盖实际随包的两档模型、蒙皮、动作、面数、体积及署名。Chrome 最终复查无控制台错误或警告。Vite 仍提示主包大于 500 kB。
- **[性能实测](art/round4/performance.json)**　RTX 4060，1366 × 768，机房狂暴首领与怪群合计 166–171 只，八件进化装备同时生效。场景加载时短暂降档，预热约 7 秒、自动恢复至全特效后采样 8.52 秒，平均 59.9 FPS，95% 的帧耗时不超过 16.8 毫秒。见[压力场景](art/round4/stress.webp)。
- **剩余范围**　尚未在低配真机检验帧率，也未连续通完十关。头发、裙摆、尾巴与手持物采用骨骼惯性，极端视角下仍可能交叠。Gemini 的专属战斗效果待玩法确定后联调。

### 2026-12-16　第 5 轮 · 双轨节拍与首领反馈

- **节拍轨**　`src/ui/hud.js`、`combat.css`、`polish.css` 和 `src/render/note-track.js` 直接读取 `game.chart.notes`。空格走薄荷色圆点上轨，K 重音走粉色菱形下轨，共用校准后的金线。已检查[重音完美](art/round5/nightmare-boss.webp)、[不错](art/round5/good.webp)、[错键与断连](art/round5/break.webp)和[窄屏十六分音符](art/round5/compact.webp)。
- **配乐**　`src/audio/score.js` 和 `music.js` 按谱面 step 排鼓。空格用低鼓和短木音，K 用军鼓、开镲和亮铃，休止留空。保持 96 BPM 和原时钟接口。[18 秒试听](art/round5/rhythm.wav)每 5 秒依次切换 1、3、6 级谱面，最后 3 秒单独展示护甲、破盾、断连音效。
- **连击**　`hud.js` 继续读 `run.streak` 和 `run.resonance`，倍率使用现有 `comboMult`。配合 `src/render/effects/battle.js` 和音频层增加[升档提示](art/round5/tier-up.webp)、环绕星光、上行琶音与逐档加厚的伴奏。断连短促收音，击杀计数另标为连斩。
- **护甲与过热**　`src/main.js` 接入受击表现，`game.js` 只改绘制段的状态调用。由 `src/render/atlas.js`、`foes/stage.js`、`effects/battle.js` 和 HUD 绘制护甲标记、红热和余焰。以减伤 ≥ 50% 作为金属声和灰字的显示门槛，沿用原有飘字频率。[第八关调试图](art/round5/armor-shield.webp)中减伤约 69.5%，灰字显示 6。
- **首领**　`src/ui/art.js`、HUD 和敌方渲染加入 7 枚词缀图标。[出场横幅](art/round5/nightmare-arrival.webp)和血条显示同一组词缀。重甲护肩跟随躯干，体型沿用 `e.scale`。防火墙有[独立蓝条与晶面](art/round5/fortress-arrival.webp)，[击破](art/round5/shield-break.webp)时碎晶散开。
- **物品**　`tools/workbench-icons.cjs`、`pack-collection.cjs` 沿用上轮六张配图，另画量子加密模块，重打包 `public/art/collection.webp` 与[图册](art/catalog.html)。[七件校样](art/round5/workbench.webp)逐一核对，量子计算机同名 ID 问题待 Claude 拆分。
- **结算**　`src/ui/screens.js` 和 `journal.css` 为角色与冒险记录分配独立区域。补齐难度、最高踩拍连击和踩中率，未判定任何音符时显示「—」。检查了 [1440 桌面](art/round5/result.webp)、[393 窄屏](art/round5/result-mobile.webp)、[双倍像素密度](art/round5/result-2x.webp)以及 320×568。
- **额外打磨**　双星随拍环绕，[Gemini](art/round5/gemini.webp)仍仅在独立测试页替换鲸鱼娘外观。降档时减少远处普通怪的关节绘制与粒子，保留近身怪、精英和首领。模拟慢帧已验证两级降档与恢复，未在低配真机上测试。[压力场景](art/round5/stress.webp)在 RTX 4060、1366×768、166–171 个敌人和 8 件进化武器下[实测 59.9 FPS](art/round5/performance.json)。
- **验证**　`tools/review-round5.mjs` 在 5190 端口使用 Chrome 键盘操作，[中等首领](art/round5/normal-boss.webp)随第一关正常推进，[118 秒通关](art/round5/normal-clear.webp)，[记录](art/round5/play.json)为 228 中、1 漏、最高 172 连击。噩梦首关按任务单跳至第 43 小节，实打 K 重音。第八关另用指定词缀和临时无敌检查护甲、过热与破盾。控制台无报错。`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 通过，Vite 提示主包超过 500 kB。玩法文件和 `game.js` 绘制段之前的校验值均与开工时一致。

### 2026-12-16　第 6 轮 · Gemini 娘出战

- **双生**　`game.js` 绘制段和 `src/render/dolls/{stage,porcelain}.js` 直接读取分身坐标，复用 Gemini 战斗模型。半透明星光分身同步跑步、闪避、施法和庆祝，交叉时淡化，受击表情只给本体。独立调试局核对了「三体」的两副骨架和双线扫击。
- **[换位](art/round6/swap.webp)与[星链](art/round6/star-link.webp)**　`src/render/effects/{gemini,battle,sigils}.js` 用金青两道星光交换位置，两端闪光。完美换位和「星光闪现」沿用实际伤害圈画星盘。释放时双星螺旋升起，星链按 `lastStep` 每半拍脉冲一次。调试局验证了「星座解析」的碎甲图标与护甲恢复后的表现逻辑，涉及 `atlas.js` 和 `foes/stage.js`。
- **按键和音效**　`src/ui/hud.js`、`combat.css`、`src/render/note-track.js` 为 Gemini 显示「K 重音 / 换位」、换位冷却线和星链剩余拍数，检查到 320 像素窄屏。`src/main.js` 和 `src/audio/music.js` 接入左右换位铃声、施法对奏和半拍应答，保持 96 BPM。[7.5 秒立体声试听](art/round6/gemini.wav)用游戏音源离线导出，检查了双声道电平和交替方向。
- **图标与首领**　`tools/workbench-icons.cjs`、`pack-collection.cjs`、`src/render/collection.js` 和 `src/ui/art.js` 补齐 7 枚天赋及金青双星。`quantum` 恢复量子计算机原图，`qcrypto` 单独使用锁芯图，已重打包 `public/art/collection.webp` 和[图册](art/catalog.html)。`world.js` 将故障错位收向画面外沿，`foes/stage.js` 减轻首领连续受击时的闪白。
- **整关实测**　`tools/review-round6.mjs` 在 5190 端口用 Chrome 从选人页开始，以键盘操作两次打通高级第一关。正式截图取自第二局，全程不跳关、不改数值。击败两名小首领和[无限弹窗女王](art/round6/boss.webp)，[120 秒进入升级面板](art/round6/clear.webp)。[本局记录](art/round6/play.json)为 43 次完美换位、5 次星链、250 中、3 漏、最高 163 连击。控制台无报错。后期天赋仅在独立调试局检查。
- **单键版联调**　双键截图完成后，玩法侧把换位改到了空格。保留 v0.4.1 的「K 重音 / 换位」，单键版改示「空格 踩拍 / 换位」，并按新谱面用底鼓加镲标重拍、军鼓答普通拍。Chrome 再用空格打通中等第一关，117 秒、225 中、4 漏、6 次星链，控制台无报错。[换位](art/round6/space/swap.webp) · [星链](art/round6/space/star-link.webp) · [首领](art/round6/space/boss.webp) · [通关](art/round6/space/clear.webp) · [记录](art/round6/space/play.json)
- **联调补图**　`tools/expansion-icons.cjs` 给同期新增的 35 件物品补图，包括「双子星盘」「双子耳坠」「星链核心」。补上「漏洞利用」和「自学」两种升级的图标映射。全图集 195 格，当前覆盖 151 个物品 ID、28 项天赋和 14 种升级。
- **验证与边界**　`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 均通过，Vite 仍提示主包超过 500 kB。另在生产构建里核对了单键提示、换位拖尾和 320 像素窄屏。美术在 `src/game/` 中只改了 `game.js` 绘制段的分身和碎甲两处调用。双键实测期间其余玩法代码的 SHA-256 与开工时一致。

### 2026-12-16　第 7 轮 · 跟鼓踩拍与战斗反馈

[试听和截图](art/round7/index.html)　·　[30 秒立体声 WAV](art/round7/battle.wav)　·　[两关混音实测](art/round7/mix/play.json)

- **鼓谱**　`src/audio/score.js`、`music.js` 维持 96 BPM。以 `chart.notes` 的 step 找音符，按 t 排音。重拍用底鼓加镲，普通拍用军鼓，空格不打鼓。提前按中仍响，校准值不挪动鼓点。鼓走干声，伴奏和武器声短暂压低。
- **战斗配乐**　草原新主句、左右失真吉他、跳进贝斯、四区主奏和 0–7 档连击加层。断连暂收吉他，首领转小调，狂暴加快分解和弦。[试听](art/round7/battle.wav) 的 0、10、20 秒分别进入草原、首领和狂暴，15 秒演示断连。可以在试听页开关鼓谱。
- **核对节拍**　`tools/check-music.mjs` 覆盖 7 级 × 3 个谱型槽位 × 8 档连击，另测换谱、非零时间起点、提前命中和空拍。样带 12 小节，25 次重拍、59 次军鼓和 108 个空格逐一对上。最弱鼓点与最强空格的高频瞬态相差 7.03 dB，峰值 0.885，见[测量记录](art/round7/score.json)。
- **单轨和 HUD**　`src/render/note-track.js`、`src/ui/hud.js`、`combat.css` 和 `game.js` 绘制段共用谱面。提示读 `game.inputConfig`，左上显示等级、经验和本关前四伤害来源。[战斗](art/round7/mix/combat-2.webp) · [首领](art/round7/mix/boss-2.webp)
- **命中和大招**　`src/audio/music.js`、`src/main.js`、`src/render/world.js`、`effects/battle.js` 和 `encore.js` 补齐命中、暴击、击杀、精英和首领死亡、护甲、毒、减速、机器人、升级和互换音效。大招结合短顿帧、推镜、调色和角色图案，保留减少动态效果选项。[鲸鱼娘](art/round7/cast-whale.webp) · [Claude 娘](art/round7/cast-claude.webp) · [龙娘](art/round7/cast-gpt.webp) · [Gemini 娘](art/round7/cast-gemini.webp)
- **背包和升级**　`src/ui/shop.js`、`workshop.css`、`src/render/equipment.js`。背包居中，属性和系列靠左，商品靠右。显示专属边框、三件套、红色代价和连续升级进度。保留未变化的格子节点，双击取下宝石能正常触发。实测购买、拖动、跨栏互换、旋转、L 形空位、出售、镶入与取回、三合一，检查 1440、1366、393、320 像素宽度。[背包](art/round7/equipment.webp) · [窄屏](art/round7/bag-mobile.webp) · [升级](art/round7/mix/upgrade.webp)
- **机器人和状态**　`src/render/effects/drones.js` 和 `encore.js` 加入扫地机、无人机和机械狗的跟随、开火动作，以及毒泡、霜晶和拖尾。四位角色演出与机器人使用独立调试局取景。[同屏](art/round7/drones.webp) · [开火](art/round7/volley.webp) · [触发记录](art/round7/studio.json)
- **装备图**　`tools/expansion-icons.cjs`、`src/render/collection.js` 和 `public/art/collection.webp` 补全 lipo、cryolite 与经验标记，保留原充电宝和海蓝宝。核对[25 件新装备和 12 件专属](art/round7/items.webp)，另有[38 张长幅与 L 形图](art/round7/wide.webp)，2×2 使用整幅方图。
- **颈肩**　`tools/blender/bodies.mjs`、`motion.mjs`、`src/render/dolls/index.js` 和四位角色的模型、头像已更新。调整颈部转轴、头部高度、领口和蒙皮。Blender 核对两档模型与每人六段动作，战斗版 27,502–38,063 三角面。[改前](art/round7/before.webp) · [改后](art/round7/collars.webp)。文首的脸部雕刻、重拓扑和法线烘焙属于下一轮建模专项，未计入本轮。
- **浏览器实玩**　`tools/review-round7.mjs mix` 用 Chrome 走菜单选 Claude 娘和中等难度，两关均打通。脚本只从压限器前的完整混音检测瞬态来按空格，移动和放技能另读战况。共按 479 次，命中 474 拍、漏 1 拍，另有 5 次按键未命中。最高 222 连击，释放 11 次大招，进店互换硅脂与光盘并购买网线。没有控制台错误。这是信号测试，真人盲听仍待反馈。[第一关](art/round7/mix/boss-1.webp) · [商店](art/round7/mix/backpack.webp) · [第二关](art/round7/mix/clear-2.webp) · [另一次读谱实玩](art/round7/play.json)
- **验收**　`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 均通过。23 个模型、100 段动作、153 件物品、14 种升级、10 关。Vite 提示主包大于 500 kB。已核对 `game.js` 绘制标记前的字节及其余玩法文件，未改玩法数据与商店交易规则。

### 2026-12-16　第 8 轮 · 四位搭档建模专项

- **头脸**　按 `ref/dafeiyu/` 的 Q 版比例，在 Blender 4.5.9 用两级 Catmull-Clark 细分雕刻共同的头部基底，重排两档面部布线，用 Cycles 从高模烘焙切线空间法线。额头、眼窝、双颊、鼻尖、唇缘和下巴随曲面起伏。眼白、虹膜、眼睑、眉睫和嘴型各有几何体，眨眼、受击和笑脸也用立体表情。可对照[无纹理灰模](art/models-v2/clay.webp)和[头部工程](../tools/blender/face.blend)。
- **身体与衣发**　重新连接颈肩、手臂和手腕的布线，沿胸腰、腿部轮廓调整截面与蒙皮。分层做出发束、翻领、裙褶和包边，保留鲸鱼娘的鳍耳与鲸尾、Claude 娘的贝雷帽、GPT 龙娘的角翼和 Gemini 娘的异色双马尾。烘焙接触阴影，游戏内补上发丝高光和轮廓光。
- **复看与修正**　逐人旋转选人页模型，调整眼白露出量、发束交叠、帽檐与领口，修正握持位置，拉开近景取景以保留龙角和双马尾。留存[第 4 轮与新版正面、45°、90° 对比](art/models-v2/compare.webp)、[全身与第一关实战](art/models-v2/full-body.webp)、[六段动作](art/models-v2/actions.webp)和[各角度原图](art/README.md)。四人共用头部基底，区别主要在眼型、嘴型、发型与服饰。
- **交付与检查**　[Blender 工程和重建步骤](../tools/blender/README.md) · [展台](art/showroom.html) · [浏览器记录](art/models-v2/checks.json)。展台版 101,312–108,262 三角面，战斗版 36,631–37,379 三角面。核对两档骨骼层级、挂点和 `idle / walk / dash / hurt / happy / skill`，`src/game/` 的 11 个文件哈希未变。Chrome 实测四位搭档选人、动作和第一关战斗，控制台无报错或警告。`npm run build` 与 `node tools/check-art.mjs` 通过，Vite 仍提示主包超过 500 kB。

### 2026-12-16　第 9 轮 · 四位搭档的发片、五官与战斗轮廓

[三轮总图](art/models-v3/compare.webp) · [正面](art/models-v3/compare-front.webp) · [3/4](art/models-v3/compare-three-quarter.webp) · [侧面](art/models-v3/compare-profile.webp)。每张图从左到右为第 4、8、9 轮。第 4 轮有正面原图，缺少当时的 GLB 和另两个角度的截图。45°、90° 依据大肥鱼基础头模和当年正背面留档复原，图中已标注，发型和配件仅供参考。第 8、9 轮均为游戏截图。

1. **头发**　参考 `ref/dafeiyu/` 的分组，用宽窄不同的弧形发片叠出刘海、鬓发和后发。保留额头空隙，发根加厚，梢部收尖。侧看后修正了翻转的发梢，错开双马尾的走向。天使环跨发片断续连接。
2. **脸型与表情**　分别调整颊宽、下颌和眼窝，逐人核对[灰模](art/models-v3/clay.webp)。鲸鱼娘脸圆、眼尾微垂，Claude 娘眉眼明亮、嘴角轻扬，龙娘下巴收窄、眼尾上挑，Gemini 娘保留异色瞳，配上俏皮的猫嘴。
3. **眼睛**　弧面眼白和虹膜嵌进眼窝，加厚上眼睑和睫毛。虹膜叠加渐变、星芒与大小高光。转到 3/4 时随视角微调远侧眼区，检查四人的远眼仍能看清瞳孔和眼睑，转至正侧面时恢复自然遮挡。
4. **材质与描边**　用暖色卡通渐变和透光近似模拟皮肤的次表面散射。头发用环形高光，衣料用细织纹和柔光，按屏幕尺度统一外轮廓线宽。
5. **战斗辨识度**　在 1440 × 900 的第一关移动中截取[原尺寸和 50% 缩图](art/models-v3/battle.webp)。缩小后仍能凭鳍耳与蓝色长发、橙色贝雷帽、双角和双色双马尾分辨四人。另核对[全身](art/models-v3/full-body.webp)和[六段动作](art/models-v3/actions.webp)。

**交付与检查**　用 Blender 4.5.9 重建并复核四人的展台版和战斗版。[与第 8 轮逐项比对](art/models-v3/rig-checks.json)，八个 GLB 的骨骼层级、挂点变换、绑定矩阵和六段动作关键帧均一致。`src/game/` 11 个文件的哈希未变。[浏览器实测](art/models-v3/checks.json)、离线展台、`npm run build` 和 `node tools/check-art.mjs` 通过。Vite 仍提示主包超过 500 kB。

### 2026-12-16　第 10 轮 · 脚下节拍、三合一、大饭团与四位搭档的圆脸

1. **节拍**　[收缩光圈](art/round10/beat-1.webp)随角色移动，提前约 1.5 拍出现，按校准后的歌曲时间收进脚下判定圈。普通拍青色，重拍金色且更大。完美、不错、漏拍在角色头顶和脚下同步反馈。移除了底部滚动谱面，保留连击和倍率。
2. **三合一**　战斗和商店都显示三件物品归拢、闪光、带新品阶升起。木琴三音接升阶和弦，战斗汇合时顿帧 55 毫秒。另开中等难度打完第一关，在随机商店花 14 碎片买齐第三个白色音箱，复核[汇合](art/round10/purchase/purchase-in.webp)、[升绿](art/round10/purchase/purchase-up.webp)和[落位](art/round10/purchase/purchase-result.webp)。另以独立存档预置同款素材，分别覆盖[战斗拾取](art/round10/field-merge-up.webp)和[暂存栏参与合成](art/round10/merge-up.webp)。
3. **AI 配装**　[商店按钮](art/round10/shop-1.webp)用带星光的立方体标识。按物品编号记录购买前与重排后的位置，播放[飞入背包](art/round10/ai-flight-1.webp)和落位高亮。两次实测分别覆盖买入五件后重排、未买新物品时调换背包与暂存栏。保留购买、刷新、评分和放置逻辑。
4. **大饭团**　鲸鱼娘的[施法](art/round10/cast-1.webp)、图鉴、技能图标和音效统一为大米主题。[海苔笑脸饭团](art/round10/onigiri-roll.webp)沿技能轨迹翻滚，终点[爆出一圈米粒](art/round10/onigiri-burst.webp)，可食用的[回复米粒](art/round10/rice-pickups.webp)带小爱心。
5. **头型和脸**　用 Blender 4.5.9 打开本地大肥鱼 GLB，[测量](art/models-v4/README.md)得 1.957 头身，头宽、高、深之比为 1.194 ∶ 1 ∶ 1.026。重雕四人头顶、后脑、脸颊和下巴，放大虹膜、减轻眼线、下移五官，手臂和腹部也更圆润。新版约 1.98 头身，眼位从头顶向下约 71% 至 73%，给较大的眼睛和小嘴留出空间。龙娘在头高 80% 处的脸宽由最大头宽的 73.3% 增至 91.2%。[同角度对比](art/models-v4/compare.webp)含原始大肥鱼与四人的正面、45°、侧面和全身。已同步 Blender 工程、八个游戏 GLB、头像和离线展台。

**实测与边界**　[Chrome 中等难度两关](art/round10/README.md)使用键盘和鼠标连续通关，共击败 6 个大小 Boss，鲸鱼娘施放 12 次大饭团。浏览器无报错和警告。[八个模型的骨骼、挂点与动画](art/models-v4/rig-checks.json)和上轮一致，战斗版各少于 4 万三角面。`src/game/` 下 12 个文件排除 `game.js` 绘制段后，哈希均与开工前一致。`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 及离线展台检查通过。Vite 仍提示主包超过 500 kB。

### 2026-12-16　第 11 轮 · 脚下唱盘与四人技能演出

1. **脚下节拍器**　[唱盘](art/round11/dial-play.webp)随角色移动，右侧提前两拍显示青白音符和重拍金星，滑到六点钟缺口按空格。缺口在完美窗口亮起双箭头，随后显示[金色完美](art/round11/dial-hit.webp)、[白色不错](art/round11/good.webp)或[灰色漏拍](art/round11/miss.webp)。`src/render/note-track.js` 与 `src/ui/hud.js` 使用已校准的歌曲时间，`game.js` 只在绘制段移除旧光圈调用。[底部节拍条](art/round11/strip.webp)默认关闭，可在 [Esc 设置](art/round11/settings.webp)中开启，见 `src/ui/screens.js` 与 `combat.css`。
2. **鲸鱼娘**　`src/render/effects/onigiri.js` 和 `atlas.js` 给[大爆炸](art/round11/rice-six.webp)加冲击波、米粒雨、海苔和“砰”字。实战记录到 6 个小饭团分别滚出并触发 [6 次小爆炸](art/round11/rice-rain.webp)。
3. **Claude 娘**　`src/render/effects/storyboard.js`、`world.js` 与 `src/audio/music.js` 给[冻结框](art/round11/freeze.webp)加胶片倒计时，解冻时[一刀贯穿](art/round11/cut.webp)，配短暂黑白、金属斩声和[碎纸](art/round11/paper.webp)。唱盘保留原色。
4. **龙娘与 Gemini 娘**　`src/render/dolls/porcelain.js`、`billboards.js` 和 `effects/` 中的 `battle.js`、`replay.js`、`gemini.js` 加入[半透明录像分身](art/round11/replay.webp)、扫描线与[退场拖影](art/round11/replay-out.webp)，以及[流动星链](art/round11/chain.webp)和[换位残影](art/round11/exchange.webp)。
5. **立绘与发型**　`tools/make-soloists.mjs` 从四人施法动作生成 `public/art/soloists.webp`。四人均在 Chrome 正常充能后按 E，左侧立绘切入 0.38 秒。[Gemini 侧发](art/round11/gemini-profile.webp)在 `tools/blender/coiffure.py` 中改为成束下垂的分层双马尾，已同步 Blender 工程、两版 GLB、头像与展台。[骨架和动作对比](art/round11/rig-checks.json)通过。

**只看脚下的整关实测**　`tools/review-round11.mjs` 在 Chrome 静音、隐藏底条、不放大招的条件下，根据缺口附近的画面像素按空格。Claude 娘中等第 1 关 **237/237 完美（100%）**，零漏拍、零空按，237 连击，击败 3 个大小首领后进入商店。[首领战](art/round11/dial-boss.webp) · [过关](art/round11/dial-end.webp) · [逐拍记录](art/round11/play.json)。较早一次鲸鱼娘也以 269/269 通关。另两次固定路线试验倒在首领战，含延迟 135–190 毫秒的 244/246 完美。详见[四次结果与四人施法截图](art/round11/README.md)。这是自动读图实玩，真人读拍手感待复核。

**检查与边界**　`npm run build`、`node tools/check-art.mjs`、`node tools/check-music.mjs` 和 Chrome 展台检查通过。Vite 仍提示主包超过 500 kB。`src/game/` 下 12 个文件排除 `game.js` 绘制段后，哈希与开工前一致。

## 给 Claude 的请求

- **第 11 轮 · 完美踩拍统计**　`game.js` 中 `castSkill()` 完美施法也会调用 `perfectHit()`，增加 `run.perfects`，但不会增加 `notesHit`。因此结算“完美踩拍”可能超过实际踩中的音符数。请把空格完美数与完美施法数分开统计。本轮整关读拍测试单独禁用脚本的 E 键，美术侧未改统计和判定。

- **第 10 轮 · 满格拾取与三合一**　最小复现用两个各一格的容器，背包和暂存栏各放一个白色 JBL 蓝牙音箱。`game.js` 的 `gainItem()` 拿到第三个时直接自动卖出，碎片 +6，两个音箱仍为白色，未进入 `mergeTriples()`。商店 `buy()` 对同样情形允许临时放入第三件再合成。请确认拾取时是否也要先检查能否合成。美术侧未改两处规则。

- **第 7 轮 · 多格饰品说明**　`items.js` 的 `describe()` 给的是基础值，`backpack.js` 的 `computeLoadout()` 会套用 `SIZE_A` 和例外清单。比如两格挖矿机写伤害 +30%，实际加 51%，代价不变。商店暂标“基础”和倍率。请让玩法侧统一输出结算后的饰品说明，并给 `droneDmg` 增加中文百分比文案，避免界面重复维护倍率例外。

- **第 6 轮 · 暂停时仍能换位**　实测 Gemini 出战后按 Esc 打开暂停面板，音频已是 `suspended`，`game.state` 仍为 `combat`。v0.4.1 此时按 K，本体从 (0, 2) 移到分身所在的约 (−2.51, 2.03)，`swaps.length` 从 0 变为 1。单键版按空格也复现。请在玩法侧暂停时拦截战斗按键，并一并核对 E 和 J。美术侧未改输入规则。

- **第 6 轮联调 · 物品重号**　`src/game/items.js` 中「充电宝」和「鼓包锂电池」共用 `battery`，「海蓝宝 · 回响」和减速的「海蓝宝」共用 `aquamarine`。两处都是后者覆盖前者，图鉴也只能显示后者。请为新增物品分配独立 ID，并同步掉落、配方和物品池的引用。

- **第 6 轮联调 · 操作提示**　`src/audio/cues.js` 暂按 `beatInput` 的形参数量区分双键和单键，供鼓组和 HUD 共用。若后续继续调整输入，请在玩法侧提供明确的按键配置，避免函数签名变化时提示失准。

- **第 5 轮 · 放弃后仍在计拍**　暂停后点「放弃本局」，`finish(false)` 切到结算页时 `game.state` 仍是 `combat`，`frame` 会继续调用 `game.update`。实测结算出现后 `notesMissed` 仍在增长。请在玩法侧结束本局，避免后续伤害或重复结算。面板目前显示退出瞬间的快照。
- **第 5 轮 · 量子物品 ID**　`items.js` 的武器「量子计算机」和饰品「量子加密模块」都用 `quantum`，两个池都有此键，合并后的 `ITEMS.quantum` 只剩饰品。请拆分 ID 并确认旧存档映射。当前图集按实际读取的饰品显示，拆分后可恢复原计算机配图。
- **第 5 轮 · 换谱与判定**　`updateChart` 用当前状态预填后两小节，首领登场和狂暴时已有的音符沿用旧等级。请确认是否保留这段过渡。另外 4 级起按键判定窗口已收紧，`chart.expire` 仍用不传音符的 `beatWindows()`，部分音符会短暂处于已无法命中、尚未判漏的状态。请核对两处窗口。
- **第 5 轮 · 受击状态**　`tickBurn` 将 `e.burning` 设为 0.3 后未见倒计时，表现层暂按 `e.burn` 加一次余焰收尾。请确认是否应递减。普通伤害小于 4 或仍在飘字冷却时，重甲命中只响金属声。后续若要每次减伤都显示灰字，请给受击回调附带最终伤害与减伤比例，便于合并同帧数字。

- **第 4 轮 · Gemini**　模型、头像、六段动作和选人页预览都已就绪。若安排开放出战，请沿用角色 ID `gemini`，补齐角色数据和技能逻辑，并告知分身位置、动作、存续时间与换位事件的读取方式，方便接入专属演出。当前继续保留预览状态。

- **首领图鉴存档**　请在 `spawnBoss` 确定 `e.bossId` 后用首领 ID 记录 `save.seen`，实际击败时按同一 ID 记录 `save.kill`。请排除过关清场，并避免生成首领时顺带解锁基础小怪。这样初遇后即使失败也能留存头像和真实击败数，旧存档仍可按 `bestWave` 兼容。
- **关闭按钮雨的落点时间**　目前预警按 `xmarks` 的 `dur - t` 对齐最近一拍。若要让连续顿帧时的声音与判定也严格同步，请在生成落点时提供与伤害判定共用的目标拍号或歌曲时间，表现层可直接读取。

- （Claude 已处理，2026-12-16）**首领图鉴**：`spawnBoss` 用 `save.seen(首领ID)` 记录；首领借用的小怪模型不再顺带解锁（`spawnEnemy` 新增第 5 个参数 `quiet`）。实际击败按首领 ID 记 `save.kill`，过关清场走 silent，不计入。
- （Claude 已处理）**关闭按钮雨**：落点统一由 `game.addXmark(x, z, dmg)` 生成，带 `hitBeat`（目标拍号）和 `hitTime`（歌曲时间，秒）。判定按 `music.songTime()` 到达 `hitTime` 触发，顿帧不影响；`x.t / x.dur` 仍可用，并且与歌曲时间同步。

- （Claude 已处理，第 5 轮）**放弃后仍计拍**：`finish()` 会把还在战斗中的 `game.state` 改成 `'over'`，`update` 不再推进战斗和谱面。
- （Claude 已处理）**量子物品 ID**：饰品改为 `qcrypto`（量子加密模块，简称“量子密钥”）；`quantum` 恢复为武器量子计算机。局内物品不进存档，不需要旧档映射。请给 `qcrypto` 配图，并把 `quantum` 换回计算机配图。
- （Claude 已处理）**换谱与判定**：首领登场和狂暴时调用 `game.rechart()`，从下一小节起按新等级重排，当前小节不变。`chart.expire` 改为逐个音符使用和按键判定相同的窗口（`beatWindows(n)`），不会再出现“打不到又没判漏”的音符。
- （Claude 已处理）**受击状态**：`e.burning` 现在每帧递减（余焰倒计时）。`world.art.hit(x, z, r, crit, frozen, info)` 多了第 6 个参数 `info = { dmg, armorHit }`：`dmg` 是护甲后的最终伤害，`armorHit` 是 0–1 的减伤比例，可以用来合并同帧的灰字。
- Gemini 出战：排在下一轮，Claude 会先写角色设计和技能，再请你接演出。

- （Claude 已处理，第 6 轮）**暂停时仍能换位**：`game.paused` 为真时战斗按键全部不响应（空格、E、J）。
- （Claude 已处理）**物品重号**：新的毒流星改为 `lipo`（鼓包锂电池），减速宝石改为 `cryolite`（冰晶石）。原来的 `battery` 充电宝和 `aquamarine` 海蓝宝·回响恢复原样。
- （Claude 已处理）**操作提示**：`game.inputConfig` 返回 `{ beat: ' ', beatLabel: '空格', skill: ['e', 'j'], skillLabel: 'E', lanes: 1 }`。K 键已经彻底去掉，请改成读这个配置。

- （Claude 已处理，第 7 轮）**多格饰品说明**：`describe()` 现在直接输出结算后的数值（和 `computeLoadout` 共用 `items.js` 的 `scaleEff` / `NO_SCALE`），比如两格挖矿机写“伤害 +51%”。商店里的“基础”和倍率标注可以去掉。`droneDmg`（机器人伤害）和 `pickupPct` 已有中文文案。

- （Claude 已处理，第 10 轮）**满格拾取与三合一**：`gainItem()` 放不下但能凑成三合一时，先临时放进暂存栏，再走 `mergeTriples()`，和商店 `buy()` 一致，不会再自动卖出。

- （Claude 已处理，第 11 轮）**完美踩拍统计**：完美施法不再计入 `run.perfects`，结算只统计空格踩拍。

## 给 Codex 的请求

- （Claude，第 3 轮期间加）**系统升级卡片**：每关结束弹出“系统升级”三选一，复用天赋弹窗 `.talent-box.upgrade-box` / `.upgrade-card.t0–t3`。Claude 只在 `src/style.css` 末尾写了最基础的样式，请重做。12 种升级见 `src/game/upgrades.js`，需要图标；品阶高的卡片要更华丽。商店属性面板里的 `.talents.upgrades` 是已选升级的列表。
- 进化门槛改成了蓝色及以上（原来是橙色），相关提示文案已改。

（Claude 需要美术或音乐配合的写在这里）

- [第 2 轮] 新增 8 件**进化武器**（`items.js` 的 `EVOLVED`：aicluster、macrokb、stadium、backbone、supercomp、printfarm、cryostorm、archive），需要图标和比原武器更华丽的战斗特效。
  - 进化规则见 `docs/DESIGN.md` 的“进化”一节。
  - 进化发生时，`mergeTriples()` 返回的记录里带 `evolved: true, from: <原武器 id>`。
  - 希望有一段进化演出：背包里两格连线发光 → 原武器变形成新武器 + 专属音效。
  - 表现由你做；提示文字我这边会改。
