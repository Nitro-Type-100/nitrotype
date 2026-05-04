import { TypingCategory } from "@modules/typing/domain/entities/enums/typing-category";
import { DifficultyLevel } from "@shared/entities/enums/difficulty-level";

const BASE_WPM: Record<DifficultyLevel, number> = {
  [DifficultyLevel.EASY]: 30,
  [DifficultyLevel.MEDIUM]: 50,
  [DifficultyLevel.HARD]: 70,
  [DifficultyLevel.EXTREME]: 90,
};

const BUFFER_SECONDS: Record<DifficultyLevel, number> = {
  [DifficultyLevel.EASY]: 60,
  [DifficultyLevel.MEDIUM]: 45,
  [DifficultyLevel.HARD]: 30,
  [DifficultyLevel.EXTREME]: 15,
};

export function calculateTimeLimit(
  category: TypingCategory,
  difficulty: DifficultyLevel,
  textContent: { text: string; wordCount: number },
): number {
  if (category === TypingCategory.BEGINNER) {
    const wordCount = textContent.wordCount;
    return Math.ceil((wordCount / 20) * 60) + 30;
  }

  const wordCount = textContent.wordCount;
  const baseSeconds = Math.ceil((wordCount / BASE_WPM[difficulty]) * 60);
  return baseSeconds + BUFFER_SECONDS[difficulty]; // Esse tempo é medido em segundos
}

const BASE_WPM_EVENT: Record<string, number> = {
  ["EASY"]: 30,
  ["MEDIUM"]: 45,
  ["HARD"]: 60,
  ["EXTREME"]: 75,
};

const BUFFER_SECONDS_EVENT: Record<string, number> = {
  ["EASY"]: 60,
  ["MEDIUM"]: 45,
  ["HARD"]: 30,
  ["EXTREME"]: 15,
};

export function calculateTimeLimitEvent(
  difficulty: string,
  textContent: { text: string; wordCount: number },
): number {
  const wordCount = textContent.wordCount;
  const baseSeconds = Math.ceil((wordCount / BASE_WPM_EVENT[difficulty]) * 60);
  return baseSeconds + BUFFER_SECONDS_EVENT[difficulty]; // Esse tempo é medido em segundos
}
