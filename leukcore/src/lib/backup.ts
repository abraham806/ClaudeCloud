import "server-only";
import { and, eq, inArray, lt } from "drizzle-orm";
import {
  alerteReglages,
  articles,
  commandeLignes,
  commandes,
  comptages,
  db,
  demandes,
  dossiers,
  emplacements,
  fournisseurs,
  mouvements,
  postes,
  sauvegardes,
  users,
} from "@/db";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Exec = typeof db | Tx;

export const BACKUP_VERSION = 1;
const RETENTION_DAYS = 90;

/** Copie complète des données de stock d'une imprimerie. */
export async function snapshotOrg(orgId: string, x: Exec = db) {
  const cmd = await x.select().from(commandes).where(eq(commandes.orgId, orgId));
  const [postesRows, usersRows, emp, four, art, dos, dem, mvt, lignes, comp, alertes] = await Promise.all([
    x.select().from(postes).where(eq(postes.orgId, orgId)),
    x.select({ id: users.id, name: users.name, email: users.email, role: users.role, posteId: users.posteId, active: users.active }).from(users).where(eq(users.orgId, orgId)),
    x.select().from(emplacements).where(eq(emplacements.orgId, orgId)),
    x.select().from(fournisseurs).where(eq(fournisseurs.orgId, orgId)),
    x.select().from(articles).where(eq(articles.orgId, orgId)),
    x.select().from(dossiers).where(eq(dossiers.orgId, orgId)),
    x.select().from(demandes).where(eq(demandes.orgId, orgId)),
    x.select().from(mouvements).where(eq(mouvements.orgId, orgId)),
    cmd.length ? x.select().from(commandeLignes).where(inArray(commandeLignes.commandeId, cmd.map((c) => c.id))) : Promise.resolve([]),
    x.select().from(comptages).where(eq(comptages.orgId, orgId)),
    x.select().from(alerteReglages).where(eq(alerteReglages.orgId, orgId)),
  ]);
  return {
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    tables: {
      postes: postesRows,
      users: usersRows,
      emplacements: emp,
      fournisseurs: four,
      articles: art,
      dossiers: dos,
      demandes: dem,
      mouvements: mvt,
      commandes: cmd,
      commandeLignes: lignes,
      comptages: comp,
      alerteReglages: alertes,
    },
  };
}

export type Snapshot = Awaited<ReturnType<typeof snapshotOrg>>;

export async function createBackup(orgId: string, type: "auto" | "manuelle" | "avant_restauration", userId: string | null, x: Exec = db) {
  const data = await snapshotOrg(orgId, x);
  const taille = Buffer.byteLength(JSON.stringify(data));
  const [row] = await x.insert(sauvegardes).values({ orgId, type, creeParId: userId, taille, donnees: data }).returning({ id: sauvegardes.id, createdAt: sauvegardes.createdAt });
  return { ...row, taille };
}

export async function purgeOldBackups(orgId: string) {
  const limit = new Date(Date.now() - RETENTION_DAYS * 86400000);
  await db.delete(sauvegardes).where(and(eq(sauvegardes.orgId, orgId), lt(sauvegardes.createdAt, limit)));
}

/** Les dates reviennent du JSON sous forme de texte : on les retransforme. */
function revive<T extends Record<string, unknown>>(rows: unknown[] | undefined, orgId: string, keepUsers: Set<string>): T[] {
  const USER_KEYS = ["userId", "demandeurId", "traiteParId", "proposePar", "creeParId", "compteParId"];
  return (rows ?? []).map((r) => {
    const o: Record<string, unknown> = { ...(r as Record<string, unknown>) };
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string" && /At$/.test(k)) o[k] = new Date(v);
    }
    for (const k of USER_KEYS) if (k in o && o[k] && !keepUsers.has(String(o[k]))) o[k] = null;
    if ("orgId" in o) o.orgId = orgId;
    return o as T;
  });
}

/**
 * Remet les données de stock dans l'état de la sauvegarde. Les comptes
 * utilisateurs et le journal ne sont jamais touchés ; l'état actuel est
 * d'abord copié dans une sauvegarde « avant restauration ».
 */
export async function restoreBackup(orgId: string, backupId: string, userId: string) {
  const [b] = await db.select().from(sauvegardes).where(and(eq(sauvegardes.id, backupId), eq(sauvegardes.orgId, orgId))).limit(1);
  if (!b) throw new Error("Sauvegarde introuvable.");
  const snap = b.donnees as Snapshot;
  if (!snap || snap.version !== BACKUP_VERSION || !snap.tables) throw new Error("Format de sauvegarde inconnu.");
  const t = snap.tables;

  await db.transaction(async (tx) => {
    await createBackup(orgId, "avant_restauration", userId, tx);
    const current = await tx.select({ id: users.id }).from(users).where(eq(users.orgId, orgId));
    const keep = new Set(current.map((u) => u.id));

    const cmdIds = (await tx.select({ id: commandes.id }).from(commandes).where(eq(commandes.orgId, orgId))).map((c) => c.id);
    await tx.delete(comptages).where(eq(comptages.orgId, orgId));
    if (cmdIds.length) await tx.delete(commandeLignes).where(inArray(commandeLignes.commandeId, cmdIds));
    await tx.delete(commandes).where(eq(commandes.orgId, orgId));
    await tx.delete(mouvements).where(eq(mouvements.orgId, orgId));
    await tx.delete(demandes).where(eq(demandes.orgId, orgId));
    await tx.delete(dossiers).where(eq(dossiers.orgId, orgId));
    await tx.delete(articles).where(eq(articles.orgId, orgId));
    await tx.delete(fournisseurs).where(eq(fournisseurs.orgId, orgId));
    await tx.delete(emplacements).where(eq(emplacements.orgId, orgId));
    await tx.delete(alerteReglages).where(eq(alerteReglages.orgId, orgId));

    for (const p of revive<typeof postes.$inferInsert>(t.postes, orgId, keep)) {
      await tx.insert(postes).values(p).onConflictDoUpdate({ target: postes.id, set: { name: p.name, active: p.active } });
    }
    const ins = async <T extends Record<string, unknown>>(table: Parameters<typeof tx.insert>[0], rows: T[]) => {
      for (let i = 0; i < rows.length; i += 500) await tx.insert(table).values(rows.slice(i, i + 500) as never);
    };
    await ins(emplacements, revive(t.emplacements, orgId, keep));
    await ins(fournisseurs, revive(t.fournisseurs, orgId, keep));
    await ins(articles, revive(t.articles, orgId, keep));
    await ins(dossiers, revive(t.dossiers, orgId, keep));
    await ins(demandes, revive(t.demandes, orgId, keep));
    await ins(mouvements, revive(t.mouvements, orgId, keep));
    await ins(commandes, revive(t.commandes, orgId, keep));
    await ins(commandeLignes, revive(t.commandeLignes, orgId, keep));
    await ins(comptages, revive(t.comptages, orgId, keep));
    await ins(alerteReglages, revive(t.alerteReglages, orgId, keep));
  });
  return b;
}
