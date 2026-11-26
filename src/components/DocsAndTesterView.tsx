import { FormEvent, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import type { ChatbotConfig } from '../types.ts';

interface DocsAndTesterViewProps {
  bots: ChatbotConfig[];
  selectedBotId: string;
  onMessageComplete: () => void;
}

export function DocsAndTesterView({
  bots,
  selectedBotId,
  onMessageComplete,
}: DocsAndTesterViewProps) {
  const initialBot = bots.find((b) => b.id === selectedBotId) || bots[0];
  const [targetKey, setTargetKey] = useState(initialBot?.apiKey || '');
  const [message, setMessage] = useState('What plans or services do you offer?');
  const [running, setRunning] = useState(false);
  const [responseState, setResponseState] = useState<{
    status: number;
    latencyMs: number;
    body: unknown;
  } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const appOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-khichi-app.run.app';

  function copySnippet(id: string, text: string) {
    navigator.clipboard.writeText(text);
    setCopied(id);
    window.setTimeout(() => {
      setCopied((c) => (c === id ? null : c));
    }, 1800);
  }

  async function handleRunTest(e: FormEvent) {
    e.preventDefault();
    if (!targetKey.trim() || !message.trim() || running) return;
    setRunning(true);
    const started = performance.now();

    try {
      const res = await fetch('/api/v1/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${targetKey.trim()}`,
        },
        body: JSON.stringify({
          message: message.trim(),
          history: [],
          source: 'api',
        }),
      });
      const rawText = await res.text();
      let parsedBody: unknown = rawText;
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        parsedBody = { raw: rawText || `HTTP ${res.status}` };
      }
      setResponseState({
        status: res.status,
        latencyMs: Math.round(performance.now() - started),
        body: parsedBody,
      });
      onMessageComplete();
    } catch (err) {
      setResponseState({
        status: 0,
        latencyMs: Math.round(performance.now() - started),
        body: { error: err instanceof Error ? err.message : 'Network error' },
      });
    } finally {
      setRunning(false);
    }
  }

  const matchedBot = bots.find((b) => b.apiKey === targetKey.trim());

  const widgetSnippet = `<script\n  src="${appOrigin}/widget.js"\n  data-bot-key="${targetKey || 'kh_bot_your_key'}"\n  async\n></script>`;
  const restSnippet = `POST ${appOrigin}/api/v1/chat\nAuthorization: Bearer ${targetKey || 'kh_bot_your_key'}\nContent-Type: application/json\n\n{\n  "message": ${JSON.stringify(message)},\n  "history": []\n}`;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Interactive Endpoint Tester */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900">
            Live API Endpoint Tester
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify any Live chatbot deployment key directly against <span className="font-mono">POST /api/v1/chat</span>.
          </p>
        </div>

        <form onSubmit={handleRunTest} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Select Chatbot Preset
            </label>
            <select
              value={matchedBot?.id || ''}
              onChange={(e) => {
                const found = bots.find((b) => b.id === e.target.value);
                if (found) setTargetKey(found.apiKey);
              }}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="" disabled>
                Choose a chatbot...
              </option>
              {bots.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Authorization Bearer Key (Chatbot Deployment Key)
            </label>
            <input
              type="text"
              value={targetKey}
              onChange={(e) => setTargetKey(e.target.value)}
              placeholder="kh_bot_..."
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Message Payload
            </label>
            <textarea
              rows={3}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              {matchedBot && matchedBot.status !== 'live'
                ? `Note: "${matchedBot.name}" is ${matchedBot.status}. Deploy it to Live to allow API requests.`
                : 'Authenticates via Authorization: Bearer header.'}
            </span>
            <button
              type="submit"
              disabled={running || !targetKey.trim() || !message.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{running ? 'Sending...' : 'Send Request'}</span>
            </button>
          </div>
        </form>

        {responseState && (
          <div className="border-t border-slate-200 pt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span
                className={`font-mono font-medium ${
                  responseState.status >= 200 && responseState.status < 300
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                HTTP {responseState.status}
              </span>
              <span className="font-mono text-slate-500 tabular-nums">
                {responseState.latencyMs} ms
              </span>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-72">
              {JSON.stringify(responseState.body, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Integration Reference */}
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-semibold text-sm text-slate-900">
              01. Website Widget Embed
            </h3>
            <button
              type="button"
              onClick={() => copySnippet('widget', widgetSnippet)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {copied === 'widget' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Drop this script tag into any HTML page, Webflow, Shopify, or React app. It renders an isolated Shadow DOM chat launcher bound to your deployment key.
          </p>
          <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {widgetSnippet}
          </pre>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display font-semibold text-sm text-slate-900">
              02. REST API Specification
            </h3>
            <button
              type="button"
              onClick={() => copySnippet('rest', restSnippet)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {copied === 'rest' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Pass conversation history as <span className="font-mono">{`{ role: "user" | "assistant", content: string }`}</span> turns to maintain multi-turn context across your backend or mobile app.
          </p>
          <pre className="p-3.5 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
            {restSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
