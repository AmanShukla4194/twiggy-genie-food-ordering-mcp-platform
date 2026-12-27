"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export function cleanTextForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/#+\s*/g, "")
    .replace(/₹\s*(\d+)/g, "$1 rupees")
    .replace(/[•|]/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 600);
}

export function speakText(text: string, lang: "en" | "hinglish") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = lang === "hinglish" ? "hi-IN" : "en-IN";
    utterance.rate = 1.03;
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) =>
        lang === "hinglish"
          ? v.lang.toLowerCase().includes("hi-in")
          : v.lang.toLowerCase().includes("en-in")
      ) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful no-op
  }
}

export function stopSpeaking() {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

export function VoiceMicButton({
  language,
  onTranscript,
  onInterim,
  disabled,
}: {
  language: "en" | "hinglish";
  onTranscript: (finalText: string) => void;
  onInterim?: (text: string) => void;
  disabled?: boolean;
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const ctor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;
    setSupported(Boolean(ctor));
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggle = () => {
    if (disabled) return;
    setErrorMsg(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) {
      setSupported(false);
      setErrorMsg("Voice input requires Chrome or Edge.");
      return;
    }

    try {
      const rec = new Ctor();
      // hi-IN excels at Hinglish code-switching; en-IN handles Indian English crisply
      rec.lang = language === "hinglish" ? "hi-IN" : "en-IN";
      rec.continuous = false;
      rec.interimResults = true;

      let finalAccum = "";

      rec.onresult = (ev) => {
        let interim = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const piece = ev.results[i][0]?.transcript || "";
          if (ev.results[i].isFinal) {
            finalAccum += piece + " ";
          } else {
            interim += piece;
          }
        }
        if (interim && onInterim) onInterim(interim.trim());
        if (finalAccum.trim()) {
          onInterim?.("");
          onTranscript(finalAccum.trim());
          finalAccum = "";
        }
      };

      rec.onerror = (ev) => {
        setListening(false);
        onInterim?.("");
        if (ev.error === "not-allowed") {
          setErrorMsg("Microphone permission blocked.");
        } else if (ev.error !== "no-speech") {
          setErrorMsg(`Voice error: ${ev.error || "try again"}`);
        }
      };

      rec.onend = () => {
        setListening(false);
        onInterim?.("");
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setErrorMsg("Could not start microphone.");
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        disabled={disabled || !supported}
        title={
          !supported
            ? "Voice input works in Chrome / Edge (Web Speech API)"
            : listening
              ? "Stop recording"
              : `Speak order (${language === "hinglish" ? "Hinglish / hi-IN" : "Indian English / en-IN"})`
        }
        className={cn(
          "relative flex h-10 w-10 items-center justify-center rounded-xl transition-all",
          listening
            ? "bg-[#d92d20] text-white shadow-md"
            : supported
              ? "bg-[#f3eee6] text-[#4b4037] hover:bg-[#ffe8de] hover:text-[#d94814]"
              : "cursor-not-allowed bg-[#f3eee6] text-[#b4a89b]"
        )}
      >
        {listening && (
          <span className="animate-voice-ring absolute inset-0 rounded-xl bg-[#d92d20]" />
        )}
        {listening ? (
          <span className="relative flex items-center gap-[2px]">
            <span className="animate-eq-1 w-[3px] rounded-full bg-white" />
            <span className="animate-eq-2 w-[3px] rounded-full bg-white" />
            <span className="animate-eq-3 w-[3px] rounded-full bg-white" />
          </span>
        ) : supported ? (
          <Mic className="h-[18px] w-[18px]" />
        ) : (
          <MicOff className="h-[18px] w-[18px]" />
        )}
      </button>
      {errorMsg && (
        <div className="absolute bottom-12 right-0 z-30 whitespace-nowrap rounded-lg bg-[#1a1512] px-2.5 py-1 text-[11px] font-medium text-white shadow-lg">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
