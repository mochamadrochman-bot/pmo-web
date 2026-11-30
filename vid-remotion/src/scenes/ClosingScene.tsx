import React from 'react';
import { Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Video } from '@remotion/media';
import { ExecutiveBackdrop } from '../components/Device3DFrame';

// 08b Penutup: video Sena 02 layar penuh (bersuara, ±10 dtk), lalu logo PMO berpendar tanpa tagline.
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export const ClosingScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const videoIn = interpolate(frame, [0, 10], [0, 1], clamp);
  const videoOut = interpolate(frame, [fps * 9.5, fps * 10.1], [1, 0], clamp);
  const logoIn = interpolate(frame, [fps * 9.8, fps * 10.8], [0, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const logoScale = interpolate(frame, [fps * 9.8, fps * 11], [0.86, 1], { ...clamp, easing: Easing.bezier(0.16, 1, 0.3, 1) });
  const endFade = interpolate(frame, [durationInFrames - 12, durationInFrames], [1, 0], clamp);
  const glow = 0.65 + 0.35 * Math.sin(frame / 10);

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: endFade }}>
      <ExecutiveBackdrop />

      <div style={{ position: 'absolute', inset: 0, opacity: Math.min(videoIn, videoOut), background: '#040d18' }}>
        <Video src={staticFile('media/sena-closing.mp4')} objectFit="cover" style={{ width: '100%', height: '100%' }} />
      </div>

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
