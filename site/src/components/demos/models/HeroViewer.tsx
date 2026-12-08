import React from 'react';
import ClientDemo from './ClientDemo';

const load = () => import('./HeroViewerScene');

/** The game's HeroModel in an orbit view. The scene loads only in the browser (ClientDemo). */
export default function HeroViewer() {
  return <ClientDemo title="Hero viewer: the game's own HeroModel" height={440} load={load} />;
}
