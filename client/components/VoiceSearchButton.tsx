'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Mic, X } from 'lucide-react';
import { transcribeAudio, VoiceError } from '@/lib/shopApi';

const NO_SPEECH_MS = 5000;
const SILENCE_MS = 2000;
const HARD_CAP_MS = 15000;
const MIN_SPEECH_MS = 300;
const MIN_BLOB_BYTES = 1000;
const LEVEL_THRESHOLD = 0.02;

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

const VOICE_ERROR_MESSAGES: Record<Exclude<VoiceError['code'], 'LIMIT'>, string> = {
  AUTH: 'Your session expired. Please log in again.',
  UNAVAILABLE: 'Voice search is unavailable right now. Please type your search.',
  BAD_AUDIO: 'I could not use that recording. Please try again.',
  NETWORK: 'Could not reach the server. Please type your search.',
};

export type VoiceState = 'idle' | 'listening' | 'transcribing';

interface VoiceSearchButtonProps {
  onSearch: (transcript: string, signal: AbortSignal, lowConfidence?: boolean) => void;
  onSearchStart: () => void;
  isSearching: boolean;
  onError?: (message: string) => void;
  onCancel?: () => void;
}

export default function VoiceSearchButton({
  onSearch,
  onSearchStart,
  isSearching,
  onError,
  onCancel,
}: VoiceSearchButtonProps) {
  const [isSupported, setIsSupported] = useState<boolean | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [rms, setRms] = useState(0);

  const voiceStateRef = useRef<VoiceState>('idle');
  const unmountedRef = useRef(false);
  const startingRef = useRef(false);
  const cancelledStartRef = useRef(false);

  const onSearchRef = useRef(onSearch);
  const onSearchStartRef = useRef(onSearchStart);
  const onErrorRef = useRef(onError);
  const onCancelRef = useRef(onCancel);
  useEffect(() => { onSearchRef.current = onSearch; }, [onSearch]);
  useEffect(() => { onSearchStartRef.current = onSearchStart; }, [onSearchStart]);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { onCancelRef.current = onCancel; }, [onCancel]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardedRef = useRef(false);
  const speechDetectedRef = useRef(false);
  const speechMsRef = useRef(0);
  const lastLoudAtRef = useRef(0);
  const startAtRef = useRef(0);

  const meterIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const hardCapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fallbackSpeechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcribeAbortRef = useRef<AbortController | null>(null);

  const setStateSynced = useCallback((next: VoiceState) => {
    voiceStateRef.current = next;
    if (!unmountedRef.current) {
      setVoiceState(next);
    }
  }, []);

  useEffect(() => {
    const supported =
      typeof window !== 'undefined' &&
      !!navigator.mediaDevices?.getUserMedia &&
      typeof window.MediaRecorder !== 'undefined';
    setIsSupported(supported);
  }, []);

  const releaseAll = useCallback(() => {
    if (meterIntervalRef.current !== null) {
      clearInterval(meterIntervalRef.current);
      meterIntervalRef.current = null;
    }
    if (hardCapTimerRef.current !== null) {
      clearTimeout(hardCapTimerRef.current);
      hardCapTimerRef.current = null;
    }
    if (fallbackSpeechTimerRef.current !== null) {
      clearTimeout(fallbackSpeechTimerRef.current);
      fallbackSpeechTimerRef.current = null;
    }

    const rec = mediaRecorderRef.current;
    if (rec) {
      if (rec.state !== 'inactive') {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      }
      mediaRecorderRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (audioCtxRef.current) {
      if (audioCtxRef.current.state !== 'closed') {
        try {
          void audioCtxRef.current.close();
        } catch {
          // ignore
        }
      }
      audioCtxRef.current = null;
    }

    if (!unmountedRef.current) {
      setRms(0);
    }
  }, []);

  const stopRecording = useCallback(
    (discard: boolean) => {
      if (voiceStateRef.current !== 'listening') return;
      discardedRef.current = discard;

      if (meterIntervalRef.current !== null) {
        clearInterval(meterIntervalRef.current);
        meterIntervalRef.current = null;
      }
      if (hardCapTimerRef.current !== null) {
        clearTimeout(hardCapTimerRef.current);
        hardCapTimerRef.current = null;
      }
      if (fallbackSpeechTimerRef.current !== null) {
        clearTimeout(fallbackSpeechTimerRef.current);
        fallbackSpeechTimerRef.current = null;
      }

      const rec = mediaRecorderRef.current;
      if (rec && rec.state !== 'inactive') {
        try {
          rec.stop();
          return;
        } catch {
          // fall through to releaseAll
        }
      }
      releaseAll();
      setStateSynced('idle');
    },
    [releaseAll, setStateSynced]
  );

  const startListening = useCallback(async () => {
    if (
      voiceStateRef.current !== 'idle' ||
      isSearching ||
      startingRef.current ||
      streamRef.current
    ) {
      return;
    }

    startingRef.current = true;
    cancelledStartRef.current = false;
    onErrorRef.current?.('');

    // a) Create AudioContext and resume() synchronously before any await (iPhone Safari)
    let ctx: AudioContext | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
        void ctx.resume();
        audioCtxRef.current = ctx;
      }
    } catch {
      ctx = null;
      audioCtxRef.current = null;
    }

    // b) Request microphone stream
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err: unknown) {
      startingRef.current = false;
      releaseAll();
      if (!unmountedRef.current && !cancelledStartRef.current) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError') {
          onErrorRef.current?.(
            'Microphone access is blocked. Allow it in your browser settings, or type your search.'
          );
        } else if (name === 'NotFoundError') {
          onErrorRef.current?.('No microphone found.');
        } else {
          onErrorRef.current?.('Could not start the microphone.');
        }
      }
      setStateSynced('idle');
      return;
    }

    if (unmountedRef.current || cancelledStartRef.current) {
      startingRef.current = false;
      stream.getTracks().forEach((t) => t.stop());
      releaseAll();
      setStateSynced('idle');
      return;
    }

    streamRef.current = stream;
    chunksRef.current = [];
    discardedRef.current = false;
    speechDetectedRef.current = false;
    speechMsRef.current = 0;
    lastLoudAtRef.current = 0;
    startAtRef.current = Date.now();

    // c) Pick supported mimeType
    const chosenMime = MIME_CANDIDATES.find((m) => MediaRecorder.isTypeSupported(m));
    let recorder: MediaRecorder;
    try {
      recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);
    } catch {
      startingRef.current = false;
      releaseAll();
      onErrorRef.current?.('Could not start the microphone.');
      setStateSynced('idle');
      return;
    }
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e: BlobEvent) => {
      if (e.data && e.data.size > 0) {
        chunksRef.current.push(e.data);
      }
    };

    recorder.onstop = async () => {
      const mime = recorder.mimeType || chosenMime || 'audio/webm';
      const blob = new Blob(chunksRef.current, { type: mime });
      chunksRef.current = [];
      releaseAll();

      if (unmountedRef.current) return;

      if (discardedRef.current || blob.size < MIN_BLOB_BYTES) {
        setStateSynced('idle');
        return;
      }

      setStateSynced('transcribing');
      const controller = new AbortController();
      transcribeAbortRef.current = controller;

      onSearchStartRef.current();

      try {
        const { text, lowConfidence } = await transcribeAudio(blob, controller.signal);
        if (unmountedRef.current) return;

        if (!text) {
          onErrorRef.current?.('I could not hear that. Please try again or type your search.');
          setStateSynced('idle');
          return;
        }

        onSearchRef.current(text, controller.signal, lowConfidence);
        setStateSynced('idle');
      } catch (err: unknown) {
        if (unmountedRef.current) return;
        if (err instanceof Error && err.name === 'AbortError') {
          releaseAll();
          setStateSynced('idle');
          onCancelRef.current?.();
          return;
        }
        if (err instanceof VoiceError) {
          if (err.code === 'LIMIT') {
            onErrorRef.current?.(err.message);
          } else {
            onErrorRef.current?.(VOICE_ERROR_MESSAGES[err.code]);
          }
        } else {
          onErrorRef.current?.(VOICE_ERROR_MESSAGES.UNAVAILABLE);
        }
        releaseAll();
        setStateSynced('idle');
      } finally {
        if (transcribeAbortRef.current === controller) {
          transcribeAbortRef.current = null;
        }
      }
    };

    // d) Start MediaRecorder, then connect AnalyserNode for level metering
    try {
      recorder.start();
    } catch {
      startingRef.current = false;
      releaseAll();
      onErrorRef.current?.('Could not start the microphone.');
      setStateSynced('idle');
      return;
    }

    startingRef.current = false;

    // e) Enter listening state
    setStateSynced('listening');

    // Hard cap ceiling
    hardCapTimerRef.current = setTimeout(() => {
      hardCapTimerRef.current = null;
      stopRecording(!speechDetectedRef.current);
    }, HARD_CAP_MS);

    // Connect AnalyserNode; if it fails, still record using HARD_CAP_MS + 1000ms speech fallback
    let analyserOk = false;
    if (ctx) {
      try {
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const timeData = new Float32Array(analyser.fftSize);
        analyserOk = true;

        meterIntervalRef.current = setInterval(() => {
          if (voiceStateRef.current !== 'listening') return;
          analyser.getFloatTimeDomainData(timeData);
          let sumSq = 0;
          for (let i = 0; i < timeData.length; i++) {
            sumSq += timeData[i] * timeData[i];
          }
          const currentRms = Math.sqrt(sumSq / timeData.length);
          setRms(currentRms);

          const now = Date.now();
          if (currentRms > LEVEL_THRESHOLD) {
            speechMsRef.current += 100;
            lastLoudAtRef.current = now;
            if (!speechDetectedRef.current && speechMsRef.current >= MIN_SPEECH_MS) {
              speechDetectedRef.current = true;
            }
          }

          if (!speechDetectedRef.current) {
            if (now - startAtRef.current >= NO_SPEECH_MS) {
              stopRecording(true);
            }
          } else if (lastLoudAtRef.current > 0 && now - lastLoudAtRef.current >= SILENCE_MS) {
            stopRecording(false);
          }
        }, 100);
      } catch {
        analyserOk = false;
      }
    }

    if (!analyserOk) {
      fallbackSpeechTimerRef.current = setTimeout(() => {
        fallbackSpeechTimerRef.current = null;
        speechDetectedRef.current = true;
      }, 1000);
    }
  }, [isSearching, releaseAll, setStateSynced, stopRecording]);

  const handleClose = useCallback(() => {
    if (startingRef.current) {
      cancelledStartRef.current = true;
    }
    if (voiceStateRef.current === 'listening') {
      stopRecording(!speechDetectedRef.current);
    } else if (voiceStateRef.current === 'transcribing') {
      if (transcribeAbortRef.current) {
        transcribeAbortRef.current.abort();
      }
      releaseAll();
      setStateSynced('idle');
    }
  }, [releaseAll, setStateSynced, stopRecording]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      cancelledStartRef.current = true;
      if (transcribeAbortRef.current) {
        transcribeAbortRef.current.abort();
        transcribeAbortRef.current = null;
      }
      const rec = mediaRecorderRef.current;
      if (rec) {
        rec.ondataavailable = null;
        rec.onstop = null;
      }
      releaseAll();
    };
  }, [releaseAll]);

  if (isSupported === null || !isSupported) return null;

  const isListening = voiceState === 'listening';
  const isTranscribing = voiceState === 'transcribing';
  const isActive = isListening || isTranscribing;
  const levelPct = Math.min(100, Math.round((rms / 0.15) * 100));

  return (
    <>
      {isActive && (
        <div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center"
          style={{ background: 'rgba(10, 22, 45, 0.92)', backdropFilter: 'blur(8px)' }}
        >
          {/* Pulsing ring behind mic */}
          <div className="relative mb-8">
            <span
              className="absolute inset-0 rounded-full animate-ping"
              style={{ background: 'rgba(24, 95, 165, 0.4)', animationDuration: '1.4s' }}
            />
            <div
              className="relative flex items-center justify-center w-20 h-20 rounded-full"
              style={{
                background: 'linear-gradient(135deg, #1e72c8 0%, #0e3f73 100%)',
                boxShadow: '0 0 36px rgba(24, 95, 165, 0.6)',
              }}
            >
              <Mic className="w-9 h-9 text-white" strokeWidth={1.8} />
            </div>
          </div>

          {/* Status & RMS level bar */}
          <div className="px-8 w-full max-w-sm text-center mb-10 min-h-[80px] flex flex-col items-center justify-center gap-4">
            <p className="text-blue-200 text-lg font-medium opacity-90">
              {isTranscribing ? 'Understanding...' : 'Listening... speak now'}
            </p>
            {isListening && (
              <div className="w-48 h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#3b82f6] rounded-full transition-all duration-100"
                  style={{ width: `${levelPct}%` }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Mic trigger button / Close button (inline in search bar) ────────────── */}
      <button
        id={isActive ? 'voice-search-close' : 'voice-search-mic'}
        onClick={isActive ? handleClose : startListening}
        disabled={!isActive && isSearching}
        aria-label={isActive ? 'Stop voice search' : 'Search by voice'}
        className="absolute right-1 top-1/2 -translate-y-1/2 z-[70] flex items-center justify-center rounded-full transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          width: '44px',
          height: '44px',
          background: isActive ? 'rgba(255,255,255,0.1)' : 'transparent',
          border: isActive ? '2px solid rgba(255,255,255,0.22)' : 'none',
        }}
      >
        {isActive ? (
          <X className="w-6 h-6 text-white" strokeWidth={2.5} />
        ) : (
          <Mic className="w-5 h-5 text-[#185FA5]" strokeWidth={2} />
        )}
      </button>
    </>
  );
}
