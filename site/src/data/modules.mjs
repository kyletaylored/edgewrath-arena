// The course's modules in teaching order. The sidebar (astro.config.mjs), the course home and the syllabus all read this list.
export const MODULES = [
  {n: 0, dir: 'orientation', label: 'Orientation', blurb: 'Play the game, tour the repo and set up the toolchain.'},
  {n: 1, dir: 'design', label: 'Designing the game', blurb: 'The core loop, classes as data, progression and pacing.'},
  {n: 2, dir: 'threejs', label: 'three.js fundamentals', blurb: 'Renderer, scene, camera, the scene graph, materials and lights.'},
  {n: 3, dir: 'r3f', label: 'React Three Fiber', blurb: 'Scenes as JSX, useFrame, and why game state lives in refs.'},
  {n: 4, dir: 'game-loop', label: 'The game loop', blurb: 'Delta time, step functions and game feel.'},
  {n: 5, dir: 'controls', label: 'Controls and input', blurb: 'Keyboard and mouse, one-thumb touch, auto-aim.'},
  {n: 6, dir: 'collision', label: 'Hit areas and collision', blurb: 'Circles, melee arcs, piercing, knockback and walls.'},
  {n: 7, dir: 'crowds', label: 'Crowds, AI and spawning', blurb: 'Chasing foes, the spatial grid, tunnels and champions.'},
  {n: 8, dir: 'weapons', label: 'Weapons and pools', blurb: 'Object pools and drawing shots by colour.'},
  {n: 9, dir: 'models', label: 'Models from code', blurb: 'Primitives, baking, rigs, key poses and models packed as text.'},
  {n: 10, dir: 'lighting', label: 'Lighting and look', blurb: 'Image-based light, post-processing, themes and particle fire.'},
  {n: 11, dir: 'performance', label: 'Browser performance', blurb: 'Draw calls, instancing, garbage-free frames and quality tiers.'},
  {n: 12, dir: 'shipping', label: 'UI, audio and shipping', blurb: 'A scaling HUD, synthesised sound, bot testing and shipping.'},
];
