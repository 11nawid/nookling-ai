import { Loader2, MessageSquare, RotateCcw, Smile, Square, Trash2, Users, Volume2, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { CHARACTERS, CharacterId } from '../art/characters';
import { available, useEdition } from '../desktop/edition';
import { EXPRESSION_META, Expression } from '../art/math';
import { VoiceEngine } from '../art/speech';
import { extractSpeakableDelta } from '../art/typingSpeech';
import CharacterPreview from './CharacterPreview';

const NEURAL_VOICES = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'] as const;

interface PortraitControlsProps {
  characterId: CharacterId;
  expression: Expression;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  speechError: string | null;
  engine: VoiceEngine;
  voice: string;
  onSelectCharacter: (characterId: CharacterId) => void;
  onSelectExpression: (expression: Expression) => void;
  onEngineChange: (engine: VoiceEngine) => void;
  onVoiceChange: (voice: string) => void;
  onSpeak: (text: string, overrideEngine?: VoiceEngine) => void;
  onQueueWord: (chunk: string, overrideEngine?: VoiceEngine) => void;
  onStopSpeech: () => void;
}

export default function PortraitControls({
  characterId,
  expression,
  isSpeaking,
  isLoadingSpeech,
  speechError,
  engine,
  voice,
  onSelectCharacter,
  onSelectExpression,
  onEngineChange,
  onVoiceChange,
  onSpeak,
  onQueueWord,
  onStopSpeech,
}: PortraitControlsProps) {
  const edition=useEdition();
  const visibleCharacters=CHARACTERS.filter(c=>available(c.id,edition.mode));
  const [openPanel, setOpenPanel] = useState<'none' | 'characters' | 'say' | 'emotions'>('none');
  const [text, setText] = useState('');
  const [liveSpeak, setLiveSpeak] = useState(true);
  const [missingThumbnails, setMissingThumbnails] = useState<Partial<Record<CharacterId, boolean>>>({});

  const prevTextRef = useRef('');
  const spokenIndexRef = useRef(0);
  const pauseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current);
      }
    };
  }, []);

  const clearPauseTimer = () => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  };

  const handleTextChange = (next: string) => {
    const prev = prevTextRef.current;
    prevTextRef.current = next;
    setText(next);

    if (!next) {
      spokenIndexRef.current = 0;
      clearPauseTimer();
      onStopSpeech();
      return;
    }

    if (!liveSpeak) return;

    // Immediately speak each word as soon as space/punctuation completes it
    const delta = extractSpeakableDelta(prev, next, spokenIndexRef.current, false);
    if (delta.chunk) {
      spokenIndexRef.current = delta.nextSpokenIndex;
      onQueueWord(delta.chunk, engine);
    } else {
      spokenIndexRef.current = delta.nextSpokenIndex;
    }

    // Flush the last unfinished word after a short typing pause (~480ms)
    clearPauseTimer();
    pauseTimerRef.current = window.setTimeout(() => {
      const trailing = extractSpeakableDelta(
        prevTextRef.current,
        prevTextRef.current,
        spokenIndexRef.current,
        true
      );
      if (trailing.chunk) {
        spokenIndexRef.current = trailing.nextSpokenIndex;
        onQueueWord(trailing.chunk, engine);
      }
    }, 480);
  };

  const handleReadAll = () => {
    const full = text.trim();
    if (!full) return;
    clearPauseTimer();
    spokenIndexRef.current = text.length;
    onSpeak(full);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleReadAll();
  };

  const handleClear = () => {
    clearPauseTimer();
    prevTextRef.current = '';
    spokenIndexRef.current = 0;
    setText('');
    onStopSpeech();
  };

  const togglePanel = (panel: 'characters' | 'say' | 'emotions') => {
    setOpenPanel((cur) => (cur === panel ? 'none' : panel));
  };

  const currentLabel = EXPRESSION_META.find((m) => m.id === expression)?.label ?? 'Wonder';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col items-end p-4 sm:p-5">
      {/* Compact top-right triggers: Characters + Emotions + Say */}
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => togglePanel('characters')}
          aria-expanded={openPanel === 'characters'}
          aria-label="Choose character"
          className={`flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            openPanel === 'characters'
              ? 'border-[#F4B4A2]/80 bg-[#082038]/90 text-white'
              : 'border-white/20 bg-[#082038]/65 text-white/95 backdrop-blur-md hover:bg-[#082038]/85'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Characters</span>
        </button>

        <button
          type="button"
          onClick={() => togglePanel('emotions')}
          aria-expanded={openPanel === 'emotions'}
          aria-label="Choose character emotion"
          className={`flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            openPanel === 'emotions'
              ? 'border-[#F4B4A2]/80 bg-[#082038]/90 text-white'
              : 'border-white/20 bg-[#082038]/65 text-white/95 backdrop-blur-md hover:bg-[#082038]/85'
          }`}
        >
          <Smile className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{currentLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => togglePanel('say')}
          aria-expanded={openPanel === 'say'}
          aria-label="Open Say text-to-speech panel"
          className={`flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
            openPanel === 'say' || isSpeaking
              ? 'border-[#F09782] bg-[#D44F38] text-white'
              : 'border-white/25 bg-[#082038]/75 text-white backdrop-blur-md hover:bg-[#082038]/90'
          }`}
        >
          {isSpeaking ? (
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>Say</span>
        </button>
      </div>

      {/* Expandable Characters Picker Panel */}
      {openPanel === 'characters' && (
        <section
          aria-label="Characters"
          className="pointer-events-auto mt-2.5 w-[312px] max-w-[calc(100vw-2rem)] rounded-xl border border-white/20 bg-[#071A2E]/90 p-3 text-white shadow-2xl backdrop-blur-md sm:w-[348px]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-wide text-white/80">
              Characters · {visibleCharacters.length}
            </h2>
            <button
              type="button"
              onClick={() => setOpenPanel('none')}
              aria-label="Close characters panel"
              className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {visibleCharacters.map((ch) => {
              const active = characterId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    onSelectCharacter(ch.id);
                    setOpenPanel('none');
                  }}
                  aria-pressed={active}
                  className={`group flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    active
                      ? 'border-[#F09782] bg-[#D44F38]/90 text-white'
                      : 'border-white/15 bg-white/8 text-white/90 hover:bg-white/18'
                  }`}
                >
                  <div className="aspect-square w-full overflow-hidden rounded-md bg-white/10">
                    {(!ch.thumbnail || missingThumbnails[ch.id]) ? <CharacterPreview id={ch.id} /> : <img
                      src={ch.thumbnail}
                      onError={() => setMissingThumbnails(previous => ({ ...previous, [ch.id]: true }))}
                      alt=""
                      className="h-full w-full object-cover object-top transition-transform duration-200 group-hover:scale-105"
                    />}
                  </div>
                  <span className="text-[11px] font-medium leading-none">{ch.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Expandable Emotions Picker Panel */}
      {openPanel === 'emotions' && (
        <section
          aria-label="Emotions"
          className="pointer-events-auto mt-2.5 w-[292px] max-w-[calc(100vw-2rem)] rounded-xl border border-white/20 bg-[#071A2E]/88 p-3 text-white shadow-2xl backdrop-blur-md sm:w-[324px]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-wide text-white/80">
              Emotions · {EXPRESSION_META.length}
            </h2>
            <button
              type="button"
              onClick={() => setOpenPanel('none')}
              aria-label="Close emotions panel"
              className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {EXPRESSION_META.map((item) => {
              const active = expression === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectExpression(item.id)}
                  aria-pressed={active}
                  className={`flex h-9 items-center justify-center rounded-lg text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white ${
                    active
                      ? 'bg-[#D44F38] text-white'
                      : 'bg-white/10 text-white/90 hover:bg-white/20'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Expandable Say (Real-Time Speak-As-You-Type + Read All Replay) Panel */}
      {openPanel === 'say' && (
        <section
          aria-label="Say text to speech"
          className="pointer-events-auto mt-2.5 w-[310px] max-w-[calc(100vw-2rem)] rounded-xl border border-white/20 bg-[#071A2E]/90 p-3.5 text-white shadow-2xl backdrop-blur-md sm:w-[356px]"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <h2 className="text-xs font-semibold tracking-wide text-white/80">
              Speak Aloud · Real-Time
            </h2>
            <div className="flex items-center gap-1">
              {text && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear text"
                  className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpenPanel('none')}
                aria-label="Close say panel"
                className="flex h-7 w-7 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-2.5">
            <div>
              <label htmlFor="say-text-input" className="sr-only">
                Words for the character to say
              </label>
              <textarea
                id="say-text-input"
                rows={3}
                maxLength={500}
                value={text}
                onChange={(e) => handleTextChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleReadAll();
                  }
                }}
                placeholder="Start typing — she speaks each word live..."
                className="w-full resize-none rounded-lg border border-white/20 bg-[#04101C]/80 px-3 py-2 text-sm text-white placeholder:text-white/45 focus:border-[#78B4EA] focus:outline-none"
              />
            </div>

            {/* Live Speak Toggle */}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-white/8 px-2.5 py-1.5">
              <span className="text-xs text-white/85">Speak as you type</span>
              <button
                type="button"
                role="switch"
                aria-checked={liveSpeak}
                aria-label="Toggle live speak as you type"
                onClick={() => {
                  const next = !liveSpeak;
                  setLiveSpeak(next);
                  if (!next) clearPauseTimer();
                  else spokenIndexRef.current = text.length;
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                  liveSpeak ? 'bg-[#D44F38] text-white' : 'bg-white/15 text-white/75 hover:text-white'
                }`}
              >
                {liveSpeak ? 'On' : 'Off'}
              </button>
            </div>

            {/* Voice Engine Toggle: Free Unlimited vs Neural Human */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-white/10 p-1">
              <button
                type="button"
                onClick={() => onEngineChange('browser')}
                aria-pressed={engine === 'browser'}
                className={`rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  engine === 'browser' ? 'bg-white text-[#071A2E]' : 'text-white/80 hover:text-white'
                }`}
              >
                Free Unlimited
              </button>
              <button
                type="button"
                onClick={() => onEngineChange('neural')}
                aria-pressed={engine === 'neural'}
                className={`rounded-md py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  engine === 'neural' ? 'bg-white text-[#071A2E]' : 'text-white/80 hover:text-white'
                }`}
              >
                Neural Human
              </button>
            </div>

            {engine === 'neural' && (
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="say-voice-select" className="text-xs text-white/75">
                  Voice
                </label>
                <select
                  id="say-voice-select"
                  value={voice}
                  onChange={(e) => onVoiceChange(e.target.value)}
                  className="h-8 rounded-md border border-white/20 bg-[#04101C]/85 px-2.5 text-xs text-white focus:border-[#78B4EA] focus:outline-none"
                >
                  {NEURAL_VOICES.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {speechError && (
              <div className="space-y-1.5 rounded-lg border border-[#F09782]/40 bg-[#A83B2E]/35 px-2.5 py-2 text-xs text-[#FCE4DA]">
                <p>{speechError}</p>
                {engine === 'neural' && (
                  <button
                    type="button"
                    onClick={() => {
                      onEngineChange('browser');
                      if (text.trim()) onSpeak(text.trim(), 'browser');
                    }}
                    className="font-semibold underline underline-offset-2 hover:text-white"
                  >
                    Use Free Unlimited voice instead
                  </button>
                )}
              </div>
            )}

            {/* Read all once again + Stop */}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!text.trim() || isLoadingSpeech}
                className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#D44F38] px-4 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#E05B42] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoadingSpeech ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Preparing...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Read all</span>
                  </>
                )}
              </button>

              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeech}
                  aria-label="Stop speaking"
                  className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-white/15 px-3.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-white/25"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
