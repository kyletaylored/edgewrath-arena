/**
 * Eyes for the code-converted Ignis Rex. At the triangle count that fits one
 * message the model's small amber eyes blur into the red, so they are drawn
 * here instead: an amber eye with a dark pupil, a catchlight, and a heavy brow
 * for a determined (but still friendly) look.
 *
 * Render it as a child of <PackedModel model={IGNIS_REX}> (modelIgnisRex.ts): the points
 * below are in the source model's own coordinates (it faces +X, with the head
 * turned a little toward +Z).
 */

import React, {useMemo} from 'react';
import * as THREE from 'three';

/** Pupil centres measured on the full-detail model, and the point between the nostrils. */
const EYES: [number, number, number][] = [
  [0.273, 0.333, 0.072],
  [0.24, 0.33, 0.124],
];
const SNOUT: [number, number, number] = [0.313, 0.294, 0.149];
const R = 0.026;

function eyeFrame(eye: THREE.Vector3, other: THREE.Vector3, snout: THREE.Vector3) {
  const mid = eye.clone().add(other).multiplyScalar(0.5);
  const forward = snout.clone().sub(mid).setY(0).normalize();
  const side = eye.clone().sub(mid).setY(0).normalize();
  // Look mostly ahead, a little outward, so each eye sits on its own side of the face.
  const z = forward.clone().addScaledVector(side, 0.55).normalize();
  const x = new THREE.Vector3(0, 1, 0).cross(z).normalize();
  const y = z.clone().cross(x);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  // Which way along local x the other eye is, so the brow's inner end can dip.
  const inner = Math.sign(other.clone().sub(eye).dot(x)) || 1;
  return {q, inner};
}

export function IgnisEyes({glow = 0.55}: {glow?: number}) {
  const mats = useMemo(
    () => ({
      iris: new THREE.MeshStandardMaterial({color: '#ffb22e', emissive: '#ff8a00', emissiveIntensity: glow, roughness: 0.35}),
      pupil: new THREE.MeshStandardMaterial({color: '#1c0e08', roughness: 0.3}),
      shine: new THREE.MeshBasicMaterial({color: '#fffbe8'}),
      brow: new THREE.MeshStandardMaterial({color: '#b3301d', roughness: 0.7, flatShading: true}),
    }),
    [glow],
  );
  const frames = useMemo(() => {
    const [a, b] = EYES.map((p) => new THREE.Vector3(...p));
    const s = new THREE.Vector3(...SNOUT);
    return [
      {pos: a, ...eyeFrame(a, b, s)},
      {pos: b, ...eyeFrame(b, a, s)},
    ];
  }, []);

  return (
    <>
      {frames.map(({pos, q, inner}, i) => (
        <group key={i} position={pos} quaternion={q}>
          <mesh material={mats.iris} scale={[1, 1.1, 0.85]}>
            <sphereGeometry args={[R, 16, 12]} />
          </mesh>
          <mesh material={mats.pupil} position={[0, -R * 0.05, R * 0.72]} scale={[0.42, 0.7, 0.32]}>
            <sphereGeometry args={[R, 12, 10]} />
          </mesh>
          <mesh material={mats.shine} position={[-inner * R * 0.22, R * 0.3, R * 0.86]}>
            <sphereGeometry args={[R * 0.16, 8, 6]} />
          </mesh>
          <mesh material={mats.brow} position={[0, R * 0.95, R * 0.2]} rotation={[0.25, 0, -inner * 0.38]}>
            <boxGeometry args={[R * 2.7, R * 0.75, R * 1.5]} />
          </mesh>
        </group>
      ))}
    </>
  );
}
