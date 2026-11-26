import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileEdit,
  PauseCircle,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { BotStatus, ChatbotConfig } from '../types.ts';
import { BotAvatar } from './BotAvatar.tsx';

interface DeploymentsViewProps {
  bots: ChatbotConfig[];
  onSelectBot: (botId: string) => void;
  onCreateBot: () => void;
  onUpdateStatus: (botId: string, status: BotStatus) => Promise<void>;
  onDeleteBot: (botId: string) => Promise<void>;
}

export function DeploymentsView({
  bots,
  onSelectBot,
  onCreateBot,
  onUpdateStatus,
  onDeleteBot,
}: DeploymentsViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BotStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = bots.filter((bot) => {
    const matchesStatus = statusFilter === 'all' || bot.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      bot.name.toLowerCase().includes(q) ||
      bot.role.toLowerCase().includes(q) ||
      bot.model.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  function copyKey(bot: ChatbotConfig) {
    navigator.clipboard.writeText(bot.apiKey);
    setCopiedId(bot.id);
    window.setTimeout(() => {
      setCopiedId((c) => (c === bot.id ? null : c));
    }, 1800);
  }

  function renderStatus(status: BotStatus) {
    if (status === 'live') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Live</span>
        </span>
      );
    }
    if (status === 'paused') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <PauseCircle className="w-3.5 h-3.5" />
          <span>Paused</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <FileEdit className="w-3.5 h-3.5" />
        <span>Draft</span>
      </span>
    );
  }

  const liveCount = bots.filter((b) => b.status === 'live').length;
  const totalRequests = bots.reduce((acc, b) => acc + b.requestsCount, 0);

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Chatbots</p>
          <p className="font-display font-semibold text-2xl text-slate-900 mt-1 tabular-nums">
            {bots.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Active Live Deployments</p>
          <p className="font-display font-semibold text-2xl text-emerald-700 mt-1 tabular-nums">
            {liveCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500">Total Requests Served</p>
          <p className="font-display font-semibold text-2xl text-slate-900 mt-1 tabular-nums">
            {totalRequests.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'live', label: 'Live' },
              { id: 'draft', label: 'Draft' },
              { id: 'paused', label: 'Paused' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter chatbots..."
              className="pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-600 w-56"
            />
          </div>
          <button
            type="button"
            onClick={onCreateBot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chatbot</span>
          </button>
        </div>
      </div>

      {/* Deployments Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="font-display font-semibold text-sm text-slate-900">
              No matching chatbots
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Create a new chatbot assistant or clear your search filter to view existing deployments.
            </p>
            <button
              type="button"
              onClick={onCreateBot}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Chatbot</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Chatbot</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Model</th>
                  <th className="py-3 px-4">Deployment Key</th>
                  <th className="py-3 px-4 text-right">Requests</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((bot) => (
                  <tr key={bot.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <BotAvatar
                          src={bot.avatarUrl}
                          name={bot.name}
                          accentColor={bot.accentColor}
                          size="md"
                        />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectBot(bot.id)}
                            className="font-medium text-slate-900 hover:text-blue-600 text-left truncate block cursor-pointer"
                          >
                            {bot.name}
                          </button>
                          <p className="text-xs text-slate-500 truncate">{bot.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">{renderStatus(bot.status)}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {bot.model}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => copyKey(bot)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 hover:text-blue-600 cursor-pointer"
                        title="Copy deployment key"
                      >
                        <span>
                          {bot.apiKey.slice(0, 11)}...{bot.apiKey.slice(-4)}
                        </span>
                        {copiedId === bot.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {bot.requestsCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectBot(bot.id)}
                          className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Open Studio
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateStatus(
                              bot.id,
                              bot.status === 'live' ? 'paused' : 'live'
                            )
                          }
                          className={`px-2.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                            bot.status === 'live'
                              ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'bg-blue-600 text-white hover:bg-blue-700'
                          }`}
                        >
                          {bot.status === 'live' ? 'Pause' : 'Deploy'}
                        </button>
                        {bots.length > 1 && (
                          confirmDeleteId === bot.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                void onDeleteBot(bot.id);
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(bot.id)}
                              aria-label={`Delete ${bot.name}`}
                              className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
