import { memo, ReactNode, useContext } from "react";
import { StyleSheet, View } from "react-native";

import { ThemeContext, ThemeContextType } from "@/src/theme";

type HubTabProps = {
  isActive: boolean;
  children: ReactNode;
};

type TabContentProps = HubTabProps & { theme: ThemeContextType };

/**
 * Skips updates while a tab stays hidden. The one render when it becomes hidden still
 * happens, so that screens receive isActive={false} and can pause their animations.
 * The theme is provided again here because context changes would get past memo.
 */
const TabContent = memo(
  function TabContent({ theme, children }: TabContentProps) {
    return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
  },
  (previous, next) => !previous.isActive && !next.isActive,
);

/** Keeps a visited tab mounted, and brings it up to date only when it is visible. */
export function HubTab({ isActive, children }: HubTabProps) {
  const theme = useContext(ThemeContext);
  return (
    <View style={isActive ? styles.visible : styles.hidden}>
      <TabContent isActive={isActive} theme={theme}>
        {children}
      </TabContent>
    </View>
  );
}

const styles = StyleSheet.create({
  visible: { flex: 1 },
  hidden: { flex: 1, display: "none" },
});
