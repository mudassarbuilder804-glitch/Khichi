import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  BotModel,
  BotStatus,
  ChatbotConfig,
  KnowledgeSnippet,
  ThinkingPreset,
  UsageLogEntry,
  WidgetPosition,
  WidgetTheme,
} from './src/types.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'khichi-store.json');

interface StoreData {
  bots: ChatbotConfig[];
  logs: UsageLogEntry[];
}

function generateBotKey(): string {
  return `kh_bot_${crypto.randomBytes(20).toString('base64url')}`;
}

function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const bots: ChatbotConfig[] = [
    {
      id: 'bot_concierge',
      name: 'Support Concierge',
      role: 'Customer Operations Assistant',
      welcomeMessage:
        'Hello! I can help with billing, team seats, workspace upgrades, or troubleshooting. What can I assist you with today?',
      placeholder: 'Ask about billing, plans, or account access...',
      systemPrompt:
        'You are the Support Concierge for an enterprise SaaS platform. Answer concisely, politely, and accurately using the provided Knowledge Base. If a question is outside the Knowledge Base, acknowledge what you know and offer to connect the user with human support at support@khichi.ai.',
      model: 'gemini-4-hydrogen',
      thinkingPreset: 'low',
      starterPrompts: [
        'What is your refund policy?',
        'How do team seat upgrades work?',
        'What uptime SLA is included?',
      ],
      knowledgeBase: [
        {
          id: 'kb_1',
          title: 'Refund & Cancellation Policy',
          content:
            'Annual and monthly subscriptions can be cancelled anytime from Workspace Settings. Full refunds are issued within 14 days of initial purchase or renewal upon request.',
        },
        {
          id: 'kb_2',
          title: 'Pricing & Seat Management',
          content:
            'Starter includes 3 seats at $29/month. Growth is $99/month for up to 15 seats with SSO and audit logs. Additional seats are prorated automatically.',
        },
        {
          id: 'kb_3',
          title: 'Uptime & Support SLA',
          content:
            'Production API endpoints maintain a 99.95% uptime SLA with 24/7 priority incident response under 30 minutes for Growth and Enterprise workspaces.',
        },
      ],
      accentColor: '#2563EB',
      theme: 'light',
      position: 'bottom-right',
      avatarUrl: '/src/assets/images/bot_avatar_concierge_1795732242112.jpg',
      launcherLabel: 'Chat with Support',
      allowedOrigins: ['*'],
      status: 'live',
      apiKey: generateBotKey(),
      apiKeyCreatedAt: now,
      requestsCount: 0,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bot_docs',
      name: 'Developer Docs Assistant',
      role: 'API & SDK Integration Guide',
      welcomeMessage:
        'Hi developer. Ask me anything about authentication headers, REST endpoints, webhooks, or widget embedding.',
      placeholder: 'Ask about REST endpoints, auth, or SDKs...',
      systemPrompt:
        'You are a precise technical documentation assistant. Provide clear answers with short, accurate code examples based on the Knowledge Base. Keep explanations focused and developer-friendly.',
      model: 'gemini-4-hydrogen',
      thinkingPreset: 'medium',
      starterPrompts: [
        'How do I authenticate API requests?',
        'Show a curl example for /api/v1/chat',
        'How do I restrict allowed domains?',
      ],
      knowledgeBase: [
        {
          id: 'kb_docs_1',
          title: 'Authentication Header',
          content:
            'Pass your Chatbot Deployment Key in the Authorization header as "Authorization: Bearer kh_bot_..." on every POST /api/v1/chat request.',
        },
        {
          id: 'kb_docs_2',
          title: 'Origin Allowlist',
          content:
            'Configure Allowed Origins in the Deploy tab (e.g. https://app.example.com) to restrict browser widget requests to verified domains, or use * during local testing.',
        },
      ],
      accentColor: '#059669',
      theme: 'dark',
      position: 'bottom-right',
      avatarUrl: '/src/assets/images/bot_avatar_docs_1795732242040.jpg',
      launcherLabel: 'Ask Docs AI',
      allowedOrigins: ['*'],
      status: 'live',
      apiKey: generateBotKey(),
      apiKeyCreatedAt: now,
      requestsCount: 0,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'bot_advisor',
      name: 'Enterprise Sales Advisor',
      role: 'Solution Architecture Qualifier',
      welcomeMessage:
        'Welcome! Tell me a little about your team size and goals, and I can help recommend the right deployment setup.',
      placeholder: 'Tell us about your team size or use case...',
      systemPrompt:
        'You are a consultative Enterprise Sales Advisor. Ask helpful clarifying questions about team size, security requirements, and target launch timeline. Keep responses warm, structured, and concise.',
      model: 'gemini-3.1-flash-lite',
      thinkingPreset: 'low',
      starterPrompts: [
        'Do you support custom domain allowlists?',
        'How fast can we embed on our site?',
        'What models are available?',
      ],
      knowledgeBase: [
        {
          id: 'kb_adv_1',
          title: 'Deployment Timeline',
          content:
            'Teams can configure a custom assistant, copy the generated embed script or deployment key, and go live in under 5 minutes.',
        },
      ],
      accentColor: '#D97706',
      theme: 'light',
      position: 'bottom-left',
      avatarUrl: '/src/assets/images/bot_avatar_advisor_1795732242752.jpg',
      launcherLabel: 'Talk to Advisor',
      allowedOrigins: ['*'],
      status: 'draft',
      apiKey: generateBotKey(),
      apiKeyCreatedAt: now,
      requestsCount: 0,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  return { bots, logs: [] };
}

function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_PATH)) {
      const initial = createInitialStore();
      fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as StoreData;
    if (!Array.isArray(parsed.bots) || !Array.isArray(parsed.logs)) {
      throw new Error('Invalid store format');
    }
    return parsed;
  } catch {
    const initial = createInitialStore();
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function recordChatUsage(
  botId: string,
  entry: Omit<UsageLogEntry, 'id' | 'timestamp'>
): number {
  const store = readStore();
  const now = new Date().toISOString();
  const botIdx = store.bots.findIndex((b) => b.id === botId);
  let totalRequests = 1;
  if (botIdx !== -1) {
    totalRequests =
      entry.status === 'ok'
        ? store.bots[botIdx].requestsCount + 1
        : store.bots[botIdx].requestsCount;
    store.bots[botIdx] = {
      ...store.bots[botIdx],
      requestsCount: totalRequests,
      lastUsedAt: now,
    };
  }
  store.logs.unshift({
    id: generateId('log'),
    timestamp: now,
    ...entry,
  });
  store.logs = store.logs.slice(0, 100);
  writeStore(store);
  return totalRequests;
}

function sanitizeString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function sanitizeColor(value: unknown, fallback = '#2563EB'): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeModel(value: unknown): BotModel {
  if (value === 'gemini-3.1-flash-lite') return 'gemini-3.1-flash-lite';
  return 'gemini-4-hydrogen';
}

function sanitizeThinking(value: unknown): ThinkingPreset {
  if (value === 'medium' || value === 'high') return value;
  return 'low';
}

function sanitizeStatus(value: unknown): BotStatus {
  if (value === 'live' || value === 'paused') return value;
  return 'draft';
}

function sanitizeTheme(value: unknown): WidgetTheme {
  return value === 'dark' ? 'dark' : 'light';
}

function sanitizePosition(value: unknown): WidgetPosition {
  return value === 'bottom-left' ? 'bottom-left' : 'bottom-right';
}

function sanitizeStarterPrompts(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 6);
}

