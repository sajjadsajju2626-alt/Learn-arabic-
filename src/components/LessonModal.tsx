import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Delete,
  Heart,
  Keyboard,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import type { LessonQuestion, SessionConfig, SessionResult } from '../types/learning';
import {
  ARABIC_QUICK_KEYS,
  buildFilledSentence,
  enqueueMistakeForReview,
  evaluateQuestionAnswer,
  evaluateSessionOutcome,
  evaluateSpeechMatch,
  fisherYatesShuffle,
  getUnitNumberFromLessonId,
  isPairsQuestion,
  isPodcastQuestion,
  matchRoleplaySpeechToOption,
  MAX_HEARTS,
  MISTAKE_REVIEW_BANNER_TEXT,
  normalizeWordBankText,
  resolvePairTapSelection,
  shouldShowArabicPromptCard,
  type SpeechEvaluationResult,
} from '../utils/learningEngine';
import {
  collectQuestionArabicTexts,
  getArabicAudioState,
  pauseArabicAudio,
  playTone,
  preloadArabicAudioBatch,
  resumeArabicAudio,
  speakArabic,
  stopArabicAudio,
  subscribeArabicAudioState,
  type ArabicAudioState,
} from '../utils/audio';
import { tokenizeParagraphWithHints } from '../data/unitReadRespond';

interface LessonModalProps {
  session: SessionConfig;
  soundEnabled: boolean;
  onHeartsChange: (hearts: number) => void;
  onRefillHearts: () => void;
  onComplete: (result: SessionResult) => void;
  onClose: () => void;
}

interface WordChip {
  idx: number;
  text: string;
}

function isPureAudioListeningQuestion(q: LessonQuestion): boolean {
  return (
    q.type === 'listen' ||
    (typeof q.prompt === 'string' && q.prompt.includes('ശബ്ദം കേട്ട്'))
  );
}

function cleanOptionTranslitHint(raw?: string): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s*\([^)]*\)/g, '').trim();
  return cleaned || undefined;
}

