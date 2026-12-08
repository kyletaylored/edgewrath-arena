import React from 'react';
import ClientDemo from './ClientDemo';

const load = () => import('./PoseScrubberScene');

/** Scrub an arm move from heroMotion.ts. Loads only in the browser (ClientDemo); it's plain canvas 2D, so no WebGL check. */
export default function PoseScrubber() {
  return <ClientDemo title="Pose scrubber: three key poses and an ease back" height={300} load={load} needsWebGL={false} />;
}
