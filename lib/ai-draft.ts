import { applyDraftPlacement, firstOpenBenchIndex, pickRandomOffer, playerCanBePicked } from "./draft";
import {
  BENCH_SIZE,
  emptyXi,
  effectiveOverall,
  FORMATIONS,
  hasBackupGk,
  isDraftComplete,
  positionPenalty,
} from "./formations";
import { serializeSquad, type PvpSquad } from "./pvp";
import type { ClubSeason, Formation, PlayerSeason } from "./types";

const AI_NAMES = ["AI XI", "CPU", "Machine", "The Algorithm"];

function bestOverall(players: PlayerSeason[]): PlayerSeason | null {
  if (players.length === 0) return null;
  return [...players].sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name))[0] ?? null;
}

function isGoalkeeper(player: PlayerSeason) {
  return player.group === "GK" || player.slot === "GK";
}

/** Exact role, or a close cousin. Anything worse waits for a later offer. */
const MIN_STARTING_FIT = -1;

function bestSlotFor(player: PlayerSeason, formation: Formation, xi: Record<string, PlayerSeason | null>) {
  const keeper = isGoalkeeper(player);
  let best: { slotId: string; score: number; penalty: number } | null = null;
  for (const slot of formation.slots) {
    if (xi[slot.id]) continue;
    if ((slot.kind === "GK") !== keeper) continue;
    const penalty = positionPenalty(player.slot, slot.kind, formation);
    if (penalty < MIN_STARTING_FIT) continue;
    const score = effectiveOverall(player, slot.kind, formation);
    if (!best || score > best.score || (score === best.score && penalty > best.penalty)) {
      best = { slotId: slot.id, score, penalty };
    }
  }
  return best;
}

/** Best player for an open role, then the role they actually fit. Keepers stay in goal. */
function chooseAiPick(
  players: PlayerSeason[],
  formation: Formation,
  xi: Record<string, PlayerSeason | null>,
  bench: (PlayerSeason | null)[],
): { player: PlayerSeason; target: { type: "xi"; slotId: string } | { type: "bench"; index: number } } | null {
  const eligible = players.filter((player) => playerCanBePicked(player, formation, xi, bench));
  if (eligible.length === 0) return null;

  let best: { player: PlayerSeason; slotId: string; score: number; penalty: number } | null = null;
  for (const player of eligible) {
    const slot = bestSlotFor(player, formation, xi);
    if (!slot) continue;
    if (
      !best ||
      slot.score > best.score ||
      (slot.score === best.score && slot.penalty > best.penalty) ||
      (slot.score === best.score && slot.penalty === best.penalty && player.overall > best.player.overall)
    ) {
      best = { player, slotId: slot.slotId, score: slot.score, penalty: slot.penalty };
    }
  }
  if (best) return { player: best.player, target: { type: "xi", slotId: best.slotId } };

  const benchIndex = firstOpenBenchIndex(bench);
  if (benchIndex < 0) return null;
  if (!hasBackupGk(bench)) {
    const keeper = bestOverall(eligible.filter(isGoalkeeper));
    if (keeper) return { player: keeper, target: { type: "bench", index: benchIndex } };
    if (formation.slots.every((slot) => xi[slot.id])) return null;
  }
  const reserve = bestOverall(eligible.filter((player) => !isGoalkeeper(player))) ?? bestOverall(eligible);
  if (!reserve) return null;
  return { player: reserve, target: { type: "bench", index: benchIndex } };
}

export function randomAiName(): string {
  return AI_NAMES[Math.floor(Math.random() * AI_NAMES.length)] ?? "AI XI";
}

export function autoDraftSquad(clubSeasons: ClubSeason[], teamName = "AI XI"): PvpSquad | null {
  const formation = FORMATIONS[Math.floor(Math.random() * FORMATIONS.length)];
  if (!formation) return null;

  let xi = emptyXi(formation);
  let bench: (PlayerSeason | null)[] = Array.from({ length: BENCH_SIZE }, () => null);
  let usedPlayerIds: string[] = [];
  let usedClubSeasons: string[] = [];

  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (isDraftComplete(formation, xi, bench)) {
      return serializeSquad(teamName, formation.id, xi, bench);
    }
    const offer = pickRandomOffer(
      clubSeasons,
      new Set(usedClubSeasons),
      new Set(usedPlayerIds),
      formation.id,
      xi,
      bench,
    );
    if (!offer) return serializeSquad(teamName, formation.id, xi, bench);
    const choice = chooseAiPick(offer.players, formation, xi, bench);
    const pick = choice?.player;
    const target = choice?.target;
    if (!pick || !target) {
      usedClubSeasons = [...usedClubSeasons, `${offer.clubKey}::${offer.season}`];
      continue;
    }
    const next = applyDraftPlacement({
      selected: pick,
      target,
      formation,
      formationId: formation.id,
      xi,
      bench,
      offer,
      usedPlayerIds,
      usedClubSeasons,
      clubSeasons,
    });
    if (!next) {
      usedClubSeasons = [...usedClubSeasons, `${offer.clubKey}::${offer.season}`];
      continue;
    }
    xi = next.xi;
    bench = next.bench;
    usedPlayerIds = next.usedPlayerIds;
    usedClubSeasons = next.usedClubSeasons;
  }

  return serializeSquad(teamName, formation.id, xi, bench);
}
