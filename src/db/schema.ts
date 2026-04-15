// TypeScript types for database entities

export interface RequestLogEntry {
  id: number;
  timestamp: number;
  sessionId: string;
  clientSessionId: string | null;
  tool: string;
  userAgent: string | null;
  providerName: string;
  model: string;
  providerType: string;
  requestUrl: string;
  latencyMs: number;
  success: boolean;
  stream: boolean;
  inputTokens: number;
  outputTokens: number;
  errorMessage: string | null;
  // JSON fields (parsed separately)
  originalRequest: unknown;
  translatedRequest: unknown | null;
  originalResponse: unknown | null;
  translatedResponse: unknown | null;
  streamInput: string | null;
  streamOutput: string | null;
  requestHeaders: Record<string, string>;
  clientHeaders: Record<string, string>;
  responseHeaders: Record<string, string> | null;
}

export interface TimeBucket {
  bucketStart: number;
  requestCount: number;
  successCount: number;
  errorCount: number;
  avgLatencyMs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  streamingCount: number;
}

export interface DailyStats {
  date: string;
  requestCount: number;
  successCount: number;
  errorCount: number;
  avgLatencyMs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  toolBreakdown: Record<string, number>;
}

// Input type for inserting a new log
export interface NewRequestLog {
  timestamp: number;
  sessionId: string;
  clientSessionId: string | null;
  tool: string;
  userAgent: string | null;
  providerName: string;
  model: string;
  providerType: string;
  requestUrl: string;
  latencyMs: number;
  success: boolean;
  stream: boolean;
  inputTokens: number;
  outputTokens: number;
  errorMessage: string | null;
  originalRequest: unknown;
  translatedRequest: unknown | null;
  originalResponse: unknown | null;
  translatedResponse: unknown | null;
  streamInput: string | null;
  streamOutput: string | null;
  requestHeaders: Record<string, string>;
  clientHeaders: Record<string, string>;
  responseHeaders: Record<string, string> | null;
}