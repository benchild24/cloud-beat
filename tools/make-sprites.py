"""把桌宠的动画 webp 转成游戏用的精灵图集。

读取 ../DSH-desktop-pets/themes/dsh-*/assets/*.webp，每个动画抽最多 MAX_FRAMES 帧，
按角色统一裁边（所有动画共用一个包围盒，保证脚底对齐），缩放到 FRAME_H 高，
输出 public/sprites/<角色>.png（每行一个动画）和 public/sprites/sprites.json。

注意：这些素材授权不可商用，只用于本地原型。
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "..", "DSH-desktop-pets", "themes")
OUT = os.path.join(ROOT, "public", "sprites")
FRAME_H = 180
MAX_FRAMES = 16

CHARS = {
    "whale": ("dsh-whale", {"idle": "whale-idle", "walk": "whale-walk", "hurt": "whale-dizzy",
                            "happy": "whale-happy", "skill": "whale-spout"}),
    "claude": ("dsh-claude", {"idle": "claude-idle", "walk": "claude-walk", "hurt": "claude-dizzy",
                              "happy": "claude-happy", "skill": "claude-bloom"}),
    "gpt": ("dsh-gpt", {"idle": "gpt-idle", "walk": "gpt-walk", "hurt": "gpt-dizzy",
                        "happy": "gpt-happy", "skill": "gpt-bloom"}),
}


def load_frames(path):
    im = Image.open(path)
    n = getattr(im, "n_frames", 1)
    step = max(1, round(n / MAX_FRAMES))
    frames = []
    for i in range(0, n, step):
        im.seek(i)
        frames.append(im.convert("RGBA").copy())
        if len(frames) >= MAX_FRAMES:
            break
    return frames, n


def main():
    os.makedirs(OUT, exist_ok=True)
    # 保留其他美术管线生成的角色（例如双生星光）。
    manifest_path = os.path.join(OUT, "sprites.json")
    manifest = {}
    if os.path.exists(manifest_path):
        with open(manifest_path, encoding="utf-8") as fp:
            manifest = json.load(fp)
    for char, (theme, anims) in CHARS.items():
        all_frames = {}
        bbox = None
        for anim, name in anims.items():
            p = os.path.join(SRC, theme, "assets", name + ".webp")
            if not os.path.exists(p):
                sys.exit("缺少素材: " + p)
            frames, total = load_frames(p)
            all_frames[anim] = (frames, total)
            for f in frames:
                b = f.getchannel("A").point(lambda a: 255 if a > 24 else 0).getbbox()
                if b:
                    bbox = b if bbox is None else (min(bbox[0], b[0]), min(bbox[1], b[1]),
                                                   max(bbox[2], b[2]), max(bbox[3], b[3]))
        pad = 4
        bbox = (max(0, bbox[0] - pad), max(0, bbox[1] - pad), bbox[2] + pad, bbox[3] + pad)
        bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        scale = FRAME_H / bh
        fw, fh = int(round(bw * scale)), FRAME_H
        cols = max(len(fr) for fr, _ in all_frames.values())
        sheet = Image.new("RGBA", (fw * cols, fh * len(anims)), (0, 0, 0, 0))
        info = {"frameW": fw, "frameH": fh, "cols": cols, "rows": len(anims), "anims": {}}
        for row, (anim, (frames, total)) in enumerate(all_frames.items()):
            for c, f in enumerate(frames):
                cut = f.crop(bbox).resize((fw, fh), Image.LANCZOS)
                sheet.alpha_composite(cut, (c * fw, row * fh))
            # 原动画大约 24fps；抽帧后按比例换算播放速度
            fps = max(6, min(14, round(24 * len(frames) / max(1, total))))
            info["anims"][anim] = {"row": row, "frames": len(frames), "fps": fps}
        sheet.save(os.path.join(OUT, char + ".png"), optimize=True)
        manifest[char] = info
        print(char, sheet.size, {k: v["frames"] for k, v in info["anims"].items()})
    with open(os.path.join(OUT, "sprites.json"), "w", encoding="utf-8") as fp:
        json.dump(manifest, fp, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
