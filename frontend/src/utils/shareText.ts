import * as Clipboard from "expo-clipboard";
import { Linking, Platform, Share } from "react-native";

export type ShareApp = "whatsapp" | "instagram" | "sms" | "more";
export type ShareOutcome = "opened" | "copied" | "failed";

/** Opens an app with the message ready to send. "copied" means that the player has to paste it. */
export async function shareText(message: string, app: ShareApp): Promise<ShareOutcome> {
  try {
    if (app === "whatsapp") {
      await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(message)}`);
      return "opened";
    }
    if (app === "sms") {
      // This spelling works on both Android and iPhone
      const url = `sms:?&body=${encodeURIComponent(message)}`;
      if (Platform.OS === "web") window.location.href = url;
      else await Linking.openURL(url);
      return "opened";
    }
    if (app === "instagram") {
      // Instagram doesn't let other apps fill in a chat message
      await Clipboard.setStringAsync(message);
      await Linking.openURL("https://www.instagram.com/direct/inbox/");
      return "copied";
    }
    if (Platform.OS === "web" && !navigator.share) {
      await Clipboard.setStringAsync(message);
      return "copied";
    }
    await Share.share({ message });
    return "opened";
  } catch (error) {
    // The website also reports closing the share sheet as an error
    return error instanceof Error && error.name === "AbortError" ? "opened" : "failed";
  }
}
