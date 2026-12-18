import { defineConfig } from 'vite';
export default defineConfig({
  base: './', // 上传到 B站 Toy 等子路径托管时资源用相对路径
  build: { target: 'es2022' },
  esbuild: { target: 'es2022' },
  // .tools（Blender 便携版）和 ref（参考模型仓库）很大，开发服务器不用盯
  server: { watch: { ignored: ['**/.tools/**', '**/.play/**', '**/ref/**', '**/tools/blender/**/*.blend*'] } },
});
