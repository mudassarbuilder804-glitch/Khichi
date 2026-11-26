import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Rocket,
  Trash2,
} from 'lucide-react';
import type {
  BotModel,
  BotStatus,
  ChatbotConfig,
  KnowledgeSnippet,
  ThinkingPreset,
  WidgetPosition,
  WidgetTheme,
} from '../types.ts';

type EditorTab = 'identity' | 'knowledge' | 'appearance' | 'deploy';
type CodeTab = 'html' | 'curl' | 'fetch' | 'react';

interface StudioEditorProps {
  bot: ChatbotConfig;
  saving: boolean;
  onSavePatch: (patch: Partial<ChatbotConfig>) => Promise<void>;
  onRotateKey: (botId: string) => Promise<void>;
}

const PROMPT_PRESETS = [
  {
    label: 'Customer Support',
    prompt:
      'You are a friendly, concise customer support specialist. Ground every answer in the provided Knowledge Base. If an issue requires account changes or billing adjustments, instruct the user to contact support@khichi.ai.',
  },
  {
    label: 'Developer Docs',
    prompt:
      'You are a senior developer advocate. Answer API integration questions clearly with concise code examples grounded in the Knowledge Base. Keep responses practical and direct.',
  },
  {
    label: 'Lead Qualifier',
    prompt:
      'You are an inbound solution advisor. Help prospective customers evaluate capabilities, ask 1–2 clarifying questions about team size and timeline, and suggest next steps.',
  },
  {
    label: 'SaaS Onboarding',
    prompt:
      'You are an interactive onboarding guide. Walk new users through setup steps one stage at a time using clear numbered steps.',
  },
];

const ACCENT_PRESETS = [
  { name: 'Cobalt', hex: '#2563EB' },
  { name: 'Emerald', hex: '#059669' },
  { name: 'Slate', hex: '#0F172A' },
  { name: 'Amber', hex: '#D97706' },
  { name: 'Crimson', hex: '#DC2626' },
];

const AVATAR_GALLERY = [
  {
    label: 'Concierge Emblem',
    url: '/src/assets/images/bot_avatar_concierge_1795732242112.jpg',
  },
  {
    label: 'Developer Emblem',
    url: '/src/assets/images/bot_avatar_docs_1795732242040.jpg',
  },
  {
    label: 'Advisor Emblem',
    url: '/src/assets/images/bot_avatar_advisor_1795732242752.jpg',
  },
];

