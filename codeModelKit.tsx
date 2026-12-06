/**
 * Small helpers for drawing converted code models (model*.ts) many times from
 * one decode: fit a model to a height, split its faces by vertex colour (so
 * glowing gold or tintable cloth can get its own material), and draw a fixed
 * set of copies as one InstancedMesh.
 *
 * Every user keeps its old simple shapes until the model is ready, and for
 * good if the model fails its checksums: `useCodeModel` stays null then.
 */

import React, {useEffect, useMemo, useState} from 'react';
import * as THREE from 'three';
import {type Geometry} from './crowdShapes';
import {type CodeModelData, decodeCodeModel} from './packedModel';

/** Scales a decoded model to `height` metres, centres it and stands it on the ground. `xz` widens or narrows it. */
export function fitCodeModel(geo: Geometry, height: number, xz = 1) {
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const k = height / Math.max(1e-6, box.max.y - box.min.y);
  geo.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  geo.scale(k * xz, k, k * xz);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** Decodes and fits a model once. Null while it loads, and for good if it fails (callers then show their old shapes). */
export function useCodeModel(model: CodeModelData, height: number, xz = 1): Geometry | null {
  const [geo, setGeo] = useState<Geometry | null>(null);
  useEffect(() => {
    let cancelled = false;
    let made: Geometry | undefined;
    decodeCodeModel(model)
      .then((g) => {
        made = g;
        if (cancelled) return g.dispose();
        setGeo(fitCodeModel(g, height, xz));
      })
      .catch((e: Error) => console.warn('[codeModel]', e.message));
    return () => {
      cancelled = true;
      made?.dispose();
    };
  }, [model, height, xz]);
  return geo;
}

const _c = new THREE.Color();
const _rgb = {r: 0, g: 0, b: 0};

/** Hue (degrees), saturation and value of a vertex colour, read back in sRGB as the texture had it. */
export type ColourTest = (hue: number, sat: number, val: number) => boolean;

/**
 * Splits a model's faces in two by vertex colour: faces where at least two
 * corners pass `test`, and the rest. Both share the original vertex buffers.
 */
export function splitByColour(geo: Geometry, test: ColourTest): {match: Geometry; rest: Geometry} {
  const col = geo.getAttribute('color');
  const pass: boolean[] = [];
  for (let i = 0; i < col.count; i++) {
    _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getRGB(_rgb, THREE.SRGBColorSpace);
    const max = Math.max(_rgb.r, _rgb.g, _rgb.b);
    const d = max - Math.min(_rgb.r, _rgb.g, _rgb.b);
    let h = 0;
    if (d > 1e-6) {
      if (max === _rgb.r) h = ((_rgb.g - _rgb.b) / d + 6) % 6;
      else if (max === _rgb.g) h = (_rgb.b - _rgb.r) / d + 2;
      else h = (_rgb.r - _rgb.g) / d + 4;
    }
    pass.push(test(h * 60, max > 0 ? d / max : 0, max));
  }
  const index = geo.getIndex()!;
  const a: number[] = [];
  const b: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const i0 = index.getX(t);
    const i1 = index.getX(t + 1);
    const i2 = index.getX(t + 2);
    const n = +pass[i0] + +pass[i1] + +pass[i2];
    (n >= 2 ? a : b).push(i0, i1, i2);
  }
  const part = (ids: number[]) => {
    const g: Geometry = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color']) g.setAttribute(name, geo.getAttribute(name));
    g.setIndex(ids);
    g.computeBoundingSphere();
    return g;
  };
  return {match: part(a), rest: part(b)};
}

/** The usual flat, toy-like shading for code models. */
export function makeModelMaterial(extra: Record<string, unknown> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, flatShading: true, ...extra});
}

/**
 * A fixed set of copies of one geometry as a single InstancedMesh: one draw
 * call however many there are. `colors` tints each copy (white leaves it as is).
 */
export function StaticInstances({
  geo,
  material,
  matrices,
  colors,
  castShadow = true,
}: {
  geo: THREE.BufferGeometry;
  material: THREE.Material;
  matrices: readonly Matrix[];
  colors?: readonly string[];
  castShadow?: boolean;
}) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(geo, material, Math.max(1, matrices.length));
    m.count = matrices.length;
    matrices.forEach((mat, i) => {
      m.setMatrixAt(i, mat);
      m.setColorAt(i, _c.set(colors?.[i] ?? '#ffffff'));
    });
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.frustumCulled = false;
    return m;
  }, [geo, material, matrices, colors, castShadow]);
  useEffect(() => () => mesh.dispose(), [mesh]);
  return <primitive object={mesh} />;
}

const _o = new THREE.Object3D();

/** A placement matrix, as made by `placeMatrix`. */
export type Matrix = ReturnType<typeof placeMatrix>;

/** A matrix from a position, a turn about each axis and a scale. */
export function placeMatrix(x: number, y: number, z: number, rotY: number, scale = 1, rotX = 0) {
  _o.position.set(x, y, z);
  _o.rotation.set(rotX, rotY, 0);
  _o.scale.setScalar(scale);
  _o.updateMatrix();
  return _o.matrix.clone();
}
