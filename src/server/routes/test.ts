import { Hono } from "hono";
import { html, raw } from "hono/html";
import {
  loadConfig,
  listProviders,
  getActiveProvider,
} from "../../config/index";

const app = new Hono();

// Base styles - Modern dark theme (Style Guide)
const baseStyles = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: radial-gradient(ellipse at top, #18181b 0%, #0a0a0b 50%);
    color: #e4e4e7;
    min-height: 100vh;
    line-height: 1.5;
  }
  .container { max-width: 1200px; margin: 0 auto; padding: 20px; }

  /* Navigation */
  .nav {
    display: flex;
    gap: 8px;
    padding: 16px 20px;
    background: rgba(0,0,0,0.4);
    border-bottom: 1px solid rgba(255,255,255,0.08);
    margin-bottom: 20px;
  }
  .nav-link {
    padding: 10px 20px;
    background: transparent;
    border-radius: 8px;
    color: #a1a1aa;
    text-decoration: none;
    font-weight: 500;
    font-size: 14px;
    transition: all 150ms ease;
  }
  .nav-link:hover { background: rgba(255,255,255,0.05); color: #e4e4e7; }
  .nav-link.active { background: #4f46e5; color: #fff; }

  /* Cards */
  .card {
    background: #111113;
    border-radius: 12px;
    padding: 24px;
    margin-bottom: 20px;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .card-title {
    font-size: 20px;
    font-weight: 600;
    margin-bottom: 20px;
    color: #e4e4e7;
    display: flex;
    align-items: center;
    gap: 10px;
    line-height: 1.2;
  }

  /* Forms */
  .form-group { margin-bottom: 16px; }
  .form-label { display: block; margin-bottom: 6px; font-weight: 500; color: #a1a1aa; font-size: 14px; }
  .form-input {
    width: 100%;
    padding: 10px 14px;
    background: #18181b;
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    color: #e4e4e7;
    font-size: 14px;
    transition: all 150ms ease;
  }
  .form-input:focus { outline: none; border-color: #4f46e5; box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1); }
  .form-row { display: flex; gap: 16px; }
  .form-row .form-group { flex: 1; }
  .form-input::placeholder { color: #71717a; }

  textarea.form-input { min-height: 100px; resize: vertical; font-family: inherit; }
  select.form-input { cursor: pointer; }

  /* Buttons */
  .btn {
    padding: 10px 20px;
    border: none;
    border-radius: 8px;
    font-size: 14px;
    font-weight: 500;
    cursor: pointer;
    transition: all 150ms ease;
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .btn-primary { background: #4f46e5; color: #fff; }
  .btn-primary:hover { background: #4338ca; box-shadow: 0 0 20px rgba(79, 70, 229, 0.3); }
  .btn-success { background: #22c55e; color: #0a0a0b; }
  .btn-success:hover { background: #16a34a; }
  .btn-ghost { background: transparent; color: #a1a1aa; }
  .btn-ghost:hover { background: rgba(255,255,255,0.05); color: #e4e4e7; }
  .btn-sm { padding: 8px 16px; font-size: 12px; }

  /* Tabs */
  .tabs { display: flex; gap: 8px; margin-bottom: 16px; }
  .tab {
    padding: 8px 16px;
    background: transparent;
    border-radius: 6px;
    cursor: pointer;
    font-size: 14px;
    color: #a1a1aa;
    transition: all 150ms ease;
  }
  .tab:hover { background: rgba(255,255,255,0.05); color: #e4e4e7; }
  .tab.active { background: #4f46e5; color: #fff; }

  /* Response area */
  .response-area {
    background: #0a0a0b;
    border-radius: 8px;
    padding: 16px;
    font-family: 'SF Mono', Monaco, 'Courier New', monospace;
    font-size: 13px;
    white-space: pre-wrap;
    word-break: break-word;
    max-height: 400px;
    overflow-y: auto;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .response-tabs { display: flex; gap: 8px; margin-bottom: 8px; }

  /* Tool section */
  .tool-card {
    background: #18181b;
    border-radius: 8px;
    padding: 16px;
    margin-bottom: 12px;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .tool-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  .tool-name { font-weight: 600; color: #e4e4e7; }

  /* Predefined tools */
  .predefined-tools {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 16px;
  }
  .predefined-btn {
    padding: 6px 12px;
    background: rgba(79, 102, 241, 0.15);
    border: 1px solid rgba(79, 102, 241, 0.3);
    border-radius: 6px;
    color: #4f46e5;
    cursor: pointer;
    font-size: 13px;
    transition: all 150ms ease;
  }
  .predefined-btn:hover { background: rgba(79, 102, 241, 0.25); }

  /* Saved configs */
  .saved-configs {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 20px;
  }
  .saved-btn {
    padding: 8px 16px;
    background: #18181b;
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 8px;
    color: #a1a1aa;
    cursor: pointer;
    font-size: 14px;
    transition: all 150ms ease;
  }
  .saved-btn:hover { background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.12); color: #e4e4e7; }

  /* Code block */
  code { background: #18181b; padding: 2px 6px; border-radius: 4px; color: #e4e4e7; }
  pre {
    background: #0a0a0b;
    padding: 16px;
    border-radius: 8px;
    overflow-x: auto;
    font-family: 'SF Mono', Monaco, 'Courier New', monospace;
    font-size: 13px;
    border: 1px solid rgba(255,255,255,0.08);
  }

  /* Stats row */
  .stats-row {
    display: flex;
    gap: 16px;
    padding: 12px;
    background: #18181b;
    border-radius: 6px;
    margin-top: 12px;
    border: 1px solid rgba(255,255,255,0.08);
  }
  .stat-item { font-size: 14px; color: #a1a1aa; }
  .stat-value { font-weight: 600; color: #22c55e; }

  /* Accordion */
  .accordion-header {
    padding: 12px 16px;
    background: #18181b;
    border-radius: 8px;
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
    border: 1px solid rgba(255,255,255,0.08);
    color: #a1a1aa;
    transition: all 150ms ease;
  }
  .accordion-header:hover { background: rgba(255,255,255,0.05); color: #e4e4e7; }
  .accordion-content { display: none; padding: 16px; background: #111113; border-radius: 8px; border: 1px solid rgba(255,255,255,0.08); }
  .accordion-content.open { display: block; }

  /* Responsive */
  @media (max-width: 640px) {
    .container { padding: 16px; }
  }
`;

// Navigation component
function getNav(active: string) {
  const links = [
    { path: "/", label: "Dashboard", icon: "📊" },
    { path: "/providers", label: "Providers", icon: "🔌" },
    { path: "/test", label: "Test API", icon: "🧪" },
    { path: "/logs", label: "Logs", icon: "🔍" },
  ];

  return raw(links.map(l => `
    <a href="${l.path}" class="nav-link ${l.label === active ? 'active' : ''}">
      ${l.icon} ${l.label}
    </a>
  `).join(''));
}

// Test API page
app.get("/", async (c) => {
  const config = await loadConfig();
  const provider = await getActiveProvider();
  const providers = await listProviders();

  return c.html(html`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>GINDEV Test API</title>
      <style>${baseStyles}</style>
    </head>
    <body>
      <nav class="nav">${getNav("Test API")}</nav>

      <div class="container">
        ${!provider ? html`
          <div class="card">
            <div class="card-title">⚠️ No Active Provider</div>
            <p style="color: #71717a;">Select an active provider in <a href="/providers" style="color: #4f46e5;">Providers</a> to test the API.</p>
          </div>
        ` : html`
          <!-- Saved Configs -->
          <div class="card">
            <div class="card-title">
              📁 Saved Test Configs
              <button class="btn btn-ghost btn-sm" onclick="saveCurrentConfig()">Save Current</button>
            </div>
            <div class="saved-configs" id="saved-configs">
              <button class="saved-btn" onclick="loadConfig('basic')">📝 Basic Chat</button>
              <button class="saved-btn" onclick="loadConfig('tool')">🔧 Tool Example</button>
              <button class="saved-btn" onclick="loadConfig('stream')">🌊 Streaming Test</button>
            </div>
          </div>

          <!-- Test Configuration -->
          <div class="card">
            <div class="card-title">🧪 Test Configuration</div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Model</label>
                <input type="text" class="form-input" id="model" value="claude-sonnet-4-20250514" placeholder="Model name">
              </div>
              <div class="form-group">
                <label class="form-label">Endpoint</label>
                <select class="form-input" id="endpoint">
                  <option value="anthropic">Anthropic Format</option>
                  <option value="openai">OpenAI Format</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Stream</label>
                <select class="form-input" id="stream">
                  <option value="false">No</option>
                  <option value="true">Yes</option>
                </select>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Max Tokens</label>
                <input type="number" class="form-input" id="max-tokens" value="1024">
              </div>
              <div class="form-group">
                <label class="form-label">Temperature</label>
                <input type="number" class="form-input" id="temperature" value="0.7" step="0.1" min="0" max="2">
              </div>
            </div>

            <!-- System Prompt -->
            <div class="accordion-header" onclick="toggleAccordion('system')">
              <span>💬 System Prompt (optional)</span>
              <span id="system-arrow">▼</span>
            </div>
            <div class="accordion-content" id="system-content">
              <textarea class="form-input" id="system" placeholder="You are a helpful assistant..."></textarea>
            </div>

            <!-- Messages -->
            <div class="form-group" style="margin-top: 16px;">
              <label class="form-label">User Message</label>
              <textarea class="form-input" id="message" placeholder="Hello, how are you?">Hello, what can you help me with?</textarea>
            </div>
          </div>

          <!-- Tools Section -->
          <div class="card">
            <div class="card-title">
              🔧 Tool Definitions
              <button class="btn btn-ghost btn-sm" onclick="addTool()">+ Add Tool</button>
            </div>

            <!-- Predefined Tools -->
            <div class="predefined-tools">
              <button class="predefined-btn" onclick="addPredefinedTool('weather')">🌤️ Get Weather</button>
              <button class="predefined-btn" onclick="addPredefinedTool('search')">🔍 Web Search</button>
              <button class="predefined-btn" onclick="addPredefinedTool('calc')">🔢 Calculator</button>
            </div>

            <div id="tools-container"></div>
          </div>

          <!-- Actions -->
          <div class="card">
            <div class="card-title">⚡ Actions</div>
            <div style="display: flex; gap: 12px; flex-wrap: wrap;">
              <button class="btn btn-primary" onclick="sendRequest()">🚀 Send Request</button>
              <button class="btn btn-ghost" onclick="generateCurl()">📋 Copy as cURL</button>
              <button class="btn btn-ghost" onclick="clearResponse()">🗑️ Clear Response</button>
            </div>
          </div>

          <!-- Response -->
          <div class="card">
            <div class="card-title">📊 Response</div>

            <div class="response-tabs">
              <span class="tab active" onclick="showResponseTab('formatted')">Formatted</span>
              <span class="tab" onclick="showResponseTab('raw')">Raw JSON</span>
              <span class="tab" onclick="showResponseTab('curl')">cURL</span>
            </div>

            <div class="response-area" id="response-formatted">
              <span style="color: #71717a;">Waiting for response...</span>
            </div>
            <div class="response-area" id="response-raw" style="display: none;"></div>
            <div class="response-area" id="response-curl" style="display: none;"></div>

            <div class="stats-row" id="stats-row" style="display: none;">
              <div class="stat-item">Latency: <span class="stat-value" id="stat-latency">-</span></div>
              <div class="stat-item">Tokens In: <span class="stat-value" id="stat-input">-</span></div>
              <div class="stat-item">Tokens Out: <span class="stat-value" id="stat-output">-</span></div>
            </div>
          </div>
        `}
      </div>

      <script>
        let tools = [];
        let currentResponse = null;

        // Predefined tool templates
        const predefinedTools = {
          weather: {
            name: 'get_weather',
            description: 'Get the current weather in a given location',
            parameters: {
              type: 'object',
              properties: {
                location: { type: 'string', description: 'City and state, e.g. San Francisco, CA' }
              },
              required: ['location']
            }
          },
          search: {
            name: 'web_search',
            description: 'Search the web for information',
            parameters: {
              type: 'object',
              properties: {
                query: { type: 'string', description: 'Search query' }
              },
              required: ['query']
            }
          },
          calc: {
            name: 'calculate',
            description: 'Perform mathematical calculations',
            parameters: {
              type: 'object',
              properties: {
                expression: { type: 'string', description: 'Mathematical expression to evaluate' }
              },
              required: ['expression']
            }
          }
        };

        // Saved configs
        const savedConfigs = {
          basic: { model: 'claude-sonnet-4-20250514', message: 'Hello, what can you help me with?', stream: false, tools: [] },
          tool: { model: 'claude-sonnet-4-20250514', message: 'What\'s the weather in San Francisco?', stream: false, tools: [predefinedTools.weather] },
          stream: { model: 'claude-sonnet-4-20250514', message: 'Tell me a short story about a robot learning to paint', stream: true, tools: [] }
        };

        function toggleAccordion(id) {
          const content = document.getElementById(id + '-content');
          const arrow = document.getElementById(id + '-arrow');
          content.classList.toggle('open');
          arrow.textContent = content.classList.contains('open') ? '▲' : '▼';
        }

        function addPredefinedTool(type) {
          const tool = predefinedTools[type];
          if (!tools.find(t => t.name === tool.name)) {
            tools.push(tool);
            renderTools();
          }
        }

        function addTool() {
          tools.push({
            name: 'custom_tool',
            description: 'Custom tool description',
            parameters: { type: 'object', properties: {}, required: [] }
          });
          renderTools();
        }

        function removeTool(index) {
          tools.splice(index, 1);
          renderTools();
        }

        function renderTools() {
          const container = document.getElementById('tools-container');
          if (tools.length === 0) {
            container.innerHTML = '<p style="color: #71717a;">No tools defined. Add predefined tools or create custom ones.</p>';
            return;
          }

          container.innerHTML = tools.map((tool, i) => \`
            <div class="tool-card">
              <div class="tool-header">
                <span class="tool-name">🔧 \${tool.name}</span>
                <button class="btn btn-danger btn-sm" onclick="removeTool(\${i})">Remove</button>
              </div>
              <div class="form-group">
                <label class="form-label">Description</label>
                <input type="text" class="form-input" value="\${tool.description}" onchange="tools[\${i}].description = this.value">
              </div>
              <div class="form-group">
                <label class="form-label">Parameters (JSON Schema)</label>
                <textarea class="form-input" style="min-height: 80px;" onchange="tools[\${i}].parameters = JSON.parse(this.value)">\${JSON.stringify(tool.parameters, null, 2)}</textarea>
              </div>
            </div>
          \`).join('');
        }

        function loadConfig(name) {
          const cfg = savedConfigs[name];
          if (!cfg) return;

          document.getElementById('model').value = cfg.model;
          document.getElementById('message').value = cfg.message;
          document.getElementById('stream').value = cfg.stream ? 'true' : 'false';
          tools = cfg.tools.slice();
          renderTools();
        }

        function saveCurrentConfig() {
          const name = prompt('Enter config name:');
          if (!name) return;

          savedConfigs[name] = {
            model: document.getElementById('model').value,
            message: document.getElementById('message').value,
            stream: document.getElementById('stream').value === 'true',
            tools: tools.slice()
          };

          const container = document.getElementById('saved-configs');
          const btn = document.createElement('button');
          btn.className = 'saved-btn';
          btn.textContent = '📝 ' + name;
          btn.onclick = () => loadConfig(name);
          container.appendChild(btn);
        }

        function showResponseTab(tab) {
          document.querySelectorAll('.response-tabs .tab').forEach(t => t.classList.remove('active'));
          document.querySelector('.response-tabs .tab:nth-child(' + (tab === 'formatted' ? 1 : tab === 'raw' ? 2 : 3) + ')').classList.add('active');
          document.getElementById('response-formatted').style.display = tab === 'formatted' ? 'block' : 'none';
          document.getElementById('response-raw').style.display = tab === 'raw' ? 'block' : 'none';
          document.getElementById('response-curl').style.display = tab === 'curl' ? 'block' : 'none';
        }

        function formatResponse(data) {
          if (!data || !data.content) return JSON.stringify(data, null, 2);

          let output = '';
          for (const block of data.content) {
            if (block.type === 'thinking') {
              output += '<span style="color: #71717a;">💭 Thinking:</span>\n' + block.thinking + '\n\n';
            } else if (block.type === 'text') {
              output += '<span style="color: #22c55e;">📤 Response:</span>\n' + block.text + '\n\n';
            } else if (block.type === 'tool_use') {
              output += '<span style="color: #4f46e5;">🔧 Tool Call:</span> ' + block.name + '\n';
              output += '<code>' + JSON.stringify(block.input, null, 2) + '</code>\n\n';
            }
          }
          return output;
        }

        async function sendRequest() {
          const model = document.getElementById('model').value;
          const message = document.getElementById('message').value;
          const stream = document.getElementById('stream').value === 'true';
          const maxTokens = parseInt(document.getElementById('max-tokens').value);
          const temperature = parseFloat(document.getElementById('temperature').value);
          const system = document.getElementById('system').value;
          const endpoint = document.getElementById('endpoint').value;

          const url = endpoint === 'anthropic'
            ? '/anthropic/v1/messages'
            : '/openai/v1/chat/completions';

          let body;
          if (endpoint === 'anthropic') {
            body = {
              model,
              messages: [{ role: 'user', content: message }],
              max_tokens: maxTokens,
              temperature,
              stream
            };
            if (system) body.system = system;
            if (tools.length > 0) {
              body.tools = tools.map(t => ({
                name: t.name,
                description: t.description,
                input_schema: t.parameters
              }));
            }
          } else {
            body = {
              model,
              messages: [{ role: 'user', content: message }],
              max_tokens: maxTokens,
              temperature,
              stream
            };
            if (system) body.messages.unshift({ role: 'system', content: system });
            if (tools.length > 0) {
              body.tools = tools.map(t => ({
                type: 'function',
                function: { name: t.name, description: t.description, parameters: t.parameters }
              }));
            }
          }

          const startTime = Date.now();
          const responseArea = document.getElementById('response-formatted');
          responseArea.innerHTML = '<span style="color: #4f46e5;">⏳ Sending request...</span>';

          try {
            const response = await fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-key': 'dummy'
              },
              body: JSON.stringify(body)
            });

            if (!response.ok) {
              const error = await response.text();
              responseArea.innerHTML = '<span style="color: #dc2626;">❌ Error:</span>\n' + error;
              return;
            }

            const latency = Date.now() - startTime;

            if (stream) {
              responseArea.innerHTML = '';
              const reader = response.body.getReader();
              const decoder = new TextDecoder();
              let buffer = '';

              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                responseArea.innerHTML += buffer.replace(/\\n/g, '<br>');
              }

              document.getElementById('stats-row').style.display = 'flex';
              document.getElementById('stat-latency').textContent = latency + 'ms';
              document.getElementById('stat-input').textContent = 'streaming';
              document.getElementById('stat-output').textContent = 'streaming';
            } else {
              const data = await response.json();
              currentResponse = data;

              responseArea.innerHTML = formatResponse(data);

              document.getElementById('response-raw').textContent = JSON.stringify(data, null, 2);

              const usage = data.usage || {};
              document.getElementById('stats-row').style.display = 'flex';
              document.getElementById('stat-latency').textContent = latency + 'ms';
              document.getElementById('stat-input').textContent = usage.input_tokens || '-';
              document.getElementById('stat-output').textContent = usage.output_tokens || '-';
            }
          } catch (error) {
            responseArea.innerHTML = '<span style="color: #dc2626;">❌ Error:</span>\n' + error.message;
          }
        }

        function generateCurl() {
          const model = document.getElementById('model').value;
          const message = document.getElementById('message').value;
          const maxTokens = parseInt(document.getElementById('max-tokens').value);
          const endpoint = document.getElementById('endpoint').value;

          const url = endpoint === 'anthropic'
            ? 'http://localhost:${config.port}/anthropic/v1/messages'
            : 'http://localhost:${config.port}/openai/v1/chat/completions';

          const body = endpoint === 'anthropic'
            ? { model, messages: [{ role: 'user', content: message }], max_tokens: maxTokens }
            : { model, messages: [{ role: 'user', content: message }], max_tokens: maxTokens };

          const curl = \`curl -X POST '\${url}' \\
  -H 'Content-Type: application/json' \\
  -H 'x-api-key: dummy' \\
  -d '\${JSON.stringify(body)}'\`;

          document.getElementById('response-curl').textContent = curl;
          showResponseTab('curl');
        }

        function clearResponse() {
          document.getElementById('response-formatted').innerHTML = '<span style="color: #71717a;">Waiting for response...</span>';
          document.getElementById('response-raw').textContent = '';
          document.getElementById('response-curl').textContent = '';
          document.getElementById('stats-row').style.display = 'none';
          currentResponse = null;
        }

        // Initialize
        renderTools();
      </script>
    </body>
    </html>
  `);
});

export default app;