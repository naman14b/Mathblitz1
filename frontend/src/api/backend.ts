import Constants from "expo-constants";

const configuredUrl =
  Constants.expoConfig?.extra?.backendUrl ?? process.env.EXPO_PUBLIC_BACKEND_URL;

/** Server address without a trailing slash, or an empty string when none is set. */
export const BACKEND_URL: string = configuredUrl ? configuredUrl.replace(/\/$/, "") : "";
