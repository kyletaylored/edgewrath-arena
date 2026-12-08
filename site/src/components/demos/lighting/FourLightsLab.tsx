import React from 'react';
import ClientDemo from '../models/ClientDemo';

const load = () => import('./FourLightsLabScene');

/** Shader recompiles when the light count changes. Loads only in the browser (ClientDemo). */
export default function FourLightsLab() {
  return <ClientDemo title="The four-light rule: add a light, pay a recompile" height={300} load={load} />;
}
