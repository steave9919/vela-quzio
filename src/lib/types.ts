export type Accent = "rose" | "violet" | "amber";

export type Companion = {
  id: string;
  name: string;
  age: number;
  role: string;
  location: string;
  image: string;
  accent: Accent;
  status: string;
  tagline: string;
  bio: string;
  traits: string[];
  voice: string;
  opening: string[];
  prompt: string;
  memories: string[];
  isCustom?: boolean;
};

export type Scene = {
  id: string;
  title: string;
  subtitle: string;
  mood: string;
  minutes: number;
  image: string;
  companionId: string;
  prompt: string;
};

export type Message = {
  id: string;
  role: "companion" | "user" | "system";
  text: string;
  createdAt: number;
  directive?: ToyDirective;
  memory?: string;
  imageUrl?: string;
};

export type GroupMessage = {
  id: string;
  role: "user" | "character";
  speakerId?: string;
  speakerName?: string;
  text: string;
  createdAt: number;
  ephemeral?: boolean;
};

export type GroupReply = {
  speakerId: string;
  speakerName: string;
  text: string;
};

export type GroupRoom = {
  id: string;
  title: string;
  pinned: boolean;
  participants: Companion[];
  messages: GroupMessage[];
  createdAt: number;
  updatedAt: number;
};

export type GroupRoomSummary = {
  id: string;
  title: string;
  pinned: boolean;
  participants: Companion[];
  lastMessage: string;
  messageCount: number;
  createdAt: number;
  updatedAt: number;
};

export type ToyDirective = {
  intensity: number;
  pattern: "steady" | "pulse" | "wave" | "rise" | "stop";
};

export type ToyState = {
  connected: boolean;
  mode: "demo" | "bridge";
  name: string;
  intensity: number;
  strokeIntensity: number;
  pattern: ToyDirective["pattern"];
  aiControl: boolean;
  maxIntensity: number;
  consent: boolean;
};

export type ProfileState = {
  ageVerified: boolean;
  displayName: string;
  freeMessages: number;
  joinedAt: number;
};

export type ChatResponse = {
  text: string;
  directive?: ToyDirective;
  memory?: string;
  source: "demo" | "model";
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  hasPassword: boolean;
  hasGoogle: boolean;
};

export type AuthState = {
  user: AuthUser | null;
  isGuest: boolean;
  guestMessageLimit: number;
  guestMessageCount: number;
  remainingGuestMessages: number;
  guestUnlimited: boolean;
  requiresLogin: boolean;
  googleEnabled: boolean;
};

export type ConversationPayload = {
  id: string;
  companionId: string;
  sceneId: string | null;
  messages: Message[];
  memories: string[];
  auth: AuthState;
};

export type SendMessageResponse = {
  userMessage: Message;
  companionMessage: Message;
  directive?: ToyDirective;
  source: "model" | "fallback";
  auth: AuthState;
};
