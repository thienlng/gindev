import { raw } from "hono/html";

/**
 * Shared layout components for Cyber-Industrial Mainframe design
 * Used across Dashboard, Providers, Logs, and Settings pages
 */

// Navigation pages for sidebar
type ActivePage = "dashboard" | "providers" | "logs" | "settings";

// Panel header configuration - centralized styling
const PANEL_HEADER_HEIGHT = "h-10";
const PANEL_HEADER_TITLE_CLASS = "text-xs font-bold uppercase tracking-widest";
const PANEL_HEADER_META_CLASS = "text-xs text-outline font-mono";

/**
 * Generate a consistent panel header bar
 * @param title - Main title text
 * @param meta - Optional right-side metadata text
 */
export function getPanelHeader(title: string, meta?: string): string {
  const metaHtml = meta
    ? `<span class="ml-auto ${PANEL_HEADER_META_CLASS}">${meta}</span>`
    : "";
  return raw(`
    <div class="${PANEL_HEADER_HEIGHT} bg-surface-container-high flex items-center px-4 border-b border-outline-variant">
      <span class="${PANEL_HEADER_TITLE_CLASS}">${title}</span>
      ${metaHtml}
    </div>
  `);
}

// CSS styles for Material Symbols and digital grain overlay
export function getLayoutStyles(): string {
  return raw(`
    .material-symbols-outlined {
      font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
    }
    body {
      background-color: #131313;
      background-image: radial-gradient(rgba(255, 255, 255, 0.02) 1px, transparent 0);
      background-size: 24px 24px;
    }
    .flicker-on-click:active {
      opacity: 0.5;
    }
    .digital-grain {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 9999;
      opacity: 0.02;
      background: url('https://grainy-gradients.vercel.app/noise.svg');
    }
    .status-glow {
      text-shadow: 0 0 4px currentColor;
    }
    .telemetry-glow {
      text-shadow: 0 0 4px rgba(255, 255, 255, 0.4);
    }
    .custom-scrollbar::-webkit-scrollbar { width: 2px; height: 2px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: #131313; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #474747; }
    .blinking-cursor::after {
      content: '_';
      animation: blink 1s step-end infinite;
    }
    @keyframes blink { 50% { opacity: 0; } }
  `);
}

// Tailwind config for the design system colors
export function getTailwindConfig(): string {
  return raw(`
    tailwind.config = {
      darkMode: "class",
      theme: {
        extend: {
          "colors": {
            "secondary-fixed-dim": "#ababab",
            "inverse-primary": "#5d5f5f",
            "surface-bright": "#393939",
            "primary-fixed-dim": "#454747",
            "secondary-fixed": "#c7c6c6",
            "surface-container-highest": "#353535",
            "on-primary-fixed-variant": "#e2e2e2",
            "outline-variant": "#474747",
            "surface-container-low": "#1b1b1b",
            "on-background": "#e2e2e2",
            "secondary": "#c7c6c6",
            "error": "#ffb4ab",
            "surface": "#131313",
            "on-secondary-container": "#e3e2e2",
            "tertiary-fixed-dim": "#474747",
            "surface-variant": "#353535",
            "on-tertiary-fixed": "#ffffff",
            "on-secondary": "#1a1c1c",
            "tertiary-fixed": "#5f5e5e",
            "on-secondary-fixed": "#1a1c1c",
            "on-tertiary": "#1b1c1c",
            "inverse-on-surface": "#303030",
            "primary": "#ffffff",
            "on-surface-variant": "#c6c6c6",
            "surface-dim": "#131313",
            "on-tertiary-container": "#000000",
            "background": "#131313",
            "inverse-surface": "#e2e2e2",
            "on-primary": "#1a1c1c",
            "surface-container-lowest": "#0e0e0e",
            "outline": "#919191",
            "primary-container": "#d4d4d4",
            "primary-fixed": "#5d5f5f",
            "on-primary-fixed": "#ffffff",
            "on-tertiary-fixed-variant": "#e4e2e1",
            "secondary-container": "#464747",
            "on-primary-container": "#000000",
            "surface-tint": "#c6c6c7",
            "error-container": "#93000a",
            "surface-container": "#1f1f1f",
            "on-error-container": "#ffdad6",
            "on-secondary-fixed-variant": "#3a3c3c",
            "on-surface": "#e2e2e2",
            "surface-container-high": "#2a2a2a",
            "on-error": "#690005",
            "tertiary": "#e4e2e1",
            "tertiary-container": "#919090"
          },
          "borderRadius": {
            "DEFAULT": "0px",
            "lg": "0px",
            "xl": "0px",
            "full": "9999px"
          },
          "fontFamily": {
            "headline": ["Space Grotesk"],
            "body": ["Space Grotesk"],
            "label": ["Space Grotesk"]
          }
        },
      },
    }
  `);
}

