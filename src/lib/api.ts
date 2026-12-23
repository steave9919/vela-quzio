import type {
  AuthState,
  ChatResponse,
  Companion,
  ConversationPayload,
  Message,
  Scene,
  SendMessageResponse
} from "./types";

type JsonError = Error & { status?: number; code?: string; payload?: unknown };

const request = async <T>(url: string, options?: RequestInit): Promise<T> => {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...options?.headers
    }
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || "Request failed") as JsonError;
    error.status = response.status;
    error.code = payload.code;
    error.payload = payload;
    throw error;
  }
  return payload as T;
};

export const getAuthState = () => request<AuthState>("/api/auth/me");

export const getCustomCompanions = () => request<Companion[]>("/api/custom-companions");

export const createCustomCompanion = (input: {
  name: string;
  age: number;
  role: string;
  bio: string;
  traits: string[];
  voice: string;
  opening: string;
  customPrompt: string;
  image: string;
  accent: string;
}) =>
  request<Companion>("/api/custom-companions", {
    method: "POST",
    body: JSON.stringify(input)
  });

export const generatePortrait = (description: string, style: string) =>
  request<{ image: string }>("/api/custom-companions/generate-portrait", {
    method: "POST",
    body: JSON.stringify({ description, style })
  });

export const ensureConversation = (companionId: string, opening: string) =>
  request<ConversationPayload>(`/api/conversations/${encodeURIComponent(companionId)}/ensure`, {
    method: "POST",
    body: JSON.stringify({ opening })
  });

export const sendConversationMessage = (
  companion: Companion,
  text: string,
  scene: Scene | null,
  toyConnected: boolean,
  aiControl: boolean
) =>
  request<SendMessageResponse>(`/api/conversations/${encodeURIComponent(companion.id)}/messages`, {
    method: "POST",
    body: JSON.stringify({
      text,
      scene,
      toyConnected,
      aiControl,
      companion: {
        id: companion.id,
        name: companion.name,
        age: companion.age,
        role: companion.role,
        location: companion.location,
        prompt: companion.prompt,
        traits: companion.traits,
        voice: companion.voice,
        memories: companion.memories
      }
    })
  });

export const startConversationScene = (companionId: string, scene: Scene, opening: string) =>
  request<ConversationPayload>(`/api/conversations/${encodeURIComponent(companionId)}/scene`, {
    method: "POST",
    body: JSON.stringify({ scene, opening })
  });

export const signup = (email: string, password: string, name: string) =>
  request<{ ok: true; user: NonNullable<AuthState["user"]> }>("/api/auth/signup", {
    method: "POST",
    body: JSON.stringify({ email, password, name })
  });

export const login = (email: string, password: string) =>
  request<{ ok: true; user: NonNullable<AuthState["user"]> }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password })
  });

export const logout = () => request<{ ok: true }>("/api/auth/logout", { method: "POST" });

export const resetConversation = (companionId: string) =>
  request<{ ok: true }>(`/api/conversations/${encodeURIComponent(companionId)}/reset`, {
    method: "POST"
  });

export const legacyChat = (companion: Companion, messages: Message[]) =>
  request<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ companion, messages, scene: null, toyConnected: false, aiControl: false })
  });
