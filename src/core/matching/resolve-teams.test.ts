import { describe, expect, it } from "vitest";
import { HARD_NAMES, extraction, player, sampleRoster, xPlayer, xTeam } from "../fixtures";
import type { Team } from "../schemas";
import { resolveTeams } from "./resolve-teams";

const roster = sampleRoster();
const lionsFull = () => [
  xPlayer(HARD_NAMES.boss, 4),
  xPlayer(HARD_NAMES.lion, 2),
  xPlayer("Moussa10", 1),
  xPlayer("Ibou_SN", 0),
];

describe("resolveTeams — team identification by vote", () => {
  it("identifies a team whose players are all recognized (all green)", () => {
    const r = resolveTeams(extraction([xTeam(1, lionsFull())]), roster);
    expect(r.teams[0]).toMatchObject({
      teamId: "t_lions",
      status: "identified",
      level: "ok",
      votes: { t_lions: 4 },
    });
    expect(
      r.teams[0].players.every((p) => p.level === "ok" && p.resolution.kind === "matched"),
    ).toBe(true);
    expect(r.blocking).toBe(false);
    expect(r.issues).toEqual([]);
  });

  it("recognizes stylized names read in plain form (skeleton match, still green)", () => {
    const r = resolveTeams(
      extraction([
        xTeam(2, [
          xPlayer("X_Raptor", 3),
          xPlayer("SEN", 1),
          xPlayer("FR", 0),
          xPlayer("God Killer", 2),
        ]),
      ]),
      roster,
    );
    expect(r.teams[0].teamId).toBe("t_raptors");
    expect(r.teams[0].players.map((p) => p.level)).toEqual(["ok", "ok", "ok", "ok"]);
  });

  it("recognizes Cyrillic look-alikes", () => {
    const r = resolveTeams(
      extraction([
        xTeam(3, [
          xPlayer("Кіllеr", 1),
          xPlayer("AwaQueen", 0),
          xPlayer("Modou77", 2),
          xPlayer("FatouX", 0),
        ]),
      ]),
      roster,
    );
    expect(r.teams[0].teamId).toBe("t_dakar");
    expect(r.teams[0].players[0].resolution).toMatchObject({
      kind: "matched",
      playerId: "p_killer",
      matchKind: "skeleton",
    });
  });
});

describe("resolveTeams — changed names and substitutes", () => {
  it("player who changed name is recognized through teammates (new name of X?)", () => {
    const players = lionsFull();
    players[1] = xPlayer("ᴷⁱⁿᵍ_Simba", 5); // p_lion now plays under a brand-new name
    const r = resolveTeams(extraction([xTeam(1, players)]), roster);
    const t = r.teams[0];
    expect(t).toMatchObject({ teamId: "t_lions", status: "identified", level: "confirm" });
    expect(t.players[1].resolution).toEqual({
      kind: "renamed",
      playerId: "p_lion",
      teamId: "t_lions",
      score: 0,
    });
    expect(t.players[1].level).toBe("confirm");
    expect(t.players[1].notes).toContain("Nouveau pseudo de Lion🔥221 ?");
    expect(t.players[1].rawName).toBe("ᴷⁱⁿᵍ_Simba"); // reading kept, never replaced
    expect(r.blocking).toBe(false);
  });

  it("two unknown names: the similar one is paired with its missing player, the other is a substitute", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [
          xPlayer(HARD_NAMES.boss, 1),
          xPlayer(HARD_NAMES.lion, 1),
          xPlayer("Qwerty", 0),
          xPlayer("Ibou_221", 3),
        ]),
      ]),
      roster,
    );
    const [, , qwerty, ibou] = r.teams[0].players;
    expect(ibou.resolution).toMatchObject({ kind: "renamed", playerId: "p_ibou" });
    expect(qwerty.resolution).toEqual({
      kind: "substitute",
      teamId: "t_lions",
      renameOptions: ["p_moussa", "p_pape"],
    });
  });

  it("registered substitute is recognized like any player", () => {
    const players = lionsFull();
    players[3] = xPlayer("PapeSub", 2);
    const r = resolveTeams(extraction([xTeam(1, players)]), roster);
    expect(r.teams[0].players[3].resolution).toMatchObject({ kind: "matched", playerId: "p_pape" });
    expect(r.teams[0].level).toBe("ok");
  });

  it("unknown name with nobody missing is proposed as substitute (team of Y?)", () => {
    const small: Team[] = [
      {
        id: "t1",
        name: "Trio",
        players: [player("a", "Alpha"), player("b", "Bravo"), player("c", "Charlie")],
      },
    ];
    const r = resolveTeams(
      extraction([
        xTeam(1, [
          xPlayer("Alpha", 1),
          xPlayer("Bravo", 1),
          xPlayer("Charlie", 1),
          xPlayer("ZuluNew", 2),
        ]),
      ]),
      small,
    );
    const zulu = r.teams[0].players[3];
    expect(zulu.resolution).toEqual({ kind: "substitute", teamId: "t1", renameOptions: [] });
    expect(zulu.notes).toContain("Remplaçant de l'équipe Trio ?");
    expect(zulu.level).toBe("confirm");
    expect(r.blocking).toBe(false);
  });

  it("several unknown names and several missing players: substitute with rename options", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [
          xPlayer(HARD_NAMES.boss, 1),
          xPlayer(HARD_NAMES.lion, 1),
          xPlayer("Qwerty", 0),
          xPlayer("Zxcvb", 0),
        ]),
      ]),
      roster,
    );
    const q = r.teams[0].players[2].resolution;
    expect(q.kind).toBe("substitute");
    if (q.kind === "substitute")
      expect(q.renameOptions.sort()).toEqual(["p_ibou", "p_moussa", "p_pape"]);
  });
});

