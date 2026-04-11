import { Hono } from "hono";
import { html } from "hono/html";
import {
  loadConfig,
  listProfiles,
  getProfile,
  setActiveProfile,
  saveProfile,
} from "../../config/index";
import { ProviderProfile, ProviderType } from "../../config/schema";

const app = new Hono();

// Web UI home page
app.get("/", async (c) => {
  const config = await loadConfig();
  const profiles = await listProfiles();

  return c.html(html`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>GINDEV</title>
      <style>
        * { box-sizing: border-box; }
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          max-width: 800px;
          margin: 0 auto;
          padding: 20px;
          background: #f5f5f5;
        }
        h1 { color: #333; margin-bottom: 20px; }
        h2 { color: #555; margin-top: 30px; border-bottom: 1px solid #ddd; padding-bottom: 10px; }
        .card {
          background: white;
          border-radius: 8px;
          padding: 20px;
          margin-bottom: 20px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        .status { display: flex; gap: 20px; }
        .status-item { flex: 1; }
        .status-label { font-weight: bold; color: #666; }
        .status-value { font-size: 1.2em; }
        .active { color: #28a745; }
        .inactive { color: #6c757d; }

        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; }
        th { background: #f8f9fa; font-weight: bold; }

        .btn {
          padding: 8px 16px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }
        .btn-primary { background: #007bff; color: white; }
        .btn-success { background: #28a745; color: white; }
        .btn-danger { background: #dc3545; color: white; }
        .btn:hover { opacity: 0.9; }

        form { margin-top: 20px; }
        .form-group { margin-bottom: 15px; }
        label { display: block; margin-bottom: 5px; font-weight: bold; }
        input, select {
          width: 100%;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 4px;
          font-size: 14px;
        }
        .form-row { display: flex; gap: 10px; }
        .form-row .form-group { flex: 1; }

        .models-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; }
        .model-item { background: #f8f9fa; padding: 10px; border-radius: 4px; }
        .model-label { font-weight: bold; color: #666; }

        code { background: #f0f0f0; padding: 2px 6px; border-radius: 3px; }
      </style>
    </head>
    <body>
      <h1>GINDEV</h1>

      <div class="card">
        <h2>Status</h2>
        <div class="status">
          <div class="status-item">
            <div class="status-label">Port</div>
            <div class="status-value">${config.port}</div>
          </div>
          <div class="status-item">
            <div class="status-label">Active Profile</div>
            <div class="status-value ${config.activeProfile ? 'active' : 'inactive'}">
              ${config.activeProfile || 'None'}
            </div>
          </div>
          <div class="status-item">
            <div class="status-label">Logging</div>
            <div class="status-value">${config.logging ? 'Enabled' : 'Disabled'}</div>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>Endpoints</h2>
        <table>
          <tr><th>Endpoint</th><th>Description</th></tr>
          <tr><td><code>POST /v1/anthropic/messages</code></td><td>Anthropic format (translated)</td></tr>
          <tr><td><code>POST /v1/openai/chat/completions</code></td><td>OpenAI format (pass-through)</td></tr>
          <tr><td><code>GET /v1/anthropic/models</code></td><td>List mapped models</td></tr>
          <tr><td><code>GET /v1/openai/models</code></td><td>List provider models</td></tr>
        </table>
      </div>

      <div class="card">
        <h2>Providers</h2>
        ${profiles.length === 0 ? html`<p>No providers configured. Add one below.</p>` : html`
          <table>
            <tr><th>Name</th><th>Type</th><th>Base URL</th><th>Active</th><th>Action</th></tr>
            ${profiles.map(p => html`
              <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.type}</td>
                <td><code>${p.baseUrl}</code></td>
                <td>${p.name === config.activeProfile ? html`<span class="active">✓ Active</span>` : ''}</td>
                <td>
                  ${p.name !== config.activeProfile ? html`
                    <button class="btn btn-success" onclick="useProfile('${p.name}')">Use</button>
                  ` : ''}
                  <button class="btn btn-primary" onclick="showModels('${p.name}')">Models</button>
                </td>
              </tr>
            `)}
          </table>
        `}

        <h3>Add New Provider</h3>
        <form action="/ui/provider" method="POST">
          <div class="form-row">
            <div class="form-group">
              <label>Name</label>
              <input type="text" name="name" placeholder="e.g., openrouter" required>
            </div>
            <div class="form-group">
              <label>Type</label>
              <select name="type">
                <option value="openai-compatible">OpenAI Compatible</option>
                <option value="anthropic">Anthropic</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Base URL</label>
            <input type="text" name="url" placeholder="e.g., https://openrouter.ai/api/v1" required>
          </div>
          <div class="form-group">
            <label>API Key</label>
            <input type="password" name="key" placeholder="Your API key" required>
          </div>
          <button type="submit" class="btn btn-primary">Add Provider</button>
        </form>
      </div>

      ${config.activeProfile ? html`
        <div class="card">
          <h2>Model Mappings (${config.activeProfile})</h2>
          <div id="model-mappings"></div>
          <form action="/ui/models" method="POST">
            <input type="hidden" name="profile" value="${config.activeProfile}">
            <div class="form-row">
              <div class="form-group">
                <label>Claude Model</label>
                <select name="claude">
                  <option value="haiku">haiku</option>
                  <option value="sonnet">sonnet</option>
                  <option value="opus">opus</option>
                </select>
              </div>
              <div class="form-group">
                <label>Provider Model</label>
                <input type="text" name="provider" placeholder="e.g., moonshotai/kimi-k2" required>
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Add Mapping</button>
          </form>
        </div>
      ` : ''}

      <script>
        async function useProfile(name) {
          await fetch('/ui/profile/' + name + '/use', { method: 'POST' });
          location.reload();
        }

        async function showModels(name) {
          const profile = await fetch('/ui/profile/' + name).then(r => r.json());
          const div = document.getElementById('model-mappings') || document.createElement('div');
          if (profile.models) {
            div.innerHTML = '<div class="models-grid">' +
              (profile.models.haiku ? '<div class="model-item"><div class="model-label">haiku</div><code>' + profile.models.haiku + '</code></div>' : '') +
              (profile.models.sonnet ? '<div class="model-item"><div class="model-label">sonnet</div><code>' + profile.models.sonnet + '</code></div>' : '') +
              (profile.models.opus ? '<div class="model-item"><div class="model-label">opus</div><code>' + profile.models.opus + '</code></div>' : '') +
            '</div>';
          } else {
            div.innerHTML = '<p>No model mappings configured.</p>';
          }
        }

        // Load active profile models on page load
        ${config.activeProfile ? html`showModels('${config.activeProfile}');` : ''}
      </script>
    </body>
    </html>
  `);
});

