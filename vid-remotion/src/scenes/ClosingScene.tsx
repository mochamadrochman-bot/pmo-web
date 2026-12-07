import React from 'react';
import { Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { ExecutiveBackdrop } from '../components/Device3DFrame';

// 08b Penutup: logo PMO berpendar tanpa tagline (video Sena 02 dihapus 8 Des 2026).
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const ClosingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const logoIn = interpolate(frame, [0, fps * 1.0], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const logoScale = interpolate(frame, [0, fps * 1.2], [0.86, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const endFade = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);
  const glow = 0.65 + 0.35 * Math.sin(frame / 10);

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: endFade }}>
      <ExecutiveBackdrop />

      <div style={{ position: 'relative', zIndex: 4, opacity: logoIn, transform: `scale(${logoScale})` }}>
        <Img
          src={staticFile('media/brand/logo.png')}
          style={{
            width: 380,
            height: 'auto',
            filter: `drop-shadow(0 0 ${Math.round(34 + 30 * glow)}px rgba(56, 189, 248, ${0.65 + 0.3 * glow}))`,
          }}
        />
      </div>
    </div>
  );
};
