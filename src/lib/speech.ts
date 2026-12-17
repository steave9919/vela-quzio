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

const getRecognitionConstructor = () => {
  const candidate = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition;
};

export const speechRecognitionSupported = () => Boolean(getRecognitionConstructor());
export const speechSynthesisSupported = () =>
  "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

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

const cleanSpeechText = (text: string) =>
  text
    .replace(/[*_#>`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1800);

const voiceSettings = (companion: Companion) => {
  if (companion.accent === "violet") return { rate: 1.03, pitch: 1.12 };
  if (companion.accent === "amber") return { rate: 0.9, pitch: 0.9 };
  return { rate: 0.93, pitch: 1.02 };
};

export const stopSpeaking = () => {
  if (speechSynthesisSupported()) window.speechSynthesis.cancel();
};

export const speakCompanionText = (text: string, companion: Companion) => {
  if (!speechSynthesisSupported() || !text.trim()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) synth.cancel();
  try {
    synth.resume();
  } catch {
    // Some mobile browsers expose resume but reject it before the first utterance.
  }

  const utterance = new SpeechSynthesisUtterance(cleanSpeechText(text));
  const settings = voiceSettings(companion);
  utterance.rate = settings.rate;
  utterance.pitch = settings.pitch;
  utterance.volume = 1;

  const voices = synth.getVoices();
  const isChinese = /[\u3400-\u9fff]/.test(text);
  const language = isChinese ? "zh" : "en";
  const matchingVoices = voices.filter((voice) => voice.lang.toLowerCase().startsWith(language));
  const voice =
    matchingVoices.find((candidate) =>
      companion.voice.toLowerCase().includes("male") ||
      companion.voice.toLowerCase().includes("低") ||
      companion.voice.toLowerCase().includes("沉")
        ? /male|man|yunxi|yunyang|liang/i.test(candidate.name)
        : /female|woman|xiaoxiao|xiaoyi|siqi/i.test(candidate.name)
    ) ?? matchingVoices[0];

  if (voice) utterance.voice = voice;
  utterance.onerror = (event) => {
    console.warn("Speech synthesis failed:", event.error);
  };
  synth.speak(utterance);
};
