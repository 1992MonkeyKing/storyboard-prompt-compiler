import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { compile, listPlatforms, unsupportedAssets } from '../../lib/compile';
import { compilePair } from '../../lib/pair';
import type { Project } from '../../lib/types';
import { diffHighlight, splitSentences } from '../diff';
import { paramsCopyText, paramsLine } from '../export';
import { CopyButton } from './controls';
import { validateShot } from '../validate';
import { versionsOf } from '../versions';
import VersionsModal from './VersionsModal';

interface Props {
  project: Project;
  shotId: string | null;
  platformId: string;
  onPlatformChange: (id: string) => void;
}

type OutputTab = 'platform' | 'firstFrame' | 'imageToVideo';

const TAB_LABELS: Record<OutputTab, string> = {
  platform: '平台提示词',
  firstFrame: '首帧图',
  imageToVideo: '图生视频',
};

/**
 * 编译预览：每次数据变化即时重编；与“上一次编译结果”按句对比，
 * 只有新增/变化的句子高亮。视频镜头有三个输出页签（平台 / 首帧图 / 图生视频），
 * 每个输出各自维护对比基线、各自复制；图像镜头保持原样（只有平台输出）。
 */
export default function Preview({ project, shotId, platformId, onPlatformChange }: Props) {
  const platforms = useMemo(() => listPlatforms(), []);
  const [tab, setTab] = useState<OutputTab>('platform');
  const [versionsOpen, setVersionsOpen] = useState(false);

  const shot = shotId ? (project.shots.find((s) => s.id === shotId) ?? null) : null;
  const tpl = platforms.find((p) => p.id === platformId) ?? null;
  const mismatched = shot !== null && tpl !== null && tpl.kind !== shot.kind;
  const isVideo = shot?.kind === 'video';
  const activeTab: OutputTab = isVideo ? tab : 'platform';

  let output: string | null = null;
  let error: string | null = null;
  if (shot && !mismatched) {
    try {
      output =
        activeTab === 'platform'
          ? compile(project, shot.id, platformId)
          : compilePair(project, shot.id)[activeTab];
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }
  }
  const hints = shot ? validateShot(project, shot) : [];
  const versionCount = shot ? versionsOf(project, shot.id).length : 0;
  const skipped =
    shot && !mismatched && activeTab === 'platform'
      ? unsupportedAssets(project, shot.id, platformId)
      : [];

  let body: ReactNode;
  if (!shot) {
    body = <div className="empty-hint">在中间栏选择一个镜头，这里实时显示编译结果</div>;
  } else if (mismatched) {
    body = <div className="preview-error">该平台不支持此镜头类型</div>;
  } else if (error !== null) {
    body = <div className="preview-error">{error}</div>;
  } else if (output !== null) {
    body = (
      <HighlightedText
        key={`${shot.id}||${activeTab}||${activeTab === 'platform' ? platformId : ''}`}
        output={output}
      />
    );
  }

  return (
    <div className="preview">
      <div className="preview-head">
        <span className="panel-title">编译预览</span>
        {isVideo && (
          <div className="output-tabs" role="tablist" aria-label="输出类型">
            {(Object.keys(TAB_LABELS) as OutputTab[]).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={activeTab === t}
                className={activeTab === t ? 'output-tab output-tab-on' : 'output-tab'}
                onClick={() => setTab(t)}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>
        )}
        {activeTab === 'platform' && (
          <select value={platformId} onChange={(e) => onPlatformChange(e.target.value)} aria-label="切换平台">
            {platforms.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {shot && (
          <button
            type="button"
            className="btn btn-ghost btn-small"
            onClick={() => setVersionsOpen(true)}
            title="定稿时自动保存版本，可任选两个版本逐句对比"
          >
            版本（{versionCount}）
          </button>
        )}
        {output !== null && (
          <CopyButton
            label={`复制${TAB_LABELS[activeTab]}`}
            getText={() => output}
            title={`复制当前镜头的${TAB_LABELS[activeTab]}`}
          />
        )}
      </div>
      {shot && output !== null && (
        <div className="preview-params">
          <span className="params-text">参数：{paramsLine(shot)}</span>
          <CopyButton label="复制参数" getText={() => paramsCopyText(shot)} title="复制比例 / 分辨率 / 种子" />
        </div>
      )}
      {skipped.length > 0 && (
        <div className="preview-warning">
          该平台不支持此类素材，以下素材未写入提示词：{skipped.map((a) => a.file || a.id).join('、')}
        </div>
      )}
      {hints.length > 0 && (
        <ul className="hint-list">
          {hints.map((h, i) => (
            <li key={i} className={`hint hint-${h.level}`}>
              {h.level === 'warn' ? '⚠' : 'ℹ'} {h.message}
            </li>
          ))}
        </ul>
      )}
      <div className="preview-body">{body}</div>
      {versionsOpen && shot && (
        <VersionsModal project={project} shot={shot} platformId={platformId} onClose={() => setVersionsOpen(false)} />
      )}
    </div>
  );
}

/**
 * 单个输出的按句高亮：基线存在 ref 里，只在 output 真正变化时重算，
 * 无关重渲染（如顶栏自动保存）不会冲掉高亮。切换镜头/页签靠 key 重挂重置。
 */
function HighlightedText({ output }: { output: string }) {
  const prevRef = useRef<string | null>(null);
  const [highlight, setHighlight] = useState<boolean[]>([]);
  const { tokens, trailing } = useMemo(() => splitSentences(output), [output]);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === null) {
      setHighlight(tokens.map(() => false));
    } else if (prev !== output) {
      setHighlight(
        diffHighlight(
          splitSentences(prev).tokens.map((t) => t.text),
          tokens.map((t) => t.text),
        ),
      );
    }
    prevRef.current = output;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [output]);

  return (
    <div className="preview-text">
      {tokens.map((t, i) => (
        <Fragment key={i}>
          {t.leading}
          <span className={highlight[i] ? 'sent changed' : 'sent'}>{t.text}</span>
        </Fragment>
      ))}
      {trailing}
    </div>
  );
}
