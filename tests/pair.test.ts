import { describe, expect, it } from 'vitest';
import { compilePair } from '../src/lib/pair';
import type { Project, VideoShot } from '../src/lib/types';
import exampleJson from '../examples/xtech-tvc.json';

function example(): Project {
  return JSON.parse(JSON.stringify(exampleJson)) as Project;
}

function videoShot(p: Project): VideoShot {
  return p.shots.find((s) => s.id === 'S01') as VideoShot;
}

/** 按句切分（与预览高亮同一口径的简化版） */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[。！？])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

describe('双输出 compilePair', () => {
  it('首帧含第一分段定格，图生视频含全部分段与运镜', () => {
    const p = example();
    const v = videoShot(p);
    v.focal = '85mm';
    v.segments[0].focus = '浅景深背景虚化';
    v.mood = '克制冷静';
    const { firstFrame, imageToVideo } = compilePair(p, 'S01');
    // 首帧：起始动作 + 第一分段景别/角度，不含第二分段、不含运镜
    expect(firstFrame).toContain('画面定格在这一瞬间：充电盒盒盖缓缓打开');
    expect(firstFrame).toContain('浅景深背景虚化');
    expect(firstFrame).toContain('中近景');
    expect(firstFrame).not.toContain('升起并旋转');
    expect(firstFrame).not.toContain('前推');
    // 图生视频：两段都在，运镜与声音都在
    expect(imageToVideo).toContain('以首帧画面为起点');
    expect(imageToVideo).toContain('0-2秒');
    expect(imageToVideo).toContain('2-5秒');
    expect(imageToVideo).toContain('缓慢小幅前推');
    expect(imageToVideo).toContain('升起并旋转半周');
    expect(imageToVideo).toContain('不加背景音乐');
    expect(imageToVideo).toContain('不要出现字幕');
  });

  it('空值不留痕：新字段全空时无残留标点与空括号', () => {
    const p = example();
    const { firstFrame, imageToVideo } = compilePair(p, 'S01');
    for (const out of [firstFrame, imageToVideo]) {
      expect(out).not.toMatch(/[，。；：]{2,}/);
      expect(out).not.toContain('（）');
      expect(out).not.toContain('焦段：');
      expect(out).not.toContain('氛围');
      for (const line of out.split('\n')) {
        expect(line).not.toMatch(/^[，。；：]/);
      }
    }
  });

  it('改运镜只变图生视频，首帧逐字不变', () => {
    const p = example();
    const before = compilePair(p, 'S01');
    videoShot(p).segments[0].move.type = '后拉';
    const after = compilePair(p, 'S01');
    expect(after.firstFrame).toBe(before.firstFrame);
    expect(after.imageToVideo).not.toBe(before.imageToVideo);
    expect(after.imageToVideo).toContain('后拉');
  });

  it('改焦段只变对应那一句（两个输出各自成立）', () => {
    const p = example();
    videoShot(p).focal = '50mm';
    const before = compilePair(p, 'S01');
    videoShot(p).focal = '85mm';
    const after = compilePair(p, 'S01');
    for (const key of ['firstFrame', 'imageToVideo'] as const) {
      const b = sentences(before[key]);
      const a = sentences(after[key]);
      expect(a.length).toBe(b.length);
      const changed = a.filter((s, i) => s !== b[i]);
      expect(changed.length).toBe(1);
      expect(changed[0]).toContain('85mm');
    }
  });

  it('首帧画面优先：填了静止瞬间就用它，图生视频不受影响', () => {
    const p = example();
    const v = videoShot(p);
    const before = compilePair(p, 'S01');
    v.firstFrame = '盒盖微微开启，耳机还躺在盒里';
    const after = compilePair(p, 'S01');
    expect(after.firstFrame).toContain('画面定格在这一瞬间：盒盖微微开启，耳机还躺在盒里');
    expect(after.firstFrame).not.toContain('缓缓打开');
    expect(after.imageToVideo).toBe(before.imageToVideo);
  });

  it('首帧画面留空或纯空格时回退第一分段动作', () => {
    const p = example();
    const v = videoShot(p);
    v.firstFrame = '   ';
    const { firstFrame } = compilePair(p, 'S01');
    expect(firstFrame).toContain('画面定格在这一瞬间：充电盒盒盖缓缓打开');
  });

  it('图像镜头与未知 id 报错', () => {
    const p = example();
    expect(() => compilePair(p, 'S02')).toThrow();
    expect(() => compilePair(p, '不存在')).toThrow();
  });
});
