/**
 * FunGanit Kingdom - Scrollable World Map Canvas (Viewport-Windowed)
 * Features an ancient golden cobblestone viaduct bridge path,
 * lightweight native compass medallion level nodes,
 * and seamless dual-chapter support (Chapter 1: Levels 1–100, Chapter 2: Levels 101–200).
 */

import React, { useRef, useEffect, useMemo, useState, useCallback } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Path as SvgPath } from "react-native-svg";
import { JourneyLevelDef, PlayerJourneyState } from "../types";
import { WORLDS, CURATED_LEVELS, ALL_LEVELS } from "../worlds";
import { MapLevelNode } from "./MapLevelNode";
import { PlayerCharacterToken } from "./PlayerCharacterToken";
import { AvatarId } from "@/src/game/types";
import { getLevelImage } from "@/src/game/levelAssets";

interface WorldMapProps {
  journeyState: PlayerJourneyState;
  playerAvatar?: AvatarId;
  playerName?: string;
  isActive?: boolean;
  onSelectLevel: (level: JourneyLevelDef) => void;
  animatingLevelTransition?: boolean;
  onCharacterMoveComplete?: () => void;
}

const NODE_VERTICAL_SPACING = 120;
const WORLD_GATEWAY_GAP = 230; // Dedicated clearance for World Gateway Heading
const MAP_PADDING_TOP = 80;
const MAP_PADDING_BOTTOM = 280; // Clearance for floating continue dock and bottom nav bar
const SCROLL_BUCKET_PX = 400; // Quantize scroll updates to prevent per-pixel React re-renders
const VIEWPORT_BUFFER_PX = 1600; // Generous buffer above & below screen for seamless scrolling

const WORLD_EMOJIS: Record<string, string> = {
  number_forest: "🌲",
  fraction_valley: "🏞️",
  percentage_city: "🏙️",
  algebra_mountain: "⛰️",
  geometry_castle: "🏰",
  crystal_matrix: "🔮",
  proportion_canyon: "⚖️",
  merchant_citadel: "💰",
  master_spire: "⏳",
  infinity_sanctum: "👑",
  infinite_cosmos: "🌌",
};

