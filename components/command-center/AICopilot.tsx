'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Bot, Mic, MicOff, Send } from 'lucide-react';
import { useEmergency } from '@/context/EmergencyContext';
import { AIPromptChips } from '@/components/amicro/AIPromptChips';
import { AIResponseStream } from '@/components/amicro/AIResponseStream';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const AICopilot: React.FC = () => {
  const {
    copilotResponse,
    isCopilotLoading,
    sendCopilotDirective,
    geminiStatus,
  } = useEmergency();

  const [directiveInput, setDirectiveInput] = useState('');
  const [directiveError, setDirectiveError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    setSpeechSupported(Boolean(SpeechRec));
  }, []);

  const handleToggleVoice = () => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote('Browser SpeechRecognition unavailable — type directive below.');
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          setDirectiveInput(transcript);
          setVoiceNote(`Voice captured: "${transcript}"`);
          void sendCopilotDirective(transcript);
        }
      };
      recognition.onerror = () => {
        setIsListening(false);
        setVoiceNote('Voice capture interrupted — text command input ready.');
      };
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      setIsListening(true);
      setVoiceNote('Listening for tactical directive...');
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNote('Voice capture unavailable — use text input.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directiveInput.trim()) {
      setDirectiveError('Enter a tactical directive before dispatching.');
      return;
    }
    const text = directiveInput.trim();
    setDirectiveError(null);
    setDirectiveInput('');
    setVoiceNote(null);
    await sendCopilotDirective(text);
  };

  return (
    <section
      aria-labelledby="commander-copilot-heading"
      className="bg-slate-950/85 backdrop-blur-md border border-slate-800 rounded-2xl p-3.5 shadow-2xl space-y-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h2
          id="commander-copilot-heading"
          className="text-xs font-mono font-bold uppercase text-white flex items-center gap-1.5"
        >
          <Bot className="w-4 h-4 text-cyan-300" aria-hidden="true" />
          <span>Natural Language Commander</span>
        </h2>
        <span className="text-[10px] font-mono text-cyan-300">
          {geminiStatus?.model ?? 'gemini-3.5-flash-lite'}
        </span>
      </div>

      <AIPromptChips
        disabled={isCopilotLoading}
        onSelectPrompt={(prompt) => void sendCopilotDirective(prompt)}
      />

      <form onSubmit={handleSubmit} className="space-y-1.5" noValidate>
        <div className="flex gap-1.5">
          <label htmlFor="copilot-directive-input" className="sr-only">
            Enter tactical commander directive
          </label>
          <input
            id="copilot-directive-input"
            type="text"
            value={directiveInput}
            aria-invalid={Boolean(directiveError)}
            aria-describedby={directiveError ? 'copilot-help-hint copilot-error-msg' : 'copilot-help-hint'}
            onChange={(e) => {
              setDirectiveInput(e.target.value);
              if (directiveError) setDirectiveError(null);
            }}
            placeholder="Direct swarm (e.g. Inject flood)..."
            className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400"
          />

          <button
            type="button"
            onClick={handleToggleVoice}
            aria-pressed={isListening}
            aria-label={
              speechSupported
                ? isListening
                  ? 'Stop voice directive capture'
                  : 'Start voice directive capture'
                : 'Voice input unavailable — click for fallback notice'
            }
            title={
              speechSupported
                ? 'Voice Tactical Command (SpeechRecognition)'
                : 'SpeechRecognition unsupported in this browser; type directive instead'
            }
            className={`px-2.5 py-2 rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 cursor-pointer ${
              isListening
                ? 'bg-rose-600 border-rose-400 text-white animate-pulse'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200'
            }`}
          >
            {isListening ? (
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="submit"
            disabled={isCopilotLoading || !directiveInput.trim()}
            aria-label="Send directive to AI Commander"
            className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <p id="copilot-help-hint" className="sr-only">
          Submit natural-language commands to inject weather hazards, reprioritize hubs, or trigger swarm dispatches.
        </p>
        {directiveError && (
          <p id="copilot-error-msg" role="alert" className="text-[10px] font-mono text-rose-300">
            {directiveError}
          </p>
        )}
      </form>

      {voiceNote && (
        <p className="text-[10px] font-mono text-amber-200" role="status">
          {voiceNote}
        </p>
      )}

      {copilotResponse && (
        <AIResponseStream
          text={copilotResponse.summary}
          counterfactual={copilotResponse.counterfactual}
          intentLabel={copilotResponse.intent}
          source={copilotResponse.source}
        />
      )}
    </section>
  );
};
