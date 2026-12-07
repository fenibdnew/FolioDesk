import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

/**
 * Optional Electron preload hook for offline Whisper or native desktop dictation.
 * When wrapped in Electron, expose `window.electronVoiceBridge` via contextBridge
 * and FolioDesk automatically delegates voice capture with zero UI changes.
 */
export interface ElectronVoiceBridge {
  startListening: (
    locale: string,
    onResult: (transcript: string) => void,
    onEnd: () => void
  ) => void;
  stopListening: () => void;
}

declare global {
  interface Window {
    electronVoiceBridge?: ElectronVoiceBridge;
  }
}

function getWebSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function useVoiceInput(locale: string) {
  const [isListening, setIsListening] = useState(false);
  const [activeTargetId, setActiveTargetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const hasElectronBridge =
    typeof window !== 'undefined' && Boolean(window.electronVoiceBridge);
  const supported = hasElectronBridge || getWebSpeechCtor() !== null;

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && window.electronVoiceBridge) {
      try {
        window.electronVoiceBridge.stopListening();
      } catch {
        // ignore
      }
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setIsListening(false);
    setActiveTargetId(null);
  }, []);

  const startForTarget = useCallback(
    (targetId: string, onTranscript: (spokenText: string) => void) => {
      if (isListening && activeTargetId === targetId) {
        stop();
        return;
      }

      stop();
      setError(null);

      // Priority 1: Native Electron Whisper / Desktop Voice Bridge if available
      if (typeof window !== 'undefined' && window.electronVoiceBridge) {
        setActiveTargetId(targetId);
        setIsListening(true);
        window.electronVoiceBridge.startListening(
          locale,
          (transcript) => {
            if (transcript.trim()) onTranscript(transcript.trim());
          },
          () => {
            setIsListening(false);
            setActiveTargetId(null);
          }
        );
        return;
      }

      // Priority 2: Browser Web Speech API (supports en-US and bn-BD)
      const Ctor = getWebSpeechCtor();
      if (!Ctor) {
        setError('Voice input requires a speech-capable desktop browser (Chrome / Edge) or desktop bridge.');
        return;
      }

      try {
        const recognition = new Ctor();
        recognition.lang = locale;
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onresult = (event) => {
          const chunks: string[] = [];
          for (let i = 0; i < event.results.length; i++) {
            const result = event.results[i];
            if (result.isFinal && result[0]?.transcript) {
              chunks.push(result[0].transcript.trim());
            }
          }
          const combined = chunks.join(' ').trim();
          if (combined) onTranscript(combined);
        };

        recognition.onerror = (event) => {
          if (event.error !== 'aborted') {
            setError(
              event.error === 'not-allowed'
                ? 'Microphone access was blocked. Allow microphone permission to use voice input.'
                : `Voice dictation paused (${event.error}).`
            );
          }
          setIsListening(false);
          setActiveTargetId(null);
        };

        recognition.onend = () => {
          setIsListening(false);
          setActiveTargetId(null);
        };

        recognitionRef.current = recognition;
        setActiveTargetId(targetId);
        setIsListening(true);
        recognition.start();
      } catch {
        setError('Unable to initialize microphone capture.');
        setIsListening(false);
        setActiveTargetId(null);
      }
    },
    [activeTargetId, isListening, locale, stop]
  );

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup
      }
    };
  }, []);

  return {
    supported,
    isListening,
    activeTargetId,
    error,
    clearError: () => setError(null),
    startForTarget,
    stop,
  };
}
