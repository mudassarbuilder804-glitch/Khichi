import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  FileEdit,
  KeyRound,
  Layers,
  Menu,
  PauseCircle,
  Plus,
  Rocket,
  Terminal,
  X,
} from 'lucide-react';
import type { BotStatus, ChatbotConfig, UsageLogEntry } from './types.ts';
import { BotAvatar } from './components/BotAvatar.tsx';
import { StudioEditor } from './components/StudioEditor.tsx';
import { LiveChatPreview } from './components/LiveChatPreview.tsx';
import { DeploymentsView } from './components/DeploymentsView.tsx';
import { ApiKeysLogsView } from './components/ApiKeysLogsView.tsx';
import { DocsAndTesterView } from './components/DocsAndTesterView.tsx';

type NavSection = 'studio' | 'deployments' | 'keys' | 'docs';

export default function App() {
  const [bots, setBots] = useState<ChatbotConfig[]>([]);
  const [logs, setLogs] = useState<UsageLogEntry[]>([]);
  const [selectedBotId, setSelectedBotId] = useState<string>('');
  const [activeNav, setActiveNav] = useState<NavSection>('studio');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [creatingBot, setCreatingBot] = useState(false);
  const [newBotName, setNewBotName] = useState('');
  const [newBotRole, setNewBotRole] = useState('');

  const fetchStore = useCallback(async () => {
    try {
      const res = await fetch('/api/bots');
      if (!res.ok) throw new Error('Failed to load workspace data.');
      const data = (await res.json()) as {
        bots: ChatbotConfig[];
        logs: UsageLogEntry[];
      };
      setBots(data.bots);
      setLogs(data.logs);
      setSelectedBotId((prev) => {
        if (prev && data.bots.some((b) => b.id === prev)) return prev;
        return data.bots[0]?.id || '';
      });
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Khichi.Ai backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStore();
  }, [fetchStore]);

  const activeBot = bots.find((b) => b.id === selectedBotId) || bots[0] || null;

  async function handleSavePatch(botId: string, patch: Partial<ChatbotConfig>) {
    setSaving(true);
    try {
      const res = await fetch(`/api/bots/${encodeURIComponent(botId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as { bot?: ChatbotConfig; error?: string };
      if (!res.ok || !data.bot) {
        throw new Error(data.error || 'Failed to save chatbot settings.');
      }
      setBots((prev) => prev.map((b) => (b.id === botId ? data.bot! : b)));
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error saving changes.');
    } finally {
      setSaving(false);
    }
  }

  async function handleRotateKey(botId: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/bots/${encodeURIComponent(botId)}/rotate-key`, {
        method: 'POST',
      });
      const data = (await res.json()) as { bot?: ChatbotConfig; error?: string };
      if (!res.ok || !data.bot) {
        throw new Error(data.error || 'Failed to rotate deployment key.');
      }
      setBots((prev) => prev.map((b) => (b.id === botId ? data.bot! : b)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error rotating key.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteBot(botId: string) {
    try {
      const res = await fetch(`/api/bots/${encodeURIComponent(botId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Failed to delete chatbot.');
      setBots((prev) => {
        const remaining = prev.filter((b) => b.id !== botId);
        if (selectedBotId === botId) {
          setSelectedBotId(remaining[0]?.id || '');
        }
        return remaining;
      });
      setLogs((prev) => prev.filter((l) => l.botId !== botId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete chatbot.');
    }
  }

  async function handleCreateBotSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = newBotName.trim() || 'Custom Assistant';
    const role = newBotRole.trim() || 'Customer AI Assistant';
    setSaving(true);
    try {
      const res = await fetch('/api/bots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          role,
          status: 'draft',
          model: 'gemini-4-hydrogen',
          starterPrompts: [
            'What can you help me with?',
            'Tell me about your services',
          ],
        }),
      });
      const data = (await res.json()) as { bot?: ChatbotConfig; error?: string };
      if (!res.ok || !data.bot) {
        throw new Error(data.error || 'Failed to create chatbot.');
      }
      setBots((prev) => [data.bot!, ...prev]);
      setSelectedBotId(data.bot.id);
      setActiveNav('studio');
      setCreatingBot(false);
      setNewBotName('');
      setNewBotRole('');
      setMobileMenuOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create chatbot.');
    } finally {
      setSaving(false);
    }
  }

  function renderStatusLabel(status: BotStatus) {
    if (status === 'live') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Live</span>
        </span>
      );
    }
    if (status === 'paused') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
          <PauseCircle className="w-3.5 h-3.5" />
          <span>Paused</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
        <FileEdit className="w-3.5 h-3.5" />
        <span>Draft</span>
      </span>
    );
  }

  const navItems: { id: NavSection; label: string; icon: typeof Bot }[] = [
    { id: 'studio', label: 'Chatbot Studio', icon: Bot },
    { id: 'deployments', label: 'Deployments', icon: Layers },
    { id: 'keys', label: 'API Keys & Logs', icon: KeyRound },
    { id: 'docs', label: 'Endpoint & Docs', icon: Terminal },
  ];

  const sectionTitle =
    activeNav === 'studio'
      ? activeBot?.name || 'Chatbot Studio'
      : activeNav === 'deployments'
        ? 'All Deployments'
        : activeNav === 'keys'
          ? 'API Keys & Logs'
          : 'Endpoint Tester & Docs';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <span className="font-display font-bold text-lg tracking-tight text-slate-900 whitespace-nowrap">
          Khichi.Ai
        </span>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Nav */}
      <nav className="p-3 space-y-1 shrink-0" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Saved Chatbots Switcher */}
      <div className="flex-1 min-h-0 flex flex-col border-t border-slate-200 pt-3">
        <div className="px-4 pb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Chatbots</span>
          <button
            type="button"
            onClick={() => setCreatingBot(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-1">
          {bots.map((bot) => {
            const selected = bot.id === activeBot?.id && activeNav === 'studio';
            return (
              <button
                key={bot.id}
                type="button"
                onClick={() => {
                  setSelectedBotId(bot.id);
                  setActiveNav('studio');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-50 text-blue-900 border border-blue-200'
                    : 'text-slate-700 hover:bg-slate-100 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <BotAvatar
                    src={bot.avatarUrl}
                    name={bot.name}
                    accentColor={bot.accentColor}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{bot.name}</p>
                    <p className="text-[11px] text-slate-500 capitalize truncate">
                      {bot.status} · {bot.requestsCount} req
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer Quick Usage Summary */}
      <div className="p-4 border-t border-slate-200 text-xs text-slate-500 flex items-center justify-between shrink-0">
        <span className="inline-flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-slate-400" />
          <span>Live Bots</span>
        </span>
        <span className="font-mono font-medium text-slate-900 tabular-nums">
          {bots.filter((b) => b.status === 'live').length} / {bots.length}
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:h-screen flex bg-[#F8FAFC] text-[#0F172A] overflow-x-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-full">{sidebarContent}</aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-68 max-w-[80vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-full">
        {/* Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline whitespace-nowrap">Khichi.Ai</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {sectionTitle}
              </span>
              {activeNav === 'studio' && activeBot && (
                <>
                  <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden md:inline-flex">{renderStatusLabel(activeBot.status)}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeNav === 'studio' && activeBot ? (
              <button
                type="button"
                onClick={() =>
                  void handleSavePatch(activeBot.id, {
                    status: activeBot.status === 'live' ? 'paused' : 'live',
                  })
                }
                className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeBot.status === 'live'
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{activeBot.status === 'live' ? 'Pause Deployment' : 'Deploy Chatbot'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCreatingBot(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Chatbot</span>
              </button>
            )}
          </div>
        </header>

        {/* Inline Error Banner */}
        {errorMsg && (
          <div className="mx-4 lg:mx-6 mt-4 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center justify-between gap-4 shrink-0">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="font-medium underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 min-h-0 p-4 lg:p-6 overflow-y-auto">
          {loading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="h-8 w-64 bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-24 w-full bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-40 w-full bg-slate-100 rounded-lg animate-pulse" />
              </div>
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="h-12 w-full bg-slate-100 rounded-lg animate-pulse" />
                <div className="h-64 w-full bg-slate-100 rounded-lg animate-pulse" />
              </div>
            </div>
          ) : activeNav === 'studio' && activeBot ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:h-full items-stretch">
              <div className="lg:col-span-7 min-h-[560px] lg:min-h-0 lg:h-full">
                <StudioEditor
                  bot={activeBot}
                  saving={saving}
                  onSavePatch={(patch) => handleSavePatch(activeBot.id, patch)}
                  onRotateKey={handleRotateKey}
                />
              </div>
              <div className="lg:col-span-5 min-h-[560px] lg:min-h-0 lg:h-full">
                <LiveChatPreview bot={activeBot} onMessageComplete={() => void fetchStore()} />
              </div>
            </div>
          ) : activeNav === 'deployments' ? (
            <DeploymentsView
              bots={bots}
              onSelectBot={(id) => {
                setSelectedBotId(id);
                setActiveNav('studio');
              }}
              onCreateBot={() => setCreatingBot(true)}
              onUpdateStatus={(id, status) => handleSavePatch(id, { status })}
              onDeleteBot={handleDeleteBot}
            />
          ) : activeNav === 'keys' ? (
            <ApiKeysLogsView
              bots={bots}
              logs={logs}
              onRotateKey={handleRotateKey}
              onSelectBot={(id) => {
                setSelectedBotId(id);
                setActiveNav('studio');
              }}
            />
          ) : (
            <DocsAndTesterView
              bots={bots}
              selectedBotId={activeBot?.id || ''}
              onMessageComplete={() => void fetchStore()}
            />
          )}
        </main>
      </div>

      {/* Create New Chatbot Modal */}
      {creatingBot && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-slate-900">
                Create New Chatbot
              </h2>
              <button
                type="button"
                onClick={() => setCreatingBot(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBotSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Chatbot Name
                </label>
                <input
                  type="text"
                  required
                  value={newBotName}
                  onChange={(e) => setNewBotName(e.target.value)}
                  placeholder="e.g. Product Onboarding Bot"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Role / Description
                </label>
                <input
                  type="text"
                  value={newBotRole}
                  onChange={(e) => setNewBotRole(e.target.value)}
                  placeholder="e.g. Helps new customers configure SSO"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <p className="text-xs text-slate-500">
                A dedicated Chatbot Deployment Key (<span className="font-mono">kh_bot_...</span>) will be generated automatically.
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreatingBot(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create Chatbot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
