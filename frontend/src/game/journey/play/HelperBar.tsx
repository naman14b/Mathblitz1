import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ConfirmDialog } from "@/src/components/ConfirmDialog";
import { REWARDED_ADS_AVAILABLE } from "@/src/services/ads";
import { useRewardAd } from "@/src/services/useRewardAd";
import { CARD_EDGE, INK, PLAY, PURPLE } from "../components/kingdomStyle";
import { HELPER_IDS, HelperId, HELPERS } from "../kingdomRules";
import { addHelpers, useKingdom } from "../kingdomStore";

type HelperBarProps = {
  tokens: number;
  /** Helpers that would do nothing right now. */
  useless: Record<HelperId, boolean>;
  isAsking: boolean;
  onAsking: (isAsking: boolean) => void;
  onUse: (id: HelperId) => void;
  onSpend: (tokens: number) => void;
};

/** Freeze, Hint and Heart. With none left, a tap offers one for tokens, or for an ad once a level. */
export function HelperBar({ tokens, useless, isAsking, onAsking, onUse, onSpend }: HelperBarProps) {
  const { helpers } = useKingdom();
  const [buying, setBuying] = useState<HelperId>("hint");
  const [hadFreeOne, setHadFreeOne] = useState(false);
  const ad = useRewardAd();
  const offer = HELPERS[buying];
  const missing = offer.price - tokens;

  const tap = (id: HelperId) => {
    if (useless[id]) return;
    if (helpers[id] > 0) {
      addHelpers(id, -1);
      onUse(id);
    } else {
      setBuying(id);
      onAsking(true);
    }
  };

  // The question stays open during the ad, which keeps the level paused
  const getFreeOne = () =>
    ad.watch(() => {
      setHadFreeOne(true);
      onAsking(false);
      onUse(buying);
    });
  const close = () => {
    if (!ad.isLoading) onAsking(false);
  };

  return (
    <View style={styles.bar}>
      {HELPER_IDS.map((id) => {
        const helper = HELPERS[id];
        const count = helpers[id];
        return (
          <Pressable
            key={id}
            testID={`helper-${id}`}
            accessibilityRole="button"
            accessibilityLabel={`${helper.name}: ${helper.does}. ${count > 0 ? `You have ${count}` : `Costs ${helper.price} tokens`}`}
            accessibilityState={{ disabled: useless[id] }}
            onPress={() => tap(id)}
            style={({ pressed }) => [styles.helper, useless[id] && styles.useless, pressed && !useless[id] && styles.pressed]}
          >
            <Text style={styles.icon}>{helper.icon}</Text>
            <Text style={styles.name}>{helper.name}</Text>
            <View style={[styles.badge, count === 0 && styles.price]}>
              <Text style={styles.badgeText}>{count > 0 ? count : `🪙${helper.price}`}</Text>
            </View>
          </Pressable>
        );
      })}
      <ConfirmDialog
        visible={isAsking}
        title={missing > 0 ? "Not enough tokens" : `Get a ${offer.name}?`}
        message={
          missing > 0
            ? `A ${offer.name} costs ${offer.price} tokens, and you have ${tokens}. Gifts on the path give you helpers for free.`
            : `It ${offer.does}. It costs ${offer.price} of your ${tokens} tokens, and it is used right away.`
        }
        confirmLabel={missing > 0 ? "Keep playing" : `Use ${offer.price} tokens`}
        cancelLabel="No, thanks"
        extra={REWARDED_ADS_AVAILABLE && !hadFreeOne ? { label: ad.isLoading ? "Loading ad..." : "Watch an ad, get it free", onPress: () => void getFreeOne() } : undefined}
        onConfirm={() => {
          if (ad.isLoading) return;
          onAsking(false);
          if (missing > 0) return;
          onSpend(offer.price);
          onUse(buying);
        }}
        onCancel={close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", justifyContent: "center", gap: 22, paddingTop: 10 },
  helper: { width: 76, height: 68, borderRadius: 20, backgroundColor: "#FFFFFF", borderBottomWidth: 5, borderBottomColor: CARD_EDGE, alignItems: "center", justifyContent: "center" },
  useless: { opacity: 0.55 },
  pressed: { transform: [{ translateY: 3 }] },
  icon: { fontSize: 25, lineHeight: 32 },
  name: { color: INK, fontSize: 12, fontWeight: "900" },
  badge: { position: "absolute", top: -8, right: -9, minWidth: 25, height: 25, borderRadius: 13, backgroundColor: PLAY, alignItems: "center", justifyContent: "center", paddingHorizontal: 7 },
  price: { backgroundColor: PURPLE },
  badgeText: { color: "#FFFFFF", fontSize: 13, fontWeight: "900" },
});
