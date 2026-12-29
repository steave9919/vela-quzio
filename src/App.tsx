import {
  ArrowLeft,
  ArrowRight,
  Bluetooth,
  Check,
  ChevronRight,
  CircleStop,
  Cloud,
  Cpu,
  Drama,
  Eye,
  Heart,
  Home,
  Link2,
  LockKeyhole,
  LogOut,
  Mail,
  MessageCircle,
  Mic,
  Pin,
  Play,
  Plus,
  Radio,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  Volume2,
  VolumeX,
  Waves,
  X,
  Zap
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { companions, patternLabels, roleplayCharacters, scenes, suggestions } from "./lib/data";
import {
  createCustomCompanion,
  deleteConversationPermanently,
  ensureConversation,
  generatePortrait,
  getCustomCompanions,
  getGroupRoom,
  getGroupRooms,
  hideConversation,
  login,
  logout,
  sendConversationMessage,
  sendGroupMessage,
  saveGroupRoom,
  setGroupRoomPinned,
  signup,
  startGroupRoomChat,
  startConversationScene
} from "./lib/api";
import type {
  AuthState,
  Companion,
  GroupMessage,
  GroupRoom,
  GroupRoomSummary,
  Message,
  ProfileState,
  Scene,
  ToyDirective,
  ToyState
} from "./lib/types";
import {
  createSpeechRecognizer,
  speakCompanionText,
  speakCompanionTextAndWait,
  speechRecognitionSupported,
  speechSynthesisSupported,
  stopSpeaking
} from "./lib/speech";
import { gattToyProtocols, toyProtocols } from "./lib/toyProtocols";
import { BluetoothToyAdapter, webBluetoothSupported } from "./lib/toyBluetooth";
import { defaultVoicePresetId, voicePresets } from "./lib/voices";

type View = "discover" | "chat" | "group" | "roleplay" | "scenes" | "device" | "profile";

const brand = "VELA";
const appVersion = "2026-12-29-1";

const initialProfile: ProfileState = {
  ageVerified: false,
  displayName: "Alex",
  freeMessages: 8,
  joinedAt: Date.now()
};

const initialToy: ToyState = {
  connected: false,
  mode: "demo",
  name: "Demo device",
  intensity: 0,
  strokeIntensity: 0,
  pattern: "steady",
  aiControl: true,
  maxIntensity: 78,
  consent: false
};

const emptyAuth: AuthState = {
  user: null,
  isGuest: true,
  guestMessageLimit: 3,
  guestMessageCount: 0,
  remainingGuestMessages: 3,
  guestUnlimited: false,
  requiresLogin: false,
  googleEnabled: false
};

const useStoredState = <T,>(key: string, initialValue: T) => {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    window.localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue] as const;
};

const formatTime = (value: number) =>
  new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const localMessageId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `pending-${Date.now()}-${Math.random().toString(16).slice(2)}`;

function BrandMark() {
  return (
    <div className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <i />
    </div>
  );
}

function AgeGate({ onAccept }: { onAccept: () => void }) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="age-gate">
      <div className="age-gate-glow age-gate-glow-a" />
      <div className="age-gate-glow age-gate-glow-b" />
      <div className="age-gate-card">
        <div className="brand-lockup">
          <BrandMark />
          <span>{brand}</span>
        </div>
        <p className="eyebrow">Private by design · 18+</p>
        <h1>Stories that touch back.</h1>
        <p className="age-copy">
          VELA is an original prototype for adult companionship, connected play and shared stories. You must be 18 or older to enter.
        </p>
        <label className="check-row">
          <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
          <span className="custom-check">{checked ? <Check size={14} /> : null}</span>
          <span>I confirm that I am at least 18 years old.</span>
        </label>
        <button className="button button-primary full" disabled={!checked} onClick={onAccept}>
          Enter VELA <ArrowRight size={17} />
        </button>
        <div className="trust-line">
          <LockKeyhole size={14} /> Demo data stays on this device
        </div>
      </div>
    </div>
  );
}

function Avatar({
  companion,
  size = "medium",
  active = false
}: {
  companion: Companion;
  size?: "small" | "medium" | "large";
  active?: boolean;
}) {
  return (
    <div className={`avatar avatar-${size} accent-${companion.accent} ${active ? "is-active" : ""}`}>
      <img src={companion.image} alt={`${companion.name}, ${companion.role}`} />
      <span className="online-dot" />
    </div>
  );
}

function NavItem({
  active,
  label,
  icon,
  onClick
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button className={`nav-item ${active ? "active" : ""}`} onClick={onClick}>
      {icon}
      <span>{label}</span>
    </button>
  );
}

function ShellSidebar({
  view,
  setView,
  auth,
  toy,
  selectedCompanion
}: {
  view: View;
  setView: (view: View) => void;
  auth: AuthState;
  toy: ToyState;
  selectedCompanion: Companion;
}) {
  return (
    <aside className="sidebar">
      <button className="brand-button" onClick={() => setView("discover")}>
        <div className="brand-lockup">
          <BrandMark />
          <span>{brand}</span>
        </div>
      </button>
      <p className="side-tagline">Stories that touch back.</p>

      <nav className="side-nav">
        <NavItem active={view === "discover"} label="Discover" icon={<Home size={19} />} onClick={() => setView("discover")} />
        <NavItem active={view === "chat"} label="Conversations" icon={<MessageCircle size={19} />} onClick={() => setView("chat")} />
        <NavItem active={view === "group"} label="Group room" icon={<Users size={19} />} onClick={() => setView("group")} />
        <NavItem active={view === "roleplay"} label="Roleplay" icon={<Drama size={19} />} onClick={() => setView("roleplay")} />
        <NavItem active={view === "scenes"} label="Scenes" icon={<Sparkles size={19} />} onClick={() => setView("scenes")} />
        <NavItem active={view === "device"} label="Connected room" icon={<Waves size={19} />} onClick={() => setView("device")} />
      </nav>

      <div className="sidebar-spacer" />

      <button className="side-profile" onClick={() => setView("profile")}>
        <Avatar companion={selectedCompanion} size="small" />
        <div>
          <strong>{auth.user?.name || "Guest"}</strong>
          <span>
            {auth.user
              ? toy.connected
                ? "Toy connected"
                : "Signed in"
              : auth.guestUnlimited
                ? "Guest · unlimited messages"
                : `${auth.remainingGuestMessages} free messages left`}
          </span>
        </div>
        <ChevronRight size={17} />
      </button>
    </aside>
  );
}

function MobileNav({ view, setView }: { view: View; setView: (view: View) => void }) {
  return (
    <nav className="mobile-nav">
      <NavItem active={view === "discover"} label="Home" icon={<Home size={20} />} onClick={() => setView("discover")} />
      <NavItem active={view === "chat"} label="Chat" icon={<MessageCircle size={20} />} onClick={() => setView("chat")} />
      <NavItem active={view === "roleplay" || view === "group"} label="Play" icon={<Drama size={20} />} onClick={() => setView("roleplay")} />
      <NavItem active={view === "scenes"} label="Scenes" icon={<Sparkles size={20} />} onClick={() => setView("scenes")} />
      <NavItem active={view === "device"} label="Toy" icon={<Waves size={20} />} onClick={() => setView("device")} />
      <NavItem active={view === "profile"} label="You" icon={<UserRound size={20} />} onClick={() => setView("profile")} />
    </nav>
  );
}

