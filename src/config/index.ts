import { Config, ProviderProfile, DEFAULT_CONFIG } from "./schema";
import * as fs from "fs/promises";
import * as path from "path";
import { z } from "zod";
import os from "os";

const GINDEV_DIR = path.join(os.homedir(), ".gindev");
const CONFIG_FILE = path.join(GINDEV_DIR, "config.json");
const PROFILES_DIR = path.join(GINDEV_DIR, "profiles");
const LOGS_DIR = path.join(GINDEV_DIR, "logs");

// Ensure directories exist
async function ensureDirs(): Promise<void> {
  await fs.mkdir(GINDEV_DIR, { recursive: true });
  await fs.mkdir(PROFILES_DIR, { recursive: true });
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

// Get profile file path
function getProfilePath(name: string): string {
  return path.join(PROFILES_DIR, `${name}.json`);
}

// List all profiles
export async function listProfiles(): Promise<ProviderProfile[]> {
  await ensureDirs();
  try {
    const files = await fs.readdir(PROFILES_DIR);
    const profiles: ProviderProfile[] = [];
    for (const file of files) {
      if (file.endsWith(".json")) {
        const data = await fs.readFile(path.join(PROFILES_DIR, file), "utf-8");
        profiles.push(JSON.parse(data));
      }
    }
    return profiles;
  } catch {
    return [];
  }
}

// Get a specific profile
export async function getProfile(name: string): Promise<ProviderProfile | null> {
  await ensureDirs();
  try {
    const data = await fs.readFile(getProfilePath(name), "utf-8");
    return JSON.parse(data);
  } catch {
    return null;
  }
}

// Save a profile
export async function saveProfile(profile: ProviderProfile): Promise<void> {
  await ensureDirs();
  await fs.writeFile(getProfilePath(profile.name), JSON.stringify(profile, null, 2));
}

// Delete a profile
export async function deleteProfile(name: string): Promise<boolean> {
  await ensureDirs();
  try {
    await fs.unlink(getProfilePath(name));
    return true;
  } catch {
    return false;
  }
}

// Get the active profile
export async function getActiveProfile(): Promise<ProviderProfile | null> {
  const config = await loadConfig();
  if (!config.activeProfile) {
    return null;
  }
  return getProfile(config.activeProfile);
}

// Set active profile
export async function setActiveProfile(name: string): Promise<boolean> {
  const profile = await getProfile(name);
  if (!profile) {
    return false;
  }
  const config = await loadConfig();
  config.activeProfile = name;
  await saveConfig(config);
  return true;
}

// Initialize gindev
export async function initGindev(): Promise<void> {
  await ensureDirs();
  const config = await loadConfig();
  if (!config.activeProfile) {
    await saveConfig(DEFAULT_CONFIG);
  }
}