import React, { useEffect, useRef } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import { PetArt } from "@/src/components/PetArt";
import { useCollection } from "@/src/game/collectionStore";
import { petLevel, petStage } from "@/src/game/pet";
import { AvatarId, AVATARS } from "@/src/game/types";

const SIZE = 66;
const WALK_MS = 1300;
const HOPS = 4;

/** The player's pet on the map, or the player's avatar before a pet is chosen. It hops along to the next level. */
export function PlayerCharacterToken({ avatarId, x, y, isActive }: { avatarId?: AvatarId; x: number; y: number; isActive: boolean }) {
  const { pet } = useCollection();
  const avatar = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];
  const posX = useSharedValue(x);
  const posY = useSharedValue(y);
  const hop = useSharedValue(0);
  const last = useRef({ x, y });

  useEffect(() => {
    const isFar = Math.abs(last.current.x - x) > 1 || Math.abs(last.current.y - y) > 1;
    last.current = { x, y };
    const idle = () =>
      withRepeat(withSequence(withTiming(-5, { duration: 900, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) })), -1, false);
    if (isFar && isActive) {
      const half = WALK_MS / HOPS / 2;
      const move = { duration: WALK_MS, easing: Easing.inOut(Easing.quad) };
      posX.set(withDelay(250, withTiming(x, move)));
      posY.set(withDelay(250, withTiming(y, move)));
      const jump = withSequence(withTiming(-26, { duration: half, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: half, easing: Easing.in(Easing.quad) }));
      hop.set(withDelay(250, withSequence(withRepeat(jump, HOPS, false), idle())));
    } else {
      posX.set(x);
      posY.set(y);
      hop.set(isActive ? idle() : 0);
    }
    return () => cancelAnimation(hop);
  }, [x, y, isActive, posX, posY, hop]);

  const place = useAnimatedStyle(() => ({ transform: [{ translateX: posX.get() }, { translateY: posY.get() }] }));
  const jump = useAnimatedStyle(() => ({ transform: [{ translateY: hop.get() }] }));
  // Smaller while the pet is in the air
  const shadow = useAnimatedStyle(() => ({ opacity: 0.35 + hop.get() / 90, transform: [{ scaleX: 1 + hop.get() / 60 }] }));

  return (
    <Animated.View pointerEvents="none" style={[styles.place, place]}>
      {!pet.kind && <Animated.View style={[styles.shadow, shadow]} />}
      <Animated.View style={jump}>
        {pet.kind ? (
          <PetArt kind={pet.kind} stage={petStage(petLevel(pet.xp).level)} wearing={pet.wearing} size={SIZE} />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.emoji}>{avatar.emoji}</Text>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: "absolute", left: -SIZE / 2, top: -SIZE, width: SIZE, height: SIZE, alignItems: "center", justifyContent: "flex-end", zIndex: 40 },
  shadow: { position: "absolute", bottom: 0, width: 40, height: 9, borderRadius: 20, backgroundColor: "#000000" },
  avatar: { width: 52, height: 52, borderRadius: 26, marginBottom: 6, backgroundColor: "#FFF3D6", borderWidth: 3, borderColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 29 },
});
