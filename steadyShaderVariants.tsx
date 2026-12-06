/**
 * Keeps three.js from re-deriving shader programs on every draw.
 *
 * three.js picks a shader variant per draw from the object as well as the
 * material: an InstancedMesh with per-instance colours, one without, and a
 * plain Mesh each need a different program. When one material (or the shared
 * shadow depth material) is drawn on objects of different kinds in the same
 * frame, three.js recomputes the program parameters and cache key every time
 * it switches, which was thousands of times a second with the horde on screen
 * and a steady stream of garbage for the collector.
 *
 * Transparent double-sided materials (glows, auras) are worse: three.js draws
 * their back faces and then their front faces by flipping the material's side,
 * which marks it changed twice per object per frame.
 *
 * So a few times a second this gives every InstancedMesh per-instance colours
 * (white, which changes nothing) if it has none, gives instanced shadow
 * casters their own depth material, so each material only ever sees one kind
 * of object, and draws transparent double-sided materials in a single pass.
 * Mount it once inside the Canvas.
 */

import {useFrame, useThree} from '@react-three/fiber';
import {useEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';

const SCAN_EVERY = 0.25;

export function SteadyShaderVariants() {
  const scene = useThree((s) => s.scene);
  const depth = useMemo(() => new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}), []);
  useEffect(() => () => depth.dispose(), [depth]);
  const timer = useRef(SCAN_EVERY);

  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current < SCAN_EVERY) return;
    timer.current = 0;
    scene.traverse((o) => {
      const mesh = o as THREE.InstancedMesh;
      const mat = (mesh as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (mat) {
        for (const m of Array.isArray(mat) ? mat : [mat]) {
          if (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) m.forceSinglePass = true;
        }
      }
      if (!mesh.isInstancedMesh) return;
      if (!mesh.instanceColor) {
        const white = new Float32Array(mesh.instanceMatrix.count * 3).fill(1);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(white, 3);
      }
      if (mesh.castShadow && !mesh.customDepthMaterial) mesh.customDepthMaterial = depth;
    });
  });

  return null;
}
