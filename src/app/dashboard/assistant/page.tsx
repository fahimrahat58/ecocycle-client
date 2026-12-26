"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import DashboardShell from "@/components/customer/dashboard-shell";
import { useToast } from "@/components/ui/toast";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { sendCustomerChatMessage, type ChatMessage } from "@/lib/ai-api";
import { getApiMessage } from "@/lib/api";
import { Icons } from "@/components/ui/icons";

const MAX_MESSAGE_CHARS = 4000;
const MAX_CONVERSATION_CHARS = 12000;
const SUGGESTIONS = [
  "How should I prepare cardboard for pickup?",
  "What happens after my request is collected?",
  "How is the collection fee calculated?",
  "What items are usually recyclable?",
];

export default function CustomerAssistantPage() {
  const { call, isCustomer } = useCustomerApi();
  const toast = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [failedMessage, setFailedMessage] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, error]);

  const send = async (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || busy) return;
    if (trimmed.length > MAX_MESSAGE_CHARS) {
      const message = `Messages must be ${MAX_MESSAGE_CHARS} characters or fewer.`;
      setError(message);
      toast.error("Message not sent", message);
      return;
    }
    const userMessage: ChatMessage = { role: "user", content: trimmed };
    const outgoing = [...messages, userMessage].slice(-12);
    const totalChars = outgoing.reduce((sum, item) => sum + item.content.length, 0);
    if (totalChars > MAX_CONVERSATION_CHARS) {
      const message = "This conversation is too long. Start a new chat to continue.";
      setError(message);
      toast.error("Message not sent", message);
      return;
    }
    setMessages((current) => [...current, userMessage]);
    setDraft("");
    setError("");
    setFailedMessage(null);
    setBusy(true);
    try {
      const response = await sendCustomerChatMessage(call, outgoing);
      setMessages((current) => [...current, { role: "assistant", content: response.reply }]);
    } catch (sendError) {
      // Roll back the optimistic user message so retrying does not duplicate it.
      setMessages((current) => {
        const last = current[current.length - 1];
        return last === userMessage ? current.slice(0, -1) : current;
      });
      const message = getApiMessage(sendError, "The assistant is unavailable right now.");
      setFailedMessage(trimmed);
      setError(message);
      toast.error("Message not sent", message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await send(draft);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      if (!busy && draft.trim().length > 0) void send(draft);
    }
  };

  const retryLast = () => {
    if (failedMessage && !busy) void send(failedMessage);
  };

  const resetConversation = () => {
    setMessages([]);
    setError("");
    setFailedMessage(null);
    setDraft("");
  };

  return (
    <DashboardShell
      title="EcoCycle Assistant"
      description="Get practical recycling guidance and help understanding the EcoCycle workflow."
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="eco-card flex min-h-[600px] flex-col overflow-hidden">
          <div className="flex items-center gap-3 border-b border-[var(--border)] bg-[var(--surface-muted)] px-5 py-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary)] text-white">
              <Icons.message size={18} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-[var(--foreground)]">EcoCycle Assistant</h2>
              <p className="text-xs text-[var(--muted)]">
                General guidance only — no account or payment actions.
              </p>
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
            <div className="flex gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
                <Icons.leaf size={15} />
              </span>
              <div className="max-w-2xl rounded-2xl rounded-tl-md bg-[#f2f8f5] px-4 py-3 text-sm leading-6 text-gray-800">
                <p className="font-semibold text-[var(--foreground)]">
                  Hi! I&apos;m the EcoCycle assistant.
                </p>
                <p className="mt-1">
                  Ask me about preparing recyclables, collection workflows, categories, or how
                  EcoCycle works. For your own request status or payments, please use your
                  dashboard pages.
                </p>
              </div>
            </div>

            {messages.length === 0 && (
              <div className="pl-11" role="status" aria-label="No messages yet">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                  Suggested questions
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s)}
                      disabled={busy || !isCustomer}
                      className="rounded-full border border-[var(--border)] bg-white px-3 py-2 text-left text-xs text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {message.role === "assistant" && (
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icons.leaf size={15} />
                  </span>
                )}
                <div
                  className={`max-w-2xl whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                    message.role === "user"
                      ? "rounded-tr-md bg-[var(--primary)] text-white"
                      : "rounded-tl-md bg-[#f2f8f5] text-gray-800"
                  }`}
                >
                  {message.content}
                </div>
                {message.role === "user" && (
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#e8f1ec] text-xs font-bold text-[var(--primary)]">
                    You
                  </span>
                )}
              </div>
            ))}

            {busy && (
              <div className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Icons.leaf size={15} />
                </span>
                <div
                  role="status"
                  className="rounded-2xl rounded-tl-md bg-[#f2f8f5] px-4 py-3 text-sm text-[var(--muted)]"
                >
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--primary)]" />
                    Thinking...
                  </span>
                </div>
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {error && (
            <div className="px-5 pb-3">
              <div
                role="alert"
                className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="font-medium">{error}</p>
                {failedMessage && (
                  <button
                    type="button"
                    onClick={retryLast}
                    disabled={busy || !isCustomer}
                    className="shrink-0 self-start rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 sm:self-auto"
                  >
                    {busy ? "Retrying..." : "Retry message"}
                  </button>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="border-t border-[var(--border)] bg-white p-4">
            <label htmlFor="assistant-message" className="sr-only">
              Your message
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                id="assistant-message"
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value);
                  if (error) setError("");
                  if (failedMessage) setFailedMessage(null);
                }}
                onKeyDown={handleKeyDown}
                maxLength={MAX_MESSAGE_CHARS}
                rows={3}
                disabled={!isCustomer || busy}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "assistant-message-error" : undefined}
                placeholder="Ask a question about recycling or EcoCycle..."
                className={`flex-1 rounded-xl border bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--primary)] focus:ring-4 focus:ring-[var(--ring)] disabled:bg-gray-100 ${
                  error ? "border-red-400 bg-red-50/40" : "border-gray-300"
                }`}
              />
              <button
                type="submit"
                disabled={!isCustomer || busy || draft.trim().length === 0}
                className="self-start rounded-xl bg-[var(--primary)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50 sm:self-end"
              >
                {busy ? "Sending..." : "Send"}
              </button>
            </div>
            {error && (
              <p id="assistant-message-error" className="mt-2 text-sm text-red-600">
                {error}
              </p>
            )}
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-xs text-[var(--muted)]">
                Enter to send, Shift + Enter for a new line. Don&apos;t include sensitive personal or
                payment information.
              </p>
              <p className="shrink-0 text-xs text-[var(--muted)]">
                {draft.length}/{MAX_MESSAGE_CHARS}
              </p>
            </div>
          </form>
        </section>

        <aside className="space-y-4">
          <div className="eco-card p-5">
            <div className="flex items-center gap-2 text-[var(--primary)]">
              <Icons.checkCircle size={18} />
              <h2 className="text-sm font-semibold text-[var(--foreground)]">
                What it can help with
              </h2>
            </div>
            <ul className="mt-3 space-y-2 text-sm leading-6 text-[var(--muted)]">
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                Sorting common recyclables
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                Preparing items for collection
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                Understanding EcoCycle workflows
              </li>
              <li className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--primary)]" />
                General recycling tips
              </li>
            </ul>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-center gap-2 text-amber-700">
              <Icons.info size={18} />
              <h2 className="text-sm font-semibold text-amber-900">What it cannot do</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-amber-800">
              It cannot access your account data, check request status, see payments, or
              submit/change anything. Use your dashboard pages for those actions.
            </p>
          </div>
          <button
            type="button"
            onClick={resetConversation}
            disabled={busy}
            className="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-[var(--surface-muted)] disabled:opacity-60"
          >
            Start a new chat
          </button>
        </aside>
      </div>
    </DashboardShell>
  );
}
