import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  AudioLines,
  Languages,
  Loader2,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { RankedMarketRecommendation } from "@/lib/recommend";
import {
  buildMarketRecommendationAnnouncement,
  pickBestSpeechVoice,
  type VoiceLangMode,
} from "@/lib/voice-announcement";
import { cn } from "@/lib/utils";

type SpeechState =
  | "idle"
  | "starting"
  | "speaking"
  | "paused"
  | "stopped"
  | "muted"
  | "unsupported"
  | "blocked"
  | "error";

type Props = {
  cropName: string;
  quantityKg: number;
  listedPricePerKg?: number | undefined;
  unit?: string | undefined;
  district?: string | undefined;
  location?: string | undefined;
  recommendations: RankedMarketRecommendation[];
  /** True once listing saved AND Top 3 market recommendations + explanation finished loading. */
  readyToAnnounce: boolean;
  /** Unique identifier per published listing event so re-renders / refetches never double-speak. */
  triggerKey: string | null;
  onSpeakingMarketIndexChange?: ((index: number | null) => void) | undefined;
};

const LANG_OPTIONS: { id: VoiceLangMode; label: string }[] = [
  { id: "mixed", label: "ಕನ್ನಡ + Eng" },
  { id: "kn", label: "ಕನ್ನಡ" },
  { id: "en", label: "English" },
];

