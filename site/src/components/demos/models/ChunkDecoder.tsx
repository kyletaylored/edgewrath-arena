import React from 'react';
import ClientDemo from './ClientDemo';

const load = () => import('./ChunkDecoderScene');

/** Decode a real packed model chunk by chunk. Loads only in the browser (ClientDemo). */
export default function ChunkDecoder() {
  return <ClientDemo title="Chunk decoder: a model as checked text" height={300} load={load} />;
}
