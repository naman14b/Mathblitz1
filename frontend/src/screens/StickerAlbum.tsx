import { useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PrimaryButton, ScreenHeader } from "@/src/components/ui";
import { claimStickerPage, markStickersSeen, useCollection } from "@/src/game/collectionStore";
import { playSound } from "@/src/game/sounds";
import { isPageFull, isPagePrizeReady, STICKER_COUNT, STICKER_PAGE_TOKENS, STICKER_PAGES, stickersLeftToday } from "@/src/game/stickers";
import { makeStyles } from "@/src/theme";
import { localDateString } from "@/src/utils/dates";

export function StickerAlbum({ onBack, onGrantTokens }: { onBack: () => void; onGrantTokens: (amount: number) => void }) {
  const insets = useSafeAreaInsets();
  const styles = useStyles();
  const { album } = useCollection();

  // The "new" marks stay while the album is open
  useEffect(() => markStickersSeen, []);

  const left = stickersLeftToday(album, localDateString());
  const complete = album.collected.length === STICKER_COUNT;
  const hint = complete
    ? "You collected every sticker. Amazing!"
    : left === 0
    ? "You found today's stickers. More tomorrow!"
    : `Finish a game to get a sticker · ${left} left today`;

  const claim = (pageId: string) => {
    const tokens = claimStickerPage(pageId);
    if (!tokens) return;
    playSound("levelup");
    onGrantTokens(tokens);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScreenHeader title="Sticker Album" subtitle={`${album.collected.length} of ${STICKER_COUNT} stickers`} emoji="📒" onBack={onBack} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text testID="sticker-hint" style={styles.hint}>{hint}</Text>
        {STICKER_PAGES.map((page) => {
          const found = page.stickers.filter(({ id }) => album.collected.includes(id)).length;
          return (
            <View key={page.id} testID={`sticker-page-${page.id}`} style={styles.page}>
              <View style={styles.pageTop}>
                <Text style={styles.pageTitle}>{page.emoji} {page.title}</Text>
                <Text style={styles.pageCount}>{found}/{page.stickers.length}</Text>
              </View>
              <View style={styles.grid}>
                {page.stickers.map((sticker) => {
                  const owned = album.collected.includes(sticker.id);
                  const isNew = album.unseen.includes(sticker.id);
                  return (
                    <View key={sticker.id} style={styles.slot} accessible accessibilityLabel={owned ? `${sticker.name} sticker` : "Missing sticker"}>
                      <View style={[styles.sticker, owned ? styles.stickerOwned : styles.stickerMissing, isNew && styles.stickerNew]}>
                        <Text style={owned ? styles.stickerEmoji : styles.stickerUnknown}>{owned ? sticker.emoji : "?"}</Text>
                      </View>
                      <Text style={[styles.stickerName, isNew && styles.stickerNameNew]} numberOfLines={1}>
                        {isNew ? "New!" : owned ? sticker.name : " "}
                      </Text>
                    </View>
                  );
                })}
              </View>
              {isPagePrizeReady(album, page) ? (
                <PrimaryButton testID={`sticker-claim-${page.id}`} onPress={() => claim(page.id)}>
                  {`Get your prize · +${STICKER_PAGE_TOKENS} tokens`}
                </PrimaryButton>
              ) : (
                <Text style={styles.prize}>
                  {isPageFull(album, page) ? "✅ Page finished, prize collected" : `🎁 Fill this page to win ${STICKER_PAGE_TOKENS} tokens`}
                </Text>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  hint: { color: colors.onSurface, fontSize: 14, fontWeight: "800" },
  page: { borderRadius: 22, padding: 14, gap: 12, backgroundColor: colors.surfaceSecondary, borderWidth: 1.5, borderColor: colors.border },
  pageTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  pageTitle: { color: colors.onSurface, fontSize: 16, fontWeight: "900" },
  pageCount: { color: colors.muted, fontSize: 13, fontWeight: "900" },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 10 },
  slot: { width: "25%", alignItems: "center", gap: 4 },
  sticker: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
  // A white edge, like a real sticker
  stickerOwned: { backgroundColor: colors.brandTertiary, borderWidth: 3, borderColor: "#FFFFFF", shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  stickerMissing: { borderWidth: 2, borderStyle: "dashed", borderColor: colors.muted, opacity: 0.55 },
  stickerNew: { borderColor: colors.brandPrimary },
  stickerEmoji: { fontSize: 30 },
  stickerUnknown: { color: colors.muted, fontSize: 20, fontWeight: "900" },
  stickerName: { color: colors.onSurface, fontSize: 11, fontWeight: "700" },
  stickerNameNew: { color: colors.brandPrimary, fontWeight: "900" },
  prize: { color: colors.muted, fontSize: 12, fontWeight: "800", textAlign: "center" },
}));
