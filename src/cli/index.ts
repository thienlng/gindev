import { Command } from "commander";
import { initCommand, showConfig, setConfigValue } from "./config";
import {
  addProvider,
  listProviders,
  showProvider,
  updateProvider,
  mapModel,
  unmapModel,
  useProvider,
  removeProvider,
} from "./provider";
import { startCommand } from "./start";

const program = new Command();

program
  .name("gindev")
  .description("CLI tool for managing LLM API proxies with format translation")
  .version("1.0.0");

// Init command
program
  .command("init")
  .description("Initialize GINDEV configuration")
  .action(initCommand);

// Start command
program
  .command("start")
  .description("Start the proxy server")
  .option("-p, --port <number>", "Port to run server on", parseInt)
  .option("--profile <name>", "Provider profile to use")
  .action(startCommand);

// Config commands
const configCmd = program
  .command("config")
  .description("Manage configuration");

configCmd
  .command("show")
  .description("Show current configuration")
  .action(showConfig);

configCmd
  .command("set <key> <value>")
  .description("Set a configuration value")
  .action(setConfigValue);

// Provider commands
const providerCmd = program
  .command("provider")
  .description("Manage provider profiles");

providerCmd
  .command("add <name>")
  .description("Add a new provider profile")
  .requiredOption("-t, --type <type>", "Provider type (openai-compatible or anthropic)")
  .requiredOption("-u, --url <url>", "Base URL for API")
  .requiredOption("-k, --key <key>", "API key")
  .option("-d, --default <model>", "Default model to use")
  .action(addProvider);

providerCmd
  .command("list")
  .description("List all provider profiles")
  .action(listProviders);

providerCmd
  .command("show <name>")
  .description("Show provider details")
  .action(showProvider);

providerCmd
  .command("update <name>")
  .description("Update provider settings")
  .option("-k, --key <key>", "New API key")
  .option("-u, --url <url>", "New base URL")
  .option("-d, --default <model>", "New default model")
  .action(updateProvider);

providerCmd
  .command("map <name> <claudeModel> <providerModel>")
  .description("Map Claude model name to provider model")
  .action(mapModel);

providerCmd
  .command("unmap <name> <claudeModel>")
  .description("Remove model mapping")
  .action(unmapModel);

providerCmd
  .command("use <name>")
  .description("Switch to a provider profile")
  .action(useProvider);

providerCmd
  .command("remove <name>")
  .description("Remove a provider profile")
  .action(removeProvider);

export default program;