import type {
  Asset,
  Card,
  DialogueLine,
  ImageShot,
  Segment,
  Shot,
  VideoShot,
} from '../../lib/types';
import appOptions from '../appOptions.json';
import { assetLabel, assetNumbers } from '../labels';
import { blankDialogue, blankSegment } from '../project';
import { vocabField } from '../vocab';
import {
  AppSelect,
  CheckBox,
  ChipGroup,
  NumberInput,
  StringListEditor,
  TextArea,
  TextInput,
  VocabSelect,
} from './controls';

interface Props {
  shot: Shot;
  cards: Card[];
  assets: Asset[];
  platformId: string;
  onChange: (shot: Shot) => void;
}

function cardOptions(cards: Card[]) {
  return [
    { value: '', label: '（不引用）' },
    ...cards.map((c) => ({ value: c.id, label: `${c.name}（${c.type}）` })),
  ];
}

export default function ShotEditor({ shot, cards, assets, platformId, onChange }: Props) {
  const numbers = assetNumbers(assets);

  const setCommon = (patch: Record<string, unknown>) =>
    onChange({ ...shot, ...patch } as Shot);

  /** 视频镜头是否已有实质内容（切换类型会丢弃这些数据） */
  const videoHasData = (v: VideoShot) =>
    v.segments.some(
      (s) =>
        s.action.trim() !== '' ||
        s.shotSize !== '' ||
        s.angle !== '' ||
        s.move.type !== '' ||
        s.move.amount !== '' ||
        s.move.speed !== '' ||
        s.move.direction !== '' ||
        s.start !== 0 ||
        s.end !== 0,
    ) || v.dialogue.length > 0;

  const switchKind = (kind: 'video' | 'image') => {
    if (kind === shot.kind) return;
    if (shot.kind === 'video' && videoHasData(shot)) {
      if (!window.confirm('切换为图像镜头将丢弃分段与台词数据，继续？')) return;
    }
    const lens = shot as Partial<VideoShot> & Partial<ImageShot>;
    const common = {
      composition: lens.composition ?? '',
      focal: lens.focal ?? '',
      mood: lens.mood ?? '',
      timeOfDay: lens.timeOfDay ?? '',
      weather: lens.weather ?? '',
      palette: lens.palette ?? '',
      id: shot.id,
      label: shot.label,
      status: shot.status,
      purpose: shot.purpose,
      subjectCard: shot.subjectCard,
      subject: shot.subject,
      environment: shot.environment,
      styleCard: shot.styleCard,
      assetIds: shot.assetIds,
      keep: shot.keep,
      params: shot.params,
    };
    if (kind === 'video') {
      const v: VideoShot = {
        ...common,
        kind: 'video',
        duration: 5,
        segments: [blankSegment()],
        dialogue: [],
        sfx: '',
        music: '',
        subtitles: false,
        pace: (shot as Partial<VideoShot>).pace ?? '',
        transition: (shot as Partial<VideoShot>).transition ?? '',
        light: lens.light ?? '',
        color: lens.color ?? '',
        material: lens.material ?? '',
        style: lens.style ?? '',
        firstFrame: (shot as Partial<VideoShot>).firstFrame ?? '',
      };
      onChange(v);
    } else {
      const img = shot as Partial<ImageShot>;
      const v: ImageShot = {
        ...common,
        kind: 'image',
        action: '',
        shotSize: '',
        angle: '',
        light: img.light ?? '',
        color: img.color ?? '',
        material: img.material ?? '',
        style: '',
        text: null,
      };
      onChange(v);
    }
  };

  const toggleAsset = (assetId: string) => {
    const has = shot.assetIds.includes(assetId);
    setCommon({
      assetIds: has ? shot.assetIds.filter((id) => id !== assetId) : [...shot.assetIds, assetId],
    });
  };

  return (
    <div className="editor">
      <div className="editor-head">
        <span className="panel-title">编辑 · {shot.id}</span>
        <AppSelect
          options={appOptions.shotKind}
          value={shot.kind}
          onChange={(v) => switchKind(v as 'video' | 'image')}
        />
      </div>

      <div className="form-section">
        <div className="form-grid-2">
          <TextInput label="镜头名" value={shot.label} onChange={(v) => setCommon({ label: v })} />
          <AppSelect
            label="状态"
            options={appOptions.shotStatus}
            value={shot.status}
            onChange={(v) => setCommon({ status: v as Shot['status'] })}
          />
        </div>
        <TextInput label="用途" value={shot.purpose} onChange={(v) => setCommon({ purpose: v })} />
        <div className="form-grid-2">
          <AppSelect
            label="主体档案卡"
            options={cardOptions(cards)}
            value={shot.subjectCard}
            onChange={(v) => setCommon({ subjectCard: v })}
          />
          <TextInput
            label="主体补充"
            value={shot.subject}
            placeholder="接在卡片描述之后"
            onChange={(v) => setCommon({ subject: v })}
          />
        </div>
        <TextInput label="环境" value={shot.environment} onChange={(v) => setCommon({ environment: v })} />
        <AppSelect
          label="风格档案卡"
          options={cardOptions(cards)}
          value={shot.styleCard}
          onChange={(v) => setCommon({ styleCard: v })}
        />
        <div className="field">
          <span className="field-label">引用素材</span>
          <span className="field-control">
            {assets.length === 0 && <span className="empty-hint">左栏先登记素材</span>}
            {assets.map((a) => (
              <CheckBox
                key={a.id}
                label={`${assetLabel(platformId, a.kind, numbers.get(a.id) ?? 0)} ${a.file || a.id}`}
                checked={shot.assetIds.includes(a.id)}
                onChange={() => toggleAsset(a.id)}
              />
            ))}
          </span>
        </div>
        <StringListEditor
          label="保持项"
          values={shot.keep}
          placeholder="画面必须保持的内容"
          onChange={(v) => setCommon({ keep: v })}
        />
        <div className="form-grid-3">
          <TextInput
            label="比例"
            value={String(shot.params.ratio ?? '')}
            onChange={(v) => setCommon({ params: { ...shot.params, ratio: v } })}
          />
          <TextInput
            label="分辨率"
            value={String(shot.params.resolution ?? '')}
            onChange={(v) => setCommon({ params: { ...shot.params, resolution: v } })}
          />
          <TextInput
            label="种子"
            value={shot.params.seed == null ? '' : String(shot.params.seed)}
            onChange={(v) =>
              setCommon({ params: { ...shot.params, seed: v === '' ? null : Number(v) } })
            }
          />
        </div>
      </div>

      {shot.kind === 'video' ? (
        <VideoFields shot={shot} onChange={onChange} />
      ) : (
        <ImageFields shot={shot} onChange={onChange} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- 视频镜头

interface Preset {
  name: string;
  hint: string;
  shot: Partial<VideoShot>;
  segment: Partial<Segment>;
}

/** 一键起步预设（自写）：只填镜头语言与第一分段的景别/角度/运镜，
 *  不动用户已写的主体、环境与动作；填完可逐项再改。 */
const PRESETS: Preset[] = [
  {
    name: '产品特写',
    hint: '微距 · 浅景深 · 缓推',
    shot: { composition: '居中', focal: '微距', light: '柔和顶光', palette: '奶油柔和', mood: '克制冷静', pace: '舒缓', transition: '硬切' },
    segment: { focus: '浅景深背景虚化', shotSize: '特写', angle: '平视', move: { type: '前推', amount: '小', speed: '缓慢', direction: '' } },
  },
  {
    name: '人物访谈',
    hint: '85mm · 窗边光 · 机位不动',
    shot: { composition: '三分法', focal: '85mm', light: '窗边自然光', timeOfDay: '午后', mood: '温暖治愈', pace: '平稳推进', transition: '叠化' },
    segment: { focus: '浅景深背景虚化', shotSize: '中近景', angle: '平视', move: { type: '固定', amount: '', speed: '', direction: '' } },
  },
  {
    name: '夜景氛围',
    hint: '35mm · 霓虹 · 雾气横移',
    shot: { composition: '框中框', focal: '35mm', light: '夜景霓虹', timeOfDay: '入夜', weather: '雾气', palette: '高饱和霓虹', mood: '神秘悬疑', pace: '舒缓', transition: '黑场过渡' },
    segment: { focus: '中景深主体与环境都可辨', shotSize: '全景', angle: '低机位', move: { type: '横移', amount: '中', speed: '缓慢', direction: '向右' } },
  },
  {
    name: '动作跟拍',
    hint: '24mm广角 · 背后跟随 · 明快',
    shot: { composition: '对角线', focal: '24mm广角', light: '侧光', timeOfDay: '黄昏', mood: '紧张压迫', pace: '明快', transition: '动作匹配剪辑' },
    segment: { focus: '深景深前后景清晰', shotSize: '中景', angle: '背后跟随', move: { type: '跟拍', amount: '中', speed: '快速', direction: '向右' } },
  },
];

function VideoFields({ shot, onChange }: { shot: VideoShot; onChange: (s: VideoShot) => void }) {
  const set = (patch: Partial<VideoShot>) => onChange({ ...shot, ...patch });

  const applyPreset = (preset: Preset) => {
    const segments =
      shot.segments.length > 0
        ? shot.segments.map((seg, i) =>
            i === 0
              ? { ...seg, ...preset.segment, move: { ...seg.move, ...(preset.segment.move ?? {}) } }
              : seg,
          )
        : shot.segments;
    set({ ...preset.shot, segments });
  };

  const updateSegment = (idx: number, seg: Segment) => {
    set({ segments: shot.segments.map((s, i) => (i === idx ? seg : s)) });
  };
  const updateDialogue = (idx: number, d: DialogueLine) => {
    set({ dialogue: shot.dialogue.map((x, i) => (i === idx ? d : x)) });
  };

  return (
    <div className="form-section">
      <h4>视频</h4>
      <div className="preset-box">
        <span className="field-label">一键起步（填一组镜头语言，之后逐项可改；不覆盖主体与动作）</span>
        <div className="preset-row">
          {PRESETS.map((preset) => (
            <button key={preset.name} type="button" className="preset-btn" onClick={() => applyPreset(preset)}>
              <strong>{preset.name}</strong>
              <small>{preset.hint}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="form-grid-3">
        <NumberInput label="时长（秒）" value={shot.duration} min={0} onChange={(v) => set({ duration: v })} />
        <TextInput label="色彩补充" value={shot.color ?? ''} onChange={(v) => set({ color: v })} />
        <TextInput label="材质" value={shot.material ?? ''} onChange={(v) => set({ material: v })} />
      </div>

      <div className="lens-box">
        <div className="sub-head"><span>镜头语言（点选，再点取消）</span></div>
        <ChipGroup label="构图" field={vocabField('composition')} value={shot.composition ?? ''} onChange={(v) => set({ composition: v })} />
        <ChipGroup label="焦段" field={vocabField('focal')} value={shot.focal ?? ''} onChange={(v) => set({ focal: v })} />
        <ChipGroup label="光线" field={vocabField('light')} value={shot.light ?? ''} onChange={(v) => set({ light: v })} />
        <ChipGroup label="时段" field={vocabField('timeOfDay')} value={shot.timeOfDay ?? ''} onChange={(v) => set({ timeOfDay: v })} />
        <ChipGroup label="天气" field={vocabField('weather')} value={shot.weather ?? ''} onChange={(v) => set({ weather: v })} />
        <ChipGroup label="色彩倾向" field={vocabField('palette')} value={shot.palette ?? ''} onChange={(v) => set({ palette: v })} />
        <ChipGroup label="氛围" field={vocabField('mood')} value={shot.mood ?? ''} onChange={(v) => set({ mood: v })} />
        <ChipGroup label="节奏" field={vocabField('pace')} value={shot.pace ?? ''} onChange={(v) => set({ pace: v })} />
        <ChipGroup label="结尾转场" field={vocabField('transition')} value={shot.transition ?? ''} onChange={(v) => set({ transition: v })} />
      </div>

      <TextArea
        label="首帧画面（可选）"
        value={shot.firstFrame ?? ''}
        rows={2}
        placeholder="写静止瞬间，如「盒盖微微开启、耳机还躺在盒里」；留空则首帧图用第一分段动作"
        onChange={(v) => set({ firstFrame: v })}
      />

      <div className="sub-head">
        <span>分段（{shot.segments.length}）</span>
        <button type="button" className="btn btn-small" onClick={() => set({ segments: [...shot.segments, blankSegment()] })}>
          ＋ 添加分段
        </button>
      </div>
      {shot.segments.map((seg, i) => (
        <div key={i} className="segment-card">
          <div className="sub-head">
            <span>第 {i + 1} 段</span>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => set({ segments: shot.segments.filter((_, j) => j !== i) })}
            >
              删除
            </button>
          </div>
          <div className="form-grid-2">
            <NumberInput label="开始（秒）" value={seg.start} min={0} onChange={(v) => updateSegment(i, { ...seg, start: v })} />
            <NumberInput label="结束（秒）" value={seg.end} min={0} onChange={(v) => updateSegment(i, { ...seg, end: v })} />
          </div>
          <ChipGroup label="景别" field={vocabField('shotSize')} value={seg.shotSize} onChange={(v) => updateSegment(i, { ...seg, shotSize: v })} />
          <ChipGroup label="角度" field={vocabField('angle')} value={seg.angle} onChange={(v) => updateSegment(i, { ...seg, angle: v })} />
          <ChipGroup label="运镜" field={vocabField('move.type')} value={seg.move.type} onChange={(v) => updateSegment(i, { ...seg, move: { ...seg.move, type: v } })} />
          <div className="form-grid-3">
            <VocabSelect label="幅度" field={vocabField('move.amount')} value={seg.move.amount} onChange={(v) => updateSegment(i, { ...seg, move: { ...seg.move, amount: v } })} />
            <VocabSelect label="速度" field={vocabField('move.speed')} value={seg.move.speed} onChange={(v) => updateSegment(i, { ...seg, move: { ...seg.move, speed: v } })} />
            <VocabSelect label="方向" field={vocabField('move.direction')} value={seg.move.direction} onChange={(v) => updateSegment(i, { ...seg, move: { ...seg.move, direction: v } })} />
          </div>
          <div className="form-grid-2">
            <VocabSelect label="景深/焦点" field={vocabField('focus')} value={seg.focus ?? ''} onChange={(v) => updateSegment(i, { ...seg, focus: v })} />
            <VocabSelect label="播放速度" field={vocabField('playback')} value={seg.playback ?? ''} onChange={(v) => updateSegment(i, { ...seg, playback: v })} />
          </div>
          <TextArea label="动作" value={seg.action} onChange={(v) => updateSegment(i, { ...seg, action: v })} />
          <TextInput label="本段音效" value={seg.sfx ?? ''} placeholder="只写这一段发生的声音" onChange={(v) => updateSegment(i, { ...seg, sfx: v })} />
          <div className="form-grid-3">
            <TextInput
              label="画面文字（逐字）"
              value={seg.text?.content ?? ''}
              onChange={(v) => updateSegment(i, { ...seg, text: { position: '', style: '', ...(seg.text ?? {}), content: v } })}
            />
            <TextInput
              label="文字位置"
              value={seg.text?.position ?? ''}
              onChange={(v) => updateSegment(i, { ...seg, text: { content: '', style: '', ...(seg.text ?? {}), position: v } })}
            />
            <TextInput
              label="文字风格"
              value={seg.text?.style ?? ''}
              onChange={(v) => updateSegment(i, { ...seg, text: { content: '', position: '', ...(seg.text ?? {}), style: v } })}
            />
          </div>
        </div>
      ))}

      <div className="sub-head">
        <span>台词（{shot.dialogue.length}）</span>
        <button type="button" className="btn btn-small" onClick={() => set({ dialogue: [...shot.dialogue, blankDialogue()] })}>
          ＋ 添加台词
        </button>
      </div>
      {shot.dialogue.map((d, i) => (
        <div key={i} className="segment-card">
          <div className="form-grid-3">
            <TextInput label="角色" value={d.character} onChange={(v) => updateDialogue(i, { ...d, character: v })} />
            <TextInput label="情绪" value={d.emotion} onChange={(v) => updateDialogue(i, { ...d, emotion: v })} />
            <TextInput
              label="所属分段"
              value={d.segment == null ? '' : String(d.segment)}
              placeholder="空=最后一段"
              onChange={(v) => updateDialogue(i, { ...d, segment: v === '' ? undefined : Number(v) })}
            />
          </div>
          <TextArea label="台词（逐字保留）" value={d.line} onChange={(v) => updateDialogue(i, { ...d, line: v })} />
          <button type="button" className="btn btn-ghost btn-small" onClick={() => set({ dialogue: shot.dialogue.filter((_, j) => j !== i) })}>
            删除这条台词
          </button>
        </div>
      ))}

      <TextArea label="整条镜头的环境声" value={shot.sfx} onChange={(v) => set({ sfx: v })} />
      <div className="form-grid-2">
        <VocabSelect label="音乐" field={vocabField('music')} value={shot.music} onChange={(v) => set({ music: v })} />
        <CheckBox label="需要对白字幕" checked={shot.subtitles} onChange={(v) => set({ subtitles: v })} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 图像镜头

function ImageFields({ shot, onChange }: { shot: ImageShot; onChange: (s: ImageShot) => void }) {
  const set = (patch: Partial<ImageShot>) => onChange({ ...shot, ...patch });
  const text = shot.text ?? { content: '', position: '', style: '' };
  const setText = (patch: Partial<typeof text>) => set({ text: { ...text, ...patch } });

  return (
    <div className="form-section">
      <h4>图像（单画面）</h4>
      <TextArea label="动作 / 画面内容" value={shot.action} onChange={(v) => set({ action: v })} />
      <TextInput label="环境" value={shot.environment} onChange={(v) => set({ environment: v })} />
      <ChipGroup label="景别" field={vocabField('shotSize')} value={shot.shotSize} onChange={(v) => set({ shotSize: v })} />
      <ChipGroup label="构图" field={vocabField('composition')} value={shot.composition} onChange={(v) => set({ composition: v })} />
      <ChipGroup label="角度" field={vocabField('angle')} value={shot.angle} onChange={(v) => set({ angle: v })} />
      <ChipGroup label="光线" field={vocabField('light')} value={shot.light} onChange={(v) => set({ light: v })} />
      <div className="form-grid-2">
        <TextInput label="色彩" value={shot.color} onChange={(v) => set({ color: v })} />
        <TextInput label="材质" value={shot.material} onChange={(v) => set({ material: v })} />
      </div>
      <TextInput label="风格补充" value={shot.style} placeholder="接在风格卡描述之后" onChange={(v) => set({ style: v })} />
      <div className="form-grid-3">
        <TextInput label="画面文字" value={text.content} onChange={(v) => setText({ content: v })} />
        <TextInput label="文字位置" value={text.position} onChange={(v) => setText({ position: v })} />
        <TextInput label="文字样式" value={text.style} onChange={(v) => setText({ style: v })} />
      </div>
    </div>
  );
}
