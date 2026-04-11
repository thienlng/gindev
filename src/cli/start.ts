import { startServer } from "../server/index";

export async function startCommand(options: { port?: number }): Promise<void> {
  try {
    await startServer(options.port);
  } catch (error) {
    console.error("Failed to start server:", error);
  }
}