import { Ionicons } from "@expo/vector-icons";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MATHS_CATALOGUE } from "./catalogue";
import type { LocalProfile } from "@/src/game/types";
import { isMathsPuzzleUnlocked, isMathsPuzzleCompleted } from "@/src/game/storage";
import { LevelGrid, type LevelGridItem } from "@/src/components/LevelGrid";
import { makeStyles, useTheme } from "@/src/theme";
import { ASTRONAUT_HEADER } from "@/src/game/levelAssets";

type MathsPuzzlesHubProps = {
    profile: LocalProfile;
    onBack: () => void;
    onPlay: (level: number, cost: number) => void;
};

export function MathsPuzzlesHub({
    profile,
    onBack,
    onPlay,
}: MathsPuzzlesHubProps) {
    const insets = useSafeAreaInsets();
    const { colors, isNight } = useTheme();
    const styles = useStyles();

    const gameCount = MATHS_CATALOGUE.length;
    const completedCount = MATHS_CATALOGUE.filter((p) => isMathsPuzzleCompleted(profile, p.level)).length;

    const levels = useMemo<LevelGridItem[]>(
        () =>
            MATHS_CATALOGUE.map(({ level }) => {
                const unlockCost = 20 + (level - 1) * 5;
                const unlocked = level === 1 || isMathsPuzzleUnlocked(profile, level);
                const stars = Number(profile.mathsPuzzleStars?.[level]) || 0;
                const bestTime = Number(profile.mathsPuzzleBestTime?.[level]) || 0;
                return {
                    level,
                    unlocked,
                    stars,
                    bestTime,
                    completed: isMathsPuzzleCompleted(profile, level) || stars > 0 || bestTime > 0,
                    canPlay: unlocked || profile.tokens >= unlockCost,
                    unlockCost,
                };
            }),
        [profile],
    );

    return (
        <View
            style={[
                styles.root,
                {
                    paddingTop: Math.max(insets.top, 12),
                    paddingBottom: Math.max(insets.bottom, 12),
                },
            ]}
        >
            {/* Top Bar with Back, Title & Astronaut Illustration */}
            <View style={styles.headerContainer}>
                <View style={styles.topRow}>
                    <Pressable
                        onPress={onBack}
                        style={[
                            styles.backButton,
                            !isNight && styles.backButtonDay,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Back"
                    >
                        <Ionicons
                            name="arrow-back"
                            size={22}
                            color={isNight ? "#FFFFFF" : "#0F172A"}
                        />
                    </Pressable>

                    {/* Token balance pill badge */}
                    <View style={[styles.tokenPill, !isNight && styles.tokenPillDay]}>
                        <View style={[styles.tokenGem, !isNight && styles.tokenGemDay]}>
                            <Ionicons name="diamond" size={14} color={isNight ? "#FBBF24" : "#D97706"} />
                        </View>
                        <Text style={[styles.tokenPillText, !isNight && styles.tokenPillTextDay]}>{profile.tokens}</Text>
                    </View>
                </View>

                <View style={styles.heroRow}>
                    <View style={styles.heroCopy}>
                        <View style={styles.titleRow}>
                            <Text style={styles.crownEmoji}>🧩</Text>
                            <Text style={[styles.title, !isNight && styles.titleDay]}>Maths Puzzles</Text>
                        </View>
                        <Text style={[styles.subtitle, !isNight && styles.subtitleDay]}>{gameCount} puzzles • Speed arithmetic</Text>
                    </View>

                    {/* Mascot illustration */}
                    <View style={styles.mascotWrapper}>
                        <ExpoImage
                            source={ASTRONAUT_HEADER}
                            style={styles.mascotImage}
                            contentFit="cover"
                        />
                    </View>
                </View>
            </View>

            {/* Progress Section */}
            <View style={styles.progressContainer}>
                <View style={styles.progressInfoRow}>
                    <Ionicons name="star" size={15} color="#FBBF24" />
                    <Text style={[styles.progressInfoText, !isNight && styles.progressInfoTextDay]}>
                        {completedCount}/{gameCount} completed
                    </Text>
                </View>
                <View style={styles.progressTrackWrapper}>
                    <View style={[styles.progressTrack, !isNight && styles.progressTrackDay]}>
                        <View
                            style={[
                                styles.progressFill,
                                {
                                    width: `${Math.max(
                                        4,
                                        (completedCount / gameCount) * 100,
                                    )}%`,
                                },
                            ]}
                        />
                    </View>
                    <Text style={styles.trophyIcon}>🏆</Text>
                </View>
            </View>

            {/* 4-Column Levels Grid */}
            <LevelGrid
                items={levels}
                timePlacement="image"
                onPressLevel={(item) => onPlay(item.level, item.unlockCost)}
            />
        </View>
    );
}

const useStyles = makeStyles((colors) => ({
    root: {
        flex: 1,
        backgroundColor: "transparent",
    },
    headerContainer: {
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: 8,
    },
    topRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 8,
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "rgba(30, 41, 59, 0.8)",
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.12)",
    },
    backButtonDay: {
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "rgba(15, 23, 42, 0.12)",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 4,
        elevation: 2,
    },
    tokenPill: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(30, 41, 59, 0.9)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        borderWidth: 1,
        borderColor: "rgba(251, 191, 36, 0.35)",
    },
    tokenPillDay: {
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "rgba(217, 119, 6, 0.3)",
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2,
    },
    tokenGem: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: "rgba(251, 191, 36, 0.15)",
        alignItems: "center",
        justifyContent: "center",
    },
    tokenGemDay: {
        backgroundColor: "rgba(251, 191, 36, 0.2)",
    },
    tokenPillText: {
        color: "#FBBF24",
        fontSize: 14,
        fontWeight: "900",
    },
    tokenPillTextDay: {
        color: "#B45309",
    },
    heroRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 2,
    },
    heroCopy: {
        flex: 1,
        gap: 4,
    },
    titleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    crownEmoji: {
        fontSize: 22,
    },
    title: {
        color: "#FFFFFF",
        fontSize: 30,
        fontWeight: "900",
        letterSpacing: -0.5,
    },
    titleDay: {
        color: "#0F172A",
        textShadowColor: "rgba(255, 255, 255, 0.8)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 2,
    },
    subtitle: {
        color: "rgba(255, 255, 255, 0.65)",
        fontSize: 12,
        fontWeight: "600",
    },
    subtitleDay: {
        color: "#475569",
        fontWeight: "700",
    },
    mascotWrapper: {
        width: 80,
        height: 80,
        borderRadius: 40,
        overflow: "hidden",
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.4)",
        backgroundColor: "#0B1120",
        shadowColor: "#6366F1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 10,
        elevation: 6,
    },
    mascotImage: {
        width: "100%",
        height: "100%",
    },

    // Progress
    progressContainer: {
        paddingHorizontal: 16,
        marginBottom: 12,
        gap: 6,
    },
    progressInfoRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
    },
    progressInfoText: {
        color: "#FFFFFF",
        fontSize: 12,
        fontWeight: "800",
    },
    progressInfoTextDay: {
        color: "#0F172A",
    },
    progressTrackWrapper: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    progressTrack: {
        flex: 1,
        height: 10,
        borderRadius: 99,
        backgroundColor: "rgba(30, 41, 59, 0.8)",
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
    },
    progressTrackDay: {
        backgroundColor: "rgba(203, 213, 225, 0.8)",
        borderColor: "rgba(148, 163, 184, 0.4)",
    },
    progressFill: {
        height: "100%",
        borderRadius: 99,
        backgroundColor: "#38BDF8",
    },
    trophyIcon: {
        fontSize: 18,
    },
}));
