import { Hono } from "hono";
import { html, raw } from "hono/html";
import {
  loadConfig,
  listProviders,
  getProvider,
  saveProvider,
  deleteProvider,
  setActiveProvider,
} from "../../config/index";
import { ProviderConfig, ProviderType } from "../../config/schema";
import { getProviderStats } from "../../db/queries";
import {
  googleFontsLinks,
  tailwindConfigScript,
  baseStyles,
  headContent,
} from "./shared-styles";
import {
  getHeader,
  getSidebar,
  getFooter,
  getDigitalGrainOverlay,
  getLayoutStyles,
  getTailwindConfig,
  getLayoutHeadLinks,
} from "./shared-layout";

const app = new Hono();

/**
 * Generate telemetry log entries based on provider activity
 */
function generateTelemetryLogs(activeProvider: string | undefined, providers: ProviderConfig[]): string {
  const logs: string[] = [];
  const timestamp = new Date().toLocaleTimeString('en-US', { hour12: false });

  // Active provider handshake
  if (activeProvider) {
    logs.push(raw(`
      <div class="flex gap-4">
        <span class="text-primary">[${timestamp}]</span>
        <span>SYSTEM::${activeProvider.toUpperCase()}::HANDSHAKE_SUCCESSFUL (200 OK)</span>
      </div>
    `));
    logs.push(raw(`
      <div class="flex gap-4">
        <span class="text-primary">[${timestamp}]</span>
        <span>SYSTEM::TUNNELING_ESTABLISHED::PROXY_NODE -> 127.0.0.1:2712</span>
      </div>
    `));
    logs.push(raw(`
      <div class="flex gap-4">
        <span class="text-primary">[${timestamp}]</span>
        <span>MONITOR::HEARTBEAT_STABLE::LATENCY_NOMINAL</span>
      </div>
    `));
  }

  // Add standby provider log
  const standbyProviders = providers.filter(p => p.name !== activeProvider);
  if (standbyProviders.length > 0) {
    logs.push(raw(`
      <div class="flex gap-4 text-outline">
        <span class="text-outline">[${timestamp}]</span>
        <span>STANDBY::${standbyProviders[0].name.toUpperCase()}::WAITING_FOR_ACTIVATION_SIGNAL</span>
      </div>
    `));
  }

  // System status
  logs.push(raw(`
    <div class="flex gap-4">
      <span class="text-primary">[${timestamp}]</span>
      <span>SYSTEM::PROVIDER_REGISTRY::TOTAL_NODES_${providers.length.toString().padStart(2, '0')}</span>
    </div>
  `));

  return logs.join("");
}

/**
 * Provider icon based on provider name/type
 */
function getProviderIcon(name: string): string {
  const lowerName = name.toLowerCase();
  if (lowerName.includes('openai') || lowerName.includes('gpt')) return 'cloud_queue';
  if (lowerName.includes('alibaba') || lowerName.includes('qwen')) return 'database';
  if (lowerName.includes('tencent') || lowerName.includes('hunyuan')) return 'memory';
  if (lowerName.includes('anthropic') || lowerName.includes('claude')) return 'psychology';
  if (lowerName.includes('google') || lowerName.includes('gemini')) return 'search';
  if (lowerName.includes('openrouter')) return 'route';
  return 'dns'; // Default icon
}

/**
 * Generate mock telemetry data for display
 */
function getMockTelemetry(): { latency: string; throughput: string } {
  const latency = Math.floor(Math.random() * 150 + 20);
  const throughput = Math.floor(Math.random() * 10 + 1);
  return {
    latency: `${latency.toFixed(2)} MS`,
    throughput: `${throughput.toFixed(1)} GB/S`
  };
}

