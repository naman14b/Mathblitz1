import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { Sparks } from "../components/effects";
import { CARD_EDGE, INK, PLAY, PLAY_EDGE } from "../components/kingdomStyle";
import { makePairs, pairQuestion, shuffled, Sum, topicForLevel } from "../levelModes";
import { BoardProps, useAfter } from "./board";
import { PromptCard } from "./PromptCard";

const COLUMNS = 3;
const FLY_MS = 280;

type Tile = { id: number; pair: number; label: string; isSum: boolean };

/** Tiles with sums and answers. Two that belong together fly to each other and vanish. */
export function MatchBoard({ level, paused, hints, onAnswer }: BoardProps) {
  const [pairs] = useState<Sum[]>(() => makePairs(topicForLevel(level.id), level.difficulty, level.questionCount));
  const [tiles] = useState<Tile[]>(() =>
    shuffled(pairs.flatMap((pair, i) => [{ pair: i, label: pair.text, isSum: true }, { pair: i, label: pair.answer, isSum: false }])).map((tile, id) => ({ ...tile, id }))
  );
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number[]>([]);
  const [hinted, setHinted] = useState({ hints: 0, pair: -1 });

  if (hints !== hinted.hints) {
    const open = chosen !== null ? tiles[chosen].pair : pairs.findIndex((_, i) => !found.includes(i));
    setHinted({ hints, pair: open });
  }
  useAfter(wrong.length > 0, false, 450, () => setWrong([]));

  const tap = (tile: Tile) => {
    if (paused || found.includes(tile.pair) || wrong.length > 0) return;
    if (chosen === null || tiles[chosen].isSum === tile.isSum) {
      setChosen(chosen === tile.id ? null : tile.id);
      return;
    }
    const [sum, answer] = tile.isSum ? [tile, tiles[chosen]] : [tiles[chosen], tile];
    const pair = pairs[sum.pair];
    if (sum.pair === answer.pair) setFound((all) => [...all, sum.pair]);
    else setWrong([sum.id, answer.id]);
    setChosen(null);
    onAnswer(pairQuestion(level.id, pair, answer.label), answer.label);
  };

  const rows = Math.ceil(tiles.length / COLUMNS);
  const cell = size && { width: size.width / COLUMNS, height: Math.min(size.height / rows, 112) };
  const top = size && cell ? (size.height - cell.height * rows) / 2 : 0;
  const centre = (id: number) => (cell ? { x: ((id % COLUMNS) + 0.5) * cell.width, y: top + (Math.floor(id / COLUMNS) + 0.5) * cell.height } : { x: 0, y: 0 });

  return (
    <>
      <PromptCard small="Match the pairs" text="Tap a sum, then its answer" />
      <View style={styles.board} testID="match-board" onLayout={({ nativeEvent: { layout } }) => setSize({ width: layout.width, height: layout.height })}>
        {cell &&
          tiles.map((tile) => {
            const here = centre(tile.id);
            const partner = centre(tiles.find((other) => other.pair === tile.pair && other.id !== tile.id)!.id);
            return (
              <TileView
                key={tile.id}
                tile={tile}
                x={here.x}
                y={here.y}
                width={cell.width - 10}
                height={cell.height - 14}
                flyX={(partner.x - here.x) / 2}
                flyY={(partner.y - here.y) / 2}
                isChosen={chosen === tile.id}
                isFound={found.includes(tile.pair)}
                isWrong={wrong.includes(tile.id)}
                isHinted={hinted.pair === tile.pair}
                onTap={() => tap(tile)}
              />
            );
          })}
        {cell &&
          found.map((pair) => {
            const [a, b] = tiles.filter((tile) => tile.pair === pair).map((tile) => centre(tile.id));
            return <Sparks key={pair} x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} delay={FLY_MS - 30} count={18} reach={86} />;
          })}
      </View>
    </>
  );
}

type TileViewProps = {
  tile: Tile;
  x: number;
  y: number;
  width: number;
  height: number;
  flyX: number;
  flyY: number;
  isChosen: boolean;
  isFound: boolean;
  isWrong: boolean;
  isHinted: boolean;
  onTap: () => void;
};

function TileView({ tile, x, y, width, height, flyX, flyY, isChosen, isFound, isWrong, isHinted, onTap }: TileViewProps) {
  const enter = useSharedValue(0);
  const lift = useSharedValue(0);
  const fly = useSharedValue(0);
  const shake = useSharedValue(0);

  useEffect(() => {
    enter.set(withDelay(tile.id * 35, withSpring(1, { damping: 14 })));
  }, [enter, tile.id]);
  useEffect(() => {
    lift.set(withSpring(isChosen ? 1 : 0, { damping: 14, stiffness: 220 }));
  }, [isChosen, lift]);
  useEffect(() => {
    if (isFound) fly.set(withTiming(1, { duration: FLY_MS, easing: Easing.in(Easing.back(1.4)) }));
  }, [fly, isFound]);
  useEffect(() => {
    const to = (value: number) => withTiming(value, { duration: 55 });
    if (isWrong) shake.set(withSequence(to(-1), to(1), to(-0.7), to(0.7), to(0)));
  }, [isWrong, shake]);

  const style = useAnimatedStyle(() => ({
    opacity: fly.get() >= 1 ? 0 : 1,
    transform: [
      { translateX: fly.get() * flyX + shake.get() * 8 },
      { translateY: fly.get() * flyY - lift.get() * 7 },
      { scale: enter.get() * (1 + lift.get() * 0.06) * (1 - Math.max(0, fly.get()) * 0.35) },
    ],
  }));

  return (
    <Animated.View pointerEvents={isFound ? "none" : "auto"} style={[styles.place, { left: x - width / 2, top: y - height / 2, width, height, zIndex: isFound || isChosen ? 5 : 1 }, style]}>
      <Pressable
        testID={`tile-${tile.pair}-${tile.isSum ? "sum" : "answer"}`}
        accessibilityRole="button"
        accessibilityState={{ selected: isChosen }}
        onPress={onTap}
        style={[styles.tile, tile.isSum ? styles.sum : styles.answer, isHinted && styles.hinted, (isChosen || isFound) && styles.chosen, isWrong && styles.wrong]}
      >
        <Text style={[styles.label, (isChosen || isFound || isWrong) && styles.labelOn]} numberOfLines={2} adjustsFontSizeToFit>
          {tile.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: { flex: 1, marginHorizontal: 10 },
  place: { position: "absolute" },
  tile: { flex: 1, borderRadius: 18, borderWidth: 3, borderBottomWidth: 7, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 },
  sum: { backgroundColor: "#FFFFFF", borderColor: CARD_EDGE },
  answer: { backgroundColor: "#FFF0C2", borderColor: "#E9C15A" },
  hinted: { borderColor: "#22B573" },
  chosen: { backgroundColor: PLAY, borderColor: PLAY_EDGE },
  wrong: { backgroundColor: "#EF4444", borderColor: "#A61E1E" },
  label: { color: INK, fontSize: 19, fontWeight: "900", textAlign: "center" },
  labelOn: { color: "#FFFFFF" },
});