function DiscoverView({
  profile,
  auth,
  toy,
  allCompanions,
  selectedCompanion,
  onSelectCompanion,
  onOpenChat,
  onStartScene,
  onCreateCompanion,
  onOpenDevice,
  onOpenPlans
}: {
  profile: ProfileState;
  auth: AuthState;
  toy: ToyState;
  allCompanions: Companion[];
  selectedCompanion: Companion;
  onSelectCompanion: (id: string) => void;
  onOpenChat: () => void;
  onStartScene: (scene: Scene) => void;
  onCreateCompanion: () => void;
  onOpenDevice: () => void;
  onOpenPlans: () => void;
}) {
  return (
    <div className="page discover-page">
      <header className="page-topbar">
        <div>
          <p className="eyebrow">Tuesday, after dark</p>
          <h2>Good evening, {auth.user?.name || profile.displayName}.</h2>
        </div>
        <button className="icon-button top-avatar" onClick={() => undefined} aria-label="Profile">
          <span>{(auth.user?.name || profile.displayName).slice(0, 1)}</span>
        </button>
      </header>

      <section className={`hero-companion accent-${selectedCompanion.accent}`}>
        <img src={selectedCompanion.image} alt="" />
        <div className="hero-vignette" />
        <div className="hero-content">
          <div className="hero-kicker">
            <span className="live-dot" />
            {selectedCompanion.status}
          </div>
          <div className="hero-main">
            <p className="eyebrow">Your companion tonight</p>
            <h1>{selectedCompanion.name}</h1>
            <p className="hero-tagline">{selectedCompanion.tagline}</p>
            <div className="hero-actions">
              <button className="button button-light" onClick={onOpenChat}>
                <MessageCircle size={17} /> Continue
              </button>
              <button className="round-button glass-button" onClick={() => onSelectCompanion("mira")} aria-label="Shuffle companion">
                <Sparkles size={17} />
              </button>
            </div>
          </div>
          <div className="hero-meta">
            <span>{selectedCompanion.age}</span>
            <span>{selectedCompanion.role}</span>
            <span>{selectedCompanion.location.split(" · ")[1]}</span>
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Pick up a mood</p>
            <h3>Tonight's scenes</h3>
          </div>
          <button className="text-button" onClick={() => onStartScene(scenes[0])}>
            See all <ChevronRight size={15} />
          </button>
        </div>
        <div className="scene-rail">
          {scenes.slice(0, 3).map((scene) => (
            <button className="scene-mini" key={scene.id} onClick={() => onStartScene(scene)}>
              <img src={scene.image} alt="" />
              <div className="scene-mini-overlay" />
              <div className="scene-mini-content">
                <span>{scene.mood}</span>
                <strong>{scene.title}</strong>
                <small>{scene.subtitle}</small>
              </div>
              <span className="scene-play">
                <Play size={15} fill="currentColor" />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Your circle</p>
            <h3>Who's close tonight?</h3>
          </div>
        </div>
        <div className="companion-row">
          {allCompanions.map((companion) => (
            <button
              className={`companion-chip ${selectedCompanion.id === companion.id ? "selected" : ""}`}
              key={companion.id}
              onClick={() => onSelectCompanion(companion.id)}
            >
              <Avatar companion={companion} size="medium" active={selectedCompanion.id === companion.id} />
              <span>
                <strong>{companion.name}</strong>
                <small>{companion.traits[0]}</small>
              </span>
            </button>
          ))}
          <button className="companion-chip companion-new" onClick={onCreateCompanion}>
            <span className="new-avatar">
              <Plus size={19} />
            </span>
            <span>
              <strong>Create</strong>
              <small>Your own</small>
            </span>
          </button>
        </div>
      </section>

      <section className="connected-card">
        <div className="connected-orbit">
          <Waves size={24} />
        </div>
        <div className="connected-copy">
          <p className="eyebrow">Connected room</p>
          <h3>{toy.connected ? `${toy.name} is ready` : "Let the story reach you."}</h3>
          <p>
            {toy.connected
              ? `AI control is ${toy.aiControl ? "on" : "off"}. Current intensity ${toy.intensity}%.`
              : "Pair a compatible toy. You stay in control with a hard limit and a one-tap stop."}
          </p>
        </div>
        <button className={`button ${toy.connected ? "button-ghost" : "button-primary"}`} onClick={onOpenDevice}>
          {toy.connected ? "Open controls" : "Connect toy"}
        </button>
      </section>

      <section className="plan-banner">
        <div>
          <p className="eyebrow">VELA Plus</p>
          <h3>Deeper memory. More scenes. Her voice in the room.</h3>
        </div>
        <button className="button button-outline-light" onClick={onOpenPlans}>
          View plans
        </button>
      </section>
    </div>
  );
}

function MessageBubble({
  message,
  companion,
  speaking,
  onSpeak,
  onPhotoLoad
}: {
  message: Message;
  companion: Companion;
  speaking?: boolean;
  onSpeak: (message: Message) => void;
  onPhotoLoad: () => void;
}) {
  if (message.role === "system") {
    return (
      <div className="scene-divider">
        <Sparkles size={13} />
        <span>{message.text}</span>
      </div>
    );
  }

  const isUser = message.role === "user";
  return (
    <div className={`message-row ${isUser ? "user" : "companion"} ${speaking ? "is-speaking" : ""}`}>
      {!isUser ? <Avatar companion={companion} size="small" /> : null}
      <div className="message-stack">
        <div
          className={`message-bubble ${isUser ? "user-bubble" : "companion-bubble"} ${
            message.imageUrl ? "has-photo" : ""
          }`}
        >
          {message.imageUrl ? (
            <a
              className="message-photo"
              href={message.imageUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`View ${companion.name}'s photo`}
            >
              <img
                src={message.imageUrl}
                alt={`${companion.name} private photo`}
                loading="lazy"
                onLoad={onPhotoLoad}
              />
            </a>
          ) : null}
          {message.text.split("\n").map((line, index) =>
            line ? <p key={`${message.id}-${index}`}>{line}</p> : <br key={`${message.id}-${index}`} />
          )}
        </div>
        <div className="message-meta">
          <span>{formatTime(message.createdAt)}</span>
          {speaking ? (
            <span className="speaking-pill">
              <Volume2 size={10} /> Speaking
            </span>
          ) : null}
          {!isUser ? (
            <button className="message-speak" onClick={() => onSpeak(message)} aria-label="Play voice">
              <Volume2 size={11} />
              Play voice
            </button>
          ) : null}
          {message.directive && message.directive.pattern !== "stop" ? (
            <span className="toy-message-pill">
              <Waves size={11} /> {message.directive.intensity}% · {patternLabels[message.directive.pattern]}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function TypingBubble({ companion }: { companion: Companion }) {
  return (
    <div className="message-row companion typing-row">
      <Avatar companion={companion} size="small" />
      <div className="typing-bubble">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

function ChatView({
  companion,
  messages,
  activeScene,
  toy,
  voicePreset,
  auth,
  loading,
  onBack,
  onExitScene,
  onRequireAuth,
  onSend,
  onOpenDevice,
  onOpenMemory,
  onOpenChatData,
  onNotify,
  onVoicePresetChange,
  sending
}: {
  companion: Companion;
  messages: Message[];
  activeScene: Scene | null;
  toy: ToyState;
  voicePreset: string;
  auth: AuthState;
  loading: boolean;
  onBack: () => void;
  onExitScene: () => void;
  onRequireAuth: () => void;
  onSend: (text: string) => Promise<void>;
  onOpenDevice: () => void;
  onOpenMemory: () => void;
  onOpenChatData: () => void;
  onNotify: (message: string) => void;
  onVoicePresetChange: (id: string) => void;
  sending: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [voiceOn, setVoiceOn] = useState(() => window.localStorage.getItem("vela-voice-on") === "true");
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [speakingMessageId, setSpeakingMessageId] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const lastSpokenId = useRef<string>("");

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length, sending]);

  const scrollToLatest = () => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    });
  };

  useEffect(() => {
    window.localStorage.setItem("vela-voice-on", String(voiceOn));
    if (!voiceOn) {
      stopSpeaking();
      setSpeakingMessageId("");
    }
  }, [voiceOn]);

  useEffect(() => {
    const lastCompanionMessage = [...messages].reverse().find((message) => message.role === "companion");
    if (voiceOn && lastCompanionMessage && lastCompanionMessage.id !== lastSpokenId.current) {
      lastSpokenId.current = lastCompanionMessage.id;
      setSpeakingMessageId(lastCompanionMessage.id);
      const audio = speakCompanionText(lastCompanionMessage.text, companion, voicePreset);
      const clearSpeaking = () => {
        setSpeakingMessageId((current) =>
          current === lastCompanionMessage.id ? "" : current
        );
      };
      audio?.addEventListener("ended", clearSpeaking, { once: true });
      audio?.addEventListener("error", clearSpeaking, { once: true });
    }
  }, [messages, voiceOn, companion, voicePreset]);

  useEffect(
    () => () => {
      stopSpeaking();
      recognitionRef.current?.abort();
    },
    []
  );

  const interruptVoice = () => {
    stopSpeaking();
    setSpeakingMessageId("");
  };

  const submit = async (text: string) => {
    const clean = text.trim();
    if (!clean || sending) return;
    interruptVoice();
    setDraft("");
    await onSend(clean);
  };

  const speakMessage = (message: Message) => {
    if (!speechSynthesisSupported()) {
      onNotify("This mobile browser does not support voice playback.");
      return;
    }
    interruptVoice();
    setSpeakingMessageId(message.id);
    const audio = speakCompanionText(message.text, companion, voicePreset);
    const clearSpeaking = () => {
      setSpeakingMessageId((current) => (current === message.id ? "" : current));
    };
    audio?.addEventListener("ended", clearSpeaking, { once: true });
    audio?.addEventListener("error", clearSpeaking, { once: true });
  };

  const toggleVoice = () => {
    const next = !voiceOn;
    if (!next) {
      setVoiceOn(false);
      interruptVoice();
      return;
    }
    if (!speechSynthesisSupported()) {
      onNotify("This mobile browser does not support voice playback.");
      return;
    }
    setVoiceOn(true);
    const lastCompanionMessage = [...messages].reverse().find((message) => message.role === "companion");
    if (lastCompanionMessage) {
      lastSpokenId.current = lastCompanionMessage.id;
      setSpeakingMessageId(lastCompanionMessage.id);
      const audio = speakCompanionText(lastCompanionMessage.text, companion, voicePreset);
      const clearSpeaking = () => {
        setSpeakingMessageId((current) =>
          current === lastCompanionMessage.id ? "" : current
        );
      };
      audio?.addEventListener("ended", clearSpeaking, { once: true });
      audio?.addEventListener("error", clearSpeaking, { once: true });
    } else {
      onNotify("Send a message first, then tap the speaker again.");
    }
  };

  const startListening = () => {
    if (!speechRecognitionSupported()) {
      onNotify("Voice input is not supported in this browser. Try Edge or Chrome.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognizer = createSpeechRecognizer(
      (text) => {
        setInterim("");
        setListening(false);
        void submit(text);
      },
      (text) => setInterim(text),
      () => setListening(false),
      (message) => {
        setListening(false);
        onNotify(message);
      }
    );
    if (!recognizer) {
      onNotify("Voice input is not available in this browser.");
      return;
    }
    recognitionRef.current = recognizer;
    setInterim("");
    setListening(true);
    try {
      recognizer.start();
    } catch {
      setListening(false);
      onNotify("Could not start the microphone.");
    }
  };

  return (
    <div className="chat-page">
      <header className="chat-header">
        <button className="icon-button" onClick={onBack} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <div className="chat-person">
          <Avatar companion={companion} size="small" />
          <div>
            <strong>{companion.name}</strong>
            <span>
              <i className="online-dot-inline" /> {companion.status}
            </span>
          </div>
        </div>
        <div className="chat-header-actions">
          <button className="icon-button" onClick={onOpenMemory} aria-label="Memory">
            <Eye size={19} />
          </button>
          <button className="icon-button" onClick={onOpenDevice} aria-label="Device">
            <SlidersHorizontal size={19} />
          </button>
          <button className="icon-button" onClick={onOpenChatData} aria-label="Chat data options">
            <Trash2 size={19} />
          </button>
        </div>
      </header>

      {activeScene ? (
        <div className="active-scene-bar">
          <span>
            <Sparkles size={14} /> Live scene
          </span>
          <strong>{activeScene.title}</strong>
          <small>Setting only · keep talking naturally</small>
          <button onClick={onExitScene} aria-label="Exit scene">
            <X size={14} />
          </button>
        </div>
      ) : null}

      <div className="chat-scroll" ref={scrollRef}>
        <div className="chat-date">Tonight · private room</div>
        <div className="memory-note">
          <Sparkles size={13} />
          <span>{companion.name} remembers how you like to begin.</span>
          <button onClick={onOpenMemory}>View</button>
        </div>

        {messages.map((message) => (
          <MessageBubble
            key={message.id}
            message={message}
            companion={companion}
            speaking={speakingMessageId === message.id}
            onSpeak={speakMessage}
            onPhotoLoad={scrollToLatest}
          />
        ))}
        {loading && messages.length === 0 ? (
          <div className="chat-loading">Opening the private room…</div>
        ) : null}
        {sending ? <TypingBubble companion={companion} /> : null}
      </div>

      <div className="composer-wrap">
        {auth.requiresLogin ? (
          <div className="auth-gate-inline">
            <div className="auth-gate-icon">
              <LockKeyhole size={18} />
            </div>
            <div>
              <strong>Your free guest messages are complete.</strong>
              <p>Create an account to keep this conversation. Your existing messages will move with you.</p>
            </div>
            <button className="button button-primary" onClick={onRequireAuth}>
              Continue
            </button>
          </div>
        ) : (
          <>
            {toy.connected ? (
              <button className="composer-device" onClick={onOpenDevice}>
                <span className="device-pulse">
                  <Waves size={13} />
                </span>
                <span>
                  {companion.name} can feel the room · {toy.aiControl ? "AI control on" : "Manual"}
                </span>
                <strong>
                  {toy.strokeIntensity > 0
                    ? `V ${toy.intensity}% · S ${toy.strokeIntensity}%`
                    : `${toy.intensity}%`}
                </strong>
              </button>
            ) : (
              <button className="composer-device muted" onClick={onOpenDevice}>
                <Bluetooth size={13} />
                <span>Connect a toy to let the story reach you</span>
                <ChevronRight size={14} />
              </button>
            )}

            <div className="bottom-voice-row">
              <button
                className={`bottom-voice-toggle ${voiceOn ? "active" : ""}`}
                onClick={toggleVoice}
                aria-label={voiceOn ? "Turn automatic voice off" : "Turn automatic voice on"}
              >
                {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
                <span>{voiceOn ? "Voice on" : "Voice off"}</span>
                <small>Auto-play replies</small>
              </button>
              <select
                className="voice-preset-select"
                value={voicePreset}
                onChange={(event) => onVoicePresetChange(event.target.value)}
                aria-label="Voice style"
              >
                {voicePresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              <button
                className="voice-preview-button"
                onClick={() => speakCompanionText("靠近一点……我想贴着你说。", companion, voicePreset)}
              >
                试听
              </button>
              <button
                className="voice-preview-button english"
                onClick={() =>
                  speakCompanionText(
                    "Come closer. I want to tell you something.",
                    companion,
                    voicePreset
                  )
                }
              >
                EN
              </button>
            </div>

            <div className="suggestion-row">
              {suggestions.slice(0, 3).map((suggestion) => (
                <button key={suggestion} onClick={() => submit(suggestion)}>
                  {suggestion}
                </button>
              ))}
            </div>

            {!auth.user && !auth.guestUnlimited ? (
              <div className="guest-message-count">
                <LockKeyhole size={11} />
                {auth.remainingGuestMessages} free guest message{auth.remainingGuestMessages === 1 ? "" : "s"} left
              </div>
            ) : null}

            {listening || interim ? (
              <div className="voice-listening-bar">
                <span className="voice-wave">
                  <i />
                  <i />
                  <i />
                </span>
                <span>{interim || `Listening… speak to ${companion.name}`}</span>
                <button onClick={() => recognitionRef.current?.stop()}>Cancel</button>
              </div>
            ) : null}

            <div className="composer">
              <button className="composer-plus" aria-label="Add">
                <Plus size={20} />
              </button>
              <textarea
                rows={1}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void submit(draft);
                  }
                }}
                placeholder={`Message ${companion.name}…`}
              />
              {draft ? (
                <button className="send-button" onClick={() => submit(draft)} aria-label="Send">
                  <Send size={18} />
                </button>
              ) : (
                <button
                  className={`send-button ghost ${listening ? "listening" : ""}`}
                  aria-label="Voice"
                  onClick={startListening}
                >
                  <Mic size={19} />
                </button>
              )}
            </div>
            <p className="composer-note">AI companions are fictional. You are always in control.</p>
          </>
        )}
      </div>
    </div>
  );
}

function ScenesView({
  onStartScene,
  selectedCompanion
}: {
  onStartScene: (scene: Scene) => void;
  selectedCompanion: Companion;
}) {
  return (
    <div className="page scenes-page">
      <header className="page-topbar">
        <div>
          <p className="eyebrow">Curated for tonight</p>
          <h2>Choose a scene.</h2>
        </div>
        <button className="icon-button">
          <SlidersHorizontal size={19} />
        </button>
      </header>

      <div className="filter-row">
        <button className="filter-pill active">For you</button>
        <button className="filter-pill">Slow burn</button>
        <button className="filter-pill">Direct</button>
        <button className="filter-pill">Couples</button>
        <button className="filter-pill">Voice</button>
      </div>

      <section className="scene-editorial">
        <img src={scenes[0].image} alt="" />
        <div className="scene-editorial-overlay" />
        <div className="scene-editorial-copy">
          <p className="eyebrow">Tonight's feature · with {selectedCompanion.name}</p>
          <h1>After Hours</h1>
          <p>The gallery is closed. She has one key, and no intention of hurrying.</p>
          <button className="button button-light" onClick={() => onStartScene(scenes[0])}>
            <Play size={16} fill="currentColor" /> Begin scene
          </button>
        </div>
        <span className="feature-length">12 min</span>
      </section>

      <div className="scene-grid">
        {scenes.map((scene, index) => (
          <button className={`scene-card scene-card-${index + 1}`} key={scene.id} onClick={() => onStartScene(scene)}>
            <img src={scene.image} alt="" />
            <div className="scene-card-shade" />
            <div className="scene-card-top">
              <span>{scene.mood}</span>
              <span>{scene.minutes} min</span>
            </div>
            <div className="scene-card-bottom">
              <strong>{scene.title}</strong>
              <p>{scene.subtitle}</p>
            </div>
          </button>
        ))}
      </div>

      <section className="build-scene-card">
        <div className="build-icon">
          <Sparkles size={23} />
        </div>
        <div>
          <p className="eyebrow">Make it yours</p>
          <h3>Build a scene from a sentence.</h3>
          <p>Choose a place, a mood and one rule. The scene sets the room; the conversation stays yours.</p>
        </div>
        <button className="round-button light-round">
          <ArrowRight size={18} />
        </button>
      </section>
    </div>
  );
}

function RoleplayView({
  onStartRoleplay,
  onStartGroup
}: {
  onStartRoleplay: (companion: Companion) => void;
  onStartGroup: () => void;
}) {
  return (
    <div className="page roleplay-page">
      <header className="page-topbar">
        <div>
          <p className="eyebrow">Private casting room</p>
          <h2>Choose a role.</h2>
        </div>
        <button className="icon-button">
          <Drama size={19} />
        </button>
      </header>

      <section className="roleplay-hero">
        <div>
          <p className="eyebrow">Fictional adults only</p>
          <h1>Step into a different room.</h1>
          <p>
            Pick a character, a setting and a mood. Every role is an original adult character.
            The scene starts with you.
          </p>
        </div>
        <span className="roleplay-hero-mark">
          <Drama size={42} />
        </span>
      </section>

      <button className="group-mode-card" onClick={onStartGroup}>
        <span className="group-mode-icon">
          <Users size={24} />
        </span>
        <span className="group-mode-copy">
          <p className="eyebrow">New · Group room</p>
          <strong>Bring 2–4 characters into one conversation.</strong>
          <small>They react to you and each other. Jealousy, teasing and side conversations included.</small>
        </span>
        <span className="group-mode-action">
          Build a group <ArrowRight size={17} />
        </span>
      </button>

      <div className="roleplay-grid">
        {roleplayCharacters.map((character, index) => (
          <button
            className={`roleplay-card roleplay-card-${(index % 3) + 1}`}
            key={character.id}
            onClick={() => onStartRoleplay(character)}
          >
            <img src={character.image} alt={`${character.name}, ${character.role}`} />
            <div className="roleplay-card-shade" />
            <div className="roleplay-card-top">
              <span>{character.role}</span>
              <span>{character.age}</span>
            </div>
            <div className="roleplay-card-bottom">
              <strong>{character.name}</strong>
              <p>{character.tagline}</p>
              <small>
                <Play size={11} fill="currentColor" /> Start roleplay
              </small>
            </div>
          </button>
        ))}
      </div>

      <div className="roleplay-disclaimer">
        <ShieldCheck size={15} />
        <span>Original fictional adult characters. No family members are used as sexual roles.</span>
      </div>
    </div>
  );
}

const groupSuggestions = [
  "Who is taking the lead tonight?",
  "Don't be polite. Make me choose.",
  "What is each of you thinking right now?",
  "Team up on me."
];

const groupVoiceStyles = [
  "nightshade-seduction",
  "peach-sweet",
  "sultry-lazy",
  "scarlet-mature"
];

const groupVoicePresetFor = (companion: Companion, participants: Companion[]) => {
  const index = participants.findIndex((participant) => participant.id === companion.id);
  return groupVoiceStyles[Math.max(0, index) % groupVoiceStyles.length];
};

const preferredChatLanguage = (): "zh" | "en" => {
  const saved = window.localStorage.getItem("vela-chat-language");
  if (saved === "zh" || saved === "en") return saved;
  return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
};

const languageForText = (text: string): "zh" | "en" =>
  /[\u3400-\u9fff]/.test(text) ? "zh" : "en";

const clientToyDirectiveFromText = (text: string): ToyDirective | null => {
  if (/(停下来|停止|关掉|关闭|别动|\bstop\b)/i.test(text)) {
    return { intensity: 0, pattern: "stop" };
  }
  if (/(最快|最大|最强|开到|拉满|\bmax\b)/i.test(text)) {
    return { intensity: 78, pattern: "pulse" };
  }
  if (/(加速|加快|快点|重一点|\bfaster\b|\bharder\b)/i.test(text)) {
    return { intensity: 62, pattern: "rise" };
  }
  if (/(降速|减速|调低|慢一点|慢点|轻一点|缓一点|\bslower\b|\bgentle\b)/i.test(text)) {
    return { intensity: 28, pattern: "wave" };
  }
  if (/(脉冲|\bpulse\b)/i.test(text)) {
    return { intensity: 48, pattern: "pulse" };
  }
  if (/(steady|持续)/i.test(text)) {
    return { intensity: 36, pattern: "steady" };
  }
  if (
    /(操我|干我|上了我|弄我|进来|插我|顶我|要我|睡我|做爱|用力|深一点|别停|继续操|继续干|快射|要射|高潮|fuck me|take me|inside me|harder|deeper|don't stop|make me come|make me cum)/i.test(
      text
    )
  ) {
    if (/(快射|要射|高潮|come|cum)/i.test(text)) {
      return { intensity: 38, pattern: "wave" };
    }
    if (/(用力|深一点|操我|干我|插我|harder|deeper|fuck me)/i.test(text)) {
      return { intensity: 62, pattern: "rise" };
    }
    return { intensity: 54, pattern: "wave" };
  }
  return null;
};

const localGroupOpening = (
  participants: Companion[],
  language: "zh" | "en"
): GroupMessage[] => {
  const chinese = language === "zh";
  return participants.map((participant, index) => ({
    id: localMessageId(),
    role: "character",
    speakerId: participant.id,
    speakerName: participant.name,
    text:
      index === 0
        ? chinese
          ? "都到齐了。今晚这场只属于我们的性爱派对，谁都不许早退。"
          : "Everyone's here. This private sex party is ours, and nobody's leaving early."
        : index === 1
          ? chinese
            ? `${participants[0].name}，眼神收一收。今晚先靠近谁，看表现。`
            : `${participants[0].name}, save the look. Who gets close tonight depends on performance.`
          : chinese
            ? "那就定了。先碰杯，再选人。"
            : "Settled. First a drink, then we choose.",
    createdAt: Date.now() + index
  }));
};

const groupReturnWelcome = (
  participants: Companion[],
  language: "zh" | "en"
): GroupMessage => {
  const speaker = participants[0];
  const chinese = language === "zh";
  const text = /mira/i.test(speaker.id)
    ? chinese
      ? "你回来了。刚才那点节奏我还留着，坐下吧。"
      : "You're back. I kept that rhythm going. Sit with me."
    : /soren/i.test(speaker.id)
      ? chinese
        ? "你回来了。坐下，刚才的话继续。"
        : "You're back. Sit down and let's continue."
      : /aya/i.test(speaker.id)
        ? chinese
          ? "你回来了。刚才那点安静，我替你留着。"
          : "You're back. I kept the quiet waiting for you."
        : chinese
          ? "你回来了。位置还给你留着。"
          : "You're back. I kept your place.";
  return {
    id: localMessageId(),
    role: "character",
    speakerId: speaker.id,
    speakerName: speaker.name,
    text,
    createdAt: Date.now(),
    ephemeral: true
  };
};

const defaultGroupRoomName = (participants: Companion[], language: "zh" | "en") => {
  const names = participants.slice(0, 2).map((participant) => participant.name).join(" & ");
  return language === "zh" ? `${names}的私密夜局` : `${names}'s After-Dark Room`;
};

const uniqueGroupRoomName = (title: string, rooms: GroupRoomSummary[]) => {
  const used = new Set(rooms.map((room) => room.title));
  if (!used.has(title)) return title;
  let index = 2;
  while (used.has(`${title} · ${index}`)) index += 1;
  return `${title} · ${index}`;
};

const summarizeGroupRoom = (room: GroupRoom): GroupRoomSummary => ({
  id: room.id,
  title: room.title,
  pinned: room.pinned,
  participants: room.participants,
  lastMessage: [...room.messages].reverse().find((message) => message.text)?.text || "",
  messageCount: room.messages.length,
  createdAt: room.createdAt,
  updatedAt: room.updatedAt
});

function GroupView({
  availableCompanions,
  recentRooms,
  roomTitle,
  participants,
  messages,
  autoPlayMessageId,
  sending,
  onStart,
  onOpenRoom,
  onTogglePin,
  onAutoPlayConsumed,
  onSend,
  onLeave,
  onNotify
}: {
  availableCompanions: Companion[];
  recentRooms: GroupRoomSummary[];
  roomTitle: string;
  participants: Companion[];
  messages: GroupMessage[];
  autoPlayMessageId: string | null;
  sending: boolean;
  onStart: (ids: string[]) => void;
  onOpenRoom: (id: string) => Promise<void>;
  onTogglePin: (id: string, pinned: boolean) => Promise<void>;
  onAutoPlayConsumed: () => void;
  onSend: (text: string) => Promise<void>;
  onLeave: () => void;
  onNotify: (message: string) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [voiceOn, setVoiceOn] = useState(
    () => window.localStorage.getItem("vela-group-voice-on") === "true"
  );
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [speakingMessageId, setSpeakingMessageId] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const voiceQueueRef = useRef<Promise<void>>(Promise.resolve());
  const voiceRunRef = useRef(0);
  const roomActive = participants.length >= 2;
  const participantKey = participants.map((participant) => participant.id).join(",");
  const pinnedRooms = recentRooms.filter((room) => room.pinned);
  const unpinnedRooms = recentRooms.filter((room) => !room.pinned);

  useEffect(() => {
    if (!roomActive) return;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth"
      });
    });
  }, [messages.length, roomActive, sending]);

  useEffect(() => {
    window.localStorage.setItem("vela-group-voice-on", String(voiceOn));
    if (!voiceOn) stopSpeaking();
  }, [voiceOn]);

  useEffect(() => {
    voiceRunRef.current += 1;
    spokenIdsRef.current.clear();
    stopSpeaking();
    recognitionRef.current?.abort();
    setListening(false);
    setInterim("");
    setSpeakingMessageId("");
  }, [participantKey]);

  useEffect(() => {
    if (!voiceOn) {
      messages.forEach((message) => {
        if (message.role === "character") spokenIdsRef.current.add(message.id);
      });
      if (autoPlayMessageId) onAutoPlayConsumed();
      return;
    }

    if (autoPlayMessageId) {
      const welcome = messages.find((message) => message.id === autoPlayMessageId);
      messages.forEach((message) => {
        if (message.role === "character" && message.id !== autoPlayMessageId) {
          spokenIdsRef.current.add(message.id);
        }
      });
      if (welcome) {
        spokenIdsRef.current.add(welcome.id);
        const speaker =
          participants.find((participant) => participant.id === welcome.speakerId) ||
          participants[0];
        if (speaker) {
          const run = voiceRunRef.current;
          voiceQueueRef.current = voiceQueueRef.current.then(async () => {
            if (run !== voiceRunRef.current) return;
            setSpeakingMessageId(welcome.id);
            await speakCompanionTextAndWait(
              welcome.text,
              speaker,
              groupVoicePresetFor(speaker, participants)
            );
            if (run === voiceRunRef.current) setSpeakingMessageId("");
          });
        }
      }
      onAutoPlayConsumed();
      return;
    }

    const fresh = messages.filter(
      (message) => message.role === "character" && !spokenIdsRef.current.has(message.id)
    );
    fresh.forEach((message) => spokenIdsRef.current.add(message.id));
    if (fresh.length === 0) return;

    const run = voiceRunRef.current;
    fresh.forEach((message) => {
      const speaker =
        participants.find((participant) => participant.id === message.speakerId) || participants[0];
      if (!speaker) return;
      voiceQueueRef.current = voiceQueueRef.current.then(async () => {
        if (run !== voiceRunRef.current) return;
        setSpeakingMessageId(message.id);
        await speakCompanionTextAndWait(
          message.text,
          speaker,
          groupVoicePresetFor(speaker, participants)
        );
        if (run === voiceRunRef.current) setSpeakingMessageId("");
      });
    });
  }, [autoPlayMessageId, messages, participants, voiceOn]);

  useEffect(
    () => () => {
      voiceRunRef.current += 1;
      stopSpeaking();
      recognitionRef.current?.abort();
      setSpeakingMessageId("");
    },
    []
  );

  const toggleParticipant = (id: string) => {
    setSelectedIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 4) return current;
      return [...current, id];
    });
  };

  const interruptVoicePlayback = () => {
    voiceRunRef.current += 1;
    voiceQueueRef.current = Promise.resolve();
    stopSpeaking();
    setSpeakingMessageId("");
  };

  const submit = (value: string) => {
    const text = value.trim();
    if (!text || sending) return;
    interruptVoicePlayback();
    setDraft("");
    void onSend(text);
  };

  const speakMessage = (message: GroupMessage) => {
    const speaker =
      participants.find((participant) => participant.id === message.speakerId) || participants[0];
    if (!speaker) return;
    if (!speechSynthesisSupported()) {
      onNotify("This browser does not support voice playback.");
      return;
    }
    interruptVoicePlayback();
    setSpeakingMessageId(message.id);
    const audio = speakCompanionText(
      message.text,
      speaker,
      groupVoicePresetFor(speaker, participants)
    );
    const clearSpeaking = () => {
      setSpeakingMessageId((current) => (current === message.id ? "" : current));
    };
    audio?.addEventListener("ended", clearSpeaking, { once: true });
    audio?.addEventListener("error", clearSpeaking, { once: true });
  };

  const toggleVoice = () => {
    if (voiceOn) {
      interruptVoicePlayback();
      setVoiceOn(false);
      return;
    }
    if (!speechSynthesisSupported()) {
      onNotify("This browser does not support voice playback.");
      return;
    }
    messages.forEach((message) => {
      if (message.role === "character") spokenIdsRef.current.add(message.id);
    });
    const latest = [...messages].reverse().find((message) => message.role === "character");
    setVoiceOn(true);
    if (latest) {
      const speaker =
        participants.find((participant) => participant.id === latest.speakerId) || participants[0];
      if (speaker) {
        const run = voiceRunRef.current;
        voiceQueueRef.current = voiceQueueRef.current.then(async () => {
          if (run !== voiceRunRef.current) return;
          setSpeakingMessageId(latest.id);
          await speakCompanionTextAndWait(
            latest.text,
            speaker,
            groupVoicePresetFor(speaker, participants)
          );
          if (run === voiceRunRef.current) setSpeakingMessageId("");
        });
      }
    } else {
      onNotify("Send a message first, then turn voice on.");
    }
  };

  const startListening = () => {
    if (!speechRecognitionSupported()) {
      onNotify("Voice input is not supported in this browser. Try Edge or Chrome.");
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognizer = createSpeechRecognizer(
      (text) => {
        setInterim("");
        setListening(false);
        submit(text);
      },
      (text) => setInterim(text),
      () => setListening(false),
      (message) => {
        setListening(false);
        onNotify(message);
      }
    );
    if (!recognizer) {
      onNotify("Voice input is not available in this browser.");
      return;
    }
    recognitionRef.current = recognizer;
    setInterim("");
    setListening(true);
    try {
      recognizer.start();
    } catch {
      setListening(false);
      onNotify("Could not start the microphone.");
    }
  };

  const leaveRoom = () => {
    interruptVoicePlayback();
    onLeave();
  };

  const renderRoomSection = (eyebrow: string, title: string, rooms: GroupRoomSummary[]) =>
    rooms.length > 0 ? (
      <section className="group-recent-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">{eyebrow}</p>
            <h3>{title}</h3>
          </div>
          <span className="mini-status">{rooms.length}</span>
        </div>
        <div className="group-recent-list">
          {rooms.map((room) => (
            <div className={`group-recent-room ${room.pinned ? "pinned" : ""}`} key={room.id}>
              <button
                className="group-recent-open"
                onClick={() => void onOpenRoom(room.id)}
              >
                <span className="group-recent-avatars">
                  {room.participants.slice(0, 3).map((participant) => (
                    <Avatar key={participant.id} companion={participant} size="small" />
                  ))}
                </span>
                <span className="group-recent-copy">
                  <strong>{room.title}</strong>
                  <small>{room.lastMessage || "Open the room to continue."}</small>
                </span>
              </button>
              <span className="group-recent-meta">
                {formatTime(room.updatedAt)}
                <button
                  className={`group-room-pin ${room.pinned ? "active" : ""}`}
                  onClick={() => void onTogglePin(room.id, !room.pinned)}
                  aria-label={room.pinned ? `Unpin ${room.title}` : `Pin ${room.title}`}
                >
                  <Pin size={13} fill={room.pinned ? "currentColor" : "none"} />
                </button>
              </span>
            </div>
          ))}
        </div>
      </section>
    ) : null;

  if (!roomActive) {
    return (
      <div className="page group-lobby">
        <header className="page-topbar">
          <div>
            <p className="eyebrow">Private group casting</p>
            <h2>Build the room.</h2>
          </div>
          <span className="group-count-badge">{selectedIds.length}/4</span>
        </header>

        <section className="group-lobby-hero">
          <div>
            <p className="eyebrow">Multi-character room</p>
            <h1>One user. Several very interested voices.</h1>
            <p>
              Choose 2–4 characters. They speak to you and to each other, compete for attention,
              and react to the chemistry in the room.
            </p>
          </div>
          <span className="group-hero-icon">
            <Users size={44} />
          </span>
        </section>

        <div className="group-selection-bar">
          <div>
            <strong>{selectedIds.length < 2 ? "Choose at least two characters" : `${selectedIds.length} characters selected`}</strong>
            <span>Every character is an original fictional adult.</span>
          </div>
          <button
            className="button button-primary"
            disabled={selectedIds.length < 2}
            onClick={() => onStart(selectedIds)}
          >
            Start private room <ArrowRight size={16} />
          </button>
        </div>

        {renderRoomSection("Pinned rooms", "Always within reach", pinnedRooms)}
        {renderRoomSection(
          pinnedRooms.length ? "Other group rooms" : "Group rooms",
          "Keep several rooms going",
          unpinnedRooms
        )}

        <div className="group-cast-grid">
          {availableCompanions.map((companion) => {
            const selected = selectedIds.includes(companion.id);
            return (
              <button
                className={`group-cast-card ${selected ? "selected" : ""}`}
                key={companion.id}
                onClick={() => toggleParticipant(companion.id)}
              >
                <img src={companion.image} alt={`${companion.name}, ${companion.role}`} />
                <span className="group-cast-shade" />
                <span className="group-cast-check">{selected ? <Check size={15} /> : <Plus size={15} />}</span>
                <span className="group-cast-copy">
                  <strong>{companion.name}</strong>
                  <small>{companion.role}</small>
                </span>
              </button>
            );
          })}
        </div>

        <div className="roleplay-disclaimer">
          <ShieldCheck size={15} />
          <span>Adult group banter stays flirty and non-graphic. No family roles or coercion.</span>
        </div>
      </div>
    );
  }

  return (
    <div className="group-room-page">
      <header className="group-room-header">
        <button className="icon-button" onClick={leaveRoom} aria-label="Leave group room">
          <ArrowLeft size={20} />
        </button>
        <div className="group-room-title">
          <div className="group-avatar-stack">
            {participants.map((participant) => (
              <Avatar key={participant.id} companion={participant} size="small" />
            ))}
          </div>
          <div>
            <strong>{roomTitle || participants.map((participant) => participant.name).join(", ")}</strong>
            <span>
              {participants.map((participant) => participant.name).join(", ")} · {participants.length} characters
            </span>
          </div>
        </div>
        <button className="icon-button" onClick={leaveRoom} aria-label="End group room">
          <X size={19} />
        </button>
      </header>

      <div className="group-chat-scroll" ref={scrollRef}>
        <div className="group-room-intro">
          <Users size={15} />
          <span>Everyone can see the room. The characters will react to you and each other.</span>
        </div>

        {messages.map((message) => {
          const isUser = message.role === "user";
          const speaker =
            participants.find((participant) => participant.id === message.speakerId) || participants[0];
          return (
            <div
              className={`message-row ${isUser ? "user" : "companion"} group-message-row ${
                speakingMessageId === message.id ? "is-speaking" : ""
              }`}
              key={message.id}
            >
              {!isUser ? <Avatar companion={speaker} size="small" /> : null}
              <div className="message-stack group-message-stack">
                {!isUser ? (
                  <div className="group-speaker-label">
                    <strong>{speaker.name}</strong>
                    <span>{speaker.role}</span>
                  </div>
                ) : null}
                <div className={`message-bubble ${isUser ? "user-bubble" : "companion-bubble"}`}>
                  {message.text.split("\n").map((line, index) =>
                    line ? <p key={`${message.id}-${index}`}>{line}</p> : <br key={`${message.id}-${index}`} />
                  )}
                </div>
                <div className="message-meta">
                  <span>{formatTime(message.createdAt)}</span>
                  {speakingMessageId === message.id ? (
                    <span className="speaking-pill">
                      <Volume2 size={10} /> Speaking
                    </span>
                  ) : null}
                  {!isUser ? (
                    <button
                      className="message-speak"
                      onClick={() => speakMessage(message)}
                      aria-label={`Play ${speaker.name}'s voice`}
                    >
                      <Volume2 size={11} />
                      Voice
                    </button>
                  ) : null}
                  {!isUser ? <span>{speaker.voice}</span> : null}
                </div>
              </div>
            </div>
          );
        })}

        {sending ? (
          <div className="message-row companion group-typing-row">
            <div className="group-typing-avatars">
              {participants.slice(0, 2).map((participant) => (
                <Avatar key={participant.id} companion={participant} size="small" />
              ))}
            </div>
            <div className="message-stack">
              <div className="group-speaker-label">
                <strong>{participants.slice(0, 2).map((participant) => participant.name).join(" + ")}</strong>
                <span>{messages.length === 0 ? "are opening the room" : "are thinking"}</span>
              </div>
              <div className="typing-bubble">
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="group-composer-wrap">
        <div className="bottom-voice-row group-voice-row">
          <button
            className={`bottom-voice-toggle ${voiceOn ? "active" : ""}`}
            onClick={toggleVoice}
            type="button"
            aria-label={voiceOn ? "Turn group voice off" : "Turn group voice on"}
          >
            {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span>{voiceOn ? "Group voice on" : "Group voice off"}</span>
            <small>Auto-play each character</small>
          </button>
          <span className="group-voice-note">
            Different voice per character · first is Nightshade, second is Sweet
          </span>
        </div>

        <div className="suggestion-row">
          {groupSuggestions.map((suggestion) => (
            <button key={suggestion} onClick={() => submit(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>

        {listening || interim ? (
          <div className="voice-listening-bar">
            <span className="voice-wave">
              <i />
              <i />
              <i />
            </span>
            <span>{interim || "Listening… speak to the whole room"}</span>
            <button
              type="button"
              onClick={() => {
                recognitionRef.current?.stop();
                setListening(false);
              }}
            >
              Cancel
            </button>
          </div>
        ) : null}

        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            submit(draft);
          }}
        >
          <button className="composer-plus" type="button" aria-label="Group room">
            <Users size={19} />
          </button>
          <textarea
            rows={1}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit(draft);
              }
            }}
            placeholder="Message the whole room…"
          />
          {draft.trim() ? (
            <button className="send-button" type="submit" aria-label="Send" disabled={sending}>
              <Send size={18} />
            </button>
          ) : (
            <button
              className={`send-button ghost ${listening ? "listening" : ""}`}
              type="button"
              aria-label="Voice input"
              onClick={startListening}
            >
              <Mic size={19} />
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

function ConnectionRing({ toy }: { toy: ToyState }) {
  const ring = toy.connected ? toy.intensity : 0;
  return (
    <div className={`connection-ring ${toy.connected ? "connected" : ""}`} style={{ "--level": `${ring * 3.6}deg` } as React.CSSProperties}>
      <div className="connection-ring-inner">
        <Waves size={28} />
        <strong>{toy.connected ? `${toy.intensity}%` : "Off"}</strong>
        <span>{toy.connected ? patternLabels[toy.pattern] : "Not connected"}</span>
      </div>
    </div>
  );
}

function DeviceView({
  toy,
  setToy,
  companion,
  notify,
  realToy,
  onConnectProtocol,
  onDisconnectReal,
  onSendRealIntensity,
  onSendRealStroke
}: {
  toy: ToyState;
  setToy: React.Dispatch<React.SetStateAction<ToyState>>;
  companion: Companion;
  notify: (message: string) => void;
  realToy: { status: "idle" | "connecting" | "connected" | "error"; name?: string; protocolId?: string; message?: string };
  onConnectProtocol: (protocolId: string) => Promise<void>;
  onDisconnectReal: () => Promise<void>;
  onSendRealIntensity: (value: number) => void;
  onSendRealStroke: (value: number) => void;
}) {
  const [connecting, setConnecting] = useState(false);
  const activeRealProtocol = gattToyProtocols.find((protocol) => protocol.id === realToy.protocolId);
  const strokeSupported = Boolean(activeRealProtocol?.strokeCommand);

  const connectDemo = () => {
    if (realToy.status === "connected") void onDisconnectReal();
    setConnecting(true);
    window.setTimeout(() => {
      setToy((current) => ({
        ...current,
        connected: true,
        consent: true,
        name: "VELA Demo · Pulse",
        intensity: 18,
        strokeIntensity: 0,
        pattern: "wave"
      }));
      setConnecting(false);
      notify("Demo device connected");
    }, 850);
  };

  const disconnect = () => {
    if (realToy.status === "connected") void onDisconnectReal();
    setToy((current) => ({
      ...current,
      connected: false,
      intensity: 0,
      strokeIntensity: 0,
      pattern: "stop",
      consent: false
    }));
    notify("Device disconnected");
  };

  const updateIntensity = (value: number) => {
    if (!toy.connected) return;
    onSendRealIntensity(value);
    setToy((current) => ({
      ...current,
      intensity: clamp(value, 0, current.maxIntensity),
      pattern: value === 0 ? "stop" : current.pattern === "stop" ? "steady" : current.pattern
    }));
  };

  const setPattern = (pattern: ToyDirective["pattern"]) => {
    if (!toy.connected) return;
    onSendRealIntensity(pattern === "stop" ? 0 : Math.max(12, toy.intensity));
    if (pattern === "stop" && strokeSupported) onSendRealStroke(0);
    setToy((current) => ({
      ...current,
      pattern,
      intensity: pattern === "stop" ? 0 : Math.max(12, current.intensity),
      strokeIntensity: pattern === "stop" ? 0 : current.strokeIntensity ?? 0
    }));
  };

  const updateStroke = (value: number) => {
    if (!toy.connected || !strokeSupported) return;
    const bounded = clamp(value, 0, toy.maxIntensity);
    onSendRealStroke(bounded);
    setToy((current) => ({ ...current, strokeIntensity: bounded }));
  };

  return (
    <div className="page device-page">
      <header className="page-topbar">
        <div>
          <p className="eyebrow">Connected room</p>
          <h2>The story reaches you.</h2>
        </div>
        <button className="icon-button">
          <ShieldCheck size={19} />
        </button>
      </header>

      <section className="device-hero">
        <ConnectionRing toy={toy} />
        <div className="device-hero-copy">
          <div className="status-line">
            <span className={toy.connected ? "status-dot connected" : "status-dot"} />
            {toy.connected ? `${toy.name} connected` : "No toy connected"}
          </div>
          <h3>{toy.connected ? `${companion.name} can shape the room.` : "Pair once. Stay in control."}</h3>
          <p>
            {toy.connected
              ? "The AI can choose only from your approved patterns and intensity range. You can stop instantly at any time."
              : "Try the demo device, or connect a supported toy through a local bridge. Nothing starts until you explicitly allow it."}
          </p>
          {toy.connected ? (
            <button className="button button-danger" onClick={disconnect}>
              <CircleStop size={17} /> Disconnect
            </button>
          ) : (
            <button className="button button-primary" onClick={connectDemo} disabled={connecting}>
              <Bluetooth size={17} /> {connecting ? "Pairing…" : "Connect demo device"}
            </button>
          )}
        </div>
      </section>

      <section className="device-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Manual control</p>
            <h3>Intensity</h3>
          </div>
          <strong className="intensity-value">{toy.intensity}%</strong>
        </div>
        <input
          className="intensity-slider"
          type="range"
          min="0"
          max={toy.maxIntensity}
          value={toy.intensity}
          onChange={(event) => updateIntensity(Number(event.target.value))}
          disabled={!toy.connected}
          style={{ "--fill": `${(toy.intensity / toy.maxIntensity) * 100}%` } as React.CSSProperties}
        />
        <div className="slider-labels">
          <span>0</span>
          <span>Your limit · {toy.maxIntensity}%</span>
        </div>

        {strokeSupported ? (
          <div className="stroke-control">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Second channel</p>
                <h3>Stroke</h3>
              </div>
              <strong className="intensity-value">{toy.strokeIntensity ?? 0}%</strong>
            </div>
            <input
              className="intensity-slider"
              type="range"
              min="0"
              max={toy.maxIntensity}
              value={toy.strokeIntensity ?? 0}
              onChange={(event) => updateStroke(Number(event.target.value))}
              disabled={!toy.connected}
              style={{ "--fill": `${((toy.strokeIntensity ?? 0) / toy.maxIntensity) * 100}%` } as React.CSSProperties}
            />
            <div className="slider-labels">
              <span>Off</span>
              <span>Independent from vibration · limit {toy.maxIntensity}%</span>
            </div>
          </div>
        ) : null}

        <div className="pattern-grid">
          {(["steady", "pulse", "wave", "rise"] as const).map((pattern) => (
            <button
              key={pattern}
              className={`pattern-button ${toy.pattern === pattern ? "active" : ""}`}
              onClick={() => setPattern(pattern)}
              disabled={!toy.connected}
            >
              {pattern === "steady" ? <Radio size={17} /> : pattern === "pulse" ? <Zap size={17} /> : pattern === "wave" ? <Waves size={17} /> : <ArrowRight size={17} />}
              {patternLabels[pattern]}
            </button>
          ))}
        </div>

        <button className="stop-button" onClick={() => setPattern("stop")} disabled={!toy.connected}>
          <CircleStop size={18} />
          Stop everything
        </button>
      </section>

      <section className="safety-grid">
        <div className="safety-card">
          <ShieldCheck size={20} />
          <div>
            <h3>Hard limit</h3>
            <p>Set an absolute ceiling the AI can never exceed.</p>
          </div>
          <strong>{toy.maxIntensity}%</strong>
        </div>
        <label className="safety-card toggle-card">
          <div>
            <h3>AI control</h3>
            <p>Let {companion.name} choose from approved patterns.</p>
          </div>
          <input
            type="checkbox"
            checked={toy.aiControl}
            onChange={(event) => setToy((current) => ({ ...current, aiControl: event.target.checked }))}
          />
          <span className="switch" />
        </label>
        <div className="safety-card">
          <LockKeyhole size={20} />
          <div>
            <h3>Session consent</h3>
            <p>Control permission ends when the room closes.</p>
          </div>
          <span className="consent-chip">{toy.consent ? "Granted" : "Required"}</span>
        </div>
      </section>

      <section className="hardware-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Real hardware</p>
            <h3>Connect a supported toy</h3>
          </div>
          <span className={`mini-status ${realToy.status === "connected" ? "good" : ""}`}>
            {realToy.status === "connected" ? "BLE connected" : "BLE"}
          </span>
        </div>
        <p className="hardware-intro">
          Commands are sent from the phone directly to the toy. VELA cloud only stores your account and preferences.
        </p>
        {!webBluetoothSupported() ? (
          <div className="hardware-warning">
            <LockKeyhole size={16} />
            <span>
              This browser cannot connect directly to Bluetooth toys. Use Chrome or Edge on Android/desktop. iPhone requires the native VELA app.
            </span>
          </div>
        ) : null}
        <div className="hardware-list">
          {toyProtocols.map((protocol) => {
            const isCurrent = realToy.protocolId === protocol.id;
            const isSupportedProtocol =
              protocol.connection === "gatt" && protocol.intensityCommand(50).length > 0;
            return (
              <div className={`hardware-row ${isCurrent ? "connected" : ""}`} key={protocol.id}>
                <img
                  className="hardware-image"
                  src={protocol.image}
                  alt={`${protocol.brand} ${protocol.model}`}
                  loading="eager"
                  decoding="async"
                />
                <div className="hardware-brand">
                  <span>{protocol.brand}</span>
                  <strong>{protocol.model}</strong>
                </div>
                <div className="hardware-meta">
                  <span>{protocol.actuator}</span>
                  <small>{protocol.note}</small>
                </div>
                <button
                  className={`button ${isCurrent ? "button-ghost" : "button-primary"}`}
                  disabled={!webBluetoothSupported() || !isSupportedProtocol || realToy.status === "connecting"}
                  onClick={() => void onConnectProtocol(protocol.id)}
                >
                  {protocol.connection === "advertising"
                    ? "Native only"
                    : !isSupportedProtocol
                      ? "Pending"
                      : isCurrent && realToy.status === "connected"
                        ? "Reconnect"
                        : realToy.status === "connecting"
                          ? "Pairing…"
                          : "Connect"}
                </button>
              </div>
            );
          })}
        </div>
        {realToy.status === "error" && realToy.message ? (
          <div className="auth-error">{realToy.message}</div>
        ) : null}
      </section>

      <section className="device-connect-card">
        <div className="connect-card-icon">
          <Link2 size={20} />
        </div>
        <div>
          <p className="eyebrow">Real hardware</p>
          <h3>Lovense and multi-brand bridge</h3>
          <p>
            The prototype ships with a demo adapter. The production adapter is designed for Lovense Remote and Buttplug / Intiface, exposed through a local bridge so credentials never live in the browser.
          </p>
        </div>
        <ChevronRight size={19} />
      </section>
    </div>
  );
}

function ProfileView({
  profile,
  auth,
  toy,
  companion,
  onOpenPlans,
  onOpenMemory,
  onSignIn,
  onLogout,
  aiMode,
}: {
  profile: ProfileState;
  auth: AuthState;
  toy: ToyState;
  companion: Companion;
  onOpenPlans: () => void;
  onOpenMemory: () => void;
  onSignIn: () => void;
  onLogout: () => void;
  aiMode: "checking" | "demo" | "model";
}) {
  const displayName = auth.user?.name || profile.displayName;
  return (
    <div className="page profile-page">
      <header className="page-topbar">
        <div>
          <p className="eyebrow">Your private space</p>
          <h2>{displayName}'s VELA.</h2>
        </div>
        <button className="icon-button">
          <Settings size={19} />
        </button>
      </header>

      <section className="profile-card">
        <div className="profile-orb">
          <span>{displayName.slice(0, 1)}</span>
        </div>
        <div>
          <h3>{displayName}</h3>
          <p>
            {auth.user
              ? auth.user.email
              : auth.guestUnlimited
                ? "Guest · unlimited messages"
                : `Guest · ${auth.remainingGuestMessages} of ${auth.guestMessageLimit} messages left`}
          </p>
        </div>
        {auth.user ? (
          <button className="button button-ghost" onClick={onLogout}>
            <LogOut size={15} /> Sign out
          </button>
        ) : (
          <button className="button button-light" onClick={onSignIn}>
            Sign in
          </button>
        )}
      </section>

      <div className="profile-grid">
        <button className="profile-tile tall" onClick={onOpenMemory}>
          <div className="tile-top">
            <Sparkles size={19} />
            <ChevronRight size={17} />
          </div>
          <div>
            <p className="eyebrow">Memory room</p>
            <h3>What {companion.name} remembers</h3>
            <p>Your companion's memories are private to this account.</p>
          </div>
        </button>

        <button className="profile-tile" onClick={onOpenPlans}>
          <Heart size={19} />
          <h3>Relationship</h3>
          <p>Growing · 6 nights together</p>
        </button>

        <div className="profile-tile">
          <Waves size={19} />
          <h3>Connected toy</h3>
          <p>{toy.connected ? toy.name : "Not connected"}</p>
        </div>
      </div>

      <section className="settings-list">
        <button className="settings-row" onClick={auth.user ? undefined : onSignIn}>
          <div className="settings-icon">
            <Mail size={18} />
          </div>
          <div>
            <strong>Account</strong>
            <span>{auth.user ? auth.user.email : "Email or Google sign-in required after 3 messages"}</span>
          </div>
          <span className={`mini-status ${auth.user ? "good" : ""}`}>
            {auth.user ? "Secured" : "Guest"}
          </span>
        </button>
        <div className="settings-row">
          <div className="settings-icon">
            {aiMode === "model" ? <Cloud size={18} /> : <Cpu size={18} />}
          </div>
          <div>
            <strong>Intelligence</strong>
            <span>{aiMode === "model" ? "Connected model" : aiMode === "demo" ? "Local demo intelligence" : "Checking…"}</span>
          </div>
          <span className={`mini-status ${aiMode === "model" ? "good" : ""}`}>
            {aiMode === "model" ? "Live" : "Demo"}
          </span>
        </div>
        <button className="settings-row">
          <div className="settings-icon">
            <ShieldCheck size={18} />
          </div>
          <div>
            <strong>Privacy & safety</strong>
            <span>Hard limits · consent · data controls</span>
          </div>
          <ChevronRight size={17} />
        </button>
        <button className="settings-row">
          <div className="settings-icon">
            <Volume2 size={18} />
          </div>
          <div>
            <strong>Voice & sound</strong>
            <span>Voice notes · ambient sound</span>
          </div>
          <ChevronRight size={17} />
        </button>
        <button className="settings-row">
          <div className="settings-icon">
            <Users size={18} />
          </div>
          <div>
            <strong>Partner mode</strong>
            <span>Invite someone into a private room</span>
          </div>
          <span className="soon-chip">Soon</span>
        </button>
      </section>

      {!auth.user ? (
        <button className="reset-button" onClick={onSignIn}>
          Create an account or sign in
        </button>
      ) : null}
      <p className="prototype-note">
        VELA v0.2 · Account isolation enabled. Conversations are scoped to the signed-in user on the server.
      </p>
    </div>
  );
}

function MemoryModal({
  companion,
  memories,
  onClose
}: {
  companion: Companion;
  memories: string[];
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal memory-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X size={19} />
        </button>
        <Avatar companion={companion} size="large" />
        <p className="eyebrow">Memory room</p>
        <h2>What {companion.name} carries forward.</h2>
        <p className="modal-subtitle">You can remove a memory at any time. It will stop shaping the conversation immediately.</p>
        <div className="memory-list">
          {memories.map((memory, index) => (
            <div className="memory-item" key={memory}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <p>{memory}</p>
              <button aria-label="Remove memory">
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
        <button className="button button-primary full" onClick={onClose}>
          Keep these memories
        </button>
      </div>
    </div>
  );
}

function ChatDataModal({
  companion,
  onClose,
  onClearVisible,
  onDeletePermanent
}: {
  companion: Companion;
  onClose: () => void;
  onClearVisible: () => Promise<void>;
  onDeletePermanent: () => Promise<void>;
}) {
  const [working, setWorking] = useState<"clear" | "delete" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const run = async (action: "clear" | "delete", callback: () => Promise<void>) => {
    setWorking(action);
    try {
      await callback();
    } catch {
      // The parent handler owns user-facing error messages.
    } finally {
      setWorking(null);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={working ? undefined : onClose}>
      <div className="modal chat-data-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose} disabled={Boolean(working)}>
          <X size={19} />
        </button>
        <p className="eyebrow">Chat data</p>
        <h2>Choose what happens to this conversation.</h2>
        <p className="modal-subtitle">
          These controls affect your private conversation with {companion.name}.
        </p>

        <div className="chat-data-actions">
          <div className="chat-data-card">
            <span className="chat-data-icon">
              <Eye size={20} />
            </span>
            <div>
              <h3>Clear visible chat</h3>
              <p>
                Removes the current chat from the screen. Messages, memories and learned preferences remain stored in the background.
              </p>
            </div>
            <button
              className="button button-ghost"
              disabled={Boolean(working)}
              onClick={() => void run("clear", onClearVisible)}
            >
              {working === "clear" ? "Clearing…" : "Clear display"}
            </button>
          </div>

          <div className={`chat-data-card danger ${confirmDelete ? "confirming" : ""}`}>
            <span className="chat-data-icon">
              <Trash2 size={20} />
            </span>
            <div>
              <h3>Delete permanently</h3>
              <p>
                Deletes every message visible or hidden, plus all memories for {companion.name}. The conversation will return to its original opening.
              </p>
            </div>
            <button
              className="button button-danger"
              disabled={Boolean(working)}
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                void run("delete", onDeletePermanent);
              }}
            >
              {working === "delete"
                ? "Deleting…"
                : confirmDelete
                  ? "Confirm permanent delete"
                  : "Delete permanently"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function CharacterCreator({
  onClose,
  onCreated
}: {
  onClose: () => void;
  onCreated: (companion: Companion) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [age, setAge] = useState("27");
  const [role, setRole] = useState("");
  const [bio, setBio] = useState("");
  const [traits, setTraits] = useState("Observant, Playful, Direct");
  const [voice, setVoice] = useState("Warm, intimate and unhurried");
  const [opening, setOpening] = useState("I was hoping you'd come back. Tell me what kind of night you want.");
  const [customPrompt, setCustomPrompt] = useState("");
  const [portrait, setPortrait] = useState({
    image: "/images/aya.jpg",
    accent: "rose" as Companion["accent"],
    label: "Aya"
  });
  const [portraitMode, setPortraitMode] = useState<"presets" | "upload" | "ai">("presets");
  const [theme, setTheme] = useState("neon-noir");
  const [aiDescription, setAiDescription] = useState("");
  const [generating, setGenerating] = useState(false);
  const [portraitError, setPortraitError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const portraits = [
    { image: "/images/aya.jpg", accent: "rose" as const, label: "Aya" },
    { image: "/images/soren.jpg", accent: "amber" as const, label: "Soren" },
    { image: "/images/mira-v2.jpg", accent: "violet" as const, label: "Mira" }
  ];
  const themes = [
    { id: "neon-noir", label: "Neon Noir", accent: "violet" as const },
    { id: "soft-cinema", label: "Soft Cinema", accent: "rose" as const },
    { id: "after-hours", label: "After Hours", accent: "rose" as const },
    { id: "studio", label: "Studio", accent: "amber" as const },
    { id: "warm-film", label: "Warm Film", accent: "amber" as const }
  ];

  const compressUpload = (file: File) =>
    new Promise<string>((resolve, reject) => {
      if (!file.type.startsWith("image/")) {
        reject(new Error("Choose an image file."));
        return;
      }
      if (file.size > 6 * 1024 * 1024) {
        reject(new Error("Image must be smaller than 6 MB."));
        return;
      }
      const image = new Image();
      const objectUrl = URL.createObjectURL(file);
      image.onload = () => {
        const maxWidth = 640;
        const maxHeight = 896;
        const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        if (!context) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error("Could not process this image."));
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not read this image."));
      };
      image.src = objectUrl;
    });

  const handleUpload = async (file?: File) => {
    if (!file) return;
    setPortraitError("");
    try {
      const image = await compressUpload(file);
      setPortrait({ image, accent: theme ? (themes.find((item) => item.id === theme)?.accent ?? "rose") : "rose", label: "Uploaded" });
    } catch (uploadError) {
      setPortraitError(uploadError instanceof Error ? uploadError.message : "Could not process this image.");
    }
  };

  const handleGenerate = async () => {
    setPortraitError("");
    if (aiDescription.trim().length < 3) {
      setPortraitError("Describe their face, hair, clothing and mood.");
      return;
    }
    setGenerating(true);
    try {
      const result = await generatePortrait(aiDescription, theme);
      setPortrait({
        image: result.image,
        accent: themes.find((item) => item.id === theme)?.accent ?? "violet",
        label: "AI portrait"
      });
    } catch (generationError) {
      setPortraitError(generationError instanceof Error ? generationError.message : "Could not generate the portrait.");
    } finally {
      setGenerating(false);
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const traitList = traits
        .split(",")
        .map((trait) => trait.trim())
        .filter(Boolean)
        .slice(0, 5);
      const companion = await createCustomCompanion({
        name,
        age: Number(age),
        role,
        bio,
        traits: traitList,
        voice,
        opening,
        customPrompt,
        image: portrait.image,
        accent: portrait.accent
      });
      await onCreated(companion);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not create this character.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop creator-backdrop">
      <div className="modal creator-modal">
        <button className="modal-close" onClick={onClose}>
          <X size={19} />
        </button>
        <div className="creator-layout">
          <aside className={`creator-preview accent-${portrait.accent}`}>
            <img src={portrait.image} alt="" />
            <div className="creator-preview-shade" />
            <div className="creator-preview-copy">
              <p className="eyebrow">Your character</p>
              <h2>{name || "Untitled"}</h2>
              <p>{role || "Choose who they are."}</p>
              <div className="creator-preview-traits">
                {traits
                  .split(",")
                  .map((trait) => trait.trim())
                  .filter(Boolean)
                  .slice(0, 3)
                  .map((trait) => (
                    <span key={trait}>{trait}</span>
                  ))}
              </div>
            </div>
          </aside>

          <form className="creator-form" onSubmit={submit}>
            <div>
              <p className="eyebrow">Create your own</p>
              <h2>Who do you want to meet?</h2>
              <p className="modal-subtitle">
                Build a fictional adult character with a distinct voice, history and way of moving through the room.
              </p>
            </div>

            <div className="portrait-mode-tabs">
              <button type="button" className={portraitMode === "presets" ? "active" : ""} onClick={() => setPortraitMode("presets")}>
                Presets
              </button>
              <button type="button" className={portraitMode === "upload" ? "active" : ""} onClick={() => setPortraitMode("upload")}>
                Upload
              </button>
              <button type="button" className={portraitMode === "ai" ? "active" : ""} onClick={() => setPortraitMode("ai")}>
                AI portrait
              </button>
            </div>

            {portraitMode === "presets" ? (
              <div className="creator-portrait-row">
                {portraits.map((item) => (
                  <button
                    type="button"
                    className={`creator-portrait ${portrait.image === item.image ? "selected" : ""}`}
                    key={item.image}
                    onClick={() => setPortrait(item)}
                  >
                    <img src={item.image} alt={item.label} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {portraitMode === "upload" ? (
              <label className="portrait-upload">
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void handleUpload(event.target.files?.[0])} />
                <span className="new-avatar">
                  <Plus size={19} />
                </span>
                <span>
                  <strong>Upload your portrait</strong>
                  <small>JPEG, PNG or WebP · automatically cropped and compressed</small>
                </span>
              </label>
            ) : null}

            {portraitMode === "ai" ? (
              <div className="ai-portrait-panel">
                <div className="theme-row">
                  {themes.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={theme === item.id ? "active" : ""}
                      onClick={() => setTheme(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  maxLength={600}
                  value={aiDescription}
                  onChange={(event) => setAiDescription(event.target.value)}
                  placeholder="Describe their face, hair, clothing and mood. Example: silver ear cuff, dark bob, black silk shirt, quiet and magnetic."
                />
                <button type="button" className="button button-ghost full" onClick={() => void handleGenerate()} disabled={generating}>
                  <Sparkles size={15} /> {generating ? "Generating portrait…" : "Generate AI portrait"}
                </button>
                <small className="ai-portrait-note">
                  Fictional adults only · fully clothed and non-explicit · one free generation per minute
                </small>
              </div>
            ) : null}

            {portraitError ? <div className="auth-error">{portraitError}</div> : null}

            <div className="creator-field-grid">
              <label>
                <span>Name</span>
                <input
                  required
                  maxLength={40}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Nova"
                />
              </label>
              <label>
                <span>Age</span>
                <input
                  required
                  type="number"
                  min="18"
                  max="99"
                  value={age}
                  onChange={(event) => setAge(event.target.value)}
                />
              </label>
            </div>

            <label>
              <span>Role / occupation</span>
              <input
                required
                maxLength={60}
                value={role}
                onChange={(event) => setRole(event.target.value)}
                placeholder="e.g. Night-shift radio host"
              />
            </label>

            <label>
              <span>Personality traits · comma separated</span>
              <input value={traits} onChange={(event) => setTraits(event.target.value)} />
            </label>

            <label>
              <span>Voice and speaking style</span>
              <input value={voice} onChange={(event) => setVoice(event.target.value)} />
            </label>

            <label>
              <span>Opening line</span>
              <textarea
                required
                rows={3}
                maxLength={1200}
                value={opening}
                onChange={(event) => setOpening(event.target.value)}
              />
            </label>

            <label>
              <span>Background</span>
              <textarea
                rows={3}
                maxLength={700}
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                placeholder="What shaped them? What do they notice about you?"
              />
            </label>

            <label>
              <span>Extra character instructions</span>
              <textarea
                rows={2}
                maxLength={1200}
                value={customPrompt}
                onChange={(event) => setCustomPrompt(event.target.value)}
                placeholder="Optional: boundaries, relationship style, topics they love..."
              />
            </label>

            {error ? <div className="auth-error">{error}</div> : null}

            <div className="creator-footer">
              <span>
                <ShieldCheck size={13} /> Adult fictional character · private to your account or guest session
              </span>
              <button className="button button-primary" type="submit" disabled={saving}>
                <Sparkles size={16} /> {saving ? "Creating…" : "Create character"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function AuthModal({
  required,
  googleEnabled,
  onClose,
  onSuccess
}: {
  required: boolean;
  googleEnabled: boolean;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        await signup(email, password, name);
      } else {
        await login(email, password);
      }
      await onSuccess();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop auth-backdrop" onMouseDown={required ? undefined : onClose}>
      <div className="modal auth-modal" onMouseDown={(event) => event.stopPropagation()}>
        {!required ? (
          <button className="modal-close" onClick={onClose}>
            <X size={19} />
          </button>
        ) : null}
        <div className="auth-mark">
          <LockKeyhole size={21} />
        </div>
        <p className="eyebrow">{required ? "Your 3 guest messages are complete" : "Private account"}</p>
        <h2>{required ? "Sign in to keep going." : "Keep your story yours."}</h2>
        <p className="modal-subtitle">
          Your conversations are isolated to your account. Nobody else can open your private rooms from their account.
        </p>

        <div className="auth-tabs">
          <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>
            Sign in
          </button>
          <button className={mode === "signup" ? "active" : ""} onClick={() => setMode("signup")}>
            Create account
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {mode === "signup" ? (
            <label>
              <span>Name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="How should we call you?" />
            </label>
          ) : null}
          <label>
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>
          <label>
            <span>Password</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          </label>
          {error ? <div className="auth-error">{error}</div> : null}
          <button className="button button-primary full" type="submit" disabled={loading}>
            <Mail size={16} />
            {loading ? "Working…" : mode === "signup" ? "Create account" : "Continue with email"}
          </button>
        </form>

        {googleEnabled ? (
          <>
            <div className="auth-divider">
              <span>or</span>
            </div>
            <a className="google-button" href="/api/auth/google">
              <span className="google-g">G</span>
              Continue with Google
            </a>
          </>
        ) : (
          <p className="auth-config-note">Google sign-in is ready in code but not configured yet.</p>
        )}

        <div className="auth-trust">
          <ShieldCheck size={13} /> Server-side sessions · private conversation records
        </div>
      </div>
    </div>
  );
}

function PlansModal({ onClose, onChoose }: { onClose: () => void; onChoose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal plans-modal" onMouseDown={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>
          <X size={19} />
        </button>
        <p className="eyebrow">Go deeper</p>
        <h2>Choose how close you want to get.</h2>
        <p className="modal-subtitle">This is a prototype checkout. No payment will be taken.</p>
        <div className="plan-options">
          <button className="plan-option">
            <span>Free</span>
            <strong>$0</strong>
            <small>8 messages · demo device</small>
          </button>
          <button className="plan-option featured" onClick={onChoose}>
            <span className="popular">Most chosen</span>
            <span>Plus</span>
            <strong>$9.99<small>/mo</small></strong>
            <small>Unlimited chat · memory · AI toy control</small>
          </button>
          <button className="plan-option" onClick={onChoose}>
            <span>Duo</span>
            <strong>$14.99<small>/mo</small></strong>
            <small>Everything in Plus · partner room · two devices</small>
          </button>
        </div>
        <div className="plan-trust">
          <LockKeyhole size={14} /> Cancel anytime · private billing descriptor
        </div>
      </div>
    </div>
  );
}

function Toast({ message }: { message: string }) {
  return (
    <div className="toast">
      <Check size={16} />
      {message}
    </div>
  );
}

export default function App() {
  const [profile, setProfile] = useStoredState<ProfileState>("vela-profile-v2", initialProfile);
  const [toy, setToy] = useStoredState<ToyState>("vela-toy-v2", initialToy);
  const [voicePreset, setVoicePreset] = useStoredState<string>(
    "vela-voice-preset-v1",
    defaultVoicePresetId
  );
  const [realToy, setRealToy] = useState<{
    status: "idle" | "connecting" | "connected" | "error";
    name?: string;
    protocolId?: string;
    message?: string;
  }>({ status: "idle" });
  const realToyAdapterRef = useRef<BluetoothToyAdapter | null>(null);
  const [selectedCompanionId, setSelectedCompanionId] = useStoredState<string>("vela-companion-v2", "aya");
  const [view, setView] = useState<View>("discover");
  const [sending, setSending] = useState(false);
  const [conversationLoading, setConversationLoading] = useState(true);
  const [showMemory, setShowMemory] = useState(false);
  const [showChatData, setShowChatData] = useState(false);
  const [showPlans, setShowPlans] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [showCreator, setShowCreator] = useState(false);
  const [toast, setToast] = useState("");
  const [aiMode, setAiMode] = useState<"checking" | "demo" | "model">("checking");
  const [auth, setAuth] = useState<AuthState>(emptyAuth);
  const [messages, setMessages] = useState<Message[]>([]);
  const [memories, setMemories] = useState<string[]>([]);
  const [activeScene, setActiveScene] = useState<Scene | null>(null);
  const [customCompanions, setCustomCompanions] = useState<Companion[]>([]);
  const [groupRoomId, setGroupRoomId] = useState<string | null>(null);
  const [groupRoomTitle, setGroupRoomTitle] = useState("");
  const [groupAutoPlayMessageId, setGroupAutoPlayMessageId] = useState<string | null>(null);
  const [recentGroupRooms, setRecentGroupRooms] = useState<GroupRoomSummary[]>([]);
  const [groupParticipants, setGroupParticipants] = useState<Companion[]>([]);
  const [groupMessages, setGroupMessages] = useState<GroupMessage[]>([]);
  const [groupSending, setGroupSending] = useState(false);

  const allCompanions = useMemo(
    () => [...companions, ...roleplayCharacters, ...customCompanions],
    [customCompanions]
  );
  const selectedCompanion = useMemo(
    () => allCompanions.find((companion) => companion.id === selectedCompanionId) ?? companions[0],
    [allCompanions, selectedCompanionId]
  );
  const displayedMemories = memories.length ? memories : selectedCompanion.memories;

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const connectRealProtocol = async (protocolId: string) => {
    const protocol = gattToyProtocols.find((item) => item.id === protocolId);
    if (!protocol) return;
    setRealToy({ status: "connecting", protocolId });
    try {
      realToyAdapterRef.current?.disconnect();
      const adapter = new BluetoothToyAdapter(protocol);
      const info = await adapter.connect();
      realToyAdapterRef.current = adapter;
      setRealToy({ status: "connected", protocolId, name: info.name });
      setToy((current) => ({
        ...current,
        connected: true,
        mode: "bridge",
        name: info.name,
        intensity: 18,
        strokeIntensity: 0,
        pattern: "wave",
        consent: true
      }));
      await adapter.setIntensity(18);
      notify(`${info.name} connected`);
    } catch (error) {
      setRealToy({
        status: "error",
        protocolId,
        message: error instanceof Error ? error.message : "Could not connect to this toy."
      });
    }
  };

  const disconnectRealToy = async () => {
    try {
      await realToyAdapterRef.current?.stop();
    } catch {
      // Disconnect still needs to proceed if the final BLE write fails.
    }
    realToyAdapterRef.current?.disconnect();
    realToyAdapterRef.current = null;
    setRealToy({ status: "idle" });
    setToy((current) => ({
      ...current,
      connected: false,
      intensity: 0,
      strokeIntensity: 0,
      pattern: "stop",
      consent: false
    }));
    notify("Hardware disconnected");
  };

  const sendRealIntensity = (intensity: number) => {
    if (realToy.status !== "connected" || !realToyAdapterRef.current) return;
    void realToyAdapterRef.current.setIntensity(clamp(intensity, 0, toy.maxIntensity)).catch((error) => {
      setRealToy({
        status: "error",
        protocolId: realToy.protocolId,
        message: error instanceof Error ? error.message : "Bluetooth command failed."
      });
    });
  };

  const sendRealStroke = (intensity: number) => {
    if (realToy.status !== "connected" || !realToyAdapterRef.current) return;
    void realToyAdapterRef.current
      .setStroke(clamp(intensity, 0, toy.maxIntensity))
      .catch((error) => {
        setRealToy({
          status: "error",
          protocolId: realToy.protocolId,
          message: error instanceof Error ? error.message : "Stroke command failed."
        });
      });
  };

  const sendRealChannels = (vibration: number, stroke: number) => {
    if (realToy.status !== "connected" || !realToyAdapterRef.current) return;
    void realToyAdapterRef.current
      .setVibrationAndStroke(
        clamp(vibration, 0, toy.maxIntensity),
        clamp(stroke, 0, toy.maxIntensity)
      )
      .catch((error) => {
        setRealToy({
          status: "error",
          protocolId: realToy.protocolId,
          message: error instanceof Error ? error.message : "Dual-channel command failed."
        });
      });
  };

  const applyConversation = (payload: {
    messages: Message[];
    memories: string[];
    auth: AuthState;
    sceneId: string | null;
  }) => {
    setMessages(payload.messages);
    setMemories(payload.memories);
    setAuth(payload.auth);
    setActiveScene(payload.sceneId ? scenes.find((scene) => scene.id === payload.sceneId) ?? null : null);
  };

  const loadConversation = async (companionId: string) => {
    const companion = allCompanions.find((item) => item.id === companionId) ?? companions[0];
    setConversationLoading(true);
    try {
      const payload = await ensureConversation(companionId, companion.opening.join("\n\n"));
      applyConversation(payload);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not open this conversation.");
    } finally {
      setConversationLoading(false);
    }
  };

  const clearVisibleConversation = async () => {
    try {
      stopSpeaking();
      const payload = await hideConversation(selectedCompanion.id);
      applyConversation(payload);
      setActiveScene(null);
      setShowChatData(false);
      notify("Visible chat cleared — memories remain stored.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not clear the visible chat.");
    }
  };

  const permanentlyDeleteConversation = async () => {
    try {
      stopSpeaking();
      await deleteConversationPermanently(selectedCompanion.id);
      const payload = await ensureConversation(
        selectedCompanion.id,
        selectedCompanion.opening.join("\n\n")
      );
      applyConversation(payload);
      setActiveScene(null);
      setShowChatData(false);
      notify("Chat and memories permanently deleted.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not permanently delete the chat.");
    }
  };

  useEffect(() => {
    fetch("/api/health")
      .then((response) => response.json())
      .then((data: { aiConfigured?: boolean; version?: string }) => {
        setAiMode(data.aiConfigured ? "model" : "demo");
        if (
          data.version &&
          data.version !== appVersion &&
          !window.sessionStorage.getItem("vela-version-reload")
        ) {
          window.sessionStorage.setItem("vela-version-reload", "1");
          window.location.reload();
        }
      })
      .catch(() => setAiMode("demo"));
  }, []);

  useEffect(() => {
    if (!profile.ageVerified) return;
    let cancelled = false;
    setConversationLoading(true);
    const companion = allCompanions.find((item) => item.id === selectedCompanionId) ?? companions[0];
    ensureConversation(companion.id, companion.opening.join("\n\n"))
      .then((payload) => {
        if (!cancelled) applyConversation(payload);
      })
      .catch((error) => {
        if (!cancelled) notify(error instanceof Error ? error.message : "Could not open this conversation.");
      })
      .finally(() => {
        if (!cancelled) setConversationLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [profile.ageVerified, selectedCompanionId, allCompanions]);

  useEffect(() => {
    if (!profile.ageVerified) return;
    getCustomCompanions()
      .then((items) => setCustomCompanions(items))
      .catch(() => undefined);
  }, [profile.ageVerified]);

  useEffect(() => {
    if (!profile.ageVerified) return;
    getGroupRooms()
      .then((rooms) => setRecentGroupRooms(rooms))
      .catch(() => undefined);
  }, [profile.ageVerified, auth.user?.id, auth.isGuest]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authResult = params.get("auth");
    if (authResult === "google-ok") {
      notify("Google account connected");
      window.history.replaceState({}, "", window.location.pathname);
      void loadConversation(selectedCompanionId);
    } else if (authResult === "google-error") {
      notify("Google sign-in could not be completed");
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(
    () => () => {
      realToyAdapterRef.current?.stop().catch(() => undefined);
      realToyAdapterRef.current?.disconnect();
      stopSpeaking();
    },
    []
  );

  useEffect(() => {
    if (view !== "chat" && view !== "group") stopSpeaking();
  }, [view]);

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) stopSpeaking();
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    window.addEventListener("pagehide", stopSpeaking);
    return () => {
      document.removeEventListener("visibilitychange", stopWhenHidden);
      window.removeEventListener("pagehide", stopSpeaking);
    };
  }, []);

  const acceptAge = () => {
    setProfile((current) => ({ ...current, ageVerified: true }));
  };

  const selectCompanion = (id: string) => {
    setSelectedCompanionId(id);
    setActiveScene(null);
    notify(`${allCompanions.find((companion) => companion.id === id)?.name ?? "Companion"} is close`);
  };

  const openChat = () => {
    setView("chat");
  };

  const startRoleplay = async (character: Companion) => {
    setSelectedCompanionId(character.id);
    setView("chat");
    notify(`${character.name} is ready`);
    await loadConversation(character.id);
  };

  const persistGroupRoom = async (
    id: string | null,
    participants: Companion[],
    messages: GroupMessage[],
    title?: string
  ) => {
    try {
      const persistedMessages = messages.filter((message) => !message.ephemeral);
      const room = await saveGroupRoom(id, participants, persistedMessages, title);
      setGroupRoomId(room.id);
      setRecentGroupRooms((current) => [
        summarizeGroupRoom(room),
        ...current.filter((item) => item.id !== room.id)
      ]);
      return room;
    } catch {
      notify("The group room could not be saved.");
      return null;
    }
  };

  const startGroupRoom = async (ids: string[]) => {
    const selected = ids
      .map((id) => allCompanions.find((companion) => companion.id === id))
      .filter((companion): companion is Companion => Boolean(companion))
      .slice(0, 4);
    if (selected.length < 2) {
      notify("Choose at least two characters.");
      return;
    }
    setGroupRoomId(null);
    setGroupRoomTitle("");
    setGroupAutoPlayMessageId(null);
    setGroupParticipants(selected);
    setGroupMessages([]);
    setGroupSending(true);
    setView("group");
    const language = preferredChatLanguage();
    let openingMessages: GroupMessage[];
    let generatedTitle = defaultGroupRoomName(selected, language);
    try {
      const payload = await startGroupRoomChat(selected, language);
      if (payload.title?.trim()) generatedTitle = payload.title.trim();
      openingMessages = payload.replies.map((reply, index) => ({
          id: localMessageId(),
          role: "character" as const,
          speakerId: reply.speakerId,
          speakerName: reply.speakerName,
          text: reply.text,
          createdAt: Date.now() + index
        }));
    } catch {
      openingMessages = localGroupOpening(selected, language);
    }
    const roomTitle = uniqueGroupRoomName(generatedTitle, recentGroupRooms);
    setGroupRoomTitle(roomTitle);
    setGroupMessages(openingMessages);
    await persistGroupRoom(null, selected, openingMessages, roomTitle);
    setGroupSending(false);
  };

  const sendGroupChatMessage = async (text: string) => {
    if (groupSending || groupParticipants.length < 2) return;
    const userMessage: GroupMessage = {
      id: localMessageId(),
      role: "user",
      text,
      createdAt: Date.now()
    };
    const nextMessages = [...groupMessages, userMessage].slice(-24);
    setGroupMessages(nextMessages);
    setGroupSending(true);
    const language = languageForText(text);
    window.localStorage.setItem("vela-chat-language", language);
    let updatedMessages = nextMessages;
    try {
      const payload = await sendGroupMessage(
        groupParticipants,
        nextMessages,
        language
      );
      const replies: GroupMessage[] = payload.replies.map((reply, index) => ({
        id: localMessageId(),
        role: "character",
        speakerId: reply.speakerId,
        speakerName: reply.speakerName,
        text: reply.text,
        createdAt: Date.now() + index
      }));
      updatedMessages = [...nextMessages, ...replies].slice(-30);
    } catch {
      const chinese = /[\u3400-\u9fff]/.test(text);
      const first = groupParticipants[0];
      const second = groupParticipants[1];
      updatedMessages = [
        ...nextMessages,
        {
          id: localMessageId(),
          role: "character" as const,
          speakerId: first.id,
          speakerName: first.name,
          text: chinese
            ? "先别急着把答案交给别人。你刚那句话，我想听你单独再说一遍。"
            : "Don't hand that answer to someone else yet. I want to hear you say it again.",
          createdAt: Date.now()
        },
        {
          id: localMessageId(),
          role: "character" as const,
          speakerId: second.id,
          speakerName: second.name,
          text: chinese
            ? `我可没打算安静看着。${first.name}问完以后，轮到我挑你最藏不住的那一句。`
            : `I'm not sitting this one out. After ${first.name}, I get the part you're trying hardest not to admit.`,
          createdAt: Date.now() + 1
        }
      ].slice(-30);
    }
    setGroupMessages(updatedMessages);
    await persistGroupRoom(groupRoomId, groupParticipants, updatedMessages, groupRoomTitle);
    setGroupSending(false);
  };

  const leaveGroupRoom = () => {
    stopSpeaking();
    setGroupRoomId(null);
    setGroupRoomTitle("");
    setGroupAutoPlayMessageId(null);
    setGroupParticipants([]);
    setGroupMessages([]);
    setGroupSending(false);
    setView("group");
  };

  const openSavedGroupRoom = async (id: string) => {
    try {
      const room = await getGroupRoom(id);
      const welcome = groupReturnWelcome(room.participants, preferredChatLanguage());
      setGroupRoomId(room.id);
      setGroupRoomTitle(room.title);
      setGroupAutoPlayMessageId(welcome.id);
      setGroupParticipants(room.participants);
      setGroupMessages([...room.messages, welcome]);
      setGroupSending(false);
      setView("group");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not open this group room.");
    }
  };

  const toggleGroupRoomPin = async (id: string, pinned: boolean) => {
    try {
      const room = await setGroupRoomPinned(id, pinned);
      const summary = summarizeGroupRoom(room);
      setRecentGroupRooms((current) =>
        [summary, ...current.filter((item) => item.id !== room.id)].sort(
          (a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt
        )
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update the pinned room.");
    }
  };

  const startScene = async (scene: Scene) => {
    const companion = companions.find((item) => item.id === scene.companionId) ?? companions[0];
    setSelectedCompanionId(companion.id);
    setView("chat");
    try {
      await ensureConversation(companion.id, companion.opening.join("\n\n"));
      const payload = await startConversationScene(companion, scene);
      applyConversation(payload);
      notify(`Scene started: ${scene.title}`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not start this scene.");
    }
  };

  const updateToyFromDirective = (directive?: ToyDirective) => {
    if (!directive || !toy.connected || !toy.aiControl) return;
    const intensity = directive.pattern === "stop" ? 0 : clamp(directive.intensity, 0, toy.maxIntensity);
    const activeProtocol = gattToyProtocols.find((protocol) => protocol.id === realToy.protocolId);
    if (activeProtocol?.strokeCommand) {
      sendRealChannels(intensity, intensity);
    } else {
      sendRealIntensity(intensity);
    }
    setToy((current) => ({
      ...current,
      intensity,
      strokeIntensity: activeProtocol?.strokeCommand
        ? intensity
        : current.strokeIntensity ?? 0,
      pattern: directive.pattern
    }));
  };

  const sendMessage = async (text: string) => {
    if (!profile.ageVerified || sending) return;
    if (auth.requiresLogin) {
      setShowAuth(true);
      return;
    }

    const pending: Message = {
      id: localMessageId(),
      role: "user",
      text,
      createdAt: Date.now()
    };
    setMessages((current) => [...current, pending]);
    const immediateToyDirective = clientToyDirectiveFromText(text);
    if (immediateToyDirective) updateToyFromDirective(immediateToyDirective);
    setSending(true);

    try {
      const response = await sendConversationMessage(
        selectedCompanion,
        text,
        activeScene,
        toy.connected,
        toy.aiControl
      );
      setMessages((current) => [
        ...current.filter((message) => message.id !== pending.id),
        response.userMessage,
        response.companionMessage
      ]);
      setAuth(response.auth);
      updateToyFromDirective(response.directive);
      if (response.auth.requiresLogin) {
        notify("Three guest messages used — sign in to continue");
      }
    } catch (error) {
      setMessages((current) => current.filter((message) => message.id !== pending.id));
      const requestError = error as Error & { code?: string; payload?: { auth?: AuthState } };
      if (requestError.code === "AUTH_REQUIRED") {
        if (requestError.payload?.auth) setAuth(requestError.payload.auth);
        setShowAuth(true);
      } else {
        notify(requestError.message || "Message could not be sent.");
      }
    } finally {
      setSending(false);
    }
  };

  const handleAuthSuccess = async () => {
    setShowAuth(false);
    notify("Signed in — your account memories are back");
    const items = await getCustomCompanions();
    setCustomCompanions(items);
    await loadConversation(selectedCompanionId);
    setView("chat");
  };

  const handleLogout = async () => {
    try {
      await logout();
      const items = await getCustomCompanions();
      setCustomCompanions(items);
      await loadConversation(selectedCompanionId);
      setShowAuth(false);
      notify("Signed out");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not sign out.");
    }
  };

  const choosePlan = () => {
    setShowPlans(false);
    notify("Plus activated for this prototype");
  };

  const handleCharacterCreated = async (companion: Companion) => {
    setCustomCompanions((current) => [...current, companion]);
    setSelectedCompanionId(companion.id);
    setShowCreator(false);
    setView("chat");
    notify(`${companion.name} is ready`);
    const payload = await ensureConversation(companion.id, companion.opening.join("\n\n"));
    applyConversation(payload);
  };

  if (!profile.ageVerified) {
    return <AgeGate onAccept={acceptAge} />;
  }

  return (
    <div className="app-shell">
      <ShellSidebar
        view={view}
        setView={setView}
        auth={auth}
        toy={toy}
        selectedCompanion={selectedCompanion}
      />

      <main className="app-main">
        {view === "discover" ? (
          <DiscoverView
            profile={profile}
            auth={auth}
            toy={toy}
            allCompanions={allCompanions}
            selectedCompanion={selectedCompanion}
            onSelectCompanion={selectCompanion}
            onOpenChat={openChat}
            onStartScene={startScene}
            onCreateCompanion={() => setShowCreator(true)}
            onOpenDevice={() => setView("device")}
            onOpenPlans={() => setShowPlans(true)}
          />
        ) : null}

        {view === "chat" ? (
          <ChatView
            companion={selectedCompanion}
            messages={messages}
            activeScene={activeScene}
            toy={toy}
            voicePreset={voicePreset}
            auth={auth}
            loading={conversationLoading}
            onBack={() => setView("discover")}
            onExitScene={() => {
              setActiveScene(null);
              notify("Scene closed — keep talking naturally");
            }}
            onRequireAuth={() => setShowAuth(true)}
            onSend={sendMessage}
            onOpenDevice={() => setView("device")}
            onOpenMemory={() => setShowMemory(true)}
            onOpenChatData={() => setShowChatData(true)}
            onNotify={notify}
            onVoicePresetChange={setVoicePreset}
            sending={sending}
          />
        ) : null}

        {view === "scenes" ? (
          <ScenesView onStartScene={startScene} selectedCompanion={selectedCompanion} />
        ) : null}

        {view === "group" ? (
          <GroupView
            availableCompanions={allCompanions}
            recentRooms={recentGroupRooms}
            roomTitle={groupRoomTitle}
            participants={groupParticipants}
            messages={groupMessages}
            autoPlayMessageId={groupAutoPlayMessageId}
            sending={groupSending}
            onStart={startGroupRoom}
            onOpenRoom={openSavedGroupRoom}
            onTogglePin={toggleGroupRoomPin}
            onAutoPlayConsumed={() => setGroupAutoPlayMessageId(null)}
            onSend={sendGroupChatMessage}
            onLeave={leaveGroupRoom}
            onNotify={notify}
          />
        ) : null}

        {view === "roleplay" ? (
          <RoleplayView onStartRoleplay={startRoleplay} onStartGroup={() => setView("group")} />
        ) : null}

        {view === "device" ? (
          <DeviceView
            toy={toy}
            setToy={setToy}
            companion={selectedCompanion}
            notify={notify}
            realToy={realToy}
            onConnectProtocol={connectRealProtocol}
            onDisconnectReal={disconnectRealToy}
            onSendRealIntensity={sendRealIntensity}
            onSendRealStroke={sendRealStroke}
          />
        ) : null}

        {view === "profile" ? (
          <ProfileView
            profile={profile}
            auth={auth}
            toy={toy}
            companion={selectedCompanion}
            onOpenPlans={() => setShowPlans(true)}
            onOpenMemory={() => setShowMemory(true)}
            onSignIn={() => setShowAuth(true)}
            onLogout={handleLogout}
            aiMode={aiMode}
          />
        ) : null}
      </main>

      <MobileNav view={view} setView={setView} />

      {showMemory ? (
        <MemoryModal
          companion={selectedCompanion}
          memories={displayedMemories}
          onClose={() => setShowMemory(false)}
        />
      ) : null}

      {showChatData ? (
        <ChatDataModal
          companion={selectedCompanion}
          onClose={() => setShowChatData(false)}
          onClearVisible={clearVisibleConversation}
          onDeletePermanent={permanentlyDeleteConversation}
        />
      ) : null}

      {showAuth ? (
        <AuthModal
          required={auth.requiresLogin}
          googleEnabled={auth.googleEnabled}
          onClose={() => setShowAuth(false)}
          onSuccess={handleAuthSuccess}
        />
      ) : null}

      {showCreator ? (
        <CharacterCreator onClose={() => setShowCreator(false)} onCreated={handleCharacterCreated} />
      ) : null}

      {showPlans ? <PlansModal onClose={() => setShowPlans(false)} onChoose={choosePlan} /> : null}

      {toast ? <Toast message={toast} /> : null}
    </div>
  );
}
