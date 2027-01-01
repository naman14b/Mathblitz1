import { PropsWithChildren, ReactNode, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { OutfitIcon } from "@/src/components/PetArt";
import { DialogClose, PrimaryButton, ScreenHeader } from "@/src/components/ui";
import { STARTER_OUTFIT } from "@/src/game/pet";
import { isGrownUp, PRODUCTS, REPORT_ID, STARTER_ID } from "@/src/game/shopRules";
import { useAdFreeUntil } from "@/src/services/adFree";
import type { ShopNotice } from "@/src/services/shop";
import { buyProduct, clearShopNotice, useShop } from "@/src/services/shopStore";
import { makeStyles, useTheme } from "@/src/theme";

const PROBLEMS = {
  pending: "Your payment is still on its way. You get your purchase as soon as Google confirms it.",
  checking: "We couldn't check the payment yet. Keep the app, connect to the internet and open it again. If it can't be checked within 3 days, Google gives the money back.",
  failed: "The purchase didn't go through. Please try again later.",
};

function noticeText(notice: ShopNotice): string {
  if (notice.type !== "bought") return PROBLEMS[notice.type];
  const product = PRODUCTS[notice.id];
  switch (product.kind) {
    case "ad-free":
      return "Thank you! Banners and full-screen ads are off.";
    case "tokens":
      return `Thank you! ${product.tokens} tokens were added.`;
    case "starter":
      return `Thank you! You got ${product.tokens} tokens, and the Star Headphones are in your pet's outfits.`;
    case "report":
      return "Thank you! The parent report is ready to open.";
  }
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"];

type Props = { tokens: number; onBack: () => void; onOpenReport: () => void };

export function Shop({ tokens, onBack, onOpenReport }: Props) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { prices, buying, notice, owned } = useShop();
  const adFreeUntil = useAdFreeUntil();
  const [asking, setAsking] = useState<string | null>(null);

  const leave = (go: () => void) => {
    clearShopNotice();
    go();
  };

  const buyButton = (id: string, label: string) =>
    prices[id] ? (
      <PrimaryButton key={id} testID={`shop-buy-${id}`} disabled={buying !== null} onPress={() => setAsking(id)}>
        {buying === id ? "Please wait..." : `${label} · ${prices[id]}`}
      </PrimaryButton>
    ) : null;
  const isOnSale = (...ids: string[]) => ids.some((id) => prices[id]);

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScreenHeader title="Shop" subtitle={`You have ${tokens} tokens`} emoji="🛍️" onBack={() => leave(onBack)} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {notice && (
          <View testID="shop-notice" accessibilityLiveRegion="polite" style={styles.notice}>
            <Text style={styles.noticeText}>{noticeText(notice)}</Text>
          </View>
        )}
        {isOnSale(STARTER_ID) && !owned.includes(STARTER_ID) && (
          <ShopCard
            picture={<OutfitIcon id={STARTER_OUTFIT} slot="head" size={34} />}
            title="Starter pack"
            text="100 tokens and Star Headphones for your pet, which you can't get with tokens. One per player."
          >
            {buyButton(STARTER_ID, "Get it")}
          </ShopCard>
        )}
        {(isOnSale("ad_free_2_months", "ad_free_1_year") || adFreeUntil !== null) && (
          <ShopCard
            picture="🚫"
            title="Play without ads"
            text="No banners and no full-screen ads. You can still pick an ad to earn a reward. It ends by itself, and nothing renews."
          >
            {adFreeUntil !== null ? (
              <Text testID="shop-ad-free-on" style={styles.owned}>
                ✅ On until {new Date(adFreeUntil).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}
              </Text>
            ) : (
              [buyButton("ad_free_2_months", "2 months"), buyButton("ad_free_1_year", "1 year")]
            )}
          </ShopCard>
        )}
        {isOnSale("tokens_200", "tokens_500") && (
          <ShopCard picture="⭐" title="Tokens" text="For themes, pet outfits and Kingdom helpers. You can also earn tokens for free by playing.">
            {buyButton("tokens_200", "200 tokens")}
            {buyButton("tokens_500", "500 tokens")}
          </ShopCard>
        )}
        {(isOnSale(REPORT_ID) || owned.includes(REPORT_ID)) && (
          <ShopCard
            picture="📊"
            title="Weekly parent report"
            text="See how often your child plays, what goes well and what to practise next, with a tip to try at home. Paid once, updated every day."
          >
            {owned.includes(REPORT_ID) ? (
              <PrimaryButton testID="shop-open-report" onPress={() => leave(onOpenReport)}>Open the report</PrimaryButton>
            ) : (
              buyButton(REPORT_ID, "Unlock")
            )}
          </ShopCard>
        )}
        <Text style={styles.small}>These cost real money, paid through Google Play. Please ask a parent first. Everything in the game can be played without paying.</Text>
      </ScrollView>
      <GrownUpCheck
        key={asking ?? "closed"}
        visible={asking !== null}
        onClose={() => setAsking(null)}
        onPass={() => {
          const id = asking;
          setAsking(null);
          if (id) void buyProduct(id);
        }}
      />
    </View>
  );
}

