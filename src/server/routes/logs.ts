import { Hono } from "hono";
import { html, raw } from "hono/html";
import { getAllLogEntries, getLogEntry, clearLogEntries, getCurrentSession } from "../logs";
import {
  getHeader,
  getSidebar,
  getFooter,
  getDigitalGrainOverlay,
  getLayoutStyles,
  getTailwindConfig,
  getLayoutHeadLinks,
} from "./shared-layout";
import { headContent } from "./shared-styles";

const app = new Hono();

// Page-specific styles for the terminal matrix design
const pageStyles = raw(`
  <style>
    .custom-scrollbar::-webkit-scrollbar { width: 2px; height: 2px; }
    .custom-scrollbar::-webkit-scrollbar-track { background: #131313; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #474747; }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #919191; }
    .blinking-cursor::after {
      content: '_';
      animation: blink 1s step-end infinite;
    }
    @keyframes blink { 50% { opacity: 0; } }
    .telemetry-glow {
      text-shadow: 0 0 4px rgba(255, 255, 255, 0.4);
    }
    .flicker-on-click:active {
      opacity: 0.5;
    }
    /* Modal overlay */
    .modal-overlay {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.8);
      z-index: 1000;
      backdrop-filter: blur(4px);
      overflow-y: auto;
    }
    .modal-overlay.active {
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 40px 20px;
    }
    /* Status badge colors */
    .status-ok { color: #22c55e; }
    .status-error { color: #ffb4ab; }
    /* Mode badges */
    .mode-badge {
      border: 1px solid #919191;
      padding: 0 4px;
      font-size: 11px;
    }
    .mode-badge.active {
      background: #ffffff;
      color: #131313;
      font-weight: bold;
      border-color: #ffffff;
    }
  </style>
`);

