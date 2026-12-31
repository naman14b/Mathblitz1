import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image as ExpoImage } from "expo-image";
import Svg, { Path } from "react-native-svg";
import { AvatarId } from "@/src/game/types";
import { giftStatus, hasGift } from "../kingdomRules";
import { useKingdom } from "../kingdomStore";
import { JourneyLevelDef, PlayerJourneyState } from "../types";
import { getLevelDef, getWorldByNumber, getWorldForLevel, LEVELS_PER_REALM } from "../worlds";
import { INK, PURPLE, SOFT_INK } from "./kingdomStyle";
import { MapLevelNode, PulseRing } from "./MapLevelNode";
import { PlayerCharacterToken } from "./PlayerCharacterToken";

const CLOUD = require("@/assets/kingdom/cloud.webp");

const SPACING = 112;
const SIGN_GAP = 190;
const NEXT_REALM_GAP = 340;
const TOP_SPACE = 130;
const BOTTOM_SPACE = 250; // Clear of the play card and the nav bar
const REALM_HEIGHT = LEVELS_PER_REALM * SPACING + SIGN_GAP;
const ROAD_PIECE = 5; // Levels in one drawing of the road. Short pieces need less memory.
const SCROLL_STEP = 200;
const BUFFER = 700;

interface WorldMapProps {
  journeyState: PlayerJourneyState;
  playerAvatar?: AvatarId;
  isActive: boolean;
  onSelectLevel: (level: JourneyLevelDef) => void;
  onOpenGift: (levelId: number) => void;
  /** Called with the realm in the middle of the screen. */
  onRealmInView: (worldNumber: number) => void;
}

/**
 * One path from level 1 upwards. It shows every realm the player has opened, and the next
 * one behind clouds, so there is always more to come.
 */
