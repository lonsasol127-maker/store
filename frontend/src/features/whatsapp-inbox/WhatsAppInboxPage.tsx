import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { useTenant } from '@/context/TenantContext';
import { apiFetch } from '@/lib/api';
import {
  BookOpen,
  CalendarPlus,
  CheckCheck,
  MailWarning,
  MessageCircle,
  Plus,
  ReceiptIndianRupee,
  RefreshCw,
  Search,
  Send,
  Settings2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { WA_QUICK_TEMPLATES } from './waInboxTypes';
import { syncInboxUnread, waTimeAgo, waWindowOpen } from './waInboxStorage';
import type { WaInboxThread } from './waInboxTypes';
import { WhatsAppNewChatModal, type NewChatPayload } from './WhatsAppNewChatModal';
import { WhatsAppInboxGuideModal } from './WhatsAppInboxGuideModal';
import { WhatsAppMetaSetupModal } from './WhatsAppMetaSetupModal';
import { toWhatsAppDigits } from './waPhone';
import './whatsapp-inbox.css';

type Filter = 'all' | 'unread' | 'open' | 'resolved';

export function WhatsAppInboxPage() {
  const { orgName, orgSlug, branches } = useTenant();
  const orgKey = orgSlug ?? 'default';
  const branchLabel = branches[0]?.name ?? orgName ?? 'Your salon';
  const salon = orgName ?? 'Your salon';
  const [threads, setThreads] = useState<WaInboxThread[]>([]);
  const [activeId, setActiveId] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [draft, setDraft] = useState('');
  const [metaLive, setMetaLive] = useState(false);
  const [migrationRequired, setMigrationRequired] = useState(false);
  const [showNewChat, setShowNewChat] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [showMetaSetup, setShowMetaSetup] = useState(false);
  const [setupHint, setSetupHint] = useState<string | null>(null);
  const [newChatBusy, setNewChatBusy] = useState(false);
  const [newChatError, setNewChatError] = useState<string | null>(null);
  const [tplBusy, setTplBusy] = useState(false);
  const msgsRef = useRef<HTMLDivElement>(null);

  const inboxReady = !migrationRequired;

  const loadFromApi = useCallback(async () => {
    const res = await apiFetch('/whatsapp/inbox');
    if (!res.ok) return;
    const json = await res.json();
    setMigrationRequired(Boolean(json.migrationRequired));
    setMetaLive(json.mode === 'live');
    const list = (json.threads ?? []) as WaInboxThread[];
    setThreads(list);
    syncInboxUnread(list);
    setActiveId((cur) => {
      if (cur && list.some((t) => t.id === cur)) return cur;
      return list[0]?.id ?? '';
    });
  }, []);

  useEffect(() => {
    setThreads([]);
    setActiveId('');
    void loadFromApi();
  }, [orgKey, loadFromApi]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadFromApi();
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [loadFromApi]);

  const active = useMemo(
    () => threads.find((t) => t.id === activeId) ?? threads[0] ?? null,
    [threads, activeId],
  );

  const unreadTotal = useMemo(() => threads.reduce((s, t) => s + (t.unreadCount || 0), 0), [threads]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return threads
      .filter((th) => {
        if (filter === 'unread' && !(th.unreadCount > 0)) return false;
        if (filter === 'open' && th.status === 'resolved') return false;
        if (filter === 'resolved' && th.status !== 'resolved') return false;
        if (!q) return true;
        return `${th.contactName} ${th.phone} ${th.lastMessage ?? ''}`.toLowerCase().includes(q);
      })
      .sort((a, b) => (b.lastMessageAt ?? 0) - (a.lastMessageAt ?? 0));
  }, [threads, query, filter]);

  useEffect(() => {
    msgsRef.current?.scrollTo({ top: msgsRef.current.scrollHeight });
  }, [active?.id, active?.messages.length]);

  async function sendReply() {
    const text = draft.trim();
    if (!text || !active) return;
    setDraft('');

    if (!inboxReady) {
      setSetupHint('WhatsApp inbox is not ready yet. Contact support if this continues.');
      return;
    }
    const res = await apiFetch('/whatsapp/inbox/reply', {
      method: 'POST',
      body: JSON.stringify({ waId: active.waId, text }),
    });
    if (!res.ok) {
      const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      setSetupHint(
        errJson?.error?.message ?? 'Could not send. Open WhatsApp setup and check your Meta connection.',
      );
      return;
    }
    setSetupHint(null);
    await loadFromApi();
  }

  async function sendApprovedTemplateInThread(templateName: string, category: 'UTILITY' | 'MARKETING') {
    if (!active || !inboxReady) return;
    setTplBusy(true);
    setSetupHint(null);
    try {
      const res = await apiFetch('/whatsapp/inbox/template', {
        method: 'POST',
        body: JSON.stringify({
          phone: active.waId,
          customerName: active.contactName,
          templateName,
          category,
          offerText: draft.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        setSetupHint(errJson?.error?.message ?? 'Template send failed.');
        return;
      }
      setDraft('');
      await loadFromApi();
    } finally {
      setTplBusy(false);
    }
  }

  function applyQuickTemplate(id: string) {
    const tpl = WA_QUICK_TEMPLATES.find((x) => x.id === id);
    if (!tpl || !active) return;
    const first = active.contactName.split(' ')[0] || 'there';
    setDraft(tpl.text.replace(/\{name\}/g, first).replace(/\{salon\}/g, salon));
  }

  function toggleResolve() {
    if (!active) return;
    const next = active.status === 'resolved' ? 'open' : 'resolved';
    setThreads((prev) =>
      prev.map((t) => (t.id === active.id ? { ...t, status: next, unreadCount: 0 } : t)),
    );
    if (inboxReady) {
      void apiFetch('/whatsapp/inbox/thread', {
        method: 'PATCH',
        body: JSON.stringify({ waId: active.waId, status: next, unreadCount: 0 }),
      });
    }
  }

  async function handleNewChat(payload: NewChatPayload) {
    const waId = toWhatsAppDigits(payload.phone);
    if (!waId) return;
    const displayPhone = payload.phone.trim().startsWith('+') ? payload.phone.trim() : `+${waId}`;
    const contactName = payload.name.trim() || displayPhone;
    const text = payload.message.trim();
    if (payload.mode === 'text' && !text) return;

    if (!inboxReady) {
      setNewChatError('WhatsApp inbox is not ready yet. Contact support if this continues.');
      return;
    }

    setNewChatBusy(true);
    setNewChatError(null);
    try {
      const res =
        payload.mode === 'template'
          ? await apiFetch('/whatsapp/inbox/template', {
              method: 'POST',
              body: JSON.stringify({
                phone: waId,
                customerName: contactName,
                templateName: payload.templateName || 'appointment_reminder',
                category: payload.category || 'UTILITY',
                offerText: text || undefined,
              }),
            })
          : await apiFetch('/whatsapp/inbox/new', {
              method: 'POST',
              body: JSON.stringify({ phone: waId, name: contactName, message: text }),
            });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        const msg = errJson?.error?.message ?? 'Could not send. Complete WhatsApp setup first.';
        setNewChatError(msg);
        setSetupHint(msg);
        return;
      }
      setShowNewChat(false);
      setActiveId(waId);
      setSetupHint(null);
      await loadFromApi();
    } finally {
      setNewChatBusy(false);
    }
  }

  function markUnread() {
    if (!active) return;
    const nextUnread = (active.unreadCount || 0) + 1;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === active.id ? { ...t, status: 'open' as const, unreadCount: nextUnread } : t,
      ),
    );
    if (inboxReady) {
      void apiFetch('/whatsapp/inbox/thread', {
        method: 'PATCH',
        body: JSON.stringify({ waId: active.waId, status: 'open', unreadCount: nextUnread }),
      });
    }
  }

  const winOpen = waWindowOpen(active);

  return (
    <div>
      <PageHeader
        title="WhatsApp Business Inbox"
        subtitle={
          <>
            Manage client chats, templates &amp; unread items · {branchLabel} ·{' '}
            <span className="text-ink font-semibold">{metaLive ? 'Connected' : 'Setup required'}</span>
          </>
        }
        actions={
          <>
            <span className={`chip-status ${metaLive ? '' : '!bg-amber-50 !text-amber-800'}`}>
              {metaLive ? 'WhatsApp on' : 'Setup required'}
            </span>
            <button type="button" className="btn-ghost !h-9 text-sm gap-1" onClick={() => void loadFromApi()}>
              <RefreshCw size={15} />
              Refresh
            </button>
            <button type="button" className="btn-ghost !h-9 text-sm gap-1" onClick={() => setShowGuide(true)}>
              <BookOpen size={16} />
              How to send messages
            </button>
            <button type="button" className="btn-ghost !h-9 text-sm gap-1" onClick={() => setShowNewChat(true)}>
              <Plus size={16} />
              +1
            </button>
            <button type="button" className="btn-primary !h-9 text-sm gap-1.5" onClick={() => setShowMetaSetup(true)}>
              <Settings2 size={16} />
              {metaLive ? 'WhatsApp settings' : 'Connect WhatsApp'}
            </button>
          </>
        }
      />

      {migrationRequired ? (
        <p className="text-[12.5px] text-hot mb-3">
          WhatsApp inbox is being enabled for your account. Try again later or contact support.
        </p>
      ) : null}
      {setupHint ? <p className="text-[12.5px] text-hot mb-3">{setupHint}</p> : null}

      <Card className="p-0 wa-inbox-shell">
        <ThreadListPanel
          filtered={filtered}
          activeId={active?.id}
          unreadTotal={unreadTotal}
          query={query}
          setQuery={setQuery}
          filter={filter}
          setFilter={setFilter}
          onNewChat={() => setShowNewChat(true)}
          onSelect={(id) => {
            setActiveId(id);
            const waId = threads.find((t) => t.id === id)?.waId ?? id;
            setThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unreadCount: 0 } : t)));
            if (inboxReady) {
              void apiFetch('/whatsapp/inbox/thread', {
                method: 'PATCH',
                body: JSON.stringify({ waId, unreadCount: 0 }),
              });
            }
          }}
        />

        <ChatCenterPanel
          active={active}
          draft={draft}
          setDraft={setDraft}
          winOpen={winOpen}
          msgsRef={msgsRef}
          canSend={inboxReady}
          metaLive={metaLive}
          tplBusy={tplBusy}
          onSend={() => void sendReply()}
          onSendTemplate={(name, cat) => void sendApprovedTemplateInThread(name, cat)}
          onQuick={applyQuickTemplate}
          onResolve={toggleResolve}
          onMarkUnread={markUnread}
        />

        <ContactSidePanel
          active={active}
          metaLive={metaLive}
          salon={salon}
          winOpen={winOpen}
          onOpenSetup={() => setShowMetaSetup(true)}
        />
      </Card>

      {showMetaSetup ? (
        <WhatsAppMetaSetupModal
          orgSlug={orgKey}
          orgName={orgName ?? 'Salon'}
          salonLabel={branchLabel}
          onClose={() => setShowMetaSetup(false)}
          onSaved={() => void loadFromApi()}
        />
      ) : null}

      {showNewChat ? (
        <WhatsAppNewChatModal
          salonName={salon}
          busy={newChatBusy}
          error={newChatError}
          onClose={() => {
            setNewChatError(null);
            setShowNewChat(false);
          }}
          onSend={(p) => void handleNewChat(p)}
        />
      ) : null}
      {showGuide ? (
        <WhatsAppInboxGuideModal
          onClose={() => setShowGuide(false)}
          onOpenSetup={() => {
            setShowGuide(false);
            setShowMetaSetup(true);
          }}
          onNewChat={() => {
            setShowGuide(false);
            setShowNewChat(true);
          }}
        />
      ) : null}
    </div>
  );
}

