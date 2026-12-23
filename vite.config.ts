import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// 阶段 2：界面开发。
export default defineConfig({
  // 相对路径：可作为个人网站二级页面或本地文件直接打开
  base: './',
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