const WORLD_DECORS: Record<string, Array<{ icon: string; top: number; left?: number; right?: number }>> = {
  number_forest: [
    { icon: "🌲", top: 120, left: 20 },
    { icon: "✨", top: 300, right: 30 },
    { icon: "🪵", top: 600, left: 35 },
    { icon: "🌲", top: 900, right: 25 },
    { icon: "🍄", top: 1300, left: 25 },
    { icon: "✨", top: 1700, right: 30 },
    { icon: "🌲", top: 2100, left: 20 },
  ],
  fraction_valley: [
    { icon: "💎", top: 120, right: 25 },
    { icon: "🌊", top: 350, left: 30 },
    { icon: "🔮", top: 700, right: 35 },
    { icon: "💎", top: 1100, left: 20 },
    { icon: "🌊", top: 1500, right: 30 },
    { icon: "🔮", top: 1900, left: 25 },
  ],
  percentage_city: [
    { icon: "🏙️", top: 120, left: 25 },
    { icon: "🪙", top: 380, right: 30 },
    { icon: "⚡", top: 750, left: 35 },
    { icon: "🏬", top: 1200, right: 20 },
    { icon: "🪙", top: 1650, left: 30 },
    { icon: "🏙️", top: 2050, right: 25 },
  ],
  algebra_mountain: [
    { icon: "⛰️", top: 120, right: 30 },
    { icon: "☁️", top: 360, left: 20 },
    { icon: "🏛️", top: 720, right: 35 },
    { icon: "⛰️", top: 1150, left: 30 },
    { icon: "☁️", top: 1600, right: 25 },
    { icon: "🏛️", top: 2000, left: 35 },
  ],
  geometry_castle: [
    { icon: "🏰", top: 120, left: 30 },
    { icon: "📐", top: 400, right: 25 },
    { icon: "🛡️", top: 800, left: 20 },
    { icon: "🏰", top: 1250, right: 35 },
    { icon: "⚔️", top: 1700, left: 25 },
    { icon: "👑", top: 2100, right: 30 },
  ],
  crystal_matrix: [
    { icon: "🔮", top: 120, left: 25 },
    { icon: "⚡", top: 400, right: 30 },
    { icon: "💠", top: 850, left: 30 },
    { icon: "🔮", top: 1300, right: 25 },
    { icon: "💎", top: 1750, left: 20 },
    { icon: "⚡", top: 2100, right: 35 },
  ],
  proportion_canyon: [
    { icon: "⚖️", top: 120, right: 30 },
    { icon: "🌊", top: 400, left: 25 },
    { icon: "⛰️", top: 850, right: 25 },
    { icon: "⚖️", top: 1300, left: 30 },
    { icon: "🕊️", top: 1750, right: 35 },
    { icon: "🌊", top: 2100, left: 25 },
  ],
  merchant_citadel: [
    { icon: "💰", top: 120, left: 30 },
    { icon: "🪙", top: 400, right: 25 },
    { icon: "🏛️", top: 850, left: 20 },
    { icon: "💰", top: 1300, right: 35 },
    { icon: "🏬", top: 1750, left: 25 },
    { icon: "🪙", top: 2100, right: 30 },
  ],
  master_spire: [
    { icon: "⏳", top: 120, right: 25 },
    { icon: "🌌", top: 400, left: 30 },
    { icon: "🌀", top: 850, right: 35 },
    { icon: "⏳", top: 1300, left: 20 },
    { icon: "⚡", top: 1750, right: 30 },
    { icon: "🌌", top: 2100, left: 25 },
  ],
  infinity_sanctum: [
    { icon: "👑", top: 120, left: 25 },
    { icon: "🌌", top: 400, right: 30 },
    { icon: "✨", top: 850, left: 35 },
    { icon: "🪐", top: 1300, right: 20 },
    { icon: "👑", top: 1750, left: 30 },
    { icon: "✨", top: 2100, right: 25 },
  ],
};

