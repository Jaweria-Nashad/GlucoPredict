import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DEFAULT_MCP_SERVER_URL = 'https://workflow01.app.n8n.cloud/mcp/diabetes-mcp';
const PREDICT_TOOL_NAME = 'predict_diabetes';
const MCP_TIMEOUT_MS = 20000;

const ScreeningInputSchema = z.object({
  Pregnancies: z.number().finite().int().min(0).max(20),
  Glucose: z.number().finite().min(40).max(400),
  BloodPressure: z.number().finite().min(30).max(200),
  BMI: z.number().finite().min(10).max(80),
  DiabetesPedigreeFunction: z.number().finite().min(0).max(3),
  Age: z.number().finite().int().min(21).max(100),
});

type ScreeningInput = z.infer<typeof ScreeningInputSchema>;

interface ParsedPrediction {
  probability: number;
  prediction: string;
  threshold: number;
  note: string;
}

interface McpSchemaCache {
  checkedAt: number;
  toolName: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

let cachedSchema: McpSchemaCache | null = null;
const SCHEMA_CACHE_TTL_MS = 5 * 60 * 1000;

function resolveMcpConfig(): { url: URL; source: 'env' | 'default'; authHeader: string | null } {
  const envUrl = process.env.MCP_SERVER_URL?.trim();
  const rawUrl = envUrl && envUrl.length > 0 ? envUrl : DEFAULT_MCP_SERVER_URL;
  const source: 'env' | 'default' = envUrl && envUrl.length > 0 ? 'env' : 'default';

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('MCP_SERVER_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('MCP_SERVER_URL must use http or https.');
  }

  const token = process.env.MCP_AUTH_TOKEN?.trim();
  const authHeader = token && token.length > 0 ? `Bearer ${token}` : null;

  return { url: parsed, source, authHeader };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s.`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function withMcpClient<T>(
  operation: (client: Client, config: ReturnType<typeof resolveMcpConfig>) => Promise<T>
): Promise<T> {
  const config = resolveMcpConfig();
  const headers: Record<string, string> = {};
  if (config.authHeader) {
    headers['Authorization'] = config.authHeader;
  }

  const transport = new StreamableHTTPClientTransport(config.url, {
    requestInit: Object.keys(headers).length > 0 ? { headers } : undefined,
  });
  const client = new Client({ name: 'glucopredict-server', version: '1.0.0' });

  try {
    await withTimeout(client.connect(transport), MCP_TIMEOUT_MS, 'MCP connection');
    return await withTimeout(operation(client, config), MCP_TIMEOUT_MS, 'MCP tool call');
  } finally {
    try {
      await client.close();
    } catch {
      // Ignore close errors on teardown
    }
    try {
      await transport.close();
    } catch {
      // Ignore close errors on teardown
    }
  }
}

function extractPredictionObject(raw: unknown): Record<string, unknown> | null {
  if (raw == null) return null;

  if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = extractPredictionObject(item);
      if (found) return found;
    }
    return null;
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return extractPredictionObject(parsed);
    } catch {
      // Try finding an embedded JSON array or object if wrapped in prose
      const firstBrace = trimmed.indexOf('{');
      const firstBracket = trimmed.indexOf('[');
      let start = -1;
      let end = -1;
      if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
        start = firstBracket;
        end = trimmed.lastIndexOf(']');
      } else if (firstBrace !== -1) {
        start = firstBrace;
        end = trimmed.lastIndexOf('}');
      }
      if (start !== -1 && end > start) {
        try {
          const parsed: unknown = JSON.parse(trimmed.slice(start, end + 1));
          return extractPredictionObject(parsed);
        } catch {
          return null;
        }
      }
      return null;
    }
  }

  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if ('probability' in obj && obj.probability !== undefined) {
      return obj;
    }
    for (const key of ['output', 'result', 'data', 'body', 'response', 'payload']) {
      if (key in obj) {
        const found = extractPredictionObject(obj[key]);
        if (found) return found;
      }
    }
    if ('content' in obj && Array.isArray(obj.content)) {
      for (const entry of obj.content) {
        if (entry && typeof entry === 'object' && 'text' in entry) {
          const found = extractPredictionObject((entry as Record<string, unknown>).text);
          if (found) return found;
        }
      }
    }
  }

  return null;
}

function parsePredictionResponse(toolResult: unknown): ParsedPrediction {
  const resultObj = toolResult as Record<string, unknown> | null;
  if (resultObj && resultObj.isError === true) {
    const errContent = Array.isArray(resultObj.content)
      ? resultObj.content
          .map((item) =>
            item && typeof item === 'object' && 'text' in item
              ? String((item as Record<string, unknown>).text)
              : ''
          )
          .filter(Boolean)
          .join(' ')
      : '';
    throw new Error(errContent || 'The MCP tool returned an error.');
  }

  let candidate: Record<string, unknown> | null = null;
  if (resultObj && Array.isArray(resultObj.content)) {
    for (const item of resultObj.content) {
      if (item && typeof item === 'object' && (item as Record<string, unknown>).type === 'text') {
        const found = extractPredictionObject((item as Record<string, unknown>).text);
        if (found) {
          candidate = found;
          break;
        }
      }
    }
  }

  if (!candidate) {
    candidate = extractPredictionObject(resultObj?.structuredContent ?? toolResult);
  }

  if (!candidate) {
    throw new Error('The prediction server returned an unexpected response format.');
  }

  const probability = Number(candidate.probability);
  const threshold = Number(candidate.threshold);
  const predictionRaw = candidate.prediction;
  const noteRaw = candidate.note;

  if (!Number.isFinite(probability) || probability < 0 || probability > 1) {
    throw new Error('The prediction server returned an invalid probability value.');
  }

  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new Error('The prediction server returned an invalid threshold value.');
  }

  if (predictionRaw === undefined || predictionRaw === null || String(predictionRaw).trim() === '') {
    throw new Error('The prediction server did not return a prediction label.');
  }

  return {
    probability,
    prediction: String(predictionRaw).trim(),
    threshold,
    note: typeof noteRaw === 'string' && noteRaw.trim().length > 0
      ? noteRaw.trim()
      : 'Educational screening demo, not a medical diagnosis.',
  };
}

function validateArgsAgainstSchema(
  args: ScreeningInput,
  inputSchema: Record<string, unknown>
): string | null {
  const required = Array.isArray(inputSchema.required)
    ? inputSchema.required.map((item) => String(item))
    : [];
  const props =
    inputSchema.properties && typeof inputSchema.properties === 'object'
      ? (inputSchema.properties as Record<string, unknown>)
      : {};

  for (const field of required) {
    if (!(field in args)) {
      return `Remote tool schema requires field "${field}".`;
    }
  }
  for (const key of Object.keys(props)) {
    if (key in args) {
      const value = args[key as keyof ScreeningInput];
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return `Invalid numeric value for "${key}".`;
      }
    }
  }
  return null;
}

function mapToolArguments(
  validated: ScreeningInput,
  inputSchema: Record<string, unknown>
): Record<string, number> {
  const props =
    inputSchema.properties && typeof inputSchema.properties === 'object'
      ? (inputSchema.properties as Record<string, unknown>)
      : null;

  if (!props || Object.keys(props).length === 0) {
    return { ...validated };
  }

  const out: Record<string, number> = {};
  for (const key of Object.keys(validated)) {
    if (key in props) {
      out[key] = validated[key as keyof ScreeningInput];
    }
  }
  return Object.keys(out).length > 0 ? out : { ...validated };
}

// ---------- Dataset Loader & Statistical Summary ----------
interface DatasetRow {
  Pregnancies: number;
  Glucose: number | null;
  BloodPressure: number | null;
  SkinThickness: number | null;
  Insulin: number | null;
  BMI: number | null;
  DiabetesPedigreeFunction: number;
  Age: number;
  Outcome: 0 | 1;
}

interface FeatureStats {
  overallMean: number;
  outcome0Mean: number;
  outcome1Mean: number;
  min: number;
  max: number;
  validCount: number;
  missingCount: number;
}

const ZERO_IS_MISSING_FIELDS = new Set([
  'Glucose',
  'BloodPressure',
  'SkinThickness',
  'Insulin',
  'BMI',
]);

const DATASET_FEATURES = [
  'Pregnancies',
  'Glucose',
  'BloodPressure',
  'SkinThickness',
  'Insulin',
  'BMI',
  'DiabetesPedigreeFunction',
  'Age',
  'Outcome',
] as const;

type DatasetFeature = (typeof DATASET_FEATURES)[number];

let cachedDatasetPayload: {
  records: DatasetRow[];
  totalCount: number;
  outcomeCounts: { negative: number; positive: number };
  stats: Record<string, FeatureStats>;
  correlations: Record<string, Record<string, number | null>>;
} | null = null;

function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, v) => acc + v, 0) / values.length;
}

function pearson(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const mx = mean(xs);
  const my = mean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const vx = xs[i] - mx;
    const vy = ys[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom === 0) return null;
  return Number((num / denom).toFixed(3));
}

function loadDataset() {
  if (cachedDatasetPayload) return cachedDatasetPayload;

  const baseDir = path.resolve(__dirname, 'public', 'assets', 'aistudio');
  const csvPath = path.resolve(baseDir, 'diabetes_3c7023e0.csv');
  if (!csvPath.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid dataset path.');
  }

  const raw = fs.readFileSync(csvPath, 'utf8').trim();
  const lines = raw.split(/\r?\n/);
  const headers = lines[0].split(',').map((h) => h.trim());
  const records: DatasetRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const cols = line.split(',').map((c) => Number(c.trim()));
    if (cols.length !== headers.length || cols.some((n) => !Number.isFinite(n))) {
      continue;
    }
    const rowObj: Record<string, number> = {};
    for (let j = 0; j < headers.length; j++) {
      rowObj[headers[j]] = cols[j];
    }

    records.push({
      Pregnancies: rowObj.Pregnancies,
      Glucose: rowObj.Glucose === 0 ? null : rowObj.Glucose,
      BloodPressure: rowObj.BloodPressure === 0 ? null : rowObj.BloodPressure,
      SkinThickness: rowObj.SkinThickness === 0 ? null : rowObj.SkinThickness,
      Insulin: rowObj.Insulin === 0 ? null : rowObj.Insulin,
      BMI: rowObj.BMI === 0 ? null : rowObj.BMI,
      DiabetesPedigreeFunction: rowObj.DiabetesPedigreeFunction,
      Age: rowObj.Age,
      Outcome: rowObj.Outcome === 1 ? 1 : 0,
    });
  }

  const outcomeCounts = {
    negative: records.filter((r) => r.Outcome === 0).length,
    positive: records.filter((r) => r.Outcome === 1).length,
  };

  const stats: Record<string, FeatureStats> = {};
  for (const field of DATASET_FEATURES) {
    if (field === 'Outcome') continue;
    const allVals: number[] = [];
    const vals0: number[] = [];
    const vals1: number[] = [];
    let missingCount = 0;

    for (const row of records) {
      const val = row[field];
      if (val === null) {
        if (ZERO_IS_MISSING_FIELDS.has(field)) missingCount++;
        continue;
      }
      allVals.push(val);
      if (row.Outcome === 0) vals0.push(val);
      else vals1.push(val);
    }

    stats[field] = {
      overallMean: Number(mean(allVals).toFixed(2)),
      outcome0Mean: Number(mean(vals0).toFixed(2)),
      outcome1Mean: Number(mean(vals1).toFixed(2)),
      min: allVals.length ? Math.min(...allVals) : 0,
      max: allVals.length ? Math.max(...allVals) : 0,
      validCount: allVals.length,
      missingCount,
    };
  }

  const correlations: Record<string, Record<string, number | null>> = {};
  for (const f1 of DATASET_FEATURES) {
    correlations[f1] = {};
    for (const f2 of DATASET_FEATURES) {
      if (f1 === f2) {
        correlations[f1][f2] = 1;
        continue;
      }
      const xs: number[] = [];
      const ys: number[] = [];
      for (const row of records) {
        const v1 = row[f1 as DatasetFeature];
        const v2 = row[f2 as DatasetFeature];
        if (v1 !== null && v2 !== null) {
          xs.push(v1);
          ys.push(v2);
        }
      }
      correlations[f1][f2] = pearson(xs, ys);
    }
  }

  cachedDatasetPayload = {
    records,
    totalCount: records.length,
    outcomeCounts,
    stats,
    correlations,
  };
  return cachedDatasetPayload;
}

// ---------- Express App ----------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/mcp/status', async (req: Request, res: Response) => {
  const forceRefresh = req.query.refresh === '1';
  const now = Date.now();

  try {
    const config = resolveMcpConfig();

    if (!forceRefresh && cachedSchema && now - cachedSchema.checkedAt < SCHEMA_CACHE_TTL_MS) {
      res.json({
        connected: true,
        toolName: cachedSchema.toolName,
        toolDescription: cachedSchema.description,
        inputSchema: cachedSchema.inputSchema,
        authConfigured: Boolean(config.authHeader),
        urlSource: config.source,
        host: config.url.host,
        checkedAt: new Date(cachedSchema.checkedAt).toISOString(),
      });
      return;
    }

    const toolInfo = await withMcpClient(async (client) => {
      const list = await client.listTools();
      const target = list.tools.find((t) => t.name === PREDICT_TOOL_NAME);
      if (!target) {
        throw new Error(`Tool "${PREDICT_TOOL_NAME}" was not found on the MCP server.`);
      }
      return {
        name: target.name,
        description: target.description || 'Diabetes risk prediction tool',
        inputSchema: (target.inputSchema ?? {}) as Record<string, unknown>,
      };
    });

    cachedSchema = {
      checkedAt: Date.now(),
      toolName: toolInfo.name,
      description: toolInfo.description,
      inputSchema: toolInfo.inputSchema,
    };

    res.json({
      connected: true,
      toolName: toolInfo.name,
      toolDescription: toolInfo.description,
      inputSchema: toolInfo.inputSchema,
      authConfigured: Boolean(config.authHeader),
      urlSource: config.source,
      host: config.url.host,
      checkedAt: new Date(cachedSchema.checkedAt).toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to reach MCP server.';
    res.status(503).json({
      connected: false,
      toolName: PREDICT_TOOL_NAME,
      error: message,
      checkedAt: new Date().toISOString(),
    });
  }
});

app.post('/api/predict', async (req: Request, res: Response) => {
  const parsedBody = ScreeningInputSchema.safeParse(req.body);
  if (!parsedBody.success) {
    const issues = parsedBody.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'input',
      message: issue.message,
    }));
    res.status(400).json({
      error: 'Please check your input values and try again.',
      issues,
      retryable: false,
    });
    return;
  }

  const inputs = parsedBody.data;

  try {
    const outcome = await withMcpClient(async (client) => {
      const toolsList = await client.listTools();
      const tool = toolsList.tools.find((t) => t.name === PREDICT_TOOL_NAME);
      if (!tool) {
        throw new Error(`The "${PREDICT_TOOL_NAME}" tool is unavailable on the MCP server.`);
      }

      const inputSchema = (tool.inputSchema ?? {}) as Record<string, unknown>;
      cachedSchema = {
        checkedAt: Date.now(),
        toolName: tool.name,
        description: tool.description || 'Diabetes risk prediction tool',
        inputSchema,
      };

      const schemaError = validateArgsAgainstSchema(inputs, inputSchema);
      if (schemaError) {
        throw new Error(schemaError);
      }

      const toolArgs = mapToolArguments(inputs, inputSchema);
      const result = await client.callTool({
        name: PREDICT_TOOL_NAME,
        arguments: toolArgs,
      });

      return parsePredictionResponse(result);
    });

    res.json({
      ...outcome,
      inputs,
      receivedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to retrieve a prediction from the model server.';
    res.status(502).json({
      error: message,
      retryable: true,
    });
  }
});

app.get('/api/dataset', (_req: Request, res: Response) => {
  try {
    const payload = loadDataset();
    res.json(payload);
  } catch {
    res.status(500).json({ error: 'Unable to load the diabetes dataset.' });
  }
});

// ---------- n8n MCP Client Workflow Chat Proxy ----------
const CHAT_TIMEOUT_MS = 35000;
const ChatRequestSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a message.').max(2000, 'Message is too long.'),
  sessionId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{8,128}$/, 'Invalid session identifier.')
    .optional(),
});

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || (a === 169 && b === 254)) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

const DEFAULT_N8N_CHAT_URL =
  'https://workflow01.app.n8n.cloud/webhook/8e43a95e-4c61-4e47-95be-4c4d06f25773/chat';

function resolveChatWebhookConfig(): { url: URL; authHeader: string | null } | null {
  const envUrl = process.env.N8N_CHAT_WEBHOOK_URL?.trim();
  const rawUrl = envUrl && envUrl.length > 0 ? envUrl : DEFAULT_N8N_CHAT_URL;
  if (!rawUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('N8N_CHAT_WEBHOOK_URL is not a valid URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('N8N_CHAT_WEBHOOK_URL must use http or https.');
  }

  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('N8N_CHAT_WEBHOOK_URL must point to a public endpoint.');
  }

  const token = process.env.N8N_CHAT_AUTH_TOKEN?.trim();
  const authHeader = token && token.length > 0 ? `Bearer ${token}` : null;
  return { url: parsed, authHeader };
}

function extractReplyFromObject(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
  if (Array.isArray(raw)) {
    for (const item of raw) {
      const found = extractReplyFromObject(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const key of ['output', 'text', 'reply', 'response', 'message', 'answer']) {
      if (key in obj && typeof obj[key] === 'string' && String(obj[key]).trim().length > 0) {
        return String(obj[key]).trim();
      }
    }
    for (const wrapper of ['data', 'body', 'result', 'payload']) {
      if (wrapper in obj) {
        const found = extractReplyFromObject(obj[wrapper]);
        if (found) return found;
      }
    }
  }
  return null;
}

function parseN8nChatResponse(rawText: string, contentType: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('The n8n chat workflow returned an empty response.');
  }

  // Handle standard JSON responses
  if (contentType.includes('application/json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      const reply = extractReplyFromObject(parsed);
      if (reply) return reply;
    } catch {
      // Fall through to NDJSON streaming check
    }
  }

  // Handle n8n Chat Trigger streaming NDJSON ({ type: "item", content: "..." })
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().startsWith('{'));
  if (lines.length > 0) {
    let assembled = '';
    let matchedStreamItem = false;
    for (const line of lines) {
      try {
        const chunk = JSON.parse(line) as Record<string, unknown>;
        if (chunk.type === 'item' && typeof chunk.content === 'string') {
          assembled += chunk.content;
          matchedStreamItem = true;
        }
      } catch {
        // Ignore malformed lines
      }
    }
    if (matchedStreamItem && assembled.trim().length > 0) {
      return assembled.trim();
    }
  }

  // Plain-text fallback only when response is readable text (not HTML error page)
  if (!trimmed.toLowerCase().startsWith('<!doctype') && !trimmed.toLowerCase().startsWith('<html')) {
    return trimmed;
  }

  throw new Error('The n8n chat workflow returned an unexpected response format.');
}

app.get('/api/chat/status', (_req: Request, res: Response) => {
  try {
    const cfg = resolveChatWebhookConfig();
    if (!cfg) {
      res.json({
        configured: false,
        checkedAt: new Date().toISOString(),
      });
      return;
    }
    res.json({
      configured: true,
      host: cfg.url.host,
      authConfigured: Boolean(cfg.authHeader),
      checkedAt: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({
      configured: false,
      error: err instanceof Error ? err.message : 'Invalid chat webhook configuration.',
      checkedAt: new Date().toISOString(),
    });
  }
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please enter a valid message.',
    });
    return;
  }

  let cfg: ReturnType<typeof resolveChatWebhookConfig>;
  try {
    cfg = resolveChatWebhookConfig();
  } catch (err) {
    res.status(500).json({
      configured: false,
      error: err instanceof Error ? err.message : 'Invalid N8N_CHAT_WEBHOOK_URL configuration.',
    });
    return;
  }

  if (!cfg) {
    res.status(503).json({
      configured: false,
      error:
        'N8N_CHAT_WEBHOOK_URL is not set yet. In your "When chat message received" node, enable "Make Chat Publicly Available" (Embedded Chat mode), copy the Chat URL, and save it in Secrets.',
    });
    return;
  }

  const sessionId = parsed.data.sessionId || `gp_${Date.now()}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHAT_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/plain, */*',
    };
    if (cfg.authHeader) {
      headers['Authorization'] = cfg.authHeader;
    }

    const upstream = await fetch(cfg.url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        action: 'sendMessage',
        sessionId,
        chatInput: parsed.data.message,
      }),
      signal: controller.signal,
    });

    const contentType = upstream.headers.get('content-type') || '';
    const rawText = await upstream.text();

    if (!upstream.ok) {
      throw new Error(
        `n8n chat workflow responded with HTTP ${upstream.status}. Verify the workflow is active and public chat is enabled.`
      );
    }

    const reply = parseN8nChatResponse(rawText, contentType);
    res.json({
      reply,
      sessionId,
      receivedAt: new Date().toISOString(),
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const message = isTimeout
      ? 'The n8n chat workflow timed out. Please retry.'
      : err instanceof Error
        ? err.message
        : 'Unable to reach the n8n chat workflow.';
    res.status(isTimeout ? 504 : 502).json({
      error: message,
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GlucoPredict server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