// Providers list page
app.get("/", async (c) => {
  const config = await loadConfig();
  const providers = await listProviders();
  const activeProvider = config.activeProvider;

  // Get provider stats from SQLite for top models
  const providerStatsFromDb = getProviderStats();

  const mainContent = raw(`
    <!-- Page Header -->
    <div class="flex justify-between items-end mb-10">
      <div>
        <h1 class="text-4xl md:text-6xl font-black tracking-tighter uppercase leading-none">PROVIDER REGISTRY</h1>
        <p class="text-outline text-xs mt-2 font-mono">ACTIVE_NODES: ${providers.length.toString().padStart(2, '0')} // STATUS: OPERATIONAL</p>
      </div>
      <button
        class="bg-primary text-on-primary font-bold px-6 py-3 text-xs tracking-widest uppercase hover:bg-on-surface-variant transition-colors flicker-on-click"
        onclick="showAddModal()"
      >
        INITIALIZE NEW PROVIDER
      </button>
    </div>

    <!-- Provider Matrix Grid -->
    <div class="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
      ${providers.map((p, index) => {
        const isActive = p.name === activeProvider;
        const telemetry = getMockTelemetry();
        const icon = getProviderIcon(p.name);
        const uplinkName = `UPLINK_${['ALPHA', 'BETA', 'GAMMA', 'DELTA', 'EPSILON'][index % 5]}`;

        // Get top 3 successful models for this provider
        const stats = providerStatsFromDb.get(p.name.toUpperCase());
        const topModels: { name: string; count: number }[] = [];
        if (stats?.models) {
          const sortedModels = Array.from(stats.models.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
          for (const [name, count] of sortedModels) {
            topModels.push({ name, count });
          }
        }
        const requestCount = stats?.requestCount || 0;

        if (isActive) {
          // Active provider card - border-2 border-primary with ACTIVE_LINK header
          // Chip style for model tags (clickable to copy) - visible on surface-container
          const chipClass = "bg-primary/10 border border-primary/30 text-primary px-2 py-1 rounded text-xs font-mono cursor-pointer hover:bg-primary/20 transition-colors";
          const modelsHtml = topModels.length > 0
            ? topModels.map(m => raw(`<span class="${chipClass}" onclick="copyModel('${m.name}')" title="Click to copy">${m.name}</span>`)).join("")
            : "";

          return raw(`
            <!-- Active Provider: ${p.name} -->
            <div class="border-2 border-primary bg-surface-container flex flex-col relative overflow-hidden">
              <div class="bg-primary px-3 py-1 flex justify-between items-center">
                <span class="text-on-primary text-[10px] font-black tracking-widest uppercase">ACTIVE_LINK</span>
                <span class="material-symbols-outlined text-on-primary text-sm" style="font-variation-settings: 'FILL' 1;">bolt</span>
              </div>
              <div class="p-6">
                <div class="flex justify-between items-start mb-6">
                  <div>
                    <h3 class="text-2xl font-black uppercase tracking-tight">${p.name}</h3>
                    <p class="text-[10px] text-outline uppercase tracking-wider">${uplinkName} // TYPE: ${p.type.toUpperCase()}</p>
                  </div>
                  <div class="w-12 h-12 border border-primary flex items-center justify-center">
                    <span class="material-symbols-outlined text-primary text-3xl">${icon}</span>
                  </div>
                </div>
                <div class="space-y-3 mb-4">
                  <div class="flex justify-between text-[10px] uppercase tracking-wider border-b border-outline-variant pb-1">
                    <span class="text-outline">BASE_URL</span>
                    <span class="text-primary font-bold truncate max-w-[200px]">${p.baseUrl}</span>
                  </div>
                  <div class="flex justify-between text-[10px] uppercase tracking-wider border-b border-outline-variant pb-1">
                    <span class="text-outline">LATENCY_MS</span>
                    <span class="text-primary font-bold status-glow">${telemetry.latency}</span>
                  </div>
                  <div class="flex justify-between text-[10px] uppercase tracking-wider border-b border-outline-variant pb-1">
                    <span class="text-outline">THROUGHPUT</span>
                    <span class="text-primary font-bold">${telemetry.throughput}</span>
                  </div>
                </div>
                <!-- Top 3 Models -->
                <div class="mb-4">
                  <div class="flex justify-between items-center mb-2">
                    <span class="text-[10px] text-outline uppercase tracking-wider">TOP_MODELS</span>
                    <span class="text-[10px] text-outline/60 font-mono">${requestCount} SUCCESS</span>
                  </div>
                  <div class="flex flex-wrap gap-2 min-h-[28px]">
                    ${raw(modelsHtml)}
                  </div>
                </div>
                <div class="flex gap-2">
                  <button
                    class="flex-1 border border-primary py-2 text-[10px] font-bold tracking-widest uppercase hover:bg-primary hover:text-on-primary transition-all duration-75"
                    onclick="showEditModal('${p.name}')"
                  >
                    MODIFY
                  </button>
                  <button
                    class="flex-1 border border-outline-variant text-outline py-2 text-[10px] font-bold tracking-widest uppercase hover:bg-error hover:text-on-error hover:border-error transition-all duration-75"
                    onclick="confirmDelete('${p.name}', true)"
                  >
                    PURGE
                  </button>
                </div>
              </div>
            </div>
          `);
        } else {
          // Standby provider card - border outline-variant with STANDBY_MODE header
          // Chip style for model tags (standby version - clickable to copy)
          const chipClass = "bg-surface-container-high border border-outline-variant/50 text-outline/80 px-2 py-1 rounded text-xs font-mono cursor-pointer hover:bg-surface-container-highest transition-colors";
          const modelsHtml = topModels.length > 0
            ? topModels.map(m => raw(`<span class="${chipClass}" onclick="copyModel('${m.name}')" title="Click to copy">${m.name}</span>`)).join("")
            : "";

          return raw(`
            <!-- Provider: ${p.name} -->
            <div class="border border-outline-variant bg-surface-container-low flex flex-col hover:border-outline transition-colors duration-100">
              <div class="bg-surface-container-high px-3 py-1 flex justify-between items-center">
                <span class="text-outline text-[10px] font-black tracking-widest uppercase">STANDBY_MODE</span>
                <span class="material-symbols-outlined text-outline text-sm">pause</span>
              </div>
              <div class="p-6">
                <div class="flex justify-between items-start mb-6">
                  <div>
                    <h3 class="text-2xl font-black uppercase tracking-tight text-on-surface">${p.name}</h3>
                    <p class="text-[10px] text-outline uppercase tracking-wider">${uplinkName} // TYPE: ${p.type.toUpperCase()}</p>
                  </div>
                  <div class="w-12 h-12 border border-outline-variant flex items-center justify-center">
                    <span class="material-symbols-outlined text-outline text-3xl">${icon}</span>
                  </div>
                </div>
                <div class="space-y-3 mb-4">
                  <div class="flex justify-between text-[10px] uppercase tracking-wider border-b border-outline-variant pb-1">
                    <span class="text-outline">BASE_URL</span>
                    <span class="text-on-surface truncate max-w-[200px]">${p.baseUrl}</span>
                  </div>
                  <div class="flex justify-between text-[10px] uppercase tracking-wider border-b border-outline-variant pb-1">
                    <span class="text-outline">LATENCY_MS</span>
                    <span class="text-on-surface">${telemetry.latency}</span>
                  </div>
                  <div class="flex justify-between text-[10px] uppercase tracking-wider border-b border-outline-variant pb-1">
                    <span class="text-outline">THROUGHPUT</span>
                    <span class="text-on-surface">${telemetry.throughput}</span>
                  </div>
                </div>
                <!-- Top 3 Models -->
                <div class="mb-4">
                  <div class="flex justify-between items-center mb-2">
                    <span class="text-[10px] text-outline uppercase tracking-wider">TOP_MODELS</span>
                    <span class="text-[10px] text-outline/60 font-mono">${requestCount} SUCCESS</span>
                  </div>
                  <div class="flex flex-wrap gap-2 min-h-[28px]">
                    ${raw(modelsHtml)}
                  </div>
                </div>
                <div class="flex gap-2">
                  <button
                    class="flex-1 border border-outline-variant py-2 text-[10px] font-bold tracking-widest uppercase hover:border-primary hover:text-primary transition-all duration-75"
                    onclick="activate('${p.name}')"
                  >
                    ACTIVATE
                  </button>
                  <button
                    class="flex-1 border border-outline-variant py-2 text-[10px] font-bold tracking-widest uppercase hover:border-primary hover:text-primary transition-all duration-75"
                    onclick="showEditModal('${p.name}')"
                  >
                    MODIFY
                  </button>
                  <button
                    class="flex-1 border border-outline-variant text-outline py-2 text-[10px] font-bold tracking-widest uppercase hover:bg-error hover:text-on-error hover:border-error transition-all duration-75"
                    onclick="confirmDelete('${p.name}', false)"
                  >
                    PURGE
                  </button>
                </div>
              </div>
            </div>
          `);
        }
      }).join("")}

      <!-- Empty Shell for New Provider -->
      <div
        class="border border-outline-variant border-dashed bg-transparent flex flex-col items-center justify-center p-12 min-h-[300px] hover:border-primary hover:bg-surface-container-lowest transition-all group cursor-pointer"
        onclick="showAddModal()"
      >
        <span class="material-symbols-outlined text-outline group-hover:text-primary text-4xl mb-4">add_box</span>
        <span class="text-outline group-hover:text-primary text-[10px] font-black tracking-widest uppercase">INITIALIZE_VACANT_SLOT</span>
      </div>
    </div>

    <!-- Telemetry Logs -->
    <div class="mt-12 border-t border-outline-variant pt-8">
      <div class="flex items-center gap-2 mb-4">
        <div class="w-2 h-2 bg-primary"></div>
        <h4 class="text-xs font-bold tracking-widest uppercase">PROVIDER_CONNECTION_TELEMETRY</h4>
      </div>
      <div class="bg-surface-container-lowest border border-outline-variant p-4 font-mono text-[9px] text-outline-variant leading-relaxed overflow-x-auto">
        ${generateTelemetryLogs(activeProvider, providers)}
      </div>
    </div>

    <!-- Add/Edit Modal -->
    <div id="modal" class="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[1000] hidden">
      <div class="bg-surface-container border border-outline-variant p-6 max-w-lg w-full mx-4">
        <div class="flex justify-between items-center mb-6">
          <h3 class="text-lg font-black tracking-widest uppercase" id="modal-title">INITIALIZE_PROVIDER</h3>
          <button
            class="text-outline hover:text-primary transition-colors"
            onclick="hideModal()"
          >
            <span class="material-symbols-outlined">close</span>
          </button>
        </div>

        <form id="provider-form" onsubmit="saveProvider(event)">
          <input type="hidden" id="edit-name" value="">

          <div class="space-y-4">
            <div>
              <label class="text-[10px] text-outline tracking-widest uppercase block mb-2">PROVIDER_NAME</label>
              <input
                type="text"
                class="w-full bg-surface-container-lowest border border-outline-variant p-3 text-sm text-primary focus:border-primary focus:outline-none uppercase tracking-wide"
                id="input-name"
                placeholder="e.g., OPENROUTER"
                required
              >
            </div>

            <div>
              <label class="text-[10px] text-outline tracking-widest uppercase block mb-2">PROVIDER_TYPE</label>
              <select
                class="w-full bg-surface-container-lowest border border-outline-variant p-3 text-sm text-primary focus:border-primary focus:outline-none uppercase tracking-wide"
                id="input-type"
              >
                <option value="openai-compatible">OPENAI_COMPATIBLE</option>
                <option value="anthropic">ANTHROPIC_NATIVE</option>
              </select>
            </div>

            <div>
              <div class="flex justify-between items-center mb-2">
                <label class="text-[10px] text-outline tracking-widest uppercase">BASE_URL_ENDPOINT</label>
                <button
                  type="button"
                  class="text-[10px] text-outline hover:text-primary transition-colors flex items-center gap-1"
                  onclick="copyBaseUrl()"
                  title="Copy base URL"
                >
                  <span class="material-symbols-outlined text-xs">content_copy</span>
                  <span>copy</span>
                </button>
              </div>
              <input
                type="text"
                class="w-full bg-surface-container-lowest border border-outline-variant p-3 text-sm text-primary focus:border-primary focus:outline-none"
                id="input-url"
                placeholder="https://openrouter.ai/api/v1"
                required
              >
            </div>

            <div>
              <div class="flex justify-between items-center mb-2">
                <label class="text-[10px] text-outline tracking-widest uppercase">API_KEY_SECRET</label>
                <button
                  type="button"
                  id="copy-key-btn"
                  class="text-[10px] text-outline hover:text-primary transition-colors flex items-center gap-1 hidden"
                  onclick="copyApiKey()"
                  title="Copy current key"
                >
                  <span class="material-symbols-outlined text-xs">content_copy</span>
                  <span>copy</span>
                </button>
              </div>
              <input
                type="password"
                class="w-full bg-surface-container-lowest border border-outline-variant p-3 text-sm text-primary focus:border-primary focus:outline-none font-mono"
                id="input-key"
                placeholder="ENTER_API_KEY"
              >
              <input type="hidden" id="stored-key" value="">
            </div>
          </div>

          <div class="flex gap-4 mt-8">
            <button
              type="button"
              class="flex-1 border border-outline-variant py-3 text-[10px] font-bold tracking-widest uppercase text-outline hover:border-primary hover:text-primary transition-all"
              onclick="hideModal()"
            >
              CANCEL
            </button>
            <button
              type="submit"
              class="flex-1 bg-primary text-on-primary py-3 text-[10px] font-bold tracking-widest uppercase hover:bg-on-surface-variant transition-colors"
            >
              COMMIT
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <div id="delete-modal" class="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center z-[1000] hidden">
      <div class="bg-surface-container border border-outline-variant p-6 max-w-lg w-full mx-4">
        <div class="flex items-center gap-3 mb-6">
          <span class="material-symbols-outlined text-error text-2xl">warning</span>
          <h3 class="text-lg font-black tracking-widest uppercase">PURGE_PROVIDER</h3>
        </div>

        <p class="text-sm text-on-surface mb-2" id="delete-message"></p>
        <p class="text-[10px] text-outline tracking-wider uppercase" id="delete-warning"></p>

        <div id="delete-select-new" class="hidden mt-6">
          <label class="text-[10px] text-outline tracking-widest uppercase block mb-2">SELECT_NEW_ACTIVE_LINK:</label>
          <select
            class="w-full bg-surface-container-lowest border border-outline-variant p-3 text-sm text-primary focus:border-primary focus:outline-none uppercase tracking-wide"
            id="delete-new-active"
          ></select>
        </div>

        <div class="flex gap-4 mt-8">
          <button
            class="flex-1 border border-outline-variant py-3 text-[10px] font-bold tracking-widest uppercase text-outline hover:border-primary hover:text-primary transition-all"
            onclick="hideDeleteModal()"
          >
            CANCEL
          </button>
          <button
            id="delete-confirm-btn"
            class="flex-1 bg-error text-on-error py-3 text-[10px] font-bold tracking-widest uppercase hover:bg-error-container transition-colors"
            onclick="doDelete()"
          >
            PURGE
          </button>
        </div>
      </div>
    </div>

    <!-- Toast Notification -->
    <div id="toast" class="fixed bottom-12 right-8 bg-surface-container border border-primary px-6 py-3 text-[10px] font-bold tracking-widest uppercase text-primary hidden z-[1001]"></div>

    <script>
      let deleteTarget = '';

      function showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = 'fixed bottom-12 right-8 bg-surface-container border px-6 py-3 text-[10px] font-bold tracking-widest uppercase hidden z-[1001]';
        if (type === 'success') {
          toast.classList.add('border-primary', 'text-primary');
        } else {
          toast.classList.add('border-error', 'text-error');
        }
        toast.classList.remove('hidden');
        setTimeout(() => toast.classList.add('hidden'), 3000);
      }

      // Copy model name to clipboard
      function copyModel(modelName) {
        navigator.clipboard.writeText(modelName).then(() => {
          showToast('COPIED: ' + modelName);
        }).catch(() => {
          // Fallback for older browsers
          const textarea = document.createElement('textarea');
          textarea.value = modelName;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          textarea.remove();
          showToast('COPIED: ' + modelName);
        });
      }

      function showAddModal() {
        document.getElementById('modal-title').textContent = 'add provider';
        document.getElementById('edit-name').value = '';
        document.getElementById('input-name').value = '';
        document.getElementById('input-name').disabled = false;
        document.getElementById('input-type').value = 'openai-compatible';
        document.getElementById('input-url').value = '';
        document.getElementById('input-key').value = '';
        document.getElementById('input-key').placeholder = 'ENTER_API_KEY';
        document.getElementById('input-key').required = true;
        document.getElementById('stored-key').value = '';
        document.getElementById('copy-key-btn').classList.add('hidden');
        document.getElementById('modal').classList.remove('hidden');
      }

      async function showEditModal(name) {
        document.getElementById('modal-title').textContent = 'modify provider: ' + name;
        document.getElementById('edit-name').value = name;
        document.getElementById('input-name').value = name;
        document.getElementById('input-name').disabled = false;

        const provider = await fetch('/api/providers/' + name).then(r => r.json());
        document.getElementById('input-type').value = provider.type;
        document.getElementById('input-url').value = provider.baseUrl;

        // Show masked key as placeholder, store full key for copying
        const keyInput = document.getElementById('input-key');
        const storedKey = document.getElementById('stored-key');
        const copyBtn = document.getElementById('copy-key-btn');

        keyInput.value = '';
        storedKey.value = provider.apiKey || '';

        if (provider.hasApiKey) {
          keyInput.placeholder = 'Current: ' + provider.apiKeyMasked + ' (leave empty to keep)';
          copyBtn.classList.remove('hidden');
        } else {
          keyInput.placeholder = 'No key set (enter to add)';
          copyBtn.classList.add('hidden');
        }
        keyInput.required = false;

        document.getElementById('modal').classList.remove('hidden');
      }

      function copyApiKey() {
        const storedKey = document.getElementById('stored-key').value;
        if (!storedKey) {
          showToast('NO_KEY_TO_COPY', 'error');
          return;
        }
        navigator.clipboard.writeText(storedKey).then(() => {
          showToast('KEY_COPIED');
        }).catch(() => {
          // Fallback
          const textarea = document.createElement('textarea');
          textarea.value = storedKey;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          textarea.remove();
          showToast('KEY_COPIED');
        });
      }

      function copyBaseUrl() {
        const url = document.getElementById('input-url').value;
        if (!url) {
          showToast('NO_URL_TO_COPY', 'error');
          return;
        }
        navigator.clipboard.writeText(url).then(() => {
          showToast('URL_COPIED');
        }).catch(() => {
          // Fallback
          const textarea = document.createElement('textarea');
          textarea.value = url;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          textarea.remove();
          showToast('URL_COPIED');
        });
      }

      function hideModal() {
        document.getElementById('modal').classList.add('hidden');
      }

      async function saveProvider(e) {
        e.preventDefault();
        const editName = document.getElementById('edit-name').value;
        const name = document.getElementById('input-name').value;
        const type = document.getElementById('input-type').value;
        const url = document.getElementById('input-url').value;
        const key = document.getElementById('input-key').value;

        const body = { name, type, baseUrl: url };
        if (key) body.apiKey = key;

        try {
          if (editName) {
            // Update existing
            await fetch('/api/providers/' + editName, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
            showToast('PROVIDER_UPDATED');
          } else {
            // Create new
            await fetch('/api/providers', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(body)
            });
            showToast('PROVIDER_INITIALIZED');
          }
          hideModal();
          location.reload();
        } catch (err) {
          showToast('ERROR: ' + err.message, 'error');
        }
      }

      async function activate(name) {
        await fetch('/api/providers/' + name + '/activate', { method: 'POST' });
        showToast('LINK_ACTIVATED: ' + name.toUpperCase());
        location.reload();
      }

      function confirmDelete(name, isActive) {
        deleteTarget = name;
        const providers = ${JSON.stringify(providers.map(p => p.name))};
        const otherProfiles = providers.filter(p => p !== name);

        const deleteConfirmBtn = document.getElementById('delete-confirm-btn');
        const deleteSelectNew = document.getElementById('delete-select-new');

        if (isActive && otherProfiles.length === 0) {
          document.getElementById('delete-message').textContent = 'CANNOT PURGE "' + name.toUpperCase() + '"';
          document.getElementById('delete-warning').textContent = 'THIS IS THE ONLY PROVIDER. INITIALIZE ANOTHER PROVIDER FIRST.';
          deleteSelectNew.classList.add('hidden');
          deleteConfirmBtn.classList.add('hidden');
        } else if (isActive) {
          document.getElementById('delete-message').textContent = 'PURGE "' + name.toUpperCase() + '"?';
          document.getElementById('delete-warning').textContent = 'THIS IS THE ACTIVE LINK. SELECT NEW ACTIVE LINK BEFORE PURGE.';
          deleteSelectNew.classList.remove('hidden');
          document.getElementById('delete-new-active').innerHTML = otherProfiles.map(p => '<option value="' + p + '">' + p.toUpperCase() + '</option>').join('');
          deleteConfirmBtn.classList.remove('hidden');
        } else {
          document.getElementById('delete-message').textContent = 'PURGE "' + name.toUpperCase() + '"?';
          document.getElementById('delete-warning').textContent = 'THIS ACTION CANNOT BE UNDONE.';
          deleteSelectNew.classList.add('hidden');
          deleteConfirmBtn.classList.remove('hidden');
        }

        document.getElementById('delete-modal').classList.remove('hidden');
      }

      function hideDeleteModal() {
        document.getElementById('delete-modal').classList.add('hidden');
      }

      async function doDelete() {
        const isActive = ${JSON.stringify(activeProvider)};
        const newActive = document.getElementById('delete-new-active')?.value;

        // If deleting active, first switch to new active
        if (isActive === deleteTarget && newActive) {
          await fetch('/api/providers/' + newActive + '/activate', { method: 'POST' });
        }

        await fetch('/api/providers/' + deleteTarget, { method: 'DELETE' });
        showToast('PROVIDER_PURGED');
        hideDeleteModal();
        location.reload();
      }
    </script>
  `);

  // Build the complete HTML page using shared layout components
  return c.html(html`
    <!DOCTYPE html>
    <html class="dark" lang="en">
    <head>
      <meta charset="utf-8"/>
      <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
      <title>GINDEV // PROVIDER_REGISTRY</title>
      ${getLayoutHeadLinks()}
      <script>
        ${getTailwindConfig()}
      </script>
      <style>
        ${getLayoutStyles()}
      </style>
    </head>
    <body class="font-body text-on-surface select-none">
      ${getDigitalGrainOverlay()}
      ${getHeader("providers")}
      ${getSidebar("providers")}
      <!-- Main Content -->
      <main class="ml-64 mt-12 mb-8 p-8 min-h-screen">
        ${mainContent}
      </main>
      ${getFooter()}
    </body>
    </html>
  `);
});

export default app;