// Log list page - Terminal Matrix UI with tool filtering
app.get("/", async (c) => {
  const allLogs = getAllLogEntries();
  const currentSession = getCurrentSession();

  // Get tool filter from query param
  const toolFilter = c.req.query("tool") || "all";

  // Define available tools
  const tools = [
    { id: "claude_code", label: "CLAUDE-CLI", icon: "terminal" },
    { id: "opencode", label: "OPENCODE", icon: "code" },
    { id: "codex", label: "CODEX", icon: "data_object" },
    { id: "cursor", label: "CURSOR", icon: "edit" },
    { id: "zed", label: "ZED", icon: "widgets" },
    { id: "aider", label: "AIDER", icon: "support_agent" },
    { id: "unknown", label: "OTHER", icon: "help" },
  ];

  // Count logs per tool
  const toolCounts: Record<string, number> = {};
  for (const log of allLogs) {
    toolCounts[log.tool] = (toolCounts[log.tool] || 0) + 1;
  }

  // Filter logs by selected tool
  const logs = toolFilter === "all" ? allLogs : allLogs.filter(log => log.tool === toolFilter);

  return c.html(html`
    <!DOCTYPE html>
    <html class="dark" lang="en">
    <head>
      <meta charset="utf-8"/>
      <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
      ${getLayoutHeadLinks()}
      <script id="tailwind-config">
        ${getTailwindConfig()}
      </script>
      <style>${getLayoutStyles()}</style>
      ${pageStyles}
      <title>GINDEV // LOGS</title>
    </head>
    <body class="bg-background text-on-surface overflow-hidden h-screen flex flex-col cursor-crosshair font-body">
      ${getDigitalGrainOverlay()}

      <!-- TopAppBar -->
      ${getHeader("logs")}

      <div class="flex flex-1 overflow-hidden">
        <!-- SideNavBar with filter -->
        ${getSidebar("logs", true)}

        <!-- Main Content Area -->
        <main class="ml-64 mt-12 flex-1 flex flex-col bg-surface overflow-hidden">
          <!-- Sub-navigation Tabs -->
          <div class="flex bg-surface-container-low border-b border-outline-variant px-6 h-10 items-center">
            <div class="flex gap-0 h-full">
              ${tools.map(tool => html`
                <a
                  href="?tool=${tool.id}"
                  class="px-6 h-full flex items-center ${tool.id === toolFilter ? 'bg-white text-black' : 'text-outline hover:text-primary'} font-black text-[10px] tracking-widest border-r border-outline-variant transition-colors font-label uppercase cursor-pointer"
                >
                  <span class="material-symbols-outlined text-sm mr-1">${tool.icon}</span>
                  ${tool.label}
                  ${toolCounts[tool.id] ? html`<span class="ml-2 text-[8px] ${tool.id === toolFilter ? 'text-black/60' : 'text-outline/60'}">(${toolCounts[tool.id]})</span>` : ''}
                </a>
              `)}
            </div>
            <div class="ml-auto flex items-center gap-4">
              <div class="text-[10px] text-primary/40 font-mono tracking-tighter uppercase">TOTAL_RECORDS: ${logs.length.toLocaleString()}</div>
              <button
                id="refresh-btn"
                class="flex items-center gap-1 text-outline hover:text-primary transition-colors cursor-pointer"
                onclick="refreshLogs()"
                title="Refresh logs"
              >
                <span class="material-symbols-outlined text-sm refresh-icon">sync</span>
              </button>
              <div class="h-2 w-2 bg-primary animate-pulse"></div>
            </div>
          </div>

          <!-- Terminal Matrix Table -->
          <div class="flex-1 overflow-auto custom-scrollbar">
            ${logs.length === 0 ? html`
              <div class="flex flex-col items-center justify-center h-full text-outline">
                <span class="material-symbols-outlined text-4xl mb-4 opacity-50">terminal</span>
                <div class="text-sm uppercase tracking-widest">NO_LOG_ENTRIES</div>
                <div class="text-[10px] mt-2 tracking-tighter">INITIATE_API_REQUEST_TO_GENERATE_AUDIT_TRACE</div>
              </div>
            ` : html`
              <table class="w-full text-left border-collapse font-mono text-[11px]">
                <thead class="sticky top-0 bg-surface-container-high z-10">
                  <tr class="text-outline uppercase tracking-tighter border-b border-outline-variant">
                    <th class="py-2 px-6 font-medium">TIMESTAMP</th>
                    <th class="py-2 px-4 font-medium">MODEL</th>
                    <th class="py-2 px-4 font-medium">PROVIDER</th>
                    <th class="py-2 px-4 font-medium">MODE</th>
                    <th class="py-2 px-4 font-medium">IN_LEN</th>
                    <th class="py-2 px-4 font-medium">OUT_LEN</th>
                    <th class="py-2 px-6 font-medium">STATUS</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-outline-variant/30" id="logs-table-body">
                  ${logs.map((log, index) => html`
                    <tr class="hover:bg-surface-bright/20 cursor-pointer flicker-on-click" data-log-id="${log.id}">
                      <td class="py-3 px-6 text-on-surface">${new Date(log.timestamp).toISOString()}</td>
                      <td class="py-3 px-4"><span class="text-[9px] bg-surface-container-highest px-1 font-mono">${log.model}</span></td>
                      <td class="py-3 px-4 text-on-surface">${log.providerName}</td>
                      <td class="py-3 px-4">
                        <span class="mode-badge ${log.stream ? '' : 'active'}">
                          ${log.stream ? 'STREAM' : 'BLOCK'}
                        </span>
                      </td>
                      <td class="py-3 px-4 text-right">${(log.originalRequest ? JSON.stringify(log.originalRequest).length : 0).toLocaleString()} B</td>
                      <td class="py-3 px-4 text-right">${(log.originalResponse ? JSON.stringify(log.originalResponse).length : 0).toLocaleString()} B</td>
                      <td class="py-3 px-6 font-bold ${log.success ? 'status-ok' : 'status-error'}">
                        ${log.success ? '200_OK' : (log.error?.includes('429') ? '429_RATE' : '500_SRV')}
                      </td>
                    </tr>
                  `)}
                </tbody>
              </table>
            `}
          </div>

          <!-- Terminal Input Simulation -->
          <div class="h-10 border-t border-outline-variant bg-surface-container-lowest flex items-center px-6 gap-3">
            <span class="text-primary font-bold text-xs uppercase tracking-wider font-headline">ROOT@GINDEV:~/logs$</span>
            <span class="text-xs font-mono text-on-surface/80 blinking-cursor tracking-tighter">
              filter=${toolFilter} session=${currentSession?.substring(0, 8) || 'N/A'} --logs --verbose
            </span>
            <button
              class="ml-auto bg-error text-on-error px-2 py-1 font-bold uppercase text-[10px] hover:bg-error-container transition-colors font-label"
              onclick="clearLogs()"
            >
              CLEAR_SESSION
            </button>
          </div>
        </main>
      </div>

      <!-- Footer -->
      ${getFooter()}

      <!-- Detail Modal -->
      <div class="modal-overlay" id="modal">
        <div class="bg-surface-container-lowest border border-outline-variant p-6 max-w-6xl w-full">
          <!-- Modal Header -->
          <div class="flex justify-between items-center mb-4 border-b border-outline-variant pb-3">
            <div>
              <div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label">LOG_TRACE_DETAIL</div>
              <div class="text-xs font-mono text-outline mt-1" id="modal-title">--</div>
            </div>
            <button
              class="material-symbols-outlined text-outline hover:text-primary transition-colors cursor-pointer"
              onclick="closeModal()"
            >
              close
            </button>
          </div>

          <!-- Modal Body -->
          <div id="modal-body" class="space-y-4"></div>
        </div>
      </div>

      <script>
        // CSS for refresh animation
        const style = document.createElement('style');
        style.textContent = '.refresh-icon.spinning { animation: spin 0.6s ease-in-out; } @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
        document.head.appendChild(style);

        // Manual refresh button with animation
        function refreshLogs() {
          const btn = document.getElementById('refresh-btn');
          const icon = btn.querySelector('.refresh-icon');

          // Add spinning animation
          icon.classList.add('spinning');

          // Reload after animation completes (0.6s)
          setTimeout(() => {
            location.reload();
          }, 600);
        }

        // Event delegation for table row clicks
        document.addEventListener('DOMContentLoaded', function() {
          const tableBody = document.getElementById('logs-table-body');
          if (tableBody) {
            tableBody.addEventListener('click', function(e) {
              const row = e.target.closest('tr[data-log-id]');
              if (row) {
                const logId = row.getAttribute('data-log-id');
                if (logId) {
                  showDetail(parseInt(logId));
                }
              }
            });
          }
        });

        async function showDetail(id) {
          const res = await fetch('/api/logs/' + id);
          const log = await res.json();

          // Set title
          document.getElementById('modal-title').textContent =
            log.model + ' // ' + new Date(log.timestamp).toISOString();

          let body = '';

          // METADATA PANEL (full width at top)
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest mb-4">';
          body += '<div class="flex justify-between items-center mb-2 border-b border-outline-variant pb-1">';
          body += '<span class="text-[9px] text-primary font-bold uppercase tracking-widest font-label">REQUEST METADATA</span>';
          body += '<div class="flex items-center gap-1">';
          body += '<span class="text-[9px] text-outline font-mono tracking-tighter">ID: ' + (log.id ? String(log.id) : 'N/A') + '</span>';
          body += '<button class="material-symbols-outlined text-xs text-outline hover:text-primary transition-colors cursor-pointer" onclick="copyRequestId(' + log.id + ')">content_copy</button>';
          body += '</div>';
          body += '</div>';
          body += '<div class="grid grid-cols-4 gap-4 text-[10px] font-mono tracking-tighter">';
          body += '<div class="flex justify-between"><span class="text-outline uppercase">LATENCY</span><span class="text-primary">' + log.latencyMs + 'ms</span></div>';
          body += '<div class="flex justify-between"><span class="text-outline uppercase">SESSION</span><span class="text-primary">' + (log.session?.substring(0, 8) || 'N/A') + '</span></div>';
          body += '<div class="flex justify-between"><span class="text-outline uppercase">PROVIDER</span><span class="text-primary">' + (log.profileName || 'N/A') + '</span></div>';
          body += '<div class="flex justify-between"><span class="text-outline uppercase">TOOL</span><span class="text-primary">' + log.tool + '</span></div>';
          body += '</div>';
          body += '<div class="pt-3 flex gap-2">';
          body += '<button class="bg-primary text-on-primary px-2 py-1 font-bold uppercase text-[9px] hover:bg-primary-container transition-colors font-label flicker-on-click" onclick="copyJson()">COPY_JSON</button>';
          body += '<button class="border border-outline text-primary px-2 py-1 font-bold uppercase text-[9px] hover:bg-surface-bright transition-colors font-label flicker-on-click">REPLAY</button>';
          body += '</div>';
          body += '</div>';

          // ROW 1: HEADERS - Client (left) | Provider (right)
          body += '<div class="grid grid-cols-2 gap-4">';
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
          body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">REQUEST_CLIENT_HEADERS</div>';
          body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[200px] overflow-y-auto custom-scrollbar">';
          body += JSON.stringify(log.clientHeaders || {}, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
          body += '</pre>';
          body += '</div>';
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
          body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">REQUEST_PROVIDER_HEADERS</div>';
          body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[200px] overflow-y-auto custom-scrollbar">';
          body += JSON.stringify(log.requestHeaders || {}, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
          body += '</pre>';
          body += '</div>';
          body += '</div>';

          // ROW 2: REQUEST - Client (left) | Provider (right)
          body += '<div class="grid grid-cols-2 gap-4 mt-4">';
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
          body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">REQUEST_CLIENT_PAYLOAD</div>';
          body += '<pre class="text-[10px] text-on-surface-variant leading-relaxed whitespace-pre-wrap font-mono tracking-tighter max-h-[300px] overflow-y-auto custom-scrollbar">';
          body += JSON.stringify(log.originalRequest, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
          body += '</pre>';
          body += '</div>';
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
          body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">REQUEST_PROVIDER_PAYLOAD</div>';
          body += '<pre class="text-[10px] text-on-surface-variant leading-relaxed whitespace-pre-wrap font-mono tracking-tighter max-h-[300px] overflow-y-auto custom-scrollbar">';
          if (log.translatedRequest) {
            body += JSON.stringify(log.translatedRequest, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
          } else {
            body += '<span class="text-outline">// PASS_THROUGH (no translation)</span>';
          }
          body += '</pre>';
          body += '</div>';
          body += '</div>';

          // ROW 3: RESPONSE HEADERS - Provider (left) | Client (right)
          body += '<div class="grid grid-cols-2 gap-4 mt-4">';
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
          body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">RESPONSE_PROVIDER_HEADERS</div>';
          body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[200px] overflow-y-auto custom-scrollbar">';
          if (log.responseHeaders) {
            body += JSON.stringify(log.responseHeaders, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
          } else {
            body += '<span class="text-outline">// NOT_CAPTURED</span>';
          }
          body += '</pre>';
          body += '</div>';
          body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
          body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">RESPONSE_CLIENT_HEADERS</div>';
          body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[200px] overflow-y-auto custom-scrollbar">';
          body += '<span class="text-outline">// SAME_AS_PROVIDER_HEADERS (gindev proxy)</span>';
          body += '</pre>';
          body += '</div>';
          body += '</div>';

          // ROW 4: RESPONSE - Show STREAM or PAYLOAD based on stream flag
          if (log.stream) {
            // STREAMING: show stream data
            body += '<div class="grid grid-cols-2 gap-4 mt-4">';
            body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
            body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">RESPONSE_PROVIDER_STREAM</div>';
            body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[300px] overflow-y-auto custom-scrollbar">';
            if (log.streamInput) {
              body += log.streamInput.replace(/</g, '&lt;').replace(/>/g, '&gt;');
            } else {
              body += '<span class="text-outline">// N/A</span>';
            }
            body += '</pre>';
            body += '</div>';
            body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
            body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">RESPONSE_CLIENT_STREAM</div>';
            body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[300px] overflow-y-auto custom-scrollbar">';
            if (log.streamOutput) {
              body += log.streamOutput.replace(/</g, '&lt;').replace(/>/g, '&gt;');
            } else {
              body += '<span class="text-outline">// PASS_THROUGH (same as provider stream)</span>';
            }
            body += '</pre>';
            body += '</div>';
            body += '</div>';
          } else {
            // BLOCKING: show payload data
            body += '<div class="grid grid-cols-2 gap-4 mt-4">';
            body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
            body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">RESPONSE_PROVIDER_PAYLOAD</div>';
            body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[300px] overflow-y-auto custom-scrollbar">';
            if (log.originalResponse) {
              body += JSON.stringify(log.originalResponse, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
            } else {
              body += '<span class="text-outline">// N/A</span>';
            }
            body += '</pre>';
            body += '</div>';
            body += '<div class="border border-outline-variant p-4 bg-surface-container-lowest">';
            body += '<div class="text-[9px] text-primary font-bold uppercase tracking-widest font-label mb-2 border-b border-outline-variant pb-1">RESPONSE_CLIENT_PAYLOAD</div>';
            body += '<pre class="text-[10px] text-on-surface-variant font-mono tracking-tighter max-h-[300px] overflow-y-auto custom-scrollbar">';
            if (log.translatedResponse) {
              body += JSON.stringify(log.translatedResponse, null, 2).replace(/</g, '&lt;').replace(/>/g, '&gt;');
            } else {
              body += '<span class="text-outline">// PASS_THROUGH (same as provider payload)</span>';
            }
            body += '</pre>';
            body += '</div>';
            body += '</div>';
          }

          // Error panel (full width at bottom)
          if (log.error) {
            body += '<div class="border border-error-container bg-error-container/20 p-4 mt-4">';
            body += '<div class="text-[9px] text-error font-bold uppercase tracking-widest font-label mb-2 border-b border-error-container/50 pb-1">ERROR_TRACE</div>';
            body += '<pre class="text-[10px] text-error font-mono tracking-tighter whitespace-pre-wrap">';
            body += log.error.replace(/</g, '&lt;').replace(/>/g, '&gt;');
            body += '</pre>';
            body += '</div>';
          }

          document.getElementById('modal-body').innerHTML = body;
          document.getElementById('modal').classList.add('active');
        }

        function closeModal() {
          document.getElementById('modal').classList.remove('active');
        }

        function copyJson() {
          // Get the first pre element (original request)
          const preEl = document.querySelector('#modal-body pre');
          if (preEl) {
            navigator.clipboard.writeText(preEl.textContent);
            showToast('JSON_COPIED');
          }
        }

        function copyRequestId(id) {
          navigator.clipboard.writeText(String(id)).then(() => {
            showToast('REQUEST_ID_COPIED: ' + id);
          }).catch(() => {
            // Fallback for older browsers
            const textarea = document.createElement('textarea');
            textarea.value = String(id);
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            textarea.remove();
            showToast('REQUEST_ID_COPIED: ' + id);
          });
        }

        function showToast(message) {
          const toast = document.createElement('div');
          toast.className = 'fixed bottom-8 right-8 bg-primary text-on-primary px-4 py-2 text-xs font-bold tracking-widest uppercase z-[100]';
          toast.textContent = message;
          document.body.appendChild(toast);
          setTimeout(() => toast.remove(), 1500);
        }

        async function clearLogs() {
          if (!confirm('CLEAR_ALL_LOG_ENTRIES // THIS_ACTION_IS_IRREVERSIBLE')) return;
          await fetch('/api/logs', { method: 'DELETE' });
          location.reload();
        }

        // Close modal on escape key
        document.addEventListener('keydown', function(e) {
          if (e.key === 'Escape') closeModal();
        });

        // Close modal on outside click
        document.getElementById('modal').addEventListener('click', function(e) {
          if (e.target === this) closeModal();
        });
      </script>
    </body>
    </html>
  `);
});

export default app;