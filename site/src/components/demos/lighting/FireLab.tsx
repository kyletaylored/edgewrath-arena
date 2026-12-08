import React from 'react';
import ClientDemo from '../models/ClientDemo';

const load = () => import('./FireLabScene');

/** The game's particle fire. The scene loads only in the browser (ClientDemo). */
export default function FireLab() {
  return <ClientDemo title="Fire lab: hundreds of sprites, one draw call" height={400} load={load} />;
}
