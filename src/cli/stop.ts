import { readFileSync, unlinkSync, existsSync } from "fs";
import { join } from "path";
import os from "os";
import { execSync } from "child_process";

const GINDEV_DIR = join(os.homedir(), ".gindev");
const PID_FILE = join(GINDEV_DIR, "server.pid");

export async function stopCommand() {
  // Check if PID file exists
  if (!existsSync(PID_FILE)) {
    console.log("No GINDEV server running (PID file not found)");
    return;
  }

  // Read the PID from file
  const pid = readFileSync(PID_FILE, "utf-8").trim();

  if (!pid) {
    console.log("No GINDEV server running (PID file empty)");
    unlinkSync(PID_FILE);
    return;
  }

  try {
    // Check if the process is actually running and is GINDEV
    // Verify by checking the full command line contains gindev/dist/index.js
    const processArgs = execSync(`ps -p ${pid} -o args=`, { encoding: "utf-8" }).trim();

    // Check if it's a GINDEV server process (running dist/index.js)
    if (!processArgs.includes("dist/index.js") && !processArgs.includes("gindev")) {
      console.log(`PID ${pid} is not a GINDEV server process`);
      console.log(`Process: ${processArgs}`);
      unlinkSync(PID_FILE);
      return;
    }

    // Kill the specific GINDEV process
    execSync(`kill ${pid}`, { encoding: "utf-8" });
    console.log(`GINDEV server stopped (PID: ${pid})`);

    // Remove PID file
    unlinkSync(PID_FILE);
  } catch (error) {
    // Process not found - already stopped
    console.log("GINDEV server already stopped");
    unlinkSync(PID_FILE);
  }
}