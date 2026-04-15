import { Command } from "commander";
import { startCommand } from "./start";
import { stopCommand } from "./stop";
import { loadConfig } from "../config/index";
import { execSync } from "child_process";

const program = new Command();

program
  .name("gindev")
  .description("CLI tool for managing LLM API proxies with format translation")
  .version("1.0.0");

// Start command
program
  .command("start")
  .description("Start the proxy server")
  .option("-p, --port <number>", "Port to run server on", parseInt)
  .option("-d, --detach", "Run in background (detached mode)")
  .action(startCommand);

// Stop command
program
  .command("stop")
  .description("Stop the running proxy server")
  .action(stopCommand);

// Status command
program
  .command("status")
  .description("Check if server is running")
  .action(async () => {
    const config = await loadConfig();
    const port = config.port;
    try {
      // Only find processes LISTENING on port (not clients)
      const pid = execSync(`lsof -ti :${port} -sTCP:LISTEN`, { encoding: "utf-8" }).trim();
      if (pid) {
        console.log(`Server running on port ${port} (PID: ${pid})`);
      } else {
        console.log(`No server running on port ${port}`);
      }
    } catch {
      console.log(`No server running on port ${port}`);
    }
  });

export default program;