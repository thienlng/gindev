import { startServer } from "../server/index";

export async function startCommand(options: { port?: number; profile?: string }): Promise<void> {
  // If profile specified, switch to it first
  if (options.profile) {
    const { setActiveProfile } = await import("../config/index");
    const success = await setActiveProfile(options.profile);
    if (!success) {
      console.error(`Provider "${options.profile}" not found.`);
      console.log("Run 'gindev provider list' to see available providers.");
      return;
    }
    console.log(`Using provider: ${options.profile}`);
  }

  try {
    await startServer(options.port);
  } catch (error) {
    console.error("Failed to start server:", error);
  }
}