// External font and Tailwind CDN links
export function getLayoutHeadLinks(): string {
  return raw(`
    <script src="https://cdn.tailwindcss.com?plugins=forms,container-queries"></script>
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300;400;500;600;700;900&display=swap" rel="stylesheet"/>
    <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet"/>
  `);
}

/**
 * TopAppBar header - Fixed top bar with brand, session info, and icons
 */
export function getHeader(activePage: string): string {
  return raw(`
    <!-- TopAppBar -->
    <header class="flex justify-between items-center w-full px-6 h-12 bg-black/95 backdrop-blur-md fixed top-0 z-50 border-b border-[#474747]">
      <div class="text-xl font-black tracking-widest text-[#ffffff] font-headline">GINDEV</div>
      <div class="hidden md:flex gap-8 font-['Space_Grotesk'] tracking-[0.1em] uppercase text-xs font-bold items-center">
        <span class="text-[#919191]">SESSION: 04:12:01</span>
        <span class="text-[#919191]">LOCAL: 127.0.0.1:2712</span>
        <span class="text-[#919191]">PROVIDER: UPLINK_ALPHA</span>
      </div>
      <div class="flex gap-4 items-center">
        <span class="material-symbols-outlined text-[#ffffff] cursor-pointer hover:bg-[#393939] p-1 transition-colors duration-50 flicker-on-click" data-icon="terminal">terminal</span>
        <span class="material-symbols-outlined text-[#ffffff] cursor-pointer hover:bg-[#393939] p-1 transition-colors duration-50 flicker-on-click" data-icon="settings_input_component">settings_input_component</span>
        <span class="material-symbols-outlined text-[#ffffff] cursor-pointer hover:bg-[#393939] p-1 transition-colors duration-50 flicker-on-click" data-icon="notifications">notifications</span>
      </div>
    </header>
  `);
}

/**
 * SideNavBar - Fixed left sidebar with navigation and user info
 * @param activePage - Current page to highlight active nav item
 * @param showFilter - Whether to show the filter dropdown (for logs page)
 */