function sanitizeKnowledgeBase(value: unknown): KnowledgeSnippet[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      id: sanitizeString(item.id, 40) || generateId('kb'),
      title: sanitizeString(item.title, 120) || 'Untitled Context',
      content: sanitizeString(item.content, 4000),
    }))
    .filter((item) => item.content.length > 0)
    .slice(0, 25);
}

function sanitizeOrigins(value: unknown): string[] {
  if (!Array.isArray(value)) return ['*'];
  const cleaned = value
    .filter((item): item is string => typeof item === 'string')
    .map((s) => s.trim().slice(0, 200))
    .filter(Boolean)
    .slice(0, 20);
  return cleaned.length > 0 ? cleaned : ['*'];
}

function sanitizeAvatarUrl(value: unknown): string {
  if (typeof value !== 'string') {
    return '/src/assets/images/bot_avatar_concierge_1795732242112.jpg';
  }
  const trimmed = value.trim();
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed.slice(0, 300);
  }
  return '/src/assets/images/bot_avatar_concierge_1795732242112.jpg';
}

function buildSystemInstruction(bot: ChatbotConfig): string {
  const parts: string[] = [
    `Assistant Name: ${bot.name}`,
    `Role: ${bot.role}`,
    '',
    'Core Instructions:',
    bot.systemPrompt || 'You are a helpful AI assistant.',
  ];

  if (bot.knowledgeBase.length > 0) {
    parts.push('', 'Knowledge Base Context (ground your answers in these facts when relevant):');
    for (const snippet of bot.knowledgeBase) {
      parts.push(`--- ${snippet.title} ---`);
      parts.push(snippet.content);
    }
  }

  return parts.join('\n');
}

