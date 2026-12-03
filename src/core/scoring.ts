import type { MatchResult, PlacementRule, Scoring } from "./schemas";

/** Common preset (editable): 15-12-10-8-7-6-5-4-3-2, 11th–14th 1, then 0; 1 point per kill. */
export const DEFAULT_PLACEMENT_POINTS: PlacementRule[] = [
  { from: 1, to: 1, points: 15 },
  { from: 2, to: 2, points: 12 },
  { from: 3, to: 3, points: 10 },
  { from: 4, to: 4, points: 8 },
  { from: 5, to: 5, points: 7 },
  { from: 6, to: 6, points: 6 },
  { from: 7, to: 7, points: 5 },
  { from: 8, to: 8, points: 4 },
  { from: 9, to: 9, points: 3 },
  { from: 10, to: 10, points: 2 },
  { from: 11, to: 14, points: 1 },
];

export const DEFAULT_SCORING: Scoring = {
  placementPoints: DEFAULT_PLACEMENT_POINTS,
  killPoints: 1,
  tiebreakers: ["wins", "totalKills", "bestPlacement", "lastMatchPlacement"],
};

/** Points earned for a placement; 0 when no rule covers it. */
export function placementPointsFor(placement: number, scoring: Scoring): number {
  const rule = scoring.placementPoints.find((r) => placement >= r.from && placement <= r.to);
  return rule ? rule.points : 0;
}

export interface TeamMatchPoints {
  teamId: string;
  placement: number;
  kills: number;
  placementPoints: number;
  killPoints: number;
  penaltyPoints: number;
  total: number;
}

/** Points of every team present in one match: placement + kills − penalty. */
export function computeMatchPoints(match: MatchResult, scoring: Scoring): TeamMatchPoints[] {
  return match.teams.map((team) => {
    const kills = team.players.reduce((sum, p) => sum + p.kills, 0) + (team.unattributedKills ?? 0);
    const placementPoints = placementPointsFor(team.placement, scoring);
    const killPoints = kills * scoring.killPoints;
    const penaltyPoints = team.penaltyPoints ?? 0;
    return {
      teamId: team.teamId,
      placement: team.placement,
      kills,
      placementPoints,
      killPoints,
      penaltyPoints,
      total: placementPoints + killPoints - penaltyPoints,
    };
  });
}
