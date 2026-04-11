// Provider profile types
export type ProviderType = "openai-compatible" | "anthropic";

export interface ProviderProfile {
  name: string;
  type: ProviderType;
  baseUrl: string;
  apiKey: string;
  models?: {
    haiku?: string;
    sonnet?: string;
    opus?: string;
  };
  defaultModel?: string;
  headers?: Record<string, string>;
}

// Main config types
export interface Config {
  port: number;
  activeProfile: string;
  logging: boolean;
  host?: string;
  timeout?: number;
}

// Default config
export const DEFAULT_CONFIG: Config = {
  port: 2712,
  activeProfile: "",
  logging: false,
  host: "localhost",
  timeout: 120000,
};