function getThinkingConfig(model: BotModel, preset: ThinkingPreset) {
  if (model === 'gemini-3.1-flash-lite') {
    return undefined;
  }
  const levelMap: Record<ThinkingPreset, ThinkingLevel> = {
    low: ThinkingLevel.LOW,
    medium: ThinkingLevel.MEDIUM,
    high: ThinkingLevel.HIGH,
  };
  return { thinkingLevel: levelMap[preset] };
}

function isOriginAllowed(allowedOrigins: string[], originHeader: string | undefined): boolean {
  if (!originHeader) return true;
  if (allowedOrigins.includes('*')) return true;
  return allowedOrigins.some((allowed) => {
    try {
      return new URL(allowed).origin === new URL(originHeader).origin;
    } catch {
      return allowed === originHeader;
    }
  });
}

function extractApiKey(req: express.Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const headerKey = req.headers['x-khichi-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  if (req.body && typeof req.body.apiKey === 'string' && req.body.apiKey.trim()) {
    return req.body.apiKey.trim();
  }
  if (typeof req.query.key === 'string' && req.query.key.trim()) {
    return req.query.key.trim();
  }
  return '';
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Open Settings > Secrets in AI Studio and add a valid GEMINI_API_KEY.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: raw };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403') || raw.includes('401')) {
    return {
      status: 403,
      message: 'The configured GEMINI_API_KEY was rejected. Please verify your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit or quota reached on the upstream Gemini API. Please retry shortly or check Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: 'Requested Gemini model was not found. Switch the chatbot model to gemini-4-hydrogen.',
    };
  }
  return { status: 502, message: raw || 'Upstream AI request failed.' };
}

