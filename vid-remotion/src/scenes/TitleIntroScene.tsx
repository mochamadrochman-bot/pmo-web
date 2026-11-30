import React from 'react';
import { AbsoluteFill, Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Video } from '@remotion/media';

// Scene 01 "Morning Friction" — 19 dtk @30fps, disinkronkan dengan vo-01-intro.mp3.
// Shot (frame): 1 sunrise 0–72 · 2 rapat pimpinan 72–129 · 3–4 grid proyek 129–294
// 5 meja rapat (stock) 294–393 · 6 rapat + angka beda 393–504 · 7 menyatu ke logo 504–570

const FONT = 'Inter, system-ui, sans-serif';
const XF = 8; // durasi crossfade antar shot (frame)
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);

const Shot: React.FC<{ from: number; dur: number; children: React.ReactNode; fadeIn?: boolean }> = ({ from, dur, children, fadeIn = true }) => (
  <Sequence from={from} durationInFrames={dur + XF} layout="none">
    <FadeWrap dur={dur} fadeIn={fadeIn}>{children}</FadeWrap>
  </Sequence>
);

const FadeWrap: React.FC<{ dur: number; fadeIn: boolean; children: React.ReactNode }> = ({ dur, fadeIn, children }) => {
  const f = useCurrentFrame();
  const inO = fadeIn ? interpolate(f, [0, XF], [0, 1], clamp) : 1;
  const outO = interpolate(f, [dur, dur + XF], [1, 0], clamp);
  return <AbsoluteFill style={{ opacity: Math.min(inO, outO) }}>{children}</AbsoluteFill>;
};

