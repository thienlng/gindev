import { Command } from "commander";
import { startCommand } from "./start";

const program = new Command();

program
  .name("gindev")
  .description("CLI tool for managing LLM API proxies with format translation")
  .version("1.0.0");

// Only start command
program
  .command("start")
  .description("Start the proxy server")
  .option("-p, --port <number>", "Port to run server on", parseInt)
  .action(startCommand);

export default program;