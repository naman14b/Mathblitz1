import React, { useEffect, useMemo, useState, useRef } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { LocalProfile } from "@/src/game/types";
import { MathsPuzzle, MathsGrid } from "./types";
import { playSound } from "@/src/game/sounds";
import { getPuzzleStars } from "@/src/game/progress";
import { GameBackGuard } from "@/src/components/GameBackGuard";
import { showAlert } from "@/src/utils/alert";
import { makeStyles, useTheme } from "@/src/theme";
import { ComboCelebration } from "@/src/components/ComboCelebration";
import { ComboDisplay } from "@/src/components/ComboDisplay";
import { BlitzEnergyBar } from "@/src/components/BlitzEnergyBar";
import { preloadRewardedAd, REWARDED_ADS_AVAILABLE, showRewardedAd } from "@/src/services/ads";
import { useAfterAdBreak } from "@/src/services/useAfterAdBreak";

type MathsPuzzleGameProps = {
    profile: LocalProfile;
    puzzle: MathsPuzzle;
    onBack: () => void;
    onComplete: (level: number, mistakes: number, elapsedSeconds: number, hintsUsed: number, playAgain: boolean) => void;
};

export function MathsPuzzleGame({
    profile,
    puzzle,
    onBack,
    onComplete,
}: MathsPuzzleGameProps) {
    const { colors, isNight } = useTheme();
    const styles = useStyles();
    const insets = useSafeAreaInsets();

    const [grid, setGrid] = useState<MathsGrid>(() => {
        return puzzle.grid.map(row => row.map(cell => ({ ...cell })));
    });
    const [bank, setBank] = useState<string[]>([...puzzle.bank]);
    const [selectedCell, setSelectedCell] = useState<[number, number] | null>(null);
    const [mistakes, setMistakes] = useState(0);
    const [hintsUsed, setHintsUsed] = useState(0);
    const [secondsLeft, setSecondsLeft] = useState(puzzle.timeLimitSeconds);
    const [mistakeCell, setMistakeCell] = useState<[number, number] | null>(null);
    const [paceNotice, setPaceNotice] = useState("");

    // --- New Effects State ---
    const [combo, setCombo] = useState(0);
    const [blitzEnergy, setBlitzEnergy] = useState(0);
    const isBlitzMode = blitzEnergy >= 100;

    const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

    const scheduleTimeout = (fn: () => void, ms: number) => {
        const id = setTimeout(() => {
            timeoutsRef.current = timeoutsRef.current.filter((t) => t !== id);
            fn();
        }, ms);
        timeoutsRef.current.push(id);
    };

    useEffect(() => {
        return () => {
            timeoutsRef.current.forEach(clearTimeout);
            timeoutsRef.current = [];
        };
    }, []);

    const [hasWon, setHasWon] = useState(false);
    const [finalElapsed, setFinalElapsed] = useState(0);
    const [isWatchingAd, setIsWatchingAd] = useState(false);

    // Shake Animation for the board
    const shakeTranslateX = useSharedValue(0);

    const triggerShake = () => {
        shakeTranslateX.value = withSequence(
            withTiming(10, { duration: 50 }),
            withTiming(-10, { duration: 50 }),
            withTiming(10, { duration: 50 }),
            withTiming(0, { duration: 50 })
        );
    };

    const boardAnimatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ translateX: shakeTranslateX.value }]
        };
    });

    // An ad for a hint pauses the game, so it costs no time and the board can't change under it
    const isTimerRunning = secondsLeft > 0 && !hasWon && !isWatchingAd;
    const showResult = useAfterAdBreak(hasWon || secondsLeft === 0);

    useEffect(() => {
        if (!isTimerRunning) return;
        const timer = setInterval(() => {
            setSecondsLeft((current) => Math.max(0, current - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [isTimerRunning]);

    const formatTime = (seconds: number) => {
        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;
        return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
    };

    const isComplete = bank.length === 0 && grid.every((row) =>
        row.every((cell) => !cell.isBlank)
    );

    useEffect(() => {
        if (isComplete && !hasWon) {
            const elapsed = Math.max(1, puzzle.timeLimitSeconds - secondsLeft);
            setFinalElapsed(elapsed);
            setHasWon(true);
            playSound("levelup", profile.settings.sound);
            if (profile.settings.vibration) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            }
        }
    }, [isComplete, hasWon, puzzle.timeLimitSeconds, secondsLeft, profile.settings.sound, profile.settings.vibration]);

    const saveWin = (playAgain: boolean) => {
        const currentElapsed = finalElapsed > 0 ? finalElapsed : Math.max(1, puzzle.timeLimitSeconds - secondsLeft);
        onComplete(puzzle.level, mistakes, currentElapsed, hintsUsed, playAgain);
    };

    const handleClaimVictory = () => saveWin(false);

    const handlePlayAgain = () => {
        if (hasWon) saveWin(true);
        setGrid(puzzle.grid.map(row => row.map(cell => ({ ...cell }))));
        setBank([...puzzle.bank]);
        setSelectedCell(null);
        setMistakes(0);
        setHintsUsed(0);
        setSecondsLeft(puzzle.timeLimitSeconds);
        setMistakeCell(null);
        setPaceNotice("");
        setCombo(0);
        setBlitzEnergy(0);
        setHasWon(false);
        setFinalElapsed(0);
    };

    useEffect(() => {
        preloadRewardedAd();
    }, []);

    const handleWatchAdToContinue = async () => {
        if (isWatchingAd) return;
        setIsWatchingAd(true);
        try {
            let rewarded = false;
            const shown = await showRewardedAd(() => {
                rewarded = true;
                setSecondsLeft(60);
                setPaceNotice("+60s Added!");
                scheduleTimeout(() => setPaceNotice(""), 1500);
            });
            if (!shown && !rewarded) {
                showAlert(
                    "Ad Unavailable",
                    "No ad is ready right now. Please try again in a moment."
                );
            }
        } finally {
            setIsWatchingAd(false);
        }
    };

    const handleWatchAdForHint = async () => {
        if (isWatchingAd || secondsLeft === 0 || hasWon) return;
        setIsWatchingAd(true);
        try {
            let rewarded = false;
            const shown = await showRewardedAd(() => {
                rewarded = true;
                handleHint(true);
            });
            if (!shown && !rewarded) {
                showAlert(
                    "Ad Unavailable",
                    "No ad is ready right now. Please try again in a moment."
                );
            }
        } finally {
            setIsWatchingAd(false);
        }
    };

    const alreadyRewarded = Boolean(profile.completedMathsPuzzles?.[puzzle.level]);
    const hintDisabled = secondsLeft === 0 || isWatchingAd || (hintsUsed >= 2 && !REWARDED_ADS_AVAILABLE);
    const starsEarned = getPuzzleStars(mistakes, hintsUsed);

    const handleBankPress = (bankIndex: number, value: string) => {
        if (!selectedCell || secondsLeft === 0 || hasWon || isWatchingAd) return;

        const [row, column] = selectedCell;
        // A hint may have filled this cell, and its number is no longer in the bank
        if (!grid[row][column].isBlank) return;
        const correctValue = puzzle.grid[row][column].value;

        if (value !== correctValue) {
            setMistakes((current) => current + 1);
            setSecondsLeft((current) => Math.max(0, current - 60));
            setPaceNotice("−60s");
            scheduleTimeout(() => setPaceNotice(""), 1200);

            setMistakeCell([row, column]);
            scheduleTimeout(() => setMistakeCell(null), 1000);

            // Reset combo and energy
            setCombo(0);
            if (!isBlitzMode) setBlitzEnergy(0);

            triggerShake();

            playSound("wrong", profile.settings.sound);
            if (profile.settings.vibration) {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            }
            return;
        }

        // Correct!
        setGrid((current) => {
            const next = current.map((item) => [...item]);
            next[row][column].isBlank = false;
            return next;
        });

        setBank((current) => {
            const next = [...current];
            next.splice(bankIndex, 1);
            return next;
        });
        setSelectedCell(null);
        
        // Effects
        setCombo(c => c + 1);
        if (!isBlitzMode) {
            setBlitzEnergy(e => Math.min(100, e + 25)); // 4 correct answers = blitz
        }

        playSound("correct", profile.settings.sound);
        if (profile.settings.vibration) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
    };

    const handleHint = (fromAd = false) => {
        if ((!fromAd && hintsUsed >= 2) || secondsLeft === 0 || hasWon) return;

        const emptyCells: [number, number][] = [];
        grid.forEach((row, r) => {
            row.forEach((cell, c) => {
                if (cell.isBlank) emptyCells.push([r, c]);
            });
        });

        if (emptyCells.length === 0) return;

        for (let i = emptyCells.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [emptyCells[i], emptyCells[j]] = [emptyCells[j], emptyCells[i]];
        }

        const toFill = emptyCells.slice(0, 2);

        setGrid((current) => {
            const next = current.map((item) => [...item]);
            toFill.forEach(([r, c]) => {
                next[r][c].isBlank = false;
            });
            return next;
        });

        setBank((current) => {
            let next = [...current];
            toFill.forEach(([r, c]) => {
                const val = puzzle.grid[r][c].value;
                const idx = next.indexOf(val as string);
                if (idx > -1) next.splice(idx, 1);
            });
            return next;
        });

        setHintsUsed((current) => current + 1);
    };

    const rawPrevBest = profile.mathsPuzzleBestTime?.[puzzle.level] ?? (profile.mathsPuzzleBestTime as any)?.[String(puzzle.level)];
    const prevBestTime = typeof rawPrevBest === "number" ? rawPrevBest : (rawPrevBest ? Number(rawPrevBest) : 0);

    return (
        <View style={styles.container}>
            <GameBackGuard
                onLeave={onBack}
                onBackWhenOver={hasWon ? handleClaimVictory : secondsLeft === 0 ? onBack : undefined}
            />
            <ComboDisplay combo={combo} />
            <ComboCelebration combo={combo} />

            <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
                <Pressable onPress={hasWon ? handleClaimVictory : onBack} style={styles.backButton}>
                    <Text style={styles.backText}>‹ Back</Text>
                </Pressable>
                <View style={styles.headerCenter}>
                    <Text style={styles.title}>Maths Puzzle</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                        <Text style={styles.subtitle}>Level {puzzle.level}/100</Text>
                        {prevBestTime > 0 ? (
                            <Text style={[styles.subtitle, { color: "#38BDF8", fontWeight: "900" }]}>
                                • ⏱ Best: {formatTime(prevBestTime)}
                            </Text>
                        ) : null}
                    </View>
                </View>
                <View style={styles.timer}>
                    <Text style={[styles.timerText, secondsLeft < 30 && { color: colors.error }]}>{formatTime(secondsLeft)}</Text>
                </View>
            </View>

            {paceNotice ? (
                <View style={styles.paceNoticeContainer}>
                    <Text style={styles.paceNoticeText}>{paceNotice.startsWith("+") ? paceNotice : `Penalty ${paceNotice}`}</Text>
                </View>
            ) : null}

            {/* Victory Screen */}
            {hasWon && showResult ? (
                <View style={styles.modalOverlay}>
                    <View style={styles.endCard}>
                        {/* Trophy Icon */}
                        <View style={styles.victoryIconBadge}>
                            <Ionicons name="trophy" size={38} color="#FBBF24" />
                        </View>

                        <Text style={styles.endTitle}>Level {puzzle.level} Cleared!</Text>

                        {/* Stars */}
                        <View style={styles.victoryStarsRow}>
                            {[1, 2, 3].map((starIdx) => (
                                <View key={starIdx} style={styles.victoryStarWrapper}>
                                    <Ionicons
                                        name={starIdx <= starsEarned ? "star" : "star-outline"}
                                        size={36}
                                        color={starIdx <= starsEarned ? "#FBBF24" : "rgba(255, 255, 255, 0.2)"}
                                    />
                                </View>
                            ))}
                        </View>

                        <Text style={styles.victoryBadgeSub}>
                            {starsEarned === 3
                                ? "🌟 Flawless Solve! 3 Stars!"
                                : hintsUsed > 0 && mistakes === 0
                                ? `Solved with hints: ${starsEarned} ${starsEarned === 1 ? "star" : "stars"}. No hints earns 3!`
                                : starsEarned === 2
                                ? "⚡ Great Job! 2 Stars!"
                                : "👏 Level Complete! 1 Star!"}
                        </Text>

                        {/* Stats Grid */}
                        <View style={styles.victoryStatsGrid}>
                            <View style={styles.victoryStatCard}>
                                <Text style={styles.victoryStatLabel}>⏱ Time</Text>
                                <Text style={styles.victoryStatVal}>{formatTime(finalElapsed)}</Text>
                            </View>
                            <View style={styles.victoryStatCard}>
                                <Text style={styles.victoryStatLabel}>🏆 Best</Text>
                                <Text style={[styles.victoryStatVal, { color: "#38BDF8" }]}>
                                    {formatTime(prevBestTime > 0 ? Math.min(prevBestTime, finalElapsed) : finalElapsed)}
                                </Text>
                            </View>
                            <View style={styles.victoryStatCard}>
                                <Text style={styles.victoryStatLabel}>❌ Mistakes</Text>
                                <Text style={styles.victoryStatVal}>{mistakes}</Text>
                            </View>
                            <View style={styles.victoryStatCard}>
                                <Text style={styles.victoryStatLabel}>🪙 Reward</Text>
                                <Text style={styles.victoryStatVal}>{alreadyRewarded ? "Already earned" : "+5 Tokens"}</Text>
                            </View>
                        </View>

                        {/* Actions */}
                        <View style={styles.endActions}>
                            <Pressable
                                onPress={handleClaimVictory}
                                style={[styles.endPrimaryBtn, { backgroundColor: "#FBBF24" }]}
                            >
                                <Ionicons name="arrow-forward-circle" size={22} color="#0F172A" />
                                <Text style={[styles.endPrimaryBtnText, { color: "#0F172A" }]}>{alreadyRewarded ? "Continue" : "Claim & Continue"}</Text>
                            </Pressable>

                            <Pressable
                                onPress={handlePlayAgain}
                                style={styles.endSecondaryBtn}
                            >
                                <Ionicons name="refresh" size={18} color="#FFFFFF" />
                                <Text style={styles.endSecondaryBtnText}>Play Again</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            ) : secondsLeft === 0 && showResult ? (
                /* Defeat / Time's Up Screen */
                <View style={styles.modalOverlay}>
                    <View style={[styles.endCard, styles.defeatCard]}>
                        <View style={styles.defeatIconBadge}>
                            <Ionicons name="hourglass" size={38} color="#EF4444" />
                        </View>

                        <Text style={[styles.endTitle, { color: "#EF4444" }]}>Time&apos;s Up!</Text>
                        <Text style={styles.defeatSub}>
                            You ran out of time on Level {puzzle.level}. Don&apos;t give up! {REWARDED_ADS_AVAILABLE ? "Watch a short ad for extra time or try again" : "Try again"}.
                        </Text>

                        <View style={styles.endActions}>
                            {REWARDED_ADS_AVAILABLE ? (
                                <Pressable
                                    onPress={handleWatchAdToContinue}
                                    disabled={isWatchingAd}
                                    style={[styles.endPrimaryBtn, { backgroundColor: "#F59E0B" }]}
                                >
                                    <Ionicons name="gift" size={20} color="#0F172A" />
                                    <Text style={[styles.endPrimaryBtnText, { color: "#0F172A" }]}>
                                        {isWatchingAd ? "Loading Ad..." : "Watch Ad for +60s 🎁"}
                                    </Text>
                                </Pressable>
                            ) : null}

                            <Pressable
                                onPress={handlePlayAgain}
                                style={[styles.endSecondaryBtn, { backgroundColor: "rgba(255, 255, 255, 0.12)" }]}
                            >
                                <Ionicons name="refresh" size={18} color="#FFFFFF" />
                                <Text style={styles.endSecondaryBtnText}>Try Again</Text>
                            </Pressable>

                            <Pressable
                                onPress={onBack}
                                style={{ paddingVertical: 10, alignItems: "center" }}
                            >
                                <Text style={{ color: "rgba(255, 255, 255, 0.6)", fontSize: 14, fontWeight: "700" }}>‹ Back to Levels</Text>
                            </Pressable>
                        </View>
                    </View>
                </View>
            ) : (
                <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 36 }]} showsVerticalScrollIndicator={false}>
                    <BlitzEnergyBar energy={blitzEnergy} isBlitzMode={isBlitzMode} />
                    
                    {/* Status Row: Hints & Mistakes */}
                    <View style={styles.statusRow}>
                        {/* Hints Card */}
                        <View style={[styles.statusCard, isNight ? styles.statusCardNight : styles.statusCardDay]}>
                            <View style={[styles.badgeIconContainer, isNight ? styles.badgeHintsNight : styles.badgeHintsDay]}>
                                <Ionicons name="bulb" size={20} color="#FFFFFF" />
                            </View>
                            <View style={styles.statusTextContainer}>
                                <Text style={[styles.statusLabel, isNight ? styles.statusLabelNight : styles.statusLabelDay]}>Free Hints</Text>
                                <Text style={[styles.statusValue, isNight ? styles.statusValueNight : styles.statusValueDay]}>
                                    {Math.max(0, 2 - hintsUsed)}/2
                                </Text>
                            </View>
                        </View>

                        {/* Mistakes Card */}
                        <View style={[styles.statusCard, isNight ? styles.statusCardNight : styles.statusCardDay]}>
                            <View style={[styles.badgeIconContainer, isNight ? styles.badgeMistakesNight : styles.badgeMistakesDay]}>
                                <Ionicons name="close" size={20} color="#FFFFFF" />
                            </View>
                            <View style={styles.statusTextContainer}>
                                <Text style={[styles.statusLabel, isNight ? styles.statusLabelNight : styles.statusLabelDay]}>Mistakes</Text>
                                <Text style={[styles.statusValue, isNight ? styles.statusValueNight : styles.statusValueDay]}>
                                    {mistakes}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Puzzle Board */}
                    <Animated.View style={[
                        styles.board,
                        isNight ? styles.boardNight : styles.boardDay,
                        boardAnimatedStyle,
                        isBlitzMode && { borderColor: '#F59E0B', shadowColor: '#F59E0B', shadowOpacity: 0.8, shadowRadius: 15 }
                    ]}>
                        {/* Watermark Math Glyphs in empty center */}
                        <View style={styles.watermarkLayer} pointerEvents="none">
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "18%", left: "14%", fontSize: 24 }]}>×</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "24%", left: "44%", fontSize: 18 }]}>+</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "20%", right: "22%", fontSize: 22 }]}>5</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "34%", right: "14%", fontSize: 20 }]}>×</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "48%", left: "42%", fontSize: 26 }]}>△</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "58%", left: "18%", fontSize: 24 }]}>8</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "56%", right: "16%", fontSize: 22 }]}>÷</Text>
                            <Text style={[styles.watermarkText, isNight && styles.watermarkTextNight, { top: "66%", right: "40%", fontSize: 20 }]}>5</Text>
                        </View>

                        {grid.map((row, rowIndex) => (
                            <View key={rowIndex} style={styles.row}>
                                {row.map((cell, columnIndex) => {
                                    const isSelected = selectedCell?.[0] === rowIndex && selectedCell?.[1] === columnIndex;
                                    const isMistake = mistakeCell?.[0] === rowIndex && mistakeCell?.[1] === columnIndex;
                                    const originalCell = puzzle.grid[rowIndex][columnIndex];
                                    const wasOriginallyBlank = originalCell.isBlank;

                                    if (cell.type === 'empty') {
                                        return <View key={`${rowIndex}-${columnIndex}`} style={styles.emptyCell} />;
                                    }

                                    if (cell.type === 'operator' || cell.type === 'equals') {
                                        return (
                                            <View key={`${rowIndex}-${columnIndex}`} style={[styles.cellBase, isNight ? styles.operatorCellNight : styles.operatorCellDay]}>
                                                <Text style={[styles.cellText, styles.operatorText]}>{cell.value}</Text>
                                            </View>
                                        );
                                    }

                                    // Given initial starting cell (e.g. 10 at top-left)
                                    if (cell.isGiven) {
                                        return (
                                            <View key={`${rowIndex}-${columnIndex}`} style={[styles.cellBase, isNight ? styles.givenCellNight : styles.givenCellDay]}>
                                                <Text style={[styles.cellText, isNight ? styles.givenTextNight : styles.givenTextDay]}>
                                                    {cell.value}
                                                </Text>
                                            </View>
                                        );
                                    }

                                    // Blank slot waiting for user input
                                    if (cell.isBlank) {
                                        return (
                                            <Pressable
                                                key={`${rowIndex}-${columnIndex}`}
                                                onPress={() => setSelectedCell([rowIndex, columnIndex])}
                                                style={[
                                                    styles.cellBase,
                                                    isNight ? styles.blankCellNight : styles.blankCellDay,
                                                    isSelected && (isNight ? styles.selectedCellNight : styles.selectedCellDay),
                                                    isMistake && styles.mistakeCell
                                                ]}
                                            >
                                                <View style={[styles.blankInnerBorder, isNight ? styles.blankInnerBorderNight : styles.blankInnerBorderDay]} />
                                            </Pressable>
                                        );
                                    }

                                    // Filled by user / revealed by hint (originally blank)
                                    if (wasOriginallyBlank) {
                                        return (
                                            <View key={`${rowIndex}-${columnIndex}`} style={[styles.cellBase, isNight ? styles.filledCellNight : styles.filledCellDay]}>
                                                <Text style={[styles.cellText, styles.filledCellText]}>
                                                    {cell.value}
                                                </Text>
                                            </View>
                                        );
                                    }

                                    // Fixed target / result number (e.g. 23, 32, 14, 3)
                                    return (
                                        <View key={`${rowIndex}-${columnIndex}`} style={[styles.cellBase, isNight ? styles.targetCellNight : styles.targetCellDay]}>
                                            <Text style={[styles.cellText, isNight ? styles.targetTextNight : styles.targetTextDay]}>
                                                {cell.value}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </View>
                        ))}
                    </Animated.View>

                    {/* Use Hint Button */}
                    <View style={styles.controls}>
                        <Pressable 
                            onPress={() => (hintsUsed >= 2 ? handleWatchAdForHint() : handleHint(false))} 
                            style={[
                                styles.hintButton, 
                                isNight ? styles.hintButtonNight : styles.hintButtonDay,
                                hintDisabled && styles.hintButtonDisabled
                            ]} 
                            disabled={hintDisabled}
                        >
                            <View style={[styles.hintBulbCircle, isNight ? styles.hintBulbCircleNight : styles.hintBulbCircleDay]}>
                                <Ionicons name={hintsUsed >= 2 ? "gift" : "bulb"} size={22} color="#FFFFFF" />
                            </View>
                            <Text style={[
                                styles.hintText, 
                                isNight ? styles.hintTextNight : styles.hintTextDay,
                                hintDisabled && styles.hintTextDisabled
                            ]}>
                                {isWatchingAd
                                    ? "Loading Ad..."
                                    : hintsUsed >= 2 && !REWARDED_ADS_AVAILABLE
                                        ? "No hints left"
                                        : hintsUsed >= 2
                                        ? "Watch Ad for Hint"
                                        : "Use Free Hint"}
                            </Text>
                        </Pressable>
                    </View>

                    {/* Number Selection Bank */}
                    <View style={styles.bankContainer}>
                        {bank.map((val, idx) => (
                            <Pressable 
                                key={`${idx}-${val}`} 
                                onPress={() => handleBankPress(idx, val)} 
                                style={[styles.bankItem, isNight ? styles.bankItemNight : styles.bankItemDay]}
                            >
                                <Text style={[styles.bankText, isNight ? styles.bankTextNight : styles.bankTextDay]}>{val}</Text>
                            </Pressable>
                        ))}
                    </View>

                    {/* Instruction Helper Pill */}
                    <View style={[styles.helperPill, isNight ? styles.helperPillNight : styles.helperPillDay]}>
                        <Text style={[styles.helperText, isNight ? styles.helperTextNight : styles.helperTextDay]}>
                            🍃  Select an empty green square, then choose a number below.  🍃
                        </Text>
                    </View>
                </ScrollView>
            )}
        </View>
    );
}

