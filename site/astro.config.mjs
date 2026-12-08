// EdgeWrath Academy: the course site. Local-only tooling, like dev/; never uploaded to Playground.
// Serve with `npm run docs`, build with `npm run docs:build` (output in site/dist).
import react from '@astrojs/react';
import starlight from '@astrojs/starlight';
import {defineConfig} from 'astro/config';
import {fileURLToPath} from 'node:url';
import {MODULES} from './src/data/modules.mjs';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  site: 'https://kyletaylored.github.io',
  base: '/edgewrath-arena',
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'EdgeWrath Academy',
      description: 'Build a 3D browser horde game with React, three.js and React Three Fiber, using EdgeWrath Arena as the worked example.',
      logo: {src: './src/assets/logo.svg', replacesTitle: false},
      favicon: '/favicon.svg',
      social: [{icon: 'github', label: 'GitHub', href: 'https://github.com/kyletaylored/edgewrath-arena'}],
      customCss: ['./src/styles/course.css'],
      components: {Sidebar: './src/components/progress/Sidebar.astro'},
      lastUpdated: false,
      pagination: true,
      sidebar: [
        {label: 'Start here', items: [{label: 'Course home', link: '/'}, 'syllabus', 'how-to-use']},
        // One group per module; each folder's lessons are ordered by their `sidebar.order`.
        ...MODULES.map((m) => ({label: `${m.n} · ${m.label}`, collapsed: true, items: [{autogenerate: {directory: m.dir}}]})),
        {label: 'Reference', items: ['glossary', 'further-reading']},
      ],
    }),
    react(),
  ],
  vite: {
    // Demos import the game's own modules from the repo root.
    server: {fs: {allow: [repoRoot]}},
    resolve: {dedupe: ['react', 'react-dom', 'three', '@react-three/fiber', '@react-three/drei']},
    define: {'import.meta.env.REPO_ROOT': JSON.stringify(repoRoot)},
  },
});
