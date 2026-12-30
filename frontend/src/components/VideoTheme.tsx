import { ReactNode, useMemo } from "react";
import { ThemeContext, getThemeColors, useTheme } from "@/src/theme";

/**
 * Colours for a game played on top of the chase video. The video is dark in every
 * theme, so the text on it is always light.
 */
export function VideoTheme({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const value = useMemo(
    () => ({
      ...theme,
      isNight: true,
      colors: { ...getThemeColors(theme.themeId, true), muted: "#E2E8F0" },
    }),
    [theme]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
