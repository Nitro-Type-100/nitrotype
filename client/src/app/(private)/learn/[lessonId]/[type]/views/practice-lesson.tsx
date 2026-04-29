"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Lesson, STAGES } from "../../../../utils/learn/stages";
import { VirtualKeyboard } from "../../../../utils/keyboard";
import { CheckCircle2, ChevronRight, RefreshCcw } from "lucide-react";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";

type Step = "intro" | "practice" | "practice-complete";

export const PracticeLessonPage = ({ lesson }: { lesson: Lesson }) => {
	const router = useRouter();
	const resetTimerRef = useRef<NodeJS.Timeout | null>(null);
	const shakeTimerRef = useRef<NodeJS.Timeout | null>(null);
	const practiceInputRef = useRef<string>("");

	const extractKeys = (title: string): string[] => {
		// Tenta primeiro "Teclas f & j" ou "Tecla f & j"
		let match = title.match(/Teclas?\s+(.+)/i);
		// Se não encontrar, tenta "Praticar: f & j"
		if (!match) {
			match = title.match(/Praticar:\s*(.+)/i);
		}
		if (!match) return [];
		
		return match[1]
			.split("&")
			.map((k) => k.trim().toLowerCase())
			.filter((k) => k.length === 1);
	};

	const targetKeys = extractKeys(lesson.title);

	// Dados mockados do backend - futuramente virá da API
	const getPracticeText = (): string => {
		if (targetKeys.length < 2) return "";
		const [key1, key2] = targetKeys;

		// Simulando diferentes textos de prática baseado na lição
		const practiceTexts: { [key: string]: string } = {
			"f & j": `The quick brown fox jumps over the lazy dog.
Java and JavaScript are popular programming languages.
Functional programming focuses on functions and immutability.`,
			"d & k": `The dark knight defended the kingdom with distinction.
Dogs and kittens play in the yard during the day.
Developing software requires dedication and persistence.`,
			"s & l": `The sun shines brightly on the silver lake.
Sailing on the silent sea is so serene and soothing.
She likes sharing stories and smiling with friends.`,
			"a & ;": `All arguments and analyses are always appreciated.
A day at the beach brings absolute joy and alleviation.
Amazing art and architecture awaken our appreciation.`,
		};

		return practiceTexts[`${key1} & ${key2}`] || 
		`The ${key1}${key1}${key1} ${key2}${key2}${key2} keyboard practice.
${key1}${key2}${key1}${key2} pattern repetition reinforces muscle memory.
Practice ${key1}${key1} and ${key2}${key2} combinations daily.`;
	};

	const practiceText = getPracticeText();
	const textCharacters = practiceText.split("");

	const [step, setStep] = useState<Step>("intro");
	const [pressedKey, setPressedKey] = useState("");
	const [status, setStatus] = useState<"idle" | "correct" | "error">("idle");
	const [shakeKeys, setShakeKeys] = useState(false);
	const [practiceInput, setPracticeInput] = useState("");
	const [capsLock, setCapsLock] = useState(false);
	const [shiftPressed, setShiftPressed] = useState(false);
	const [errorIndices, setErrorIndices] = useState<Set<number>>(new Set());
	const [correctedIndices, setCorrectedIndices] = useState<Set<number>>(new Set());
	const [isTransitioning, setIsTransitioning] = useState(false);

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

			// Previne scroll ao pressionar espaço
			if (key === " ") {
				event.preventDefault();
			}

			if (key === "Backspace") {
				event.preventDefault();
				setPracticeInput((prev) => {
					const newInput = prev.slice(0, -1);
					practiceInputRef.current = newInput;
					// Remove erro da posição deletada
					if (newInput.length < practiceInputRef.current.length) {
						setErrorIndices((prev) => {
							const updated = new Set(prev);
							updated.delete(newInput.length);
							return updated;
						});
					}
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
			const currentPos = practiceInputRef.current.length;
			const expectedChar = textCharacters[currentPos];
			// Validação exata: se é letra, deve respeitar a capitalização do texto
			// Se é outro caractere, deve ser exato
			const isCorrect = key === expectedChar || (key === " " && expectedChar === " ");

			setPressedKey(keyLower);
			setStatus(isCorrect ? "correct" : "error");

			// Sempre adiciona a tecla (correta ou não)
			setPracticeInput((prev) => {
				// Adiciona sempre o que o usuário digitou
				const charToAdd = key === " " ? " " : key;
				const newInput = prev + charToAdd;
				practiceInputRef.current = newInput;

				// Se foi erro, marca como erro naquela posição
				if (!isCorrect) {
					setErrorIndices((prevErrors) => {
						const updated = new Set(prevErrors);
						updated.add(currentPos);
						return updated;
					});

					// Pisca vermelho apenas o caractere errado
					setShakeKeys(true);
					if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
					shakeTimerRef.current = setTimeout(() => {
						setShakeKeys(false);
					}, 500);
				} else {
					// Se foi correto, verifica se estava marcado como erro ANTES
					if (errorIndices.has(currentPos)) {
						// Era erro antes, agora foi corrigido - marca como corrigido (laranja)
						setCorrectedIndices((prevCorrected) => {
							const updated = new Set(prevCorrected);
							updated.add(currentPos);
							return updated;
						});
						// Remove do conjunto de erros
						setErrorIndices((prevErrors) => {
							const updated = new Set(prevErrors);
							updated.delete(currentPos);
							return updated;
						});
					}
					// Se não estava marcado como erro, não faz nada especial (fica verde naturalmente)
				}

				// Verifica se completou uma linha (pular \n automaticamente)
				if (newInput.length < textCharacters.length && textCharacters[newInput.length] === "\n") {
					// Pula o \n automaticamente para a próxima linha
					const inputWithSkippedNewline = newInput + "\n";
					practiceInputRef.current = inputWithSkippedNewline;
					return inputWithSkippedNewline;
				}

				// Verifica se completou o texto (todas posições preenchidas)
				if (newInput.length === textCharacters.length) {
					// Marca como em transição
					setIsTransitioning(true);

					if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
					resetTimerRef.current = setTimeout(() => {
						setStep("practice-complete");
						setStatus("idle");
						setPressedKey("");
						setIsTransitioning(false);
					}, 500);
				}

				return newInput;
			});

			// Reset visual
			if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
			resetTimerRef.current = setTimeout(() => {
				setPressedKey("");
				setStatus("idle");
			}, 150);
		},
		[textCharacters, isTransitioning]
	);

	// Navegar para próxima lição
	const handleGoToNextLesson = () => {
		const allLessons = STAGES.flatMap((stage) => stage.lessons);
		const currentLessonIndex = allLessons.findIndex((l) => l.id === lesson.id);
		const nextLesson = allLessons[currentLessonIndex + 1];

		if (nextLesson) {
			router.push(`/learn/${nextLesson.id}/${nextLesson.type}`);
		} else {
			router.push("/learn");
		}
	};

	// Event Listeners
	useEffect(() => {
		if (step === "practice") {
			window.addEventListener("keydown", handleKeyDownPractice);
			return () =>
				window.removeEventListener("keydown", handleKeyDownPractice);
		}
	}, [step, handleKeyDownPractice]);

	// Render
	return (
		<main className="min-h-screen bg-background text-foreground overflow-hidden mt-16">
			<Header />
			<div className="flex flex-col px-4 py-8 max-w-4xl mx-auto items-center justify-center">
				{step === "intro" && (
					<h1 className="text-3xl font-bold mb-8 text-center">Prática: {lesson.title}</h1>
				)}

				<AnimatePresence mode="wait">
					<div key={step} className="w-full flex-1 flex flex-col items-center justify-center mt-[50px]">
						{/* Step: Intro */}
						{step === "intro" && (
							<motion.div
								initial={{ opacity: 0, y: 20 }}
								animate={{ opacity: 1, y: 0 }}
								exit={{ opacity: 0, y: -20 }}
								className="text-center max-w-3xl"
							>
								<p className="text-lg text-muted-foreground mb-8">
									Digite o texto abaixo com precisão. Os espaços e pontuação contam!
								</p>
								{practiceText ? (
									<div className="bg-card border border-primary rounded-lg p-6 mb-8 text-left font-mono text-sm leading-loose whitespace-pre-wrap break-words">
										{practiceText}
									</div>
								) : (
									<div className="bg-card border border-red-500 rounded-lg p-6 mb-8 text-left">
										<p className="text-red-500">Erro: Texto não foi gerado.</p>
									</div>
								)}
								<button
									onClick={() => setStep("practice")}
									className="px-8 py-3 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition"
									disabled={!practiceText}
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
								className="w-full max-w-4xl p-8 flex flex-col items-center"
							>
								<motion.div className="w-full text-center flex flex-col items-center">
									<div className="bg-card border border-primary rounded-lg p-6 w-full mb-8 font-mono text-sm leading-loose text-left whitespace-pre-wrap break-words max-h-64 overflow-y-auto">
										{textCharacters.map((char, i) => {
											let color = "text-muted-foreground";
											let bgColor = "";
											
											if (i < practiceInput.length) {
												// Se esta posição tem erro não corrigido, mostra vermelho
												if (errorIndices.has(i)) {
													color = "text-red-400";
													bgColor = "bg-red-500/20";
												} 
												// Se foi corrigido (estava vermelho, agora está laranja)
												else if (correctedIndices.has(i)) {
													color = "text-orange-400";
												}
												// Senão, mostra verde (acertado na primeira)
												else {
													color = "text-green-400";
												}
											} else if (i === practiceInput.length) {
												color = "text-primary font-bold border-b-2 border-primary";
											}

											const isErrorChar = errorIndices.has(i) && i < practiceInput.length;
											const displayChar = char === " " ? " " : char;

											return (
												<motion.span
													key={i}
													className={`text-2xl ${bgColor} ${color}`}
													animate={isErrorChar && shakeKeys ? { x: [-2, 2, -2, 2, 0] } : {}}
													transition={{ duration: 0.3 }}
												>
													{displayChar}
												</motion.span>
											);
										})}
									</div>

									{/* Virtual Keyboard */}
									<div className="w-full flex justify-center mt-8">
										<VirtualKeyboard
											expectedKey={textCharacters[practiceInput.length]?.toLowerCase() || ""}
											pressedKey={pressedKey}
											status={status}
											shiftPressed={shiftPressed}
											capsLock={capsLock}
										/>
									</div>

									{/* Progress */}
									<div className="text-center mt-8 text-sm text-muted-foreground">
										Digitado: {practiceInput.length} / {textCharacters.length}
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
									Você completou a prática!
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
											setPressedKey("");
											setStatus("idle");
											setErrorIndices(new Set());
											setCorrectedIndices(new Set());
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
