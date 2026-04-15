import { Config, ProviderConfig, DEFAULT_CONFIG } from "./schema";
import * as fs from "fs/promises";
import * as path from "path";
import { z } from "zod";
import os from "os";

export const GINDEV_DIR = path.join(os.homedir(), ".gindev");
const CONFIG_FILE = path.join(GINDEV_DIR, "config.json");
const PROVIDERS_DIR = path.join(GINDEV_DIR, "providers");
const LOGS_DIR = path.join(GINDEV_DIR, "logs");

// Ensure directories exist
async function ensureDirs(): Promise<void> {
  await fs.mkdir(GINDEV_DIR, { recursive: true });
  await fs.mkdir(PROVIDERS_DIR, { recursive: true });
  await fs.mkdir(LOGS_DIR, { recursive: true });
}

// Load main config
export async function loadConfig(): Promise<Config> {
  await ensureDirs();
  try {
    const data = await fs.readFile(CONFIG_FILE, "utf-8");
    const parsed = JSON.parse(data);
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return DEFAULT_CONFIG;
  }
}

// Save main config
export async function saveConfig(config: Config): Promise<void> {
  await ensureDirs();
  await fs.writeFile(CONFIG_FILE, JSON.stringify(config, null, 2));
}

// Get provider file path
function getProviderPath(name: string): string {
  return path.join(PROVIDERS_DIR, `${name}.json`);
}

// List all providers
export async function listProviders(): Promise<ProviderConfig[]> {
  await ensureDirs();
  try {
    const files = await fs.readdir(PROVIDERS_DIR);
    const providers: ProviderConfig[] = [];
    for (const file of files) {
      if (file.endsWith(".json")) {
        const data = await fs.readFile(path.join(PROVIDERS_DIR, file), "utf-8");
        providers.push(JSON.parse(data));
      }
    }
    return providers;
  } catch {
    return [];
  }
}

// Get a specific provider
export async function getProvider(name: string): Promise<ProviderConfig | null> {
  await ensureDirs();
  try {
    const data = await fs.readFile(getProviderPath(name), "utf-8");
    return JSON.parse(data);
  } catch {
    return null;
  }
}

// Save a provider
export async function saveProvider(provider: ProviderConfig): Promise<void> {
  await ensureDirs();
  await fs.writeFile(getProviderPath(provider.name), JSON.stringify(provider, null, 2));
}

// Delete a provider
export async function deleteProvider(name: string): Promise<boolean> {
  await ensureDirs();
  try {
    await fs.unlink(getProviderPath(name));
    return true;
  } catch {
    return false;
  }
}

// Get the active provider
export async function getActiveProvider(): Promise<ProviderConfig | null> {
  const config = await loadConfig();
  if (!config.activeProvider) {
    return null;
  }
  return getProvider(config.activeProvider);
}

// Set active provider
export async function setActiveProvider(name: string): Promise<boolean> {
  const provider = await getProvider(name);
  if (!provider) {
    return false;
  }
  const config = await loadConfig();
  config.activeProvider = name;
  await saveConfig(config);
  return true;
}

// Initialize gindev
export async function initGindev(): Promise<void> {
  await ensureDirs();
  const config = await loadConfig();
  if (!config.activeProvider) {
    await saveConfig(DEFAULT_CONFIG);
  }
}

// Legacy aliases for backward compatibility
export type ProviderProfile = ProviderConfig;
export { listProviders as listProfiles };
export { getProvider as getProfile };
export { saveProvider as saveProfile };
export { deleteProvider as deleteProfile };
export { getActiveProvider as getActiveProfile };
export { setActiveProvider as setActiveProfile };