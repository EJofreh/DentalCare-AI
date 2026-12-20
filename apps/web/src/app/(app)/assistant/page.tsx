'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, pushToast } from '@/components/Providers';
import { Card, CardTitle, Spinner, Badge, Field } from '@/components/ui';
import { Icon } from '@/components/icons';
import { faDateTime, faNum } from '@/lib/format';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  requiresProfessionalReview?: boolean;
  createdAt: string;
}

const QUICK_PROMPTS = [
  'خلاصه پرونده بیمار',
  'امروز چند نوبت دارم؟',
  'بیماران بدحساب را پیدا کن',
  'وضعیت انبار را تحلیل کن',
];

export default function AssistantPage() {
  const { session } = useAuth();
  const role = session?.user?.role || 'PATIENT';
  const isManager = ['ADMIN', 'MANAGER'].includes(role);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [patients, setPatients] = useState<any[]>([]);
  const [view, setView] = useState<'chat' | 'summary'>('chat');
  const [summary, setSummary] = useState<string>('');
  const [summarizing, setSummarizing] = useState(false);
  const [insight, setInsight] = useState<string>('');
  const [insighting, setInsighting] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api<any[]>('/ai/conversations')
      .then((convs) => {
        if (convs.length) return api<any>(`/ai/conversations/${convs[0].id}`);
        return null;
      })
      .then((c) => {
        if (c?.messages) setMessages(c.messages);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    api<any>('/patients', { query: { limit: 100 } })
      .then((d) => setPatients(d.items))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, summary, insight]);

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || sending) return;
    setInput('');
    const userMsg: Msg = {
      id: `u${Date.now()}`,
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((m) => [...m, userMsg]);
    setSending(true);
    try {
      const res = await api<{ reply: string; requiresProfessionalReview: boolean }>('/ai/chat', {
        method: 'POST',
        body: { message: content, patientId: patientId || undefined },
      });
      setMessages((m) => [
        ...m,
        {
          id: `a${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          requiresProfessionalReview: res.requiresProfessionalReview,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (e: any) {
      pushToast(e.message, 'error');
      setMessages((m) => m.filter((x) => x.id !== userMsg.id));
      setInput(content);
    } finally {
      setSending(false);
    }
  }

  async function makeSummary() {
    if (!patientId) return pushToast('اول بیمار را انتخاب کنید', 'error');
    setSummarizing(true);
    try {
      const res = await api<{ content: string; requiresProfessionalReview: boolean }>(
        `/ai/patient-summary/${patientId}`,
        { method: 'POST' },
      );
      setSummary(res.content);
      setView('summary');
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setSummarizing(false);
    }
  }

  async function makeInsight() {
    setInsighting(true);
    try {
      const res = await api<{ content: string }>('/ai/management-insight', {
        method: 'POST',
        body: { question: 'با توجه به داده‌های ۳۰ روز اخیر، مهم‌ترین فرصت‌ها و ریسک‌های کلینیک چیست؟' },
      });
      setInsight(res.content);
    } catch (e: any) {
      pushToast(e.message, 'error');
    } finally {
      setInsighting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">دستیار هوش مصنوعی</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>
            پاسخ‌ها صرفاً کمک‌تشخیصی است و <b>نیازمند بررسی متخصص</b> می‌باشد.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select className="input !w-auto !py-1.5 !text-xs" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">— بدون بیمار خاص —</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>{p.firstName} {p.lastName} ({p.code})</option>
            ))}
          </select>
          <button className="btn btn-outline !py-1.5 !text-xs" onClick={makeSummary} disabled={summarizing}>
            {summarizing ? 'در حال تولید…' : 'خلاصه پرونده بیمار'}
          </button>
          {isManager && (
            <button className="btn btn-primary !py-1.5 !text-xs" onClick={makeInsight} disabled={insighting}>
              {insighting ? 'در حال تحلیل…' : 'تحلیل مدیریتی کلینیک'}
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1">
        {(['chat', 'summary'] as const).map((v) => (
          <button
            key={v}
            className={`btn ${view === v ? 'btn-primary' : 'btn-ghost'} !py-1 !text-xs`}
            onClick={() => setView(v)}
          >
            {v === 'chat' ? 'گفت‌وگو' : 'خلاصه پرونده'}
          </button>
        ))}
        {insight && (
          <button className={`btn ${view === ('insight' as any) ? 'btn-primary' : 'btn-ghost'} !py-1 !text-xs`} onClick={() => setView('insight' as any)}>
            تحلیل مدیریتی
          </button>
        )}
      </div>

      {view === 'chat' && (
        <Card className="flex h-[60vh] flex-col !p-0">
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.length === 0 && (
              <div className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
                سؤال خود را بپرسید؛ AI با داده‌های واقعی کلینیک (در صورت دسترسی نقش شما) پاسخ می‌دهد.
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  {QUICK_PROMPTS.map((q) => (
                    <button key={q} className="btn btn-outline !py-1 !text-[11px]" onClick={() => send(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-start' : 'justify-end'}`}>
                <div
                  className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-6"
                  style={
                    m.role === 'user'
                      ? { background: 'var(--primary)', color: '#fff' }
                      : { background: 'color-mix(in srgb, var(--border) 35%, transparent)' }
                  }
                >
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  <div className="mt-1.5 flex items-center gap-2 text-[10px] opacity-70">
                    <span className="tnum">{faDateTime(m.createdAt)}</span>
                    {m.role === 'assistant' && m.requiresProfessionalReview && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                        نیازمند بررسی متخصص
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex justify-end">
                <div className="rounded-2xl px-3.5 py-2.5" style={{ background: 'color-mix(in srgb, var(--border) 35%, transparent)' }}>
                  <Spinner />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
          <div className="flex gap-2 border-t p-3" style={{ borderColor: 'var(--border)' }}>
            <input
              className="input flex-1 !py-2 !text-sm"
              placeholder="سؤال خود را بنویسید…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button className="btn btn-primary" onClick={() => send()} disabled={sending || !input.trim()}>
              ارسال
            </button>
          </div>
        </Card>
      )}

      {view === 'summary' && (
        <Card>
          <CardTitle action={<Badge label="نیازمند بررسی متخصص" color="#b45309" bg="#fef3c7" />}>
            خلاصه خودکار پرونده بیمار
          </CardTitle>
          {!summary ? (
            <div className="py-6 text-center text-xs" style={{ color: 'var(--muted)' }}>
              بیمار را از منوی بالا انتخاب و دکمه «خلاصه پرونده بیمار» را بزنید تا خلاصه تولید شود.
            </div>
          ) : (
            <div className="whitespace-pre-wrap rounded-xl p-4 text-xs leading-7" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
              {summary}
            </div>
          )}
        </Card>
      )}

      {view === ('insight' as any) && (
        <Card>
          <CardTitle action={<Badge label="نیازمند بررسی متخصص" color="#b45309" bg="#fef3c7" />}>
            تحلیل مدیریتی کلینیک
          </CardTitle>
          <div className="whitespace-pre-wrap rounded-xl p-4 text-xs leading-7" style={{ background: 'color-mix(in srgb, var(--border) 30%, transparent)' }}>
            {insight}
          </div>
        </Card>
      )}
    </div>
  );
}
