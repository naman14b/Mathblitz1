import { sumQuestion, topicForLevel } from "./levelModes";
import { JourneyQuestionEngine } from "./questionEngine";
import type { JourneyLevelDef, JourneyQuestion } from "./types";

const LONGEST_FALLING_ANSWER = 7;
const LONGEST_FALLING_PROMPT = 70;

const canFall = (question: JourneyQuestion) =>
  question.prompt.length <= LONGEST_FALLING_PROMPT && question.choices.every((choice) => choice.label.length <= LONGEST_FALLING_ANSWER);

/** The questions of Quiz, Catch and Boss levels. Pop and Match levels make theirs as they go. */
export function questionsFor(level: JourneyLevelDef): JourneyQuestion[] {
  if (level.mode === "pop" || level.mode === "match") return [];
  const topic = topicForLevel(level.id);
  const questions = JourneyQuestionEngine.generateQuestionsForLevel(level.id).filter((question) => level.mode !== "catch" || canFall(question));
  // Some topics have too few different questions for a long level
  for (let tries = 0; questions.length < level.questionCount && tries < 200; tries++) {
    const extra = sumQuestion(level.id, topic, level.difficulty);
    if (tries > 100 || !questions.some((question) => question.prompt === extra.prompt)) questions.push(extra);
  }
  return questions;
}
