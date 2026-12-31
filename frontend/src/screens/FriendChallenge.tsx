import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppKeyboard, AppTextInput } from "@/src/components/AppKeyboard";
import { PrimaryButton, ScreenHeader, SoftButton } from "@/src/components/ui";
import { getFriendResult, saveFriendResult } from "@/src/game/collectionStore";
import {
  compareFriendResults,
  decodeFriendCode,
  encodeFriendCode,
  FRIEND_QUESTIONS,
  FriendGame,
  friendQuestions,
  FriendResult,
  newFriendGame,
} from "@/src/game/friendChallenge";
import { FRIEND_LEVELS, FriendLevel } from "@/src/game/friendQuestions";
import { clearInvite, inviteLink, useInvite } from "@/src/game/friendInvite";
import { playSound } from "@/src/game/sounds";
import { AGE_GROUPS, AgeGroupId, LocalProfile } from "@/src/game/types";
import { ChallengeGame } from "@/src/screens/ChallengeGame";
import { makeStyles, useTheme } from "@/src/theme";
import { ShareApp, shareText } from "@/src/utils/shareText";
import { useBackHandler } from "@/src/utils/useBackHandler";

const SHARE_BUTTONS: { app: ShareApp; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { app: "whatsapp", label: "WhatsApp", icon: "logo-whatsapp" },
  { app: "instagram", label: "Instagram", icon: "logo-instagram" },
  { app: "sms", label: "SMS", icon: "chatbubble-ellipses-outline" },
  { app: "more", label: "More", icon: "share-social-outline" },
];

/** `created` is true when this player made the challenge, so its code stays on screen if they stop playing. */
type Round = { game: FriendGame; created: boolean; playing: boolean; friend: FriendResult | null; mine: FriendResult | null };

const ageLabel = (age: AgeGroupId) => AGE_GROUPS.find(({ id }) => id === age)?.label ?? "";
const levelLabel = (level: FriendLevel) => FRIEND_LEVELS.find(({ id }) => id === level)?.label ?? "";

type Props = {
  profile: LocalProfile;
  /** This tab stays mounted while hidden, so a challenge that was made is still here later. */
  isActive: boolean;
  onBack: () => void;
  onFinished: (correct: number, xp: number) => void;
  /** Hides the nav bar while playing or typing. */
  onFullScreenChange: (fullScreen: boolean) => void;
};