const useStyles = makeStyles((colors: any) => ({
    container: { flex: 1, backgroundColor: colors.surface },
    header: { 
        paddingHorizontal: 16, 
        paddingTop: 12, 
        paddingBottom: 12, 
        flexDirection: "row", 
        alignItems: "center", 
        borderBottomWidth: 1, 
        borderBottomColor: colors.divider, 
        backgroundColor: colors.surfaceSecondary 
    },
    backButton: { minWidth: 60, paddingVertical: 10 },
    backText: { color: colors.brandPrimary, fontSize: 16, fontWeight: "800" },
    headerCenter: { flex: 1, alignItems: "center" },
    title: { color: colors.onSurface, fontSize: 21, fontWeight: "900", textShadowColor: colors.brandPrimary, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 },
    subtitle: { color: colors.muted, fontSize: 11, fontWeight: "700", marginTop: 2 },
    timer: { minWidth: 64, alignItems: "flex-end" },
    timerText: { color: colors.brandPrimary, fontSize: 17, fontWeight: "900" },
    paceNoticeContainer: { position: "absolute", top: 60, right: 16, backgroundColor: colors.error, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, zIndex: 10 },
    paceNoticeText: { color: colors.onError, fontSize: 14, fontWeight: "900" },
    content: { padding: 14, paddingBottom: 36, alignItems: "center" },

    // Status Row & Cards
    statusRow: { width: "100%", maxWidth: 390, flexDirection: "row", gap: 12, marginBottom: 14 },
    statusCard: { 
        flex: 1, 
        flexDirection: "row", 
        alignItems: "center", 
        borderRadius: 20, 
        paddingVertical: 10, 
        paddingHorizontal: 12, 
        borderWidth: 2.5 
    },
    statusCardDay: { 
        backgroundColor: "#FFF6E5", 
        borderColor: "#E2B67E",
        shadowColor: "#7C4A1E",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.18,
        shadowRadius: 5,
        elevation: 4
    },
    statusCardNight: { 
        backgroundColor: "rgba(15, 23, 42, 0.88)", 
        borderColor: "rgba(56, 189, 248, 0.45)",
        shadowColor: "#38BDF8",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 6,
        elevation: 4
    },
    badgeIconContainer: { 
        width: 38, 
        height: 38, 
        borderRadius: 19, 
        alignItems: "center", 
        justifyContent: "center", 
        marginRight: 10,
        borderWidth: 1.5
    },
    badgeHintsDay: { backgroundColor: "#F59E0B", borderColor: "#D97706" },
    badgeHintsNight: { backgroundColor: "#D97706", borderColor: "#FBBF24" },
    badgeMistakesDay: { backgroundColor: "#EF4444", borderColor: "#DC2626" },
    badgeMistakesNight: { backgroundColor: "#DC2626", borderColor: "#F87171" },
    statusTextContainer: { flex: 1 },
    statusLabel: { fontSize: 12, fontWeight: "800", letterSpacing: 0.2 },
    statusLabelDay: { color: "#7C4A1E" },
    statusLabelNight: { color: "#93C5FD" },
    statusValue: { fontSize: 20, fontWeight: "900", marginTop: 1 },
    statusValueDay: { color: "#2E1C0C" },
    statusValueNight: { color: "#FFFFFF" },

    // Board & Canvas
    board: { 
        width: "100%", 
        maxWidth: 390, 
        aspectRatio: 1, 
        padding: 6, 
        borderRadius: 22, 
        borderWidth: 6, 
        gap: 5,
        position: "relative",
        overflow: "hidden"
    },
    boardDay: { 
        backgroundColor: "#0F3D6C", 
        borderColor: "#8F5024",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.35,
        shadowRadius: 10,
        elevation: 8
    },
    boardNight: { 
        backgroundColor: "#07152A", 
        borderColor: "#312E81",
        shadowColor: "#6366F1",
        shadowOffset: { width: 0, height: 5 },
        shadowOpacity: 0.5,
        shadowRadius: 12,
        elevation: 8
    },
    watermarkLayer: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 0
    },
    watermarkText: {
        position: "absolute",
        color: "rgba(255, 255, 255, 0.12)",
        fontWeight: "900"
    },
    watermarkTextNight: {
        color: "rgba(129, 140, 248, 0.15)"
    },
    row: { flex: 1, flexDirection: "row", gap: 5, zIndex: 1 },
    emptyCell: { flex: 1 },
    cellBase: { 
        flex: 1, 
        alignItems: "center", 
        justifyContent: "center", 
        borderRadius: 10, 
        borderWidth: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 2,
        elevation: 2
    },

    // Operator Cells (+, -, =)
    operatorCellDay: { backgroundColor: "#1D4ED8", borderColor: "#1E40AF" },
    operatorCellNight: { backgroundColor: "#1E3A8A", borderColor: "#3B82F6" },
    operatorText: { fontSize: 20, fontWeight: "900", color: "#FFFFFF" },

    // Initial Given Number (e.g. 10 at top-left)
    givenCellDay: { backgroundColor: "#FFF4DB", borderColor: "#DFC299" },
    givenCellNight: { backgroundColor: "#F1F5F9", borderColor: "#94A3B8" },
    givenTextDay: { color: "#0F172A", fontWeight: "900", fontSize: 18 },
    givenTextNight: { color: "#0F172A", fontWeight: "900", fontSize: 18 },

    // Target Result Numbers (23, 32, 14, 3)
    targetCellDay: { backgroundColor: "#38BDF8", borderColor: "#0284C7" },
    targetCellNight: { backgroundColor: "#0EA5E9", borderColor: "#38BDF8" },
    targetTextDay: { color: "#082F49", fontWeight: "900", fontSize: 18 },
    targetTextNight: { color: "#03182E", fontWeight: "900", fontSize: 18 },

    // Blank Target Slots (to be filled)
    blankCellDay: { backgroundColor: "#059669", borderColor: "#34D399", borderStyle: "dashed" },
    blankCellNight: { backgroundColor: "#065F46", borderColor: "#10B981", borderStyle: "dashed" },
    blankInnerBorder: { 
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        margin: 2, 
        borderRadius: 6, 
        borderWidth: 1, 
        borderStyle: "dashed", 
        borderColor: "rgba(255, 255, 255, 0.4)" 
    },
    blankInnerBorderDay: {},
    blankInnerBorderNight: { borderColor: "rgba(255, 255, 255, 0.3)" },

    // Selected Blank Slot
    selectedCellDay: { 
        backgroundColor: "#047857", 
        borderColor: "#FBBF24", 
        borderWidth: 3, 
        borderStyle: "solid",
        shadowColor: "#FBBF24",
        shadowOpacity: 0.9,
        shadowRadius: 10,
        elevation: 6
    },
    selectedCellNight: { 
        backgroundColor: "#047857", 
        borderColor: "#FBBF24", 
        borderWidth: 3, 
        borderStyle: "solid",
        shadowColor: "#FBBF24",
        shadowOpacity: 0.9,
        shadowRadius: 10,
        elevation: 6
    },

    // Mistake Flash
    mistakeCell: { 
        backgroundColor: "#DC2626", 
        borderColor: "#EF4444", 
        borderWidth: 3, 
        borderStyle: "solid",
        shadowColor: "#EF4444", 
        shadowOpacity: 0.9, 
        shadowRadius: 12,
        elevation: 6
    },

    // Correctly Filled Slot
    filledCellDay: { backgroundColor: "#059669", borderColor: "#10B981" },
    filledCellNight: { backgroundColor: "#047857", borderColor: "#34D399" },
    filledCellText: { color: "#FFFFFF", fontWeight: "900", fontSize: 18 },
    cellText: { textAlign: "center" },

    // Use Hint Button
    controls: { width: "100%", maxWidth: 390, marginTop: 14 },
    hintButton: { 
        flexDirection: "row",
        alignItems: "center", 
        justifyContent: "center",
        height: 56, 
        borderRadius: 28, 
        borderWidth: 3,
        paddingHorizontal: 20
    },
    hintButtonDay: { 
        backgroundColor: "#FBBF24", 
        borderColor: "#D97706",
        shadowColor: "#B45309",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 5,
        elevation: 6
    },
    hintButtonNight: { 
        backgroundColor: "#F59E0B", 
        borderColor: "#FCD34D",
        shadowColor: "#F59E0B",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.6,
        shadowRadius: 8,
        elevation: 6
    },
    hintButtonDisabled: { 
        backgroundColor: "#9CA3AF", 
        borderColor: "#6B7280", 
        shadowOpacity: 0, 
        elevation: 0 
    },
    hintBulbCircle: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 10,
        borderWidth: 1.5
    },
    hintBulbCircleDay: { backgroundColor: "rgba(255, 255, 255, 0.4)", borderColor: "rgba(255, 255, 255, 0.7)" },
    hintBulbCircleNight: { backgroundColor: "rgba(0, 0, 0, 0.2)", borderColor: "rgba(255, 255, 255, 0.4)" },
    hintText: { fontSize: 20, fontWeight: "900" },
    hintTextDay: { color: "#6B3308" },
    hintTextNight: { color: "#451A03" },
    hintTextDisabled: { color: "#E5E7EB" },

    // Number Selection Bank (Rack)
    bankContainer: { 
        width: "100%", 
        maxWidth: 390, 
        flexDirection: "row", 
        flexWrap: "wrap", 
        gap: 10, 
        marginTop: 18, 
        justifyContent: "center" 
    },
    bankItem: { 
        minWidth: 52, 
        minHeight: 52, 
        borderRadius: 14, 
        alignItems: "center", 
        justifyContent: "center", 
        paddingHorizontal: 12, 
        paddingVertical: 8, 
        borderWidth: 2.5
    },
    bankItemDay: { 
        backgroundColor: "#FDE68A", 
        borderColor: "#C8945A",
        shadowColor: "#8A5024",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 4
    },
    bankItemNight: { 
        backgroundColor: "#1E293B", 
        borderColor: "#6366F1",
        shadowColor: "#6366F1",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.45,
        shadowRadius: 5,
        elevation: 4
    },
    bankText: { fontSize: 22, fontWeight: "900" },
    bankTextDay: { color: "#3E200B" },
    bankTextNight: { color: "#38BDF8" },

    // Helper Instruction Pill
    helperPill: {
        maxWidth: 390,
        marginTop: 18,
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1.5,
        alignItems: "center",
        justifyContent: "center"
    },
    helperPillDay: {
        backgroundColor: "rgba(10, 32, 64, 0.88)",
        borderColor: "rgba(56, 189, 248, 0.35)"
    },
    helperPillNight: {
        backgroundColor: "rgba(15, 23, 42, 0.92)",
        borderColor: "rgba(129, 140, 248, 0.5)"
    },
    helperText: { fontSize: 12, fontWeight: "700", textAlign: "center" },
    helperTextDay: { color: "#93C5FD" },
    helperTextNight: { color: "#A5F3FC" },

    // Modal & End Game (Victory & Time's Up)
    modalOverlay: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(5, 10, 25, 0.95)",
        zIndex: 999,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 20,
    },
    endCard: {
        width: "100%",
        maxWidth: 360,
        backgroundColor: "rgba(15, 23, 42, 0.98)",
        borderRadius: 24,
        padding: 24,
        alignItems: "center",
        borderWidth: 2,
        borderColor: "#FBBF24",
        shadowColor: "#F59E0B",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.5,
        shadowRadius: 16,
        elevation: 10,
    },
    defeatCard: {
        borderColor: "#EF4444",
        shadowColor: "#EF4444",
    },
    victoryIconBadge: {
        width: 76,
        height: 76,
        borderRadius: 38,
        backgroundColor: "rgba(251, 191, 36, 0.15)",
        borderWidth: 2,
        borderColor: "#FBBF24",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    defeatIconBadge: {
        width: 76,
        height: 76,
        borderRadius: 38,
        backgroundColor: "rgba(239, 68, 68, 0.15)",
        borderWidth: 2,
        borderColor: "#EF4444",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    endTitle: {
        fontSize: 26,
        fontWeight: "900",
        color: "#FFFFFF",
        textAlign: "center",
        letterSpacing: -0.5,
        marginBottom: 6,
    },
    victoryStarsRow: {
        flexDirection: "row",
        gap: 12,
        marginVertical: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    victoryStarWrapper: {
        shadowColor: "#FBBF24",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.6,
        shadowRadius: 6,
    },
    victoryBadgeSub: {
        fontSize: 14,
        fontWeight: "800",
        color: "#FCD34D",
        textAlign: "center",
        marginBottom: 16,
    },
    defeatSub: {
        fontSize: 13.5,
        lineHeight: 20,
        fontWeight: "600",
        color: "rgba(255, 255, 255, 0.75)",
        textAlign: "center",
        marginBottom: 20,
    },
    victoryStatsGrid: {
        flexDirection: "row",
        gap: 8,
        width: "100%",
        marginBottom: 20,
    },
    victoryStatCard: {
        flex: 1,
        backgroundColor: "rgba(30, 41, 59, 0.8)",
        borderRadius: 14,
        paddingVertical: 10,
        paddingHorizontal: 6,
        alignItems: "center",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    victoryStatLabel: {
        fontSize: 11,
        fontWeight: "700",
        color: "rgba(255, 255, 255, 0.6)",
        marginBottom: 4,
    },
    victoryStatVal: {
        fontSize: 15,
        fontWeight: "900",
        color: "#FFFFFF",
    },
    endActions: {
        width: "100%",
        gap: 10,
    },
    endPrimaryBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 16,
        width: "100%",
    },
    endPrimaryBtnText: {
        fontSize: 16,
        fontWeight: "900",
    },
    endSecondaryBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 12,
        borderRadius: 16,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.15)",
        width: "100%",
    },
    endSecondaryBtnText: {
        fontSize: 14,
        fontWeight: "800",
        color: "#FFFFFF",
    },
}));

