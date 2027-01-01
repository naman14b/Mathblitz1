import { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { OutfitIcon, PetArt } from "@/src/components/PetArt";
import { ScreenHeader, SoftButton } from "@/src/components/ui";
import { addOutfit, choosePet, markPetSeen, useCollection, wearOutfit } from "@/src/game/collectionStore";
import { GROWN_LEVEL, JUNIOR_LEVEL, MAX_PET_LEVEL, Outfit, OUTFITS, petLevel, PETS, petStage, STARTER_OUTFIT } from "@/src/game/pet";
import { playSound } from "@/src/game/sounds";
import { makeStyles } from "@/src/theme";
import { useBackHandler } from "@/src/utils/useBackHandler";

type Props = {
  tokens: number;
  onBack: () => void;
  /** Takes the tokens and returns true, or returns false if the player has too few. */
  onSpendTokens: (amount: number) => boolean;
};

export function PetScreen({ tokens, onBack, onSpendTokens }: Props) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { pet } = useCollection();
  const [changing, setChanging] = useState(false);
  const [buying, setBuying] = useState<Outfit | null>(null);
  const { level, into, needed } = petLevel(pet.xp);
  const stage = petStage(level);
  const choosing = changing || !pet.kind;

  useEffect(() => markPetSeen(), []);

  const bob = useSharedValue(0);
  useEffect(() => {
    bob.value = withRepeat(withTiming(-7, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(bob);
  }, [bob]);
  const bobStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  useBackHandler(() => {
    if (!changing) return false;
    setChanging(false);
    return true;
  });

  if (choosing) {
    return (
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScreenHeader title="Choose your pet" subtitle="You can change it later and keep its level" emoji="🐾" onBack={changing ? () => setChanging(false) : onBack} />
        <ScrollView contentContainerStyle={styles.choices}>
          {PETS.map(({ kind, name }) => (
            <Pressable
              key={kind}
              testID={`pet-choose-${kind}`}
              accessibilityRole="button"
              accessibilityLabel={name}
              onPress={() => {
                playSound("levelup");
                choosePet(kind);
                setChanging(false);
              }}
              style={({ pressed }) => [styles.choice, pet.kind === kind && styles.selected, pressed && { opacity: 0.75 }]}
            >
              <View style={stage === "baby" && styles.babyChoice}>
                <PetArt kind={kind} stage={stage} wearing={pet.wearing} size={132} />
              </View>
              <Text style={styles.choiceName}>{name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    );
  }

  const name = PETS.find(({ kind }) => kind === pet.kind)?.name ?? "Your pet";
  const nextStage =
    stage === "baby" ? `Grows bigger at level ${JUNIOR_LEVEL}` : stage === "junior" ? `Fully grown at level ${GROWN_LEVEL}` : "Fully grown!";

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScreenHeader title={name} subtitle={`You have ${tokens} tokens`} emoji="🐾" onBack={onBack} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.stageCard}>
          <Animated.View style={bobStyle}>
            <PetArt kind={pet.kind!} stage={stage} wearing={pet.wearing} size={210} />
          </Animated.View>
          <View style={styles.levelRow}>
            <Text testID="pet-level" style={styles.level}>Level {level}</Text>
            <Text style={styles.sub}>{level === MAX_PET_LEVEL ? "Top level!" : `${into}/${needed}`}</Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(4, (into / needed) * 100)}%` }]} />
          </View>
          <Text style={[styles.sub, styles.center]}>{nextStage} · Every game you finish helps it grow.</Text>
        </View>

        <Text style={styles.sectionTitle}>Outfits</Text>
        <View style={styles.shop}>
          {OUTFITS.filter(({ id }) => id !== STARTER_OUTFIT || pet.owned.includes(id)).map((outfit) => {
            const owned = pet.owned.includes(outfit.id);
            const on = pet.wearing[outfit.slot] === outfit.id;
            const missing = outfit.price - tokens;
            return (
              <Pressable
                key={outfit.id}
                testID={`outfit-${outfit.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${outfit.name}. ${on ? "Take off" : owned ? "Put on" : `Buy for ${outfit.price} tokens`}`}
                disabled={!owned && missing > 0}
                onPress={() => (owned ? wearOutfit(outfit.id) : setBuying(outfit))}
                style={({ pressed }) => [styles.outfit, on && styles.selected, pressed && { opacity: 0.75 }]}
              >
                <OutfitIcon id={outfit.id} slot={outfit.slot} size={46} />
                <Text style={styles.outfitName} numberOfLines={1}>{outfit.name}</Text>
                <View style={[styles.pill, on && styles.pillOn]}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>
                    {on ? "On" : owned ? "Wear" : missing > 0 ? `🔒 ${outfit.price}` : `${outfit.price} tokens`}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <SoftButton testID="pet-change" icon="swap-horizontal" onPress={() => setChanging(true)}>Change pet</SoftButton>
      </ScrollView>

      <ConfirmDialog
        visible={buying !== null}
        title={`Buy the ${buying?.name ?? "outfit"}?`}
        message={`This costs ${buying?.price ?? 0} tokens. You have ${tokens}.`}
        confirmLabel={`Buy for ${buying?.price ?? 0} tokens`}
        cancelLabel="Not now"
        onConfirm={() => {
          if (buying && onSpendTokens(buying.price)) {
            playSound("levelup");
            addOutfit(buying.id);
          }
          setBuying(null);
        }}
        onCancel={() => setBuying(null)}
      />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  choices: { paddingHorizontal: 20, paddingBottom: 40, flexDirection: "row", flexWrap: "wrap", gap: 12 },
  choice: { flexGrow: 1, flexBasis: "45%", alignItems: "center", gap: 8, paddingVertical: 16, borderRadius: 22, backgroundColor: colors.surfaceSecondary, borderWidth: 2, borderColor: colors.border },
  selected: { borderColor: colors.brandPrimary, backgroundColor: colors.brandPrimary + "18" },
  // Baby pets leave space above them in the picture
  babyChoice: { marginTop: -22 },
  choiceName: { color: colors.onSurface, fontSize: 14, fontWeight: "900" },
  stageCard: { alignItems: "center", gap: 10, borderRadius: 24, padding: 18, backgroundColor: colors.surfaceSecondary, borderWidth: 1.5, borderColor: colors.border },
  levelRow: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  level: { color: colors.onSurface, fontSize: 18, fontWeight: "900" },
  sub: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  center: { textAlign: "center" },
  track: { width: "100%", height: 12, borderRadius: 99, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 99, backgroundColor: colors.brandPrimary },
  sectionTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "900" },
  shop: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  outfit: { flexGrow: 1, flexBasis: "30%", maxWidth: "32%", alignItems: "center", gap: 6, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 18, backgroundColor: colors.surfaceSecondary, borderWidth: 2, borderColor: colors.border },
  outfitName: { color: colors.onSurface, fontSize: 12, fontWeight: "800" },
  pill: { borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: colors.surfaceTertiary },
  pillOn: { backgroundColor: colors.brandPrimary },
  pillText: { color: colors.onSurfaceTertiary, fontSize: 11, fontWeight: "900" },
  pillTextOn: { color: colors.onBrandPrimary },
}));
