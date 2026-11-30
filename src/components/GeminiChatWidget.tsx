import { FormEvent, KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Loader2,
  Lock,
  MessageSquareText,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  buildSafeChatHistory,
  rollbackFailedTurn,
  type ChatMessage,
} from '../utils/chatHistory';

const MAX_CLIENT_MESSAGE_CHARS = 2000;
const MAX_CLIENT_HISTORY_TURNS = 12;

type AssistantRoleId = 'research' | 'fast' | 'coa';

interface RoleOption {
  id: AssistantRoleId;
  title: string;
  shortLabel: string;
  model: string;
  description: string;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    id: 'research',
    title: 'Peptide & Formulation Specialist',
    shortLabel: 'Research',
    model: 'gemini-4-hydrogen',
    description: 'Catalog guidance, vial specs, storage & reconstitution info',
  },
  {
    id: 'fast',
    title: 'Fast Store & Order Concierge',
    shortLabel: 'Fast',
    model: 'gemini-3.1-flash-lite',
    description: 'Rapid answers on pricing, shipping thresholds & checkout',
  },
  {
    id: 'coa',
    title: 'COA & Analytical Reviewer',
    shortLabel: 'COA',
    model: 'gemini-4-hydrogen',
    description: 'RP-HPLC purity, LC-MS identity & endotoxin panel details',
  },
];

const STARTER_PROMPTS: Record<AssistantRoleId, string[]> = {
  research: [
    'Compare Retatrutide and Semaglutide specifications.',
    'What is Bacteriostatic Water used for in your catalog?',
    'How should lyophilized peptides be stored?',
  ],
  fast: [
    'What is the free shipping threshold?',
    'Which payment methods are currently active?',
    'What pack sizes do you carry for Tesamorelin 10mg?',
  ],
  coa: [
    'Explain your RP-HPLC and LC-MS testing panels.',
    'What endotoxin limit does your USP <85> screening meet?',
    'Are printed batch COAs enclosed in every parcel?',
  ],
};