// Foto diam dengan gerak kamera pelan (Ken Burns)
const KenBurns: React.FC<{ src: string; dur: number; from?: number; to?: number; origin?: string; dim?: number }> = ({
  src, dur, from = 1.0, to = 1.08, origin = '50% 50%', dim = 0,
}) => {
  const f = useCurrentFrame();
  const s = interpolate(f, [0, dur + XF], [from, to], clamp);
  return (
    <AbsoluteFill style={{ overflow: 'hidden', background: '#040d18' }}>
      <Img src={staticFile(src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${s})`, transformOrigin: origin }} />
      {dim > 0 && <AbsoluteFill style={{ background: `rgba(4,13,24,${dim})` }} />}
    </AbsoluteFill>
  );
};

const Caption: React.FC<{ text: string; at?: number; top?: boolean }> = ({ text, at = 4, top }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at, at + 10], [0, 1], clamp);
  const y = interpolate(f, [at, at + 12], [16, 0], { ...clamp, easing: ease });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, [top ? 'top' : 'bottom']: top ? 48 : 90, display: 'flex', justifyContent: 'center', opacity: o, transform: `translateY(${y}px)` }}>
      <div style={{ padding: '14px 30px', borderRadius: 14, background: 'rgba(4,13,24,0.78)', color: '#f1f5f9', fontFamily: FONT, fontSize: 46, fontWeight: 700, letterSpacing: '-0.01em' }}>
        {text}
      </div>
    </div>
  );
};

const ClockPill: React.FC<{ time: string; label?: string; urgent?: boolean; right?: boolean }> = ({ time, label, urgent, right }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [2, 14], [0, 1], clamp);
  const pulse = urgent ? 0.85 + 0.15 * Math.sin(f / 4) : 1;
  return (
    <div style={{
      position: 'absolute', top: 44, [right ? 'right' : 'left']: 52, opacity: o * pulse,
      display: 'inline-flex', gap: 14, alignItems: 'center', padding: '12px 26px', borderRadius: 999,
      background: urgent ? 'rgba(185,28,28,0.9)' : 'rgba(18,101,170,0.86)', color: urgent ? '#fee2e2' : '#dbeafe',
      fontFamily: FONT, fontSize: 30, fontWeight: 800, letterSpacing: '0.04em', fontVariantNumeric: 'tabular-nums',
    }}>
      <span>{time} WIB</span>
      {label && <><span style={{ opacity: 0.5 }}>•</span><span>{label}</span></>}
    </div>
  );
};

// ---------- Shot 3–4: grid satu foto per proyek ----------
type Mark = 'ok' | 'bad' | '?';
const PROJECTS: { src: string; name: string; mark: Mark; origin?: string }[] = [
  { src: 'media/intro/p-fosfat.jpg', name: 'Pupuk Fosfat', mark: 'ok' },
  { src: 'media/intro/p-tangki.jpg', name: 'Tangki Asam Sulfat', mark: '?', origin: '40% 40%' },
  { src: 'media/intro/p-conveyor.jpg', name: 'Conveyor UBB', mark: 'bad' },
  { src: 'media/intro/p-dermaga.jpg', name: 'Dermaga A', mark: '?' },
  { src: 'media/intro/p-npk.jpg', name: 'NPK (Owner Scope)', mark: 'ok' },
];
const GRID_POS = [
  { l: 0, t: 0, w: 1 / 3, h: 0.5 }, { l: 1 / 3, t: 0, w: 1 / 3, h: 0.5 }, { l: 2 / 3, t: 0, w: 1 / 3, h: 0.5 },
  { l: 0, t: 0.5, w: 0.5, h: 0.5 }, { l: 0.5, t: 0.5, w: 0.5, h: 0.5 },
];
const MARK_AT = 78; // frame relatif grid (≈ dtk 6,9 VO "proyek mana yang aman")

const ProjectGrid: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: '#040d18' }}>
      {PROJECTS.map((p, i) => {
        const pos = GRID_POS[i];
        const enter = 4 + i * 11;
        const o = interpolate(f, [enter, enter + 10], [0, 1], clamp);
        const sc = interpolate(f, [enter, enter + 14], [1.12, 1], { ...clamp, easing: ease });
        const drift = interpolate(f, [enter, 175], [1, 1.06], clamp);
        const mAt = MARK_AT + i * 9;
        const mO = interpolate(f, [mAt, mAt + 8], [0, 1], clamp);
        const mS = interpolate(f, [mAt, mAt + 10], [1.6, 1], { ...clamp, easing: ease });
        const col = p.mark === 'ok' ? '#22c55e' : p.mark === 'bad' ? '#ef4444' : '#cbd5e1';
        const dim = interpolate(f, [MARK_AT - 6, MARK_AT + 6], [0, 0.4], clamp);
        return (
          <div key={p.name} style={{ position: 'absolute', left: `${pos.l * 100}%`, top: `${pos.t * 100}%`, width: `${pos.w * 100}%`, height: `${pos.h * 100}%`, padding: 5, opacity: o, transform: `scale(${sc})` }}>
            <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', borderRadius: 6 }}>
              <Img src={staticFile(p.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${drift})`, transformOrigin: p.origin ?? '50% 50%' }} />
              <div style={{ position: 'absolute', inset: 0, background: `rgba(4,13,24,${dim})` }} />
              {p.mark !== '?' && <div style={{ position: 'absolute', inset: 0, border: `10px solid ${col}`, borderRadius: 6, opacity: mO }} />}
              <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '12px 20px', background: 'rgba(4,13,24,0.75)', color: '#e2e8f0', fontFamily: FONT, fontSize: 30, fontWeight: 700 }}>
                {p.name}
              </div>
              <div style={{ position: 'absolute', left: 0, right: 0, top: '34%', textAlign: 'center', opacity: mO, transform: `scale(${mS})`, color: col, fontFamily: FONT, fontSize: 150, fontWeight: 900, textShadow: '0 6px 30px rgba(0,0,0,0.6)' }}>
                {p.mark === 'ok' ? '✓' : p.mark === 'bad' ? '!' : '?'}
              </div>
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- Kartu laporan ----------
type Card = { tag: string; title: string; value?: string; color: string; x: number; y: number; rot: number; at: number };

const ReportCard: React.FC<Card & { converge?: number }> = ({ tag, title, value, color, x, y, rot, at, converge = 0 }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [at, at + 8], [0, 1], clamp);
  const drop = interpolate(f, [at, at + 14], [-90, 0], { ...clamp, easing: Easing.bezier(0.34, 1.4, 0.64, 1) });
  const cx = interpolate(converge, [0, 1], [x, 960 - 300]);
  const cy = interpolate(converge, [0, 1], [y, 540 - 70]);
  const s = interpolate(converge, [0, 1], [1, 0.2]);
  return (
    <div style={{
      position: 'absolute', left: cx, top: cy + drop, width: 600, padding: '22px 28px', borderRadius: 20,
      background: 'rgba(15,29,48,0.93)', border: `2px solid ${color}aa`, boxShadow: '0 28px 60px rgba(0,0,0,0.5)',
      transform: `rotate(${rot * (1 - converge)}deg) scale(${s})`, opacity: o * (1 - converge * 0.85), fontFamily: FONT,
    }}>
      <span style={{ padding: '5px 12px', borderRadius: 8, background: `${color}30`, color, fontSize: 18, fontWeight: 800, letterSpacing: '0.06em' }}>{tag}</span>
      <div style={{ color: '#f1f5f9', fontSize: 27, fontWeight: 700, marginTop: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title}</div>
      {value && <div style={{ color, fontSize: 40, fontWeight: 800, marginTop: 8 }}>{value}</div>}
    </div>
  );
};

