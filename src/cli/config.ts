import {
  loadConfig,
  saveConfig,
  initGindev,
} from "../config/index";

export async function initCommand(): Promise<void> {
  console.log("Initializing GINDEV...\n");

  await initGindev();

  console.log("GINDEV initialized successfully!");
  console.log("\nConfiguration directory: ~/.gindev/");
  console.log("\nNext steps:");
  console.log("  1. Add a provider: gindev provider add <name> --type <type> --url <url> --key <key>");
  console.log("  2. Set model mappings: gindev provider map <name> <claude-model> <provider-model>");
  console.log("  3. Activate provider: gindev provider use <name>");
  console.log("  4. Start proxy: gindev start\n");
}

export async function showConfig(): Promise<void> {
  const config = await loadConfig();

  console.log("Current Configuration:\n");
  console.log(`  Port: ${config.port}`);
  console.log(`  Active Profile: ${config.activeProfile || "None"}`);
  console.log(`  Logging: ${config.logging}`);
  console.log(`  Host: ${config.host || "localhost"}`);
  console.log(`  Timeout: ${config.timeout || 120000}ms\n`);
}

export async function setConfigValue(key: string, value: string): Promise<void> {
  const config = await loadConfig();

  switch (key) {
    case "port":
      config.port = parseInt(value);
      break;
    case "logging":
      config.logging = value === "true";
      break;
    case "host":
      config.host = value;
      break;
    case "timeout":
      config.timeout = parseInt(value);
      break;
    default:
      console.error(`Unknown config key: ${key}`);
      console.log("Valid keys: port, logging, host, timeout");
      return;
  }

  await saveConfig(config);
  console.log(`Set ${key} = ${value}`);
}