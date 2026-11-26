export type BotStatus = 'draft' | 'live' | 'paused';

export type BotModel = 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';

export type ThinkingPreset = 'low' | 'medium' | 'high';

export type WidgetTheme = 'light' | 'dark';

export type WidgetPosition = 'bottom-right' | 'bottom-left';

export interface KnowledgeSnippet {
  id: string;
  title: string;
  content: string;
}

export interface ChatbotConfig {
  id: string;
  name: string;
  role: string;
  welcomeMessage: string;
  placeholder: string;
  systemPrompt: string;
  model: BotModel;
  thinkingPreset: ThinkingPreset;
  starterPrompts: string[];
  knowledgeBase: KnowledgeSnippet[];
  accentColor: string;
  theme: WidgetTheme;
  position: WidgetPosition;
  avatarUrl: string;
  launcherLabel: string;
  allowedOrigins: string[];
  status: BotStatus;
  apiKey: string;
  apiKeyCreatedAt: string;
  requestsCount: number;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UsageLogEntry {
  id: string;
  botId: string;
  botName: string;
  timestamp: string;
  status: 'ok' | 'error';
  latencyMs: number;
  model: string;
  userPreview: string;
  replyPreview: string;
  source: 'studio' | 'api' | 'widget';
}

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
  latencyMs?: number;
  error?: boolean;
}
