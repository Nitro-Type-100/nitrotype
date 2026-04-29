"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { CursorGlow } from "@/components/cursor-glow";
import { Lesson} from "../utils/learn/stages";
import { Roadmap } from "../utils/learn/roadmapLearn";
import { MOCK_SESSION_DATA } from "../utils/learn/monkeyLearnSetion";
import { LearnPractice } from "../utils/learn/learn.practice";
import { ResultLearn } from "../utils/learn/resultLearn";

export interface SessionResults {
  wpm: number;
  accuracy: number;
  errors: number;
}

export const ViewTypes = {
  roadmap: "roadmap",
  practice: "practice",
  results: "results",
  loading: "loading"
} as const;

export type ViewType = typeof ViewTypes[keyof typeof ViewTypes];
export type TypingStatus = 'idle' | 'correct' | 'error';

export default function LearnPage() {
  const [view, setView] = useState<ViewType>("roadmap");
  const [results, setResults] = useState<SessionResults | null>(null);
  const [currentText, setCurrentText] = useState("");
  const [input, setInput] = useState("");
  const [startTime, setStartTime] = useState<number | null>(null);
  const [errors, setErrors] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [accuracy, setAccuracy] = useState(100);
  const [pressedKey, setPressedKey] = useState("");
  const [status, setStatus] = useState<TypingStatus>("idle");
  const [shiftPressed, setShiftPressed] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
  const wpmIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const currentIndex = input.length;
  const expectedKey = currentText[currentIndex] || "";
  const isComplete = input.length === currentText.length && input === currentText;

  // Validação de Teclas
  const isInvalidKey = (key: string): boolean => {
    const invalidKeys = [
      'Shift', 'Control', 'Alt', 'Meta', 'Tab', 'Enter',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'Home', 'End', 'PageUp', 'PageDown', 'Delete', 'Insert',
      'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12',
    ];
    return invalidKeys.includes(key);
  };

  const isValidKey = (key: string): boolean => {
    return key.length === 1 || key === 'Backspace';
  };

  // Limpar Timers
  const clearTimers = useCallback(() => {
    if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    if (wpmIntervalRef.current) clearInterval(wpmIntervalRef.current);
  }, []);

  // Handler de Keydown
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const { key, shiftKey, ctrlKey } = event;

      // Atualizar estado de Shift
      if (key === 'Shift') {
        setShiftPressed(true);
        setPressedKey('Shift');
        return;
      }

      // Alternar Caps Lock
      if (key === 'CapsLock') {
        setCapsLock((prev) => !prev);
        setPressedKey('CapsLock');
        setStatus('idle');
        return;
      }

      // Detectar Ctrl
      if (key === 'Control') {
        setPressedKey('Control');
        return;
      }

      // Ignorar teclas inválidas
      if (isInvalidKey(key)) return;

      // Validar tecla
      if (!isValidKey(key)) return;

      // Iniciar cronômetro na primeira digitação
      if (startTime === null && key !== 'Backspace') {
        setStartTime(Date.now());
      }

      // Se completou o texto, não aceita mais entrada
      if (isComplete) return;

      // Prevenir comportamento padrão para espaço
      if (key === ' ') {
        event.preventDefault();
      }

      // Backspace
      if (key === 'Backspace') {
        setInput((prev) => prev.slice(0, -1));
        setPressedKey('Backspace');
        setStatus('idle');

        // Reset visual
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(() => {
          setPressedKey('');
        }, 120);
        return;
      }

      // Tecla normal
      const charToAdd = key;
      const isCorrect = charToAdd === expectedKey;

      // Atualizar estado
      setPressedKey(charToAdd);
      setStatus(isCorrect ? 'correct' : 'error');

      if (isCorrect) {
        setInput((prev) => prev + charToAdd);
      } else {
        setErrors((prev) => prev + 1);
      }

      // Reset visual após 120ms
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
      resetTimerRef.current = setTimeout(() => {
        setPressedKey('');
        setStatus('idle');
      }, 120);
    },
    [startTime, expectedKey, isComplete]
  );

  // Handler de Keyup para detectar Shift solto
  const handleKeyUp = useCallback((event: KeyboardEvent) => {
    const { key } = event;
    
    if (key === 'Shift') {
      setShiftPressed(false);
      setPressedKey('');
      setStatus('idle');
    }

    if (key === 'CapsLock') {
      setPressedKey('');
      setStatus('idle');
    }
    
    if (key === 'Control') {
      setPressedKey('');
      setStatus('idle');
    }
  }, []);

  // Event Listener Setup
  useEffect(() => {
    if (view !== 'practice') return;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      clearTimers();
    };
  }, [view, handleKeyDown, handleKeyUp, clearTimers]);
  // Calcular Accuracy
  useEffect(() => {
    if (currentIndex === 0) {
      setAccuracy(100);
      return;
    }
    const correctChars = currentIndex - errors;
    setAccuracy(Math.max(0, Math.round((correctChars / currentIndex) * 100)));
  }, [currentIndex, errors]);

  const startLesson = (lesson: Lesson) => {
    setSelectedLesson(lesson);
    setView(ViewTypes["loading"]);
    setInput("");
    setErrors(0);
    setStartTime(null);
    setCurrentText(MOCK_SESSION_DATA.session.textContent.text);
    setAccuracy(100);
    setPressedKey("");
    setStatus("idle");
    setShiftPressed(false);
    setCapsLock(false);
    setTimeout(() => setView(ViewTypes["practice"]), 1000);
  };

  const updateResults = (res: SessionResults) => {
    setResults(res);
    setView("results");
  };

  // ============================================
  // Calcular WPM
  // ============================================
  useEffect(() => {
    if (startTime === null || view !== 'practice') return;

    wpmIntervalRef.current = setInterval(() => {
      const timeInMinutes = (Date.now() - startTime) / 60000;
      if (timeInMinutes > 0) {
        const words = input.split(' ').length;
        setWpm(Math.round(words / timeInMinutes));
      }
    }, 1000);

    return () => {
      if (wpmIntervalRef.current) clearInterval(wpmIntervalRef.current);
    };
  }, [startTime, input, view]);

  // Detectar Conclusão
  useEffect(() => {
    if (isComplete && input.length > 0) {
      const endTime = Date.now();
      const finalTime = (endTime - (startTime || endTime)) / 60000;
      updateResults({
        wpm: Math.round(currentText.split(" ").length / (finalTime || 0.001)),
        accuracy: accuracy,
        errors,
      });
    }
  }, [isComplete]);

  return (
    <main className="relative min-h-screen overflow-hidden scanlines">
      <CursorGlow />
      <div className="relative z-10 w-full">
        <Header />

        <div className="pt-28 sm:pt-36 min-h-screen px-6 lg:px-24">
          <AnimatePresence mode="wait">
            {view === "roadmap"&& (
              <Roadmap
                setSelectedLesson={setSelectedLesson}
                setView={setView}
                setInput={setInput}
                setErrors={setErrors}
                setStartTime={setStartTime}
                setCurrentText={setCurrentText}
              />
            )}

            {view === "loading" && (
              <motion.div
                key="loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center justify-center min-h-[60vh] flex-col gap-6"
              >
                <div className="h-16 w-16 border-4 border-primary border-t-transparent rounded-full animate-spin" />
              </motion.div>
            )}

            {view === "practice" && (
              <div className="space-y-8">
                <div className="flex justify-between items-center mb-4">
                  <div className="text-sm text-slate-400">
                    Accuracy: <span className="text-green-400 font-bold">{accuracy}%</span>
                  </div>
                </div>
                <LearnPractice
                  selectedLesson={selectedLesson}
                  input={input}
                  currentText={currentText}
                  wpm={wpm}
                  errors={errors}
                  expectedKey={expectedKey}
                  pressedKey={pressedKey}
                  status={status}
                  shiftPressed={shiftPressed}
                  capsLock={capsLock}
                />
              </div>
            )}

            {view === "results" && results && (
              <ResultLearn
                results={results}
                startLesson={startLesson}
                selectedLesson={selectedLesson}
                setView={setView}
              />
            )}
          </AnimatePresence>
        </div>

        <Footer />
      </div>
    </main>
  );
}
