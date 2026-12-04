import { useState, type FormEvent } from 'react';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { PageError, PageLoading } from '@/components/ui/PageState';
import { useTenant } from '@/context/TenantContext';
import { useFetch } from '@/hooks/useFetch';
import { SendHorizontal, Sparkles } from 'lucide-react';

type Insight = { id: string; title: string; text: string; impact: string };

export function AiStudioPage() {
  const { ready } = useTenant();
  const { data, loading, error } = useFetch<{
    insights: Insight[];
    voiceLive: boolean;
    automations: Record<string, boolean>;
    transcript: { who: string; text: string; lang?: string }[];
  }>(ready ? 'ai/studio' : '', [ready]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<{ q: string; a: string } | null>(null);

  if (loading) return <PageLoading label="Loading AI Studio…" />;
  if (error || !data) return <PageError>Could not load AI Studio.</PageError>;

  const activeAutoCount = Object.values(data.automations).filter(Boolean).length;

  function ask(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setAnswer({
      q,
      a: q.toLowerCase().includes('no-show')
        ? 'No-shows are at 3.2% this week. Enable ₹200 UPI deposit for first-time colour bookings to cut cancellations.'
        : 'Revenue momentum looks healthy. Focus on filling Tuesday–Wednesday afternoon slots with a happy-hour combo.',
    });
    setQuestion('');
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Studio"
        subtitle={
          data.voiceLive
            ? 'Voice receptionist, predictions and automations working live'
            : 'Insights and automations from your salon data'
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-5">
        <div className="card-dark p-6 sm:p-7 relative overflow-hidden flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-5">
              <div className={`ai-orb ${data.voiceLive ? 'listening' : ''}`} />
              <div className="flex-1 min-w-0">
                <div
                  className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] font-bold"
                  style={{ color: '#ff8fd2' }}
                >
                  <span className={data.voiceLive ? 'live-dot pink' : 'live-dot'} />
                  Voice receptionist · {data.voiceLive ? 'live' : 'standby'}
                </div>
                <h2 className="text-[22px] sm:text-[24px] font-extrabold mt-1.5 leading-tight text-white">
                  LonSa Voice AI Desk
                </h2>
                <p className="text-[12.5px] text-white/60 mt-1">
                  Answers calls, recommends stylists & books appointments in Kannada, Hindi & English
                </p>
              </div>
              <div className="wave hidden sm:flex" aria-hidden>
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>

          <div
            className="mt-5 rounded-2xl p-4"
            style={{
              background: 'rgba(0, 0, 0, 0.26)',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div className="text-[11px] uppercase tracking-wider text-white/45 font-semibold mb-2.5">
              Live transcript
            </div>
            <ul className="space-y-2 text-[13px] max-h-[210px] overflow-y-auto pr-1">
              {data.transcript.map((t, idx) => (
                <li key={idx} className="flex gap-2 leading-relaxed">
                  <span
                    className={`shrink-0 font-semibold ${
                      t.who === 'ai' ? 'text-[#5fb6e3]' : 'text-white/55'
                    }`}
                  >
                    {t.who === 'ai' ? 'LonSa AI' : 'Caller'}
                    {t.lang ? ` (${t.lang})` : ''}:
                  </span>
                  <span className="text-white/85">{t.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <Card variant="ai" padding={false} className="p-6 flex flex-col">
          <div className="advisor-head">
            <div className="ai-orb" />
            <div className="flex-1 min-w-0">
              <div className="advisor-kicker">AI Business Advisor</div>
              <div className="advisor-title">Live action recommendations</div>
            </div>
            <span className="chip advisor-live-chip">
              <span className="live-dot pink" style={{ width: 6, height: 6 }} />
              Live
            </span>
          </div>

          <ul className="advisor-list">
            {data.insights.map((i) => (
              <li key={i.id} className="ai-insight">
                <div className="advisor-insight-row">
                  <div className="advisor-insight-ic">
                    <Sparkles size={15} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="advisor-insight-top">
                      <span className="advisor-insight-title">{i.title}</span>
                      <span className="advisor-insight-impact">{i.impact}</span>
                    </div>
                    <p className="advisor-insight-text">{i.text}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {answer ? (
            <div className="ai-insight mt-3">
              <div className="text-[11.5px] font-semibold text-muted mb-1">
                You asked: “{answer.q}”
              </div>
              <p className="text-[12.5px] text-ink leading-relaxed">{answer.a}</p>
            </div>
          ) : null}

          <form onSubmit={ask} className="advisor-ask-bar">
            <input
              className="inp flex-1 !h-10"
              placeholder='Ask anything — "why are no-shows up?"'
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button type="submit" className="btn-ai !h-10 !px-3.5 shrink-0" aria-label="Ask AI">
              <SendHorizontal size={16} />
            </button>
          </form>
        </Card>
      </div>

      <Card padding={false} className="p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="card-t">Automations</h3>
            <p className="card-s">Background AI workflows configured for this branch</p>
          </div>
          <span className="chip advisor-live-chip">{activeAutoCount} active</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Object.entries(data.automations).map(([k, on]) => (
            <div
              key={k}
              className="ai-insight flex items-center justify-between gap-3"
            >
              <span className="text-[13px] font-semibold text-ink capitalize">
                {k.replace(/([A-Z])/g, ' $1').trim()}
              </span>
              <span className={`chip ${on ? 'st-done' : 'st-pending'}`}>
                {on ? 'Active' : 'Paused'}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}