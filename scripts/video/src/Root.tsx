import React from 'react';
import { Composition } from 'remotion';
import { DURACION, Video } from './Video';

export const Root: React.FC = () => (
  <Composition id="ComoSeUsa" component={Video} durationInFrames={DURACION} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
);
