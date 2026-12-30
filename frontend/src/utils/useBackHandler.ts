import { useEffect, useRef } from "react";
import { BackHandler, Platform } from "react-native";

/**
 * Handles Android's back button. Return true when the press was dealt with, or
 * false to let another handler, and finally the system, take it.
 *
 * Handler order depends on mount order, so only one mounted handler should ever
 * return true for a given screen.
 */
export function useBackHandler(handler: () => boolean): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (Platform.OS === "web") return; // react-native-web logs an error for each use
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => handlerRef.current());
    return () => subscription.remove();
  }, []);
}
