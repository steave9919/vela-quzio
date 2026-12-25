import type { Companion } from "./types";

type RecognitionResultLike = {
  isFinal: boolean;
  0: { transcript: string };
};

type RecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<RecognitionResultLike>;
};

type RecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type RecognitionConstructor = new () => RecognitionInstance;

let currentAudio: HTMLAudioElement | null = null;
let currentAudioDone: (() => void) | null = null;

const getRecognitionConstructor = () => {
  const candidate = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition;
};

export const speechRecognitionSupported = () => Boolean(getRecognitionConstructor());
export const speechSynthesisSupported = () => "Audio" in window;

export const createSpeechRecognizer = (
  onFinal: (text: string) => void,
  onInterim: (text: string) => void,
  onEnd: () => void,
  onError: (message: string) => void
) => {
  const Recognition = getRecognitionConstructor();
  if (!Recognition) return null;

  const recognition = new Recognition();
  recognition.lang = navigator.language?.toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let interim = "";
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const text = result[0]?.transcript?.trim() ?? "";
      if (result.isFinal && text) onFinal(text);
      else interim += `${text} `;
    }
    onInterim(interim.trim());
  };
  recognition.onerror = (event) => {
    const message =
      event.error === "not-allowed"
        ? "Microphone permission was denied."
        : event.error === "no-speech"
          ? "I didn't hear anything. Try the microphone again."
          : `Voice input error: ${event.error}`;
    onError(message);
  };
  recognition.onend = onEnd;
  return recognition;
};

export const stopSpeaking = () => {
  currentAudioDone?.();
  currentAudioDone = null;
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio.removeAttribute("src");
    currentAudio.load();
    currentAudio = null;
  }
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
};

const createCompanionAudio = (text: string, companion: Companion, voicePreset: string) => {
  if (!speechSynthesisSupported() || !text.trim()) return null;
  stopSpeaking();

  const params = new URLSearchParams({
    text: text.slice(0, 1800),
    accent: companion.accent,
    character: companion.name,
    style: voicePreset
  });
  const audio = new Audio(`/api/tts?${params.toString()}`);
  audio.preload = "auto";
  currentAudio = audio;
  audio.addEventListener(
    "ended",
    () => {
      if (currentAudio === audio) currentAudio = null;
    },
    { once: true }
  );
  return audio;
};

export const speakCompanionText = (text: string, companion: Companion, voicePreset: string) => {
  const audio = createCompanionAudio(text, companion, voicePreset);
  if (!audio) return null;
  void audio.play().catch((error) => {
    console.warn("Voice playback failed:", error);
  });
  return audio;
};

export const speakCompanionTextAndWait = (
  text: string,
  companion: Companion,
  voicePreset: string
) =>
  new Promise<void>((resolve) => {
    const audio = createCompanionAudio(text, companion, voicePreset);
    if (!audio) {
      resolve();
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      if (currentAudio === audio) currentAudio = null;
      if (currentAudioDone === done) currentAudioDone = null;
      resolve();
    };
    currentAudioDone = done;
    audio.addEventListener("ended", done, { once: true });
    audio.addEventListener("error", done, { once: true });
    void audio.play().catch(() => done());
  });