interface SpeechRecognitionAltLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAltLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export const LessonModal: React.FC<LessonModalProps> = ({
  session,
  soundEnabled,
  onHeartsChange,
  onRefillHearts,
  onComplete,
  onClose,
}) => {
  const [questionQueue, setQuestionQueue] = useState<LessonQuestion[]>(() => [...session.questions]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [hearts, setHearts] = useState(session.initialHearts);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [wordBankSelected, setWordBankSelected] = useState<WordChip[]>([]);
  const [matchedPairIndices, setMatchedPairIndices] = useState<number[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<number | null>(null);
  const [selectedRight, setSelectedRight] = useState<number | null>(null);
  const [wrongPairFlash, setWrongPairFlash] = useState<{ left: number; right: number } | null>(null);
  const wrongPairTimerRef = useRef<number | null>(null);
  const pairCompleteTimerRef = useRef<number | null>(null);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; detail: string } | null>(null);
  const [showOutOfHearts, setShowOutOfHearts] = useState(false);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [podcastSelectedWords, setPodcastSelectedWords] = useState<string[]>([]);
  const [podcastTranscriptOpen, setPodcastTranscriptOpen] = useState(false);
  const [dictationInput, setDictationInput] = useState('');
  const [quickKeysOpen, setQuickKeysOpen] = useState(true);
  const dictationInputRef = useRef<HTMLInputElement | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [speechEval, setSpeechEval] = useState<SpeechEvaluationResult | null>(null);
  const [speechStatus, setSpeechStatus] = useState<
    'idle' | 'unsupported' | 'denied' | 'no-speech' | 'retry'
  >('idle');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speakSettledRef = useRef(false);
  const [roleplayQuietMode, setRoleplayQuietMode] = useState(false);
  const [roleplayRevealedHints, setRoleplayRevealedHints] = useState<Record<number, boolean>>({});
  const [drumActiveIndex, setDrumActiveIndex] = useState(0);
  const drumScrollRef = useRef<HTMLDivElement | null>(null);
  const [activeReadHintIdx, setActiveReadHintIdx] = useState<number | null>(null);
  const [clozeSlots, setClozeSlots] = useState<[string | null, string | null]>([null, null]);
  const [activeClozeSlot, setActiveClozeSlot] = useState<0 | 1>(0);
  const [irabPickedTokenIdx, setIrabPickedTokenIdx] = useState<number | null>(null);
  const [irabPickedChoice, setIrabPickedChoice] = useState<string | null>(null);
  const [syntaxRowSelections, setSyntaxRowSelections] = useState<Record<number, string>>({});
  const [forgeRoot, setForgeRoot] = useState<string | null>(null);
  const [forgePattern, setForgePattern] = useState<string | null>(null);
  const [bridgeSlots, setBridgeSlots] = useState<(string | null)[]>([]);
  const [activeBridgeSlot, setActiveBridgeSlot] = useState<number>(0);
  const [bridgeElapsedSec, setBridgeElapsedSec] = useState<number>(0);
  const [dialogueHintVisible, setDialogueHintVisible] = useState<boolean>(false);
  const [linkerConnector, setLinkerConnector] = useState<string | null>(null);
  const [linkerEnding, setLinkerEnding] = useState<string | null>(null);
  const [radarSegmentIdx, setRadarSegmentIdx] = useState<number | null>(null);
  const [radarCorrection, setRadarCorrection] = useState<string | null>(null);
  const [rapidElapsedSec, setRapidElapsedSec] = useState<number>(0);
  const [audioState, setAudioState] = useState<ArabicAudioState>(() => getArabicAudioState());

  const question = questionQueue[currentIndex];
  const progressPct = Math.round((currentIndex / questionQueue.length) * 100);
  const hideTranslit = Boolean(session.hideTranslit);
  const isLegendary = session.variant === 'legendary';
  const isJump = session.mode === 'jump';
  const isPodcast = isPodcastQuestion(question);
  const isPairs = isPairsQuestion(question);
  const isDictation = question.type === 'dictation';
  const isSpeak = question.type === 'speak';
  const isRoleplayChoice = question.type === 'roleplay_choice';
  const isDrumCloze = question.type === 'drum_cloze';
  const isReadRespond = question.type === 'read_respond';
  const isBlindListening = isPureAudioListeningQuestion(question);
  const showArabicPromptCard = shouldShowArabicPromptCard(question);
  const shouldGateTranslit =
    showArabicPromptCard &&
    'arabic' in question &&
    Boolean(question.arabic) &&
    Boolean(question.translit) &&
    question.arabic!.replace(/[\u064B-\u065F\u0670]/g, '').trim().length <= 2;

  const stopSpeechRecognition = () => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      rec.onstart = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        try {
          rec.stop();
        } catch {
          // Ignore stop errors
        }
      }
    }
    setIsListening(false);
  };

  // Subscribe to Cloud Arabic TTS playback state & clean up audio + speech recognition on unmount
  useEffect(() => {
    const unsub = subscribeArabicAudioState(setAudioState);
    return () => {
      unsub();
      if (wrongPairTimerRef.current !== null) {
        window.clearTimeout(wrongPairTimerRef.current);
        wrongPairTimerRef.current = null;
      }
      if (pairCompleteTimerRef.current !== null) {
        window.clearTimeout(pairCompleteTimerRef.current);
        pairCompleteTimerRef.current = null;
      }
      stopArabicAudio();
      stopSpeechRecognition();
    };
  }, []);

  // Fisher-Yates shuffle for MCQ, Listen, Fill-in-the-Blank & Radio MCQ options
  const shuffledOptions = useMemo(() => {
    if (
      question.type !== 'mcq' &&
      question.type !== 'listen' &&
      question.type !== 'fill_blank' &&
      question.type !== 'radio_mcq'
    ) {
      return [];
    }
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledWordBank = useMemo(() => {
    if (question.type !== 'wordbank') return [];
    return fisherYatesShuffle(question.words.map((text, idx) => ({ idx, text })));
  }, [question, currentIndex]);

  const shuffledPodcastWords = useMemo(() => {
    if (question.type !== 'radio_select3') return [];
    return fisherYatesShuffle(question.words);
  }, [question, currentIndex]);

  const shuffledPairs = useMemo(() => {
    if (!isPairsQuestion(question)) return { left: [], right: [] };
    const left = fisherYatesShuffle(
      question.pairs.map((p, idx) => ({ idx, text: p.ar, tr: p.tr }))
    );
    const right = fisherYatesShuffle(
      question.pairs.map((p, idx) => ({ idx, text: p.ml }))
    );
    return { left, right };
  }, [question, currentIndex]);

  const shuffledRoleplayOptions = useMemo(() => {
    if (question.type !== 'roleplay_choice') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledDrumOptions = useMemo(() => {
    if (question.type !== 'drum_cloze') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledReadRespondOptions = useMemo(() => {
    if (question.type !== 'read_respond') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const readRespondTokens = useMemo(() => {
    if (question.type !== 'read_respond') return [];
    return tokenizeParagraphWithHints(question.paragraphAr, question.wordHints);
  }, [question]);

  const shuffledClozeOptions = useMemo(() => {
    if (question.type !== 'context_cloze') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledIrabChoices = useMemo(() => {
    if (question.type !== 'irab_fix') return [];
    return fisherYatesShuffle(question.choices);
  }, [question, currentIndex]);

  const shuffledTransformOptions = useMemo(() => {
    if (question.type !== 'sentence_transform') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledSyntaxTags = useMemo(() => {
    if (question.type !== 'syntax_slot') return [];
    return fisherYatesShuffle(question.tagPool);
  }, [question, currentIndex]);

  const shuffledForgeRoots = useMemo(() => {
    if (question.type !== 'root_forge') return [];
    return fisherYatesShuffle(question.roots);
  }, [question, currentIndex]);

  const shuffledForgePatterns = useMemo(() => {
    if (question.type !== 'root_forge') return [];
    return fisherYatesShuffle(question.patterns);
  }, [question, currentIndex]);

  const shuffledBridgeTiles = useMemo(() => {
    if (question.type !== 'sentence_bridge') return [];
    const allWords = [
      ...question.slots.map((s) => s.expectedWord),
      ...(question.distractorWords ?? []),
    ];
    return fisherYatesShuffle(allWords.map((text, idx) => ({ idx, text })));
  }, [question, currentIndex]);

  const shuffledHarakatChoices = useMemo(() => {
    if (question.type !== 'harakat_spotter') return [];
    return fisherYatesShuffle(question.choices);
  }, [question, currentIndex]);

  const shuffledDialogueReplyOptions = useMemo(() => {
    if (question.type !== 'dialogue_reply') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledNuanceOptions = useMemo(() => {
    if (question.type !== 'nuance_arena') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  const shuffledLinkerConnectors = useMemo(() => {
    if (question.type !== 'logic_linker') return [];
    return fisherYatesShuffle(question.connectors);
  }, [question, currentIndex]);

  const shuffledLinkerEndings = useMemo(() => {
    if (question.type !== 'logic_linker') return [];
    return fisherYatesShuffle(question.endingChoices);
  }, [question, currentIndex]);

  const shuffledRadarCorrections = useMemo(() => {
    if (question.type !== 'error_radar') return [];
    return fisherYatesShuffle(question.corrections);
  }, [question, currentIndex]);

  const shuffledRapidOptions = useMemo(() => {
    if (question.type !== 'rapid_inference') return [];
    return fisherYatesShuffle(question.options);
  }, [question, currentIndex]);

  // Preload all Arabic audio clips in this question (prompt, options, word bank, pairs, podcast, roleplay, cloze)
  useEffect(() => {
    preloadArabicAudioBatch(collectQuestionArabicTexts(question));
  }, [question]);

  // Initialize drum-picker selection to centered item on each drum_cloze question
  useEffect(() => {
    if (isDrumCloze && shuffledDrumOptions.length > 0) {
      setDrumActiveIndex(0);
      setSelectedOption(shuffledDrumOptions[0]);
      if (drumScrollRef.current) {
        drumScrollRef.current.scrollTop = 0;
      }
    }
  }, [currentIndex, isDrumCloze, shuffledDrumOptions]);

  // Auto-pronounce Arabic prompt for standard Arabic prompt cards, Podcast, Dictation, Speaking, Roleplay Choice, and Read & Respond
  useEffect(() => {
    if (question.type === 'roleplay_choice') {
      const timer = window.setTimeout(() => {
        speakArabic(question.tariqAr, soundEnabled, 1.0, 'roleplay-tariq');
      }, 150);
      return () => {
        window.clearTimeout(timer);
        stopArabicAudio();
      };
    }
    if (question.type === 'read_respond') {
      const timer = window.setTimeout(() => {
        speakArabic(question.paragraphAr, soundEnabled, 1.0, 'read-respond-normal');
      }, 160);
      return () => {
        window.clearTimeout(timer);
        stopArabicAudio();
      };
    }
    if (question.type === 'sentence_transform') {
      const timer = window.setTimeout(() => {
        speakArabic(question.sourceAr, soundEnabled, 1.0, 'transform-source-normal');
      }, 160);
      return () => {
        window.clearTimeout(timer);
        stopArabicAudio();
      };
    }
    if (question.type === 'dialogue_reply') {
      const timer = window.setTimeout(() => {
        speakArabic(question.incomingAr, soundEnabled, 1.0, 'dialogue-incoming-normal');
      }, 160);
      return () => {
        window.clearTimeout(timer);
        stopArabicAudio();
      };
    }
    if (question.type === 'rapid_inference') {
      const timer = window.setTimeout(() => {
        speakArabic(question.snippetAr, soundEnabled, 1.0, 'rapid-snippet-normal');
      }, 160);
      return () => {
        window.clearTimeout(timer);
        stopArabicAudio();
      };
    }
    if (
      (showArabicPromptCard || isPodcast || isDictation || isSpeak) &&
      'arabic' in question &&
      question.arabic
    ) {
      const sourceKey = isPodcast
        ? 'podcast-main'
        : isDictation
          ? 'dictation-normal'
          : isSpeak
            ? 'speak-normal'
            : 'lesson-normal';
      const timer = window.setTimeout(() => {
        speakArabic(question.arabic!, soundEnabled, 1.0, sourceKey);
      }, 140);
      return () => {
        window.clearTimeout(timer);
        stopArabicAudio();
      };
    }
    stopArabicAudio();
    return undefined;
  }, [currentIndex, question, showArabicPromptCard, isPodcast, isDictation, isSpeak, isReadRespond, soundEnabled]);

  // Detect SpeechRecognition support upfront when a Speaking or Roleplay Choice question loads
  useEffect(() => {
    if (isSpeak || isRoleplayChoice) {
      speakSettledRef.current = false;
      if (!getSpeechRecognitionCtor()) {
        setSpeechStatus('unsupported');
      } else {
        setSpeechStatus('idle');
      }
    }
    return () => {
      if (isSpeak || isRoleplayChoice) {
        stopSpeechRecognition();
      }
    };
  }, [currentIndex, isSpeak, isRoleplayChoice]);

  // Initialize & track elapsed seconds for Speed Sentence Bridge (`sentence_bridge`)
  useEffect(() => {
    if (question.type !== 'sentence_bridge') return undefined;
    setBridgeSlots(Array(question.slots.length).fill(null));
    setActiveBridgeSlot(0);
    setBridgeElapsedSec(0);
    return undefined;
  }, [currentIndex, question]);

  useEffect(() => {
    if (question.type !== 'sentence_bridge' || feedback) return undefined;
    const interval = window.setInterval(() => {
      setBridgeElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [currentIndex, question.type, feedback]);

  useEffect(() => {
    if (question.type !== 'rapid_inference') return undefined;
    setRapidElapsedSec(0);
    return undefined;
  }, [currentIndex, question]);

  useEffect(() => {
    if (question.type !== 'rapid_inference' || feedback) return undefined;
    const interval = window.setInterval(() => {
      setRapidElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [currentIndex, question.type, feedback]);

  const deductHeart = () => {
    const next = Math.max(0, hearts - 1);
    setHearts(next);
    if (session.mode === 'lesson' && !isLegendary) {
      onHeartsChange(next);
    }
    if (next === 0) {
      window.setTimeout(() => setShowOutOfHearts(true), 320);
    }
  };

  const resetQuestionState = () => {
    stopSpeechRecognition();
    speakSettledRef.current = false;
    setSelectedOption(null);
    setWordBankSelected([]);
    setPodcastSelectedWords([]);
    setPodcastTranscriptOpen(false);
    setDictationInput('');
    setSpokenTranscript('');
    setSpeechEval(null);
    setSpeechStatus('idle');
    if (wrongPairTimerRef.current !== null) {
      window.clearTimeout(wrongPairTimerRef.current);
      wrongPairTimerRef.current = null;
    }
    if (pairCompleteTimerRef.current !== null) {
      window.clearTimeout(pairCompleteTimerRef.current);
      pairCompleteTimerRef.current = null;
    }
    setMatchedPairIndices([]);
    setSelectedLeft(null);
    setSelectedRight(null);
    setWrongPairFlash(null);
    setRoleplayQuietMode(false);
    setRoleplayRevealedHints({});
    setDrumActiveIndex(0);
    setActiveReadHintIdx(null);
    setClozeSlots([null, null]);
    setActiveClozeSlot(0);
    setIrabPickedTokenIdx(null);
    setIrabPickedChoice(null);
    setSyntaxRowSelections({});
    setForgeRoot(null);
    setForgePattern(null);
    setBridgeSlots([]);
    setActiveBridgeSlot(0);
    setBridgeElapsedSec(0);
    setDialogueHintVisible(false);
    setLinkerConnector(null);
    setLinkerEnding(null);
    setRadarSegmentIdx(null);
    setRadarCorrection(null);
    setRapidElapsedSec(0);
    setFeedback(null);
    setHintRevealed(false);
  };

  const evaluateRoleplayAnswer = (chosenArabic: string) => {
    if (question.type !== 'roleplay_choice' || feedback) return;
    stopSpeechRecognition();
    setSelectedOption(chosenArabic);
    const evaluation = evaluateQuestionAnswer(question, chosenArabic, []);
    if (evaluation.correct) {
      setScore((s) => s + 1);
      playTone('correct', soundEnabled);
      window.setTimeout(() => {
        speakArabic(chosenArabic, soundEnabled, 1.0, 'roleplay-answer');
      }, 160);
      setFeedback({
        isCorrect: true,
        detail: question.explanationMl || 'കൃത്യമായ മറുപടി! താരിഖിന്റെ ചോദ്യത്തിന് അനുയോജ്യമായി മറുപടി നൽകി.',
      });
    } else {
      playTone('wrong', soundEnabled);
      deductHeart();
      if (session.mode === 'lesson') {
        const activeUnitNumber = getUnitNumberFromLessonId(session.lessonId) ?? undefined;
        setQuestionQueue((prev) =>
          enqueueMistakeForReview(prev, question, session.mode, Math.random, activeUnitNumber)
        );
      }
      setFeedback({
        isCorrect: false,
        detail: `${question.explanationMl ? `${question.explanationMl} · ` : ''}ശരിയായ മറുപടി: ${evaluation.expectedDisplay}`,
      });
    }
  };

  const handleToggleRoleplayMic = () => {
    if (question.type !== 'roleplay_choice' || feedback) return;
    if (isListening) {
      playTone('tap', soundEnabled);
      try {
        recognitionRef.current?.stop();
      } catch {
        stopSpeechRecognition();
      }
      return;
    }

    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setSpeechStatus('unsupported');
      return;
    }

    stopArabicAudio();
    playTone('tap', soundEnabled);
    speakSettledRef.current = false;
    setSpeechStatus('idle');
    setSpokenTranscript('');

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'ar-SA';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 3;
      recognitionRef.current = recognition;

      let latestTranscript = '';
      let matchedOptionAr: string | null = null;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (speakSettledRef.current) return;
        const primaryParts: string[] = [];
        const altCandidates: string[] = [];
        let hasFinal = false;

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res?.isFinal) hasFinal = true;
          if (res && res.length > 0 && res[0]?.transcript) {
            primaryParts.push(res[0].transcript.trim());
          }
        }
        const combinedPrimary = primaryParts.join(' ').trim();
        if (combinedPrimary) altCandidates.push(combinedPrimary);

        const lastRes = event.results[event.results.length - 1];
        if (lastRes && lastRes.length > 1) {
          const prefix = primaryParts.slice(0, -1).join(' ').trim();
          for (let a = 1; a < lastRes.length; a++) {
            const altText = `${prefix} ${lastRes[a]?.transcript ?? ''}`.trim();
            if (altText) altCandidates.push(altText);
          }
        }

        let bestMatch = matchRoleplaySpeechToOption(combinedPrimary, shuffledRoleplayOptions, 0.55);
        let bestText = combinedPrimary;
        for (const cand of altCandidates) {
          const m = matchRoleplaySpeechToOption(cand, shuffledRoleplayOptions, 0.55);
          if (m && (!bestMatch || m.evaluation.ratio > bestMatch.evaluation.ratio)) {
            bestMatch = m;
            bestText = cand;
          }
        }

        latestTranscript = bestText;
        setSpokenTranscript(bestText);

        if (bestMatch) {
          matchedOptionAr = bestMatch.option.ar;
          setSelectedOption(bestMatch.option.ar);
          if (hasFinal || bestMatch.evaluation.ratio >= 0.72) {
            speakSettledRef.current = true;
            evaluateRoleplayAnswer(bestMatch.option.ar);
          }
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error ?? '';
        stopSpeechRecognition();
        if (speakSettledRef.current) return;
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          setSpeechStatus('denied');
        } else if (code === 'no-speech') {
          setSpeechStatus('no-speech');
        } else if (code !== 'aborted') {
          setSpeechStatus('retry');
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        if (speakSettledRef.current) return;
        if (matchedOptionAr) {
          speakSettledRef.current = true;
          evaluateRoleplayAnswer(matchedOptionAr);
        } else if (latestTranscript) {
          setSpeechStatus('retry');
        }
      };

      recognition.start();
    } catch {
      stopSpeechRecognition();
      setSpeechStatus('unsupported');
    }
  };

  const selectDrumOptionByIndex = (idx: number, speakWord = true) => {
    if (question.type !== 'drum_cloze' || feedback) return;
    const clamped = Math.max(0, Math.min(shuffledDrumOptions.length - 1, idx));
    setDrumActiveIndex(clamped);
    const opt = shuffledDrumOptions[clamped];
    if (opt) {
      setSelectedOption(opt);
      if (speakWord) {
        playTone('tap', soundEnabled);
        speakArabic(opt, soundEnabled, 1.0, 'drum-option');
      }
    }
    if (drumScrollRef.current) {
      drumScrollRef.current.scrollTo({ top: clamped * 56, behavior: 'smooth' });
    }
  };

  const handleToggleSpeakMic = () => {
    if (question.type !== 'speak' || feedback) return;
    if (isListening) {
      playTone('tap', soundEnabled);
      try {
        recognitionRef.current?.stop();
      } catch {
        stopSpeechRecognition();
      }
      return;
    }

    const SpeechRec = getSpeechRecognitionCtor();
    if (!SpeechRec) {
      setSpeechStatus('unsupported');
      return;
    }

    stopArabicAudio();
    playTone('tap', soundEnabled);
    speakSettledRef.current = false;
    setSpeechStatus('idle');
    setSpokenTranscript('');
    setSpeechEval(null);

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'ar-SA';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 3;
      recognitionRef.current = recognition;

      let latestTranscript = '';
      let latestEval: SpeechEvaluationResult | null = null;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        if (speakSettledRef.current) return;
        const primaryParts: string[] = [];
        const altCandidates: string[] = [];

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res && res.length > 0 && res[0]?.transcript) {
            primaryParts.push(res[0].transcript.trim());
          }
        }
        const combinedPrimary = primaryParts.join(' ').trim();
        if (combinedPrimary) altCandidates.push(combinedPrimary);

        // Also evaluate alternative hypotheses from the latest result segment
        const lastRes = event.results[event.results.length - 1];
        if (lastRes && lastRes.length > 1) {
          const prefix = primaryParts.slice(0, -1).join(' ').trim();
          for (let a = 1; a < lastRes.length; a++) {
            const altText = `${prefix} ${lastRes[a]?.transcript ?? ''}`.trim();
            if (altText) altCandidates.push(altText);
          }
        }

        let bestText = combinedPrimary;
        let bestResult = evaluateSpeechMatch(combinedPrimary, question.arabic);
        for (const cand of altCandidates) {
          const ev = evaluateSpeechMatch(cand, question.arabic);
          if (ev.ratio > bestResult.ratio) {
            bestResult = ev;
            bestText = cand;
          }
        }

        latestTranscript = bestText;
        latestEval = bestResult;
        setSpokenTranscript(bestText);
        setSpeechEval(bestResult);

        if (bestResult.matched) {
          speakSettledRef.current = true;
          stopSpeechRecognition();
          setScore((s) => s + 1);
          playTone('correct', soundEnabled);
          setFeedback({
            isCorrect: true,
            detail: `മികച്ച ഉച്ചാരണം! (${Math.round(bestResult.ratio * 100)}% പൊരുത്തപ്പെട്ടു)`,
          });
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error ?? '';
        stopSpeechRecognition();
        if (speakSettledRef.current) return;
        if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
          setSpeechStatus('denied');
        } else if (code === 'no-speech') {
          setSpeechStatus('no-speech');
        } else if (code !== 'aborted') {
          setSpeechStatus('retry');
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setIsListening(false);
        if (speakSettledRef.current) return;
        if (latestTranscript && latestEval && !latestEval.matched) {
          setSpeechStatus('retry');
        }
      };

      recognition.start();
    } catch {
      stopSpeechRecognition();
      setSpeechStatus('unsupported');
    }
  };

  const handleSkipSpeak = () => {
    playTone('tap', soundEnabled);
    stopSpeechRecognition();
    stopArabicAudio();
    if (currentIndex + 1 < questionQueue.length) {
      setCurrentIndex((i) => i + 1);
      resetQuestionState();
    } else {
      const result = evaluateSessionOutcome({
        mode: session.mode,
        variant: session.variant,
        lessonId: session.lessonId,
        targetUnitIndex: session.targetUnitIndex,
        score,
        totalQuestions: questionQueue.length,
        xpReward: session.xpReward,
      });
      onComplete(result);
    }
  };

  const insertDictationText = (charToInsert: string) => {
    if (feedback) return;
    playTone('tap', soundEnabled);
    const el = dictationInputRef.current;
    if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      setDictationInput((prev) => {
        const next = prev.slice(0, start) + charToInsert + prev.slice(end);
        window.requestAnimationFrame(() => {
          el.focus();
          const pos = start + charToInsert.length;
          el.setSelectionRange(pos, pos);
        });
        return next;
      });
    } else {
      setDictationInput((prev) => prev + charToInsert);
      el?.focus();
    }
  };

  const handleDictationBackspace = () => {
    if (feedback) return;
    playTone('tap', soundEnabled);
    const el = dictationInputRef.current;
    if (el && typeof el.selectionStart === 'number' && typeof el.selectionEnd === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      setDictationInput((prev) => {
        if (start !== end) {
          const next = prev.slice(0, start) + prev.slice(end);
          window.requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(start, start);
          });
          return next;
        }
        if (start === 0) return prev;
        const next = prev.slice(0, start - 1) + prev.slice(end);
        window.requestAnimationFrame(() => {
          el.focus();
          el.setSelectionRange(start - 1, start - 1);
        });
        return next;
      });
    } else {
      setDictationInput((prev) => prev.slice(0, -1));
      el?.focus();
    }
  };

  const handlePairSelection = (side: 'left' | 'right', pairIdx: number) => {
    if (!isPairsQuestion(question) || feedback) return;

    const transition = resolvePairTapSelection(
      {
        selectedLeft,
        selectedRight,
        matchedPairIndices,
        wrongPairFlash,
      },
      side,
      pairIdx,
      question.pairs.length
    );

    if (transition.action === 'noop') return;

    if (wrongPairTimerRef.current !== null) {
      window.clearTimeout(wrongPairTimerRef.current);
      wrongPairTimerRef.current = null;
    }

    setSelectedLeft(transition.selectedLeft);
    setSelectedRight(transition.selectedRight);
    setWrongPairFlash(transition.wrongPairFlash);

    if (transition.shouldSpeakArabic) {
      const pairObj = question.pairs[pairIdx];
      if (pairObj) speakArabic(pairObj.ar, soundEnabled, 1.0, `lesson-pair-${pairIdx}`);
    }

    if (transition.action === 'match') {
      playTone('correct', soundEnabled);
      setMatchedPairIndices(transition.matchedPairIndices);

      if (transition.allMatched) {
        setScore((s) => s + 1);
        pairCompleteTimerRef.current = window.setTimeout(() => {
          pairCompleteTimerRef.current = null;
          setFeedback({
            isCorrect: true,
            detail: 'എല്ലാ ജോഡികളും കൃത്യമായി യോജിപ്പിച്ചു!',
          });
        }, 220);
      }
      return;
    }

    if (transition.action === 'mismatch') {
      playTone('wrong', soundEnabled);
      deductHeart();
      wrongPairTimerRef.current = window.setTimeout(() => {
        wrongPairTimerRef.current = null;
        setWrongPairFlash(null);
        setSelectedLeft(null);
        setSelectedRight(null);
      }, 420);
      return;
    }

    playTone('tap', soundEnabled);
  };

  const canCheck =
    !feedback &&
    (question.type === 'mcq' ||
    question.type === 'listen' ||
    question.type === 'fill_blank' ||
    question.type === 'drum_cloze' ||
    question.type === 'read_respond' ||
    question.type === 'sentence_transform' ||
    question.type === 'harakat_spotter' ||
    question.type === 'dialogue_reply' ||
    question.type === 'nuance_arena' ||
    question.type === 'rapid_inference' ||
    question.type === 'radio_tf' ||
    question.type === 'radio_mcq'
      ? selectedOption !== null
      : question.type === 'roleplay_choice'
        ? selectedOption !== null
        : question.type === 'wordbank'
          ? wordBankSelected.length > 0
          : question.type === 'radio_select3'
            ? podcastSelectedWords.length === 3
            : question.type === 'dictation'
              ? dictationInput.trim().length > 0
              : question.type === 'context_cloze'
                ? clozeSlots[0] !== null && clozeSlots[1] !== null
                : question.type === 'irab_fix'
                  ? irabPickedTokenIdx !== null && irabPickedChoice !== null
                  : question.type === 'syntax_slot'
                    ? question.rows.every((_, idx) => Boolean(syntaxRowSelections[idx]))
                    : question.type === 'root_forge'
                      ? forgeRoot !== null && forgePattern !== null
                      : question.type === 'sentence_bridge'
                        ? bridgeSlots.length === question.slots.length &&
                          bridgeSlots.every((w) => w !== null)
                        : question.type === 'logic_linker'
                          ? linkerConnector !== null && linkerEnding !== null
                          : question.type === 'error_radar'
                            ? radarSegmentIdx !== null && radarCorrection !== null
                            : false);

  const handleCheck = () => {
    if (!canCheck) return;
    if (question.type === 'roleplay_choice' && selectedOption) {
      evaluateRoleplayAnswer(selectedOption);
      return;
    }
    const selectedPayload =
      question.type === 'dictation'
        ? dictationInput
        : question.type === 'irab_fix'
          ? `${irabPickedTokenIdx ?? -1}:::${irabPickedChoice ?? ''}`
          : question.type === 'root_forge'
            ? `${forgeRoot ?? ''}:::${forgePattern ?? ''}`
            : question.type === 'logic_linker'
              ? `${linkerConnector ?? ''}:::${linkerEnding ?? ''}`
              : question.type === 'error_radar'
                ? `${radarSegmentIdx ?? -1}:::${radarCorrection ?? ''}`
                : selectedOption;
    const arrayPayload =
      question.type === 'radio_select3'
        ? podcastSelectedWords
        : question.type === 'context_cloze'
          ? [clozeSlots[0] ?? '', clozeSlots[1] ?? '']
          : question.type === 'syntax_slot'
            ? question.rows.map((_, idx) => syntaxRowSelections[idx] ?? '')
            : question.type === 'sentence_bridge'
              ? bridgeSlots.map((w) => w ?? '')
              : wordBankSelected.map((w) => w.text);

    const evaluation = evaluateQuestionAnswer(question, selectedPayload, arrayPayload);
    const explanationNote =
      'explanationMl' in question && question.explanationMl ? question.explanationMl : '';

    if (isPodcast) {
      setPodcastTranscriptOpen(true);
    }
    if (evaluation.correct) {
      setScore((s) => s + 1);
      playTone('correct', soundEnabled);
      if (question.type === 'fill_blank' || question.type === 'drum_cloze') {
        const filled = buildFilledSentence(question.sentence, question.answer);
        window.setTimeout(() => {
          speakArabic(filled, soundEnabled, 1.0, 'lesson-filled');
        }, 160);
      } else if (question.type === 'context_cloze') {
        const filled = question.templateAr
          .replace('[1]', question.blanks[0].answer)
          .replace('[2]', question.blanks[1].answer);
        window.setTimeout(() => {
          speakArabic(filled, soundEnabled, 1.0, 'cloze-filled');
        }, 160);
      } else if (question.type === 'irab_fix') {
        const fixedSentence = question.tokens
          .map((tok, i) => (i === question.errorIndex ? question.answer : tok))
          .join(' ');
        window.setTimeout(() => {
          speakArabic(fixedSentence, soundEnabled, 1.0, 'irab-fixed');
        }, 160);
      } else if (question.type === 'sentence_transform') {
        window.setTimeout(() => {
          speakArabic(question.answer, soundEnabled, 1.0, 'transform-answer');
        }, 160);
      } else if (question.type === 'root_forge') {
        window.setTimeout(() => {
          speakArabic(question.resultAr, soundEnabled, 1.0, 'forge-result');
        }, 160);
      } else if (question.type === 'sentence_bridge') {
        const fullSentence = question.slots.map((s) => s.expectedWord).join(' ');
        window.setTimeout(() => {
          speakArabic(fullSentence, soundEnabled, 1.0, 'bridge-solved');
        }, 160);
      } else if (question.type === 'harakat_spotter') {
        const solved = question.tokens
          .map((tok, i) => (i === question.targetIndex ? question.answer : tok))
          .join(' ');
        window.setTimeout(() => {
          speakArabic(solved, soundEnabled, 1.0, 'harakat-solved');
        }, 160);
      } else if (question.type === 'dialogue_reply') {
        window.setTimeout(() => {
          speakArabic(question.answer, soundEnabled, 1.0, 'dialogue-reply-answer');
        }, 160);
      } else if (question.type === 'nuance_arena') {
        const solved = question.sentenceAr.replace(/_{2,}/g, question.answer);
        window.setTimeout(() => {
          speakArabic(solved, soundEnabled, 1.0, 'nuance-solved');
        }, 160);
      } else if (question.type === 'logic_linker') {
        const linked = `${question.clauseAAr} ${question.correctConnector} ${question.clauseBAr.replace(/_{2,}/g, question.correctEnding)}`;
        window.setTimeout(() => {
          speakArabic(linked, soundEnabled, 1.0, 'linker-solved');
        }, 160);
      } else if (question.type === 'error_radar') {
        const fixed = question.segments
          .map((seg, i) => (i === question.errorIndex ? question.answer : seg))
          .join(' ');
        window.setTimeout(() => {
          speakArabic(fixed, soundEnabled, 1.0, 'radar-fixed');
        }, 160);
      }
      setFeedback({
        isCorrect: true,
        detail: explanationNote
          ? explanationNote
          : question.isReview
            ? 'തെറ്റ് ശരിയാക്കി! മികച്ചത്!'
            : 'ശരിയായ ഉത്തരം!',
      });
    } else {
      playTone('wrong', soundEnabled);
      deductHeart();
      if (session.mode === 'lesson') {
        const activeUnitNumber = getUnitNumberFromLessonId(session.lessonId) ?? undefined;
        setQuestionQueue((prev) =>
          enqueueMistakeForReview(prev, question, session.mode, Math.random, activeUnitNumber)
        );
      }
      const wrongBase = `ശരിയായ ഉത്തരം: ${evaluation.expectedDisplay}`;
      setFeedback({
        isCorrect: false,
        detail: explanationNote
          ? `${wrongBase} — ${explanationNote}`
          : session.mode === 'lesson'
            ? `${wrongBase} · ഈ ചോദ്യം അവസാനം വീണ്ടും വരും`
            : wrongBase,
      });
    }
  };

  const handleContinue = () => {
    playTone('tap', soundEnabled);
    if (hearts === 0) {
      setShowOutOfHearts(true);
      return;
    }

    if (currentIndex + 1 < questionQueue.length) {
      setCurrentIndex((i) => i + 1);
      resetQuestionState();
    } else {
      const result = evaluateSessionOutcome({
        mode: session.mode,
        variant: session.variant,
        lessonId: session.lessonId,
        targetUnitIndex: session.targetUnitIndex,
        score,
        totalQuestions: questionQueue.length,
        xpReward: session.xpReward,
      });
      onComplete(result);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={session.bannerText || session.lessonTitle || 'പാഠം'}
      className="fixed inset-0 z-50 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col"
    >
      {/* Top Progress & Hearts Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              playTone('tap', soundEnabled);
              stopArabicAudio();
              stopSpeechRecognition();
              onClose();
            }}
            aria-label="പാഠം അടയ്ക്കുക"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100 transition-colors"
          >
            <X className="w-6 h-6" aria-hidden="true" />
          </button>

          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="പാഠ പുരോഗതി"
            className="flex-1 bg-slate-200 dark:bg-slate-800 h-3.5 rounded-full overflow-hidden"
          >
            <div
              className="bg-[#4AA802] h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.max(progressPct, 4)}%` }}
            />
          </div>

          <span
            data-testid="lesson-progress-count"
            className="text-xs font-extrabold text-slate-600 dark:text-slate-300 font-latin tabular-nums shrink-0"
          >
            {currentIndex + 1} / {questionQueue.length}
          </span>

          <div
            className="flex items-center gap-1.5 font-extrabold text-rose-600 dark:text-rose-400 text-sm font-latin tabular-nums shrink-0"
            aria-label={`ശേഷിക്കുന്ന ഹാർട്ടുകൾ: ${hearts}`}
          >
            <Heart className="w-5 h-5 fill-rose-500 text-rose-500" aria-hidden="true" />
            <span>{hearts}</span>
          </div>
        </div>

        {question.isReview ? (
          <div
            data-testid="mistake-review-banner"
            className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 text-white text-xs sm:text-sm font-extrabold text-center py-2 px-4 border-t border-orange-600/30 shadow-xs"
          >
            {MISTAKE_REVIEW_BANNER_TEXT}
          </div>
        ) : (
          session.bannerText && (
            <div
              className={
                isLegendary
                  ? 'bg-gradient-to-r from-purple-700 via-violet-600 to-amber-500 text-white text-xs sm:text-sm font-extrabold text-center py-2 px-4 border-t border-purple-800/30'
                  : 'bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-300 text-xs font-extrabold text-center py-1.5 border-t border-sky-100 dark:border-sky-900/60'
              }
            >
              {session.bannerText}
            </div>
          )
        )}
      </header>

      {/* Main Question Stage */}
      <div data-scroll-container="true" className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 min-h-full flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 font-latin tabular-nums">
              <span>
                ചോദ്യം {currentIndex + 1} / {questionQueue.length}
              </span>
              {question.isReview ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 text-[11px] font-extrabold">
                  🔄 തെറ്റിയ ചോദ്യം
                </span>
              ) : question.isSpacedRepetition ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-[11px] font-extrabold">
                  🧠 പുനരവലോകനം
                </span>
              ) : null}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
              {question.prompt}
            </h2>

            {showArabicPromptCard && 'arabic' in question && question.arabic && (
              <div
                data-testid="arabic-prompt-card"
                className="bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/70 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-2 shrink-0">
                  {(() => {
                    const normalBusy = audioState.sourceId === 'lesson-normal';
                    const normalLoading = normalBusy && audioState.status === 'loading';
                    const normalPlaying = normalBusy && audioState.status === 'playing';
                    return (
                      <button
                        type="button"
                        aria-label="ഉച്ചാരണം കേൾക്കുക"
                        data-audio-state={normalBusy ? audioState.status : 'idle'}
                        onClick={() =>
                          speakArabic(question.arabic!, soundEnabled, 1.0, 'lesson-normal')
                        }
                        className={`btn-3d w-12 h-12 rounded-2xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white flex items-center justify-center transition ${
                          normalBusy ? 'ring-4 ring-sky-300/70' : ''
                        } ${normalPlaying ? 'animate-pulse' : ''}`}
                      >
                        {normalLoading ? (
                          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Volume2 className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })()}
                  {(() => {
                    const slowBusy = audioState.sourceId === 'lesson-slow';
                    const slowLoading = slowBusy && audioState.status === 'loading';
                    const slowPlaying = slowBusy && audioState.status === 'playing';
                    return (
                      <button
                        type="button"
                        aria-label="പതുക്കെ കേൾക്കുക"
                        title="പതുക്കെ കേൾക്കുക"
                        data-audio-state={slowBusy ? audioState.status : 'idle'}
                        onClick={() =>
                          speakArabic(question.arabic!, soundEnabled, 0.65, 'lesson-slow')
                        }
                        className={`btn-3d w-11 h-11 rounded-xl border-2 border-b-4 flex items-center justify-center transition ${
                          slowBusy
                            ? 'bg-sky-50 dark:bg-sky-950/70 border-[#0284C7] dark:border-sky-400 text-[#0369A1] dark:text-sky-300 ring-4 ring-sky-200 dark:ring-sky-900'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                        } ${slowPlaying ? 'animate-pulse' : ''}`}
                      >
                        {slowLoading ? (
                          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Turtle className="w-5 h-5" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })()}
                </div>

                {isBlindListening && !feedback ? (
                  <div
                    data-testid="listening-audio-only-prompt"
                    className="flex-1 min-w-0 text-left sm:text-right"
                  >
                    <div className="text-sm sm:text-base font-extrabold text-[#0369A1] dark:text-sky-300">
                      ശബ്ദം ശ്രദ്ധിച്ച് കേട്ട് ഉത്തരം തിരഞ്ഞെടുക്കുക
                    </div>
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                      ഉത്തരം പരിശോധിച്ച ശേഷം അറബി വാക്യവും അർത്ഥവും കാണാം
                    </div>
                  </div>
                ) : (
                  <div className="text-right flex-1 min-w-0">
                    <div
                      dir="rtl"
                      className="font-arabic text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100"
                    >
                      {question.arabic}
                    </div>
                    {!hideTranslit &&
                      question.translit &&
                      (!shouldGateTranslit || hintRevealed || Boolean(feedback) ? (
                        <div className="text-sm font-bold text-[#0369A1] dark:text-sky-300 mt-1">
                          {question.translit}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            setHintRevealed(true);
                          }}
                          className="mt-1.5 text-xs font-bold text-[#0369A1] dark:text-sky-300 hover:underline"
                        >
                          ഉച്ചാരണ സൂചന കാണുക
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Interactive Answer Zone */}
          <div className="my-auto py-2">
            {(question.type === 'mcq' || question.type === 'listen') && (
              <div
                data-testid="mcq-options"
                className={
                  question.isArabicOption ? 'grid grid-cols-2 gap-3.5' : 'space-y-3'
                }
              >
                {shuffledOptions.map((opt) => {
                  const isSelected = selectedOption === opt;
                  const optTr = feedback
                    ? question.optionTranslits?.[opt]
                    : cleanOptionTranslitHint(question.optionTranslits?.[opt]);
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(feedback)}
                      aria-pressed={isSelected}
                      onClick={() => {
                        playTone('tap', soundEnabled);
                        if (question.isArabicOption) {
                          speakArabic(opt, soundEnabled, 1.0, 'lesson-option');
                        }
                        setSelectedOption(opt);
                      }}
                      className={`btn-3d w-full p-4 rounded-2xl border-2 border-b-4 font-bold transition ${
                        question.isArabicOption
                          ? 'py-5 text-center flex flex-col items-center justify-center gap-1'
                          : 'text-left text-base'
                      } ${
                        isSelected
                          ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={
                          question.isArabicOption
                            ? 'font-arabic text-2xl sm:text-3xl leading-normal'
                            : undefined
                        }
                      >
                        {opt}
                      </span>
                      {!hideTranslit && optTr && (
                        <span
                          dir="ltr"
                          className="text-xs font-bold text-[#0369A1] dark:text-sky-300 leading-snug"
                        >
                          {optTr}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {question.type === 'fill_blank' && (() => {
              const parts = question.sentence.split(/_+/);
              const beforeBlank = parts[0] ?? '';
              const afterBlank = parts[1] ?? '';
              const selectedTr = selectedOption
                ? feedback
                  ? question.optionTranslits?.[selectedOption]
                  : cleanOptionTranslitHint(question.optionTranslits?.[selectedOption])
                : null;
              const slotTone = feedback
                ? feedback.isCorrect
                  ? 'border-[#4AA802] dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-[#2E7D00] dark:text-emerald-300'
                  : 'border-rose-500 dark:border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                : selectedOption
                  ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500';

              return (
                <div className="space-y-6">
                  {/* Duolingo-style Character Avatar + Speech Bubble */}
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div
                      aria-hidden="true"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-emerald-50 to-sky-50 dark:from-emerald-950/70 dark:to-sky-950/70 border-2 border-b-4 border-sky-200 dark:border-sky-800 flex items-center justify-center text-4xl sm:text-5xl shrink-0 shadow-xs select-none"
                    >
                      {question.avatar ?? '🦉'}
                    </div>

                    <div
                      data-testid="fill-blank-bubble"
                      className="relative flex-1 bg-white dark:bg-slate-900 border-2 border-b-4 border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-xs"
                    >
                      {/* Speech bubble pointer */}
                      <div
                        aria-hidden="true"
                        className="absolute -left-2.5 top-6 w-4 h-4 bg-white dark:bg-slate-900 border-l-2 border-b-2 border-slate-200 dark:border-slate-700 rotate-45"
                      />

                      <div
                        dir="rtl"
                        className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-[2.1] flex flex-wrap items-baseline gap-x-2.5 gap-y-2"
                      >
                        {beforeBlank.trim() && <span>{beforeBlank.trim()}</span>}
                        <span
                          data-testid="fill-blank-slot"
                          className={`inline-flex flex-col items-center justify-center align-middle min-w-[92px] sm:min-w-[108px] px-3 py-1 rounded-xl border-b-4 transition-all ${slotTone}`}
                        >
                          <span className="font-arabic text-2xl sm:text-3xl leading-snug">
                            {selectedOption ?? '\u00A0'}
                          </span>
                          {!hideTranslit && selectedTr && (
                            <span
                              dir="ltr"
                              className="font-sans text-[11px] font-extrabold leading-tight opacity-90"
                            >
                              {selectedTr}
                            </span>
                          )}
                        </span>
                        {afterBlank.trim() && <span>{afterBlank.trim()}</span>}
                      </div>

                      <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300 leading-snug">
                          💡 {question.hintMl}
                        </p>
                        {feedback?.isCorrect && (
                          <button
                            type="button"
                            aria-label="പൂർണ്ണ വാക്യം വീണ്ടും കേൾക്കുക"
                            onClick={() =>
                              speakArabic(
                                buildFilledSentence(question.sentence, question.answer),
                                soundEnabled,
                                1.0,
                                'lesson-filled'
                              )
                            }
                            className="btn-3d w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 border-b-2 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3 Shuffled Arabic Choice Buttons */}
                  <div
                    data-testid="fill-blank-options"
                    className="grid grid-cols-3 gap-3"
                  >
                    {shuffledOptions.map((opt) => {
                      const isSelected = selectedOption === opt;
                      const optTr = feedback
                        ? question.optionTranslits?.[opt]
                        : cleanOptionTranslitHint(question.optionTranslits?.[opt]);
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isSelected}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            speakArabic(opt, soundEnabled, 1.0, 'lesson-option');
                            setSelectedOption(opt);
                          }}
                          className={`btn-3d w-full py-4 px-2.5 rounded-2xl border-2 border-b-4 font-bold flex flex-col items-center justify-center gap-1 transition ${
                            isSelected
                              ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="font-arabic text-2xl sm:text-3xl leading-normal">
                            {opt}
                          </span>
                          {!hideTranslit && optTr && (
                            <span
                              dir="ltr"
                              className="text-xs font-bold text-[#0369A1] dark:text-sky-300 leading-snug"
                            >
                              {optTr}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {question.type === 'wordbank' && (
              <div className="space-y-6">
                <div
                  dir={question.isArabicWords ? 'rtl' : 'ltr'}
                  data-testid="wordbank-tray"
                  className="min-h-[82px] p-3.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex flex-wrap gap-2.5 items-center"
                >
                  {wordBankSelected.length === 0 ? (
                    <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-semibold mx-auto">
                      താഴെ കാണുന്ന വാക്കുകളിൽ തൊട്ട് വാക്യം നിർമ്മിക്കുക
                    </span>
                  ) : (
                    wordBankSelected.map((chip, i) => {
                      const chipTr = feedback
                        ? question.wordTranslits?.[chip.text]
                        : cleanOptionTranslitHint(question.wordTranslits?.[chip.text]);
                      return (
                        <button
                          key={`${chip.idx}-${i}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-label={`${chip.text} നീക്കം ചെയ്യുക`}
                          title="നീക്കം ചെയ്യാൻ തൊടുക"
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            setWordBankSelected((prev) => prev.filter((_, idx) => idx !== i));
                          }}
                          className="btn-3d group relative px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border-2 border-b-4 border-[#0284C7] dark:border-sky-400 hover:border-rose-400 hover:bg-rose-50/40 dark:hover:bg-rose-950/40 text-slate-900 dark:text-slate-100 font-bold flex flex-col items-center transition"
                        >
                          <span
                            className={
                              question.isArabicWords
                                ? 'font-arabic text-2xl leading-snug'
                                : 'text-sm sm:text-base'
                            }
                          >
                            {chip.text}
                          </span>
                          {!hideTranslit && chipTr && (
                            <span dir="ltr" className="text-[11px] font-bold text-[#0369A1] dark:text-sky-300">
                              {chipTr}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
                {wordBankSelected.length > 0 && !feedback && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold text-center -mt-3">
                    വാക്ക് മാറ്റാൻ മുകളിലുള്ള ബോക്സിൽ തൊടുക
                  </p>
                )}

                <div
                  dir={question.isArabicWords ? 'rtl' : 'ltr'}
                  className="flex flex-wrap justify-center gap-2.5"
                >
                  {shuffledWordBank.map((chip) => {
                    const isUsed = wordBankSelected.some((w) => w.idx === chip.idx);
                    const chipTr = feedback
                      ? question.wordTranslits?.[chip.text]
                      : cleanOptionTranslitHint(question.wordTranslits?.[chip.text]);
                    return (
                      <button
                        key={chip.idx}
                        type="button"
                        disabled={isUsed || Boolean(feedback)}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          if (question.isArabicWords) {
                            speakArabic(chip.text, soundEnabled, 1.0, 'lesson-word');
                          }
                          setWordBankSelected((prev) => [...prev, chip]);
                        }}
                        className={`btn-3d px-4 py-2.5 rounded-xl border-2 border-b-4 font-bold transition flex flex-col items-center ${
                          isUsed
                            ? 'bg-slate-200 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-transparent cursor-default'
                            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className={
                            question.isArabicWords
                              ? 'font-arabic text-2xl leading-snug'
                              : 'text-sm sm:text-base'
                          }
                        >
                          {chip.text}
                        </span>
                        {!hideTranslit && chipTr && (
                          <span
                            dir="ltr"
                            className={`text-[11px] font-bold ${
                              isUsed ? 'text-transparent' : 'text-[#0369A1] dark:text-sky-300'
                            }`}
                          >
                            {chipTr}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isPairs && (
              <div
                data-testid="pairs-grid"
                data-pairs-mode={question.type}
                className="grid grid-cols-2 gap-3.5 sm:gap-5"
              >
                <div data-testid="pairs-left-col" className="space-y-3">
                  {shuffledPairs.left.map((item, pos) => {
                    const isMatched = matchedPairIndices.includes(item.idx);
                    const isSelected = selectedLeft === item.idx;
                    const isWrong = wrongPairFlash?.left === item.idx;
                    const isAudioPair = question.type === 'audio_pairs';
                    const pairAudioPlaying =
                      audioState.sourceId === `lesson-pair-${item.idx}` &&
                      (audioState.status === 'playing' || audioState.status === 'loading');
                    const cardState = isMatched
                      ? 'matched'
                      : isWrong
                        ? 'wrong'
                        : isSelected
                          ? 'selected'
                          : 'idle';
                    return (
                      <button
                        key={`ar-${item.idx}`}
                        type="button"
                        disabled={isMatched}
                        aria-pressed={isSelected}
                        aria-label={
                          isAudioPair && !isMatched
                            ? `അറബി ശബ്ദം ${pos + 1} കേൾക്കുക`
                            : undefined
                        }
                        data-pair-side="left"
                        data-pair-idx={item.idx}
                        data-pair-state={cardState}
                        onClick={() => handlePairSelection('left', item.idx)}
                        className={`btn-3d w-full px-3 py-3 min-h-[76px] rounded-2xl border-b-4 font-bold transition flex flex-col items-center justify-center gap-0.5 ${
                          isMatched
                            ? 'bg-[#D7FFB8] dark:bg-emerald-950/60 border-2 border-[#58CC02] dark:border-emerald-500 text-[#3B8700] dark:text-emerald-300 opacity-75 cursor-default'
                            : isWrong
                              ? 'bg-[#FFDFE0] dark:bg-rose-950/60 border-2 border-[#FF4B4B] dark:border-rose-500 text-[#EA2B2B] dark:text-rose-300 animate-shake'
                              : isSelected
                                ? 'bg-[#DDF4FF] dark:bg-sky-950/70 border-2 border-[#1CB0F6] dark:border-sky-400 text-[#1899D6] dark:text-sky-200 shadow-xs'
                                : 'bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {isAudioPair && !isMatched ? (
                          <span className="inline-flex items-center gap-2">
                            <Volume2
                              className={`w-6 h-6 shrink-0 ${
                                pairAudioPlaying ? 'animate-pulse' : ''
                              }`}
                              aria-hidden="true"
                            />
                            <span className="text-sm sm:text-base font-extrabold">
                              ശബ്ദം {pos + 1}
                            </span>
                          </span>
                        ) : (
                          <>
                            <span className="font-arabic text-xl sm:text-2xl leading-snug">
                              {item.text}
                            </span>
                            {!hideTranslit && item.tr && (
                              <span
                                dir="ltr"
                                className={`text-[11px] font-bold ${
                                  isMatched
                                    ? 'text-[#3B8700] dark:text-emerald-300'
                                    : isWrong
                                      ? 'text-[#EA2B2B] dark:text-rose-300'
                                      : isSelected
                                        ? 'text-[#1899D6] dark:text-sky-300'
                                        : 'text-[#0369A1] dark:text-sky-300'
                                }`}
                              >
                                {item.tr}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div data-testid="pairs-right-col" className="space-y-3">
                  {shuffledPairs.right.map((item) => {
                    const isMatched = matchedPairIndices.includes(item.idx);
                    const isSelected = selectedRight === item.idx;
                    const isWrong = wrongPairFlash?.right === item.idx;
                    const cardState = isMatched
                      ? 'matched'
                      : isWrong
                        ? 'wrong'
                        : isSelected
                          ? 'selected'
                          : 'idle';
                    return (
                      <button
                        key={`ml-${item.idx}`}
                        type="button"
                        disabled={isMatched}
                        aria-pressed={isSelected}
                        data-pair-side="right"
                        data-pair-idx={item.idx}
                        data-pair-state={cardState}
                        onClick={() => handlePairSelection('right', item.idx)}
                        className={`btn-3d w-full p-4 min-h-[76px] rounded-2xl border-b-4 text-sm sm:text-base font-extrabold transition ${
                          isMatched
                            ? 'bg-[#D7FFB8] dark:bg-emerald-950/60 border-2 border-[#58CC02] dark:border-emerald-500 text-[#3B8700] dark:text-emerald-300 opacity-75 cursor-default'
                            : isWrong
                              ? 'bg-[#FFDFE0] dark:bg-rose-950/60 border-2 border-[#FF4B4B] dark:border-rose-500 text-[#EA2B2B] dark:text-rose-300 animate-shake'
                              : isSelected
                                ? 'bg-[#DDF4FF] dark:bg-sky-950/70 border-2 border-[#1CB0F6] dark:border-sky-400 text-[#1899D6] dark:text-sky-200 shadow-xs'
                                : 'bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {item.text}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(question.type === 'radio_tf' ||
              question.type === 'radio_select3' ||
              question.type === 'radio_mcq') && (() => {
              const isPlayingPodcast =
                audioState.sourceId === 'podcast-main' &&
                (audioState.status === 'playing' || audioState.status === 'loading');
              const isPausedPodcast =
                audioState.sourceId === 'podcast-main' && audioState.status === 'paused';
              const callerAvatar = question.callerAvatar ?? '🧕';
              const callerNameMl = question.callerNameMl ?? 'അതിഥി';
              const waveBars = [12, 20, 30, 18, 34, 24, 32, 16, 28, 34, 20, 26, 14, 22];

              const handlePlayPauseToggle = () => {
                playTone('tap', soundEnabled);
                if (isPlayingPodcast) {
                  pauseArabicAudio();
                } else if (isPausedPodcast) {
                  resumeArabicAudio(soundEnabled);
                } else {
                  speakArabic(question.arabic, soundEnabled, 1.0, 'podcast-main');
                }
              };

              const handleReplay = () => {
                playTone('tap', soundEnabled);
                speakArabic(question.arabic, soundEnabled, 1.0, 'podcast-main');
              };

              return (
                <div className="space-y-5" data-testid="podcast-studio">
                  {/* Shared Podcast Studio Header & Playback Bar */}
                  <div className="rounded-3xl border-2 border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-900/90 p-4 sm:p-5 shadow-sm">
                    <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200/80 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            isPlayingPodcast ? 'bg-rose-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                          ARABIC RADIO STUDIO · ഇദാഅത്തുൽ അറബിയ്യ
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-[#0369A1] dark:text-sky-300">
                        {isPlayingPodcast ? 'ഓൺ എയർ' : isPausedPodcast ? 'താൽക്കാലികമായി നിർത്തി' : 'കേൾക്കൂ'}
                      </span>
                    </div>

                    {/* Studio Desk + Radio Host + Caller Speech Bubble */}
                    <div className="flex items-end justify-between gap-3 sm:gap-5 mb-4">
                      {/* Illustrated Arabic Radio Host at Studio Desk */}
                      <div className="flex flex-col items-center shrink-0">
                        <div className="relative flex items-end justify-center px-3 pt-1">
                          <span className="text-4xl sm:text-5xl leading-none" aria-hidden="true">
                            👳‍♂️
                          </span>
                          <span
                            className="text-2xl sm:text-3xl -ml-1.5 mb-0.5"
                            aria-hidden="true"
                          >
                            🎙️
                          </span>
                        </div>
                        <div className="w-28 sm:w-32 h-5 rounded-xl bg-slate-800 border-b-4 border-slate-950 flex items-center justify-center shadow-xs">
                          <span className="text-[9px] font-extrabold tracking-widest text-sky-300 uppercase">
                            ON AIR
                          </span>
                        </div>
                      </div>

                      {/* Caller / Guest Speech Bubble with Animated Sound Dots */}
                      <div className="flex-1 rounded-2xl rounded-bl-sm bg-sky-50 dark:bg-sky-950/50 border-2 border-sky-200 dark:border-sky-800/80 px-3.5 py-3 flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-900 border-2 border-sky-200 dark:border-sky-800 flex items-center justify-center text-2xl shrink-0">
                          <span aria-hidden="true">{callerAvatar}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                            {callerNameMl} · കോളർ
                          </div>
                          <div
                            className="mt-1.5 flex items-center gap-1.5"
                            aria-label={isPlayingPodcast ? 'ഓഡിയോ പ്ലേ ചെയ്യുന്നു' : 'ഓഡിയോ തയ്യാറാണ്'}
                          >
                            {[0, 1, 2, 3].map((dotIdx) => (
                              <span
                                key={dotIdx}
                                style={{ animationDelay: `${dotIdx * 130}ms` }}
                                className={`w-2 h-2 rounded-full transition-colors ${
                                  isPlayingPodcast
                                    ? 'bg-[#1899D6] animate-bounce'
                                    : isPausedPodcast
                                      ? 'bg-amber-400'
                                      : 'bg-sky-300 dark:bg-sky-700'
                                }`}
                              />
                            ))}
                            <span className="ml-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              {feedback ? 'ട്രാൻസ്ക്രിപ്റ്റ് ലഭ്യമാണ്' : 'ശ്രദ്ധിച്ച് കേൾക്കൂ'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Interactive Audio Waveform Playback Bar */}
                    <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 flex items-center gap-2 sm:gap-3">
                      <button
                        type="button"
                        onClick={handlePlayPauseToggle}
                        aria-label={isPlayingPodcast ? 'താൽക്കാലികമായി നിർത്തുക' : 'പ്ലേ ചെയ്യുക'}
                        className="btn-3d w-11 h-11 rounded-xl bg-[#1CB0F6] hover:bg-[#1899D6] border-b-4 border-[#1177A8] text-white flex items-center justify-center shrink-0"
                      >
                        {audioState.sourceId === 'podcast-main' && audioState.status === 'loading' ? (
                          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                        ) : isPlayingPodcast ? (
                          <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
                        ) : (
                          <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleReplay}
                        aria-label="വീണ്ടും കേൾക്കുക"
                        title="വീണ്ടും കേൾക്കുക"
                        className="btn-3d w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-b-2 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                      </button>

                      {/* Interactive Equalizer Waveform */}
                      <button
                        type="button"
                        onClick={handlePlayPauseToggle}
                        aria-label="ഓഡിയോ വേവ്ഫോം"
                        className="flex-1 h-10 px-2 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-sky-50/70 dark:hover:bg-sky-950/50 flex items-center justify-center gap-1 transition overflow-hidden"
                      >
                        <Volume2 className="w-4 h-4 text-[#1899D6] dark:text-sky-400 shrink-0 mr-1" aria-hidden="true" />
                        {waveBars.map((barHeight, idx) => (
                          <span
                            key={idx}
                            style={{
                              height: `${barHeight}px`,
                              animationDelay: `${idx * 75}ms`,
                            }}
                            className={`w-1 sm:w-1.5 rounded-full transition-all duration-200 ${
                              isPlayingPodcast
                                ? 'bg-[#1CB0F6] animate-pulse'
                                : isPausedPodcast
                                  ? 'bg-amber-400'
                                  : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                          />
                        ))}
                      </button>

                      {/* CC / Transcript Reveal Button (Locked until Check) */}
                      <button
                        type="button"
                        disabled={!feedback}
                        onClick={() => {
                          if (!feedback) return;
                          playTone('tap', soundEnabled);
                          setPodcastTranscriptOpen((prev) => !prev);
                        }}
                        aria-pressed={Boolean(feedback && podcastTranscriptOpen)}
                        title={feedback ? 'ട്രാൻസ്ക്രിപ്റ്റ് കാണുക/മറയ്ക്കുക' : 'പരിശോധിച്ച ശേഷം മാത്രം തുറക്കും'}
                        className={`btn-3d px-3 h-10 rounded-xl border-2 border-b-4 text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition ${
                          !feedback
                            ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                            : podcastTranscriptOpen
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 dark:border-emerald-600 text-emerald-800 dark:text-emerald-300'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {!feedback && <Lock className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>CC</span>
                      </button>
                    </div>

                    {/* Post-Check Vocalized Arabic Transcript + Malayalam Translation */}
                    {feedback && podcastTranscriptOpen && (
                      <div
                        data-testid="podcast-transcript"
                        className="mt-3.5 rounded-2xl border-2 border-amber-200 dark:border-amber-800/70 bg-amber-50/90 dark:bg-amber-950/40 p-4 text-center space-y-1.5 animate-pop"
                      >
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                          ട്രാൻസ്ക്രിപ്റ്റ് · TRANSCRIPT
                        </div>
                        <p
                          dir="rtl"
                          className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-loose"
                        >
                          {question.transcriptAr}
                        </p>
                        {!hideTranslit && question.translit && (
                          <p className="text-xs font-bold text-amber-800 dark:text-amber-300">
                            {question.translit}
                          </p>
                        )}
                        <p className="text-sm font-extrabold text-slate-700 dark:text-slate-200 pt-1">
                          {question.transcriptMl}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Format 1: Podcast True / False (radio_tf) */}
                  {question.type === 'radio_tf' && (
                    <div className="space-y-4">
                      <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5 text-center">
                        <p className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 leading-relaxed">
                          {question.statementMl}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-4" data-testid="radio-tf-options">
                        {[
                          { val: 'true', icon: '✔️', label: 'ശരി', sub: 'True' },
                          { val: 'false', icon: '✖️', label: 'തെറ്റ്', sub: 'False' },
                        ].map((item) => {
                          const isSelected = selectedOption === item.val;
                          const isCorrectOption = String(question.answer) === item.val;
                          let styleClass =
                            'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                          if (feedback) {
                            if (isCorrectOption) {
                              styleClass = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200';
                            } else if (isSelected) {
                              styleClass = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200';
                            }
                          } else if (isSelected) {
                            styleClass = 'border-[#1899D6] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200';
                          }
                          return (
                            <button
                              key={item.val}
                              type="button"
                              disabled={Boolean(feedback)}
                              aria-pressed={isSelected}
                              onClick={() => {
                                playTone('tap', soundEnabled);
                                setSelectedOption(item.val);
                              }}
                              className={`btn-3d aspect-[5/4] sm:aspect-[4/3] max-h-36 w-full rounded-3xl border-2 border-b-4 flex flex-col items-center justify-center gap-1.5 font-extrabold transition ${styleClass}`}
                            >
                              <span className="text-3xl sm:text-4xl leading-none" aria-hidden="true">
                                {item.icon}
                              </span>
                              <span className="text-lg sm:text-xl">{item.label}</span>
                              <span className="text-xs font-bold opacity-70">{item.sub}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Format 2: Podcast Select 3 Words You Hear (radio_select3) */}
                  {question.type === 'radio_select3' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400">
                          5 വാക്കുകളിൽ നിന്ന് 3 എണ്ണം തൊടുക
                        </span>
                        <span
                          data-testid="radio-select3-counter"
                          className={`text-xs sm:text-sm font-extrabold tabular-nums ${
                            podcastSelectedWords.length === 3
                              ? 'text-[#1899D6] dark:text-sky-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          തിരഞ്ഞെടുത്തവ: {podcastSelectedWords.length} / 3
                        </span>
                      </div>

                      <div
                        dir="rtl"
                        data-testid="radio-select3-chips"
                        className="flex flex-wrap justify-center gap-3"
                      >
                        {shuffledPodcastWords.map((word) => {
                          const isPicked = podcastSelectedWords.includes(word);
                          const isSpokenAnswer = question.answers.some(
                            (ans) => normalizeWordBankText(ans) === normalizeWordBankText(word)
                          );
                          let chipStyle =
                            'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                          if (feedback) {
                            if (isSpokenAnswer) {
                              chipStyle = 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200';
                            } else if (isPicked) {
                              chipStyle = 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                            } else {
                              chipStyle = 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600';
                            }
                          } else if (isPicked) {
                            chipStyle = 'bg-[#1899D6] border-[#1177A8] text-white';
                          }

                          return (
                            <button
                              key={word}
                              type="button"
                              disabled={Boolean(feedback)}
                              aria-pressed={isPicked}
                              onClick={() => {
                                playTone('tap', soundEnabled);
                                setPodcastSelectedWords((prev) => {
                                  if (prev.includes(word)) {
                                    return prev.filter((w) => w !== word);
                                  }
                                  if (prev.length >= 3) {
                                    return prev;
                                  }
                                  return [...prev, word];
                                });
                              }}
                              className={`btn-3d px-5 py-3 rounded-2xl border-2 border-b-4 font-arabic text-2xl sm:text-3xl font-bold flex items-center gap-2 transition ${chipStyle}`}
                            >
                              <span>{word}</span>
                              {feedback && isSpokenAnswer && (
                                <span className="text-sm font-sans font-extrabold" aria-hidden="true">
                                  ✓
                                </span>
                              )}
                              {feedback && isPicked && !isSpokenAnswer && (
                                <span className="text-sm font-sans font-extrabold" aria-hidden="true">
                                  ✕
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Format 3: Podcast Multiple Choice (radio_mcq) — 3 vertically stacked Malayalam choices */}
                  {question.type === 'radio_mcq' && (
                    <div className="space-y-3" data-testid="radio-mcq-options">
                      {shuffledOptions.map((opt, idx) => {
                        const isSelected = selectedOption === opt;
                        const isCorrectOpt = opt === question.answer;
                        let optStyle =
                          'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                        if (feedback) {
                          if (isCorrectOpt) {
                            optStyle = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200';
                          } else if (isSelected) {
                            optStyle = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200';
                          }
                        } else if (isSelected) {
                          optStyle = 'border-[#1899D6] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200';
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={Boolean(feedback)}
                            aria-pressed={isSelected}
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              setSelectedOption(opt);
                            }}
                            className={`btn-3d w-full p-4 rounded-2xl border-2 border-b-4 text-left font-bold text-sm sm:text-base flex items-center gap-3 transition ${optStyle}`}
                          >
                            <span
                              className={`w-7 h-7 rounded-lg border-2 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${
                                feedback
                                  ? isCorrectOpt
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : isSelected
                                      ? 'border-rose-600 bg-rose-600 text-white'
                                      : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
                                  : isSelected
                                    ? 'border-[#1899D6] bg-[#1899D6] text-white'
                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {feedback ? (isCorrectOpt ? '✓' : isSelected ? '✕' : idx + 1) : idx + 1}
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })()}

            {question.type === 'dictation' && (() => {
              const normalBusy = audioState.sourceId === 'dictation-normal';
              const normalLoading = normalBusy && audioState.status === 'loading';
              const normalPlaying = normalBusy && audioState.status === 'playing';
              const slowBusy = audioState.sourceId === 'dictation-slow';
              const slowLoading = slowBusy && audioState.status === 'loading';
              const slowPlaying = slowBusy && audioState.status === 'playing';

              const inputTone = feedback
                ? feedback.isCorrect
                  ? 'border-[#4AA802] dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-200'
                  : 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/50 text-rose-950 dark:text-rose-200'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:border-[#0284C7] dark:focus:border-sky-400 focus:ring-4 focus:ring-sky-100 dark:focus:ring-sky-900/50';

              return (
                <div className="space-y-5" data-testid="dictation-exercise">
                  {/* Audio-Only Character Avatar + Dual-Button Audio Capsule */}
                  <div className="flex items-center gap-3 sm:gap-4">
                    <div
                      aria-hidden="true"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-sky-950/70 dark:to-emerald-950/70 border-2 border-b-4 border-sky-200 dark:border-sky-800 flex items-center justify-center text-4xl sm:text-5xl shrink-0 shadow-xs select-none"
                    >
                      {question.avatar ?? '🧕'}
                    </div>

                    <div className="relative flex-1 rounded-2xl border-2 border-b-4 border-sky-200 dark:border-sky-800/80 bg-sky-50/60 dark:bg-sky-950/40 p-3.5 sm:p-4">
                      <div
                        aria-hidden="true"
                        className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 bg-sky-50 dark:bg-slate-900 border-l-2 border-b-2 border-sky-200 dark:border-sky-800/80 rotate-45"
                      />
                      <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          aria-label="സാധാരണ വേഗത്തിൽ കേൾക്കുക"
                          data-testid="dictation-play-normal"
                          data-audio-state={normalBusy ? audioState.status : 'idle'}
                          onClick={() =>
                            speakArabic(question.arabic, soundEnabled, 1.0, 'dictation-normal')
                          }
                          className={`btn-3d h-11 sm:h-12 px-3.5 sm:px-5 rounded-2xl bg-[#0284C7] hover:bg-[#0369A1] border-b-4 border-[#075985] text-white font-extrabold text-sm flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition ${
                            normalBusy ? 'ring-4 ring-sky-300/70' : ''
                          } ${normalPlaying ? 'animate-pulse' : ''}`}
                        >
                          {normalLoading ? (
                            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Volume2 className="w-5 h-5" aria-hidden="true" />
                          )}
                          <span>കേൾക്കുക</span>
                        </button>

                        <button
                          type="button"
                          aria-label="പതുക്കെ കേൾക്കുക (0.65x)"
                          title="പതുക്കെ കേൾക്കുക (0.65x)"
                          data-testid="dictation-play-slow"
                          data-audio-state={slowBusy ? audioState.status : 'idle'}
                          onClick={() =>
                            speakArabic(question.arabic, soundEnabled, 0.65, 'dictation-slow')
                          }
                          className={`btn-3d h-11 sm:h-12 px-3 sm:px-4 rounded-2xl border-2 border-b-4 font-extrabold text-sm flex items-center gap-1.5 whitespace-nowrap transition ${
                            slowBusy
                              ? 'bg-sky-100 dark:bg-sky-950/70 border-[#0284C7] dark:border-sky-400 text-[#0369A1] dark:text-sky-300 ring-4 ring-sky-200 dark:ring-sky-900'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                          } ${slowPlaying ? 'animate-pulse' : ''}`}
                        >
                          {slowLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <Turtle className="w-5 h-5" aria-hidden="true" />
                          )}
                          <span className="font-latin tabular-nums">0.65x</span>
                        </button>
                      </div>
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-2">
                        ശ്രദ്ധിച്ച് കേട്ട് അറബിയിൽ ടൈപ്പ് ചെയ്യുക · ഹറകത്ത് നിർബന്ധമില്ല
                      </p>
                    </div>
                  </div>

                  {/* Large RTL Arabic Text Input Box */}
                  <div className="relative">
                    <label htmlFor="dictation-input" className="sr-only">
                      കേട്ട അറബി വാക്ക് ടൈപ്പ് ചെയ്യുക
                    </label>
                    <input
                      ref={dictationInputRef}
                      id="dictation-input"
                      data-testid="dictation-input"
                      type="text"
                      dir="rtl"
                      lang="ar"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      disabled={Boolean(feedback)}
                      value={dictationInput}
                      onChange={(e) => setDictationInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && canCheck) {
                          e.preventDefault();
                          handleCheck();
                        }
                      }}
                      placeholder={'കേട്ട അറബി വാക്ക് ഇവിടെ ടൈപ്പ് ചെയ്യുക...\u200E'}
                      className={`w-full rounded-2xl border-2 border-b-4 px-5 py-4 pl-12 font-arabic text-2xl sm:text-3xl font-bold placeholder:font-sans placeholder:text-sm sm:placeholder:text-base placeholder:font-semibold placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none transition ${inputTone}`}
                    />
                    {dictationInput.length > 0 && !feedback && (
                      <button
                        type="button"
                        aria-label="ടൈപ്പ് ചെയ്തത് മായ്ക്കുക"
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          setDictationInput('');
                          dictationInputRef.current?.focus();
                        }}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* Post-Check Vocalized Arabic + Malayalam Meaning Reveal */}
                  {feedback && (
                    <div
                      data-testid="dictation-reveal"
                      className={`rounded-2xl border-2 p-4 sm:p-5 animate-pop space-y-2.5 ${
                        feedback.isCorrect
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700'
                          : 'bg-amber-50/95 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/5 dark:border-white/10">
                        <div
                          className={`text-xs font-extrabold ${
                            feedback.isCorrect ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-900 dark:text-amber-300'
                          }`}
                        >
                          {feedback.isCorrect
                            ? '✓ പൂർണ്ണ ഹറകത്തോടുകൂടിയ അറബി രൂപം'
                            : '✕ ശരിയായ അറബി രൂപവും അർത്ഥവും'}
                        </div>

                        <button
                          type="button"
                          aria-label="ശരിയായ ഉച്ചാരണം വീണ്ടും കേൾക്കുക"
                          onClick={() =>
                            speakArabic(question.arabic, soundEnabled, 1.0, 'dictation-normal')
                          }
                          className="btn-3d w-9 h-9 rounded-xl bg-white dark:bg-slate-800 border-2 border-b-4 border-slate-200 dark:border-slate-700 text-[#0284C7] dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-slate-700 flex items-center justify-center shrink-0"
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="text-center space-y-1 pt-0.5">
                        <div
                          dir="rtl"
                          className="font-arabic text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-100 leading-relaxed"
                        >
                          {question.arabic}
                        </div>
                        {!hideTranslit && question.translit && (
                          <p className="text-xs sm:text-sm font-bold text-[#0369A1] dark:text-sky-300">
                            {question.translit}
                          </p>
                        )}
                        <p className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-200 pt-0.5">
                          {question.meaningMl}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Built-in Mini Arabic Quick-Key Helper */}
                  {!feedback && (
                    <div
                      data-testid="arabic-quick-keys"
                      className="rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 overflow-hidden"
                    >
                      <button
                        type="button"
                        data-testid="toggle-quick-keys-btn"
                        aria-expanded={quickKeysOpen}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          setQuickKeysOpen((open) => !open);
                        }}
                        className="w-full px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 text-left text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Keyboard className="w-4 h-4 text-[#0284C7] dark:text-sky-400 shrink-0" aria-hidden="true" />
                          <span className="truncate">
                            അറബി ക്വിക്ക് കീബോർഡ്{' '}
                            <span className="hidden sm:inline font-semibold text-slate-500 dark:text-slate-400">
                              (Arabic Quick Keys)
                            </span>
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                          <span>{quickKeysOpen ? 'മറയ്ക്കുക' : 'തുറക്കുക'}</span>
                          {quickKeysOpen ? (
                            <ChevronUp className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>

                      {quickKeysOpen && (
                        <div className="px-3 pb-3 pt-1.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                          <div
                            dir="rtl"
                            className="flex flex-wrap justify-center gap-1.5"
                          >
                            {ARABIC_QUICK_KEYS.map((ch) => (
                              <button
                                key={ch}
                                type="button"
                                data-ar-key={ch}
                                aria-label={`അറബി അക്ഷരം ${ch}`}
                                onClick={() => insertDictationText(ch)}
                                className="btn-3d min-w-[38px] sm:min-w-[42px] h-10 sm:h-11 px-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 border border-b-[3px] border-slate-300 dark:border-slate-700 hover:border-[#0284C7] dark:hover:border-sky-400 font-arabic text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 flex items-center justify-center transition"
                              >
                                {ch}
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              data-testid="arabic-key-space"
                              aria-label="സ്പേസ് (Space)"
                              onClick={() => insertDictationText(' ')}
                              className="btn-3d flex-1 h-10 rounded-xl bg-white dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 border border-b-[3px] border-slate-300 dark:border-slate-700 hover:border-[#0284C7] dark:hover:border-sky-400 text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition"
                            >
                              <span>␣</span>
                              <span>സ്പേസ് (Space)</span>
                            </button>
                            <button
                              type="button"
                              data-testid="arabic-key-backspace"
                              aria-label="മായ്ക്കുക (Backspace)"
                              onClick={handleDictationBackspace}
                              className="btn-3d px-4 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-950 border border-b-[3px] border-rose-200 dark:border-rose-800 text-xs font-extrabold text-rose-700 dark:text-rose-300 flex items-center justify-center gap-1.5 transition"
                            >
                              <Delete className="w-4 h-4" aria-hidden="true" />
                              <span>മായ്ക്കുക</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Duolingo Speaking Exercise ("Read Aloud") — Exclusive Units 20-35 */}
            {question.type === 'speak' && (() => {
              const avatarEmoji = question.avatar ?? '🧕';
              const normalBusy = audioState.sourceId === 'speak-normal';
              const normalLoading = normalBusy && audioState.status === 'loading';
              const normalPlaying = normalBusy && audioState.status === 'playing';
              const slowBusy = audioState.sourceId === 'speak-slow';
              const slowLoading = slowBusy && audioState.status === 'loading';
              const slowPlaying = slowBusy && audioState.status === 'playing';
              const targetWords = speechEval?.wordStatuses ??
                question.arabic
                  .trim()
                  .split(/\s+/)
                  .map((w) => ({ word: w, matched: Boolean(feedback?.isCorrect) }));
              const isUnavailable = speechStatus === 'unsupported' || speechStatus === 'denied';

              return (
                <div data-testid="speak-exercise" className="space-y-6">
                  {/* Character Avatar + Speech Bubble with Vocalized Arabic, Translit, Meaning & Speaker */}
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div
                      aria-hidden="true"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-sky-950/70 dark:to-emerald-950/70 border-2 border-b-4 border-sky-200 dark:border-sky-800 flex items-center justify-center text-4xl sm:text-5xl shrink-0 shadow-xs select-none"
                    >
                      {avatarEmoji}
                    </div>

                    <div className="relative flex-1 rounded-2xl border-2 border-b-4 border-sky-200 dark:border-sky-800/80 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-2.5">
                      <div
                        aria-hidden="true"
                        className="absolute -left-2.5 top-6 w-4 h-4 bg-white dark:bg-slate-900 border-l-2 border-b-2 border-sky-200 dark:border-sky-800/80 rotate-45"
                      />

                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid="speak-play-normal"
                            aria-label="അറബി ഉച്ചാരണം കേൾക്കുക"
                            onClick={() => {
                              stopSpeechRecognition();
                              speakArabic(question.arabic, soundEnabled, 1.0, 'speak-normal');
                            }}
                            className={`btn-3d w-11 h-11 rounded-2xl bg-[#1CB0F6] hover:bg-[#1899D6] border-b-4 border-[#1177A8] text-white flex items-center justify-center transition ${
                              normalPlaying ? 'ring-4 ring-sky-200 animate-pulse' : ''
                            }`}
                          >
                            {normalLoading ? (
                              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-5 h-5" aria-hidden="true" />
                            )}
                          </button>

                          <button
                            type="button"
                            data-testid="speak-play-slow"
                            aria-label="പതുക്കെ കേൾക്കുക (0.65x)"
                            title="പതുക്കെ കേൾക്കുക (0.65x)"
                            onClick={() => {
                              stopSpeechRecognition();
                              speakArabic(question.arabic, soundEnabled, 0.65, 'speak-slow');
                            }}
                            className={`btn-3d w-10 h-11 rounded-2xl border-2 border-b-4 flex items-center justify-center transition ${
                              slowBusy
                                ? 'bg-sky-100 dark:bg-sky-950/70 border-[#0284C7] dark:border-sky-400 text-[#0369A1] dark:text-sky-300'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                            } ${slowPlaying ? 'animate-pulse' : ''}`}
                          >
                            {slowLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Turtle className="w-5 h-5" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        <div
                          dir="rtl"
                          lang="ar"
                          data-testid="speak-target-arabic"
                          className="flex-1 text-right font-arabic text-2xl sm:text-3xl font-bold leading-relaxed flex flex-wrap justify-start gap-x-2 gap-y-1"
                        >
                          {targetWords.map((item, idx) => (
                            <span
                              key={`${item.word}-${idx}`}
                              className={`transition-colors duration-200 ${
                                item.matched ? 'text-[#357A00] dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {item.word}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-0.5 text-left">
                        {!hideTranslit && question.translit && (
                          <p
                            data-translit="true"
                            className="text-xs sm:text-sm font-bold text-[#0369A1] dark:text-sky-300"
                          >
                            {question.translit}
                          </p>
                        )}
                        <p className="text-xs sm:text-sm font-extrabold text-slate-700 dark:text-slate-200">
                          {question.meaningMl}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Large Sky-Blue Microphone Button with Pulsing Sound-Wave Animation */}
                  <div className="flex flex-col items-center gap-4 pt-1">
                    <div className="relative w-full sm:max-w-md flex items-center justify-center">
                      {isListening && (
                        <div
                          aria-hidden="true"
                          className="animate-mic-ring pointer-events-none absolute inset-0 rounded-2xl border-4 border-[#1CB0F6]"
                        />
                      )}
                      <button
                        type="button"
                        data-testid="speak-mic-btn"
                        disabled={Boolean(feedback) || isUnavailable}
                        aria-pressed={isListening}
                        onClick={handleToggleSpeakMic}
                        className={`btn-3d relative w-full min-h-[64px] px-6 py-4 rounded-2xl border-b-4 font-extrabold text-base sm:text-lg flex items-center justify-center gap-3 transition ${
                          isUnavailable
                            ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                            : isListening
                              ? 'bg-[#0284C7] border-[#0369A1] text-white shadow-lg ring-4 ring-sky-200 dark:ring-sky-900'
                              : 'bg-[#1CB0F6] hover:bg-[#0EA5E9] border-[#1177A8] text-white shadow-sm'
                        }`}
                      >
                        {isListening ? (
                          <>
                            <span
                              data-testid="speak-sound-wave"
                              className="inline-flex items-center gap-1 h-7"
                              aria-hidden="true"
                            >
                              {[0, 0.14, 0.28, 0.18, 0.08].map((delay, idx) => (
                                <span
                                  key={idx}
                                  style={{ animationDelay: `${delay}s` }}
                                  className="animate-sound-wave w-1.5 h-6 rounded-full bg-white"
                                />
                              ))}
                            </span>
                            <span className="whitespace-nowrap">കേൾക്കുന്നു... സംസാരിക്കൂ</span>
                          </>
                        ) : isUnavailable ? (
                          <>
                            <MicOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                            <span className="whitespace-nowrap">മൈക്രോഫോൺ ലഭ്യമല്ല</span>
                          </>
                        ) : (
                          <>
                            <Mic className="w-6 h-6 shrink-0" aria-hidden="true" />
                            <span className="whitespace-nowrap">
                              {speechStatus === 'retry' || speechStatus === 'no-speech'
                                ? '🎤 വീണ്ടും സംസാരിക്കുക'
                                : '🎤 സംസാരിക്കുക'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Live Recognized Arabic Words Display */}
                    {(isListening || spokenTranscript) && (
                      <div
                        data-testid="speak-live-transcript"
                        className={`w-full rounded-2xl border-2 p-4 text-center space-y-1.5 transition ${
                          feedback?.isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700'
                            : isListening
                              ? 'bg-sky-50/70 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800'
                              : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                          <span>നിങ്ങൾ പറഞ്ഞത് (Recognized Arabic)</span>
                          {speechEval && (
                            <span className="font-latin tabular-nums text-[#0369A1] dark:text-sky-300">
                              {speechEval.matchedCount} / {speechEval.totalWords} വാക്കുകൾ (
                              {Math.round(speechEval.ratio * 100)}%)
                            </span>
                          )}
                        </div>
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 min-h-[2.25rem]"
                        >
                          {spokenTranscript || '...'}
                        </div>
                      </div>
                    )}

                    {/* Retry / No-Speech Inline Nudge */}
                    {!feedback && (speechStatus === 'retry' || speechStatus === 'no-speech') && (
                      <div
                        role="status"
                        data-testid="speak-retry-notice"
                        className="w-full rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-4 py-3 text-center text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200"
                      >
                        {speechStatus === 'no-speech'
                          ? 'ശബ്ദം കേട്ടില്ല — മൈക്ക് അമർത്തി ഒരിക്കൽ കൂടി ഉറക്കെ വായിക്കൂ, അല്ലെങ്കിൽ താഴെ ഒഴിവാക്കാം.'
                          : 'കുറച്ചുകൂടി വ്യക്തമായി വീണ്ടും ശ്രമിക്കാം — അല്ലെങ്കിൽ താഴെ "ഇപ്പോൾ സംസാരിക്കാൻ കഴിയില്ല" അമർത്താം.'}
                      </div>
                    )}

                    {/* Friendly Fallback when SpeechRecognition is Unsupported or Mic Permission Denied */}
                    {!feedback && isUnavailable && (
                      <div
                        role="status"
                        data-testid="speak-fallback-notice"
                        className="w-full rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/50 p-4 text-left space-y-1.5"
                      >
                        <div className="text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-200">
                          {speechStatus === 'denied'
                            ? 'മൈക്രോഫോൺ അനുമതി ലഭിച്ചില്ല'
                            : 'ഈ ബ്രൗസറിൽ സ്പീച്ച് റെക്കഗ്നിഷൻ ലഭ്യമല്ല'}
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-amber-800 dark:text-amber-300 leading-relaxed">
                          മുകളിലെ 🔊 ബട്ടൺ അമർത്തി ഉച്ചാരണം കേട്ട് സ്വയം പരിശീലിക്കാം. തുടരാൻ താഴെയുള്ള
                          &ldquo;ഇപ്പോൾ സംസാരിക്കാൻ കഴിയില്ല&rdquo; ബട്ടൺ അമർത്തുക — ഹാർട്ട് നഷ്ടപ്പെടില്ല.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Exercise Type A — Audio-Only Roleplay Choice ("താരിഖിനോട് മറുപടി പറയുക / Respond to Tariq") */}
            {question.type === 'roleplay_choice' && (() => {
              const tariqNormalBusy = audioState.sourceId === 'roleplay-tariq';
              const tariqNormalLoading = tariqNormalBusy && audioState.status === 'loading';
              const tariqNormalPlaying = tariqNormalBusy && audioState.status === 'playing';
              const tariqSlowBusy = audioState.sourceId === 'roleplay-tariq-slow';
              const tariqSlowLoading = tariqSlowBusy && audioState.status === 'loading';
              const tariqSlowPlaying = tariqSlowBusy && audioState.status === 'playing';
              const isTariqSpeaking = tariqNormalPlaying || tariqSlowPlaying;
              const isMicUnavailable = speechStatus === 'unsupported' || speechStatus === 'denied';

              return (
                <div data-testid="roleplay-choice-exercise" className="space-y-5">
                  {/* Animated Tariq Avatar + Audio-Only Speaker Capsule (Transcript hidden until answered) */}
                  <div className="rounded-3xl border-2 border-b-4 border-indigo-200 dark:border-indigo-800/80 bg-gradient-to-br from-indigo-50/80 via-white to-sky-50/80 dark:from-indigo-950/50 dark:via-slate-900 dark:to-sky-950/40 p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-3.5 sm:gap-4">
                      <div className="relative shrink-0">
                        {isTariqSpeaking && (
                          <div
                            aria-hidden="true"
                            className="animate-mic-ring pointer-events-none absolute -inset-1.5 rounded-2xl border-4 border-indigo-400 dark:border-indigo-500"
                          />
                        )}
                        <div
                          aria-hidden="true"
                          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-indigo-100 to-sky-100 dark:from-indigo-900/80 dark:to-sky-900/80 border-2 border-b-4 border-indigo-300 dark:border-indigo-700 flex items-center justify-center text-4xl sm:text-5xl shadow-xs select-none transition-transform ${
                            isTariqSpeaking ? 'scale-105' : ''
                          }`}
                        >
                          👳‍♂️
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                            താരിഖ് (طَارِق) പറയുന്നു
                          </span>
                          {isTariqSpeaking && (
                            <span
                              className="inline-flex items-center gap-0.5 h-4"
                              aria-hidden="true"
                            >
                              {[0, 0.14, 0.28, 0.12].map((d, i) => (
                                <span
                                  key={i}
                                  style={{ animationDelay: `${d}s` }}
                                  className="animate-sound-wave w-1 h-3.5 rounded-full bg-indigo-500 dark:bg-indigo-400"
                                />
                              ))}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            data-testid="roleplay-play-normal"
                            aria-label="താരിഖ് പറയുന്നത് കേൾക്കുക"
                            onClick={() => {
                              stopSpeechRecognition();
                              speakArabic(question.tariqAr, soundEnabled, 1.0, 'roleplay-tariq');
                            }}
                            className={`btn-3d h-11 sm:h-12 px-4 sm:px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 border-b-4 border-indigo-800 text-white font-extrabold text-sm flex items-center gap-2 whitespace-nowrap transition ${
                              tariqNormalPlaying ? 'ring-4 ring-indigo-200 dark:ring-indigo-900' : ''
                            }`}
                          >
                            {tariqNormalLoading ? (
                              <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-5 h-5" aria-hidden="true" />
                            )}
                            <span>കേൾക്കുക</span>
                          </button>

                          <button
                            type="button"
                            data-testid="roleplay-play-slow"
                            aria-label="പതുക്കെ കേൾക്കുക (0.65x)"
                            title="പതുക്കെ കേൾക്കുക (0.65x)"
                            onClick={() => {
                              stopSpeechRecognition();
                              speakArabic(question.tariqAr, soundEnabled, 0.65, 'roleplay-tariq-slow');
                            }}
                            className={`btn-3d h-11 sm:h-12 px-3 sm:px-3.5 rounded-2xl border-2 border-b-4 font-extrabold text-sm flex items-center gap-1.5 whitespace-nowrap transition ${
                              tariqSlowBusy
                                ? 'bg-indigo-100 dark:bg-indigo-950/70 border-indigo-500 text-indigo-700 dark:text-indigo-300'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                            }`}
                          >
                            {tariqSlowLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Turtle className="w-5 h-5" aria-hidden="true" />
                            )}
                            <span className="font-latin tabular-nums">0.65x</span>
                          </button>
                        </div>

                        {!feedback && (
                          <p
                            data-testid="roleplay-hidden-hint"
                            className="text-xs font-bold text-slate-600 dark:text-slate-300"
                          >
                            🎧 ശ്രദ്ധിച്ച് കേൾക്കുക · മറുപടി നൽകിയ ശേഷം താരിഖിന്റെ വാക്കുകൾ കാണാം
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Revealed Tariq Transcript ONLY after answering */}
                    {feedback && (
                      <div
                        data-testid="roleplay-tariq-reveal"
                        className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-4 animate-pop space-y-1 text-right"
                      >
                        <div className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300 text-left">
                          ✓ താരിഖ് പറഞ്ഞത് (Revealed Transcript)
                        </div>
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-relaxed"
                        >
                          {question.tariqAr}
                        </div>
                        {!hideTranslit && question.tariqTr && (
                          <div dir="ltr" className="text-xs font-bold text-[#0369A1] dark:text-sky-300 text-left">
                            {question.tariqTr}
                          </div>
                        )}
                        <div dir="ltr" className="text-xs sm:text-sm font-extrabold text-slate-700 dark:text-slate-200 text-left">
                          {question.tariqMl}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Mode Switcher Bar: Voice Mode vs Quiet Tap-to-Select Mode */}
                  {!feedback && (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                        {roleplayQuietMode
                          ? '👆 അനുയോജ്യമായ മറുപടി തൊട്ട് തിരഞ്ഞെടുക്കുക'
                          : '🎤 ശരിയായ മറുപടി ഉറക്കെ പറയുക (അല്ലെങ്കിൽ താഴെ മോഡ് മാറ്റുക)'}
                      </span>
                      <button
                        type="button"
                        data-testid="roleplay-cant-speak-btn"
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          stopSpeechRecognition();
                          setRoleplayQuietMode((q) => !q);
                        }}
                        className="btn-3d px-3 py-1.5 rounded-xl border-2 border-b-[3px] border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold text-xs whitespace-nowrap transition"
                      >
                        {roleplayQuietMode
                          ? '🎤 സംസാരിച്ച് മറുപടി നൽകാം'
                          : "🔇 ഇപ്പോൾ സംസാരിക്കാൻ കഴിയില്ല (Can't speak now)"}
                      </button>
                    </div>
                  )}

                  {/* Voice Mode Mic Bar */}
                  {!feedback && !roleplayQuietMode && (
                    <div className="space-y-2.5">
                      <div className="relative w-full flex items-center justify-center">
                        {isListening && (
                          <div
                            aria-hidden="true"
                            className="animate-mic-ring pointer-events-none absolute inset-0 rounded-2xl border-4 border-[#1CB0F6]"
                          />
                        )}
                        <button
                          type="button"
                          data-testid="roleplay-mic-btn"
                          disabled={isMicUnavailable}
                          aria-pressed={isListening}
                          onClick={handleToggleRoleplayMic}
                          className={`btn-3d relative w-full min-h-[56px] px-5 py-3 rounded-2xl border-b-4 font-extrabold text-sm sm:text-base flex items-center justify-center gap-2.5 transition ${
                            isMicUnavailable
                              ? 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                              : isListening
                                ? 'bg-[#0284C7] border-[#0369A1] text-white shadow-md ring-4 ring-sky-200 dark:ring-sky-900'
                                : 'bg-[#1CB0F6] hover:bg-[#0EA5E9] border-[#1177A8] text-white'
                          }`}
                        >
                          {isListening ? (
                            <>
                              <span className="inline-flex items-center gap-1 h-6" aria-hidden="true">
                                {[0, 0.14, 0.28, 0.16].map((d, i) => (
                                  <span
                                    key={i}
                                    style={{ animationDelay: `${d}s` }}
                                    className="animate-sound-wave w-1.5 h-5 rounded-full bg-white"
                                  />
                                ))}
                              </span>
                              <span className="whitespace-nowrap">കേൾക്കുന്നു... മറുപടി പറയൂ</span>
                            </>
                          ) : isMicUnavailable ? (
                            <>
                              <MicOff className="w-5 h-5 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">മൈക്ക് ലഭ്യമല്ല · ടാപ്പ് മോഡ് ഉപയോഗിക്കൂ</span>
                            </>
                          ) : (
                            <>
                              <Mic className="w-5 h-5 shrink-0" aria-hidden="true" />
                              <span className="whitespace-nowrap">
                                {speechStatus === 'retry' || speechStatus === 'no-speech'
                                  ? '🎤 വീണ്ടും മറുപടി പറയുക'
                                  : '🎤 തിരഞ്ഞെടുത്ത മറുപടി സംസാരിക്കുക'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      {(isListening || spokenTranscript) && (
                        <div
                          data-testid="roleplay-live-transcript"
                          className="rounded-2xl border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 px-4 py-2.5 text-center"
                        >
                          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            നിങ്ങൾ പറഞ്ഞത് (Recognized Arabic)
                          </div>
                          <div dir="rtl" lang="ar" className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100">
                            {spokenTranscript || '...'}
                          </div>
                        </div>
                      )}

                      {(speechStatus === 'retry' || speechStatus === 'no-speech') && (
                        <div
                          role="status"
                          className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 px-3.5 py-2 text-center text-xs font-bold text-amber-900 dark:text-amber-200"
                        >
                          {speechStatus === 'no-speech'
                            ? 'ശബ്ദം കേട്ടില്ല — മൈക്ക് അമർത്തി വീണ്ടും പറയൂ, അല്ലെങ്കിൽ "ഇപ്പോൾ സംസാരിക്കാൻ കഴിയില്ല" തിരഞ്ഞെടുക്കൂ.'
                            : 'താഴെയുള്ള മറുപടികളിലൊന്ന് വ്യക്തമായി പറയൂ — അല്ലെങ്കിൽ ടാപ്പ് മോഡിലേക്ക് മാറാം.'}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2–3 Full-Sentence Vocalized Arabic Response Cards */}
                  <div data-testid="roleplay-options" className="space-y-3">
                    {shuffledRoleplayOptions.map((opt, idx) => {
                      const isSelected = selectedOption === opt.ar;
                      const isCorrectOpt = opt.ar === question.answer;
                      const showMlHint = Boolean(feedback) || Boolean(roleplayRevealedHints[idx]);

                      let cardStyle =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                      if (feedback) {
                        if (isCorrectOpt) {
                          cardStyle =
                            'border-[#4AA802] dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                        } else if (isSelected) {
                          cardStyle =
                            'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                        }
                      } else if (isSelected) {
                        cardStyle =
                          'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                      }

                      return (
                        <div
                          key={opt.ar}
                          className={`rounded-2xl border-2 border-b-4 transition ${cardStyle}`}
                        >
                          <button
                            type="button"
                            data-testid={`roleplay-option-${idx}`}
                            data-option-ar={opt.ar}
                            disabled={Boolean(feedback)}
                            aria-pressed={isSelected}
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              if (!roleplayQuietMode && !isMicUnavailable) {
                                // In Voice Mode, tapping a card selects it AND previews audio (user can still press CHECK or speak)
                                setSelectedOption(opt.ar);
                                speakArabic(opt.ar, soundEnabled, 1.0, `roleplay-opt-${idx}`);
                              } else {
                                setSelectedOption(opt.ar);
                                speakArabic(opt.ar, soundEnabled, 1.0, `roleplay-opt-${idx}`);
                              }
                            }}
                            className="w-full p-4 text-right flex items-center justify-between gap-3"
                          >
                            <span
                              aria-hidden="true"
                              className={`w-9 h-9 rounded-xl border-2 flex items-center justify-center shrink-0 ${
                                feedback
                                  ? isCorrectOpt
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : isSelected
                                      ? 'border-rose-600 bg-rose-600 text-white'
                                      : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400'
                                  : isSelected
                                    ? 'border-[#0284C7] bg-[#0284C7] text-white'
                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[#0284C7] dark:text-sky-400'
                              }`}
                            >
                              {feedback ? (
                                isCorrectOpt ? (
                                  <Check className="w-5 h-5 stroke-[3]" />
                                ) : isSelected ? (
                                  <X className="w-5 h-5 stroke-[3]" />
                                ) : (
                                  <Mic className="w-4 h-4" />
                                )
                              ) : roleplayQuietMode ? (
                                <span className="text-xs font-extrabold tabular-nums">{idx + 1}</span>
                              ) : (
                                <Mic className="w-4 h-4" />
                              )}
                            </span>

                            <div className="flex-1 min-w-0">
                              <div
                                dir="rtl"
                                lang="ar"
                                className="font-arabic text-2xl sm:text-[26px] font-bold leading-relaxed"
                              >
                                {opt.ar}
                              </div>
                              {showMlHint && (
                                <div dir="ltr" className="mt-1 space-y-0.5 text-left">
                                  {!hideTranslit && opt.tr && (
                                    <div className="text-xs font-bold text-[#0369A1] dark:text-sky-300">
                                      {opt.tr}
                                    </div>
                                  )}
                                  <div className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                                    {opt.ml}
                                  </div>
                                </div>
                              )}
                            </div>
                          </button>

                          {!feedback && (
                            <div className="px-4 pb-2.5 pt-0 flex items-center justify-end gap-2 border-t border-black/5 dark:border-white/5">
                              <button
                                type="button"
                                data-testid={`roleplay-hint-btn-${idx}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playTone('tap', soundEnabled);
                                  setRoleplayRevealedHints((prev) => ({
                                    ...prev,
                                    [idx]: !prev[idx],
                                  }));
                                }}
                                className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300 hover:underline py-1"
                              >
                                {showMlHint ? 'അർത്ഥം മറയ്ക്കുക' : '💡 അർത്ഥം കാണുക (Hint)'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Exercise Type B — Drum-Picker Grammar Cloze ("വിട്ടഭാഗം പൂരിപ്പിക്കുക / Fill in the Blanks") */}
            {question.type === 'drum_cloze' && (() => {
              const parts = question.sentence.split(/_+/);
              const beforeBlank = parts[0] ?? '';
              const afterBlank = parts[1] ?? '';
              const liveWord = selectedOption ?? shuffledDrumOptions[drumActiveIndex] ?? '';
              const liveTr = liveWord
                ? feedback
                  ? question.optionTranslits?.[liveWord]
                  : cleanOptionTranslitHint(question.optionTranslits?.[liveWord])
                : null;

              const slotTone = feedback
                ? feedback.isCorrect
                  ? 'border-[#4AA802] dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-[#2E7D00] dark:text-emerald-300'
                  : 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                : 'border-[#0284C7] dark:border-sky-400 bg-sky-50/90 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200';

              return (
                <div data-testid="drum-cloze-exercise" className="space-y-5">
                  {/* Character Avatar + Grammar Tip Speech Bubble */}
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div
                      aria-hidden="true"
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-amber-50 to-indigo-50 dark:from-amber-950/60 dark:to-indigo-950/60 border-2 border-b-4 border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-4xl sm:text-5xl shrink-0 shadow-xs select-none"
                    >
                      {question.avatar ?? '🧕'}
                    </div>

                    <div
                      data-testid="drum-cloze-tip"
                      className="relative flex-1 bg-indigo-50/80 dark:bg-indigo-950/50 border-2 border-b-4 border-indigo-200 dark:border-indigo-800 rounded-2xl px-4 py-3.5 shadow-xs"
                    >
                      <div
                        aria-hidden="true"
                        className="absolute -left-2.5 top-5 w-4 h-4 bg-indigo-50 dark:bg-indigo-950 border-l-2 border-b-2 border-indigo-200 dark:border-indigo-800 rotate-45"
                      />
                      <div className="text-[11px] font-extrabold text-indigo-700 dark:text-indigo-300">
                        💡 വ്യാകരണ സൂചന (Grammar Tip)
                      </div>
                      <p className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100 mt-1 leading-relaxed">
                        {question.grammarTipMl}
                      </p>
                    </div>
                  </div>

                  {/* Center Arabic Sentence Card with Live-Updating Underlined Blank */}
                  <div className="rounded-3xl border-2 border-b-4 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-3">
                    <div
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-[2.2] flex flex-wrap items-baseline justify-center gap-x-2.5 gap-y-2 text-center"
                    >
                      {beforeBlank.trim() && <span>{beforeBlank.trim()}</span>}
                      <span
                        data-testid="drum-cloze-slot"
                        className={`inline-flex flex-col items-center justify-center align-middle min-w-[104px] sm:min-w-[124px] px-3.5 py-1 rounded-xl border-b-4 transition-all ${slotTone}`}
                      >
                        <span className="font-arabic text-2xl sm:text-3xl leading-snug">
                          {liveWord || '______'}
                        </span>
                        {!hideTranslit && liveTr && (
                          <span dir="ltr" className="font-sans text-[11px] font-extrabold leading-tight opacity-90">
                            {liveTr}
                          </span>
                        )}
                      </span>
                      {afterBlank.trim() && <span>{afterBlank.trim()}</span>}
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                        {question.meaningMl}
                      </p>
                      {feedback && (
                        <button
                          type="button"
                          aria-label="പൂർണ്ണ വാക്യം കേൾക്കുക"
                          onClick={() =>
                            speakArabic(
                              buildFilledSentence(question.sentence, question.answer),
                              soundEnabled,
                              1.0,
                              'lesson-filled'
                            )
                          }
                          className="btn-3d w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 border-b-2 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0"
                        >
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Tactile Vertical Scroll-Wheel / Drum Picker */}
                  <div className="flex items-center justify-center gap-3">
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        data-testid="drum-cloze-prev"
                        aria-label="മുകളിലെ ഓപ്ഷൻ"
                        disabled={Boolean(feedback) || drumActiveIndex <= 0}
                        onClick={() => selectDrumOptionByIndex(drumActiveIndex - 1)}
                        className="btn-3d w-11 h-11 rounded-xl border-2 border-b-4 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 flex items-center justify-center"
                      >
                        <ChevronUp className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid="drum-cloze-next"
                        aria-label="താഴെയുള്ള ഓപ്ഷൻ"
                        disabled={Boolean(feedback) || drumActiveIndex >= shuffledDrumOptions.length - 1}
                        onClick={() => selectDrumOptionByIndex(drumActiveIndex + 1)}
                        className="btn-3d w-11 h-11 rounded-xl border-2 border-b-4 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-40 flex items-center justify-center"
                      >
                        <ChevronDown className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="relative flex-1 max-w-[300px] h-[180px] rounded-3xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900 overflow-hidden shadow-inner">
                      {/* Top & Bottom Depth Fade Masks */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-slate-50 via-slate-50/80 to-transparent dark:from-slate-900 dark:via-slate-900/80 z-20"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-slate-50 via-slate-50/80 to-transparent dark:from-slate-900 dark:via-slate-900/80 z-20"
                      />

                      {/* Center Rounded Highlight Window */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 h-[56px] rounded-2xl border-2 border-[#0284C7] dark:border-sky-400 bg-white/90 dark:bg-slate-800/90 shadow-xs z-10"
                      />

                      {/* Scrollable Snap Wheel */}
                      <div
                        ref={drumScrollRef}
                        data-testid="drum-cloze-wheel"
                        role="listbox"
                        aria-label="ശരിയായ അറബി വാക്ക് തിരഞ്ഞെടുക്കുക"
                        onScroll={(e) => {
                          if (feedback) return;
                          const el = e.currentTarget;
                          const idx = Math.max(
                            0,
                            Math.min(shuffledDrumOptions.length - 1, Math.round(el.scrollTop / 56))
                          );
                          if (idx !== drumActiveIndex) {
                            setDrumActiveIndex(idx);
                            const nextOpt = shuffledDrumOptions[idx];
                            if (nextOpt) setSelectedOption(nextOpt);
                          }
                        }}
                        className="drum-picker-scroll relative z-10 h-full overflow-y-auto"
                      >
                        <div className="h-[62px]" aria-hidden="true" />
                        {shuffledDrumOptions.map((opt, idx) => {
                          const isCentered = idx === drumActiveIndex;
                          const optTr = feedback
                            ? question.optionTranslits?.[opt]
                            : cleanOptionTranslitHint(question.optionTranslits?.[opt]);
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="option"
                              aria-selected={isCentered}
                              data-testid={`drum-option-${idx}`}
                              data-option-ar={opt}
                              disabled={Boolean(feedback)}
                              onClick={() => selectDrumOptionByIndex(idx)}
                              className={`snap-center w-full h-[56px] px-4 flex items-center justify-center gap-2 transition-all duration-150 ${
                                isCentered
                                  ? 'scale-105 opacity-100 text-[#0369A1] dark:text-sky-200 font-extrabold'
                                  : 'scale-90 opacity-45 text-slate-600 dark:text-slate-400 font-bold hover:opacity-75'
                              }`}
                            >
                              <span dir="rtl" lang="ar" className="font-arabic text-2xl sm:text-3xl leading-none">
                                {opt}
                              </span>
                              {!hideTranslit && optTr && isCentered && (
                                <span dir="ltr" className="text-[11px] font-bold text-[#0369A1] dark:text-sky-300">
                                  ({optTr})
                                </span>
                              )}
                            </button>
                          );
                        })}
                        <div className="h-[62px]" aria-hidden="true" />
                      </div>
                    </div>
                  </div>

                  <p className="text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                    ↕️ ചക്രം മുകളിലേക്കോ താഴേക്കോ ഉരുട്ടി (അല്ലെങ്കിൽ തൊട്ട്) ശരിയായ പദം തിരഞ്ഞെടുക്കുക
                  </p>
                </div>
              );
            })()}

            {/* Duolingo-style "Read and respond" (വായിച്ച് ഉത്തരം കണ്ടെത്തുക) Paragraph Comprehension */}
            {question.type === 'read_respond' && (() => {
              const normalBusy = audioState.sourceId === 'read-respond-normal';
              const normalLoading = normalBusy && audioState.status === 'loading';
              const normalPlaying = normalBusy && audioState.status === 'playing';
              const slowBusy = audioState.sourceId === 'read-respond-slow';
              const slowLoading = slowBusy && audioState.status === 'loading';
              const slowPlaying = slowBusy && audioState.status === 'playing';
              const activeToken =
                activeReadHintIdx !== null ? readRespondTokens[activeReadHintIdx] : null;

              return (
                <div data-testid="read-respond-exercise" className="space-y-5">
                  {/* Character Avatar + Speech Bubble with 2–3 Line Vocalized Arabic Paragraph */}
                  <div className="flex items-start gap-3 sm:gap-4">
                    <div className="flex flex-col items-center gap-1.5 shrink-0">
                      <div
                        aria-hidden="true"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-sky-950/70 dark:to-emerald-950/70 border-2 border-b-4 border-sky-200 dark:border-sky-800 flex items-center justify-center text-4xl sm:text-5xl shadow-xs select-none"
                      >
                        {question.avatar || '👳‍♂️'}
                      </div>
                      <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 text-center max-w-[84px] leading-tight">
                        {question.speakerNameMl}
                      </span>
                    </div>

                    <div
                      data-testid="read-respond-bubble"
                      className="relative flex-1 min-w-0 bg-white dark:bg-slate-900 border-2 border-b-4 border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3.5"
                    >
                      {/* Speech bubble pointer */}
                      <div
                        aria-hidden="true"
                        className="absolute -left-2.5 top-6 w-4 h-4 bg-white dark:bg-slate-900 border-l-2 border-b-2 border-slate-200 dark:border-slate-700 rotate-45"
                      />

                      {/* Audio Controls + Word-Tap Hint Cue */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid="read-respond-audio-normal"
                            aria-label="ഖണ്ഡിക കേൾക്കുക"
                            data-audio-state={normalBusy ? audioState.status : 'idle'}
                            onClick={() =>
                              speakArabic(
                                question.paragraphAr,
                                soundEnabled,
                                1.0,
                                'read-respond-normal'
                              )
                            }
                            className={`btn-3d h-11 px-3.5 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 transition ${
                              normalBusy ? 'ring-4 ring-sky-300/70 dark:ring-sky-800/80' : ''
                            } ${normalPlaying ? 'animate-pulse' : ''}`}
                          >
                            {normalLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Volume2 className="w-4 h-4" aria-hidden="true" />
                            )}
                            <span>കേൾക്കുക</span>
                          </button>

                          <button
                            type="button"
                            data-testid="read-respond-audio-slow"
                            aria-label="പതുക്കെ കേൾക്കുക"
                            title="പതുക്കെ കേൾക്കുക"
                            data-audio-state={slowBusy ? audioState.status : 'idle'}
                            onClick={() =>
                              speakArabic(
                                question.paragraphAr,
                                soundEnabled,
                                0.65,
                                'read-respond-slow'
                              )
                            }
                            className={`btn-3d w-11 h-11 rounded-xl border-2 border-b-4 flex items-center justify-center transition ${
                              slowBusy
                                ? 'bg-sky-50 dark:bg-sky-950/70 border-[#0284C7] dark:border-sky-400 text-[#0369A1] dark:text-sky-300 ring-4 ring-sky-200 dark:ring-sky-900'
                                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                            } ${slowPlaying ? 'animate-pulse' : ''}`}
                          >
                            {slowLoading ? (
                              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Turtle className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          വാക്കിൽ തൊട്ടാൽ അർത്ഥം കാണാം
                        </span>
                      </div>

                      {/* Vocalized 2–3 Line Arabic Paragraph with Dotted Tap-for-Meaning Words */}
                      <p
                        dir="rtl"
                        lang="ar"
                        data-testid="read-respond-paragraph"
                        className="font-arabic text-[22px] sm:text-[26px] font-bold text-slate-900 dark:text-slate-100 leading-[2.3] text-right"
                      >
                        {readRespondTokens.map((tok, idx) => {
                          const isActive = activeReadHintIdx === idx;
                          return (
                            <React.Fragment key={idx}>
                              {idx > 0 ? ' ' : ''}
                              {tok.leadingPunct}
                              {tok.hint ? (
                                <button
                                  type="button"
                                  data-testid={`read-respond-word-${idx}`}
                                  data-word-hint={tok.hint.ml}
                                  aria-expanded={isActive}
                                  onClick={() => {
                                    playTone('tap', soundEnabled);
                                    const nextIdx = isActive ? null : idx;
                                    setActiveReadHintIdx(nextIdx);
                                    if (nextIdx !== null) {
                                      speakArabic(tok.text, soundEnabled, 0.95, 'read-respond-word');
                                    }
                                  }}
                                  className={`inline font-arabic font-bold rounded-lg px-0.5 transition-colors border-b-2 border-dotted cursor-pointer ${
                                    isActive
                                      ? 'bg-sky-100 dark:bg-sky-900/70 text-[#0369A1] dark:text-sky-200 border-[#0284C7] dark:border-sky-400'
                                      : 'border-sky-500/75 dark:border-sky-400/75 hover:bg-sky-50 dark:hover:bg-sky-950/60 text-slate-900 dark:text-slate-100'
                                  }`}
                                >
                                  {tok.text}
                                </button>
                              ) : (
                                <span>{tok.text}</span>
                              )}
                              {tok.trailingPunct}
                            </React.Fragment>
                          );
                        })}
                      </p>

                      {/* Tapped Word Malayalam Meaning Popover Bar */}
                      {activeToken?.hint && (
                        <div
                          data-testid="read-respond-word-popover"
                          role="status"
                          aria-live="polite"
                          className="rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/90 dark:bg-sky-950/70 px-3.5 py-2.5 flex items-center justify-between gap-3 animate-pop"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                            <button
                              type="button"
                              aria-label="വാക്ക് വീണ്ടും കേൾക്കുക"
                              onClick={() =>
                                speakArabic(activeToken.text, soundEnabled, 0.95, 'read-respond-word')
                              }
                              className="w-8 h-8 rounded-lg bg-[#0284C7] text-white flex items-center justify-center shrink-0 hover:bg-[#0369A1] transition"
                            >
                              <Volume2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <span
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-100"
                            >
                              {activeToken.hint.ar}
                            </span>
                            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500 font-bold">
                              ·
                            </span>
                            <span className="text-sm font-extrabold text-[#0369A1] dark:text-sky-200">
                              {activeToken.hint.ml}
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label="അർത്ഥം അടയ്ക്കുക"
                            onClick={() => setActiveReadHintIdx(null)}
                            className="w-8 h-8 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-sky-100 dark:hover:bg-sky-900/60 flex items-center justify-center shrink-0"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      {/* Optional Grammar Focus Cue */}
                      {question.hintMl && !feedback && (
                        <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 px-3.5 py-2 text-xs font-bold text-amber-900 dark:text-amber-200">
                          💡 {question.hintMl}
                        </div>
                      )}

                      {/* Full Paragraph Malayalam Meaning Reveal After Answering */}
                      {feedback && (
                        <div
                          data-testid="read-respond-translation"
                          className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 animate-pop"
                        >
                          <div className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            പൂർണ്ണ മലയാളം അർത്ഥം
                          </div>
                          <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                            {question.paragraphMl}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Comprehension Question in Malayalam & Vocalized Arabic */}
                  <div className="space-y-1 pt-1">
                    <h3
                      data-testid="read-respond-question-ml"
                      className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 leading-snug"
                    >
                      {question.questionMl}
                    </h3>
                    <p
                      dir="rtl"
                      lang="ar"
                      data-testid="read-respond-question-ar"
                      className="font-arabic text-xl sm:text-2xl font-bold text-[#0369A1] dark:text-sky-300 text-right leading-relaxed"
                    >
                      {question.questionAr}
                    </p>
                  </div>

                  {/* 3 Summary Comprehension Options */}
                  <div data-testid="read-respond-options" className="space-y-3">
                    {shuffledReadRespondOptions.map((opt, idx) => {
                      const isSelected = selectedOption === opt;
                      const isCorrectOpt = opt === question.answer;

                      let btnStyle =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                      let badgeStyle =
                        'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300';

                      if (feedback) {
                        if (isCorrectOpt) {
                          btnStyle =
                            'border-[#4AA802] dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                          badgeStyle = 'border-emerald-600 bg-emerald-600 text-white';
                        } else if (isSelected) {
                          btnStyle =
                            'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                          badgeStyle = 'border-rose-600 bg-rose-600 text-white';
                        } else {
                          btnStyle =
                            'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-400 dark:text-slate-500';
                          badgeStyle =
                            'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500';
                        }
                      } else if (isSelected) {
                        btnStyle =
                          'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                        badgeStyle = 'border-[#0284C7] bg-[#0284C7] text-white';
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          data-testid={`read-respond-option-${idx}`}
                          data-option-text={opt}
                          disabled={Boolean(feedback)}
                          aria-pressed={isSelected}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            setSelectedOption(opt);
                          }}
                          className={`btn-3d w-full min-h-[56px] p-4 rounded-2xl border-2 border-b-4 text-left font-bold text-sm sm:text-base flex items-center gap-3.5 transition ${btnStyle}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`w-8 h-8 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums ${badgeStyle}`}
                          >
                            {feedback ? (
                              isCorrectOpt ? (
                                <Check className="w-4 h-4 stroke-[3]" />
                              ) : isSelected ? (
                                <X className="w-4 h-4 stroke-[3]" />
                              ) : (
                                idx + 1
                              )
                            ) : (
                              idx + 1
                            )}
                          </span>
                          <span className="flex-1 leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* 1. Dual-Blank Contextual Cloze Paragraph (`context_cloze`) */}
            {question.type === 'context_cloze' && (() => {
              const parts = question.templateAr.split(/(\[1\]|\[2\])/);
              const filledParagraph = question.templateAr
                .replace('[1]', question.blanks[0].answer)
                .replace('[2]', question.blanks[1].answer);

              const handlePickClozeOption = (opt: string) => {
                if (feedback) return;
                playTone('tap', soundEnabled);
                speakArabic(opt, soundEnabled, 1.0, 'cloze-opt');
                setClozeSlots((prev) => {
                  const next: [string | null, string | null] = [prev[0], prev[1]];
                  const targetSlot: 0 | 1 =
                    prev[activeClozeSlot] === null
                      ? activeClozeSlot
                      : prev[0] === null
                        ? 0
                        : prev[1] === null
                          ? 1
                          : activeClozeSlot;
                  next[targetSlot] = opt;
                  if (targetSlot === 0 && next[1] === null) {
                    setActiveClozeSlot(1);
                  } else if (targetSlot === 1 && next[0] === null) {
                    setActiveClozeSlot(0);
                  }
                  return next;
                });
              };

              return (
                <div data-testid="context-cloze-stage" className="space-y-5">
                  {question.hintMl && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                      💡 {question.hintMl}
                    </div>
                  )}

                  {/* Slot Cues */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {([0, 1] as const).map((slotIdx) => {
                      const val = clozeSlots[slotIdx];
                      const isActive = !feedback && activeClozeSlot === slotIdx;
                      const isCorrectSlot =
                        Boolean(feedback) &&
                        (val ?? '').trim() === question.blanks[slotIdx].answer.trim();
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            if (val) {
                              setClozeSlots((prev) => {
                                const next: [string | null, string | null] = [prev[0], prev[1]];
                                next[slotIdx] = null;
                                return next;
                              });
                            }
                            setActiveClozeSlot(slotIdx);
                          }}
                          className={`rounded-xl border-2 px-3.5 py-2.5 text-left transition flex items-center justify-between gap-2 ${
                            feedback
                              ? isCorrectSlot
                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50'
                                : 'border-rose-500 bg-rose-50 dark:bg-rose-950/50'
                              : isActive
                                ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900'
                          }`}
                        >
                          <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                            [{slotIdx + 1}] {question.blanks[slotIdx].labelMl}
                          </span>
                          <span
                            dir="rtl"
                            lang="ar"
                            className="font-arabic text-lg font-bold text-slate-900 dark:text-slate-100"
                          >
                            {val ?? '_____'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Vocalized Paragraph */}
                  <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-xs space-y-4">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-2xl sm:text-[28px] font-bold text-slate-900 dark:text-slate-100 leading-[2.4] text-right"
                    >
                      {parts.map((part, idx) => {
                        if (part === '[1]' || part === '[2]') {
                          const slotIdx: 0 | 1 = part === '[1]' ? 0 : 1;
                          const val = clozeSlots[slotIdx];
                          const isActive = !feedback && activeClozeSlot === slotIdx;
                          const isCorrectSlot =
                            Boolean(feedback) &&
                            (val ?? '').trim() === question.blanks[slotIdx].answer.trim();
                          return (
                            <button
                              key={idx}
                              type="button"
                              disabled={Boolean(feedback)}
                              onClick={() => {
                                playTone('tap', soundEnabled);
                                if (val) {
                                  setClozeSlots((prev) => {
                                    const next: [string | null, string | null] = [prev[0], prev[1]];
                                    next[slotIdx] = null;
                                    return next;
                                  });
                                }
                                setActiveClozeSlot(slotIdx);
                              }}
                              className={`inline-flex items-center justify-center min-w-[84px] mx-1.5 px-3 py-0.5 rounded-xl border-2 border-dashed font-arabic text-xl sm:text-2xl font-bold transition align-middle ${
                                feedback
                                  ? isCorrectSlot
                                    ? 'border-emerald-500 border-solid bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200'
                                    : 'border-rose-500 border-solid bg-rose-100 dark:bg-rose-950/70 text-rose-900 dark:text-rose-200'
                                  : val
                                    ? 'border-[#0284C7] border-solid bg-sky-100 dark:bg-sky-900/70 text-[#0369A1] dark:text-sky-100'
                                    : isActive
                                      ? 'border-[#0284C7] bg-sky-50 dark:bg-sky-950/60 text-[#0284C7] dark:text-sky-300 ring-2 ring-sky-200 dark:ring-sky-900'
                                      : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 text-slate-400'
                              }`}
                            >
                              {val ?? `(${slotIdx + 1})`}
                            </button>
                          );
                        }
                        return <React.Fragment key={idx}>{part}</React.Fragment>;
                      })}
                    </p>

                    {feedback && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 animate-pop">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            പൂർണ്ണ മലയാളം അർത്ഥം
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakArabic(filledParagraph, soundEnabled, 0.95, 'cloze-full-replay')
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-900/60 text-[#0369A1] dark:text-sky-200 text-xs font-extrabold hover:bg-sky-200/70 transition"
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            കേൾക്കുക
                          </button>
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
                          {question.translationMl}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Option Chips Bank */}
                  <div className="space-y-2">
                    <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                      ശരിയായ പദങ്ങൾ തിരഞ്ഞെടുത്ത് [{activeClozeSlot + 1}] പൂരിപ്പിക്കുക:
                    </div>
                    <div dir="rtl" className="flex flex-wrap gap-2.5 justify-center">
                      {shuffledClozeOptions.map((opt) => {
                        const usedInSlot0 = clozeSlots[0] === opt;
                        const usedInSlot1 = clozeSlots[1] === opt;
                        const isUsed = usedInSlot0 || usedInSlot1;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() => handlePickClozeOption(opt)}
                            className={`btn-3d px-4 py-2.5 rounded-2xl border-2 border-b-4 font-arabic text-xl sm:text-2xl font-bold transition ${
                              isUsed
                                ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 2. Spot & Fix the I'rab Error (`irab_fix`) */}
            {question.type === 'irab_fix' && (() => {
              const correctedSentence = question.tokens
                .map((tok, i) => (i === question.errorIndex ? question.answer : tok))
                .join(' ');
              return (
                <div data-testid="irab-fix-stage" className="space-y-5">
                  {question.hintMl && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                      💡 {question.hintMl}
                    </div>
                  )}

                  {/* Step 1: Tap the Erroneous Word */}
                  <div className="rounded-2xl border-2 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                        ഘട്ടം 1: വ്യാകരണ പിഴവുള്ള വാക്ക് തൊടുക
                      </span>
                      {irabPickedTokenIdx !== null && !feedback && (
                        <span className="text-xs font-extrabold text-[#0369A1] dark:text-sky-300">
                          തിരഞ്ഞെടുത്തത്: <span dir="rtl" className="font-arabic text-base">{question.tokens[irabPickedTokenIdx]}</span>
                        </span>
                      )}
                    </div>

                    <div dir="rtl" lang="ar" className="flex flex-wrap gap-2.5 justify-center py-2">
                      {question.tokens.map((tok, idx) => {
                        const isPicked = irabPickedTokenIdx === idx;
                        const isActualError = idx === question.errorIndex;
                        let tokenClass =
                          'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100 hover:border-amber-400 hover:bg-amber-50/70 dark:hover:bg-amber-950/40';
                        if (feedback) {
                          if (isActualError) {
                            tokenClass =
                              'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-300/60';
                          } else if (isPicked) {
                            tokenClass =
                              'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200';
                          }
                        } else if (isPicked) {
                          tokenClass =
                            'border-amber-500 dark:border-amber-400 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100 ring-2 ring-amber-300/60';
                        }
                        return (
                          <button
                            key={`${tok}-${idx}`}
                            type="button"
                            disabled={Boolean(feedback)}
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              speakArabic(tok, soundEnabled, 0.95, `irab-tok-${idx}`);
                              setIrabPickedTokenIdx(idx);
                            }}
                            className={`btn-3d px-3.5 py-2.5 rounded-2xl border-2 border-b-4 font-arabic text-2xl sm:text-3xl font-bold transition ${tokenClass}`}
                          >
                            {feedback && isActualError ? (
                              <span className="inline-flex items-center gap-1.5">
                                <span className="line-through opacity-55 text-rose-600 dark:text-rose-400">
                                  {tok}
                                </span>
                                <span>{question.answer}</span>
                              </span>
                            ) : (
                              tok
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {feedback && (
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 animate-pop">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                            തിരുത്തിയ ശരിയായ വാക്യം & അർത്ഥം
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              speakArabic(correctedSentence, soundEnabled, 0.95, 'irab-replay')
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 dark:bg-sky-900/60 text-[#0369A1] dark:text-sky-200 text-xs font-extrabold hover:bg-sky-200/70 transition"
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            കേൾക്കുക
                          </button>
                        </div>
                        <p dir="rtl" lang="ar" className="font-arabic text-xl font-bold text-slate-900 dark:text-slate-100 text-right">
                          {correctedSentence}
                        </p>
                        <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {question.translationMl}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Choose the Correct Replacement */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                      {irabPickedTokenIdx !== null
                        ? 'ഘട്ടം 2: ശരിയായ ഇഅ്റാബ് രൂപം തിരഞ്ഞെടുക്കുക:'
                        : 'ആദ്യം മുകളിലെ വാക്യത്തിൽ തെറ്റായ വാക്ക് തൊടുക, തുടർന്ന് ശരിയായ രൂപം തിരഞ്ഞെടുക്കാം.'}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {shuffledIrabChoices.map((choice) => {
                        const isSelected = irabPickedChoice === choice;
                        const isRightChoice = choice.trim() === question.answer.trim();
                        let choiceStyle =
                          'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                        if (feedback) {
                          if (isRightChoice) {
                            choiceStyle =
                              'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100';
                          } else if (isSelected) {
                            choiceStyle =
                              'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100';
                          }
                        } else if (isSelected) {
                          choiceStyle =
                            'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                        }
                        return (
                          <button
                            key={choice}
                            type="button"
                            disabled={Boolean(feedback) || irabPickedTokenIdx === null}
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              speakArabic(choice, soundEnabled, 1.0, 'irab-choice');
                              setIrabPickedChoice(choice);
                            }}
                            className={`btn-3d py-4 px-3 rounded-2xl border-2 border-b-4 font-arabic text-2xl sm:text-3xl font-bold text-center transition ${
                              irabPickedTokenIdx === null && !feedback
                                ? 'opacity-50 cursor-not-allowed border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400'
                                : choiceStyle
                            }`}
                          >
                            {choice}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 3. Sentence Transformation Challenge (`sentence_transform`) */}
            {question.type === 'sentence_transform' && (
              <div data-testid="sentence-transform-stage" className="space-y-4">
                {/* Source Sentence Card */}
                <div className="rounded-2xl border-2 border-sky-200 dark:border-sky-800/70 bg-sky-50/70 dark:bg-sky-950/40 p-4 sm:p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-label="മൂലവാക്യം കേൾക്കുക"
                        onClick={() =>
                          speakArabic(question.sourceAr, soundEnabled, 1.0, 'transform-source-normal')
                        }
                        className="btn-3d w-11 h-11 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white flex items-center justify-center"
                      >
                        <Volume2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="പതുക്കെ കേൾക്കുക"
                        onClick={() =>
                          speakArabic(question.sourceAr, soundEnabled, 0.65, 'transform-source-slow')
                        }
                        className="btn-3d w-10 h-10 rounded-xl border-2 border-b-4 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
                      >
                        <Turtle className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="text-right flex-1 min-w-0">
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-relaxed"
                      >
                        {question.sourceAr}
                      </div>
                      {!hideTranslit && question.sourceTr && (
                        <div className="text-xs font-bold text-[#0369A1] dark:text-sky-300 mt-1">
                          {question.sourceTr}
                        </div>
                      )}
                      <div className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-300 mt-1">
                        {question.sourceMl}
                      </div>
                    </div>
                  </div>

                  {/* Transformation Task Banner */}
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 px-3.5 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#0369A1] dark:text-sky-200">
                    <span aria-hidden="true">🔀</span>
                    <span>ലക്ഷ്യം: {question.taskMl}</span>
                  </div>

                  {question.ruleMl && (
                    <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      💡 {question.ruleMl}
                    </div>
                  )}
                </div>

                {/* 4 Transformed Arabic Options */}
                <div className="space-y-3">
                  {shuffledTransformOptions.map((opt, idx) => {
                    const isSelected = selectedOption === opt;
                    const isCorrectOpt = opt.trim() === question.answer.trim();
                    let btnStyle =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                    if (feedback) {
                      if (isCorrectOpt) {
                        btnStyle =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                      } else if (isSelected) {
                        btnStyle =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                      } else {
                        btnStyle =
                          'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                      }
                    } else if (isSelected) {
                      btnStyle =
                        'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        aria-pressed={isSelected}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          speakArabic(opt, soundEnabled, 1.0, `transform-opt-${idx}`);
                          setSelectedOption(opt);
                        }}
                        className={`btn-3d w-full p-4 rounded-2xl border-2 border-b-4 flex items-center justify-between gap-3 transition ${btnStyle}`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl sm:text-2xl font-bold text-right flex-1 leading-relaxed"
                        >
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Syntactic Role / Slot Matcher (`syntax_slot`) */}
            {question.type === 'syntax_slot' && (
              <div data-testid="syntax-slot-stage" className="space-y-4">
                {question.ruleMl && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/40 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200">
                    💡 {question.ruleMl}
                  </div>
                )}

                <div className="space-y-3.5">
                  {question.rows.map((row, rowIdx) => {
                    const picked = syntaxRowSelections[rowIdx] ?? null;
                    const isRowCorrect =
                      Boolean(feedback) && (picked ?? '').trim() === row.expectedTag.trim();
                    return (
                      <div
                        key={rowIdx}
                        className={`rounded-2xl border-2 p-4 space-y-3 transition ${
                          feedback
                            ? isRowCorrect
                              ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40'
                              : 'border-rose-500 bg-rose-50/60 dark:bg-rose-950/40'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            aria-label="വാക്യം കേൾക്കുക"
                            onClick={() =>
                              speakArabic(row.triggerAr, soundEnabled, 0.95, `syntax-row-${rowIdx}`)
                            }
                            className="w-9 h-9 rounded-xl bg-sky-100 dark:bg-sky-900/60 text-[#0369A1] dark:text-sky-200 flex items-center justify-center shrink-0 hover:bg-sky-200/70 transition"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <div className="text-right flex-1 min-w-0">
                            <div
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-relaxed"
                            >
                              {row.triggerAr}
                            </div>
                            <div className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">
                              {row.triggerMl}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2 justify-end" dir="rtl">
                          {shuffledSyntaxTags.map((tag) => {
                            const isPicked = picked === tag;
                            const isExpected = tag.trim() === row.expectedTag.trim();
                            let tagCls =
                              'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-400';
                            if (feedback) {
                              if (isExpected) {
                                tagCls =
                                  'border-emerald-600 bg-emerald-600 text-white';
                              } else if (isPicked) {
                                tagCls = 'border-rose-600 bg-rose-600 text-white';
                              } else {
                                tagCls =
                                  'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400';
                              }
                            } else if (isPicked) {
                              tagCls =
                                'border-[#0284C7] bg-[#0284C7] text-white shadow-xs';
                            }
                            return (
                              <button
                                key={tag}
                                type="button"
                                disabled={Boolean(feedback)}
                                onClick={() => {
                                  playTone('tap', soundEnabled);
                                  setSyntaxRowSelections((prev) => ({
                                    ...prev,
                                    [rowIdx]: tag,
                                  }));
                                }}
                                className={`px-3 py-1.5 rounded-xl border-2 text-xs sm:text-sm font-bold transition ${tagCls}`}
                              >
                                <span className="font-arabic text-sm sm:text-base">{tag}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. Root & Pattern Builder (`root_forge`) */}
            {question.type === 'root_forge' && (
              <div data-testid="root-forge-stage" className="space-y-5">
                {/* Target Meaning Clue & Live Forge Chamber */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>ജദ്‌ർ &amp; വസ്‌ൻ നിർമ്മാണം · جَذْرٌ وَوَزْنٌ</span>
                    <span>{question.hintMl}</span>
                  </div>

                  <div className="text-center space-y-1">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      നിർമ്മിക്കേണ്ട പദത്തിന്റെ അർത്ഥം
                    </div>
                    <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-50">
                      {question.clueMl}
                    </div>
                  </div>

                  {/* Interactive Forge Equation */}
                  <div
                    dir="rtl"
                    className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5 sm:gap-3 pt-1"
                  >
                    <div
                      className={`min-h-[64px] rounded-xl border-2 px-3 py-2 flex flex-col items-center justify-center transition ${
                        feedback
                          ? forgeRoot === question.correctRoot
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200'
                          : forgeRoot
                            ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200'
                            : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-slate-400'
                      }`}
                    >
                      <span className="text-[11px] font-bold opacity-75">മൂലാക്ഷരം</span>
                      <span className="font-arabic text-2xl sm:text-3xl font-bold leading-snug">
                        {forgeRoot ?? '؟'}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className="text-xl font-extrabold text-slate-400 dark:text-slate-500 select-none"
                    >
                      +
                    </span>

                    <div
                      className={`min-h-[64px] rounded-xl border-2 px-3 py-2 flex flex-col items-center justify-center transition ${
                        feedback
                          ? forgePattern === question.correctPattern
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200'
                          : forgePattern
                            ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200'
                            : 'border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/50 text-slate-400'
                      }`}
                    >
                      <span className="text-[11px] font-bold opacity-75">വസ്‌ൻ</span>
                      <span className="font-arabic text-2xl sm:text-3xl font-bold leading-snug">
                        {forgePattern ?? '؟'}
                      </span>
                    </div>
                  </div>

                  {/* Forged Word Reveal after Check */}
                  {feedback && (
                    <div
                      data-testid="root-forge-result"
                      className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        aria-label="നിർമ്മിച്ച പദം കേൾക്കുക"
                        onClick={() =>
                          speakArabic(question.resultAr, soundEnabled, 1.0, 'forge-result')
                        }
                        className="btn-3d w-11 h-11 rounded-xl bg-[#0284C7] border-b-4 border-[#0369A1] text-white flex items-center justify-center shrink-0"
                      >
                        <Volume2 className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <div className="text-right flex-1 min-w-0">
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-3xl sm:text-4xl font-bold text-emerald-700 dark:text-emerald-300"
                        >
                          {question.resultAr}
                        </div>
                        {!hideTranslit && (
                          <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-0.5">
                            {question.resultTr}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Step 1: Root Bank */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                    1. ത്രി-അക്ഷര മൂലം (الْجَذْرُ) തിരഞ്ഞെടുക്കുക
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" dir="rtl">
                    {shuffledForgeRoots.map((rt) => {
                      const isPicked = forgeRoot === rt;
                      const isCorrectRt = rt.trim() === question.correctRoot.trim();
                      let cls =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                      if (feedback) {
                        if (isCorrectRt) {
                          cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100';
                        } else if (isPicked) {
                          cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100';
                        } else {
                          cls = 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                        }
                      } else if (isPicked) {
                        cls = 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200';
                      }
                      return (
                        <button
                          key={rt}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isPicked}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            setForgeRoot(rt);
                          }}
                          className={`btn-3d min-h-[56px] px-3 py-2.5 rounded-2xl border-2 border-b-4 font-arabic text-2xl font-bold transition ${cls}`}
                        >
                          {rt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Morphological Pattern Bank */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                    2. അനുയോജ്യമായ വസ്‌ൻ (الْوَزْنُ) തിരഞ്ഞെടുക്കുക
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" dir="rtl">
                    {shuffledForgePatterns.map((pat) => {
                      const isPicked = forgePattern === pat;
                      const isCorrectPat = pat.trim() === question.correctPattern.trim();
                      let cls =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                      if (feedback) {
                        if (isCorrectPat) {
                          cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100';
                        } else if (isPicked) {
                          cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100';
                        } else {
                          cls = 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                        }
                      } else if (isPicked) {
                        cls = 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-200';
                      }
                      return (
                        <button
                          key={pat}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isPicked}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            setForgePattern(pat);
                          }}
                          className={`btn-3d min-h-[56px] px-3 py-2.5 rounded-2xl border-2 border-b-4 font-arabic text-2xl font-bold transition ${cls}`}
                        >
                          {pat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 6. Speed Sentence Bridge / Word-Order Duel (`sentence_bridge`) */}
            {question.type === 'sentence_bridge' && (
              <div data-testid="sentence-bridge-stage" className="space-y-5">
                {/* Meaning + Elapsed Time Header */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>വാക്യപാലം · വ്യാകരണ സ്ലോട്ടുകളിൽ പദങ്ങൾ ഘടിപ്പിക്കുക</span>
                    <span className="font-latin tabular-nums text-[#0369A1] dark:text-sky-300">
                      {bridgeElapsedSec}s
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                    {question.meaningMl}
                  </p>

                  {/* RTL Syntactic Bridge Slots */}
                  <div
                    dir="rtl"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2"
                  >
                    {question.slots.map((slot, sIdx) => {
                      const placed = bridgeSlots[sIdx] ?? null;
                      const isTarget = !feedback && activeBridgeSlot === sIdx;
                      const isSlotCorrect =
                        Boolean(feedback) &&
                        (placed ?? '').trim() === slot.expectedWord.trim();
                      let slotCls =
                        'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950/60 text-slate-800 dark:text-slate-100';
                      if (feedback) {
                        slotCls = isSlotCorrect
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100'
                          : 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100';
                      } else if (isTarget) {
                        slotCls =
                          'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100 ring-2 ring-sky-200 dark:ring-sky-900';
                      } else if (placed) {
                        slotCls =
                          'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 hover:border-rose-400';
                      }

                      return (
                        <button
                          key={`${slot.roleAr}-${sIdx}`}
                          type="button"
                          disabled={Boolean(feedback)}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            if (placed) {
                              setBridgeSlots((prev) => {
                                const next = [...prev];
                                next[sIdx] = null;
                                return next;
                              });
                              setActiveBridgeSlot(sIdx);
                            } else {
                              setActiveBridgeSlot(sIdx);
                            }
                          }}
                          className={`min-h-[82px] p-2.5 rounded-xl border-2 border-b-4 flex flex-col items-center justify-between gap-1 text-center transition ${slotCls}`}
                        >
                          <div className="text-[11px] font-extrabold opacity-80 leading-tight">
                            <span className="font-arabic text-sm">{slot.roleAr}</span>
                            <span className="mx-1 opacity-50">·</span>
                            <span>{slot.roleMl}</span>
                          </div>
                          <div className="font-arabic text-xl sm:text-2xl font-bold leading-snug">
                            {placed ?? '—'}
                          </div>
                          {feedback && !isSlotCorrect && (
                            <div className="font-arabic text-xs font-bold text-emerald-700 dark:text-emerald-300">
                              ✓ {slot.expectedWord}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Scrambled Word Tile Bank */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>താഴെയുള്ള പദങ്ങളിൽ തൊട്ട് സജീവ സ്ലോട്ടിൽ സ്ഥാപിക്കുക</span>
                    {bridgeSlots.some(Boolean) && !feedback && (
                      <button
                        type="button"
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          setBridgeSlots(Array(question.slots.length).fill(null));
                          setActiveBridgeSlot(0);
                        }}
                        className="inline-flex items-center gap-1 text-[#0369A1] dark:text-sky-300 hover:underline"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>പുനഃക്രമീകരിക്കുക</span>
                      </button>
                    )}
                  </div>
                  <div dir="rtl" className="flex flex-wrap justify-center gap-2.5">
                    {shuffledBridgeTiles.map((tile) => {
                      const usedCount = bridgeSlots.filter((w) => w === tile.text).length;
                      const totalMatchingBefore = shuffledBridgeTiles
                        .slice(0, shuffledBridgeTiles.indexOf(tile) + 1)
                        .filter((t) => t.text === tile.text).length;
                      const isUsed = usedCount >= totalMatchingBefore;

                      return (
                        <button
                          key={tile.idx}
                          type="button"
                          disabled={isUsed || Boolean(feedback)}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            speakArabic(tile.text, soundEnabled, 1.0, `bridge-tile-${tile.idx}`);
                            setBridgeSlots((prev) => {
                              const next =
                                prev.length === question.slots.length
                                  ? [...prev]
                                  : Array(question.slots.length).fill(null);
                              let targetIdx = activeBridgeSlot;
                              if (next[targetIdx] !== null) {
                                const firstEmpty = next.findIndex((x) => x === null);
                                if (firstEmpty === -1) return prev;
                                targetIdx = firstEmpty;
                              }
                              next[targetIdx] = tile.text;
                              const nextEmpty = next.findIndex((x) => x === null);
                              if (nextEmpty !== -1) {
                                setActiveBridgeSlot(nextEmpty);
                              }
                              return next;
                            });
                          }}
                          className={`btn-3d min-h-[48px] px-4 py-2 rounded-xl border-2 border-b-4 font-arabic text-2xl font-bold transition ${
                            isUsed
                              ? 'bg-slate-200 dark:bg-slate-800 border-slate-200 dark:border-slate-800 text-transparent cursor-default'
                              : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {tile.text}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 7. Context & Harakat Spotter (`harakat_spotter`) */}
            {question.type === 'harakat_spotter' && (
              <div data-testid="harakat-spotter-stage" className="space-y-5">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>തശ്കീൽ ഡിറ്റക്ടീവ് · حَرَكَةُ الْإِعْرَابِ</span>
                    <span>{question.hintMl}</span>
                  </div>

                  {/* Interactive Arabic Sentence with Target Lens */}
                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-[2.2] flex flex-wrap items-center justify-start gap-x-2.5 gap-y-2 py-1"
                  >
                    {question.tokens.map((tok, tIdx) => {
                      const isTarget = tIdx === question.targetIndex;
                      if (!isTarget) {
                        return <span key={`${tok}-${tIdx}`}>{tok}</span>;
                      }
                      const displayWord = selectedOption ?? question.targetBaseAr;
                      const lensStyle = feedback
                        ? feedback.isCorrect
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-200'
                          : 'border-rose-500 bg-rose-50 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200'
                        : selectedOption
                          ? 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/70 text-[#0369A1] dark:text-sky-200'
                          : 'border-amber-400 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200';
                      return (
                        <span
                          key={`target-${tIdx}`}
                          data-testid="harakat-target-lens"
                          className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-xl border-2 border-b-4 transition ${lensStyle}`}
                        >
                          <span>{displayWord}</span>
                          {!selectedOption && !feedback && (
                            <span className="font-sans text-sm font-extrabold opacity-75">؟</span>
                          )}
                        </span>
                      );
                    })}
                  </div>

                  <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <p className="text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                      {question.meaningMl}
                    </p>
                    {feedback && (
                      <button
                        type="button"
                        aria-label="ശരിയായ വാക്യം കേൾക്കുക"
                        onClick={() => {
                          const solved = question.tokens
                            .map((t, i) => (i === question.targetIndex ? question.answer : t))
                            .join(' ');
                          speakArabic(solved, soundEnabled, 1.0, 'harakat-solved');
                        }}
                        className="btn-3d w-9 h-9 rounded-xl bg-[#0284C7] border-b-2 border-[#0369A1] text-white flex items-center justify-center shrink-0"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 4 Vocalized Harakah Candidate Buttons */}
                <div className="grid grid-cols-2 gap-3" dir="rtl">
                  {shuffledHarakatChoices.map((choice, cIdx) => {
                    const isSelected = selectedOption === choice;
                    const isCorrectChoice = choice.trim() === question.answer.trim();
                    let btnStyle =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                    if (feedback) {
                      if (isCorrectChoice) {
                        btnStyle =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100';
                      } else if (isSelected) {
                        btnStyle =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100';
                      } else {
                        btnStyle =
                          'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                      }
                    } else if (isSelected) {
                      btnStyle =
                        'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                    }
                    return (
                      <button
                        key={choice}
                        type="button"
                        disabled={Boolean(feedback)}
                        aria-pressed={isSelected}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          speakArabic(choice, soundEnabled, 0.9, `harakat-opt-${cIdx}`);
                          setSelectedOption(choice);
                        }}
                        className={`btn-3d min-h-[64px] px-4 py-3 rounded-2xl border-2 border-b-4 font-arabic text-2xl sm:text-3xl font-bold transition ${btnStyle}`}
                      >
                        {choice}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 8. Dialogue Role-Play Choice (`dialogue_reply`) */}
            {question.type === 'dialogue_reply' && (
              <div data-testid="dialogue-reply-stage" className="space-y-5">
                {/* Incoming Conversational Bubble */}
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900 p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>
                      {question.speakerNameMl} · {question.sceneMl}
                    </span>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div
                      aria-hidden="true"
                      className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-3xl shrink-0 select-none"
                    >
                      {question.speakerAvatar}
                    </div>

                    <div className="flex-1 min-w-0 space-y-2">
                      <div
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-relaxed text-right"
                      >
                        {question.incomingAr}
                      </div>

                      {!hideTranslit && (
                        <div className="text-xs font-bold text-[#0369A1] dark:text-sky-300 text-right">
                          {question.incomingTr}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label="സംഭാഷണം കേൾക്കുക"
                            onClick={() =>
                              speakArabic(question.incomingAr, soundEnabled, 1.0, 'dialogue-incoming-normal')
                            }
                            className="btn-3d h-9 px-3 rounded-xl bg-[#0284C7] border-b-2 border-[#0369A1] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                          >
                            <Volume2 className="w-4 h-4" aria-hidden="true" />
                            <span>കേൾക്കുക</span>
                          </button>
                          <button
                            type="button"
                            aria-label="പതുക്കെ കേൾക്കുക"
                            onClick={() =>
                              speakArabic(question.incomingAr, soundEnabled, 0.7, 'dialogue-incoming-slow')
                            }
                            className="btn-3d h-9 w-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center"
                          >
                            <Turtle className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        {!feedback && !dialogueHintVisible ? (
                          <button
                            type="button"
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              setDialogueHintVisible(true);
                            }}
                            className="text-xs font-bold text-[#0369A1] dark:text-sky-300 hover:underline"
                          >
                            മലയാളം അർത്ഥം കാണുക
                          </button>
                        ) : (
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {question.incomingMl}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4 Culturally Accurate Arabic Reply Cards */}
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-slate-600 dark:text-slate-300">
                    ഏറ്റവും സ്വാഭാവികവും കൃത്യവുമായ അറബി മറുപടി തിരഞ്ഞെടുക്കുക
                  </div>
                  {shuffledDialogueReplyOptions.map((opt, idx) => {
                    const isSelected = selectedOption === opt;
                    const isCorrectOpt = opt.trim() === question.answer.trim();
                    let btnStyle =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                    if (feedback) {
                      if (isCorrectOpt) {
                        btnStyle =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                      } else if (isSelected) {
                        btnStyle =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                      } else {
                        btnStyle =
                          'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                      }
                    } else if (isSelected) {
                      btnStyle =
                        'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        aria-pressed={isSelected}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          speakArabic(opt, soundEnabled, 1.0, `dialogue-opt-${idx}`);
                          setSelectedOption(opt);
                        }}
                        className={`btn-3d w-full p-4 rounded-2xl border-2 border-b-4 flex items-center justify-between gap-3 transition ${btnStyle}`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-xl sm:text-2xl font-bold text-right flex-1 leading-relaxed"
                        >
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 9. Synonym & Nuance Spectrum (`nuance_arena`) */}
            {question.type === 'nuance_arena' && (
              <div data-testid="nuance-arena-stage" className="space-y-5">
                <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-50/90 to-white dark:from-indigo-950/50 dark:to-slate-900 p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-indigo-700 dark:text-indigo-300">
                      دِقَّةُ الْمَعْنَى · അർത്ഥസൂക്ഷ്മത അരീന
                    </span>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {question.toneMl}
                    </span>
                  </div>

                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-loose text-right"
                  >
                    {question.sentenceAr.split(/(_{2,})/).map((part, idx) =>
                      /^_{2,}$/.test(part) ? (
                        <span
                          key={idx}
                          className={`inline-block mx-1.5 px-3 py-0.5 rounded-xl border-2 transition ${
                            feedback
                              ? 'border-emerald-500 bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200'
                              : selectedOption
                                ? 'border-indigo-500 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-900 dark:text-indigo-100'
                                : 'border-dashed border-indigo-400 bg-white/80 dark:bg-slate-800 text-indigo-400 min-w-[5.5rem] text-center'
                          }`}
                        >
                          {feedback ? question.answer : selectedOption ?? '؟'}
                        </span>
                      ) : (
                        <span key={idx}>{part}</span>
                      )
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-indigo-100 dark:border-indigo-900/50">
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {question.contextMl}
                    </p>
                    {feedback && (
                      <button
                        type="button"
                        aria-label="പൂർണ്ണ വാക്യം കേൾക്കുക"
                        onClick={() =>
                          speakArabic(
                            question.sentenceAr.replace(/_{2,}/g, question.answer),
                            soundEnabled,
                            1.0,
                            'nuance-replay'
                          )
                        }
                        className="btn-3d h-8 px-3 rounded-xl bg-indigo-600 border-b-2 border-indigo-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>കേൾക്കുക</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {shuffledNuanceOptions.map((opt, idx) => {
                    const isSelected = selectedOption === opt;
                    const isCorrectOpt = opt.trim() === question.answer.trim();
                    let btnStyle =
                      'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-indigo-50/60 dark:hover:bg-slate-800';
                    if (feedback) {
                      if (isCorrectOpt) {
                        btnStyle =
                          'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                      } else if (isSelected) {
                        btnStyle =
                          'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                      } else {
                        btnStyle =
                          'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                      }
                    } else if (isSelected) {
                      btnStyle =
                        'border-indigo-500 dark:border-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-100';
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(feedback)}
                        aria-pressed={isSelected}
                        onClick={() => {
                          playTone('tap', soundEnabled);
                          speakArabic(opt, soundEnabled, 1.0, `nuance-opt-${idx}`);
                          setSelectedOption(opt);
                        }}
                        className={`btn-3d w-full p-4 rounded-2xl border-2 border-b-4 flex items-center justify-between gap-3 transition ${btnStyle}`}
                      >
                        <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span
                          dir="rtl"
                          lang="ar"
                          className="font-arabic text-2xl font-bold text-right flex-1 leading-relaxed"
                        >
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 10. Dual-Sentence Logic Linker (`logic_linker`) */}
            {question.type === 'logic_linker' && (
              <div data-testid="logic-linker-stage" className="space-y-5">
                <div className="rounded-2xl border-2 border-teal-200 dark:border-teal-900/70 bg-gradient-to-br from-teal-50/85 to-white dark:from-teal-950/45 dark:to-slate-900 p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-teal-700 dark:text-teal-300">
                      أَدَوَاتُ الرَّبْطِ · ദ്വിവാക്യ യുക്തിബന്ധി
                    </span>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {question.relationMl}
                    </span>
                  </div>

                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 leading-loose text-right"
                  >
                    <span>{question.clauseAAr}</span>{' '}
                    <span
                      className={`inline-block mx-1 px-3 py-0.5 rounded-xl border-2 transition ${
                        feedback
                          ? 'border-emerald-500 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200'
                          : linkerConnector
                            ? 'border-teal-500 bg-teal-100 dark:bg-teal-900/60 text-teal-900 dark:text-teal-100'
                            : 'border-dashed border-teal-400 bg-white dark:bg-slate-800 text-teal-500 min-w-[5rem] text-center'
                      }`}
                    >
                      {feedback ? question.correctConnector : linkerConnector ?? '1'}
                    </span>{' '}
                    {question.clauseBAr.split(/(_{2,})/).map((part, idx) =>
                      /^_{2,}$/.test(part) ? (
                        <span
                          key={idx}
                          className={`inline-block mx-1 px-3 py-0.5 rounded-xl border-2 transition ${
                            feedback
                              ? 'border-emerald-500 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200'
                              : linkerEnding
                                ? 'border-amber-500 bg-amber-100 dark:bg-amber-900/60 text-amber-950 dark:text-amber-100'
                                : 'border-dashed border-amber-400 bg-white dark:bg-slate-800 text-amber-500 min-w-[5rem] text-center'
                          }`}
                        >
                          {feedback ? question.correctEnding : linkerEnding ?? '2'}
                        </span>
                      ) : (
                        <span key={idx}>{part}</span>
                      )
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-teal-100 dark:border-teal-900/50">
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {question.translationMl}
                    </p>
                    {feedback && (
                      <button
                        type="button"
                        aria-label="സംയോജിപ്പിച്ച വാക്യം കേൾക്കുക"
                        onClick={() =>
                          speakArabic(
                            `${question.clauseAAr} ${question.correctConnector} ${question.clauseBAr.replace(/_{2,}/g, question.correctEnding)}`,
                            soundEnabled,
                            1.0,
                            'linker-replay'
                          )
                        }
                        className="btn-3d h-8 px-3 rounded-xl bg-teal-600 border-b-2 border-teal-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>കേൾക്കുക</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Step 1: Logical Connector */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                    ഘട്ടം 1 · കൃത്യമായ യുക്തിസംയോജക പദം തിരഞ്ഞെടുക്കുക
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {shuffledLinkerConnectors.map((conn, idx) => {
                      const isSelected = linkerConnector === conn;
                      const isCorrect = conn.trim() === question.correctConnector.trim();
                      let style =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-teal-50/70 dark:hover:bg-slate-800';
                      if (feedback) {
                        if (isCorrect) style = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                        else if (isSelected) style = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                        else style = 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                      } else if (isSelected) {
                        style = 'border-teal-500 dark:border-teal-400 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-100';
                      }
                      return (
                        <button
                          key={conn}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isSelected}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            speakArabic(conn, soundEnabled, 1.0, `linker-conn-${idx}`);
                            setLinkerConnector(conn);
                          }}
                          className={`btn-3d p-3.5 rounded-2xl border-2 border-b-4 text-center transition ${style}`}
                        >
                          <span dir="rtl" lang="ar" className="font-arabic text-xl sm:text-2xl font-bold">
                            {conn}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Governed Post-Connector Vowel Ending */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                    ഘട്ടം 2 · തുടർന്നുള്ള പദത്തിന്റെ കൃത്യമായ ഇഅ്‌റാബ് ഹറകത്ത് തിരഞ്ഞെടുക്കുക
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {shuffledLinkerEndings.map((endWord, idx) => {
                      const isSelected = linkerEnding === endWord;
                      const isCorrect = endWord.trim() === question.correctEnding.trim();
                      let style =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-amber-50/70 dark:hover:bg-slate-800';
                      if (feedback) {
                        if (isCorrect) style = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                        else if (isSelected) style = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                        else style = 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                      } else if (isSelected) {
                        style = 'border-amber-500 dark:border-amber-400 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100';
                      }
                      return (
                        <button
                          key={endWord}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isSelected}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            speakArabic(endWord, soundEnabled, 1.0, `linker-end-${idx}`);
                            setLinkerEnding(endWord);
                          }}
                          className={`btn-3d p-3.5 rounded-2xl border-2 border-b-4 text-center transition ${style}`}
                        >
                          <span dir="rtl" lang="ar" className="font-arabic text-xl sm:text-2xl font-bold">
                            {endWord}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 11. Live Error-Fix Radar (`error_radar`) */}
            {question.type === 'error_radar' && (
              <div data-testid="error-radar-stage" className="space-y-5">
                <div className="rounded-2xl border-2 border-rose-200 dark:border-rose-900/60 bg-gradient-to-br from-rose-50/80 to-white dark:from-rose-950/35 dark:to-slate-900 p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-rose-700 dark:text-rose-300">
                      الْمُدَقِّقُ اللُّغَوِيُّ · ലൈവ് എറർ റഡാർ
                    </span>
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {question.hintMl}
                    </span>
                  </div>

                  {/* 4 Clickable Arabic Sentence Segments (RTL order) */}
                  <div dir="rtl" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {question.segments.map((seg, idx) => {
                      const isPicked = radarSegmentIdx === idx;
                      const isActualErr = idx === question.errorIndex;
                      let segStyle =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:border-rose-300';
                      if (feedback) {
                        if (isActualErr) {
                          segStyle =
                            'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                        } else if (isPicked) {
                          segStyle =
                            'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                        } else {
                          segStyle =
                            'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 text-slate-500';
                        }
                      } else if (isPicked) {
                        segStyle =
                          'border-rose-500 dark:border-rose-400 bg-rose-50 dark:bg-rose-950/50 text-rose-950 dark:text-rose-100 ring-2 ring-rose-300/60';
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isPicked}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            setRadarSegmentIdx(idx);
                          }}
                          className={`btn-3d p-3.5 rounded-2xl border-2 border-b-4 flex items-center justify-between gap-2.5 text-right transition ${segStyle}`}
                        >
                          <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span lang="ar" className="font-arabic text-xl sm:text-2xl font-bold flex-1 leading-relaxed">
                            {feedback && isActualErr ? question.answer : seg}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-rose-100 dark:border-rose-900/40">
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                      {question.translationMl}
                    </p>
                    {feedback && (
                      <button
                        type="button"
                        aria-label="തിരുത്തിയ വാക്യം കേൾക്കുക"
                        onClick={() =>
                          speakArabic(
                            question.segments
                              .map((s, i) => (i === question.errorIndex ? question.answer : s))
                              .join(' '),
                            soundEnabled,
                            1.0,
                            'radar-replay'
                          )
                        }
                        className="btn-3d h-8 px-3 rounded-xl bg-rose-600 border-b-2 border-rose-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>കേൾക്കുക</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Step 2: Correction Picker (revealed once any segment is locked to avoid pre-scan giveaways) */}
                {radarSegmentIdx === null && !feedback ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-4 text-center text-xs sm:text-sm font-bold text-slate-600 dark:text-slate-300">
                    ഘട്ടം 1 · വ്യാകരണ-ഇഅ്‌റാബ് പിഴവുള്ള ഖണ്ഡത്തിൽ ആദ്യം ടാപ്പ് ചെയ്യൂ
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                      ഘട്ടം 2 · ഖണ്ഡം {radarSegmentIdx !== null ? radarSegmentIdx + 1 : question.errorIndex + 1}-ന്റെ ശരിയായ തശ്കീൽ തിരുത്ത് തിരഞ്ഞെടുക്കുക
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {shuffledRadarCorrections.map((fix, idx) => {
                        const isSelected = radarCorrection === fix;
                        const isCorrect = fix.trim() === question.answer.trim();
                        let fixStyle =
                          'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800';
                        if (feedback) {
                          if (isCorrect) fixStyle = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                          else if (isSelected) fixStyle = 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                          else fixStyle = 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                        } else if (isSelected) {
                          fixStyle = 'border-[#0284C7] dark:border-sky-400 bg-sky-50 dark:bg-sky-950/60 text-[#0369A1] dark:text-sky-100';
                        }
                        return (
                          <button
                            key={fix}
                            type="button"
                            disabled={Boolean(feedback)}
                            aria-pressed={isSelected}
                            onClick={() => {
                              playTone('tap', soundEnabled);
                              speakArabic(fix, soundEnabled, 1.0, `radar-fix-${idx}`);
                              setRadarCorrection(fix);
                            }}
                            className={`btn-3d p-3.5 rounded-2xl border-2 border-b-4 text-right transition ${fixStyle}`}
                          >
                            <span dir="rtl" lang="ar" className="font-arabic text-xl sm:text-2xl font-bold block leading-relaxed">
                              {fix}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 12. Rapid Comprehension & Inference Card (`rapid_inference`) */}
            {question.type === 'rapid_inference' && (
              <div data-testid="rapid-inference-stage" className="space-y-5">
                <div className="rounded-2xl border-2 border-amber-200 dark:border-amber-900/70 bg-gradient-to-br from-amber-50/85 to-white dark:from-amber-950/35 dark:to-slate-900 p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold tracking-wide text-amber-800 dark:text-amber-300">
                      فَهْمُ الْمَقْرُوءِ السَّرِيعُ · {question.sourceTagMl}
                    </span>
                    <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 tabular-nums">
                      ⏱ {rapidElapsedSec}s
                    </span>
                  </div>

                  <div
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-loose text-right"
                  >
                    {question.snippetAr}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-100 dark:border-amber-900/50">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="ഖണ്ഡിക കേൾക്കുക"
                        onClick={() =>
                          speakArabic(question.snippetAr, soundEnabled, 1.0, 'rapid-snippet-normal')
                        }
                        className="btn-3d h-9 px-3 rounded-xl bg-amber-600 border-b-2 border-amber-800 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                        <span>കേൾക്കുക</span>
                      </button>
                      <button
                        type="button"
                        aria-label="പതുക്കെ കേൾക്കുക"
                        onClick={() =>
                          speakArabic(question.snippetAr, soundEnabled, 0.7, 'rapid-snippet-slow')
                        }
                        className="btn-3d h-9 w-9 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center"
                      >
                        <Turtle className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {feedback && (
                      <p className="w-full text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white/80 dark:bg-slate-800/70 rounded-xl p-3 border border-amber-200/70 dark:border-amber-900/60 mt-1">
                        {question.snippetMl}
                      </p>
                    )}
                  </div>
                </div>

                {/* Inference Question & 4 Balanced Options */}
                <div className="space-y-3">
                  <div className="space-y-1">
                    <p className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
                      {question.questionMl}
                    </p>
                    {question.questionAr && (
                      <p dir="rtl" lang="ar" className="font-arabic text-lg font-bold text-slate-600 dark:text-slate-300 text-right">
                        {question.questionAr}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {shuffledRapidOptions.map((opt, idx) => {
                      const isSelected = selectedOption === opt;
                      const isCorrectOpt = opt.trim() === question.answer.trim();
                      const isAr = /[\u0621-\u064A]/.test(opt) && !/[\u0D00-\u0D7F]/.test(opt);
                      let btnStyle =
                        'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-amber-50/50 dark:hover:bg-slate-800';
                      if (feedback) {
                        if (isCorrectOpt) {
                          btnStyle =
                            'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100';
                        } else if (isSelected) {
                          btnStyle =
                            'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100';
                        } else {
                          btnStyle =
                            'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-slate-400';
                        }
                      } else if (isSelected) {
                        btnStyle =
                          'border-amber-500 dark:border-amber-400 bg-amber-50 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100';
                      }
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={Boolean(feedback)}
                          aria-pressed={isSelected}
                          onClick={() => {
                            playTone('tap', soundEnabled);
                            if (isAr) speakArabic(opt, soundEnabled, 1.0, `rapid-opt-${idx}`);
                            setSelectedOption(opt);
                          }}
                          className={`btn-3d w-full p-4 rounded-2xl border-2 border-b-4 flex items-center justify-between gap-3 transition ${btnStyle}`}
                        >
                          <span className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <span
                            dir={isAr ? 'rtl' : 'ltr'}
                            lang={isAr ? 'ar' : 'ml'}
                            className={`flex-1 font-bold leading-relaxed ${
                              isAr ? 'font-arabic text-xl sm:text-2xl text-right' : 'text-sm sm:text-base text-left'
                            }`}
                          >
                            {opt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="h-4" />
        </div>
      </div>

      {/* Bottom Check Area or Slide-Up Feedback Drawer */}
      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={`border-t-2 animate-pop ${
            feedback.isCorrect
              ? 'bg-[#E9F9D9] dark:bg-emerald-950/90 border-[#B6E68B] dark:border-emerald-800 text-[#245700] dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 ${
                  feedback.isCorrect ? 'bg-[#4AA802]' : 'bg-rose-600'
                }`}
              >
                {feedback.isCorrect ? (
                  <Check className="w-6 h-6 stroke-[3]" aria-hidden="true" />
                ) : (
                  <X className="w-6 h-6 stroke-[3]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-extrabold text-lg">
                  {feedback.isCorrect ? 'മികച്ചത്!' : 'ശരിയല്ല'}
                </h3>
                <p className="text-sm font-semibold mt-0.5">{feedback.detail}</p>
                {isBlindListening && 'arabic' in question && question.arabic && (
                  <div
                    data-testid="listening-feedback-reveal"
                    className="mt-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-current/15 px-3.5 py-2.5 space-y-1"
                  >
                    <p
                      dir="rtl"
                      className="font-arabic text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 leading-relaxed"
                    >
                      {question.arabic}
                    </p>
                    {question.translit && (
                      <p className="text-xs font-bold text-[#0369A1] dark:text-sky-300">
                        {question.translit}
                      </p>
                    )}
                    {question.type === 'listen' && !question.isArabicOption && (
                      <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
                        അർത്ഥം: {question.answer}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinue}
              className={`btn-3d w-full sm:w-auto sm:min-w-[160px] py-3.5 px-6 rounded-2xl font-extrabold text-base text-white border-b-4 ${
                feedback.isCorrect
                  ? 'bg-[#4AA802] border-[#388000] hover:bg-[#429602]'
                  : 'bg-rose-600 border-rose-800 hover:bg-rose-700'
              }`}
            >
              തുടരുക
            </button>
          </div>
        </div>
      ) : question.type === 'speak' ? (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-center">
            <button
              type="button"
              data-testid="speak-skip-btn"
              onClick={handleSkipSpeak}
              className="btn-3d w-full sm:w-auto py-3 px-4 sm:px-6 rounded-2xl border-2 border-b-4 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 font-extrabold text-xs sm:text-sm leading-snug text-center transition"
            >
              ഇപ്പോൾ സംസാരിക്കാൻ കഴിയില്ല (CAN&apos;T SPEAK NOW)
            </button>
          </div>
        </div>
      ) : (
        !isPairs && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex justify-end">
              <button
                type="button"
                disabled={!canCheck}
                onClick={handleCheck}
                className={`btn-3d w-full sm:w-auto sm:min-w-[200px] py-3.5 px-8 rounded-2xl font-extrabold text-base border-b-4 transition ${
                  canCheck
                    ? 'bg-[#4AA802] text-white border-[#388000] hover:bg-[#429602] cursor-pointer'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 border-slate-300 dark:border-slate-700 cursor-not-allowed'
                }`}
              >
                പരിശോധിക്കുക
              </button>
            </div>
          </div>
        )
      )}

      {/* Out of Hearts Modal */}
      {showOutOfHearts && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="out-of-hearts-title"
          className="fixed inset-0 z-50 bg-slate-900/60 dark:bg-black/75 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div className="bg-white dark:bg-slate-900 border border-transparent dark:border-slate-800 rounded-3xl p-6 text-center max-w-sm w-full shadow-2xl animate-pop">
            <div className="text-5xl mb-3" aria-hidden="true">
              💔
            </div>
            <h3 id="out-of-hearts-title" className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
              {isJump ? 'പ്രവേശന ടെസ്റ്റ് പരാജയപ്പെട്ടു!' : 'ഹാർട്ടുകൾ തീർന്നു!'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              {isJump
                ? '3 തെറ്റുകൾ ആയതിനാൽ ഹാർട്ടുകൾ തീർന്നിരിക്കുന്നു. 15-ൽ 12 ശരിയുത്തരം നേടാൻ വീണ്ടും ശ്രമിക്കുക.'
                : 'തെറ്റായ ഉത്തരങ്ങൾ കാരണം നിങ്ങളുടെ ഹാർട്ടുകൾ തീർന്നിരിക്കുന്നു. ഹാർട്ടുകൾ നിറച്ച് വീണ്ടും തുടരാം.'}
            </p>
            <div className="mt-6 space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  if (isLegendary || isJump) {
                    playTone('tap', soundEnabled);
                    setQuestionQueue([...session.questions]);
                    setCurrentIndex(0);
                    setScore(0);
                    setHearts(session.initialHearts);
                    resetQuestionState();
                    setShowOutOfHearts(false);
                  } else {
                    playTone('correct', soundEnabled);
                    setHearts(MAX_HEARTS);
                    onRefillHearts();
                    setShowOutOfHearts(false);
                  }
                }}
                className={`btn-3d w-full py-3.5 rounded-2xl border-b-4 text-white font-extrabold text-sm ${
                  isLegendary
                    ? 'bg-purple-600 border-purple-800'
                    : isJump
                      ? 'bg-[#1CB0F6] border-[#0284C7]'
                      : 'bg-[#4AA802] border-[#388000]'
                }`}
              >
                {isLegendary || isJump
                  ? 'വീണ്ടും ശ്രമിക്കുക (3 ❤️)'
                  : 'ഹാർട്ടുകൾ നിറയ്ക്കുക (സൗജന്യം)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowOutOfHearts(false);
                  onClose();
                }}
                className="w-full py-2.5 rounded-xl text-slate-500 dark:text-slate-400 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                പുറത്തുകടക്കുക
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
