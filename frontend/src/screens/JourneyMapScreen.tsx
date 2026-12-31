/**
 * FunGanit Kingdom - the map: one endless path through painted realms.
 */

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LocalProfile } from "@/src/game/types";
import { CloudCurtain } from "../game/journey/components/effects";
import { DailyJourneyWidget } from "../game/journey/components/DailyJourneyWidget";
import { CARD_EDGE, INK, PLAY, PLAY_EDGE, SOFT_INK } from "../game/journey/components/kingdomStyle";
import { PrizeDialog } from "../game/journey/components/PrizeDialog";
import { SceneBackground } from "../game/journey/components/SceneBackground";
import { WorldMap } from "../game/journey/components/WorldMap";
import { Prize, starChest, STARS_PER_CHEST } from "../game/journey/kingdomRules";
import { loadKingdom, openGift, openStarChest, useKingdom } from "../game/journey/kingdomStore";
import { MODE_INFO } from "../game/journey/levelModes";
import { getCachedJourneyState, loadJourneyState } from "../game/journey/storage";
import { JourneyLevelDef, PlayerJourneyState } from "../game/journey/types";
import { getLevelDef, getWorldForLevel } from "../game/journey/worlds";
import { KingdomLoadingScreen } from "./KingdomLoadingScreen";

interface JourneyMapScreenProps {
  profile: LocalProfile;
  isActive?: boolean;
  onPlayLevel: (levelId: number) => void;
  onSpeedGate: (levelId: number) => void;
  onDailyChallenge: () => void;
  onBackHome: () => void;
  onEarnTokens: (tokens: number) => void;
}