// Get profile JSON
app.get("/profile/:name", async (c) => {
  const name = c.req.param("name");
  const profile = await getProfile(name);
  return c.json(profile);
});

// Use profile
app.post("/profile/:name/use", async (c) => {
  const name = c.req.param("name");
  await setActiveProfile(name);
  return c.redirect("/ui");
});

// Add provider
app.post("/provider", async (c) => {
  const body = await c.req.formData();
  const name = body.get("name") as string;
  const type = body.get("type") as string;
  const url = body.get("url") as string;
  const key = body.get("key") as string;

  const profile: ProviderProfile = {
    name,
    type: type as ProviderType,
    baseUrl: url,
    apiKey: key,
  };

  await saveProfile(profile);

  // If no active profile, set this as active
  const config = await loadConfig();
  if (!config.activeProfile) {
    await setActiveProfile(name);
  }

  return c.redirect("/ui");
});

// Add model mapping
app.post("/models", async (c) => {
  const body = await c.req.formData();
  const profileName = body.get("profile") as string;
  const claudeModel = body.get("claude") as string;
  const providerModel = body.get("provider") as string;

  const profile = await getProfile(profileName);
  if (profile) {
    profile.models = profile.models || {};
    profile.models[claudeModel as keyof typeof profile.models] = providerModel;
    await saveProfile(profile);
  }

  return c.redirect("/ui");
});

export default app;