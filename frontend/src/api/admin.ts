import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";
import { AdminQuestion, BossChallenge, BossResult, ChallengeQuestion, ChallengeTier, LeaderboardRow, LeaderboardTimeframe, MonetizationSettings, UploadResult } from "./types";

const backendUrl = Constants.expoConfig?.extra?.backendUrl ?? process.env.EXPO_PUBLIC_BACKEND_URL;
const API_ROOT = backendUrl ? `${backendUrl.replace(/\/$/, "")}/api` : "";

async function request<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  if (!API_ROOT) throw new Error("Admin service is unavailable");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      signal: options.signal ?? controller.signal,
      headers: { "Content-Type": "application/json", ...(token ? { "X-Admin-Token": token } : {}), ...(options.headers ?? {}) },
    });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail ?? "Request failed");
    return response.json() as Promise<T>;
  } finally {
    clearTimeout(timeout);
  }
}

async function uploadImage(token: string, uri: string, name: string, type: string): Promise<UploadResult> {
  if (!API_ROOT) throw new Error("Admin service is unavailable");
  const form = new FormData();
  if (Platform.OS === "web") {
    const blob = await (await fetch(uri)).blob();
    form.append("file", blob, name);
  } else {
    form.append("file", { uri, name, type } as unknown as Blob);
  }
  const response = await fetch(`${API_ROOT}/admin/upload`, { method: "POST", body: form, headers: { "X-Admin-Token": token } });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.detail ?? "Upload failed");
  return response.json() as Promise<UploadResult>;
}

async function pickQuestionImage(): Promise<ImagePicker.ImagePickerAsset | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.8,
  });
  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }
  return result.assets[0];
}

async function pickAndUploadQuestionImage(token: string): Promise<UploadResult | null> {
  const asset = await pickQuestionImage();
  if (!asset) return null;
  const name = asset.fileName || `question_${Date.now()}.jpg`;
  const type = asset.mimeType || "image/jpeg";
  return uploadImage(token, asset.uri, name, type);
}

export function fileUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null;
  if (pathOrUrl.startsWith("http")) return pathOrUrl;
  if (pathOrUrl.startsWith("/api/")) return backendUrl ? `${backendUrl.replace(/\/$/, "")}${pathOrUrl}` : pathOrUrl;
  return `${API_ROOT}/files/${pathOrUrl}`;
}

export const adminApi = {
  requestOtp: (email: string) => request<{ message: string }>("/admin/request-otp", { method: "POST", body: JSON.stringify({ email }) }),
  verifyOtp: (email: string, otp: string) => request<{ setup_token: string; must_change_password: boolean }>("/admin/verify-otp", { method: "POST", body: JSON.stringify({ email, otp }) }),
  setPassword: (setupToken: string, newPassword: string) => request<{ token: string }>("/admin/set-password", { method: "POST", body: JSON.stringify({ new_password: newPassword }) }, setupToken),
  login: (email: string, password: string) => request<{ token: string }>("/admin/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  questions: (token: string) => request<AdminQuestion[]>("/admin/questions", {}, token),
  saveQuestion: (token: string, question: AdminQuestion) => request<AdminQuestion>("/admin/questions", { method: "POST", body: JSON.stringify(question) }, token),
  deleteQuestion: (token: string, id: string) => request<{ deleted: boolean }>(`/admin/questions/${id}`, { method: "DELETE" }, token),
  challengeQuestions: (token: string, tier?: ChallengeTier) => request<ChallengeQuestion[]>(`/admin/challenge-questions${tier ? `?tier=${encodeURIComponent(tier)}` : ""}`, {}, token),
  saveChallengeQuestion: (token: string, question: ChallengeQuestion) => request<ChallengeQuestion>("/admin/challenge-questions", { method: "POST", body: JSON.stringify(question) }, token),
  deleteChallengeQuestion: (token: string, id: string) => request<{ deleted: boolean }>(`/admin/challenge-questions/${id}`, { method: "DELETE" }, token),
  publicChallengeQuestions: (tier: ChallengeTier) => request<ChallengeQuestion[]>(`/challenge-questions/${encodeURIComponent(tier)}`),
  uploadImage,
  pickQuestionImage,
  pickAndUploadQuestionImage,
  monetization: (token: string) => request<MonetizationSettings>("/admin/monetization", {}, token),
  saveMonetization: (token: string, settings: MonetizationSettings) => request<MonetizationSettings>("/admin/monetization", { method: "PUT", body: JSON.stringify(settings) }, token),
};

export const leaderboardApi = {
  submit: (username: string, score: number, age_group: string, game_mode: "classic" | "daily" = "classic") =>
    request<{ message: string }>("/leaderboard", {
      method: "POST",
      body: JSON.stringify({ username, score, age_group, game_mode }),
    }),
  fetch: (timeframe: LeaderboardTimeframe, age_group?: string, game_mode: "classic" | "daily" = "classic") => {
    const params = new URLSearchParams({ timeframe, game_mode });
    if (age_group && age_group !== "all") params.set("age_group", age_group);
    return request<LeaderboardRow[]>(`/leaderboard?${params.toString()}`);
  },
};

export const mathBossApi = {
  getChallenge: (level: number, playerName: string, wins: number) =>
    request<BossChallenge>(`/math-boss/challenge?level=${level}&player_name=${encodeURIComponent(playerName)}&wins=${wins}`),
  submitResult: (level: number, correct: number, total: number) =>
    request<BossResult>("/math-boss/result", {
      method: "POST",
      body: JSON.stringify({ level, correct, total }),
    }),
};

export type { BossChallenge, BossResult };