export function WorldMap({ journeyState, playerAvatar, isActive, onSelectLevel, onOpenGift, onRealmInView }: WorldMapProps) {
  const { width: windowWidth } = useWindowDimensions();
  const [box, setBox] = useState({ width: windowWidth, height: 640 });
  const kingdom = useKingdom();
  const scrollRef = useRef<ScrollView>(null);

  const { currentLevel, highestUnlockedLevel } = journeyState;
  const openRealms = getWorldForLevel(highestUnlockedLevel).worldNumber;
  const lastLevel = openRealms * LEVELS_PER_REALM;
  const mapHeight = TOP_SPACE + NEXT_REALM_GAP + openRealms * REALM_HEIGHT + BOTTOM_SPACE;

  const place = useCallback(
    (levelId: number) => {
      const realmsAbove = openRealms - Math.ceil(levelId / LEVELS_PER_REALM);
      const fromTop = (LEVELS_PER_REALM - 1 - ((levelId - 1) % LEVELS_PER_REALM)) * SPACING;
      return {
        x: box.width / 2 + Math.min(box.width * 0.27, 170) * Math.sin(levelId * 0.72),
        y: TOP_SPACE + NEXT_REALM_GAP + realmsAbove * REALM_HEIGHT + fromTop + SPACING / 2,
      };
    },
    [box.width, openRealms]
  );

  const target = place(currentLevel);
  const targetScroll = Math.max(0, target.y - box.height * 0.5);
  const [scrollY, setScrollY] = useState(targetScroll);

  const showScroll = useCallback(
    (y: number) => {
      const step = Math.floor(Math.max(0, y) / SCROLL_STEP) * SCROLL_STEP;
      setScrollY((shown) => (shown === step ? shown : step));
      const below = (y + box.height * 0.45 - TOP_SPACE - NEXT_REALM_GAP + SIGN_GAP / 2) / REALM_HEIGHT;
      onRealmInView(Math.min(openRealms + 1, Math.max(1, openRealms - Math.floor(below))));
    },
    [box.height, onRealmInView, openRealms]
  );
  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => showScroll(e.nativeEvent.contentOffset.y), [showScroll]);

  // Go to the player: at once when the map opens or grows, and gently after a level
  const shownRef = useRef({ level: 0, realms: 0, height: 0 });
  useEffect(() => {
    const shown = shownRef.current;
    if (shown.level === currentLevel && shown.realms === openRealms && shown.height === box.height) return;
    const isStep = shown.level !== currentLevel && shown.realms === openRealms && shown.height === box.height;
    shownRef.current = { level: currentLevel, realms: openRealms, height: box.height };
    scrollRef.current?.scrollTo({ y: targetScroll, animated: isStep });
    if (!isStep) showScroll(targetScroll);
  }, [currentLevel, openRealms, box.height, targetScroll, showScroll]);

  const isNear = (y: number, margin = BUFFER) => y > scrollY - margin && y < scrollY + box.height + margin;

  const levels = useMemo(() => Array.from({ length: lastLevel }, (_, i) => i + 1), [lastLevel]);
  const nearLevels = levels.filter((id) => isNear(place(id).y));

  // The road, in pieces of a few levels
  const road = useMemo(() => {
    const pieces: { from: number; top: number; height: number; d: string }[] = [];
    for (let from = 1; from <= lastLevel; from += ROAD_PIECE) {
      const to = from + ROAD_PIECE; // Joins the next piece, or goes up into the clouds
      const points = Array.from({ length: ROAD_PIECE + 1 }, (_, i) =>
        from + i <= lastLevel ? place(from + i) : { x: box.width / 2, y: TOP_SPACE + NEXT_REALM_GAP * 0.35 }
      );
      const top = points[points.length - 1].y - 24;
      let d = `M ${points[0].x} ${points[0].y - top}`;
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const middle = (a.y + b.y) / 2 - top;
        d += ` C ${a.x} ${middle}, ${b.x} ${middle}, ${b.x} ${b.y - top}`;
      }
      pieces.push({ from: to, top, height: points[0].y - top + 24, d });
    }
    return pieces;
  }, [box.width, lastLevel, place]);

  const signs = Array.from({ length: openRealms }, (_, i) => i + 1)
    .map((number) => ({ number, y: place((number - 1) * LEVELS_PER_REALM + 1).y + SPACING / 2 + SIGN_GAP / 2 }))
    .filter(({ y }) => isNear(y));
  const next = getWorldByNumber(openRealms + 1);

  return (
    <View
      style={styles.fill}
      onLayout={({ nativeEvent: { layout } }) => {
        const size = { width: Math.round(layout.width), height: Math.round(layout.height) };
        // A hidden tab has no size
        if (size.width > 0 && size.height > 0 && (size.width !== box.width || size.height !== box.height)) setBox(size);
      }}
    >
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentOffset={{ x: 0, y: targetScroll }}
        contentContainerStyle={[styles.content, { height: mapHeight }]}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        testID="kingdom-map"
      >
        {road
          .filter((piece) => piece.top < scrollY + box.height + BUFFER && piece.top + piece.height > scrollY - BUFFER)
          .map((piece) => (
            <Svg key={piece.from} pointerEvents="none" width={box.width} height={piece.height} style={[styles.road, { top: piece.top }]}>
              <Path d={piece.d} stroke="#7A4A1E" strokeWidth={36} strokeLinecap="round" fill="none" />
              <Path d={piece.d} stroke="#FFD98A" strokeWidth={27} strokeLinecap="round" fill="none" />
              <Path d={piece.d} stroke="#FFF8E1" strokeWidth={4} strokeLinecap="round" strokeDasharray="2 14" fill="none" />
            </Svg>
          ))}

        {signs.map(({ number, y }) => {
          const world = getWorldByNumber(number);
          return (
            <View key={number} pointerEvents="none" style={[styles.sign, { top: y - SIGN_GAP / 2 }]}>
              {number > 1 && <CloudRow width={box.width} />}
              <View style={styles.board}>
                <Text style={styles.boardSmall}>REALM {number}</Text>
                <Text style={styles.boardName}>{world.name}</Text>
              </View>
            </View>
          );
        })}

        {isNear(TOP_SPACE + NEXT_REALM_GAP / 2) && (
          <View pointerEvents="none" style={[styles.next, { top: TOP_SPACE - 60 }]}>
            <CloudRow width={box.width} />
            <View style={styles.cloudsLower}>
              <CloudRow width={box.width} flipped />
            </View>
            <View style={styles.board}>
              <Text style={styles.boardSmall}>NEXT REALM</Text>
              <Text style={styles.boardName}>{next.name}</Text>
              <Text style={styles.boardHint}>Win the boss fight on level {lastLevel} to clear the clouds</Text>
            </View>
          </View>
        )}

        {nearLevels.map((id) => {
          const { x, y } = place(id);
          const isCompleted = Boolean(journeyState.completedLevels[id]);
          return (
            <React.Fragment key={id}>
              <MapLevelNode
                level={getLevelDef(id)}
                isUnlocked={id <= highestUnlockedLevel}
                isCompleted={isCompleted}
                isCurrent={id === currentLevel}
                isActive={isActive}
                stars={journeyState.starsByLevel[id] ?? 0}
                onPress={onSelectLevel}
                x={x}
                y={y}
              />
              {hasGift(id) && (
                <PathGift
                  levelId={id}
                  status={giftStatus(kingdom, id, isCompleted)}
                  isActive={isActive}
                  x={x > box.width / 2 ? Math.max(38, x - 122) : Math.min(box.width - 38, x + 122)}
                  y={y}
                  onOpen={onOpenGift}
                />
              )}
            </React.Fragment>
          );
        })}

        <PlayerCharacterToken
          key={`${openRealms}-${box.width}`}
          avatarId={playerAvatar}
          x={target.x + (target.x > box.width / 2 ? -62 : 62)}
          y={target.y + 22}
          isActive={isActive}
        />
      </ScrollView>
    </View>
  );
}