const STACK_CARDS: Card[] = [
  { tag: 'XLSX', title: 'Kontraktor A • W49_FINAL_v3.xlsx', color: '#22c55e', x: 120, y: 110, rot: -6, at: 26 },
  { tag: 'PDF', title: 'Kontraktor B • Progress_rev2.pdf', color: '#ef4444', x: 1150, y: 90, rot: 5, at: 38 },
  { tag: 'EMAIL', title: 'RE: Fwd: Update progres (final)', color: '#a78bfa', x: 640, y: 560, rot: -3, at: 50 },
];

const NUMBER_CARDS: Card[] = [
  { tag: 'XLSX', title: 'Laporan_Mingguan_W49_FINAL_v3.xlsx', value: 'Progres 42,3%', color: '#22c55e', x: 70, y: 110, rot: -4, at: 10 },
  { tag: 'PDF', title: 'Progress_Fosfat_rev2.pdf', value: 'Progres 40,8%', color: '#ef4444', x: 1130, y: 150, rot: 5, at: 26 },
  { tag: 'WA', title: 'Grup Proyek • 07:52', value: '"pakai angka 45,1% ya"', color: '#f59e0b', x: 90, y: 640, rot: 3, at: 42 },
];

// ---------- Scene ----------
export const TitleIntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const CONV = 504;
  const converge = interpolate(frame, [CONV, CONV + 36], [0, 1], { ...clamp, easing: Easing.bezier(0.65, 0, 0.35, 1) });
  const logoO = interpolate(frame, [CONV + 26, CONV + 44], [0, 1], clamp);
  const glow = 0.65 + 0.35 * Math.sin(frame / 6);
  const sceneO = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);

  return (
    <AbsoluteFill style={{ background: '#040d18', opacity: sceneO, overflow: 'hidden' }}>
      {/* 1 · Setiap pagi sebelum rapat pimpinan dimulai… */}
      <Shot from={0} dur={72} fadeIn={false}>
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <Video src={staticFile('media/intro/sunrise.mp4')} muted objectFit="cover"
            style={{ width: '100%', height: '100%', transform: `scale(${interpolate(frame, [0, 80], [1.0, 1.08], clamp)})` }} />
        </AbsoluteFill>
        <ClockPill time="07:45" label="15 MENIT LAGI RAPAT PIMPINAN" />
      </Shot>

      {/* 2 · …ada satu pertanyaan yang selalu muncul */}
      <Shot from={72} dur={57}>
        <KenBurns src="media/intro/rapim.jpg" dur={57} from={1.04} to={1.14} origin="55% 40%" dim={0.15} />
        <Caption text="Ada satu pertanyaan yang selalu muncul…" at={6} />
      </Shot>

      {/* 3–4 · …di antara puluhan proyek… mana yang aman, mana yang butuh keputusan? */}
      <Shot from={129} dur={165}>
        <ProjectGrid />
      </Shot>

      {/* 5 · Selama ini, laporan mingguan datang terpisah */}
      <Shot from={294} dur={99}>
        <AbsoluteFill style={{ overflow: 'hidden' }}>
          <Video src={staticFile('media/intro/meeting-top.mp4')} muted objectFit="cover"
            style={{ width: '100%', height: '100%', filter: 'brightness(0.8)' }} />
        </AbsoluteFill>
        {STACK_CARDS.map((c) => <ReportCard key={c.title} {...c} />)}
        <Caption text="Laporan mingguan datang terpisah…" at={26} />
      </Shot>

      {/* 6 · rekap masih manual, waktu rapat habis untuk menyamakan angka */}
      <Shot from={393} dur={111}>
        <KenBurns src="media/intro/rapim-angka.jpg" dur={111} from={1.02} to={1.1} origin="60% 55%" dim={0.32} />
        <Sequence from={0} layout="none"><ClockPill time="07:58" urgent right /></Sequence>
      </Shot>
      <Sequence from={393} durationInFrames={177} layout="none">
        <AbsoluteFill>
          {NUMBER_CARDS.map((c) => <ReportCard key={c.title} {...c} converge={converge} />)}
        </AbsoluteFill>
      </Sequence>

      {/* 7 · menyatu menjadi logo */}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: logoO }}>
        <Img src={staticFile('media/brand/logo.png')} style={{
          width: 320, height: 'auto',
          filter: `drop-shadow(0 0 ${Math.round(32 + 28 * glow)}px rgba(56,189,248,${0.65 + 0.3 * glow}))`,
        }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
