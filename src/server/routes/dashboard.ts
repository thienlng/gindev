import { Hono } from "hono";
import { html, raw } from "hono/html";
import {
  loadConfig,
  listProviders,
  getActiveProvider,
} from "../../config/index";
import { getDailyCountsInRange, get10MinuteBuckets, getTodayRequestCount, getProviderStats, getAllRequestLogs } from "../../db/queries";
import {
  getLayoutHeadLinks,
  getTailwindConfig,
  getLayoutStyles,
  getHeader,
  getSidebar,
  getFooter,
  getDigitalGrainOverlay,
  getBodyWrapperStart,
  getBodyWrapperEnd,
  getPanelHeader,
} from "./shared-layout";

const app = new Hono();

// Dashboard page - Cyber-Industrial Mainframe Design
app.get("/", async (c) => {
  const config = await loadConfig();
  const provider = await getActiveProvider();
  const providers = await listProviders();

  // Get recent requests from SQLite
  const recentRequestsFromDb = getAllRequestLogs(10);

  const todayRequestCount = getTodayRequestCount();
  const metrics = {
    totalRequests: todayRequestCount, // Today's requests from SQLite
    totalTokens: { input: 0, output: 0 },
    avgLatencyMs: 0,
    errorRate: 0,
    uptimeSeconds: process.uptime(),
  };

  // Calculate aggregates from recent requests
  if (recentRequestsFromDb.length > 0) {
    metrics.totalTokens.input = recentRequestsFromDb.reduce((sum, m) => sum + m.inputTokens, 0);
    metrics.totalTokens.output = recentRequestsFromDb.reduce((sum, m) => sum + m.outputTokens, 0);
    metrics.avgLatencyMs = recentRequestsFromDb.reduce((sum, m) => sum + m.latencyMs, 0) / recentRequestsFromDb.length;
    const errors = recentRequestsFromDb.filter(m => !m.success).length;
    metrics.errorRate = (errors / recentRequestsFromDb.length) * 100;
  }

  // Format for display (map to expected structure)
  const recentRequests = recentRequestsFromDb.map(log => ({
    timestamp: log.timestamp,
    model: log.model,
    providerName: log.providerName,
    inputTokens: log.inputTokens,
    outputTokens: log.outputTokens,
    latencyMs: log.latencyMs,
    success: log.success,
  }));

  // Format uptime as HH:MM:SS:MS
  const formatUptime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 100);
    return `${hours.toString().padStart(3, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;
  };

  // Generate contribution data from SQLite daily_stats
  const WEEKS = 12; // 3 months (~12 weeks)
  const DAYS = 7;
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Calculate date range
  const now = new Date();
  const startDate = new Date(now);
  startDate.setDate(startDate.getDate() - WEEKS * 7);

  const startDateStr = startDate.toISOString().split('T')[0];
  const endDateStr = now.toISOString().split('T')[0];

  // Get daily counts from SQLite
  const dailyCounts = getDailyCountsInRange(startDateStr, endDateStr);

  // Calculate month labels based on current date
  const monthLabels: { month: string; weekIndex: number }[] = [];
  for (let w = 0; w < WEEKS; w++) {
    const weekDate = new Date(now);
    weekDate.setDate(weekDate.getDate() - (WEEKS - w - 1) * 7);
    const weekMonth = weekDate.toLocaleString('en-US', { month: 'short' });

    if (w === 0 || weekMonth !== monthLabels[monthLabels.length - 1]?.month) {
      monthLabels.push({ month: weekMonth, weekIndex: w });
    }
  }

  // Find max requests for intensity scaling
  const maxContributionRequests = Math.max(...dailyCounts.values(), 1);

  // Build contribution grid: weeks as columns, days (Sun-Sat) as rows
  const contributionData: number[][] = [];
  for (let w = 0; w < WEEKS; w++) {
    const weekData: number[] = [];
    for (let d = 0; d < DAYS; d++) {
      // Calculate the date for this cell
      const cellDate = new Date(startDate);
      cellDate.setDate(cellDate.getDate() + w * 7 + d);
      const dateKey = cellDate.toISOString().split('T')[0];

      const requestCount = dailyCounts.get(dateKey) || 0;

      // Calculate intensity level (0-4) based on request count
      let intensity = 0;
      if (requestCount > 0) {
        intensity = Math.min(4, Math.ceil((requestCount / maxContributionRequests) * 4));
        intensity = Math.max(1, intensity);
      }

      weekData.push(intensity);
    }
    contributionData.push(weekData);
  }

  // Generate contribution grid HTML
  // Each column is a week, each row is a day
  // Calculate cell size dynamically based on available space
  // Panel width is roughly 100% minus padding, we need to fit WEEKS columns + day labels
  const CELL_SIZE = `w-full max-w-[${Math.floor(100 / WEEKS)}%]`; // Dynamic width based on weeks count
  const CELL_HEIGHT = "aspect-square"; // Square cells

  const contributionGridHtml = [];

  // Build the grid row by row (top to bottom = Sunday to Saturday)
  for (let d = 0; d < DAYS; d++) {
    // Day label (show Mon, Wed, Fri)
    const showLabel = d === 1 || d === 3 || d === 5;
    const dayLabelHtml = showLabel
      ? `<span class="text-xs text-outline font-mono w-10 text-right pr-2">${dayLabels[d]}</span>`
      : `<span class="w-10"></span>`;

    // Cells for this day across all weeks - sized to fill available space
    const cellsHtml = [];
    for (let w = 0; w < WEEKS; w++) {
      const intensity = contributionData[w][d];
      const opacityClasses = [
        "bg-primary/5",     // 0 - no activity
        "bg-primary/20",    // 1 - low
        "bg-primary/40",    // 2 - medium
        "bg-primary/60",    // 3 - high
        "bg-primary",       // 4 - max
      ];
      const cellClass = opacityClasses[intensity];
      cellsHtml.push(`<div class="flex-1 min-w-0 ${CELL_HEIGHT} ${cellClass} rounded-sm"></div>`);
    }

    contributionGridHtml.push(`
      <div class="flex items-center gap-1.5">
        ${dayLabelHtml}
        <div class="flex gap-1.5 flex-1">
          ${cellsHtml.join("")}
        </div>
      </div>
    `);
  }

  // Month labels - use same flex structure as data rows for proper alignment
  const monthLabelsRowHtml = raw(`
    <div class="flex items-center gap-1.5 ml-10">
      <div class="flex gap-1.5 flex-1">
        ${monthLabels.map(({ month, weekIndex }) => {
          // Calculate how many empty cells before this month label
          const prevMonthLabel = monthLabels.find(m => m.weekIndex < weekIndex);
          const cellsBefore = prevMonthLabel ? weekIndex - prevMonthLabel.weekIndex : weekIndex;

          // Empty cells to push label to correct position
          const emptyCells = Array.from({ length: cellsBefore }, () =>
            `<div class="flex-1 min-w-0"></div>`
          ).join("");

          return raw(`${emptyCells}<span class="flex-1 min-w-0 text-xs text-outline font-mono text-left">${month}</span>`);
        }).join("")}
        <!-- Fill remaining cells after last month -->
        ${Array.from({ length: WEEKS - (monthLabels[monthLabels.length - 1]?.weekIndex || 0) - 1 }, () =>
          `<div class="flex-1 min-w-0"></div>`
        ).join("")}
      </div>
    </div>
  `);

  const streakGridHtml = raw(`
    <div class="relative">
      <!-- Month labels row - aligned with data columns -->
      <div class="mb-2 h-5">
        ${monthLabelsRowHtml}
      </div>
      <!-- Day rows -->
      <div class="flex flex-col gap-1.5">
        ${raw(contributionGridHtml.join(""))}
      </div>
    </div>
  `);

  
  // Proxy endpoint URLs with copy functionality
  const baseUrl = `http://localhost:${config.port}`;

  const proxyEndpoints = [
    { name: "Anthropic", format: "Messages API", url: `${baseUrl}/anthropic` },
    { name: "OpenAI", format: "Chat Completions", url: `${baseUrl}/openai` },
  ];

  const proxyEndpointsHtml = proxyEndpoints.map(endpoint => raw(`
    <div class="p-4 border-b border-outline-variant last:border-b-0">
      <div class="flex justify-between items-start mb-2">
        <span class="text-sm font-bold">${endpoint.name}</span>
        <span class="text-[9px] text-outline border border-outline-variant px-1 uppercase">${endpoint.format}</span>
      </div>
      <div class="flex items-center gap-2">
        <code class="text-xs font-mono text-outline flex-1 truncate">${endpoint.url}</code>
        <button
          class="material-symbols-outlined text-sm text-outline hover:text-primary cursor-pointer flicker-on-click transition-colors"
          onclick="copyToClipboard('${endpoint.url}', this)"
          title="Copy URL"
        >
          content_copy
        </button>
      </div>
    </div>
  `)).join("");

  // Provider cards - use real providers from config
  // Get provider stats from SQLite (request counts per provider)
  const providerStatsFromDb = getProviderStats();

  // Build provider list from configured providers
  const allProviders: { name: string; status: string; baseUrl: string; type: string }[] = providers.map(p => ({
    name: p.name.toUpperCase(),
    status: p.name === config.activeProvider ? "ACTIVE" : "STBY",
    baseUrl: p.baseUrl,
    type: p.type,
  }));

  // Sort so active provider is first
  allProviders.sort((a, b) => {
    if (a.status === "ACTIVE") return -1;
    if (b.status === "ACTIVE") return 1;
    return 0;
  });

  // If no providers configured, show placeholder
  if (allProviders.length === 0) {
    allProviders.push({ name: "NO PROVIDER", status: "NONE", baseUrl: "", type: "" });
  }

  const providerCardsHtml = allProviders.map((provider) => {
    const isActive = provider.status === "ACTIVE";
    const stats = providerStatsFromDb.get(provider.name.toUpperCase());
    const requestCount = stats?.requestCount || 0;

    // Get top 3 models from stats (only successful requests)
    const topModels: { name: string; count: number }[] = [];
    if (stats?.models) {
      const sortedModels = Array.from(stats.models.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
      for (const [name, count] of sortedModels) {
        topModels.push({ name, count });
      }
    }

    // Provider type label
    const typeLabel = provider.type === "anthropic" ? "ANTHROPIC_NATIVE" : "OPENAI_COMPATIBLE";

    const cardClass = isActive
      ? "bg-primary p-4 border border-primary flex flex-col gap-2 min-h-[100px]"
      : "border border-outline-variant p-4 flex flex-col gap-2 hover:border-outline transition-colors min-h-[100px]";
    const nameClass = isActive ? "text-on-primary" : "text-primary";
    const typeClass = isActive ? "text-on-primary/50" : "text-outline";
    const badge = isActive
      ? `<span class="text-xs bg-on-primary text-primary px-2 py-0.5 font-bold">${provider.status}</span>`
      : `<span class="text-xs border border-outline text-outline px-2 py-0.5 font-bold">${provider.status}</span>`;
    const labelClass = isActive ? "text-on-primary/50" : "text-outline/50";

    // Chip style for model tags (clickable to copy)
    const chipClass = isActive
      ? "bg-on-primary/10 border border-on-primary/20 text-on-primary/70 px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer hover:bg-on-primary/20 transition-colors"
      : "bg-surface-container-high border border-outline-variant/50 text-outline/80 px-2 py-0.5 rounded text-[10px] font-mono cursor-pointer hover:bg-surface-container-highest transition-colors";

    const modelsHtml = topModels.length > 0
      ? topModels.map(m => `<span class="${chipClass}" onclick="copyModel('${m.name}')" title="Click to copy">${m.name}</span>`).join("")
      : "";

    return raw(`
      <div class="${cardClass}">
        <div class="flex justify-between items-center">
          <div>
            <span class="${nameClass} text-xs font-bold tracking-widest uppercase">${provider.name}</span>
            <span class="${typeClass} text-[9px] font-mono ml-2">${typeLabel}</span>
          </div>
          ${badge}
        </div>
        <div class="flex justify-between items-center mb-1 mt-1">
          <span class="${labelClass} text-[9px] uppercase tracking-wider">TOP_MODELS</span>
          <span class="${labelClass} text-[9px] font-mono">${requestCount} SUCCESS</span>
        </div>
        <div class="min-h-[24px] flex flex-wrap gap-1 items-center">
          ${raw(modelsHtml)}
        </div>
      </div>
    `);
  }).join("");

  // Generate request volume polyline points from SQLite 10-minute buckets (24h view)
  // 144 buckets = 24 hours at 10-minute intervals
  const buckets10m = get10MinuteBuckets(24);
  const timeSeriesData = buckets10m.map(b => b.requestCount);

  const maxRequests = Math.max(...timeSeriesData) || 1;
  // Y range: 20 (top) to 180 (bottom) = 160px usable, with 20px padding at each end
  // X range: 40 (after y-axis labels) to 800 (full width)
  const polylinePoints = timeSeriesData.map((count, i) => {
    const x = 40 + (i * 760) / (timeSeriesData.length - 1 || 1); // Start at x=40, end at x=800
    const y = 180 - (count / maxRequests) * 160; // y=180 for 0, y=20 for max
    return x + ',' + y;
  }).join(" ");

  
  return c.html(html`
    <!DOCTYPE html>
    <html class="dark" lang="en">
    <head>
      <meta charset="utf-8"/>
      <meta content="width=device-width, initial-scale=1.0" name="viewport"/>
      <title>GINDEV // CORE TELEMETRY</title>
      ${getLayoutHeadLinks()}
      <script>${getTailwindConfig()}</script>
      <style>${getLayoutStyles()}</style>
    </head>
    ${getBodyWrapperStart()}
    ${getHeader("dashboard")}
    ${getSidebar("dashboard")}
    <!-- Main Content Canvas -->
    <main class="ml-64 mt-12 mb-8 p-8 min-h-screen">
        <!-- Page Header -->
        <div class="mb-10 flex justify-between items-end">
          <div>
            <h1 class="text-4xl md:text-6xl font-black tracking-tighter uppercase leading-none">CORE TELEMETRY</h1>
            <p class="text-outline text-xs mt-2 font-mono">NODE_INDEX: G-DEV-MAIN-001 // STATUS: OPERATIONAL</p>
          </div>
          <div class="hidden lg:block h-px flex-1 bg-outline-variant mx-12 mb-4 opacity-30"></div>
          <div class="text-right">
            <div class="text-[10px] text-outline uppercase tracking-[0.2em] mb-1">UPTIME</div>
            <div class="text-2xl font-bold tracking-widest">${formatUptime(metrics.uptimeSeconds)}</div>
          </div>
        </div>

        <!-- Dashboard Grid -->
        <div class="grid grid-cols-12 gap-6">
          <!-- Streak Component -->
          <div class="col-span-12 lg:col-span-4 bg-surface-container border border-outline-variant p-6 relative overflow-hidden">
            <div class="absolute top-0 left-0 w-1 h-full bg-primary"></div>
            <div class="flex justify-between items-start mb-4">
              <span class="text-xs font-bold tracking-[0.3em] uppercase text-outline">CODING STREAK</span>
              <span class="material-symbols-outlined text-sm opacity-50">bolt</span>
            </div>
            <div class="overflow-hidden">
              ${raw(streakGridHtml)}
              <div class="mt-4 flex justify-between items-center text-xs text-outline font-mono">
                <span>TODAY REQUESTS: ${metrics.totalRequests}</span>
                <div class="flex gap-1.5 items-center">
                  <span>LESS</span>
                  <div class="w-4 h-4 bg-primary/5 rounded-sm"></div>
                  <div class="w-4 h-4 bg-primary/20 rounded-sm"></div>
                  <div class="w-4 h-4 bg-primary/40 rounded-sm"></div>
                  <div class="w-4 h-4 bg-primary rounded-sm"></div>
                  <span>MORE</span>
                </div>
              </div>
            </div>
          </div>

          <!-- Request Volume Graph -->
          <div class="col-span-12 lg:col-span-8 bg-surface-container border border-outline-variant flex flex-col">
            <!-- Custom header with refresh button -->
            <div class="h-10 bg-surface-container-high flex items-center px-4 border-b border-outline-variant">
              <span class="text-xs font-bold tracking-widest uppercase">REQUEST VOLUME</span>
              <span class="ml-auto text-[10px] text-outline font-mono">24H / 10MIN BUCKETS</span>
              <button id="refresh-btn" onclick="refreshChart()" class="ml-4 text-outline hover:text-primary transition-colors cursor-pointer" title="Refresh graph">
                <span class="material-symbols-outlined text-sm refresh-icon">sync</span>
              </button>
            </div>
            <div class="flex-1 p-6 flex flex-col min-h-[200px] relative">
              <!-- SVG with y-axis labels, aligned grid lines, and x-axis labels -->
              <svg class="w-full h-full" viewBox="0 0 800 220" preserveAspectRatio="none">
                <!-- Horizontal grid lines at exact y-axis positions -->
                <line x1="40" y1="20" x2="800" y2="20" stroke="#9ca3af" stroke-width="1" opacity="0.1"/>
                <line x1="40" y1="60" x2="800" y2="60" stroke="#9ca3af" stroke-width="1" opacity="0.1"/>
                <line x1="40" y1="100" x2="800" y2="100" stroke="#9ca3af" stroke-width="1" opacity="0.1"/>
                <line x1="40" y1="140" x2="800" y2="140" stroke="#9ca3af" stroke-width="1" opacity="0.1"/>
                <line x1="40" y1="180" x2="800" y2="180" stroke="#9ca3af" stroke-width="1" opacity="0.1"/>
                <!-- Y-axis labels aligned with grid lines -->
                <text x="15" y="24" fill="#9ca3af" font-size="10" font-family="monospace" dominant-baseline="middle">${maxRequests}</text>
                <text x="15" y="64" fill="#9ca3af" font-size="10" font-family="monospace" dominant-baseline="middle">${Math.round(maxRequests * 0.75)}</text>
                <text x="15" y="104" fill="#9ca3af" font-size="10" font-family="monospace" dominant-baseline="middle">${Math.round(maxRequests * 0.5)}</text>
                <text x="15" y="144" fill="#9ca3af" font-size="10" font-family="monospace" dominant-baseline="middle">${Math.round(maxRequests * 0.25)}</text>
                <text x="15" y="184" fill="#9ca3af" font-size="10" font-family="monospace" dominant-baseline="middle">0</text>
                <!-- Request volume line -->
                <polyline fill="none" points="${polylinePoints}" stroke="#ffffff" stroke-width="2"></polyline>
                <!-- X-axis labels aligned to tick positions (760px width from x=40 to x=800) -->
                <text x="40" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">-24H</text>
                <text x="230" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">-18H</text>
                <text x="420" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">-12H</text>
                <text x="610" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">-6H</text>
                <text x="702" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">-3H</text>
                <text x="767" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">-1H</text>
                <text x="800" y="210" fill="#9ca3af" font-size="9" font-family="monospace" text-anchor="middle">NOW</text>
              </svg>
            </div>
          </div>

          <!-- Active Provider (moved from separate section) -->
          <div class="col-span-12 lg:col-span-9 bg-surface-container border border-outline-variant flex flex-col">
            ${getPanelHeader("ACTIVE PROVIDER", `${allProviders.length} CONFIGURED`)}
            <div class="p-6 flex-1 overflow-y-auto custom-scrollbar max-h-[280px]">
              <div class="grid grid-cols-3 gap-4">
                ${raw(providerCardsHtml)}
              </div>
            </div>
          </div>

          <!-- Proxy Endpoints -->
          <div class="col-span-12 lg:col-span-3 bg-surface-container border border-outline-variant flex flex-col">
            ${getPanelHeader("PROXY ENDPOINTS")}
            <div class="flex-1">
              ${raw(proxyEndpointsHtml)}
            </div>
          </div>
        </div>

        <!-- Recent Requests Table -->
        <div class="mt-8 bg-surface-container border border-outline-variant">
          ${getPanelHeader("RECENT REQUESTS LOG", `${recentRequests.length} ENTRIES`)}
          <div class="overflow-x-auto custom-scrollbar">
            ${recentRequests.length === 0 ? raw(`
              <div class="p-8 text-center text-outline text-xs uppercase tracking-widest">
                NO REQUESTS LOGGED // AWAITING UPLINK
              </div>
            `) : raw(`
              <table class="w-full">
                <thead>
                  <tr class="border-b border-outline-variant">
                    <th class="p-4 text-[9px] text-outline uppercase tracking-widest font-bold">TIME</th>
                    <th class="p-4 text-[9px] text-outline uppercase tracking-widest font-bold">MODEL</th>
                    <th class="p-4 text-[9px] text-outline uppercase tracking-widest font-bold">PROVIDER</th>
                    <th class="p-4 text-[9px] text-outline uppercase tracking-widest font-bold">TOKENS</th>
                    <th class="p-4 text-[9px] text-outline uppercase tracking-widest font-bold">LATENCY</th>
                    <th class="p-4 text-[9px] text-outline uppercase tracking-widest font-bold">STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  ${recentRequests.map(r => raw(`
                    <tr class="border-b border-outline-variant hover:bg-surface-container-high transition-colors">
                      <td class="p-4 text-[10px] font-mono">${new Date(r.timestamp).toLocaleTimeString()}</td>
                      <td class="p-4"><span class="text-[9px] bg-surface-container-highest px-1 font-mono">${r.model}</span></td>
                      <td class="p-4 text-[10px]">${r.providerName}</td>
                      <td class="p-4 text-[10px] font-mono">${r.inputTokens + r.outputTokens}</td>
                      <td class="p-4 text-[10px] font-mono">${r.latencyMs}ms</td>
                      <td class="p-4">
                        ${r.success
                          ? `<span class="text-[9px] bg-primary text-on-primary px-1 font-bold">OK</span>`
                          : `<span class="text-[9px] bg-error-container text-error px-1 font-bold">ERR</span>`
                        }
                      </td>
                    </tr>
                  `)).join("")}
                </tbody>
              </table>
            `)}
          </div>
        </div>
    </main>
    ${getFooter()}
    ${getBodyWrapperEnd()}

    <script>
      // CSS for refresh animation
      const style = document.createElement('style');
      style.textContent = '.refresh-icon.spinning { animation: spin 0.6s ease-in-out; } @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
      document.head.appendChild(style);

      // Copy model name to clipboard
      function copyModel(modelName) {
        navigator.clipboard.writeText(modelName).then(() => {
          // Show brief visual feedback
          const toast = document.createElement('div');
          toast.className = 'fixed bottom-8 right-8 bg-primary text-on-primary px-4 py-2 text-xs font-bold tracking-widest uppercase z-[100]';
          toast.textContent = 'COPIED: ' + modelName;
          document.body.appendChild(toast);
          setTimeout(() => toast.remove(), 1500);
        }).catch(() => {
          // Fallback for older browsers
          const textarea = document.createElement('textarea');
          textarea.value = modelName;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          textarea.remove();
        });
      }

      // Auto-refresh page every 60 seconds
      setInterval(() => location.reload(), 60000);

      // Dynamic polyline update (24h view)
      async function updateChart() {
        try {
          // Get 10-minute bucket data directly from request_logs
          const response = await fetch('/api/usage/timeseries?duration=24h');
          const data = await response.json();
          if (data.length > 0) {
            const max = Math.max(...data.map(d => d.requests || 0)) || 1;
            const polyline = document.querySelector('polyline');
            if (polyline) {
              // Y range: 20 (top) to 180 (bottom) = 160px, X range: 40 to 800
              const points = data.map((d, i) => {
                const x = 40 + (i * 760) / (data.length - 1 || 1);
                const y = 180 - ((d.requests || 0) / max) * 160;
                return x + ',' + y;
              }).join(' ');
              polyline.setAttribute('points', points);
            }
            // Update y-axis labels
            const yLabels = document.querySelectorAll('svg text');
            if (yLabels.length >= 5) {
              yLabels[0].textContent = max;
              yLabels[1].textContent = Math.round(max * 0.75);
              yLabels[2].textContent = Math.round(max * 0.5);
              yLabels[3].textContent = Math.round(max * 0.25);
              yLabels[4].textContent = '0';
            }
          }
          return true;
        } catch (e) {
          // Silently fail - keep existing chart
          return false;
        }
      }

      // Update chart every 60 seconds
      setInterval(updateChart, 60000);

      // Manual refresh button with animation
      async function refreshChart() {
        const btn = document.getElementById('refresh-btn');
        const icon = btn.querySelector('.refresh-icon');

        // Add spinning animation
        icon.classList.add('spinning');

        // Perform update
        const success = await updateChart();

        // Remove animation after it completes (0.6s)
        setTimeout(() => {
          icon.classList.remove('spinning');
        }, 600);
      }

      // Copy URL to clipboard with visual feedback
      function copyToClipboard(text, button) {
        navigator.clipboard.writeText(text).then(() => {
          // Change icon to checkmark briefly
          const originalIcon = button.textContent;
          button.textContent = 'check';
          button.classList.add('text-primary');
          setTimeout(() => {
            button.textContent = originalIcon;
            button.classList.remove('text-primary');
          }, 1000);
        }).catch(err => {
          console.error('Failed to copy:', err);
        });
      }
    </script>
    </html>
  `);
});

export default app;