function CloudRow({ width, flipped = false }: { width: number; flipped?: boolean }) {
  const size = Math.max(230, width * 0.66);
  const shape = { width: size, height: size * 0.5625 };
  return (
    <View style={[styles.clouds, flipped && styles.flipped]}>
      <ExpoImage source={CLOUD} style={[styles.cloud, shape, { left: -size * 0.3, top: 26 }]} />
      <ExpoImage source={CLOUD} style={[styles.cloud, shape, { right: -size * 0.32, top: 6 }]} />
      <ExpoImage source={CLOUD} style={[styles.cloud, shape, { left: (width - size) / 2, top: 40, opacity: 0.94 }]} />
    </View>
  );
}

function PathGift({ levelId, status, isActive, x, y, onOpen }: { levelId: number; status: "waiting" | "ready" | "opened"; isActive: boolean; x: number; y: number; onOpen: (levelId: number) => void }) {
  return (
    <View style={[styles.gift, { left: x - 27, top: y - 27 }]}>
      {status === "ready" && isActive && <PulseRing size={54} color="#FFD84D" />}
      <Pressable
        testID={`map-gift-${levelId}`}
        accessibilityRole="button"
        accessibilityLabel={status === "opened" ? "Opened gift" : status === "ready" ? "Open your gift" : `Gift. Clear level ${levelId} to open it`}
        disabled={status !== "ready"}
        onPress={() => onOpen(levelId)}
        style={[styles.giftFace, status === "opened" && styles.giftOpened]}
      >
        <Text style={styles.giftIcon}>{status === "opened" ? "✅" : "🎁"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { overflow: "hidden" },
  road: { position: "absolute", left: 0 },
  sign: { position: "absolute", left: 0, right: 0, height: SIGN_GAP, alignItems: "center", justifyContent: "center" },
  next: { position: "absolute", left: 0, right: 0, height: 300, alignItems: "center", justifyContent: "center" },
  clouds: { ...StyleSheet.absoluteFill },
  cloudsLower: { ...StyleSheet.absoluteFill, top: 96 },
  flipped: { transform: [{ scaleX: -1 }] },
  cloud: { position: "absolute" },
  board: { backgroundColor: "#FFFFFF", borderRadius: 20, borderBottomWidth: 5, borderBottomColor: "#D9D3F5", paddingHorizontal: 22, paddingVertical: 11, alignItems: "center", maxWidth: 300 },
  boardSmall: { color: PURPLE, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  boardName: { color: INK, fontSize: 21, fontWeight: "900", textAlign: "center" },
  boardHint: { color: SOFT_INK, fontSize: 13, fontWeight: "700", textAlign: "center", marginTop: 3 },
  gift: { position: "absolute", width: 54, height: 54, alignItems: "center" },
  giftFace: { width: 54, height: 54, borderRadius: 17, backgroundColor: "#FFF3D6", borderWidth: 3, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  giftOpened: { opacity: 0.6 },
  giftIcon: { fontSize: 27 },
});