export function JourneyMapScreen({
  profile,
  isActive = true,
  onPlayLevel,
  onSpeedGate,
  onDailyChallenge,
  onBackHome,
  onEarnTokens,
}: JourneyMapScreenProps) {
  const insets = useSafeAreaInsets();
  const kingdom = useKingdom();
  const [journeyState, setJourneyState] = useState<PlayerJourneyState | null>(() => getCachedJourneyState());
  const [showQuestDrawer, setShowQuestDrawer] = useState(false);
  const [showPortalLoader, setShowPortalLoader] = useState(true);
  const [realmInView, setRealmInView] = useState<number | null>(null);
  const [prize, setPrize] = useState<{ prize: Prize; title: string } | null>(null);
  const [isRealmOpening, setIsRealmOpening] = useState(false);
  const hasShownInitialLoaderRef = useRef(false);
  const isReturningFromLevelRef = useRef(false);
  const realmsRef = useRef<number | null>(null);

  // Load state on focus/mount
  const refreshState = useCallback(async () => {
    const s = await loadJourneyState();
    await loadKingdom(s);
    const realms = getWorldForLevel(s.highestUnlockedLevel).worldNumber;
    if (realmsRef.current !== null && realms > realmsRef.current) setIsRealmOpening(true);
    realmsRef.current = realms;
    // The saved object is changed in place, so a copy is needed to draw again
    setJourneyState({ ...s });
  }, []);

  const prevActiveRef = useRef(false);
  useEffect(() => {
    if (isActive && !prevActiveRef.current) {
      if (!hasShownInitialLoaderRef.current) {
        hasShownInitialLoaderRef.current = true;
        setShowPortalLoader(true);
      } else if (!isReturningFromLevelRef.current) {
        setShowPortalLoader(false);
      }
      isReturningFromLevelRef.current = false;
      refreshState();
    }
    prevActiveRef.current = isActive;
  }, [isActive, refreshState]);

  const currentLevelDef = journeyState ? getLevelDef(journeyState.currentLevel) : null;
  const currentWorld = journeyState ? getWorldForLevel(journeyState.currentLevel) : null;

  const handleSelectLevel = useCallback(
    (level: JourneyLevelDef) => {
      isReturningFromLevelRef.current = true;
      if (level.levelType === "speed_gate") {
        onSpeedGate(level.id);
      } else if (level.levelType === "daily_node") {
        onDailyChallenge();
      } else {
        onPlayLevel(level.id);
      }
    },
    [onSpeedGate, onDailyChallenge, onPlayLevel]
  );

  const handleBackHome = useCallback(() => {
    isReturningFromLevelRef.current = false;
    onBackHome();
  }, [onBackHome]);

  const closeCurtain = useCallback(() => setIsRealmOpening(false), []);

  const receive = (won: Prize | null, title: string) => {
    if (!won) return;
    onEarnTokens(won.tokens);
    setPrize({ prize: won, title });
  };

  const handleLoaderComplete = useCallback(() => {
    setShowPortalLoader(false);
  }, []);

  const chest = journeyState ? starChest(kingdom, journeyState.totalStars) : null;

  return (
    <View style={styles.container}>
      {journeyState && currentLevelDef && currentWorld && chest && (
        <>
          <SceneBackground worldNumber={realmInView ?? currentWorld.worldNumber} moving={isActive} />
          <WorldMap
            journeyState={journeyState}
            playerAvatar={profile.avatar}
            isActive={isActive}
            onSelectLevel={handleSelectLevel}
            onOpenGift={(levelId) => receive(openGift(levelId, Boolean(journeyState.completedLevels[levelId])), "You found a gift!")}
            onRealmInView={setRealmInView}
          />

          <View pointerEvents="box-none" style={[styles.top, { paddingTop: insets.top + 8 }]}>
            <View style={styles.topRow}>
              <Pressable accessibilityRole="button" accessibilityLabel="Home" onPress={handleBackHome} style={styles.iconBtn}>
                <Ionicons name="home" size={20} color={INK} />
              </Pressable>
              <View style={styles.pills}>
                <Text style={styles.pill}>⭐ {journeyState.totalStars}</Text>
                <Text style={styles.pill}>🪙 {profile.tokens}</Text>
                <Text style={styles.pill}>🔥 {journeyState.dailyJourney.currentStreak}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kingdom goals"
                onPress={() => setShowQuestDrawer((prev) => !prev)}
                style={[styles.iconBtn, showQuestDrawer && styles.iconBtnOn]}
              >
                <Ionicons name="flag" size={19} color={showQuestDrawer ? "#FFFFFF" : INK} />
              </Pressable>
            </View>

            {showQuestDrawer ? (
              <DailyJourneyWidget daily={journeyState.dailyJourney} weekly={journeyState.weeklyJourney} onClose={() => setShowQuestDrawer(false)} />
            ) : (
              <Pressable
                testID="star-chest"
                accessibilityRole="button"
                accessibilityLabel={chest.ready ? "Open your star chest" : `Star chest, ${chest.have} of ${STARS_PER_CHEST} stars`}
                disabled={!chest.ready}
                onPress={() => receive(openStarChest(journeyState.totalStars), "Star chest opened!")}
                style={[styles.chest, chest.ready && styles.chestReady]}
              >
                <Text style={styles.chestIcon}>🎁</Text>
                {chest.ready ? (
                  <Text style={styles.chestOpen}>Your star chest is ready. Tap to open!</Text>
                ) : (
                  <>
                    <View style={styles.chestTrack}>
                      <View style={[styles.chestFill, { width: `${(chest.have / STARS_PER_CHEST) * 100}%` }]} />
                    </View>
                    <Text style={styles.chestText}>
                      {chest.have}/{STARS_PER_CHEST} ⭐
                    </Text>
                  </>
                )}
              </Pressable>
            )}
          </View>

          <View style={[styles.dock, { bottom: Math.max(insets.bottom, 10) + 70 }]}>
            <Text style={styles.dockIcon}>{MODE_INFO[currentLevelDef.mode ?? "quiz"].icon}</Text>
            <View style={styles.dockInfo}>
              <Text style={styles.dockSmall} numberOfLines={1}>
                LEVEL {currentLevelDef.id}
              </Text>
              <Text style={styles.dockTitle} numberOfLines={2}>
                {MODE_INFO[currentLevelDef.mode ?? "quiz"].name}
              </Text>
              <Text style={styles.dockRealm} numberOfLines={1}>
                {currentWorld.name}
              </Text>
            </View>
            <Pressable
              testID="kingdom-play"
              accessibilityRole="button"
              accessibilityLabel={`Play level ${currentLevelDef.id}`}
              onPress={() => handleSelectLevel(currentLevelDef)}
              style={({ pressed }) => [styles.play, pressed && styles.playPressed]}
            >
              <Text style={styles.playText}>PLAY</Text>
              <Ionicons name="play" size={17} color="#FFFFFF" />
            </Pressable>
          </View>

          {isRealmOpening && isActive && <CloudCurtain onOpened={closeCurtain} />}
          {prize && isActive && <PrizeDialog prize={prize.prize} title={prize.title} onClose={() => setPrize(null)} />}
        </>
      )}

      {/* Cinematic Portal Loading Screen */}
      {(showPortalLoader || !journeyState) && <KingdomLoadingScreen onComplete={handleLoaderComplete} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0F172A" },
  top: { position: "absolute", top: 0, left: 0, right: 0, paddingHorizontal: 14, gap: 9, zIndex: 20 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  iconBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#FFFFFF", borderBottomWidth: 3, borderBottomColor: CARD_EDGE, alignItems: "center", justifyContent: "center" },
  iconBtnOn: { backgroundColor: PLAY, borderBottomColor: PLAY_EDGE },
  pills: { flexDirection: "row", gap: 7 },
  pill: { backgroundColor: "#FFFFFF", borderRadius: 18, overflow: "hidden", paddingHorizontal: 12, paddingVertical: 8, color: INK, fontSize: 14, fontWeight: "900" },
  chest: { flexDirection: "row", alignItems: "center", gap: 9, backgroundColor: "rgba(255, 255, 255, 0.95)", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 5 },
  chestReady: { backgroundColor: PLAY },
  chestIcon: { fontSize: 20 },
  chestTrack: { flex: 1, height: 12, borderRadius: 6, backgroundColor: "#DDE3F2", overflow: "hidden" },
  chestFill: { height: "100%", borderRadius: 6, backgroundColor: "#FF9A1F" },
  chestText: { color: INK, fontSize: 13, fontWeight: "900" },
  chestOpen: { flex: 1, color: "#FFFFFF", fontSize: 14, fontWeight: "900" },
  dock: { position: "absolute", left: 14, right: 14, backgroundColor: "#FFFFFF", borderRadius: 24, borderBottomWidth: 4, borderBottomColor: CARD_EDGE, flexDirection: "row", alignItems: "center", gap: 11, paddingLeft: 14, paddingRight: 11, paddingVertical: 10, zIndex: 25 },
  dockIcon: { fontSize: 32 },
  dockInfo: { flex: 1 },
  dockSmall: { color: PLAY_EDGE, fontSize: 11, fontWeight: "900", letterSpacing: 0.6 },
  dockTitle: { color: INK, fontSize: 17, fontWeight: "900" },
  dockRealm: { color: SOFT_INK, fontSize: 12, fontWeight: "700" },
  play: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: PLAY, borderRadius: 18, borderBottomWidth: 5, borderBottomColor: PLAY_EDGE, paddingHorizontal: 20, paddingVertical: 13 },
  playPressed: { transform: [{ translateY: 2 }], opacity: 0.92 },
  playText: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
});
