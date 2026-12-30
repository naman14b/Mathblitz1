import { Platform, Share } from "react-native";

/** Opens the phone's share sheet. Computers without one get the text copied instead. */
export async function shareText(message: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (Platform.OS === "web" && !navigator.share) {
      await navigator.clipboard.writeText(message);
      return "copied";
    }
    await Share.share({ message });
    return "shared";
  } catch {
    // Also happens when the player closes the share sheet on the web
    return "failed";
  }
}
