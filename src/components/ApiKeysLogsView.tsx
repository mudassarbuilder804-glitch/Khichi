import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import type { ChatbotConfig, UsageLogEntry } from '../types.ts';

interface ApiKeysLogsViewProps {
  bots: ChatbotConfig[];
  logs: UsageLogEntry[];
  onRotateKey: (botId: string) => Promise<void>;
  onSelectBot: (botId: string) => void;
}

export function ApiKeysLogsView({
  bots,
  logs,
  onRotateKey,
  onSelectBot,
}: ApiKeysLogsViewProps) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [botFilter, setBotFilter] = useState<string>('all');

  function toggleReveal(id: string) {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function copyKey(bot: ChatbotConfig) {
    navigator.clipboard.writeText(bot.apiKey);
    setCopiedId(bot.id);
    window.setTimeout(() => {
      setCopiedId((c) => (c === bot.id ? null : c));
    }, 1800);
  }

  function formatTimestamp(iso: string | null): string {
    if (!iso) return 'Never';
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  const filteredLogs =
    botFilter === 'all' ? logs : logs.filter((entry) => entry.botId === botFilter);

  return (
    <div className="space-y-8">
      {/* Deployment API Keys Table */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900">
            Chatbot Deployment API Keys
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Each chatbot has an isolated deployment token for embedding widgets and authenticating REST calls.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Chatbot</th>
                  <th className="py-3 px-4">Deployment Key</th>
                  <th className="py-3 px-4">Allowed Origins</th>
                  <th className="py-3 px-4">Last Used</th>
                  <th className="py-3 px-4 text-right">Requests</th>
                  <th className="py-3 px-4 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {bots.map((bot) => {
                  const revealed = Boolean(revealedIds[bot.id]);
                  const masked = `${bot.apiKey.slice(0, 11)}••••••••••••${bot.apiKey.slice(-4)}`;
                  return (
                    <tr key={bot.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectBot(bot.id)}
                          className="font-medium text-slate-900 hover:text-blue-600 cursor-pointer"
                        >
                          {bot.name}
                        </button>
                        <div className="text-[11px] text-slate-500 capitalize">
                          {bot.status} · {bot.model}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-800 whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <span>{revealed ? bot.apiKey : masked}</span>
                          <button
                            type="button"
                            onClick={() => toggleReveal(bot.id)}
                            aria-label={revealed ? 'Hide key' : 'Reveal key'}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            {revealed ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 max-w-[180px] truncate">
                        {bot.allowedOrigins.join(', ')}
                      </td>
                      <td className="py-3 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTimestamp(bot.lastUsedAt)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                        {bot.requestsCount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => copyKey(bot)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {copiedId === bot.id ? (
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
                          <button
                            type="button"
                            onClick={() => void onRotateKey(bot.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Rotate</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Live Request Logs */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-semibold text-base text-slate-900">
              Endpoint Request History
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Recorded invocations across Studio Preview, embedded widgets, and REST API calls.
            </p>
          </div>

          <select
            value={botFilter}
            onChange={(e) => setBotFilter(e.target.value)}
            aria-label="Filter logs by chatbot"
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600 self-start sm:self-auto"
          >
            <option value="all">All Chatbots</option>
            {bots.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredLogs.length === 0 ? (
            <div className="p-10 text-center space-y-1.5">
              <p className="font-medium text-sm text-slate-900">No requests logged yet</p>
              <p className="text-xs text-slate-500">
                Send a message in Studio Preview or Endpoint Tester to see live request telemetry here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Chatbot</th>
                    <th className="py-3 px-4">Source</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Latency</th>
                    <th className="py-3 px-4">Prompt / Output Preview</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTimestamp(log.timestamp)}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {log.botName}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-600 uppercase whitespace-nowrap">
                        {log.source}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {log.status === 'ok' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>200 OK</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Error</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {log.latencyMs} ms
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 max-w-md truncate">
                        <span className="text-slate-900 font-medium">{log.userPreview}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{log.replyPreview}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
