// 角色精灵图（由 tools/make-sprites.py 从桌宠动画生成）
import * as THREE from 'three';

const FACING = { whale: -1, claude: 1, gpt: 1 }; // 鲸鱼娘的走路动画原本朝左

export class CharSprite {
  constructor(id, info, texture, image) {
    this.id = id; this.info = info; this.texture = texture; this.image = image;
    this.aspect = info.frameW / info.frameH;
    this.facing = FACING[id] || 1;
  }
  frameIndex(anim, t) {
    const a = this.info.anims[anim] || this.info.anims.idle;
    const once = anim === 'skill' || anim === 'hurt';
    let f = Math.floor(t * a.fps);
    f = once ? Math.min(f, a.frames - 1) : f % a.frames;
    return a.row * this.info.cols + f;
  }
  // 在 2D canvas 上画一帧（角色选择界面用）
  drawTo(g, anim, t, x, y, h) {
    const a = this.info.anims[anim] || this.info.anims.idle;
    const f = Math.floor(t * a.fps) % a.frames;
    const { frameW: fw, frameH: fh } = this.info;
    const w = h * this.aspect;
    g.drawImage(this.image, f * fw, a.row * fh, fw, fh, x - w / 2, y - h, w, h);
  }
}

export async function loadCharSprites(base = 'sprites/') {
  const manifest = await (await fetch(base + 'sprites.json')).json();
  const out = {};
  await Promise.all(Object.entries(manifest).map(async ([id, info]) => {
    const img = new Image(); img.src = base + id + '.png';
    await img.decode();
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4;
    out[id] = new CharSprite(id, info, tex, img);
  }));
  return out;
}