describe("resolveTeams — blocking cases", () => {
  it("totally unknown group blocks: the organizer picks the team", () => {
    const r = resolveTeams(
      extraction([xTeam(7, [xPlayer("Nobody1", 0), xPlayer("Nobody2", 1)])]),
      roster,
    );
    expect(r.teams[0]).toMatchObject({ teamId: null, status: "unknown", level: "blocking" });
    expect(r.teams[0].players.every((p) => p.level === "blocking")).toBe(true);
    expect(r.blocking).toBe(true);
    expect(r.issues.map((i) => i.code)).toEqual(["team_unknown"]);
  });

  it("players of two teams in equal numbers → conflict, blocking", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [
          xPlayer(HARD_NAMES.boss, 0),
          xPlayer(HARD_NAMES.lion, 0),
          xPlayer("X_Raptor", 0),
          xPlayer("SEN", 0),
        ]),
      ]),
      roster,
    );
    expect(r.teams[0]).toMatchObject({ status: "conflict", teamId: null, level: "blocking" });
    expect(r.issues[0]).toMatchObject({ code: "team_conflict", severity: "error" });
  });

  it("one player of another team in a clear majority → identified, player flagged", () => {
    const players = lionsFull();
    players[3] = xPlayer("AwaQueen", 0);
    const r = resolveTeams(extraction([xTeam(1, players)]), roster);
    expect(r.teams[0].teamId).toBe("t_lions");
    expect(r.teams[0].players[3].resolution).toMatchObject({
      kind: "otherTeam",
      playerId: "p_awa",
      teamId: "t_dakar",
    });
    expect(r.teams[0].players[3].level).toBe("confirm");
    expect(r.issues.map((i) => i.code)).toContain("team_mixed");
    expect(r.blocking).toBe(false);
  });

  it("same team recognized in two groups → error, blocking", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [xPlayer(HARD_NAMES.boss, 0), xPlayer(HARD_NAMES.lion, 0)]),
        xTeam(2, [xPlayer("Moussa10", 0), xPlayer("Ibou_SN", 0)]),
      ]),
      roster,
    );
    expect(r.issues.map((i) => i.code)).toContain("team_twice");
    expect(r.blocking).toBe(true);
  });

  it("same player recognized twice → warning", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [xPlayer(HARD_NAMES.boss, 0), xPlayer(HARD_NAMES.lion, 0)]),
        xTeam(2, [xPlayer("X_Raptor", 0), xPlayer("SEN", 0), xPlayer("BOSS Ndiaye", 0)]),
      ]),
      roster,
    );
    expect(r.issues.find((i) => i.code === "player_twice")).toMatchObject({ severity: "warning" });
  });
});

