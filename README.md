# 云端小镇 · 节拍守护

网页上的波次生存游戏，玩法类似土豆兄弟，加了两个特色：

- **节拍驱动**：武器踩着音乐的节拍开火，每一发都是和弦里的一个音，所以武器越多，音乐越丰富。连续踩准拍子，全部伤害越来越高；连击到 10、30、50、100 时全屏爆发一次。
- **背包构筑**：商店里买的东西要放进网格背包才生效。物品有形状，可以旋转；挨着放能互相加成，特定的两件挨在一起会触发“合鸣”。

画风是动漫加吉卜力式的治愈风。怪物被打败后会化成花瓣，地上会长出小花；每清完一波，草原就恢复一些颜色。

一局 6 关，每关约 2.5 分钟，分布在清晨草原、午后小镇、黄昏霓虹夜城和午夜机房。鲸鱼娘、Claude 娘、GPT 龙娘和 Gemini 娘都可出战。四位搭档都能旋转、近看和切换动作。物品图集覆盖 115 件物品，包含 8 件进化装备。

[四位搭档的六种动作](docs/art/round4/motions.webp) · [离线 3D 展台](docs/art/showroom.html) · [装备和技能图册](docs/art/catalog.html) · [模型、场景与美术清单](docs/art/README.md)

## 运行

```powershell
npm install
npm run dev
```

然后在浏览器打开 http://127.0.0.1:5190 。

## 操作

| 按键 | 作用 |
|---|---|
| WASD / 方向键 | 移动 |
| 空格 | 踩拍（音符转到脚下圆盘的缺口时按，完美会震出冲击波） |
| E | 角色技能（充满后可用，踩拍放出更强） |
| Esc | 暂停 / 音量 / 画面跳动强度 |
| 手机 / 平板 | 左下角方向盘移动，点屏幕其他地方踩拍，点技能图标放技能，右上角暂停 |
| 商店：拖拽 · R 或右键 | 摆放 · 旋转；同名同级的物品叠上去可以合成升级 |

## 目录

- `docs/DESIGN.md`：设计文档（玩法、系统、角色、路线图）
- `src/game/data.js` 汇总角色和天赋。物品在 `items.js`，场景、怪物和关卡在 `levels.js`。
- `src/game/game.js`：战斗主循环
- `src/game/backpack.js`：背包网格和属性计算
- `src/audio/music.js`：节拍时钟和实时合成的配乐、音效
- `src/render/` 包含三维角色和敌群、四个场景、战斗特效与贴图索引。
- `src/ui/`：战斗界面、背包商店、菜单
- `tools/make-sprites.py`：把桌宠动画转成角色精灵图

## 素材说明

[角色](src/render/dolls/)和[怪物](src/render/foes/)共用游戏和展台的三维模型，头像从模型渲染，龙娘分身使用三维投影。四个区域结合手绘地面和三维布景。[技能特效](src/render/effects/)读取战斗中的位置、范围和持续时间。运行 `node tools/check-art.mjs` 可核对关卡、装备、模型和动作。音乐和音效由 Web Audio 实时合成。

## 致谢

原型「溟月」由上善无形设计，女仆鲸鱼娘 / DeepSeek 版由 ZipZipPipe 设计，[大肥鱼 Q 版 3D 模型 v1.0.2](https://github.com/PekolandBBQ/Deepseek-Dafeiyu-Chibi-3D-Model/tree/v1.0.2) 由 PekolandBBQ 制作。

本项目从女仆装和基础身体两份 GLB 制作四位搭档，重做发型、服装、配饰与表情，精简并合并蒙皮网格与贴图，补充次级骨骼、六段游戏动画、节拍动作和渲染头像。角色改编素材沿用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 的署名、非商业与相同方式共享条件。围裙上的 DeepSeek 标志及商标权归各自权利人所有。

**仅用于本地非商业原型。** 旧主题的原始设定图授权仍需核实。详见[角色素材说明](public/models/NOTICE.md)、[既有主题来源](docs/art/README.md#角色来源与改动)和[模型重建步骤](tools/blender/README.md)。