export function getSidebar(activePage: ActivePage, showFilter: boolean = false): string {
  const navItems = [
    { name: "dashboard", icon: "grid_view", label: "DASHBOARD", href: "/" },
    { name: "providers", icon: "lan", label: "PROVIDERS", href: "/providers" },
    { name: "logs", icon: "terminal", label: "LOGS", href: "/logs" },
    { name: "settings", icon: "settings", label: "SETTINGS", href: "/settings" },
  ];

  const navLinksHtml = navItems.map((item) => {
    const isActive = item.name === activePage;
    const baseClass = isActive
      ? "bg-[#ffffff] text-[#131313] font-bold px-4 py-3 flex items-center gap-3 font-['Space_Grotesk'] uppercase text-[10px] tracking-wider"
      : "text-[#919191] px-4 py-3 flex items-center gap-3 hover:bg-[#1f1f1f] font-['Space_Grotesk'] uppercase text-[10px] tracking-wider transition-all duration-50";
    return raw(`
      <a class="${baseClass}" href="${item.href}">
        <span class="material-symbols-outlined" data-icon="${item.icon}">${item.icon}</span>
        ${item.label}
      </a>
    `);
  }).join("");

  const filterSection = showFilter ? raw(`
    <div class="p-4 border-t border-[#474747]">
      <div class="bg-surface-container p-3 border border-outline-variant">
        <label class="text-[9px] text-outline uppercase block mb-2 tracking-tighter">FILTER_BY: SESSION_ID</label>
        <select class="bg-surface-container-lowest text-xs w-full border-none focus:ring-0 text-primary p-1 font-mono uppercase">
          <option>SESS_0x8F2A</option>
          <option>SESS_0x11B3</option>
          <option>SESS_0xDE44</option>
        </select>
      </div>
    </div>
  `) : "";

  return raw(`
    <!-- SideNavBar -->
    <aside class="fixed left-0 top-12 bottom-8 w-64 z-40 flex flex-col bg-[#131313] border-r border-[#474747]">
      <div class="p-6 border-b border-[#474747]">
        <div class="text-lg font-bold text-[#ffffff] tracking-wider uppercase font-headline">RESOURCE MATRIX</div>
        <div class="text-[10px] text-[#919191] tracking-wider uppercase font-label">V.2.0.4-STABLE</div>
      </div>
      <nav class="flex-grow py-4">
        ${navLinksHtml}
      </nav>
      ${filterSection}
      <div class="p-4 border-t border-[#474747] flex items-center gap-3">
        <div class="w-8 h-8 bg-surface-container-highest flex items-center justify-center">
          <span class="material-symbols-outlined text-xs" data-icon="shield_person">shield_person</span>
        </div>
        <div>
          <div class="text-[10px] font-bold text-primary tracking-widest uppercase">System Root</div>
          <div class="text-[8px] text-outline uppercase tracking-tighter">AUTH_LEVEL: OMEGA</div>
        </div>
      </div>
    </aside>
  `);
}

/**
 * Footer status ribbon - Fixed bottom bar with system telemetry
 */
export function getFooter(): string {
  return raw(`
    <!-- Footer Status Ribbon -->
    <footer class="fixed bottom-0 w-full h-8 bg-[#0e0e0e] border-t border-[#474747] px-6 flex items-center justify-between z-50 font-label uppercase text-[9px] tracking-tighter">
      <div class="flex gap-4">
        <span class="text-primary">CHECKSUM: 0x8F2A11</span>
        <span class="text-outline">SECURITY: ENCRYPTED</span>
        <span class="text-outline hidden md:block">PACKET_LOSS: 0.001%</span>
      </div>
      <div class="flex gap-4 items-center">
        <a class="text-outline hover:text-primary transition-colors" href="#">ENCRYPTION_LAYER_7</a>
        <span class="h-3 w-px bg-outline-variant hidden md:block"></span>
        <a class="text-outline hover:text-primary transition-colors" href="#">STDOUT_NULL</a>
        <div class="flex gap-1 ml-2">
          <div class="w-1.5 h-1.5 bg-primary"></div>
          <div class="w-1.5 h-1.5 bg-primary animate-pulse"></div>
        </div>
      </div>
    </footer>
  `);
}

/**
 * Digital grain overlay - Noise texture overlay for premium CRT effect
 */
export function getDigitalGrainOverlay(): string {
  return raw(`
    <div class="digital-grain"></div>
  `);
}

/**
 * Body wrapper - Includes body tag with digital grain overlay
 */
export function getBodyWrapperStart(): string {
  return raw(`
    <body class="font-body text-on-surface select-none">
      ${getDigitalGrainOverlay()}
  `);
}

export function getBodyWrapperEnd(): string {
  return raw(`
    </body>
  `);
}

/**
 * Full layout wrapper - Combines header, sidebar, footer for a complete page structure
 * @param activePage - Current page for navigation highlighting
 * @param showFilter - Whether to show filter dropdown in sidebar
 * @param mainContent - The main page content HTML
 */
export function getFullLayout(
  activePage: ActivePage,
  showFilter: boolean = false,
  mainContent: string
): string {
  return raw(`
    ${getBodyWrapperStart()}
    ${getHeader(activePage)}
    ${getSidebar(activePage, showFilter)}
    <!-- Main Content -->
    <main class="ml-64 mt-12 mb-8 p-8 min-h-screen">
      ${mainContent}
    </main>
    ${getFooter()}
    ${getBodyWrapperEnd()}
  `);
}