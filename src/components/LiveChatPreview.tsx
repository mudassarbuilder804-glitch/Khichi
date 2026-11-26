import { FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowUp, Code2, MessageSquare, RotateCcw, Terminal } from 'lucide-react';
import type { ChatbotConfig, ChatTurn } from '../types.ts';
import { BotAvatar } from './BotAvatar.tsx';

interface LiveChatPreviewProps {
  bot: ChatbotConfig;
  onMessageComplete: () => void;
}

interface LastTrace {
  endpoint: string;
  authMode: string;
  status: number;
  latencyMs: number;
  payload: Record<string, unknown>;
}

export function LiveChatPreview({ bot, onMessageComplete }: LiveChatPreviewProps) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [viewMode, setViewMode] = useState<'panel' | 'launcher'>('panel');
  const [launcherOpen, setLauncherOpen] = useState(true);
  const [showTrace, setShowTrace] = useState(false);
  const [lastTrace, setLastTrace] = useState<LastTrace | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTurns([]);
    setInput('');
    setLastTrace(null);
  }, [bot.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [turns, sending]);

  async function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const historySnapshot = turns
      .filter((t) => !t.error)
      .map((t) => ({ role: t.role, content: t.content }));

    setTurns((prev) => [...prev, { role: 'user', content: trimmed }]);
    setInput('');
    setSending(true);

    const useKeyAuth = bot.status === 'live';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    };
    const bodyPayload: Record<string, unknown> = {
      message: trimmed,
      history: historySnapshot,
      source: 'studio',
      stream: true,
    };

    if (useKeyAuth) {
      headers.Authorization = `Bearer ${bot.apiKey}`;
    } else {
      bodyPayload.previewBotId = bot.id;
    }

    const started = performance.now();
    try {
      const res = await fetch('/api/v1/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok) {
        const rawText = await res.text();
        let errorMessage = `Request failed (HTTP ${res.status}).`;
        let parsedBody: Record<string, unknown> = { raw: rawText };
        try {
          const json = JSON.parse(rawText) as { error?: string };
          parsedBody = json as Record<string, unknown>;
          if (json.error) errorMessage = json.error;
        } catch {
          if (rawText.trim()) errorMessage = `HTTP ${res.status}: ${rawText.slice(0, 180)}`;
        }
        const elapsed = Math.round(performance.now() - started);
        setLastTrace({
          endpoint: 'POST /api/v1/chat',
          authMode: useKeyAuth
            ? `Authorization: Bearer ${bot.apiKey.slice(0, 12)}...`
            : `Studio Draft Preview (${bot.id})`,
          status: res.status,
          latencyMs: elapsed,
          payload: parsedBody,
        });
        setTurns((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: errorMessage,
            latencyMs: elapsed,
            error: true,
          },
        ]);
        onMessageComplete();
        return;
      }

      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let appended = false;

        const upsertAssistant = (content: string, extra?: Partial<ChatTurn>) => {
          setTurns((prev) => {
            if (!appended) {
              appended = true;
              return [...prev, { role: 'assistant', content, ...extra }];
            }
            const next = [...prev];
            const lastIdx = next.length - 1;
            if (lastIdx >= 0 && next[lastIdx].role === 'assistant') {
              next[lastIdx] = { ...next[lastIdx], content, ...extra };
            }
            return next;
          });
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            let eventName = 'message';
            const dataLines: string[] = [];
            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLines.push(line.slice(5).trim());
              }
            }
            if (dataLines.length === 0) continue;
            const rawData = dataLines.join('\n');
            try {
              const parsed = JSON.parse(rawData) as {
                text?: string;
                reply?: string;
                error?: string;
                status?: number;
                usage?: { latencyMs?: number };
              };

              if (eventName === 'delta' && parsed.text) {
                accumulated += parsed.text;
                upsertAssistant(accumulated);
              } else if (eventName === 'done') {
                const elapsed = Math.round(
                  parsed.usage?.latencyMs ?? performance.now() - started
                );
                const finalText = parsed.reply || accumulated;
                upsertAssistant(finalText, { latencyMs: elapsed });
                setLastTrace({
                  endpoint: 'POST /api/v1/chat (SSE)',
                  authMode: useKeyAuth
                    ? `Authorization: Bearer ${bot.apiKey.slice(0, 12)}...`
                    : `Studio Draft Preview (${bot.id})`,
                  status: 200,
                  latencyMs: elapsed,
                  payload: parsed as Record<string, unknown>,
                });
              } else if (eventName === 'error') {
                const elapsed = Math.round(performance.now() - started);
                const errMsg = parsed.error || 'Error generating response.';
                upsertAssistant(errMsg, { latencyMs: elapsed, error: true });
                setLastTrace({
                  endpoint: 'POST /api/v1/chat (SSE)',
                  authMode: useKeyAuth
                    ? `Authorization: Bearer ${bot.apiKey.slice(0, 12)}...`
                    : `Studio Draft Preview (${bot.id})`,
                  status: parsed.status || 502,
                  latencyMs: elapsed,
                  payload: parsed as Record<string, unknown>,
                });
              }
            } catch {
              // Ignore malformed keepalive fragments
            }
          }
        }
        onMessageComplete();
        return;
      }

      const data = (await res.json()) as {
        reply?: string;
        error?: string;
        usage?: { latencyMs?: number };
      };
      const elapsed = Math.round(data.usage?.latencyMs ?? performance.now() - started);
      setLastTrace({
        endpoint: 'POST /api/v1/chat',
        authMode: useKeyAuth
          ? `Authorization: Bearer ${bot.apiKey.slice(0, 12)}...`
          : `Studio Draft Preview (${bot.id})`,
        status: res.status,
        latencyMs: elapsed,
        payload: data as Record<string, unknown>,
      });
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: data.reply || '',
          latencyMs: elapsed,
        },
      ]);
      onMessageComplete();
    } catch (err) {
      const elapsed = Math.round(performance.now() - started);
      const detail = err instanceof Error ? err.message : 'Network error';
      setTurns((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Connection error reaching /api/v1/chat: ${detail}`,
          latencyMs: elapsed,
          error: true,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void sendPrompt(input);
  }

  const isDark = bot.theme === 'dark';

  const chatWidget = (
    <div
      className={`flex flex-col rounded-xl border overflow-hidden transition-colors duration-150 ${
        viewMode === 'launcher' ? 'w-full max-w-[360px] h-[470px] shadow-xl' : 'w-full h-full'
      } ${
        isDark
          ? 'bg-[#0F172A] border-slate-800 text-slate-100'
          : 'bg-white border-slate-200 text-slate-900'
      }`}
    >
      {/* Header */}
      <div
        className="px-4 py-3.5 text-white flex items-center justify-between gap-3 shrink-0"
        style={{ backgroundColor: bot.accentColor }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <BotAvatar src={bot.avatarUrl} name={bot.name} accentColor={bot.accentColor} size="md" />
          <div className="min-w-0">
            <p className="font-display font-semibold text-sm leading-tight truncate">{bot.name}</p>
            <p className="text-xs text-white/80 truncate mt-0.5">{bot.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setTurns([]);
            setLastTrace(null);
          }}
          title="Reset conversation"
          aria-label="Reset conversation"
          className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {bot.welcomeMessage && (
          <div
            className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
              isDark ? 'bg-slate-800 text-slate-100' : 'bg-slate-100 text-slate-800'
            }`}
          >
            {bot.welcomeMessage}
          </div>
        )}

        {turns.length === 0 && bot.starterPrompts.length > 0 && (
          <div className="pt-1 flex flex-wrap gap-1.5">
            {bot.starterPrompts.map((prompt, index) => (
              <button
                key={`${prompt}-${index}`}
                type="button"
                onClick={() => void sendPrompt(prompt)}
                disabled={sending}
                className={`text-left text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-slate-500'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        {turns.map((turn, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                turn.role === 'user'
                  ? 'text-white'
                  : turn.error
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : isDark
                      ? 'bg-slate-800 text-slate-100'
                      : 'bg-slate-100 text-slate-800'
              }`}
              style={turn.role === 'user' ? { backgroundColor: bot.accentColor } : undefined}
            >
              {turn.content}
            </div>
            {turn.role === 'assistant' && typeof turn.latencyMs === 'number' && (
              <span
                className={`mt-1 text-[11px] font-mono tabular-nums ${
                  isDark ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {turn.latencyMs} ms
              </span>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex items-start">
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
                isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-500'
              }`}
            >
              Generating response...
            </div>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className={`p-3 border-t flex items-center gap-2 shrink-0 ${
          isDark ? 'border-slate-800 bg-[#0F172A]' : 'border-slate-200 bg-white'
        }`}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={bot.placeholder || 'Ask a question...'}
          className={`flex-1 min-w-0 text-sm px-3 py-2 rounded-lg border outline-none transition-colors ${
            isDark
              ? 'bg-slate-900 border-slate-700 text-slate-100 placeholder:text-slate-500 focus:border-blue-500'
              : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white'
          }`}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Send message"
          className="h-9 w-9 rounded-lg text-white flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer transition-opacity"
          style={{ backgroundColor: bot.accentColor }}
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      </form>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Preview Toolbar */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70 shrink-0">
        <div className="flex items-center gap-2 text-xs text-slate-600 min-w-0">
          <span className="font-medium text-slate-900 whitespace-nowrap">Live Preview</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono truncate">{bot.model}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('panel')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'panel'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Panel
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('launcher');
                setLauncherOpen(true);
              }}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'launcher'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Site Embed
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowTrace((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              showTrace
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Trace</span>
          </button>
        </div>
      </div>

      {/* Viewport */}
      <div className="flex-1 min-h-0 p-4 bg-[#F8FAFC] flex flex-col">
        {viewMode === 'panel' ? (
          <div className="flex-1 min-h-0">{chatWidget}</div>
        ) : (
          <div className="relative flex-1 min-h-0 rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
            {/* Simulated Host Page Chrome */}
            <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono">https://your-site.example.com</span>
              <span>Widget Position: {bot.position}</span>
            </div>
            <div className="p-6 space-y-3 text-slate-300 select-none">
              <div className="h-5 w-48 rounded bg-slate-100" />
              <div className="h-3 w-full max-w-md rounded bg-slate-100" />
              <div className="h-3 w-full max-w-sm rounded bg-slate-100" />
            </div>

            <div
              className={`absolute bottom-4 ${
                bot.position === 'bottom-left' ? 'left-4 items-start' : 'right-4 items-end'
              } flex flex-col gap-2.5 max-w-[calc(100%-2rem)]`}
            >
              {launcherOpen && chatWidget}
              <button
                type="button"
                onClick={() => setLauncherOpen((o) => !o)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-white text-xs font-semibold shadow-lg cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: bot.accentColor }}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{bot.launcherLabel || 'Chat with AI'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Optional API Trace Drawer */}
      {showTrace && (
        <div className="border-t border-slate-200 bg-slate-950 text-slate-200 p-3.5 text-xs font-mono shrink-0">
          <div className="flex items-center justify-between gap-4 mb-2 text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <Code2 className="w-3.5 h-3.5 text-blue-400" />
              <span>{lastTrace ? lastTrace.endpoint : 'POST /api/v1/chat'}</span>
            </span>
            {lastTrace && (
              <span className="tabular-nums">
                HTTP {lastTrace.status} · {lastTrace.latencyMs} ms
              </span>
            )}
          </div>
          {lastTrace ? (
            <pre className="overflow-x-auto text-[11px] leading-relaxed text-slate-300 max-h-32">
              {JSON.stringify(
                { auth: lastTrace.authMode, response: lastTrace.payload },
                null,
                2
              )}
            </pre>
          ) : (
            <p className="text-slate-400">
              Send a message above to inspect the live server response and latency.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
