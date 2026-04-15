/**
 * Shared styles module for GINDEV Cyber-Industrial Mainframe UI
 *
 * This module exports the Tailwind configuration, base CSS styles,
 * and Google Fonts links that all pages use.
 */

/**
 * Google Fonts links for Space Grotesk and Material Symbols
 */
export const googleFontsLinks = `
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700;900&display=swap" rel="stylesheet"/>
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>
`;

/**
 * Tailwind configuration script - defines color tokens and design system settings
 * All borderRadius values are 0px (hard edges - no rounded corners)
 */
export const tailwindConfigScript = `
<script id="tailwind-config">
tailwind.config = {
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "background": "#131313",
        "on-background": "#e2e2e2",
        "surface": "#131313",
        "surface-dim": "#131313",
        "surface-bright": "#393939",
        "surface-tint": "#c6c6c7",
        "surface-variant": "#353535",
        "surface-container": "#1f1f1f",
        "surface-container-low": "#1b1b1b",
        "surface-container-lowest": "#0e0e0e",
        "surface-container-high": "#2a2a2a",
        "surface-container-highest": "#353535",
        "inverse-surface": "#e2e2e2",
        "inverse-on-surface": "#303030",
        "primary": "#ffffff",
        "primary-fixed": "#5d5f5f",
        "primary-fixed-dim": "#454747",
        "primary-container": "#d4d4d4",
        "on-primary": "#1a1c1c",
        "on-primary-fixed": "#ffffff",
        "on-primary-fixed-variant": "#e2e2e2",
        "on-primary-container": "#000000",
        "inverse-primary": "#5d5f5f",
        "secondary": "#c7c6c6",
        "secondary-fixed": "#c7c6c6",
        "secondary-fixed-dim": "#ababab",
        "secondary-container": "#464747",
        "on-secondary": "#1a1c1c",
        "on-secondary-fixed": "#1a1c1c",
        "on-secondary-fixed-variant": "#3a3c3c",
        "on-secondary-container": "#e3e2e2",
        "tertiary": "#e4e2e1",
        "tertiary-fixed": "#5f5e5e",
        "tertiary-fixed-dim": "#474747",
        "tertiary-container": "#919090",
        "on-tertiary": "#1b1c1c",
        "on-tertiary-fixed": "#ffffff",
        "on-tertiary-fixed-variant": "#e4e2e1",
        "on-tertiary-container": "#000000",
        "error": "#ffb4ab",
        "error-container": "#93000a",
        "on-error": "#690005",
        "on-error-container": "#ffdad6",
        "outline": "#919191",
        "outline-variant": "#474747",
        "on-surface": "#e2e2e2",
        "on-surface-variant": "#c6c6c6"
      },
      borderRadius: {
        "DEFAULT": "0px",
        "none": "0px",
        "sm": "0px",
        "md": "0px",
        "lg": "0px",
        "xl": "0px",
        "2xl": "0px",
        "3xl": "0px",
        "full": "0px"
      },
      fontFamily: {
        "headline": ["Space Grotesk", "sans-serif"],
        "body": ["Space Grotesk", "sans-serif"],
        "label": ["Space Grotesk", "sans-serif"],
        "mono": ["Space Grotesk", "monospace"]
      }
    }
  }
}
</script>
`;

/**
 * Base CSS styles for the Cyber-Industrial Mainframe design
 * Includes: digital grain overlay, telemetry glow, custom scrollbar,
 * blinking cursor animation, material symbols, and body defaults
 */
export const baseStyles = `
<style>
/* Material Symbols configuration */
.material-symbols-outlined {
  font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
}

/* Body defaults - crosshair cursor per design spec */
body {
  font-family: 'Space Grotesk', sans-serif;
  cursor: crosshair;
  background-color: #131313;
}

/* Digital grain overlay - 2% opacity noise texture for premium CRT feel */
.grain-overlay,
.digital-grain {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 9999;
  opacity: 0.02;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E");
}

/* Telemetry glow - phosphor bleed effect for status text */
.telemetry-glow,
.status-glow {
  text-shadow: 0 0 4px rgba(255, 255, 255, 0.4);
}

/* Custom scrollbar - 2px width, dark industrial colors */
.custom-scrollbar::-webkit-scrollbar {
  width: 2px;
  height: 2px;
}

.custom-scrollbar::-webkit-scrollbar-track {
  background: #131313;
}

.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #474747;
}

.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #919191;
}

/* Blinking cursor animation - underscore style for terminal feel */
.blinking-cursor::after {
  content: '_';
  animation: blink 1s step-end infinite;
}

@keyframes blink {
  50% { opacity: 0; }
}

/* Flicker-on-click - terminal flicker effect (50ms instant) */
.flicker-on-click:active {
  opacity: 0.5;
}

/* Transition timing - 50ms steps for instant UI state changes */
.instant-transition {
  transition-duration: 50ms;
}

/* Grid background pattern for data visualization areas */
.grid-pattern {
  background-image: radial-gradient(#1f1f1f 0.5px, transparent 0.5px);
  background-size: 24px 24px;
}

/* Dot grid pattern variant */
.dot-grid {
  background-image: radial-gradient(rgba(255, 255, 255, 0.02) 1px, transparent 0);
  background-size: 24px 24px;
}
</style>
`;

/**
 * Combined HTML head content - fonts, tailwind CDN, config, and styles
 */
export const headContent = `
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
${googleFontsLinks}
${tailwindConfigScript}
${baseStyles}
`;

/**
 * Grain overlay div element - to be placed at start of body
 */
export const grainOverlayDiv = `<div class="grain-overlay"></div>`;