function buildWidgetScript(baseUrl: string): string {
  // Self-contained, XSS-safe Shadow DOM widget script (no innerHTML with untrusted data)
  return `(function () {
  if (window.__khichiWidgetLoaded) return;
  window.__khichiWidgetLoaded = true;

  var scriptEl = document.currentScript;
  if (!scriptEl) {
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      if (scripts[i].src && scripts[i].src.indexOf('/widget.js') !== -1) {
        scriptEl = scripts[i];
        break;
      }
    }
  }

  var apiBase = ${JSON.stringify(baseUrl)};
  var botKey = (scriptEl && scriptEl.getAttribute('data-bot-key')) || '';
  if (!botKey && scriptEl && scriptEl.src) {
    try {
      var parsed = new URL(scriptEl.src, window.location.href);
      botKey = parsed.searchParams.get('key') || '';
      apiBase = parsed.origin;
    } catch (e) {}
  }

  if (!botKey) {
    console.warn('[Khichi.Ai] Missing data-bot-key attribute on widget script.');
    return;
  }

  var host = document.createElement('div');
  host.id = 'khichi-ai-widget-root';
  document.body.appendChild(host);

  var shadow = host.attachShadow({ mode: 'open' });
  var style = document.createElement('style');
  style.textContent = [
    ':host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }',
    '.kh-wrap { position: fixed; bottom: 20px; right: 20px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }',
    '.kh-wrap.left { right: auto; left: 20px; align-items: flex-start; }',
    '.kh-btn { border: none; border-radius: 9999px; padding: 12px 18px; color: #fff; font-size: 14px; font-weight: 600; cursor: pointer; box-shadow: 0 10px 25px rgba(15,23,42,0.18); display: inline-flex; align-items: center; gap: 8px; transition: transform 0.15s ease; }',
    '.kh-btn:hover { transform: translateY(-1px); }',
    '.kh-panel { width: 360px; max-width: calc(100vw - 32px); height: 500px; max-height: calc(100vh - 96px); border-radius: 16px; overflow: hidden; display: none; flex-direction: column; box-shadow: 0 20px 45px rgba(15,23,42,0.22); border: 1px solid #e2e8f0; background: #ffffff; color: #0f172a; }',
    '.kh-panel.dark { background: #0f172a; color: #f8fafc; border-color: #1e293b; }',
    '.kh-panel.open { display: flex; }',
    '.kh-head { padding: 14px 16px; color: #fff; display: flex; align-items: center; justify-content: space-between; gap: 10px; }',
    '.kh-head-title { font-size: 14px; font-weight: 700; margin: 0; }',
    '.kh-head-sub { font-size: 12px; opacity: 0.85; margin: 2px 0 0; }',
    '.kh-close { background: rgba(255,255,255,0.18); border: none; color: #fff; width: 28px; height: 28px; border-radius: 8px; cursor: pointer; font-size: 16px; }',
    '.kh-msgs { flex: 1; overflow-y: auto; padding: 14px; display: flex; flex-direction: column; gap: 10px; }',
    '.kh-msg { max-width: 84%; padding: 10px 12px; border-radius: 12px; font-size: 13.5px; line-height: 1.45; white-space: pre-wrap; word-break: break-word; }',
    '.kh-msg.bot { align-self: flex-start; background: #f1f5f9; color: #0f172a; }',
    '.kh-panel.dark .kh-msg.bot { background: #1e293b; color: #f1f5f9; }',
    '.kh-msg.user { align-self: flex-end; color: #fff; }',
    '.kh-form { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #e2e8f0; }',
    '.kh-panel.dark .kh-form { border-top-color: #1e293b; }',
    '.kh-input { flex: 1; border: 1px solid #cbd5e1; border-radius: 10px; padding: 9px 12px; font-size: 13.5px; outline: none; background: transparent; color: inherit; }',
    '.kh-panel.dark .kh-input { border-color: #334155; }',
    '.kh-send { border: none; border-radius: 10px; padding: 0 14px; color: #fff; font-size: 13px; font-weight: 600; cursor: pointer; }',
    '.kh-send:disabled { opacity: 0.5; cursor: not-allowed; }'
  ].join('\\n');
  shadow.appendChild(style);

  var wrap = document.createElement('div');
  wrap.className = 'kh-wrap';
  shadow.appendChild(wrap);

  var panel = document.createElement('div');
  panel.className = 'kh-panel';
  wrap.appendChild(panel);

  var head = document.createElement('div');
  head.className = 'kh-head';
  head.style.background = '#2563EB';
  panel.appendChild(head);

  var headMeta = document.createElement('div');
  var titleEl = document.createElement('p');
  titleEl.className = 'kh-head-title';
  titleEl.textContent = 'AI Assistant';
  var subEl = document.createElement('p');
  subEl.className = 'kh-head-sub';
  subEl.textContent = 'Powered by Khichi.Ai';
  headMeta.appendChild(titleEl);
  headMeta.appendChild(subEl);
  head.appendChild(headMeta);

  var closeBtn = document.createElement('button');
  closeBtn.className = 'kh-close';
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Close chat');
  closeBtn.textContent = '×';
  head.appendChild(closeBtn);

  var msgsEl = document.createElement('div');
  msgsEl.className = 'kh-msgs';
  panel.appendChild(msgsEl);

  var form = document.createElement('form');
  form.className = 'kh-form';
  panel.appendChild(form);

  var input = document.createElement('input');
  input.className = 'kh-input';
  input.type = 'text';
  input.placeholder = 'Ask a question...';
  form.appendChild(input);

  var sendBtn = document.createElement('button');
  sendBtn.className = 'kh-send';
  sendBtn.type = 'submit';
  sendBtn.style.background = '#2563EB';
  sendBtn.textContent = 'Send';
  form.appendChild(sendBtn);

  var toggleBtn = document.createElement('button');
  toggleBtn.className = 'kh-btn';
  toggleBtn.type = 'button';
  toggleBtn.style.background = '#2563EB';
  toggleBtn.textContent = 'Chat';
  wrap.appendChild(toggleBtn);

  var accent = '#2563EB';
  var history = [];

  function appendMsg(role, text) {
    var el = document.createElement('div');
    el.className = 'kh-msg ' + (role === 'user' ? 'user' : 'bot');
    if (role === 'user') {
      el.style.background = accent;
    }
    el.textContent = text;
    msgsEl.appendChild(el);
    msgsEl.scrollTop = msgsEl.scrollHeight;
    return el;
  }

  toggleBtn.addEventListener('click', function () {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) input.focus();
  });
  closeBtn.addEventListener('click', function () {
    panel.classList.remove('open');
  });

  fetch(apiBase + '/api/v1/widget-config?key=' + encodeURIComponent(botKey))
    .then(function (r) { return r.json(); })
    .then(function (cfg) {
      if (!cfg || cfg.error) {
        appendMsg('bot', (cfg && cfg.error) || 'This chatbot is unavailable.');
        return;
      }
      accent = cfg.accentColor || '#2563EB';
      head.style.background = accent;
      sendBtn.style.background = accent;
      toggleBtn.style.background = accent;
      titleEl.textContent = cfg.name || 'AI Assistant';
      subEl.textContent = cfg.role || 'Khichi.Ai';
      toggleBtn.textContent = cfg.launcherLabel || 'Chat';
      input.placeholder = cfg.placeholder || 'Type a message...';
      if (cfg.theme === 'dark') panel.classList.add('dark');
      if (cfg.position === 'bottom-left') wrap.classList.add('left');
      if (cfg.welcomeMessage) appendMsg('bot', cfg.welcomeMessage);
    })
    .catch(function () {
      appendMsg('bot', 'Unable to connect to Khichi.Ai.');
    });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    appendMsg('user', text);
    sendBtn.disabled = true;
    var pending = appendMsg('bot', 'Thinking...');

    fetch(apiBase + '/api/v1/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + botKey
      },
      body: JSON.stringify({ message: text, history: history, source: 'widget' })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          pending.textContent = (res.data && res.data.error) || 'Error generating reply.';
        } else {
          var reply = (res.data && res.data.reply) || '';
          pending.textContent = reply;
          history.push({ role: 'user', content: text });
          history.push({ role: 'assistant', content: reply });
        }
      })
      .catch(function () {
        pending.textContent = 'Network error reaching chatbot endpoint.';
      })
      .finally(function () {
        sendBtn.disabled = false;
      });
  });
})();`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Management routes (same-origin workspace)
  app.get('/api/bots', (_req, res) => {
    const store = readStore();
    res.json({ bots: store.bots, logs: store.logs });
  });

  app.post('/api/bots', (req, res) => {
    const store = readStore();
    const now = new Date().toISOString();
    const body = req.body && typeof req.body === 'object' ? req.body : {};

    const newBot: ChatbotConfig = {
      id: generateId('bot'),
      name: sanitizeString(body.name, 80) || 'Untitled Chatbot',
      role: sanitizeString(body.role, 100) || 'AI Assistant',
      welcomeMessage:
        sanitizeString(body.welcomeMessage, 500) ||
        'Hello! How can I help you today?',
      placeholder: sanitizeString(body.placeholder, 120) || 'Ask a question...',
      systemPrompt:
        sanitizeString(body.systemPrompt, 4000) ||
        'You are a helpful, accurate AI assistant. Keep answers clear and concise.',
      model: sanitizeModel(body.model),
      thinkingPreset: sanitizeThinking(body.thinkingPreset),
      starterPrompts: sanitizeStarterPrompts(body.starterPrompts),
      knowledgeBase: sanitizeKnowledgeBase(body.knowledgeBase),
      accentColor: sanitizeColor(body.accentColor, '#2563EB'),
      theme: sanitizeTheme(body.theme),
      position: sanitizePosition(body.position),
      avatarUrl: sanitizeAvatarUrl(body.avatarUrl),
      launcherLabel: sanitizeString(body.launcherLabel, 40) || 'Chat with AI',
      allowedOrigins: sanitizeOrigins(body.allowedOrigins),
      status: sanitizeStatus(body.status),
      apiKey: generateBotKey(),
      apiKeyCreatedAt: now,
      requestsCount: 0,
      lastUsedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    store.bots.unshift(newBot);
    writeStore(store);
    res.status(201).json({ bot: newBot });
  });

  app.patch('/api/bots/:id', (req, res) => {
    const store = readStore();
    const idx = store.bots.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Chatbot not found.' });
      return;
    }

    const existing = store.bots[idx];
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const updated: ChatbotConfig = {
      ...existing,
      name: body.name !== undefined ? sanitizeString(body.name, 80) || existing.name : existing.name,
      role: body.role !== undefined ? sanitizeString(body.role, 100) : existing.role,
      welcomeMessage:
        body.welcomeMessage !== undefined
          ? sanitizeString(body.welcomeMessage, 500)
          : existing.welcomeMessage,
      placeholder:
        body.placeholder !== undefined
          ? sanitizeString(body.placeholder, 120) || 'Ask a question...'
          : existing.placeholder,
      systemPrompt:
        body.systemPrompt !== undefined
          ? sanitizeString(body.systemPrompt, 4000)
          : existing.systemPrompt,
      model: body.model !== undefined ? sanitizeModel(body.model) : existing.model,
      thinkingPreset:
        body.thinkingPreset !== undefined
          ? sanitizeThinking(body.thinkingPreset)
          : existing.thinkingPreset,
      starterPrompts:
        body.starterPrompts !== undefined
          ? sanitizeStarterPrompts(body.starterPrompts)
          : existing.starterPrompts,
      knowledgeBase:
        body.knowledgeBase !== undefined
          ? sanitizeKnowledgeBase(body.knowledgeBase)
          : existing.knowledgeBase,
      accentColor:
        body.accentColor !== undefined
          ? sanitizeColor(body.accentColor, existing.accentColor)
          : existing.accentColor,
      theme: body.theme !== undefined ? sanitizeTheme(body.theme) : existing.theme,
      position:
        body.position !== undefined ? sanitizePosition(body.position) : existing.position,
      avatarUrl:
        body.avatarUrl !== undefined ? sanitizeAvatarUrl(body.avatarUrl) : existing.avatarUrl,
      launcherLabel:
        body.launcherLabel !== undefined
          ? sanitizeString(body.launcherLabel, 40) || 'Chat with AI'
          : existing.launcherLabel,
      allowedOrigins:
        body.allowedOrigins !== undefined
          ? sanitizeOrigins(body.allowedOrigins)
          : existing.allowedOrigins,
      status: body.status !== undefined ? sanitizeStatus(body.status) : existing.status,
      updatedAt: new Date().toISOString(),
    };

    store.bots[idx] = updated;
    writeStore(store);
    res.json({ bot: updated });
  });

  app.post('/api/bots/:id/rotate-key', (req, res) => {
    const store = readStore();
    const idx = store.bots.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Chatbot not found.' });
      return;
    }
    const now = new Date().toISOString();
    store.bots[idx] = {
      ...store.bots[idx],
      apiKey: generateBotKey(),
      apiKeyCreatedAt: now,
      updatedAt: now,
    };
    writeStore(store);
    res.json({ bot: store.bots[idx] });
  });

  app.delete('/api/bots/:id', (req, res) => {
    const store = readStore();
    const exists = store.bots.some((b) => b.id === req.params.id);
    if (!exists) {
      res.status(404).json({ error: 'Chatbot not found.' });
      return;
    }
    store.bots = store.bots.filter((b) => b.id !== req.params.id);
    store.logs = store.logs.filter((l) => l.botId !== req.params.id);
    writeStore(store);
    res.json({ deleted: true });
  });

  // Public CORS middleware for deployed widget & deployment-key API endpoints
  app.use(['/api/v1/chat', '/api/v1/widget-config', '/widget.js'], (req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Khichi-Key');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Live embeddable widget script
  app.get('/widget.js', (req, res) => {
    const protocol = req.protocol || 'https';
    const host = req.get('host') || `localhost:${PORT}`;
    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/$/, '')
      : `${protocol}://${host}`;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buildWidgetScript(baseUrl));
  });

  // Public non-secret widget config endpoint
  app.get('/api/v1/widget-config', (req, res) => {
    const key = extractApiKey(req);
    if (!key) {
      res.status(401).json({ error: 'Missing chatbot deployment key.' });
      return;
    }
    const store = readStore();
    const bot = store.bots.find((b) => b.apiKey === key);
    if (!bot) {
      res.status(401).json({ error: 'Invalid chatbot deployment key.' });
      return;
    }
    if (bot.status !== 'live') {
      res.status(403).json({
        error: `Chatbot "${bot.name}" is currently ${bot.status}. Deploy it to Live in Khichi.Ai to enable public embeds.`,
      });
      return;
    }
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (!isOriginAllowed(bot.allowedOrigins, origin)) {
      res.status(403).json({ error: 'Origin is not in this chatbot allowedOrigins list.' });
      return;
    }
    res.json({
      id: bot.id,
      name: bot.name,
      role: bot.role,
      welcomeMessage: bot.welcomeMessage,
      placeholder: bot.placeholder,
      starterPrompts: bot.starterPrompts,
      accentColor: bot.accentColor,
      theme: bot.theme,
      position: bot.position,
      avatarUrl: bot.avatarUrl,
      launcherLabel: bot.launcherLabel,
    });
  });

  // Deployed Chatbot Chat Endpoint (authenticated via Chatbot Deployment Key OR Studio previewBotId)
  app.post('/api/v1/chat', async (req, res) => {
    const startedAt = Date.now();
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const message = sanitizeString(body.message, 4000);
    if (!message) {
      res.status(400).json({ error: 'Request body must include a non-empty "message" string.' });
      return;
    }

    const store = readStore();
    const apiKey = extractApiKey(req);
    const previewBotId = sanitizeString(body.previewBotId, 60);
    const source: 'studio' | 'api' | 'widget' =
      body.source === 'widget' ? 'widget' : previewBotId ? 'studio' : 'api';

    let bot: ChatbotConfig | undefined;
    if (apiKey) {
      bot = store.bots.find((b) => b.apiKey === apiKey);
      if (!bot) {
        res.status(401).json({ error: 'Invalid chatbot deployment key.' });
        return;
      }
      if (bot.status !== 'live' && source !== 'studio') {
        res.status(403).json({
          error: `Chatbot "${bot.name}" is currently ${bot.status}. Set status to Live before sending production API requests.`,
        });
        return;
      }
      const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
      if (source !== 'studio' && !isOriginAllowed(bot.allowedOrigins, origin)) {
        res.status(403).json({ error: 'Origin is not permitted by this chatbot allowedOrigins setting.' });
        return;
      }
    } else if (previewBotId) {
      bot = store.bots.find((b) => b.id === previewBotId);
      if (!bot) {
        res.status(404).json({ error: 'Preview chatbot not found.' });
        return;
      }
    } else {
      res.status(401).json({
        error: 'Authentication required. Supply Authorization: Bearer <chatbot_deployment_key>.',
      });
      return;
    }

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-16) : [];
    const geminiHistory = rawHistory
      .filter(
        (turn: unknown): turn is { role: string; content: string } =>
          Boolean(turn) &&
          typeof turn === 'object' &&
          typeof (turn as { content?: unknown }).content === 'string' &&
          ((turn as { role?: unknown }).role === 'user' ||
            (turn as { role?: unknown }).role === 'assistant')
      )
      .map((turn: { role: string; content: string }) => ({
        role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: turn.content.slice(0, 4000) }],
      }));

    const wantsStream =
      body.stream === true ||
      (typeof req.headers.accept === 'string' &&
        req.headers.accept.includes('text/event-stream'));

    if (wantsStream) {
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();

      const writeSse = (event: string, payload: unknown) => {
        if (!res.writableEnded) {
          res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
        }
      };

      writeSse('start', { botId: bot.id, model: bot.model });

      const keepAlive = setInterval(() => {
        if (!res.writableEnded) {
          res.write(': keepalive\n\n');
        }
      }, 4000);

      try {
        const ai = getGeminiClient();
        const thinkingConfig = getThinkingConfig(bot.model, bot.thinkingPreset);
        const chat = ai.chats.create({
          model: bot.model,
          history: geminiHistory,
          config: {
            systemInstruction: buildSystemInstruction(bot),
            ...(thinkingConfig ? { thinkingConfig } : {}),
          },
        });

        const streamResponse = await chat.sendMessageStream({ message });
        let fullReply = '';
        for await (const chunk of streamResponse) {
          const piece = chunk.text ?? '';
          if (piece) {
            fullReply += piece;
            writeSse('delta', { text: piece });
          }
        }

        const reply = fullReply.trim() || 'No response text was returned.';
        const latencyMs = Date.now() - startedAt;
        const totalRequests = recordChatUsage(bot.id, {
          botId: bot.id,
          botName: bot.name,
          status: 'ok',
          latencyMs,
          model: bot.model,
          userPreview: message.slice(0, 90),
          replyPreview: reply.slice(0, 110),
          source,
        });

        writeSse('done', {
          reply,
          bot: {
            id: bot.id,
            name: bot.name,
            model: bot.model,
            status: bot.status,
          },
          usage: {
            latencyMs,
            totalRequests,
          },
        });
      } catch (err) {
        const formatted = formatGeminiError(err);
        const latencyMs = Date.now() - startedAt;
        recordChatUsage(bot.id, {
          botId: bot.id,
          botName: bot.name,
          status: 'error',
          latencyMs,
          model: bot.model,
          userPreview: message.slice(0, 90),
          replyPreview: formatted.message.slice(0, 110),
          source,
        });
        writeSse('error', { status: formatted.status, error: formatted.message });
      } finally {
        clearInterval(keepAlive);
        if (!res.writableEnded) {
          res.end();
        }
      }
      return;
    }

    try {
      const ai = getGeminiClient();
      const thinkingConfig = getThinkingConfig(bot.model, bot.thinkingPreset);
      const chat = ai.chats.create({
        model: bot.model,
        history: geminiHistory,
        config: {
          systemInstruction: buildSystemInstruction(bot),
          ...(thinkingConfig ? { thinkingConfig } : {}),
        },
      });

      const response = await chat.sendMessage({ message });
      const reply = (response.text ?? '').trim() || 'No response text was returned.';
      const latencyMs = Date.now() - startedAt;

      const totalRequests = recordChatUsage(bot.id, {
        botId: bot.id,
        botName: bot.name,
        status: 'ok',
        latencyMs,
        model: bot.model,
        userPreview: message.slice(0, 90),
        replyPreview: reply.slice(0, 110),
        source,
      });

      res.json({
        reply,
        bot: {
          id: bot.id,
          name: bot.name,
          model: bot.model,
          status: bot.status,
        },
        usage: {
          latencyMs,
          totalRequests,
        },
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      const latencyMs = Date.now() - startedAt;

      recordChatUsage(bot.id, {
        botId: bot.id,
        botName: bot.name,
        status: 'error',
        latencyMs,
        model: bot.model,
        userPreview: message.slice(0, 90),
        replyPreview: formatted.message.slice(0, 110),
        source,
      });

      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    }
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Khichi.Ai server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Khichi.Ai server:', err);
  process.exit(1);
});