function createMessageId(): string {
  return `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Floating multi-turn Gemini research & storefront chat assistant.
 * Streams responses from `/api/chat` and maintains full conversation history per session.
 */
export function GeminiChatWidget() {
  const { user } = useAuth();
  const isVerifiedUser = Boolean(user && user.emailVerified);

  const [isOpen, setIsOpen] = useState(false);
  const [roleId, setRoleId] = useState<AssistantRoleId>('fast');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const threadEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const headingId = useId();
  const inputId = useId();

  const activeRole = ROLE_OPTIONS.find((r) => r.id === roleId) ?? ROLE_OPTIONS[1];

  useEffect(() => {
    if (!isVerifiedUser && roleId !== 'fast') {
      setRoleId('fast');
    }
  }, [isVerifiedUser, roleId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleReset = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
    setMessages([]);
    setErrorMessage('');
  };

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim().slice(0, MAX_CLIENT_MESSAGE_CHARS);
    if (!trimmed || isStreaming) return;

    const effectiveRoleId: AssistantRoleId =
      roleId !== 'fast' && !isVerifiedUser ? 'fast' : roleId;

    setErrorMessage('');
    setInput('');

    const historyPayload = buildSafeChatHistory(
      messages,
      MAX_CLIENT_HISTORY_TURNS,
      MAX_CLIENT_MESSAGE_CHARS
    );

    const userMsg: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      text: trimmed,
    };
    const assistantMsgId = createMessageId();
    const effectiveRoleOption =
      ROLE_OPTIONS.find((r) => r.id === effectiveRoleId) ?? ROLE_OPTIONS[1];
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'model',
      text: '',
      modelLabel: effectiveRoleOption.model,
    };

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    let receivedAssistantText = false;

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (user) {
        const idToken = await user.getIdToken();
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: trimmed,
          history: historyPayload,
          roleId: effectiveRoleId,
        }),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') ?? '';
      if (!response.ok || !contentType.includes('text/event-stream')) {
        const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          errPayload.error || `Assistant request failed (HTTP ${response.status}).`
        );
      }

      if (!response.body) {
        throw new Error('Streaming response body is unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const dataLine = rawEvent
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (!dataLine) continue;

          const jsonText = dataLine.slice(6);
          const parsed = JSON.parse(jsonText) as {
            type: 'chunk' | 'done' | 'error';
            text?: string;
            error?: string;
            model?: string;
          };

          if (parsed.type === 'error') {
            throw new Error(parsed.error || 'Unable to complete response.');
          }

          if (parsed.type === 'chunk' && parsed.text) {
            if (parsed.text.trim().length > 0) {
              receivedAssistantText = true;
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, text: m.text + parsed.text } : m
              )
            );
          }

          if (parsed.type === 'done' && parsed.model) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, modelLabel: parsed.model } : m
              )
            );
          }
        }
      }

      if (!receivedAssistantText) {
        throw new Error('Unable to generate a response right now. Please try again shortly.');
      }
    } catch (err) {
      setMessages((prev) => rollbackFailedTurn(prev, userMsg.id, assistantMsgId));
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      const message =
        err instanceof Error ? err.message : 'Failed to communicate with the assistant.';
      setErrorMessage(message);
      if (!receivedAssistantText) {
        setInput((current) => (current.trim().length === 0 ? trimmed : current));
      }
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open Research Assistant chat"
          className="min-h-[48px] inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs sm:text-sm font-semibold shadow-xl shadow-black/40 border border-white/15 transition-all"
        >
          <MessageSquareText className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Research Assistant</span>
        </button>
      ) : (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby={headingId}
          className="w-[calc(100vw-2rem)] sm:w-[400px] h-[540px] max-h-[calc(100vh-5.5rem)] bg-[#0A1220] border border-white/15 rounded-2xl shadow-2xl shadow-black/60 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[#050B14] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-lg bg-[#1E90FF]/15 border border-[#1E90FF]/35 flex items-center justify-center shrink-0">
                <Sparkles className="h-4 w-4 text-[#1E90FF]" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2
                  id={headingId}
                  className="font-serif text-sm font-bold text-white truncate"
                >
                  sino_pepts Assistant
                </h2>
                <p className="text-[10px] font-mono text-slate-400 truncate">
                  {activeRole.model}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleReset}
                title="Start new conversation"
                aria-label="Clear conversation history"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close Research Assistant"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Role Selector */}
          <div className="px-3.5 py-2.5 bg-[#070E1A] border-b border-white/10 space-y-1.5 shrink-0">
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Assistant role">
              {ROLE_OPTIONS.map((option) => {
                const isSelected = option.id === roleId;
                const requiresVerifiedAccount = option.id !== 'fast';
                const isLocked = requiresVerifiedAccount && !isVerifiedUser;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    disabled={isStreaming}
                    title={
                      isLocked
                        ? 'Sign in with a verified account to unlock this specialist role'
                        : option.title
                    }
                    onClick={() => {
                      if (isLocked) {
                        setErrorMessage(
                          user
                            ? 'Verify your email address to use Research or COA specialists. Fast Concierge remains available.'
                            : 'Sign in with a verified account to use Research or COA specialists. Fast Concierge works without signing in.'
                        );
                        return;
                      }
                      setRoleId(option.id);
                      setErrorMessage('');
                    }}
                    className={`min-h-[34px] px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors inline-flex items-center justify-center gap-1 ${
                      isSelected
                        ? 'bg-[#1673D6] text-white'
                        : isLocked
                          ? 'bg-[#050B14] border border-white/10 text-slate-400 hover:text-slate-200'
                          : 'bg-[#050B14] border border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {option.id === 'fast' && <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />}
                    {isLocked && <Lock className="h-3 w-3 shrink-0 opacity-75" aria-hidden="true" />}
                    <span className="truncate">{option.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {activeRole.title}: {activeRole.description}
            </p>
          </div>

          {/* Scrollable Message Thread */}
          <div
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5"
            role="log"
            aria-live="polite"
            aria-label="Chat messages"
          >
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="bg-[#050B14] border border-white/10 rounded-xl p-3.5 text-xs text-slate-300 leading-relaxed">
                  <p className="font-semibold text-white">
                    {activeRole.title}
                  </p>
                  <p className="mt-1 text-slate-300">
                    Ask about peptide formulations, HPLC/LC-MS batch certificates, storage
                    temperatures, or checkout options. Conversations stay active across turns.
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Suggested Questions
                  </p>
                  {STARTER_PROMPTS[roleId].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => void sendMessage(prompt)}
                      className="w-full text-left px-3 py-2.5 rounded-xl bg-[#050B14] border border-white/10 hover:border-[#1E90FF]/60 text-xs text-slate-200 hover:text-white transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2.5 ${
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    <div
                      className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        isUser
                          ? 'bg-[#1673D6] text-white'
                          : 'bg-[#050B14] border border-white/15 text-[#1E90FF]'
                      }`}
                      aria-hidden="true"
                    >
                      {isUser ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
                    </div>

                    <div
                      className={`max-w-[82%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                        isUser
                          ? 'bg-[#1673D6] text-white'
                          : 'bg-[#050B14] border border-white/10 text-slate-200'
                      }`}
                    >
                      {msg.text ? (
                        msg.text
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          Thinking...
                        </span>
                      )}
                      {!isUser && msg.modelLabel && msg.text && (
                        <span className="block mt-1.5 text-[10px] font-mono text-slate-500">
                          {msg.modelLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div ref={threadEndRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-[#050B14] border-t border-white/10 shrink-0"
          >
            <label htmlFor={inputId} className="sr-only">
              Message the assistant
            </label>
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                id={inputId}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about peptides, COAs, or shipping..."
                maxLength={MAX_CLIENT_MESSAGE_CHARS}
                disabled={isStreaming}
                className="flex-1 min-h-[42px] max-h-24 resize-none px-3 py-2.5 text-sm sm:text-xs bg-[#0A1220] text-white placeholder:text-slate-400 rounded-xl border border-white/15 focus:outline-none focus:border-[#1E90FF] disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isStreaming || !input.trim()}
                aria-label="Send message"
                className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl bg-[#1673D6] hover:bg-[#1E90FF] disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors shrink-0"
              >
                {isStreaming ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