function ShopCard({ picture, title, text, children }: PropsWithChildren<{ picture: ReactNode; title: string; text: string }>) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.picture}>{typeof picture === "string" ? <Text style={styles.emoji}>{picture}</Text> : picture}</View>
        <View style={styles.copy}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.text}>{text}</Text>
        </View>
      </View>
      {children}
    </View>
  );
}

function GrownUpCheck({ visible, onClose, onPass }: { visible: boolean; onClose: () => void; onPass: () => void }) {
  const { isNight } = useTheme();
  const styles = useStyles();
  const [year, setYear] = useState("");
  const [isRefused, setIsRefused] = useState(false);

  const press = (key: string) => {
    if (key === "⌫") return setYear(year.slice(0, -1));
    const next = year + key;
    if (next.length < 4) return setYear(next);
    if (isGrownUp(next)) return onPass();
    setIsRefused(true);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable accessibilityLabel="Close" style={styles.backdrop} onPress={onClose} />
        <View testID="grown-up-check" style={[styles.dialog, isNight && styles.dialogNight]}>
          <ScrollView contentContainerStyle={styles.dialogContent}>
            <Text style={styles.dialogTitle}>Grown-ups only</Text>
            {isRefused ? (
              <>
                <Text testID="grown-up-refused" style={styles.text}>Please ask a parent or another grown-up to buy this for you.</Text>
                <PrimaryButton onPress={onClose}>OK</PrimaryButton>
              </>
            ) : (
              <>
                <Text style={styles.text}>This costs real money. Which year were you born in? We don&apos;t save your answer.</Text>
                <Text testID="grown-up-year" style={styles.year}>{year.padEnd(4, "–").split("").join(" ")}</Text>
                <View style={styles.keys}>
                  {KEYS.map((key) =>
                    key ? (
                      <Pressable
                        key={key}
                        testID={`year-key-${key === "⌫" ? "delete" : key}`}
                        accessibilityRole="button"
                        accessibilityLabel={key === "⌫" ? "Delete" : key}
                        onPress={() => press(key)}
                        style={({ pressed }) => [styles.key, pressed && { opacity: 0.6 }]}
                      >
                        <Text style={styles.keyText}>{key}</Text>
                      </Pressable>
                    ) : (
                      <View key="gap" style={styles.keyGap} />
                    ),
                  )}
                </View>
              </>
            )}
          </ScrollView>
          <DialogClose testID="grown-up-close" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 30, gap: 14 },
  notice: { backgroundColor: colors.brandTertiary, borderRadius: 18, padding: 14 },
  noticeText: { color: colors.onBrandTertiary, fontSize: 14, fontWeight: "800", lineHeight: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1.5, borderColor: colors.border, padding: 16, gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 14 },
  picture: { width: 52, alignItems: "center" },
  emoji: { fontSize: 34 },
  copy: { flex: 1, gap: 4 },
  title: { color: colors.onSurface, fontSize: 17, fontWeight: "900" },
  text: { color: colors.muted, fontSize: 13, fontWeight: "700", lineHeight: 19 },
  owned: { color: colors.onSurface, fontSize: 15, fontWeight: "900", textAlign: "center", paddingVertical: 10 },
  small: { color: colors.muted, fontSize: 12, fontWeight: "700", lineHeight: 18, textAlign: "center" },
  overlay: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0, 0, 0, 0.6)" },
  dialog: { width: "100%", maxWidth: 340, maxHeight: "95%", backgroundColor: colors.surface, borderRadius: 24, overflow: "hidden" },
  dialogNight: { backgroundColor: "#0B1120" },
  dialogContent: { padding: 20, gap: 12 },
  dialogTitle: { color: colors.onSurface, fontSize: 20, fontWeight: "900", paddingRight: 36 },
  year: { color: colors.onSurface, fontSize: 30, fontWeight: "900", textAlign: "center" },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  key: { flexGrow: 1, flexBasis: "30%", height: 48, borderRadius: 14, backgroundColor: colors.surfaceSecondary, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  keyGap: { flexGrow: 1, flexBasis: "30%" },
  keyText: { color: colors.onSurface, fontSize: 20, fontWeight: "900" },
}));
