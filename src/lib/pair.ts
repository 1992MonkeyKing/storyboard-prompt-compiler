// 首帧图 + 图生视频双输出：同一份分镜数据，两个模板。
// 措辞全部在 templates/first-frame.json 与 templates/i2v.json（数据），
// 这里只负责把模板交给既有编译引擎，不写死任何措辞。
// 两个模板不注册进 listPlatforms，避免影响原有平台选择逻辑。

import { compileWithTemplate } from './compile';
import type { PlatformTemplate, Project } from './types';
import firstFrameTemplateJson from '../../templates/first-frame.json';
import i2vTemplateJson from '../../templates/i2v.json';

export interface PromptPair {
  /** 首帧图提示词：第一分段的景别/角度/起始动作定格 */
  firstFrame: string;
  /** 图生视频提示词：全部分段的运镜、动作、台词与声音 */
  imageToVideo: string;
}

const FIRST_FRAME = firstFrameTemplateJson as PlatformTemplate;
const IMAGE_TO_VIDEO = i2vTemplateJson as PlatformTemplate;

/** 纯函数：输出只由 project 数据与两个模板决定。仅视频镜头可用。 */
export function compilePair(project: Project, shotId: string): PromptPair {
  const shot = project.shots.find((s) => s.id === shotId);
  if (!shot) throw new Error(`未知镜头 id: ${shotId}`);
  if (shot.kind !== 'video') throw new Error('首帧 + 图生视频双输出仅支持视频镜头');
  return {
    firstFrame: compileWithTemplate(project, shot, FIRST_FRAME),
    imageToVideo: compileWithTemplate(project, shot, IMAGE_TO_VIDEO),
  };
}
