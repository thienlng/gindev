import { Hono } from "hono";
import { getLogEntries, getAllLogEntries, getLogEntry, clearLogEntries, getLogEntriesByTool, getCurrentSession } from "../logs";

const app = new Hono();

// Get current session ID
app.get("/session", (c) => {
  return c.json({ session: getCurrentSession() });
});

// Get all log entries (all tools, all sessions)
app.get("/", (c) => {
  const logs = getAllLogEntries();
  return c.json(logs);
});

// Get current session logs
app.get("/current", (c) => {
  const logs = getLogEntries();
  return c.json({ session: getCurrentSession(), logs });
});

// Get logs by tool
app.get("/tool/:tool", (c) => {
  const tool = c.req.param("tool");
  const logs = getLogEntriesByTool(tool);
  return c.json(logs);
});

// Get a specific log entry
app.get("/:id", (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) {
    return c.json({ error: "Invalid ID" }, 400);
  }
  const log = getLogEntry(id);
  if (!log) {
    return c.json({ error: "Log entry not found" }, 404);
  }
  return c.json(log);
});

// Clear all log entries
app.delete("/", (c) => {
  clearLogEntries();
  return c.json({ success: true });
});

export default app;