export function StudioEditor({
  bot,
  saving,
  onSavePatch,
  onRotateKey,
}: StudioEditorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('identity');
  const [codeTab, setCodeTab] = useState<CodeTab>('html');
  const [revealKey, setRevealKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [newStarter, setNewStarter] = useState('');
  const [newKbTitle, setNewKbTitle] = useState('');
  const [newKbContent, setNewKbContent] = useState('');
  const [originsText, setOriginsText] = useState(bot.allowedOrigins.join(', '));

  const appOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-khichi-app.run.app';

  function copyText(id: string, value: string) {
    navigator.clipboard.writeText(value);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((current) => (current === id ? null : current));
    }, 1800);
  }

  function maskKey(key: string): string {
    if (key.length <= 14) return key;
    return `${key.slice(0, 11)}••••••••••••••••${key.slice(-4)}`;
  }

  const embedSnippets: Record<CodeTab, string> = {
    html: `<!-- Paste before </body> on your website -->\n<script\n  src="${appOrigin}/widget.js"\n  data-bot-key="${bot.apiKey}"\n  async\n></script>`,
    curl: `curl -X POST "${appOrigin}/api/v1/chat" \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer ${bot.apiKey}" \\\n  -d '{\n    "message": "Hello! What can you help me with?",\n    "history": []\n  }'`,
    fetch: `const response = await fetch("${appOrigin}/api/v1/chat", {\n  method: "POST",\n  headers: {\n    "Content-Type": "application/json",\n    "Authorization": "Bearer ${bot.apiKey}"\n  },\n  body: JSON.stringify({\n    message: userMessage,\n    history: conversationHistory\n  })\n});\n\nconst data = await response.json();\nconsole.log(data.reply);`,
    react: `import { useEffect } from "react";\n\nexport function KhichiChatWidget() {\n  useEffect(() => {\n    const script = document.createElement("script");\n    script.src = "${appOrigin}/widget.js";\n    script.setAttribute("data-bot-key", "${bot.apiKey}");\n    script.async = true;\n    document.body.appendChild(script);\n    return () => { script.remove(); };\n  }, []);\n\n  return null;\n}`,
  };

  function handleAddStarter() {
    const trimmed = newStarter.trim();
    if (!trimmed || bot.starterPrompts.length >= 6) return;
    void onSavePatch({ starterPrompts: [...bot.starterPrompts, trimmed] });
    setNewStarter('');
  }

  function handleRemoveStarter(index: number) {
    const next = bot.starterPrompts.filter((_, idx) => idx !== index);
    void onSavePatch({ starterPrompts: next });
  }

  function handleAddKnowledge() {
    const content = newKbContent.trim();
    if (!content) return;
    const item: KnowledgeSnippet = {
      id: `kb_${Date.now().toString(36)}`,
      title: newKbTitle.trim() || 'Context Snippet',
      content,
    };
    void onSavePatch({ knowledgeBase: [...bot.knowledgeBase, item] });
    setNewKbTitle('');
    setNewKbContent('');
  }

  function handleRemoveKnowledge(id: string) {
    void onSavePatch({
      knowledgeBase: bot.knowledgeBase.filter((item) => item.id !== id),
    });
  }

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Sub-navigation Tabs */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(
            [
              { id: 'identity', label: 'Identity & Behavior' },
              { id: 'knowledge', label: 'Knowledge Base' },
              { id: 'appearance', label: 'Appearance' },
              { id: 'deploy', label: 'Deploy & API Key' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
          {saving ? 'Saving changes...' : 'All changes saved'}
        </span>
      </div>

      {/* Editor Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {activeTab === 'identity' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Chatbot Name
                </label>
                <input
                  type="text"
                  defaultValue={bot.name}
                  key={`name-${bot.id}`}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val && val !== bot.name) void onSavePatch({ name: val });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Role / Subtitle
                </label>
                <input
                  type="text"
                  defaultValue={bot.role}
                  key={`role-${bot.id}`}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val !== bot.role) void onSavePatch({ role: val });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Model
                </label>
                <select
                  value={bot.model}
                  onChange={(e) => void onSavePatch({ model: e.target.value as BotModel })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
                >
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen (Balanced & Fast)</option>
                  <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite (Ultra-Light)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reasoning Depth
                </label>
                <select
                  value={bot.thinkingPreset}
                  disabled={bot.model === 'gemini-3.1-flash-lite'}
                  onChange={(e) =>
                    void onSavePatch({ thinkingPreset: e.target.value as ThinkingPreset })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:border-blue-600"
                >
                  <option value="low">Low Latency (Default)</option>
                  <option value="medium">Medium Reasoning</option>
                  <option value="high">High Reasoning</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-medium text-slate-700">
                  System Instructions
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {PROMPT_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => void onSavePatch({ systemPrompt: preset.prompt })}
                      className="text-[11px] font-medium text-blue-600 hover:text-blue-700 hover:underline px-1.5 py-0.5 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={5}
                key={`prompt-${bot.id}-${bot.systemPrompt.slice(0, 16)}`}
                defaultValue={bot.systemPrompt}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val !== bot.systemPrompt) void onSavePatch({ systemPrompt: val });
                }}
                placeholder="Define tone, boundaries, escalation rules, and response style..."
                className="w-full px-3 py-2.5 text-sm leading-relaxed border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Welcome Message
                </label>
                <textarea
                  rows={2}
                  key={`welcome-${bot.id}`}
                  defaultValue={bot.welcomeMessage}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val !== bot.welcomeMessage) void onSavePatch({ welcomeMessage: val });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Input Placeholder
                </label>
                <input
                  type="text"
                  key={`placeholder-${bot.id}`}
                  defaultValue={bot.placeholder}
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val && val !== bot.placeholder) void onSavePatch({ placeholder: val });
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-slate-700">
                  Suggested Starter Prompts
                </label>
                <span className="text-xs text-slate-500 tabular-nums">
                  {bot.starterPrompts.length} / 6
                </span>
              </div>

              <div className="space-y-2 mb-3">
                {bot.starterPrompts.map((prompt, idx) => (
                  <div
                    key={`${prompt}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700"
                  >
                    <span className="truncate">{prompt}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveStarter(idx)}
                      aria-label="Remove starter prompt"
                      className="text-slate-400 hover:text-red-600 p-1 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newStarter}
                  onChange={(e) => setNewStarter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddStarter();
                    }
                  }}
                  placeholder="Add a quick-reply suggestion..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={handleAddStarter}
                  disabled={!newStarter.trim() || bot.starterPrompts.length >= 6}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </>
        )}

        {activeTab === 'knowledge' && (
          <>
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900">
                  Grounding Knowledge Snippets
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Snippets are injected server-side into the assistant context for every API and widget reply.
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums shrink-0">
                {bot.knowledgeBase.length} / 25
              </span>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {bot.knowledgeBase.length === 0 ? (
                <div className="p-6 text-center text-sm text-slate-500">
                  No knowledge snippets added yet. Add product docs, policies, or FAQs below.
                </div>
              ) : (
                bot.knowledgeBase.map((item) => (
                  <div key={item.id} className="p-4 bg-white flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900">{item.title}</p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-wrap">
                        {item.content}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveKnowledge(item.id)}
                      aria-label={`Delete ${item.title}`}
                      className="text-slate-400 hover:text-red-600 p-1.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-900">Add Context Snippet</p>
              <input
                type="text"
                value={newKbTitle}
                onChange={(e) => setNewKbTitle(e.target.value)}
                placeholder="Snippet title (e.g. Shipping & Returns)"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <textarea
                rows={4}
                value={newKbContent}
                onChange={(e) => setNewKbContent(e.target.value)}
                placeholder="Paste factual policies, pricing details, or product documentation..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={handleAddKnowledge}
                disabled={!newKbContent.trim() || bot.knowledgeBase.length >= 25}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add to Knowledge Base</span>
              </button>
            </div>
          </>
        )}

        {activeTab === 'appearance' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Widget Theme
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['light', 'dark'] as WidgetTheme[]).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => void onSavePatch({ theme })}
                      className={`px-3 py-2.5 text-xs font-medium rounded-lg border capitalize cursor-pointer transition-colors ${
                        bot.theme === theme
                          ? 'border-blue-600 bg-blue-50/60 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {theme} Surface
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Launcher Position
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'bottom-right', label: 'Bottom Right' },
                      { id: 'bottom-left', label: 'Bottom Left' },
                    ] as { id: WidgetPosition; label: string }[]
                  ).map((pos) => (
                    <button
                      key={pos.id}
                      type="button"
                      onClick={() => void onSavePatch({ position: pos.id })}
                      className={`px-3 py-2.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors ${
                        bot.position === pos.id
                          ? 'border-blue-600 bg-blue-50/60 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Accent Color
              </label>
              <div className="flex items-center flex-wrap gap-2.5">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => void onSavePatch({ accentColor: preset.hex })}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                      bot.accentColor.toLowerCase() === preset.hex.toLowerCase()
                        ? 'border-slate-900 bg-slate-50 text-slate-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.name}</span>
                  </button>
                ))}
                <input
                  type="color"
                  aria-label="Custom accent color"
                  value={bot.accentColor}
                  onChange={(e) => void onSavePatch({ accentColor: e.target.value })}
                  className="h-8 w-10 rounded border border-slate-200 bg-white p-0.5 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Floating Launcher Label
              </label>
              <input
                type="text"
                key={`launcher-${bot.id}`}
                defaultValue={bot.launcherLabel}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val && val !== bot.launcherLabel) void onSavePatch({ launcherLabel: val });
                }}
                className="w-full max-w-xs px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Assistant Emblem
              </label>
              <div className="grid grid-cols-3 gap-3">
                {AVATAR_GALLERY.map((item) => {
                  const selected = bot.avatarUrl === item.url;
                  return (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => void onSavePatch({ avatarUrl: item.url })}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-center gap-2.5 ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                      <span className="text-xs font-medium text-slate-800 leading-snug">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'deploy' && (
          <>
            {/* Deployment State */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
              <div>
                <h3 className="font-display font-semibold text-sm text-slate-900">
                  Deployment Status
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only chatbots set to Live accept external widget traffic and API key requests.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                {(['draft', 'live', 'paused'] as BotStatus[]).map((statusOption) => (
                  <button
                    key={statusOption}
                    type="button"
                    onClick={() => void onSavePatch({ status: statusOption })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer transition-colors ${
                      bot.status === statusOption
                        ? statusOption === 'live'
                          ? 'bg-emerald-600 text-white'
                          : statusOption === 'paused'
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {statusOption}
                  </button>
                ))}
              </div>
            </div>

            {/* Chatbot Deployment API Key */}
            <div className="space-y-3 pb-5 border-b border-slate-200">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-semibold text-sm text-slate-900">
                    Chatbot Deployment API Key
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Use this key in your embed script or <span className="font-mono">Authorization: Bearer</span> header.
                  </p>
                </div>
                {bot.status !== 'live' && (
                  <button
                    type="button"
                    onClick={() => void onSavePatch({ status: 'live' })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Deploy Live</span>
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="flex-1 px-3 py-2.5 bg-slate-950 text-slate-100 rounded-lg font-mono text-xs flex items-center justify-between gap-2 overflow-x-auto">
                  <span className="select-all">
                    {revealKey ? bot.apiKey : maskKey(bot.apiKey)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRevealKey((v) => !v)}
                    aria-label={revealKey ? 'Hide key' : 'Reveal key'}
                    className="text-slate-400 hover:text-white p-1 cursor-pointer shrink-0"
                  >
                    {revealKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => copyText('bot-key', bot.apiKey)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  {copiedId === 'bot-key' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Key</span>
                    </>
                  )}
                </button>

                {!confirmRotate ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRotate(true)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Rotate</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRotate(false);
                        void onRotateKey(bot.id);
                      }}
                      className="px-3 py-2.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer whitespace-nowrap"
                    >
                      Confirm Rotate
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRotate(false)}
                      className="px-2.5 py-2.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Allowed Origins */}
            <div className="space-y-2 pb-5 border-b border-slate-200">
              <label className="block text-xs font-medium text-slate-700">
                Allowed Website Origins (comma-separated, or * for any domain)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={originsText}
                  onChange={(e) => setOriginsText(e.target.value)}
                  placeholder="https://yourdomain.com, *"
                  className="flex-1 px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    const list = originsText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    void onSavePatch({ allowedOrigins: list.length ? list : ['*'] });
                  }}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Save Origins
                </button>
              </div>
            </div>

            {/* Integration Snippets */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: 'html', label: 'HTML Embed' },
                      { id: 'curl', label: 'cURL' },
                      { id: 'fetch', label: 'JavaScript' },
                      { id: 'react', label: 'React' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCodeTab(item.id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                        codeTab === item.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => copyText(`snippet-${codeTab}`, embedSnippets[codeTab])}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  {copiedId === `snippet-${codeTab}` ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied Snippet</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Snippet</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto">
                <code>{embedSnippets[codeTab]}</code>
              </pre>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