describe("resolveTeams — partial readings and the AI's opinion", () => {
  it("reading with � is matched, flagged, and the exact known name is suggested", () => {
    const players = lionsFull();
    players[0] = xPlayer("꧁ᴮᴼˢˢ亗Ndi�ye꧂", 4, { name_confidence: 0.6 });
    const r = resolveTeams(extraction([xTeam(1, players)]), roster);
    const boss = r.teams[0].players[0];
    expect(boss.resolution).toMatchObject({ kind: "matched", playerId: "p_boss" });
    expect(boss.level).toBe("confirm");
    expect(boss.suggestedName).toBe(HARD_NAMES.boss);
    expect(boss.rawName).toBe("꧁ᴮᴼˢˢ亗Ndi�ye꧂");
    expect(boss.notes).toContain("Lecture partielle (caractères illisibles).");
  });

  it("low AI confidence on an exact name still asks for confirmation", () => {
    const players = lionsFull();
    players[2] = xPlayer("Moussa10", 1, { name_confidence: 0.4 });
    const r = resolveTeams(extraction([xTeam(1, players)]), roster);
    expect(r.teams[0].players[2].level).toBe("confirm");
    expect(r.teams[0].players[2].suggestedName).toBe("Moussa10");
  });

  it("partial reading of a renamed player suggests the registered name", () => {
    const players = lionsFull();
    players[1] = xPlayer("K�ng�Simba", 5);
    const r = resolveTeams(extraction([xTeam(1, players)]), roster);
    expect(r.teams[0].players[1].resolution.kind).toBe("renamed");
    expect(r.teams[0].players[1].suggestedName).toBe(HARD_NAMES.lion);
  });

  it("never trusts the AI's ids: wrong player/team ids are overridden and noted", () => {
    const players = lionsFull();
    players[0] = xPlayer(HARD_NAMES.boss, 4, { matched_player_id: "p_raptor" });
    const r = resolveTeams(
      extraction([xTeam(1, players, { matched_team_id: "t_raptors" })]),
      roster,
    );
    const boss = r.teams[0].players[0];
    expect(boss.resolution).toMatchObject({ playerId: "p_boss" });
    expect(boss.aiPlayerId).toBe("p_raptor");
    expect(boss.level).toBe("confirm");
    expect(boss.notes).toContain("L'IA proposait un autre joueur.");
    expect(r.issues.map((i) => i.code)).toContain("ai_team_disagrees");
  });
});

describe("resolveTeams — solo mode", () => {
  const solo: Team[] = [
    { id: "s1", name: HARD_NAMES.sen, players: [player("p1", HARD_NAMES.sen)] },
    { id: "s2", name: HARD_NAMES.god, players: [player("p2", HARD_NAMES.god)] },
  ];

  it("recognizes each player as their own team", () => {
    const r = resolveTeams(
      extraction([xTeam(1, [xPlayer("SEN", 5)]), xTeam(2, [xPlayer(HARD_NAMES.god, 2)])]),
      solo,
    );
    expect(r.teams.map((t) => t.teamId)).toEqual(["s1", "s2"]);
    expect(r.blocking).toBe(false);
  });

  it("a renamed solo player cannot be guessed: the organizer picks", () => {
    const r = resolveTeams(extraction([xTeam(1, [xPlayer("BrandNewName", 5)])]), solo);
    expect(r.teams[0].level).toBe("blocking");
  });
});

describe("resolveTeams — in-game team label (ÉQUIPE10)", () => {
  const labelled: Team[] = sampleRoster().map((t, i) => ({
    ...t,
    lobbyLabel: ["ÉQUIPE10", "ÉQUIPE6", "ÉQUIPE1"][i],
  }));

  it("identifies a team by its label even when no player is recognized", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [xPlayer("Nobody1", 0), xPlayer("Nobody2", 1)], {
          displayed_team_label: "ÉQUIPE6",
        }),
      ]),
      labelled,
    );
    expect(r.teams[0]).toMatchObject({
      teamId: "t_raptors",
      status: "identified",
      identifiedBy: "label",
      level: "confirm",
    });
    expect(r.teams[0].players.map((p) => p.resolution.kind)).toEqual(["substitute", "substitute"]);
    expect(r.blocking).toBe(false);
  });

  it("never confuses ÉQUIPE1 with ÉQUIPE10, and tolerates accents and spaces", () => {
    const r = resolveTeams(
      extraction([
        xTeam(1, [xPlayer("Killer", 0)], { displayed_team_label: "EQUIPE 1" }),
        xTeam(2, [xPlayer(HARD_NAMES.lion, 0)], { displayed_team_label: "Équipe10" }),
      ]),
      labelled,
    );
    expect(r.teams.map((t) => t.teamId)).toEqual(["t_dakar", "t_lions"]);
  });

  it("warns when the players clearly belong to another team than the label", () => {
    const r = resolveTeams(
      extraction([xTeam(1, lionsFull(), { displayed_team_label: "ÉQUIPE6" })]),
      labelled,
    );
    expect(r.teams[0].teamId).toBe("t_raptors");
    expect(r.issues.find((i) => i.code === "label_disagrees")).toMatchObject({
      severity: "warning",
    });
  });

  it("falls back to the players' vote for an unknown label", () => {
    const r = resolveTeams(
      extraction([xTeam(1, lionsFull(), { displayed_team_label: "ÉQUIPE99" })]),
      labelled,
    );
    expect(r.teams[0]).toMatchObject({ teamId: "t_lions", identifiedBy: "players" });
  });

  it("mentions the unknown label when nothing matches", () => {
    const r = resolveTeams(
      extraction([xTeam(1, [xPlayer("Nobody", 0)], { displayed_team_label: "ÉQUIPE99" })]),
      labelled,
    );
    expect(r.issues[0].message).toContain("ÉQUIPE99");
    expect(r.blocking).toBe(true);
  });
});
