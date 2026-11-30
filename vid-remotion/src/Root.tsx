import React from 'react';
import { Composition } from 'remotion';
import { PmoPresentation, TOTAL_FRAMES } from './PmoPresentation';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="PmoExecutiveBrief"
      component={PmoPresentation}
      durationInFrames={TOTAL_FRAMES}
      fps={30}
      width={1920}
      height={1080}
      defaultProps={{
        externalCctvFile: undefined,
      }}
    />
  );
};