export function VoiceRecommendationAssistant({
  cropName,
  quantityKg,
  listedPricePerKg,
  unit,
  district,
  location,
  recommendations,
  readyToAnnounce,
  triggerKey,
  onSpeakingMarketIndexChange,
}: Props) {
  const [lang, setLang] = useState<VoiceLangMode>("mixed");
  const [muted, setMuted] = useState(false);
  const [state, setState] = useState<SpeechState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeChunkIndex, setActiveChunkIndex] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voicesReady, setVoicesReady] = useState(false);
  const [showTranscript, setShowTranscript] = useState(true);

  const triggeredKeyRef = useRef<string | null>(null);
  const playbackTokenRef = useRef(0);
  const replayOnLangSwitchRef = useRef(false);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const startWatchdogRef = useRef<number | null>(null);

  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const clearStartWatchdog = useCallback(() => {
    if (startWatchdogRef.current !== null) {
      window.clearTimeout(startWatchdogRef.current);
      startWatchdogRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!speechSupported) {
      setState("unsupported");
      setErrorMessage("Browser speech synthesis is unavailable on this device. Written announcement is shown below.");
      setVoicesReady(true);
      return;
    }

    const synth = window.speechSynthesis;
    const syncVoices = () => {
      try {
        const list = synth.getVoices();
        setVoices(list);
        if (list.length > 0) {
          setVoicesReady(true);
        }
      } catch {
        setVoices([]);
      }
    };

    syncVoices();
    const prevHandler = synth.onvoiceschanged;
    synth.addEventListener?.("voiceschanged", syncVoices);
    if ("onvoiceschanged" in synth && !synth.addEventListener) {
      synth.onvoiceschanged = syncVoices;
    }

    // If the browser still emits 0 voices after 600ms (e.g., headless / voice-less Linux), stop waiting.
    const fallbackTimer = window.setTimeout(() => {
      syncVoices();
      setVoicesReady(true);
    }, 600);

    return () => {
      window.clearTimeout(fallbackTimer);
      synth.removeEventListener?.("voiceschanged", syncVoices);
      if ("onvoiceschanged" in synth && synth.onvoiceschanged === syncVoices) {
        synth.onvoiceschanged = prevHandler ?? null;
      }
    };
  }, [speechSupported]);

  const announcement = useMemo(
    () =>
      buildMarketRecommendationAnnouncement(
        {
          cropName,
          quantityKg,
          listedPricePerKg,
          unit,
          district,
          location,
          recommendations,
        },
        lang,
      ),
    [cropName, quantityKg, listedPricePerKg, unit, district, location, recommendations, lang],
  );

  const voicePick = useMemo(
    () => pickBestSpeechVoice(voices, lang),
    [voices, lang],
  );

  const usingEnglishFallbackAudio =
    lang !== "en" && voices.length > 0 && !voicePick.isKannadaVoice;

  const updateActiveChunk = useCallback(
    (idx: number | null) => {
      setActiveChunkIndex(idx);
      const marketIdx = idx != null ? (announcement.chunkMarketIndices[idx] ?? null) : null;
      onSpeakingMarketIndexChange?.(marketIdx);
    },
    [announcement.chunkMarketIndices, onSpeakingMarketIndexChange],
  );

  const stopSpeech = useCallback(
    (nextState: SpeechState = "stopped", nextError: string | null = null) => {
      playbackTokenRef.current += 1;
      clearStartWatchdog();
      activeUtteranceRef.current = null;
      updateActiveChunk(null);
      if (speechSupported) {
        try {
          const synth = window.speechSynthesis;
          if (synth.speaking || synth.pending || synth.paused) {
            synth.cancel();
          }
        } catch {
          /* ignore */
        }
      }
      setErrorMessage(nextError);
      setState(nextState);
    },
    [clearStartWatchdog, speechSupported, updateActiveChunk],
  );

  const speakAnnouncement = useCallback(
    (options: { forceUnmute?: boolean; userInitiated?: boolean } = {}) => {
      const { forceUnmute = false, userInitiated = false } = options;
      const nextMuted = forceUnmute ? false : muted;
      if (forceUnmute && muted) {
        setMuted(false);
      }

      if (!speechSupported) {
        setState("unsupported");
        setErrorMessage("Browser speech synthesis is unavailable on this device. Written announcement is shown below.");
        return;
      }
      if (nextMuted) {
        stopSpeech("muted", null);
        return;
      }

      const synth = window.speechSynthesis;
      let freshVoices = voices;
      try {
        const currentVoices = synth.getVoices();
        if (currentVoices.length > 0) {
          freshVoices = currentVoices;
          if (currentVoices.length !== voices.length) {
            setVoices(currentVoices);
          }
        }
      } catch {
        /* use state voices */
      }

      const activePick = pickBestSpeechVoice(freshVoices, lang);
      const useFallbackEnglish =
        lang !== "en" && freshVoices.length > 0 && !activePick.isKannadaVoice;

      const chunksToSpeak = useFallbackEnglish
        ? announcement.fallbackEnglishChunks
        : announcement.speechChunks;

      if (chunksToSpeak.length === 0) {
        stopSpeech("idle", null);
        return;
      }

      const token = ++playbackTokenRef.current;
      clearStartWatchdog();
      setErrorMessage(null);

      try {
        if (synth.paused) {
          synth.resume();
        }
        // Only cancel when something is actually active; cancelling an idle queue breaks Chrome SAPI speak().
        if (synth.speaking || synth.pending) {
          synth.cancel();
        }
      } catch {
        /* ignore */
      }

      // Never claim "Speaking" until SpeechSynthesisUtterance.onstart actually fires.
      setState("starting");

      const speakIndex = (idx: number) => {
        if (playbackTokenRef.current !== token) return;
        if (idx >= chunksToSpeak.length) {
          clearStartWatchdog();
          activeUtteranceRef.current = null;
          updateActiveChunk(null);
          setState("idle");
          return;
        }

        const utt = new SpeechSynthesisUtterance(chunksToSpeak[idx]);
        activeUtteranceRef.current = utt;

        if (activePick.voice) {
          utt.voice = activePick.voice;
          utt.lang = activePick.langTag;
        } else {
          utt.lang = lang === "en" ? "en-IN" : "kn-IN";
        }
        utt.volume = 1;
        utt.rate = lang === "en" || useFallbackEnglish ? 0.98 : 0.94;
        utt.pitch = 1.0;

        let started = false;

        utt.onstart = () => {
          if (playbackTokenRef.current !== token) return;
          started = true;
          clearStartWatchdog();
          setErrorMessage(null);
          updateActiveChunk(idx);
          setState("speaking");
        };

        utt.onend = () => {
          if (playbackTokenRef.current !== token) return;
          clearStartWatchdog();
          if (!started) {
            playbackTokenRef.current += 1;
            activeUtteranceRef.current = null;
            updateActiveChunk(null);
            const voiceInfo = activePick.voice ? `${activePick.voice.name} (${activePick.langTag})` : activePick.langTag;
            setErrorMessage(
              `Speech engine ended without starting audio (onstart did not fire for ${voiceInfo}). Embedded preview browsers often disable OS speech synthesis — open http://localhost:8080 in Chrome or Microsoft Edge for Kannada/English voice playback, or read the announcement below.`,
            );
            setState("error");
            return;
          }
          window.setTimeout(() => {
            if (playbackTokenRef.current === token) {
              speakIndex(idx + 1);
            }
          }, 20);
        };

        utt.onerror = (ev) => {
          if (playbackTokenRef.current !== token) return;
          clearStartWatchdog();
          activeUtteranceRef.current = null;
          updateActiveChunk(null);
          const errCode = (ev as SpeechSynthesisErrorEvent).error || "playback-failed";

          if (errCode === "not-allowed" || errCode === "audio-busy") {
            setErrorMessage(
              "Browser blocked automatic speech playback. Click '🔊 Play recommendation' to listen.",
            );
            setState("blocked");
            return;
          }
          if (errCode === "canceled" || errCode === "interrupted") {
            setErrorMessage(
              userInitiated
                ? "Speech playback was interrupted by another audio request. Click '🔊 Play recommendation' to retry."
                : "Automatic speech was interrupted before starting. Click '🔊 Play recommendation' to listen.",
            );
            setState("stopped");
            return;
          }
          setErrorMessage(
            `Speech synthesis failed (${errCode}). The written announcement remains available below.`,
          );
          setState("error");
        };

        // Detect silent autoplay blocks or empty voice queues where neither onstart nor onerror fires.
        clearStartWatchdog();
        startWatchdogRef.current = window.setTimeout(() => {
          if (playbackTokenRef.current !== token || started) return;
          const isSynthSpeaking = Boolean(synth.speaking);
          if (isSynthSpeaking) return;

          playbackTokenRef.current += 1;
          activeUtteranceRef.current = null;
          updateActiveChunk(null);
          try {
            if (synth.speaking || synth.pending) synth.cancel();
          } catch {
            /* ignore */
          }

          if (!userInitiated) {
            setErrorMessage(
              "Browser requires a click to start audio. Press '🔊 Play recommendation' to listen.",
            );
            setState("blocked");
          } else if (freshVoices.length === 0) {
            setErrorMessage(
              "No speech synthesis voices are installed in this browser. Read the Kannada & English transcript below.",
            );
            setState("error");
          } else {
            setErrorMessage(
              "Browser did not start speech output. Check system volume/audio output or try another browser.",
            );
            setState("error");
          }
        }, 1200);

        try {
          synth.speak(utt);
        } catch (err) {
          clearStartWatchdog();
          activeUtteranceRef.current = null;
          updateActiveChunk(null);
          setErrorMessage(
            err instanceof Error
              ? `Could not start speech: ${err.message}`
              : "Could not start browser speech synthesis.",
          );
          setState(userInitiated ? "error" : "blocked");
        }
      };

      speakIndex(0);
    },
    [
      muted,
      speechSupported,
      voices,
      lang,
      announcement.fallbackEnglishChunks,
      announcement.speechChunks,
      clearStartWatchdog,
      stopSpeech,
      updateActiveChunk,
    ],
  );

  // Best-effort automatic announcement once listing is saved, recommendations are ready, AND voices finished initializing.
  // Never fires twice for the same triggerKey.
  useEffect(() => {
    if (!readyToAnnounce || !triggerKey || !voicesReady) return;
    if (triggeredKeyRef.current === triggerKey) return;

    const timer = window.setTimeout(() => {
      if (triggeredKeyRef.current === triggerKey) return;
      triggeredKeyRef.current = triggerKey;
      if (!muted) {
        speakAnnouncement({ forceUnmute: false, userInitiated: false });
      } else {
        setState("muted");
      }
    }, 60);

    return () => {
      window.clearTimeout(timer);
    };
  }, [readyToAnnounce, triggerKey, voicesReady, muted, speakAnnouncement]);

  // Cancel speech cleanly when unmounted
  useEffect(() => {
    return () => {
      playbackTokenRef.current += 1;
      clearStartWatchdog();
      activeUtteranceRef.current = null;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
          }
        } catch {
          /* ignore */
        }
      }
    };
  }, [clearStartWatchdog]);

  function togglePauseResume() {
    if (!speechSupported) return;
    const synth = window.speechSynthesis;
    if (state === "speaking") {
      try {
        synth.pause();
        setState("paused");
      } catch {
        stopSpeech("paused", null);
      }
    } else if (state === "paused") {
      try {
        if (synth.paused) {
          synth.resume();
          setState("speaking");
        } else {
          speakAnnouncement({ forceUnmute: true, userInitiated: true });
        }
      } catch {
        speakAnnouncement({ forceUnmute: true, userInitiated: true });
      }
    }
  }

  function toggleMute() {
    if (!muted) {
      setMuted(true);
      stopSpeech("muted", null);
    } else {
      setMuted(false);
      setErrorMessage(null);
      setState("idle");
    }
  }

  function handleLanguageChange(nextLang: VoiceLangMode) {
    if (nextLang === lang) return;
    const wasActive = state === "speaking" || state === "paused" || state === "starting";
    stopSpeech("idle", null);
    replayOnLangSwitchRef.current = wasActive && !muted;
    setLang(nextLang);
  }

  useEffect(() => {
    if (!replayOnLangSwitchRef.current) return;
    replayOnLangSwitchRef.current = false;
    speakAnnouncement({ forceUnmute: false, userInitiated: true });
  }, [lang, speakAnnouncement]);

  const statusText = !readyToAnnounce
    ? "Preparing Top 3 summary…"
    : state === "starting"
      ? "Starting audio…"
      : state === "speaking"
        ? "Speaking"
        : state === "paused"
          ? "Paused"
          : state === "muted"
            ? "Muted"
            : state === "unsupported"
              ? "Speech unavailable"
              : state === "blocked"
                ? "Click Play recommendation"
                : state === "error"
                  ? "Audio unavailable"
                  : state === "stopped"
                    ? "Stopped"
                    : "Ready";

  const transcriptLines = useMemo(
    () => announcement.transcript.split("\n\n").filter(Boolean),
    [announcement.transcript],
  );

  const voiceCaption = !speechSupported
    ? "Web Speech API is not supported in this browser — showing full written announcement."
    : voices.length === 0 && voicesReady
      ? "No system speech voices detected — showing Kannada & English written announcement."
      : usingEnglishFallbackAudio
        ? `Kannada (kn-IN) voice not installed — using ${voicePick.voice?.name ?? "en-IN"} fallback audio with Kannada text.`
        : lang === "en"
          ? `Voice: ${voicePick.voice?.name ?? "English (en-IN)"}`
          : voicePick.isKannadaVoice
            ? `Kannada voice active: ${voicePick.voice?.name ?? voicePick.langTag}`
            : "Checking available Kannada voices…";

  return (
    <div
      className="rounded-xl border border-primary/30 bg-accent/40 p-4 text-sm"
      role="region"
      aria-label="KrishiSetu Voice Assistant"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              state === "speaking"
                ? "bg-primary text-primary-foreground animate-pulse"
                : "bg-primary/15 text-primary",
            )}
          >
            {!readyToAnnounce || state === "starting" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <AudioLines className="h-4 w-4" />
            )}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-foreground">KrishiSetu Voice Assistant</span>
              <span
                data-testid="voice-status-badge"
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                  state === "speaking"
                    ? "bg-primary text-primary-foreground"
                    : state === "muted" || state === "blocked" || state === "error" || state === "unsupported"
                      ? "bg-tint-amber text-tint-amber-fg"
                      : "bg-card text-muted-foreground border",
                )}
              >
                {statusText}
              </span>
            </div>
            <div className="text-xs text-muted-foreground">{voiceCaption}</div>
          </div>
        </div>

        {/* Prominent Play button + Language selector + Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="default"
            onClick={() => speakAnnouncement({ forceUnmute: true, userInitiated: true })}
            disabled={!readyToAnnounce || !speechSupported}
          >
            <Volume2 className="mr-1.5 h-3.5 w-3.5" />
            🔊 {state === "speaking" || state === "paused" ? "Replay recommendation" : "Play recommendation"}
          </Button>

          <div
            className="inline-flex items-center rounded-lg border bg-card p-0.5 text-xs"
            role="group"
            aria-label="Voice announcement language"
          >
            <Languages className="mx-1.5 h-3.5 w-3.5 text-muted-foreground" />
            {LANG_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleLanguageChange(opt.id)}
                className={cn(
                  "rounded-md px-2 py-1 font-medium transition-colors",
                  lang === opt.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                aria-pressed={lang === opt.id}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {(state === "speaking" || state === "paused") && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={togglePauseResume}
            >
              {state === "speaking" ? (
                <>
                  <Pause className="mr-1.5 h-3.5 w-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="mr-1.5 h-3.5 w-3.5" />
                  Resume
                </>
              )}
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => stopSpeech("stopped", null)}
            disabled={state !== "speaking" && state !== "paused" && state !== "starting"}
            aria-label="Stop speech"
          >
            <Square className="mr-1.5 h-3.5 w-3.5" />
            Stop
          </Button>

          <Button
            type="button"
            size="sm"
            variant={muted ? "secondary" : "ghost"}
            onClick={toggleMute}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? (
              <>
                <VolumeX className="mr-1.5 h-3.5 w-3.5" />
                Unmute
              </>
            ) : (
              <>
                <Volume2 className="mr-1.5 h-3.5 w-3.5" />
                Mute
              </>
            )}
          </Button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs text-amber-950"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Kannada / Bilingual Transcript */}
      <div className="mt-3 rounded-lg border bg-card/90 p-3">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            {lang === "en" ? "Announcement Transcript" : "ಕನ್ನಡ ಪ್ರಕಟಣೆ (Transcript)"}
          </span>
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {showTranscript ? "Hide text" : "Show text"}
          </button>
        </div>
        {showTranscript && (
          <div className="space-y-1.5 text-xs leading-relaxed text-foreground">
            {transcriptLines.map((line, i) => (
              <p
                key={i}
                className={cn(
                  "rounded px-1.5 py-0.5 transition-colors",
                  activeChunkIndex === i && "bg-primary/15 font-medium text-foreground",
                )}
              >
                {line}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
