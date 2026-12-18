"use client";

import { useState, type FormEvent } from "react";
import DashboardShell from "@/components/customer/dashboard-shell";
import { ErrorState } from "@/components/customer/feedback";
import { useCustomerApi } from "@/hooks/use-customer-api";
import { sendCustomerChatMessage, type ChatMessage } from "@/lib/ai-api";
import { getApiMessage } from "@/lib/api";

const MAX_MESSAGE_CHARS = 4000;
const MAX_CONVERSATION_CHARS = 12000;

export default function CustomerAssistantPage() {
  const { call, isCustomer } = useCustomerApi();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = draft.trim();

    if (!content || busy) {
      return;
    }

    if (content.length > MAX_MESSAGE_CHARS) {
      setError(`Messages must be ${MAX_MESSAGE_CHARS} characters or fewer.`);
      return;
    }

    const userMessage: ChatMessage = { role: "user", content };
    const outgoing = [...messages, userMessage].slice(-12);
    const totalChars = outgoing.reduce((sum, item) => sum + item.content.length, 0);

    if (totalChars > MAX_CONVERSATION_CHARS) {
      setError(
        "This conversation is too long. Start a new chat to continue asking questions.",
      );
      return;
    }

    setMessages((current) => [...current, userMessage]);
    setDraft("");
    setError("");
    setBusy(true);

    try {
      const response = await sendCustomerChatMessage(call, outgoing);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: response.reply },
      ]);
    } catch (sendError) {
      setError(getApiMessage(sendError, "The assistant is unavailable right now."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell
      title="Recycling assistant"
      description="Ask general recycling questions and get guidance grounded in EcoCycle's documented workflows."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="flex min-h-[520px] flex-col rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="border-b border-gray-100 p-5">
            <h2 className="text-lg font-bold text-gray-900">Conversation</h2>
            <p className="mt-1 text-sm text-gray-500">
              This assistant cannot view your account, change requests, or
              process payments.
            </p>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5" aria-live="polite">
            <div className="max-w-2xl rounded-2xl bg-green-50 p-4 text-sm text-green-900">
              <p className="font-semibold">EcoCycle assistant</p>
              <p className="mt-1">
                Ask about preparing recyclables, collection workflows, or the
                information an administrator needs after pickup. For your own
                request status or payment details, use My requests or contact
                support.
              </p>
            </div>

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-2xl whitespace-pre-wrap rounded-2xl p-4 text-sm ${
                    message.role === "user"
                      ? "bg-green-700 text-white"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  <p className="mb-1 text-xs font-semibold opacity-80">
                    {message.role === "user" ? "You" : "EcoCycle assistant"}
                  </p>
                  {message.content}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div
                  role="status"
                  className="rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-600"
                >
                  Thinking…
                </div>
              </div>
            )}
          </div>

          {error && (
            <div className="px-5 pb-3">
              <ErrorState message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="border-t border-gray-100 p-5">
            <label htmlFor="assistant-message" className="sr-only">
              Your message
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <textarea
                id="assistant-message"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (error) setError("");
                }}
                maxLength={MAX_MESSAGE_CHARS}
                rows={3}
                disabled={!isCustomer || busy}
                placeholder="e.g. How should I prepare cardboard for collection?"
                className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100 disabled:bg-gray-100"
              />
              <button
                type="submit"
                disabled={!isCustomer || busy || draft.trim().length === 0}
                className="self-start rounded-xl bg-green-700 px-6 py-3 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50 sm:self-end"
              >
                {busy ? "Sending…" : "Send"}
              </button>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {draft.length}/{MAX_MESSAGE_CHARS} characters. Do not include
              sensitive account or payment information.
            </p>
          </form>
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-900">
            <h2 className="font-semibold">What it can help with</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Sorting common household recyclables</li>
              <li>Preparing items for collection</li>
              <li>Understanding the request and processing workflow</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            <h2 className="font-semibold">What it cannot do</h2>
            <p className="mt-2">
              It cannot check your request status, prices, pickup times, or
              payments, and it cannot submit or change anything in your account.
            </p>
          </div>
        </aside>
      </div>
    </DashboardShell>
  );
}