export function WorldMap({
  journeyState,
  playerAvatar,
  playerName,
  isActive = true,
  onSelectLevel,
  animatingLevelTransition = false,
  onCharacterMoveComplete,
}: WorldMapProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [containerWidth, setContainerWidth] = useState<number>(() => Math.min(windowWidth, 540));
  const mapWidth = containerWidth > 0 ? containerWidth : Math.min(windowWidth, 540);
  const scrollViewRef = useRef<ScrollView>(null);

  // Chapter 2 unlocks after finishing Level 100
  const isChapter2Unlocked = journeyState.highestUnlockedLevel > 100;
  const [selectedChapter, setSelectedChapter] = useState<1 | 2>(() => {
    return journeyState.currentLevel > 100 ? 2 : 1;
  });

  // Automatically flip to Chapter 2 when level advances beyond 100
  useEffect(() => {
    if (journeyState.currentLevel > 100 && selectedChapter !== 2) {
      setSelectedChapter(2);
    }
  }, [journeyState.currentLevel, selectedChapter]);

  const activeWorlds = useMemo(() => {
    return selectedChapter === 1
      ? WORLDS.filter((w) => w.worldNumber <= 5)
      : WORLDS.filter((w) => w.worldNumber > 5 && w.worldNumber <= 10);
  }, [selectedChapter]);

  const activeLevels = useMemo(() => {
    const fullList = ALL_LEVELS && ALL_LEVELS.length > 0 ? ALL_LEVELS : CURATED_LEVELS;
    return selectedChapter === 1
      ? fullList.filter((l) => l.id <= 100)
      : fullList.filter((l) => l.id > 100 && l.id <= 200);
  }, [selectedChapter]);

  // Compute non-overlapping (x, y) coordinates for all levels and world banners of active chapter
  const { levelPositions, worldLayouts, totalMapHeight } = useMemo(() => {
    const levelPosMap = new Map<number, { x: number; y: number }>();
    const worldLayoutMap = new Map<
      string,
      { bannerY: number; topY: number; bottomY: number; height: number }
    >();

    const sortedWorlds = [...activeWorlds].sort((a, b) => b.worldNumber - a.worldNumber);
    let currentY = MAP_PADDING_TOP + 30;

    for (const world of sortedWorlds) {
      const startLevel = world.levelsRange[0];
      const endLevel = world.levelsRange[1];

      const bannerY = currentY + (WORLD_GATEWAY_GAP - 90) / 2;
      const worldTopY = currentY;
      currentY += WORLD_GATEWAY_GAP;

      for (let lvl = endLevel; lvl >= startLevel; lvl--) {
        const x = 0.5 + 0.28 * Math.sin(lvl * 0.72);
        levelPosMap.set(lvl, { x, y: currentY });
        currentY += NODE_VERTICAL_SPACING;
      }

      const worldBottomY = currentY;
      worldLayoutMap.set(world.id, {
        bannerY,
        topY: worldTopY,
        bottomY: worldBottomY,
        height: worldBottomY - worldTopY + 20,
      });
    }

    const calculatedTotalHeight = currentY + MAP_PADDING_BOTTOM;
    return {
      levelPositions: levelPosMap,
      worldLayouts: worldLayoutMap,
      totalMapHeight: calculatedTotalHeight,
    };
  }, [activeWorlds]);

  const isCharacterInThisChapter =
    (selectedChapter === 1 && journeyState.currentLevel <= 100) ||
    (selectedChapter === 2 && journeyState.currentLevel > 100);

  const fallbackLevel = selectedChapter === 1 ? 1 : 101;
  const targetLevelId = isCharacterInThisChapter ? journeyState.currentLevel : fallbackLevel;
  const currentLevelPos = levelPositions.get(targetLevelId) || {
    x: 0.5,
    y: totalMapHeight - 200,
  };

  // Pre-calculate initial scroll offset so ScrollView opens immediately at player's level
  const initialOffset = useMemo(() => {
    const pos = levelPositions.get(targetLevelId);
    return {
      x: 0,
      y: pos ? Math.max(0, pos.y - 320) : totalMapHeight - 800,
    };
  }, [levelPositions, targetLevelId, totalMapHeight]);

  // Quantized scroll Y for lightweight viewport windowing (avoids mounting 100 off-screen items at once)
  const [scrollBucketY, setScrollBucketY] = useState<number>(() =>
    Math.floor(initialOffset.y / SCROLL_BUCKET_PX) * SCROLL_BUCKET_PX
  );

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const bucket = Math.floor(Math.max(0, y) / SCROLL_BUCKET_PX) * SCROLL_BUCKET_PX;
    setScrollBucketY((prev) => (prev === bucket ? prev : bucket));
  }, []);

  const prevLevelRef = useRef(journeyState.currentLevel);
  const prevChapterRef = useRef(selectedChapter);
  const hasPerformedInitialScrollRef = useRef(false);

  // Android ScrollView ignores contentOffset on mount — jump once after layout
  const handleContainerLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number } } }) => {
      const w = Math.round(e.nativeEvent.layout.width);
      if (w > 0 && Math.abs(w - containerWidth) > 2) {
        setContainerWidth(w);
      }
      if (!hasPerformedInitialScrollRef.current && scrollViewRef.current) {
        hasPerformedInitialScrollRef.current = true;
        scrollViewRef.current.scrollTo({
          y: initialOffset.y,
          animated: false,
        });
      }
    },
    [containerWidth, initialOffset.y]
  );

  // Smooth scroll on level advancement or chapter change
  useEffect(() => {
    if (prevLevelRef.current !== journeyState.currentLevel || prevChapterRef.current !== selectedChapter) {
      prevLevelRef.current = journeyState.currentLevel;
      prevChapterRef.current = selectedChapter;
      const pos = levelPositions.get(targetLevelId);
      if (pos && scrollViewRef.current) {
        const nextY = Math.max(0, pos.y - 320);
        setScrollBucketY(Math.floor(nextY / SCROLL_BUCKET_PX) * SCROLL_BUCKET_PX);
        scrollViewRef.current.scrollTo({
          y: nextY,
          animated: true,
        });
      }
    }
  }, [journeyState.currentLevel, levelPositions, selectedChapter, targetLevelId]);

  const minVisibleY = scrollBucketY - VIEWPORT_BUFFER_PX;
  const maxVisibleY = scrollBucketY + windowHeight + VIEWPORT_BUFFER_PX;

  // Generate streamlined per-world SVG Bezier paths (3 layers instead of 6 for smoother rendering)
  const worldViaductSegments = useMemo(() => {
    const segments: Array<{ worldId: string; topY: number; height: number; d: string }> = [];
    const maxChapterLevel = selectedChapter === 1 ? 100 : 200;

    for (const world of activeWorlds) {
      const startLevel = world.levelsRange[0];
      const endLevel = world.levelsRange[1];
      const maxLevel = endLevel < maxChapterLevel ? endLevel + 1 : endLevel;

      let minY = Infinity;
      let maxY = -Infinity;

      for (let lvl = startLevel; lvl <= maxLevel; lvl++) {
        const p = levelPositions.get(lvl);
        if (p) {
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }

      if (minY === Infinity || maxY === -Infinity) continue;

      const segmentTopY = Math.max(0, minY - 30);
      const segmentHeight = maxY - minY + 140;

      let d = "";
      for (let lvl = startLevel; lvl < maxLevel; lvl++) {
        const p1 = levelPositions.get(lvl);
        const p2 = levelPositions.get(lvl + 1);
        if (!p1 || !p2) continue;

        const x1 = p1.x * mapWidth;
        const y1 = p1.y + 35 - segmentTopY;
        const x2 = p2.x * mapWidth;
        const y2 = p2.y + 35 - segmentTopY;

        const cy1 = y1 - (y1 - y2) * 0.5;
        const cx1 = x1;
        const cy2 = y2 + (y1 - y2) * 0.5;
        const cx2 = x2;

        if (lvl === startLevel) {
          d += `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2} `;
        } else {
          d += `C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2} `;
        }
      }

      segments.push({
        worldId: world.id,
        topY: segmentTopY,
        height: segmentHeight,
        d,
      });
    }

    return segments;
  }, [activeWorlds, levelPositions, mapWidth, selectedChapter]);

  // Filter worlds, viaducts, and level nodes to active viewport window
  const visibleWorlds = useMemo(
    () =>
      activeWorlds.filter((world) => {
        const layout = worldLayouts.get(world.id);
        if (!layout) return false;
        return layout.bottomY >= minVisibleY && layout.topY <= maxVisibleY;
      }),
    [activeWorlds, worldLayouts, minVisibleY, maxVisibleY]
  );

  const visibleViaducts = useMemo(
    () =>
      worldViaductSegments.filter((seg) => {
        if (!seg.d) return false;
        return seg.topY + seg.height >= minVisibleY && seg.topY <= maxVisibleY;
      }),
    [worldViaductSegments, minVisibleY, maxVisibleY]
  );

  const visibleLevels = useMemo(
    () =>
      activeLevels.filter((level) => {
        const pos = levelPositions.get(level.id);
        if (!pos) return false;
        return pos.y >= minVisibleY && pos.y <= maxVisibleY;
      }),
    [activeLevels, levelPositions, minVisibleY, maxVisibleY]
  );

  return (
    <View
      style={styles.wrapper}
      onLayout={handleContainerLayout}
    >
      {/* Chapter Selection Bar */}
      <View style={styles.chapterBarContainer}>
        <View style={styles.chapterBar}>
          <Pressable
            onPress={() => setSelectedChapter(1)}
            style={[styles.chapterBtn, selectedChapter === 1 && styles.chapterBtnActive]}
          >
            <Text style={[styles.chapterBtnText, selectedChapter === 1 && styles.chapterBtnTextActive]}>
              👑 Chapter 1 (1–100)
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              if (isChapter2Unlocked) {
                setSelectedChapter(2);
              }
            }}
            style={[
              styles.chapterBtn,
              selectedChapter === 2 && styles.chapterBtnActive,
              !isChapter2Unlocked && styles.chapterBtnLocked,
            ]}
          >
            <Text style={[styles.chapterBtnText, selectedChapter === 2 && styles.chapterBtnTextActive]}>
              {isChapter2Unlocked ? "🌌 Chapter 2 (101–200)" : "🔒 Chapter 2 (Locked)"}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollViewRef}
        style={styles.scrollView}
        contentOffset={initialOffset}
        contentContainerStyle={[styles.mapContainer, { height: totalMapHeight }]}
        showsVerticalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={100}
      >
        {/* Layer 1: Visible World Realms Theme Background Artworks */}
        {visibleWorlds.map((world) => {
          const layout = worldLayouts.get(world.id);
          if (!layout) return null;

          const imgIdx = ((world.worldNumber - 1) % 5) + 1;
          const worldThemeImage = getLevelImage(imgIdx);
          const decors = WORLD_DECORS[world.id] || [];

          return (
            <View
              key={world.id}
              style={[
                styles.worldSectionContainer,
                {
                  top: layout.topY,
                  height: layout.height,
                },
              ]}
            >
              <ExpoImage
                source={worldThemeImage}
                style={styles.worldThemeImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />

              <LinearGradient
                colors={[
                  "rgba(15, 23, 42, 0.40)",
                  "rgba(15, 23, 42, 0.15)",
                  "rgba(15, 23, 42, 0.50)",
                ]}
                style={styles.worldGradientBg}
              >
                <View style={styles.environmentEmbellishments} pointerEvents="none">
                  {decors.map((d, idx) => (
                    <Text
                      key={idx}
                      style={[
                        styles.decorIcon,
                        { top: d.top, left: d.left, right: d.right },
                      ]}
                    >
                      {d.icon}
                    </Text>
                  ))}
                </View>
              </LinearGradient>
            </View>
          );
        })}

        {/* Layer 2: Streamlined 3-Layer Golden Viaduct Bridge Path */}
        {visibleViaducts.map((segment) => (
          <Svg
            key={`viaduct_${segment.worldId}`}
            style={[
              styles.svgPathOverlay,
              {
                top: segment.topY,
                height: segment.height,
                width: mapWidth,
              },
            ]}
            width={mapWidth}
            height={segment.height}
            viewBox={`0 0 ${mapWidth} ${segment.height}`}
          >
            {/* Outer stone viaduct foundation */}
            <SvgPath
              d={segment.d}
              stroke="#1E293B"
              strokeWidth={20}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Golden cobblestone road surface */}
            <SvgPath
              d={segment.d}
              stroke="#D97706"
              strokeWidth={12}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Radiant dashed central energy spine */}
            <SvgPath
              d={segment.d}
              stroke="#FEF08A"
              strokeWidth={3}
              strokeDasharray="8,8"
              strokeLinecap="round"
              fill="none"
              opacity={0.95}
            />
          </Svg>
        ))}

        {/* Layer 3: Visible World Gateway Archways */}
        {visibleWorlds.map((world) => {
          const layout = worldLayouts.get(world.id);
          if (!layout) return null;
          const worldEmoji = WORLD_EMOJIS[world.id] || "✨";

          return (
            <View
              key={`gateway_${world.id}`}
              style={[styles.worldGatewayArch, { top: layout.bannerY }]}
              pointerEvents="none"
            >
              <View style={[styles.gatewayFrame, { borderColor: world.palette.accent }]}>
                <View style={[styles.emblemBadge, { backgroundColor: world.palette.primary }]}>
                  <Text style={styles.emblemText}>{worldEmoji}</Text>
                </View>

                <View style={styles.gatewayInfo}>
                  <View style={styles.worldTagRow}>
                    <Text style={styles.worldTagLine}>❖</Text>
                    <Text style={styles.worldTagText}>
                      REALM {world.worldNumber} • {world.worldNumber <= 5 ? "CHAPTER 1" : "CHAPTER 2"}
                    </Text>
                    <Text style={styles.worldTagLine}>❖</Text>
                  </View>
                  <Text style={styles.worldTitleText}>{world.name.toUpperCase()}</Text>
                  <Text style={styles.worldSubtitleText}>{world.subtitle}</Text>
                </View>
              </View>
            </View>
          );
        })}

        {/* Layer 4: Visible Level Nodes (Lightweight Native Compass Medallions) */}
        {visibleLevels.map((level) => {
          const pos = levelPositions.get(level.id);
          if (!pos) return null;

          const isUnlocked = level.id <= journeyState.highestUnlockedLevel;
          const isCompleted = Boolean(journeyState.completedLevels[level.id]);
          const isCurrent = level.id === journeyState.currentLevel;
          const stars = journeyState.starsByLevel[level.id] || 0;

          return (
            <MapLevelNode
              key={level.id}
              level={level}
              isUnlocked={isUnlocked}
              isCompleted={isCompleted}
              isCurrent={isCurrent}
              isActive={isActive}
              stars={stars}
              onPress={onSelectLevel}
              x={pos.x}
              y={pos.y}
            />
          );
        })}

        {/* Layer 5: Animated Character Avatar Token */}
        {isCharacterInThisChapter && (
          <PlayerCharacterToken
            targetXPercent={currentLevelPos.x}
            targetY={currentLevelPos.y}
            containerWidth={mapWidth}
            avatarId={playerAvatar}
            playerName={playerName}
            isMoving={animatingLevelTransition}
            isActive={isActive}
            onMovementComplete={onCharacterMoveComplete}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  chapterBarContainer: {
    position: "absolute",
    top: 10,
    left: 0,
    right: 0,
    zIndex: 20,
    alignItems: "center",
    paddingHorizontal: 16,
  },
  chapterBar: {
    flexDirection: "row",
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    borderRadius: 24,
    padding: 4,
    borderWidth: 1.5,
    borderColor: "rgba(245, 158, 11, 0.35)",
  },
  chapterBtn: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
  },
  chapterBtnActive: {
    backgroundColor: "#F59E0B",
  },
  chapterBtnLocked: {
    opacity: 0.5,
  },
  chapterBtnText: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  chapterBtnTextActive: {
    color: "#0F172A",
  },
  scrollView: {
    flex: 1,
  },
  mapContainer: {
    position: "relative",
    width: "100%",
  },
  svgPathOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    zIndex: 2,
    pointerEvents: "none",
  },
  worldSectionContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    overflow: "hidden",
  },
  worldThemeImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: "100%",
    height: "100%",
    opacity: 0.9,
  },
  worldGradientBg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  worldGatewayArch: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 10,
    paddingHorizontal: 20,
  },
  gatewayFrame: {
    backgroundColor: "rgba(15, 23, 42, 0.94)",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 22,
    borderWidth: 1.5,
    maxWidth: 360,
    width: "92%",
  },
  emblemBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  emblemText: {
    fontSize: 22,
  },
  gatewayInfo: {
    flex: 1,
  },
  worldTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  worldTagLine: {
    color: "#F59E0B",
    fontSize: 8,
  },
  worldTagText: {
    color: "#F59E0B",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  worldTitleText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.8,
    marginTop: 1,
  },
  worldSubtitleText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1,
  },
  environmentEmbellishments: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  decorIcon: {
    position: "absolute",
    fontSize: 26,
    opacity: 0.45,
  },
});
