// tslint:disable
/* eslint-disable */
/**
 * Loads the Cinzel and Fredoka Google Fonts and caps body weights at 600.
 * The <link> id is also what LoadingScreen waits on.
 */

import { useEffect } from 'react';

export function useGameFonts() {
    useEffect(() => {
        const id = 'edgewrath-google-fonts';
        if (document.getElementById(id)) return;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href =
            'https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Fredoka:wght@400..700&display=swap';
        document.head.appendChild(link);

        // Fredoka tops out at 700, so the heavier weight classes made the browser fake-bold it,
        // which reads as bloated. Cap body text at 600 and leave the Cinzel headings at 900.
        const style = document.createElement('style');
        style.id = `${id}-weights`;
        style.textContent = `
      body { -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; }
      :root .font-bold, :root .font-extrabold, :root .font-black { font-weight: 600; }
      :root [style*="Cinzel"].font-black { font-weight: 900; }
    `;
        document.head.appendChild(style);
    }, []);
}
