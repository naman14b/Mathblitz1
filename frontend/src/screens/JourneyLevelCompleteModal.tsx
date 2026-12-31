/**
 * FunGanit Kingdom - Level Complete & World Victory Modal with Interactive Review
 */

import React, { useState } from "react";
import { StyleSheet, Text, View, Pressable, Modal, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "@/src/utils/haptics";
import { JourneyAnswerRecord, JourneyQuestion, LevelResultData } from "../game/journey/types";
import { WinSummary } from "../game/journey/play/WinSummary";
import { playSound } from "@/src/game/sounds";

interface JourneyLevelCompleteModalProps {
  visible: boolean;
  result: LevelResultData | null;
  /** Pet XP when the level started, to show how much it grew. */
  petXpBefore: number;
  questions?: JourneyQuestion[];
  answerRecords?: JourneyAnswerRecord[];
  onNextLevel: () => void;
  onReplay: () => void;
  onBackToMap: () => void;
}

export function JourneyLevelCompleteModal({
  visible,
  result,
  petXpBefore,
  questions = [],
  answerRecords = [],
  onNextLevel,
  onReplay,
  onBackToMap,
}: JourneyLevelCompleteModalProps) {
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  if (!visible || !result) return null;

  const safeLevelId = typeof result.levelId === "number" ? result.levelId : 1;
  const safeAccuracy = typeof result.accuracy === "number" && !isNaN(result.accuracy) ? result.accuracy : 0;
  const safeCompleted = Boolean(result.completed);
  const safeCorrectAnswers = typeof result.correctAnswers === "number" && !isNaN(result.correctAnswers) ? result.correctAnswers : 0;
  const safeTotalQuestions = typeof result.totalQuestions === "number" && !isNaN(result.totalQuestions) ? result.totalQuestions : 5;

  const safeQuestions = Array.isArray(questions) ? questions : [];
  const safeAnswerRecords = Array.isArray(answerRecords) ? answerRecords : [];

  // Assemble full question list for review
  const reviewItems = safeQuestions
    .filter((q) => q && typeof q === "object")
    .map((q, idx) => {
      const record = safeAnswerRecords.find((r) => r && r.questionId === q.id) || safeAnswerRecords[idx];
      return {
        index: idx + 1,
        question: q,
        record,
      };
    });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => (isReviewOpen ? setIsReviewOpen(false) : onBackToMap())}
    >
      <View style={styles.backdrop}>
        {!isReviewOpen ? (
          <WinSummary
            result={result}
            petXpBefore={petXpBefore}
            onNextLevel={onNextLevel}
            onReplay={onReplay}
            onBackToMap={onBackToMap}
            onReview={() => {
              playSound("tick");
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              setIsReviewOpen(true);
            }}
          />
        ) : (
          /* ── Dedicated Review View ── */
          <View style={styles.reviewCard}>
            {/* Review Header */}
            <View style={styles.reviewHeader}>
              <Pressable
                onPress={() => {
                  playSound("tick");
                  setIsReviewOpen(false);
                }}
                style={styles.reviewBackBtn}
              >
                <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
                <Text style={styles.reviewBackText}>Summary</Text>
              </Pressable>

              <View style={styles.reviewTitleBlock}>
                <Text style={styles.reviewTitle}>Level {safeLevelId} Review</Text>
                <Text style={styles.reviewSubtitle}>
                  {safeCorrectAnswers} of {safeTotalQuestions} questions correct ({Math.round(safeAccuracy * 100)}%)
                </Text>
              </View>

              <View
                style={[
                  styles.reviewAccuracyBadge,
                  {
                    backgroundColor:
                      safeAccuracy >= 0.75
                        ? "rgba(16, 185, 129, 0.2)"
                        : "rgba(239, 68, 68, 0.2)",
                    borderColor: safeAccuracy >= 0.75 ? "#10B981" : "#EF4444",
                  },
                ]}
              >
                <Text
                  style={[
                    styles.reviewAccuracyBadgeText,
                    { color: safeAccuracy >= 0.75 ? "#34D399" : "#F87171" },
                  ]}
                >
                  {safeCompleted ? "CLEARED" : "FAILED"}
                </Text>
              </View>
            </View>

            {/* Questions Review ScrollView */}
            <ScrollView
              style={styles.reviewScrollView}
              contentContainerStyle={styles.reviewScrollContent}
              showsVerticalScrollIndicator={true}
            >
              {reviewItems.map((item) => {
                const isAnswered = Boolean(item.record);
                const isCorrect = Boolean(item.record?.isCorrect);

                return (
                  <View key={item.question.id} style={styles.questionReviewBox}>
                    {/* Top Row: Question number & status pill */}
                    <View style={styles.qReviewTopRow}>
                      <Text style={styles.qReviewIndex}>
                        Question {item.index} of {reviewItems.length}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          isAnswered
                            ? isCorrect
                              ? styles.statusPillCorrect
                              : styles.statusPillWrong
                            : styles.statusPillSkipped,
                        ]}
                      >
                        <Ionicons
                          name={
                            isAnswered
                              ? isCorrect
                                ? "checkmark-circle"
                                : "close-circle"
                              : "time-outline"
                          }
                          size={14}
                          color={
                            isAnswered
                              ? isCorrect
                                ? "#34D399"
                                : "#F87171"
                              : "#FBBF24"
                          }
                        />
                        <Text
                          style={[
                            styles.statusPillText,
                            {
                              color: isAnswered
                                ? isCorrect
                                  ? "#34D399"
                                  : "#F87171"
                                : "#FBBF24",
                            },
                          ]}
                        >
                          {isAnswered
                            ? isCorrect
                              ? "Correct"
                              : "Incorrect"
                            : "Not Answered"}
                        </Text>
                      </View>
                    </View>

                    {/* Question Prompt */}
                    <Text style={styles.qPromptText}>{item.question.prompt}</Text>

                    {/* Choices Review */}
                    <View style={styles.choicesReviewGrid}>
                      {(item.question?.choices || []).map((choice) => {
                        const isUserChoice =
                          isAnswered &&
                          (item.record?.selectedChoiceId === choice.id ||
                            String(item.record?.selectedValue) === String(choice.value));
                        const isCorrectAnswer =
                          String(choice.value) === String(item.question.correctAnswer);

                        let cardBg = "#0F172A";
                        let borderColor = "#334155";
                        let textColor = "#CBD5E1";
                        let tagText: string | null = null;
                        let tagBg = "transparent";
                        let tagColor = "#94A3B8";

                        if (isUserChoice && isCorrectAnswer) {
                          // Player pressed this choice and it was correct!
                          cardBg = "rgba(16, 185, 129, 0.22)";
                          borderColor = "#10B981";
                          textColor = "#6EE7B7";
                          tagText = "Your Choice ✓";
                          tagBg = "rgba(16, 185, 129, 0.35)";
                          tagColor = "#34D399";
                        } else if (isUserChoice && !isCorrectAnswer) {
                          // Player pressed this choice and it was wrong!
                          cardBg = "rgba(239, 68, 68, 0.22)";
                          borderColor = "#EF4444";
                          textColor = "#FCA5A5";
                          tagText = "Your Choice ✗";
                          tagBg = "rgba(239, 68, 68, 0.35)";
                          tagColor = "#F87171";
                        } else if (isCorrectAnswer) {
                          // The correct answer that player didn't pick
                          cardBg = "rgba(16, 185, 129, 0.1)";
                          borderColor = "#10B981";
                          textColor = "#6EE7B7";
                          tagText = "Correct Answer ✓";
                          tagBg = "rgba(16, 185, 129, 0.25)";
                          tagColor = "#34D399";
                        }

                        return (
                          <View
                            key={choice.id}
                            style={[
                              styles.choiceReviewTile,
                              {
                                backgroundColor: cardBg,
                                borderColor: borderColor,
                                borderWidth: isUserChoice || isCorrectAnswer ? 1.5 : 1,
                              },
                            ]}
                          >
                            <View style={styles.choiceTileContent}>
                              <Ionicons
                                name={
                                  isUserChoice
                                    ? isCorrectAnswer
                                      ? "checkmark-circle"
                                      : "close-circle"
                                    : isCorrectAnswer
                                    ? "checkmark-circle-outline"
                                    : "radio-button-off-outline"
                                }
                                size={18}
                                color={
                                  isUserChoice
                                    ? isCorrectAnswer
                                      ? "#34D399"
                                      : "#EF4444"
                                    : isCorrectAnswer
                                    ? "#10B981"
                                    : "#64748B"
                                }
                              />
                              <Text style={[styles.choiceReviewLabel, { color: textColor }]}>
                                {choice.label}
                              </Text>
                            </View>

                            {tagText && (
                              <View style={[styles.choiceTag, { backgroundColor: tagBg }]}>
                                <Text style={[styles.choiceTagText, { color: tagColor }]}>
                                  {tagText}
                                </Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>

                    {/* Explanation */}
                    {item.question.explanation && (
                      <View style={styles.explanationBox}>
                        <Ionicons name="bulb-outline" size={16} color="#FBBF24" style={styles.explanationIcon} />
                        <Text style={styles.explanationText}>
                          {item.question.explanation}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            {/* Bottom Actions in Review Mode */}
            <View style={styles.reviewFooter}>
              <Pressable
                onPress={() => {
                  playSound("tick");
                  setIsReviewOpen(false);
                }}
                style={styles.reviewBackSummaryBtn}
              >
                <Ionicons name="arrow-back" size={16} color="#E2E8F0" />
                <Text style={styles.secondaryBtnText}>Back</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setIsReviewOpen(false);
                  onReplay();
                }}
                style={styles.reviewReplayBtn}
              >
                <Ionicons name="refresh" size={16} color="#E2E8F0" />
                <Text style={styles.secondaryBtnText}>Play Again</Text>
              </Pressable>

              {safeCompleted && (
                <Pressable
                  onPress={() => {
                    setIsReviewOpen(false);
                    onNextLevel();
                  }}
                  style={styles.reviewNextBtn}
                >
                  <Text style={styles.primaryBtnText}>Next Level</Text>
                  <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                </Pressable>
              )}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  secondaryBtnText: {
    color: "#E2E8F0",
    fontSize: 13,
    fontWeight: "700",
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
  reviewCard: {
    width: "100%",
    maxWidth: 460,
    maxHeight: "92%",
    backgroundColor: "#1E293B",
    borderColor: "#334155",
    borderWidth: 2,
    borderRadius: 24,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  reviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    marginBottom: 10,
  },
  reviewBackBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: "#334155",
  },
  reviewBackText: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "700",
  },
  reviewTitleBlock: {
    alignItems: "center",
    flex: 1,
    marginHorizontal: 8,
  },
  reviewTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "900",
  },
  reviewSubtitle: {
    color: "#94A3B8",
    fontSize: 10.5,
    fontWeight: "600",
    marginTop: 1,
  },
  reviewAccuracyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  reviewAccuracyBadgeText: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  reviewScrollView: {
    flexGrow: 1,
  },
  reviewScrollContent: {
    paddingVertical: 6,
    gap: 12,
  },
  questionReviewBox: {
    backgroundColor: "#0F172A",
    borderColor: "#334155",
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  qReviewTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  qReviewIndex: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  statusPillCorrect: {
    backgroundColor: "rgba(16, 185, 129, 0.2)",
  },
  statusPillWrong: {
    backgroundColor: "rgba(239, 68, 68, 0.2)",
  },
  statusPillSkipped: {
    backgroundColor: "rgba(245, 158, 11, 0.2)",
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: "700",
  },
  qPromptText: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    marginBottom: 12,
  },
  choicesReviewGrid: {
    gap: 8,
  },
  choiceReviewTile: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  choiceTileContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  choiceReviewLabel: {
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
  },
  choiceTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 6,
  },
  choiceTagText: {
    fontSize: 9.5,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  explanationBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "rgba(245, 158, 11, 0.08)",
    borderColor: "rgba(245, 158, 11, 0.25)",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    gap: 8,
  },
  explanationIcon: {
    marginTop: 1,
  },
  explanationText: {
    color: "#FDE68A",
    fontSize: 11,
    fontWeight: "500",
    lineHeight: 16,
    flex: 1,
  },
  reviewFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#334155",
    marginTop: 8,
  },
  reviewBackSummaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "#334155",
    paddingVertical: 10,
    borderRadius: 10,
  },
  reviewReplayBtn: {
    flex: 1.2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "#334155",
    paddingVertical: 10,
    borderRadius: 10,
  },
  reviewNextBtn: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: "#F59E0B",
    paddingVertical: 10,
    borderRadius: 10,
  },
});
