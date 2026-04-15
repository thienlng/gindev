// Provider types
export type ProviderType = "openai-compatible" | "anthropic";

export interface ProviderConfig {
  name: string;
  type: ProviderType;
  baseUrl: string;
  apiKey: string;
  headers?: Record<string, string>;
}

// Main config types
export interface Config {
  port: number;
  activeProvider: string;
  logging: boolean;
  host?: string;
  timeout?: number;
}

// Default config
export const DEFAULT_CONFIG: Config = {
  port: 2712,
  activeProvider: "",
  logging: false,
  host: "localhost",
  timeout: 120000,
};