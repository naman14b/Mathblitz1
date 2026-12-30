import React, { useEffect, useRef, useState } from "react";
import { AppState, Platform, StyleSheet, View } from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import { Asset } from "expo-asset";

export type AnimationState = "chase" | "win" | "jail";

const CHASE_VIDEO = require("@/assets/videos/snake_chase.mp4");
const WIN_VIDEO = require("@/assets/videos/snake_win.mp4");
const JAIL_VIDEO = require("@/assets/videos/snake_jail.mp4");

type Props = {
  state: AnimationState;
  onAnimationEnd?: () => void;
};

const SOURCES: Record<AnimationState, number> = {
  chase: CHASE_VIDEO,
  win: WIN_VIDEO,
  jail: JAIL_VIDEO,
};

function NativeDailyChallengeVideo({ state, onAnimationEnd }: Props) {
  // The clip the player was created with. Keeping it fixed stops the player from
  // being recreated, which would interrupt the chase loop.
  const [initialState] = useState(state);
  const loadedState = useRef<AnimationState>(initialState);

  // Single video player prevents exceeding Android hardware video decoder limits
  const player = useVideoPlayer(SOURCES[initialState], (p) => {
    p.loop = initialState === "chase";
    p.muted = true;
    p.play();
  });

  // Swap clips only when the state really changes, so the chase keeps looping untouched
  useEffect(() => {
    if (loadedState.current === state) return;
    loadedState.current = state;
    let cancelled = false;
    player.loop = state === "chase";
    player
      .replaceAsync(SOURCES[state])
      .then(() => {
        if (!cancelled) player.play();
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [state, player]);

  // iOS leaves the player paused after the app returns from the background
  useEffect(() => {
    if (state !== "chase") return;
    const sub = AppState.addEventListener("change", (next) => {
      if (next === "active") player.play();
    });
    return () => sub.remove();
  }, [state, player]);

  useEffect(() => {
    if (!player || !onAnimationEnd) return;
    const sub = player.addListener("playToEnd", () => {
      if (state === "win" || state === "jail") {
        onAnimationEnd();
      }
    });
    return () => {
      sub.remove();
    };
  }, [player, state, onAnimationEnd]);

  return (
    <View style={styles.container} pointerEvents="none">
      <VideoView
        player={player}
        contentFit="cover"
        nativeControls={false}
        style={StyleSheet.absoluteFill}
      />

      {/* Darkening tint scrim during gameplay; fades to 0 during win / jail animation */}
      <View
        style={[
          styles.overlayScrim,
          (state === "win" || state === "jail") && { opacity: 0 },
        ]}
      />
    </View>
  );
}

function resolveWebVideoSrc(moduleSource: any, fallbackPath: string): string {
  try {
    const asset = Asset.fromModule(moduleSource);
    if (asset?.uri) return asset.uri;
  } catch {}
  if (typeof moduleSource === "string") return moduleSource;
  if (moduleSource?.uri) return moduleSource.uri;
  if (moduleSource?.default) return moduleSource.default;
  return fallbackPath;
}

class VideoErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: any) {
    console.warn("DailyChallenge video encountered an error, falling back to static backdrop:", error);
  }
  render() {
    if (this.state.hasError) {
      return <View style={styles.container} />;
    }
    return this.props.children;
  }
}

function WebDailyChallengeVideo({ state, onAnimationEnd }: Props) {
  const chaseRef = useRef<HTMLVideoElement | null>(null);
  const winRef = useRef<HTMLVideoElement | null>(null);
  const jailRef = useRef<HTMLVideoElement | null>(null);

  const chaseSrc = resolveWebVideoSrc(CHASE_VIDEO, "/assets/videos/snake_chase.mp4");
  const winSrc = resolveWebVideoSrc(WIN_VIDEO, "/assets/videos/snake_win.mp4");
  const jailSrc = resolveWebVideoSrc(JAIL_VIDEO, "/assets/videos/snake_jail.mp4");

  useEffect(() => {
    if (state === "chase") {
      if (chaseRef.current) {
        chaseRef.current.currentTime = 0;
        chaseRef.current.play().catch(() => {});
      }
      if (winRef.current) winRef.current.pause();
      if (jailRef.current) jailRef.current.pause();
    } else if (state === "win") {
      if (winRef.current) {
        winRef.current.currentTime = 0;
        winRef.current.play().catch(() => {});
      }
      if (chaseRef.current) {
        setTimeout(() => {
          chaseRef.current?.pause();
        }, 300);
      }
      if (jailRef.current) jailRef.current.pause();
    } else if (state === "jail") {
      if (jailRef.current) {
        jailRef.current.currentTime = 0;
        jailRef.current.play().catch(() => {});
      }
      if (chaseRef.current) {
        setTimeout(() => {
          chaseRef.current?.pause();
        }, 300);
      }
      if (winRef.current) winRef.current.pause();
    }
  }, [state]);

  useEffect(() => {
    if (!onAnimationEnd) return;
    if (state === "win" || state === "jail") {
      const timer = setTimeout(() => {
        onAnimationEnd();
      }, 5200);
      return () => clearTimeout(timer);
    }
  }, [state, onAnimationEnd]);

  return (
    <View style={styles.container} pointerEvents="none">
      <video
        ref={chaseRef}
        src={chaseSrc}
        autoPlay
        loop
        muted
        playsInline
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: state === "chase" ? 1 : 0,
          transition: "opacity 0.4s ease",
          zIndex: 1,
        }}
      />

      <video
        ref={winRef}
        src={winSrc}
        preload="auto"
        muted
        playsInline
        onEnded={onAnimationEnd}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: state === "win" ? 1 : 0,
          transition: "opacity 0.4s ease",
          zIndex: 2,
        }}
      />

      <video
        ref={jailRef}
        src={jailSrc}
        preload="auto"
        muted
        playsInline
        onEnded={onAnimationEnd}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          objectFit: "cover",
          opacity: state === "jail" ? 1 : 0,
          transition: "opacity 0.4s ease",
          zIndex: 3,
        }}
      />

      <View
        style={[
          styles.overlayScrim,
          (state === "win" || state === "jail") && { opacity: 0 },
        ]}
      />
    </View>
  );
}

export function DailyChallengeVideo(props: Props) {
  if (Platform.OS === "web") {
    return <WebDailyChallengeVideo {...props} />;
  }

  return (
    <VideoErrorBoundary>
      <NativeDailyChallengeVideo {...props} />
    </VideoErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
    backgroundColor: "#0C101C",
  },
  overlayScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(8, 12, 24, 0.28)",
    zIndex: 4,
  },
});
