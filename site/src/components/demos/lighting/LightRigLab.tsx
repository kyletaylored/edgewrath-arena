import React from 'react';
import ClientDemo from '../models/ClientDemo';

const load = () => import('./LightRigLabScene');

/** The game's light rig with every piece switchable. The scene loads only in the browser (ClientDemo). */
export default function LightRigLab() {
  return <ClientDemo title="Light rig lab: environment, direct light and post" height={420} load={load} />;
}
