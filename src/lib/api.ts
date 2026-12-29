import type {
  AuthState,
  ChatResponse,
  Companion,
  ConversationPayload,
  GroupMessage,
  GroupReply,
  GroupRoom,
  GroupRoomSummary,
  Message,
  Scene,
  SendMessageResponse
} from "./types";

type JsonError = Error & { status?: number; code?: string; payload?: unknown };

const sleep = (milliseconds: number) =>
  new Promise((resolve) => window.setTimeout(resolve, milliseconds));

const request = async <T>(url: string, options?: RequestInit): Promise<T> => {
  let response: Response | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(url, {
        credentials: "same-origin",
        ...options,
        headers: {
          ...(options?.body ? { "Content-Type": "application/json" } : {}),
          ...options?.headers
        }
      });
    } catch {
      if (attempt === 0) {
        await sleep(1800);
        continue;
      }
      throw new Error("Could not reach VELA. Check your connection and try again.");
    }

    if ([502, 503, 504].includes(response.status) && attempt === 0) {
      await sleep(2500);
      continue;
    }
    break;
  }

  if (!response) throw new Error("Could not reach VELA. Try again in a moment.");

  const text = await response.text();
  let payload: { error?: string; code?: string; [key: string]: unknown } = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    const fallback =
      response.status === 502 || response.status === 503 || response.status === 504
        ? "VELA is waking up. Please try again in a few seconds."
        : `Request failed (${response.status}).`;
    const error = new Error(payload.error || fallback) as JsonError;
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

const groupPayload = (
  participants: Companion[],
  messages: GroupMessage[],
  language: "zh" | "en",
  phase: "opening" | "chat"
) => ({
  participants: participants.map((participant) => ({
    id: participant.id,
    name: participant.name,
    age: participant.age,
    role: participant.role,
    prompt: participant.prompt,
    traits: participant.traits,
    memories: participant.memories
  })),
  messages: messages.slice(-24),
  language,
  phase
});

export const startGroupRoomChat = (participants: Companion[], language: "zh" | "en") =>
  request<{
    replies: GroupReply[];
    source: "model" | "fallback";
    model: string | null;
    title?: string | null;
  }>(
    "/api/group-chat",
    {
      method: "POST",
      body: JSON.stringify(groupPayload(participants, [], language, "opening"))
    }
  );

export const getGroupRooms = () => request<GroupRoomSummary[]>("/api/group-rooms");

export const getGroupRoom = (id: string) =>
  request<GroupRoom>(`/api/group-rooms/${encodeURIComponent(id)}`);

export const setGroupRoomPinned = (id: string, pinned: boolean) =>
  request<GroupRoom>(`/api/group-rooms/${encodeURIComponent(id)}/pin`, {
    method: "PATCH",
    body: JSON.stringify({ pinned })
  });

export const saveGroupRoom = (
  id: string | null,
  participants: Companion[],
  messages: GroupMessage[],
  title?: string
) =>
  request<GroupRoom>("/api/group-rooms", {
    method: "POST",
    body: JSON.stringify({
      id,
      title: title?.trim() || participants.map((participant) => participant.name).join(", "),
      participants,
      messages
    })
  });

export const sendGroupMessage = (
  participants: Companion[],
  messages: GroupMessage[],
  language: "zh" | "en"
) =>
  request<{ replies: GroupReply[]; source: "model" | "fallback"; model: string | null }>(
    "/api/group-chat",
    {
      method: "POST",
      body: JSON.stringify(groupPayload(participants, messages, language, "chat"))
    }
  );

export const startConversationScene = (
  companion: Companion,
  scene: Scene
) =>
  request<ConversationPayload>(`/api/conversations/${encodeURIComponent(companion.id)}/scene`, {
    method: "POST",
    body: JSON.stringify({
      scene,
      opening: companion.opening.join("\n\n"),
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

export const hideConversation = (companionId: string) =>
  request<ConversationPayload>(`/api/conversations/${encodeURIComponent(companionId)}/hide`, {
    method: "POST"
  });

export const deleteConversationPermanently = (companionId: string) =>
  request<{ ok: true }>(`/api/conversations/${encodeURIComponent(companionId)}`, {
    method: "DELETE"
  });

export const legacyChat = (companion: Companion, messages: Message[]) =>
  request<ChatResponse>("/api/chat", {
    method: "POST",
    body: JSON.stringify({ companion, messages, scene: null, toyConnected: false, aiControl: false })
  });