function ThreadListPanel(props: {
  filtered: WaInboxThread[];
  activeId?: string;
  unreadTotal: number;
  query: string;
  setQuery: (v: string) => void;
  filter: Filter;
  setFilter: (v: Filter) => void;
  onSelect: (id: string) => void;
  onNewChat: () => void;
}) {
  return (
    <div className="border-r border-line flex flex-col min-h-0">
      <ThreadListFilters {...props} />
      <div className="flex-1 overflow-y-auto">
        {props.filtered.map((th) => (
          <button
            key={th.id}
            type="button"
            className={`w-full text-left p-3.5 border-b border-line flex items-start gap-3 transition ${
              th.id === props.activeId ? 'bg-bg-glass' : 'hover:bg-bg-glass/60'
            }`}
            onClick={() => props.onSelect(th.id)}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky2/15 text-sm font-bold text-sky2">
              {th.contactName.charAt(0)}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-ink truncate">{th.contactName}</span>
                <span className="text-[10.5px] text-muted shrink-0">{waTimeAgo(th.lastMessageAt)}</span>
              </div>
              <div className="text-[12px] text-muted truncate mt-0.5">{th.lastMessage || 'No messages yet'}</div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                    th.status === 'resolved' ? 'bg-bg-glass text-muted' : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {th.status === 'resolved' ? 'Done' : 'Open'}
                </span>
                {th.unreadCount > 0 ? (
                  <span className="ml-auto px-1.5 py-0.5 rounded-full text-[10px] font-bold text-white bg-sky2">
                    {th.unreadCount}
                  </span>
                ) : null}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function ThreadListFilters({
  query,
  setQuery,
  filter,
  setFilter,
  unreadTotal,
  onNewChat,
}: {
  query: string;
  setQuery: (v: string) => void;
  filter: Filter;
  setFilter: (v: Filter) => void;
  unreadTotal: number;
  onNewChat: () => void;
}) {
  const tabs: [Filter, string][] = [
    ['all', 'All'],
    ['unread', unreadTotal ? `Unread (${unreadTotal})` : 'Unread'],
    ['open', 'Open'],
    ['resolved', 'Done'],
  ];
  return (
    <div className="p-3.5 border-b border-line space-y-2.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            className="inp !pl-9 !h-9 w-full"
            placeholder="Search contact or phone…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="btn-primary !h-9 !px-3 shrink-0 text-sm font-bold"
          title="Start a new chat by phone number"
          onClick={onNewChat}
        >
          +1
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1 text-center text-[11px]">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={`rounded-lg py-1.5 border ${filter === k ? 'border-sky2 bg-bg-glass font-semibold' : 'border-transparent text-muted'}`}
            onClick={() => setFilter(k)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChatCenterPanel({
  active,
  draft,
  setDraft,
  winOpen,
  msgsRef,
  canSend,
  metaLive,
  tplBusy,
  onSend,
  onSendTemplate,
  onQuick,
  onResolve,
  onMarkUnread,
}: {
  active: WaInboxThread | null;
  draft: string;
  setDraft: (v: string) => void;
  winOpen: boolean;
  msgsRef: React.Ref<HTMLDivElement>;
  canSend: boolean;
  metaLive: boolean;
  tplBusy: boolean;
  onSend: () => void;
  onSendTemplate: (name: string, category: 'UTILITY' | 'MARKETING') => void;
  onQuick: (id: string) => void;
  onResolve: () => void;
  onMarkUnread: () => void;
}) {
  if (!active) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-8">
        <MessageCircle size={40} className="text-sky2 opacity-80" />
        <p className="font-semibold text-ink mt-4">Select a WhatsApp conversation</p>
        <p className="text-[12.5px] text-muted mt-1">
          {canSend ? 'Customer chats appear here when they message you on WhatsApp.' : 'Complete WhatsApp setup to start.'}
        </p>
      </div>
    );
  }

  const msgs = [...active.messages].sort((a, b) => a.timestamp - b.timestamp);

  return (
    <div className="flex flex-col min-h-0 min-w-0">
      <ChatHeader active={active} winOpen={winOpen} onResolve={onResolve} onMarkUnread={onMarkUnread} />
      <MessageList msgs={msgs} msgsRef={msgsRef} />
      <ChatComposer
        draft={draft}
        setDraft={setDraft}
        winOpen={winOpen}
        canSend={canSend}
        metaLive={metaLive}
        tplBusy={tplBusy}
        onSend={onSend}
        onSendTemplate={onSendTemplate}
        onQuick={onQuick}
      />
    </div>
  );
}

function ChatHeader({
  active,
  winOpen,
  onResolve,
  onMarkUnread,
}: {
  active: WaInboxThread;
  winOpen: boolean;
  onResolve: () => void;
  onMarkUnread: () => void;
}) {
  return (
    <div className="p-4 border-b border-line flex flex-wrap items-center gap-2 shrink-0">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-[14px] text-ink truncate">{active.contactName}</span>
          <span className={`chip-status text-[10px] ${winOpen ? '' : '!bg-amber-50'}`}>
            {winOpen ? '24h window open' : 'Template only'}
          </span>
        </div>
        <div className="text-[11.5px] text-muted">{active.phone}</div>
      </div>
      <button type="button" className="btn-ghost !h-8 text-xs gap-1" onClick={onMarkUnread}>
        <MailWarning size={14} />
        Unread
      </button>
      <button type="button" className="btn-ghost !h-8 text-xs gap-1" onClick={onResolve}>
        <CheckCheck size={14} />
        {active.status === 'resolved' ? 'Reopen' : 'Resolve'}
      </button>
      <Link to="/calendar" className="btn-primary !h-8 text-xs gap-1">
        <CalendarPlus size={14} />
        Book
      </Link>
    </div>
  );
}

function MessageList({
  msgs,
  msgsRef,
}: {
  msgs: WaInboxThread['messages'];
  msgsRef: React.Ref<HTMLDivElement>;
}) {
  return (
    <div ref={msgsRef} className="flex-1 overflow-y-auto p-5 space-y-3 wa-msgs-pane">
      {msgs.map((m) => (
        <div key={m.id} className={`flex ${m.direction === 'outbound' ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`max-w-[74%] rounded-2xl px-3.5 py-2.5 text-[13px] shadow-sm ${m.direction === 'outbound' ? 'wa-bubble-out text-ink' : 'wa-bubble-in text-ink'}`}
          >
            {m.type === 'template' ? (
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky2 mb-1">Meta template</div>
            ) : null}
            <div className="leading-relaxed whitespace-pre-wrap">{m.body}</div>
            <div className="text-[10px] text-muted text-right mt-1">
              {new Date(m.timestamp).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
              {m.direction === 'outbound' && m.status === 'read' ? (
                <span className="text-sky2 font-bold ml-1">✓✓</span>
              ) : m.direction === 'outbound' && m.status === 'delivered' ? (
                <span className="text-muted font-bold ml-1">✓✓</span>
              ) : null}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatComposer({
  draft,
  setDraft,
  winOpen,
  canSend,
  metaLive,
  tplBusy,
  onSend,
  onSendTemplate,
  onQuick,
}: {
  draft: string;
  setDraft: (v: string) => void;
  winOpen: boolean;
  canSend: boolean;
  metaLive: boolean;
  tplBusy: boolean;
  onSend: () => void;
  onSendTemplate: (name: string, category: 'UTILITY' | 'MARKETING') => void;
  onQuick: (id: string) => void;
}) {
  return (
    <div className="p-3.5 border-t border-line bg-bg-glass shrink-0 space-y-2.5">
      {!winOpen && canSend ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 dark:bg-amber-950/20 dark:border-amber-900/40 px-3 py-2 text-[11.5px]">
          <span className="text-amber-900 dark:text-amber-200 font-medium">
            24h window closed — send an approved Meta template to reopen chat:
          </span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className="btn-ghost !h-7 !px-2.5 text-[11px]"
              disabled={tplBusy}
              onClick={() => onSendTemplate('appointment_reminder', 'UTILITY')}
            >
              {tplBusy ? 'Sending…' : 'Send reminder template'}
            </button>
            <button
              type="button"
              className="btn-ghost !h-7 !px-2.5 text-[11px]"
              disabled={tplBusy}
              onClick={() => onSendTemplate('hello_world', 'UTILITY')}
            >
              hello_world
            </button>
          </div>
        </div>
      ) : null}

      <div className="flex items-center gap-1.5 overflow-x-auto">
        {WA_QUICK_TEMPLATES.map((tp) => (
          <button
            key={tp.id}
            type="button"
            className="btn-ghost !h-7 !px-2.5 !text-[11px] whitespace-nowrap shrink-0"
            onClick={() => onQuick(tp.id)}
          >
            {tp.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          className="inp flex-1 !h-10"
          placeholder={
            !canSend
              ? 'Complete WhatsApp setup to send messages'
              : !metaLive
                ? 'Finish WhatsApp setup — messages may not deliver yet'
                : winOpen
                  ? 'Type a WhatsApp reply…'
                  : '24h window closed — use template buttons above or reply after customer messages'
          }
          value={draft}
          disabled={!canSend}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && canSend) {
              e.preventDefault();
              onSend();
            }
          }}
        />
        <button type="button" className="btn-primary !h-10" disabled={!canSend} onClick={onSend}>
          <Send size={16} />
        </button>
      </div>
    </div>
  );
}

function ContactSidePanel({
  active,
  metaLive,
  salon,
  winOpen,
  onOpenSetup,
}: {
  active: WaInboxThread | null;
  metaLive: boolean;
  salon: string;
  winOpen: boolean;
  onOpenSetup: () => void;
}) {
  if (!active) return <aside className="wa-inbox-side-r border-l border-line p-5 text-muted text-sm">Select a chat</aside>;
  return (
    <aside className="wa-inbox-side-r border-l border-line p-5 space-y-4 overflow-y-auto">
      <div className="text-center pb-4 border-b border-line">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky2/15 text-lg font-bold text-sky2">
          {active.contactName.charAt(0)}
        </div>
        <div className="font-semibold text-[16px] text-ink mt-2.5">{active.contactName}</div>
        <div className="text-[12px] text-muted">{active.phone}</div>
        <div className="mt-2 flex justify-center gap-1.5 flex-wrap">
          {active.tier ? <span className="chip-status">{active.tier}</span> : null}
          <span className="chip-status">{salon}</span>
        </div>
      </div>
      <div className="rounded-xl p-3.5 space-y-1.5 text-[12px] bg-bg-glass">
        <ContactSideRows active={active} winOpen={winOpen} />
      </div>
      <div className="flex flex-col gap-2">
        <Link to="/calendar" className="btn-ghost w-full !h-9 text-sm justify-center gap-1.5">
          <CalendarPlus size={16} />
          Create appointment
        </Link>
        <Link to="/pos" className="btn-ghost w-full !h-9 text-sm justify-center gap-1.5">
          <ReceiptIndianRupee size={16} />
          Open in POS billing
        </Link>
      </div>
      {!metaLive ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-[11.5px] text-secondary leading-snug">
          <div className="font-bold text-amber-900 mb-1">WhatsApp not connected</div>
          <p>
            Open{' '}
            <button type="button" className="text-sky2 font-semibold underline" onClick={onOpenSetup}>
              WhatsApp setup
            </button>{' '}
            and save your Meta IDs to receive and send messages.
          </p>
        </div>
      ) : null}
    </aside>
  );
}

function ContactSideRows({ active, winOpen }: { active: WaInboxThread; winOpen: boolean }) {
  return (
    <>
      <div className="text-[10.5px] font-bold uppercase tracking-wider text-muted">Customer</div>
      <div className="flex justify-between gap-2">
        <span className="text-muted">Favourite service</span>
        <b className="text-ink truncate">{active.fav || '—'}</b>
      </div>
      <div className="flex justify-between">
        <span className="text-muted">24h reply window</span>
        <b className="text-ink">{winOpen ? 'Active' : 'Expired'}</b>
      </div>
    </>
  );
}