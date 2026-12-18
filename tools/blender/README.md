# 四位搭档的模型与动画

在项目根目录运行。输入是只读的 `ref/dafeiyu/assets/大肥鱼.glb` 和 `大肥鱼-基础身体.glb`。前者用于鲸鱼娘，后者用于 Claude、GPT、Gemini。改编美术沿用 CC BY-NC-SA 4.0，署名见[角色素材说明](../../public/models/NOTICE.md)。

## 打开工程

- [face.blend](face.blend) 的四行从上到下为鲸鱼娘、Claude 娘、龙娘和 Gemini 娘。每行从左到右是高模、展台头部和战斗头部。每位角色有独立的头型和两张从高模烘焙的切线空间法线。
- [鲸鱼娘](whale.blend) · [Claude 娘](claude.blend) · [GPT 龙娘](gpt.blend) · [Gemini 娘](gemini.blend) 内含蒙皮、贴图与六段动作。在动作编辑器或 NLA 中查看。隐藏的 `Source • unbound surfaces` 集合保留了静止姿势的独立建模部件，检查时可先隐藏蒙皮模型。
- 手工修改请另存工程。以下命令会从脚本重建并覆盖同名文件。常规 GLB 查看器显示基础表情与骨骼动作。[游戏材质](../../src/render/dolls/porcelain.js)还会读取图集内的面部法线、表情和发丝标记，加上轮廓光与高光。

## 重建模型

使用 Blender 4.5.9、Node、项目的 Three.js 和可由 Node 加载的 `sharp`。若 `sharp` 或下文的 `playwright` 安装在项目外，可将 `NODE_PATH` 指向相应的 `node_modules`。这些工具仅在制作阶段使用。

```powershell
$blender = ".tools/blender-4.5.9-windows-x64/blender.exe"
& $blender -b --factory-startup --python-exit-code 1 -P tools/blender/sculpt.py
node tools/blender/build.mjs
& $blender -b --factory-startup --python-exit-code 1 -P tools/blender/studio.py
& $blender -b --factory-startup --python-exit-code 1 -P tools/blender/measure.py
node tools/check-art.mjs
```

1. [sculpt.py](sculpt.py) 按角色细分高模、重排面部布线，在 Cycles 烘焙展台和战斗两档法线。[eyes.py](eyes.py) 沿眼窝生成独立眼白、虹膜、眉睫和表情。[coiffure.py](coiffure.py) 用带折边和回面的截面沿曲线铺发片。[tailoring.py](tailoring.py) 组装头脸、身体和衣褶。中间网格、工程和烘焙图放在 `.tools/models-v4/`。
2. [build.mjs](build.mjs) 通过 [bodies.mjs](bodies.mjs) 和 [wardrobe.mjs](wardrobe.mjs) 组装身体、配件与原有骨架。[mesh.mjs](mesh.mjs) 按部件精简网格，[paint.mjs](paint.mjs) 打包法线、[左右虹膜](iris.mjs)与衣料图集，[motion.mjs](motion.mjs) 写入 `idle`、`walk`、`dash`、`hurt`、`happy`、`skill`。每档使用一个蒙皮网格和一张图集。
3. 构建脚本自动调用 Blender 运行 [occlusion.py](occlusion.py)，按整套衣发和身体的遮挡烘焙顶点色，写入 `public/models/<id>.glb`、`public/models/<id>.field.glb` 和 `docs/art/models/<id>.glb`。可用环境变量 `BLENDER` 指向其他 Blender 路径，`ART_STATS=1` 会输出战斗版各部件面数。
4. [studio.py](studio.py) 导回两个版本，检查蒙皮、UV、顶点色、动作和战斗面数，保存四个可独立打开的角色工程。
5. [measure.py](measure.py) 导入大肥鱼原件和两档角色，测量头身、眼位、眼距和脸颊截面，输出[量测数据](../../docs/art/models-v4/measurements.json)。

单独修改一位时，在两条 Blender 命令末尾追加 `-- whale`，在 Node 构建命令末尾追加 `whale`。可换成 `claude`、`gpt` 或 `gemini`。已有面部缓存且头部基底未变时，第一条命令可用 `-- parts whale` 跳过法线烘焙。第一次重建应包含四位，便于汇总头部工程。

若要与旧版本逐项比较骨架，先将旧的八个 GLB 保存在单独目录，再重建。运行 `node tools/blender/compare-rigs.mjs <旧版本目录>` 比较全部关节、挂点、绑定矩阵、通道与关键帧。默认读取第 9 轮备份 `.tools/models-v4/original/`。

## 游戏内复查

先运行 `npm run dev`，确认开发页位于 `http://127.0.0.1:5190/`。另开终端运行下列命令。浏览器检查使用 Playwright 与本机 Chrome 的临时配置。

```powershell
node tools/review-models.mjs portraits
node tools/make-gallery.mjs
node tools/review-models.mjs study
node tools/review-models.mjs shots
node tools/review-models.mjs clay
node tools/review-models.mjs compare-heads
node tools/review-art.mjs gallery .tools/models-v4
node tools/check-art.mjs
npm run build
```

[复查脚本](../review-models.mjs) 的 `portraits` 更新游戏头像，随后重建[离线展台](../../docs/art/showroom.html)。`study` 将中性背景试拍留在缓存目录。`shots` 逐一操作选人页、旋转近景、播放动作并进入第一关，还会记录实际载入的 GLB、骨骼数与动作名。`clay` 用无纹理材质分别检查四种头型和眼窝。

`compare-heads` 在同一光照和正交相机下对照原始 GLB 与本轮四位搭档，生成[并排图](../../docs/art/models-v4/compare.webp)。原图和量测方法见[第 10 轮说明](../../docs/art/models-v4/README.md)。

第 9 轮的 `reference` 与 `boards` 命令保留给旧版对照，默认写入 [models-v3](../../docs/art/models-v3/compare.webp)。复做旧图前需要对应旧模型和第 4 轮留档。
