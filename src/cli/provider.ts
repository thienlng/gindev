import {
  listProfiles,
  getProfile,
  saveProfile,
  deleteProfile,
  setActiveProfile,
  loadConfig,
  saveConfig,
} from "../config/index";
import { ProviderProfile, ProviderType } from "../config/schema";

export async function addProvider(
  name: string,
  options: {
    type: string;
    url: string;
    key: string;
    default?: string;
  }
): Promise<void> {
  // Check if profile already exists
  const existing = await getProfile(name);
  if (existing) {
    console.error(`Profile "${name}" already exists. Use 'gindev provider update' to modify it.`);
    return;
  }

  const profile: ProviderProfile = {
    name,
    type: options.type as ProviderType,
    baseUrl: options.url,
    apiKey: options.key,
    defaultModel: options.default,
  };

  await saveProfile(profile);
  console.log(`Provider "${name}" added successfully.`);
  console.log(`  Type: ${profile.type}`);
  console.log(`  Base URL: ${profile.baseUrl}`);

  // If no active profile, set this as active
  const config = await loadConfig();
  if (!config.activeProfile) {
    await setActiveProfile(name);
    console.log(`\n"${name}" set as active provider.`);
  }
}

export async function listProviders(): Promise<void> {
  const profiles = await listProfiles();
  const config = await loadConfig();

  if (profiles.length === 0) {
    console.log("No providers configured.");
    console.log("Add one with: gindev provider add <name> --type <type> --url <url> --key <key>");
    return;
  }

  console.log("Available Providers:\n");
  for (const profile of profiles) {
    const active = profile.name === config.activeProfile ? " [ACTIVE]" : "";
    console.log(`  ${profile.name}${active}`);
    console.log(`    Type: ${profile.type}`);
    console.log(`    Base URL: ${profile.baseUrl}`);
    if (profile.models) {
      console.log(`    Models:`);
      if (profile.models.haiku) console.log(`      haiku → ${profile.models.haiku}`);
      if (profile.models.sonnet) console.log(`      sonnet → ${profile.models.sonnet}`);
      if (profile.models.opus) console.log(`      opus → ${profile.models.opus}`);
    }
    if (profile.defaultModel) console.log(`    Default: ${profile.defaultModel}`);
    console.log();
  }
}

export async function showProvider(name: string): Promise<void> {
  const profile = await getProfile(name);

  if (!profile) {
    console.error(`Provider "${name}" not found.`);
    return;
  }

  console.log(`Provider: ${profile.name}\n`);
  console.log(`  Type: ${profile.type}`);
  console.log(`  Base URL: ${profile.baseUrl}`);
  console.log(`  API Key: ${profile.apiKey.substring(0, 8)}...${profile.apiKey.substring(profile.apiKey.length - 4)}`);

  if (profile.models) {
    console.log(`  Model Mappings:`);
    if (profile.models.haiku) console.log(`    haiku → ${profile.models.haiku}`);
    if (profile.models.sonnet) console.log(`    sonnet → ${profile.models.sonnet}`);
    if (profile.models.opus) console.log(`    opus → ${profile.models.opus}`);
  }

  if (profile.defaultModel) console.log(`  Default Model: ${profile.defaultModel}`);
  if (profile.headers) console.log(`  Custom Headers: ${JSON.stringify(profile.headers)}`);
}

export async function updateProvider(
  name: string,
  options: {
    key?: string;
    url?: string;
    default?: string;
  }
): Promise<void> {
  const profile = await getProfile(name);

  if (!profile) {
    console.error(`Provider "${name}" not found.`);
    return;
  }

  if (options.key) profile.apiKey = options.key;
  if (options.url) profile.baseUrl = options.url;
  if (options.default) profile.defaultModel = options.default;

  await saveProfile(profile);
  console.log(`Provider "${name}" updated.`);
}

export async function mapModel(
  name: string,
  claudeModel: string,
  providerModel: string
): Promise<void> {
  const profile = await getProfile(name);

  if (!profile) {
    console.error(`Provider "${name}" not found.`);
    return;
  }

  const validModels = ["haiku", "sonnet", "opus"];
  if (!validModels.includes(claudeModel)) {
    console.error(`Invalid Claude model: ${claudeModel}`);
    console.log(`Valid options: ${validModels.join(", ")}`);
    return;
  }

  profile.models = profile.models || {};
  profile.models[claudeModel as keyof typeof profile.models] = providerModel;

  await saveProfile(profile);
  console.log(`Mapped ${claudeModel} → ${providerModel} for "${name}"`);
}

export async function unmapModel(name: string, claudeModel: string): Promise<void> {
  const profile = await getProfile(name);

  if (!profile) {
    console.error(`Provider "${name}" not found.`);
    return;
  }

  if (!profile.models?.[claudeModel as keyof typeof profile.models]) {
    console.log(`No mapping for ${claudeModel} in "${name}"`);
    return;
  }

  delete profile.models![claudeModel as keyof typeof profile.models];
  await saveProfile(profile);
  console.log(`Removed mapping for ${claudeModel} from "${name}"`);
}

export async function useProvider(name: string): Promise<void> {
  const success = await setActiveProfile(name);

  if (!success) {
    console.error(`Provider "${name}" not found.`);
    return;
  }

  console.log(`Switched to provider "${name}"`);
}

export async function removeProvider(name: string): Promise<void> {
  const profile = await getProfile(name);

  if (!profile) {
    console.error(`Provider "${name}" not found.`);
    return;
  }

  const config = await loadConfig();
  if (config.activeProfile === name) {
    config.activeProfile = "";
    await saveConfig(config);
    console.log(`"${name}" was the active provider. No provider is now active.`);
  }

  await deleteProfile(name);
  console.log(`Provider "${name}" removed.`);
}