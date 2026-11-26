import posthog from "posthog-js";

export type PlayMode = "Single player league" | "Player vs AI" | "PvP";

export function trackModePlayed(mode: PlayMode) {
  if (!posthog.__loaded) return;
  posthog.capture("mode_played", { mode });
}
