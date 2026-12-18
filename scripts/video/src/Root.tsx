import React from 'react';
import { Composition } from 'remotion';
import { DURACION, DURACION_EN, DURACION_FOTOS, Video, VideoEn, VideoFotos } from './Video';
import { Anuncio, DUR_ANUNCIO } from './anuncio/Anuncio';
import { Cine, DURACION as DUR_CINE } from './cine/Cine';

export const Root: React.FC = () => (
  <>
    <Composition id="ComoSeUsa" component={Video} durationInFrames={DURACION} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
 <Composition id="Anuncio" component={Anuncio} durationInFrames={DUR_ANUNCIO} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
    <Composition id="ComoSeUsaEn" component={VideoEn} durationInFrames={DURACION_EN} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
    <Composition id="ComoSeUsaFotos" component={VideoFotos} durationInFrames={DURACION_FOTOS} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
    <Composition id="Cine" component={Cine} durationInFrames={DUR_CINE} fps={30} width={1920} height={1080} defaultProps={{ bgm: true }} />
  </>
);