/** Two players answer the same questions, using a code they send each other themselves. */
export function FriendChallenge({ profile, isActive, onBack, onFinished, onFullScreenChange }: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useStyles();
  const [round, setRound] = useState<Round | null>(null);
  const invite = useInvite();
  const [seenInvite, setSeenInvite] = useState(invite.id);
  const [level, setLevel] = useState<FriendLevel>("medium");
  const [text, setText] = useState(invite.code);
  const [error, setError] = useState("");
  const [shareNote, setShareNote] = useState("");
  const [typing, setTyping] = useState(false);
  const input = useRef<TextInput>(null);
  const menu = useRef<ScrollView>(null);
  const fullScreen = typing || !!round?.playing;
  useEffect(() => onFullScreenChange(fullScreen), [fullScreen, onFullScreenChange]);

  const stopTyping = () => {
    setTyping(false);
    input.current?.blur();
  };

  const game = round?.game;
  const questions = useMemo(() => (game ? friendQuestions(game) : []), [game]);

  // A link that arrives while this screen is open. A game in progress carries on first.
  if (invite.id !== seenInvite) {
    setSeenInvite(invite.id);
    if (invite.code) {
      setText(invite.code);
      setError("");
      if (!round?.playing) setRound(null);
    }
  }
  useEffect(() => clearInvite, []);

  const leaveRound = () => {
    setRound(null);
    setError("");
    setShareNote("");
  };

  useBackHandler(() => {
    if (!isActive || round?.playing) return false; // The game asks first
    if (typing) stopTyping();
    else if (round) leaveRound();
    else onBack();
    return true;
  });

  const enterCode = () => {
    const code = decodeFriendCode(text);
    if (code === "invalid") return setError("That code doesn't look right. Check each letter and number.");
    if (code === "other-version") return setError("This code needs the same version of FunGanit. Please update the app on both phones.");
    // A code for a game this player already played shows both results straight away
    const mine = getFriendResult(code.game);
    if (mine && code.result && mine.score === code.result.score && mine.seconds === code.result.seconds)
      return setError("This is your own code. Send it to a friend, then enter the code they send back.");
    setError("");
    setText("");
    setShareNote("");
    setTyping(false);
    setRound({ game: code.game, created: false, playing: !mine, friend: code.result, mine });
  };

  if (round?.playing) {
    return (
      <ChallengeGame
        tier="3-day"
        title={`${levelLabel(round.game.level)} Challenge`}
        fixedQuestions={questions}
        profile={profile}
        onBack={() => (round.created ? setRound({ ...round, playing: false }) : leaveRound())}
        onFinish={({ correct, xp, seconds }) => {
          const mine = { score: correct, seconds };
          saveFriendResult(round.game, mine);
          const won = !round.friend || compareFriendResults(mine, round.friend) >= 0;
          playSound(won ? "levelup" : "gameover");
          setRound({ ...round, playing: false, mine });
          onFinished(correct, xp);
        }}
      />
    );
  }

  if (round) {
    const { mine, friend } = round;
    const myCode = encodeFriendCode(round.game, mine);
    const lead = mine && friend ? compareFriendResults(mine, friend) : 0;
    const title = !mine ? "Your challenge is ready!" : !friend ? "Your score is in!" : lead > 0 ? "You won! 🎉" : lead < 0 ? "Your friend won this time" : "It's a tie! 🤝";
    const share = async (app: ShareApp) => {
      const outcome = await shareText(
        `${
          !mine
            ? `I challenge you in FunGanit! Play the same ${FRIEND_QUESTIONS} questions as me (${levelLabel(round.game.level)})`
            : `I got ${mine.score} out of ${FRIEND_QUESTIONS} in FunGanit. ${friend ? "See who won" : "Can you beat me? Play the same questions"}`
        }: ${inviteLink(myCode)}\nMy code is ${myCode}`,
        app,
      );
      if (outcome === "copied") setShareNote(app === "instagram" ? "Copied. Choose your friend in Instagram and paste it." : "Copied. Paste it in a message to your friend.");
      else setShareNote(outcome === "failed" ? "That didn't open. Try another way, or send the code yourself." : "");
    };
    return (
      <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScreenHeader title="Friend Challenge" subtitle={`${FRIEND_QUESTIONS} questions, the same for both of you`} emoji="🤝" onBack={leaveRound} />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.card}>
            <Text testID="friend-outcome" style={[styles.cardTitle, styles.center]}>{title}</Text>
            <Text style={[styles.sub, styles.center]}>{`${levelLabel(round.game.level)} questions for ${ageLabel(round.game.age)}`}</Text>
            {mine && (
              <View style={styles.scores}>
                <Score label="You" result={mine} best={lead > 0} />
                {friend && <Score label="Friend" result={friend} best={lead < 0} />}
              </View>
            )}
            {mine && friend && mine.score === friend.score && lead !== 0 && <Text style={[styles.sub, styles.center]}>Same score, so the faster player wins.</Text>}
          </View>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{!mine ? "Send this code to a friend" : friend ? "Send your result back" : "Send your score to your friend"}</Text>
            <Text testID="friend-code" selectable style={styles.code}>{myCode}</Text>
            <Text style={styles.sub}>
              {!mine
                ? "They play the same questions as you, now or later. The most right answers wins. If you tie, the faster player wins."
                : friend
                  ? "When your friend enters this code, they see both scores."
                  : "This new code has your score in it. When your friend sends a code back, enter it to see who won."}
            </Text>
            <View style={styles.shareRow}>
              {SHARE_BUTTONS.map(({ app, label, icon }) => (
                <Pressable
                  key={app}
                  testID={`friend-share-${app}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Share with ${label}`}
                  onPress={() => share(app)}
                  style={({ pressed }) => [styles.shareButton, pressed && styles.sharePressed]}
                >
                  <Ionicons name={icon} size={26} color={colors.onBrandTertiary} />
                  <Text numberOfLines={1} adjustsFontSizeToFit style={styles.shareLabel}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {shareNote ? <Text style={[styles.sub, styles.center]}>{shareNote}</Text> : null}
          </View>
          {!mine && (
            <PrimaryButton testID="friend-play" icon="play" onPress={() => setRound({ ...round, playing: true })}>Play now</PrimaryButton>
          )}
          <SoftButton testID="friend-done" onPress={leaveRound}>Done</SoftButton>
        </ScrollView>
      </View>
    );
  }

  const age = profile.ageGroup ?? "8-10";
  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: typing ? 0 : insets.bottom }]}>
      <ScreenHeader title="Friend Challenge" subtitle="Play the same questions as a friend" emoji="🤝" onBack={onBack} />
      <ScrollView
        ref={menu}
        style={styles.menu}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, typing && styles.contentTyping]}
        // The keyboard makes this area smaller, so bring the code box back into view
        onLayout={() => typing && menu.current?.scrollToEnd({ animated: true })}
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>⚔️ Start a new challenge</Text>
          <Text style={styles.sub}>
            {`Choose how hard the ${FRIEND_QUESTIONS} questions for ${ageLabel(age)} are. You get a code to send to your friend straight away.`}
          </Text>
          <View style={styles.levels} accessibilityRole="radiogroup">
            {FRIEND_LEVELS.map(({ id, label }) => (
              <Pressable
                key={id}
                testID={`friend-level-${id}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: level === id }}
                onPress={() => setLevel(id)}
                style={[styles.level, level === id && styles.levelOn]}
              >
                <Text style={[styles.levelText, level === id && styles.levelTextOn]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <PrimaryButton testID="friend-start" icon="arrow-forward" onPress={() => setRound({ game: newFriendGame(age, level), created: true, playing: false, friend: null, mine: null })}>
            Create code
          </PrimaryButton>
        </View>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>🔑 Got a code?</Text>
          <AppTextInput
            ref={input}
            onFocus={() => setTyping(true)}
            testID="friend-code-input"
            accessibilityLabel="Friend's code"
            value={text}
            onChangeText={(value) => {
              setText(value.toUpperCase());
              setError("");
            }}
            onSubmitEditing={enterCode}
            placeholder="ABCD-EFGH"
            placeholderTextColor={colors.muted}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            style={styles.input}
          />
          {error ? <Text testID="friend-error" style={styles.error}>{error}</Text> : null}
          <PrimaryButton testID="friend-enter" disabled={!text.trim()} onPress={enterCode}>Use this code</PrimaryButton>
        </View>
        {!typing && <Text style={[styles.sub, styles.center]}>There is no chat, and a code never contains your name.</Text>}
      </ScrollView>
      {typing && (
        <AppKeyboard
          layout="code"
          value={text}
          maxLength={12}
          onChange={(value) => {
            setText(value);
            setError("");
          }}
          onDone={enterCode}
          doneLabel="Use this code"
          doneDisabled={!text.trim()}
          onHide={stopTyping}
        />
      )}
    </View>
  );
}

function Score({ label, result, best }: { label: string; result: FriendResult; best: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.score, best && styles.scoreBest]}>
      <Text style={styles.sub}>{label}</Text>
      <Text style={styles.scoreValue}>{result.score}/{FRIEND_QUESTIONS}</Text>
      <Text style={styles.sub}>{result.seconds} seconds</Text>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { flex: 1, backgroundColor: "transparent" },
  content: { paddingHorizontal: 20, paddingBottom: 110, gap: 14 },
  menu: { flex: 1 },
  contentTyping: { paddingBottom: 14 },
  card: { borderRadius: 22, padding: 18, gap: 12, backgroundColor: colors.surfaceSecondary, borderWidth: 1.5, borderColor: colors.border },
  cardTitle: { color: colors.onSurface, fontSize: 18, fontWeight: "900" },
  sub: { color: colors.muted, fontSize: 13, lineHeight: 18, fontWeight: "700" },
  center: { textAlign: "center" },
  input: { minHeight: 56, borderRadius: 16, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surface, color: colors.onSurface, fontSize: 22, fontWeight: "900", letterSpacing: 3, textAlign: "center" },
  error: { color: colors.error, fontSize: 13, fontWeight: "800" },
  code: { color: colors.brandPrimary, fontSize: 32, fontWeight: "900", letterSpacing: 3, textAlign: "center" },
  levels: { flexDirection: "row", gap: 8 },
  level: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surfaceTertiary },
  levelOn: { borderColor: colors.brandPrimary, backgroundColor: colors.brandPrimary },
  levelText: { color: colors.onSurface, fontSize: 15, fontWeight: "900" },
  levelTextOn: { color: colors.onBrandPrimary },
  shareRow: { flexDirection: "row", gap: 6 },
  shareButton: { flex: 1, minHeight: 68, alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 18, backgroundColor: colors.brandTertiary },
  sharePressed: { opacity: 0.72 },
  shareLabel: { color: colors.onBrandTertiary, fontSize: 10, fontWeight: "800" },
  scores: { flexDirection: "row", gap: 12 },
  score: { flex: 1, alignItems: "center", gap: 2, borderRadius: 18, paddingVertical: 14, borderWidth: 2, borderColor: colors.border, backgroundColor: colors.surfaceTertiary },
  scoreBest: { borderColor: colors.success },
  scoreValue: { color: colors.onSurface, fontSize: 30, fontWeight: "900" },
}));
