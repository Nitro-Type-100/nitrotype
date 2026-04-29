"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Lesson, STAGES } from "../../../../utils/learn/stages";
import { VirtualKeyboard } from "../../../../utils/keyboard";
import { CheckCircle2, ChevronRight, RefreshCcw } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { any } from "zod";

type Step = "intro" | "practice" | "practice-complete";

export const KeyLessonPage = ({ lesson }: { lesson: Lesson }) => {
	const router = useRouter();
	const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
	const shakeTimerRef = useRef<NodeJS.Timeout | null>(null);
	const practiceInputRef = useRef<string>("");

	const extractKeys = (title: string): string[] => {
		const match = title.match(/Teclas?\s+(.+)/i);
		if (!match) return [];
		return match[1]
			.split("&")
			.map((k) => k.trim().toLowerCase())
			.filter((k) => k.length === 1);
	};

	const targetKeys = extractKeys(lesson.title);
	const [firstKey, secondKey] = targetKeys;
	// console.log("Target Keys:", targetKeys);

	// Gerar sequências de prática (carrossel)
	const generatePracticeSequences = (): string[] => {
		if (targetKeys.length < 2) return [];
		const [key1, key2] = targetKeys;
		return [
			`${key1}${key1}${key1}${key1}${key2}${key2}${key2}`,
			`${key2}${key1}${key1}${key1}${key1}${key2}${key2}`,
			`${key2}${key2}${key1}${key1}${key2}${key2}${key1}`,
			`${key1}${key2}${key2}${key1}${key2}${key1}${key2}`,
			`${key2}${key1}${key2}${key1}`,
		];
	};

	const practiceSequences = generatePracticeSequences();

	const [step, setStep] = useState<Step>("intro");
	const [pressedKey, setPressedKey] = useState("");
	const [status, setStatus] = useState<"idle" | "correct" | "error">("idle");
	const [shakeKeys, setShakeKeys] = useState(false);
	const [practiceInput, setPracticeInput] = useState("");
	const [currentSequenceIdx, setCurrentSequenceIdx] = useState(0);
	const [capsLock, setCapsLock] = useState(false);
	const [shiftPressed, setShiftPressed] = useState(false);
	const [errorKeyIdx, setErrorKeyIdx] = useState<number | null>(null);
	const [isTransitioning, setIsTransitioning] = useState(false);

	// ============================================
	// Practice Step - Carrossel com validação
	// ============================================
	const currentSequence = practiceSequences[currentSequenceIdx] || "";

	// Sincronizar ref com estado
	useEffect(() => {
		practiceInputRef.current = practiceInput;
	}, [practiceInput]);

	const handleKeyDownPractice = useCallback(
		(event: KeyboardEvent) => {
			// Se está em transição, ignora novos inputs
			if (isTransitioning) {
				return;
			}

			const { key } = event;

			// Teclas especiais
			if (["Shift", "Control", "Alt", "Meta", "Tab", "Enter"].includes(key)) {
				return;
			}

			if (key === "CapsLock") {
				setCapsLock((prev) => !prev);
				return;
			}

			if (key === "Backspace") {
				setPracticeInput((prev) => {
					const newInput = prev.slice(0, -1);
					practiceInputRef.current = newInput;
					return newInput;
				});
				setPressedKey("Backspace");
				if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
				resetTimerRef.current = setTimeout(() => {
					setPressedKey("");
				}, 150);
				return;
			}

			const keyLower = key.toLowerCase();

			// Usar a ref para obter o input ATUAL sem depender do closure
			const expectedChar = currentSequence[practiceInputRef.current.length];
			const isCorrect = keyLower === expectedChar;

			setPressedKey(keyLower);
			setStatus(isCorrect ? "correct" : "error");

			// Se correto, adiciona a tecla
			if (isCorrect) {
				console.log("Tecla correta:", keyLower);
				setPracticeInput((prev) => {
					const newInput = prev + keyLower;
					practiceInputRef.current = newInput;

					// Verifica se completou a sequência atual
					if (newInput.length === currentSequence.length) {
						// Marca como em transição para bloquear novos inputs
						setIsTransitioning(true);

						if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
						resetTimerRef.current = setTimeout(() => {
							// Se houver próxima sequência
							if (currentSequenceIdx + 1 < practiceSequences.length) {
								setCurrentSequenceIdx((prev) => prev + 1);
								setPracticeInput("");
								practiceInputRef.current = "";
								setStatus("idle");
								setPressedKey("");
								setIsTransitioning(false);
							} else {
								// Todas as sequências completas - mostrar tela de conclusão
								setStep("practice-complete");
								setStatus("idle");
								setPressedKey("");
								setIsTransitioning(false);
							}
						}, 500);
					}

					return newInput;
				});
			} else {
				// Erro - piscar apenas a tecla errada
				setErrorKeyIdx(practiceInputRef.current.length);
				setShakeKeys(true);
				if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
				shakeTimerRef.current = setTimeout(() => {
					setShakeKeys(false);
					setErrorKeyIdx(null);
				}, 500);

				// Reset visual
				if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
				resetTimerRef.current = setTimeout(() => {
					setPressedKey("");
					setStatus("idle");
				}, 150);
			}
		},
		[currentSequence, currentSequenceIdx, practiceSequences.length, isTransitioning]
	);

	// ============================================
	// Navegar para próxima lição
	// ============================================
	const handleGoToNextLesson = () => {
		// Encontra a lição atual e a próxima
		const allLessons = STAGES.flatMap((stage) => stage.lessons);
		const currentLessonIndex = allLessons.findIndex((l) => l.id === lesson.id);
		const nextLesson = allLessons[currentLessonIndex + 1];

		if (nextLesson) {
			router.push(`/learn/${nextLesson.id}/${nextLesson.type}`);
		} else {
			// Se não houver próxima lição, volta ao roadmap
			router.push("/learn");
		}
	};

	// ============================================
	// Event Listeners
	// ============================================
	useEffect(() => {
		if (step === "practice") {
			window.addEventListener("keydown", handleKeyDownPractice);
			return () =>
				window.removeEventListener("keydown", handleKeyDownPractice);
		}
	}, [step, handleKeyDownPractice]);

	// ============================================
	// Render
	// ============================================
	return (
		<main className="min-h-screen bg-background text-foreground overflow-hidden mt-16">
			<Header />
			<div className="flex flex-col px-4 py-8 max-w-4xl mx-auto items-center justify-center">
				{
					step === "intro" ? (<h1 className="text-3xl font-bold mb-8 text-center">Vamos aprender a digitar as teclas:</h1>) : ("")	
				}

				<AnimatePresence mode="wait">
					<div key={step} className="w-full flex-1 flex flex-col items-center justify-center mt-[50px]">
						{/* Step: Intro */}
						{step === "intro" && (
							<motion.div
								initial={{ opacity: 0, y: 20 }}
								animate={{ opacity: 1, y: 0 }}
								exit={{ opacity: 0, y: -20 }}
								className="text-center max-w-2xl"
							>
								<div className="flex justify-center gap-2 mt-[20px]">
									<div className="w-20 border border-primary rounded-lg p-4 flex items-center justify-center">
										<span className="text-[25px] font-bold text-primary">{firstKey.toUpperCase()}</span>
									</div>
									{/* <span className="font-bold text-primary"> e </span> */}
									<div className="w-20 border border-primary rounded-lg p-4 flex items-center justify-center">
										<span className="text-[25px] font-bold text-primary">{secondKey.toUpperCase()}</span>
									</div>
								</div>
								<button
									onClick={() => setStep("practice")}
									className="mt-20 px-8 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition"
								>
									Começar
								</button>
							</motion.div>
						)}

						{/* Step: Practice */}
						{step === "practice" && (
							<motion.div
								initial={{ opacity: 0, y: 20 }}
								animate={{ opacity: 1, y: 0 }}
								exit={{ opacity: 0, y: -20 }}
								className="w-full max-w-2xl p-8 flex flex-col items-center"
							>
								<motion.div
									key={currentSequenceIdx}
									initial={{ opacity: 0, x: 100 }}
									animate={{ opacity: 1, x: 0 }}
									exit={{ opacity: 0, x: -100 }}
									className="w-full text-center flex flex-col items-center"
								>
									{/* <h3 className="text-lg font-semibold mb-4 text-foreground">
										Sequência {currentSequenceIdx + 1} de {practiceSequences.length}
									</h3> */}

									<motion.div
										className={`inline-flex gap-3 p-4 rounded-lg overflow-x-auto bg-card text-card-foreground`}
										transition={{ duration: 0.3 }}
									>
										{currentSequence.split("").map((char, i) => {
											let color = "text-muted-foreground";
											if (i < practiceInput.length) {
												color = "text-green-400";
											} else if (i === practiceInput.length) {
												color = "text-primary font-bold border-b-2 border-primary";
											}
											
											const isErrorKey = errorKeyIdx === i && shakeKeys;

											return (
												<motion.div
													key={i}
													className={`inline-flex items-center justify-center flex-shrink-0 w-20 h-20 border rounded-lg p-1 ${
														isErrorKey
															? "border-red-500 bg-red-500/20"
															: "border-primary"
													}`}
													animate={isErrorKey ? { x: [-5, 5, -5, 5, 0] } : {}}
													transition={{ duration: 0.3 }}
												>
													<span className={`text-4xl font-mono ${isErrorKey ? "text-red-400" : color}`}>
														{char}
													</span>
												</motion.div>
											);
										})}
									</motion.div>

									{/* Virtual Keyboard */}
									<div className="w-full flex justify-center mt-8">
										<VirtualKeyboard
											expectedKey={currentSequence[practiceInput.length] || ""}
											pressedKey={pressedKey}
											status={status}
											shiftPressed={shiftPressed}
											capsLock={capsLock}
										/>
									</div>

									{/* Progress */}
									<div className="text-center mt-8 text-sm text-muted-foreground">
										Digitado: {practiceInput.length} / {currentSequence.length}
									</div>
								</motion.div>
							</motion.div>
						)}

						{/* PRACTICE COMPLETE */}
						{step === "practice-complete" && (
							<motion.div
								key="complete"
								initial={{ opacity: 0, scale: 0.9 }}
								animate={{ opacity: 1, scale: 1 }}
								exit={{ opacity: 0, scale: 0.9 }}
								className="max-w-2xl mx-auto text-center py-20 flex flex-col items-center"
							>
								<motion.div
									animate={{ scale: [1, 1.1, 1] }}
									transition={{ repeat: Infinity, duration: 2 }}
								>
									<CheckCircle2 className="w-24 h-24 text-green-500 mb-6" />
								</motion.div>
								<h2 className="text-3xl font-bold mb-4">Perfeito!</h2>
								<p className="text-lg text-muted-foreground mb-12">
									Você completou todas as sequências de prática!
								</p>
								<div className="flex gap-2 justify-center">
									<button
										onClick={handleGoToNextLesson}
										className="px-8 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition flex items-center gap-2"
									>
										Próxima Lição <ChevronRight className="w-4 h-4" />
									</button>

									<button
										onClick={() => {
											setStep("practice");
											setPracticeInput("");
											setCurrentSequenceIdx(0);
											setPressedKey("");
											setStatus("idle");
										}}
										className="px-8 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition flex items-center gap-2"
									>
										Repetir <RefreshCcw className="w-4 h-4" />
									</button>
								</div>
							</motion.div>
						)}
					</div>
				</AnimatePresence>
			</div>
			<Footer />
		</main>
	);
};
