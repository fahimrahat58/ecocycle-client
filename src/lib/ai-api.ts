import type { ApiRequestOptions } from "./api";
import type { ApiEnvelope, CustomerApiCall } from "./customer-api";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatResponse {
  reply: string;
  configured: boolean;
}

export const sendCustomerChatMessage = async (
  call: CustomerApiCall,
  messages: ChatMessage[],
): Promise<ChatResponse> => {
  const response = await call<ApiEnvelope<ChatResponse>>("/ai/chat", {
    method: "POST",
    body: JSON.stringify({ messages }),
  } satisfies ApiRequestOptions);

  return response.data;
};
