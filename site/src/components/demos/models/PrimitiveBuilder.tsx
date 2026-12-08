import React from 'react';
import ClientDemo from './ClientDemo';

const load = () => import('./PrimitiveBuilderScene');

/** Build a small figure from primitives, then bake it. The scene itself loads only in the browser (ClientDemo). */
export default function PrimitiveBuilder({startBaked = false}: {startBaked?: boolean}) {
  return <ClientDemo title="Primitive builder: parts, then one mesh per material" height={420} load={load} props={{startBaked}} />;
}
