import { Platform } from "react-native";
import { Audio } from "expo-av";
import type { ProsodyMetrics } from "@sona/shared";
import { startProsodyTracker, type ProsodyTracker } from "./prosody";

export interface RecordingResult {
  transcript: string;
  durationSeconds: number;
  pauseSegments: Array<{ startSec: number; endSec: number }>;
  prosody?: ProsodyMetrics;
  // Web only: the take itself, for playback.
  audio?: Blob;
  // Web only: the take as knitting.
  stitches?: string;
}

export interface RecordingOptions {
  // Called if transcription dies while the user is still talking.
  onSpeechLost?: () => void;
  // Called with the whole take so far, each time a stitch is added.
  onStitches?: (stitches: string) => void;
}

export interface ActiveRecording {
  stop: () => Promise<RecordingResult>;
  cancel: () => Promise<void>;
}

interface WebSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: (() => void) | null;
}

function getWebSpeechCtor():
  | (new () => WebSpeechRecognition)
  | null {
  if (Platform.OS !== "web" || typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognition;
    webkitSpeechRecognition?: new () => WebSpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export async function startRecording(
  options: RecordingOptions = {},
): Promise<ActiveRecording> {
  if (Platform.OS === "web") return startWebRecording(options);
  return startNativeRecording();
}

// Errors that restarting speech recognition won't fix. Anything else (mostly
// "no-speech") is just the browser giving up during a pause.
const FATAL_SPEECH_ERRORS = new Set([
  "not-allowed",
  "service-not-allowed",
  "audio-capture",
  "network",
  "aborted",
  "language-not-supported",
]);

function captureAudio(stream: MediaStream) {
  if (typeof MediaRecorder === "undefined") return null;
  try {
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    const done = new Promise<Blob | undefined>((resolve) => {
      rec.onstop = () =>
        resolve(chunks.length ? new Blob(chunks, { type: rec.mimeType }) : undefined);
      rec.onerror = () => resolve(undefined);
    });
    rec.start();
    return {
      stop: () => {
        if (rec.state !== "inactive") rec.stop();
        return done;
      },
    };
  } catch (err) {
    console.warn("Couldn't record audio, continuing without playback:", err);
    return null;
  }
}

async function startWebRecording(
  options: RecordingOptions,
): Promise<ActiveRecording> {
  const Ctor = getWebSpeechCtor();
  if (!Ctor) {
    throw new Error(
      "This browser doesn't support speech recognition. Try Chrome or Safari.",
    );
  }

  // Kick off pitch tracking in parallel. It also asks for mic permission;
  // the browser will treat both requests as one prompt.
  let prosodyTracker: ProsodyTracker | null = null;
  try {
    prosodyTracker = await startProsodyTracker(options.onStitches);
  } catch (err) {
    console.warn("Sona tracker failed to start, continuing without it:", err);
  }

  const audioCapture = prosodyTracker ? captureAudio(prosodyTracker.stream) : null;

  const recognition = new Ctor();
  recognition.lang = "en-US";
  recognition.continuous = true;
  recognition.interimResults = false;

  let transcript = "";
  let lastResultAt = performance.now();
  const pauseSegments: Array<{ startSec: number; endSec: number }> = [];
  const start = performance.now();

  recognition.onresult = (event: any) => {
    const now = performance.now();
    const gap = (now - lastResultAt) / 1000;
    if (gap > 1.0) {
      pauseSegments.push({
        startSec: (lastResultAt - start) / 1000,
        endSec: (now - start) / 1000,
      });
    }
    lastResultAt = now;
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript + " ";
    }
  };

  let endedResolver: (() => void) | null = null;
  const endedPromise = new Promise<void>((resolve) => {
    endedResolver = resolve;
  });
  let stopping = false;
  let fatal = false;
  recognition.onerror = (event: any) => {
    if (FATAL_SPEECH_ERRORS.has(event?.error)) fatal = true;
  };
  // Browsers end recognition on their own after a silence. Keep listening until
  // the user presses stop, or everything after a pause is lost.
  recognition.onend = () => {
    if (!stopping && !fatal) {
      try {
        recognition.start();
        return;
      } catch {
        fatal = true;
      }
    }
    if (!stopping) options.onSpeechLost?.();
    endedResolver?.();
  };

  recognition.start();

  // If the browser never reports the end, don't leave the user stuck.
  const ended = () =>
    Promise.race([endedPromise, new Promise<void>((r) => setTimeout(r, 3000))]);

  return {
    async stop() {
      stopping = true;
      const durationSeconds = (performance.now() - start) / 1000;
      recognition.stop();
      const audio = await audioCapture?.stop();
      const { stitches, ...prosody } = prosodyTracker?.stop() ?? {};
      await ended();
      return {
        transcript: transcript.trim(),
        durationSeconds,
        pauseSegments,
        prosody: "pitchMedianHz" in prosody ? (prosody as ProsodyMetrics) : undefined,
        stitches: stitches || undefined,
        audio,
      };
    },
    async cancel() {
      stopping = true;
      recognition.abort();
      void audioCapture?.stop();
      prosodyTracker?.cancel();
      await ended();
    },
  };
}

async function startNativeRecording(): Promise<ActiveRecording> {
  const { granted } = await Audio.requestPermissionsAsync();
  if (!granted) {
    throw new Error("Microphone permission denied.");
  }
  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
  });
  const recording = new Audio.Recording();
  await recording.prepareToRecordAsync(
    Audio.RecordingOptionsPresets.HIGH_QUALITY,
  );
  await recording.startAsync();
  const start = Date.now();

  return {
    async stop() {
      await recording.stopAndUnloadAsync();
      const durationSeconds = (Date.now() - start) / 1000;
      return {
        transcript:
          "(Native on-device transcription is wired in a follow-up step. Type or paste what you said for now.)",
        durationSeconds,
        pauseSegments: [],
      };
    },
    async cancel() {
      try {
        await recording.stopAndUnloadAsync();
      } catch {}
    },
  };
}
