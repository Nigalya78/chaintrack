import { useCallback, useRef } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "@react-navigation/native";

/**
 * Loads a screen's data when it gets focus, and again when the app comes back from the background.
 * `isFirst` is true only for the first load, so the screen can show its spinner.
 */
export function useAutoReload(load: (isFirst: boolean) => unknown) {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      void load(first.current);
      first.current = false;
      const sub = AppState.addEventListener("change", (state) => {
        if (state === "active") void load(false);
      });
      return () => sub.remove();
    }, [load])
  );
}
