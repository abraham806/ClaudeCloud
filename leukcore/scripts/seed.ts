/**
 * Crée l'imprimerie de démonstration « demo » avec des données d'exemple.
 * Relançable : l'espace « demo » est supprimé puis recréé.
 *
 *   npm run db:seed
 */
import { config } from "dotenv";
import { eq } from "drizzle-orm";
import { createDb } from "../src/db/client";
import * as t from "../src/db/schema";
import { hashPassword, pinLookup } from "../src/lib/auth/crypto";
import { OFFRES } from "../src/lib/offres";

config({ path: ".env.local" });
config();

const DAY = 24 * 3600 * 1000;
const now = new Date();
const daysAgo = (d: number, hour = 9, minute = 0) => {
  const x = new Date(now.getTime() - d * DAY);
  x.setUTCHours(hour, minute, 0, 0);
  return x;
};
const isoDay = (d: Date) => d.toISOString().slice(0, 10);

export const DEMO_ACCOUNTS = {
  slug: "demo",
  responsable: { email: "responsable@demo.leukcore.app", password: "demo-responsable" },
  magasinier: { email: "magasin@demo.leukcore.app", password: "demo-magasin" },
  lecture: { email: "compta@demo.leukcore.app", password: "demo-compta" },
  pins: { offset4: "1234", offset2: "5678", adjoint: "2580" },
};

async function main() {
  const { client, db } = createDb();

  await db.delete(t.organizations).where(eq(t.organizations.slug, DEMO_ACCOUNTS.slug));

  const [org] = await db
    .insert(t.organizations)
    .values({ slug: DEMO_ACCOUNTS.slug, name: "Imprimerie de démonstration", plan: "imprimerie", maxUsers: OFFRES.imprimerie.maxUsers })
    .returning();
  const orgId = org.id;

  const [offset4, offset2, numerique, massicot] = await db
    .insert(t.postes)
    .values(
      ["Presse offset 4 couleurs", "Presse offset 2 couleurs", "Presse numérique", "Massicot"].map(
        (name) => ({ orgId, name }),
      ),
    )
    .returning();

  const [responsable, magasinier, adjoint, cond4, cond2] = await db
    .insert(t.users)
    .values([
      {
        orgId,
        name: "Responsable de production",
        email: DEMO_ACCOUNTS.responsable.email,
        passwordHash: await hashPassword(DEMO_ACCOUNTS.responsable.password),
        role: "responsable",
      },
      {
        orgId,
        name: "Magasinier principal",
        email: DEMO_ACCOUNTS.magasinier.email,
        passwordHash: await hashPassword(DEMO_ACCOUNTS.magasinier.password),
        role: "magasinier",
      },
      {
        orgId,
        name: "Magasinier adjoint",
        pinLookup: pinLookup(orgId, DEMO_ACCOUNTS.pins.adjoint),
        role: "magasinier",
      },
      {
        orgId,
        name: "Conducteur offset 4 couleurs",
        pinLookup: pinLookup(orgId, DEMO_ACCOUNTS.pins.offset4),
        role: "conducteur",
        posteId: offset4.id,
      },
      {
        orgId,
        name: "Conducteur offset 2 couleurs",
        pinLookup: pinLookup(orgId, DEMO_ACCOUNTS.pins.offset2),
        role: "conducteur",
        posteId: offset2.id,
      },
      {
        orgId,
        name: "Comptabilité",
        email: DEMO_ACCOUNTS.lecture.email,
        passwordHash: await hashPassword(DEMO_ACCOUNTS.lecture.password),
        role: "lecture",
      },
    ])
    .returning();

  const emp = Object.fromEntries(
    (
      await db
        .insert(t.emplacements)
        .values([
          { orgId, code: "EMP-A-P03", label: "Allée A, palette 03", zone: "Papiers" },
          { orgId, code: "EMP-A-P07", label: "Allée A, palette 07", zone: "Papiers" },
          { orgId, code: "EMP-A-P09", label: "Allée A, palette 09", zone: "Papiers" },
          { orgId, code: "EMP-CTP-E2", label: "Salle CTP, étagère 2", zone: "Plaques" },
          { orgId, code: "EMP-ENC-B1", label: "Armoire encres, B1", zone: "Encres" },
          { orgId, code: "EMP-ENC-B2", label: "Armoire encres, B2", zone: "Encres" },
          { orgId, code: "EMP-LIQ-01", label: "Zone liquides", zone: "Vernis et solutions" },
          { orgId, code: "EMP-ATL-A4", label: "Atelier, armoire 4", zone: "Atelier" },
          { orgId, code: "EMP-C-R01", label: "Allée C, rack 1", zone: "Bobines" },
        ])
        .returning()
    ).map((e) => [e.code, e.id]),
  );

  const [fPapier, fPlaques, fEncres, fPieces, fConso] = await db
    .insert(t.fournisseurs)
    .values([
      { orgId, name: "Papeterie (exemple)", delaiJours: 10 },
      { orgId, name: "Fournisseur de plaques (exemple)", delaiJours: 6 },
      { orgId, name: "Fournisseur d'encres (exemple)", delaiJours: 14 },
      { orgId, name: "Pièces presse (exemple)", delaiJours: 30 },
      { orgId, name: "Consommables (exemple)", delaiJours: 5 },
    ])
    .returning();
  const four = {
    papier: fPapier.id,
    plaques: fPlaques.id,
    encres: fEncres.id,
    pieces: fPieces.id,
    conso: fConso.id,
  };

  type NewArticle = typeof t.articles.$inferInsert;
  const art = (a: Omit<NewArticle, "orgId">): NewArticle => ({ orgId, ...a });
  const rows = await db
    .insert(t.articles)
    .values([
      art({ ref: "PAP-135-70100", name: "Couché brillant 135 g, 70×100", famille: "papier", unite: "feuille", feuillesParRame: 500, format: "70×100", grammage: 135, emplacementId: emp["EMP-A-P03"], fournisseurId: four.papier, seuil: 5000, stock: 3000, coutUnitaire: 92, lot: "2411-07" }),
      art({ ref: "PAP-080-6592", name: "Offset 80 g, 65×92", famille: "papier", unite: "feuille", feuillesParRame: 500, format: "65×92", grammage: 80, emplacementId: emp["EMP-A-P07"], fournisseurId: four.papier, seuil: 30000, stock: 56000, coutUnitaire: 38, lot: "2410-22" }),
      art({ ref: "PAP-350-70100", name: "Carte couchée 350 g, 70×100", famille: "papier", unite: "feuille", feuillesParRame: 250, format: "70×100", grammage: 350, emplacementId: emp["EMP-A-P09"], fournisseurId: four.papier, seuil: 1000, stock: 4500, coutUnitaire: 210, lot: "2412-03" }),
      art({ ref: "CTP-745-605", name: "Plaques CTP 745×605", famille: "plaque", unite: "piece", format: "745×605", emplacementId: emp["EMP-CTP-E2"], fournisseurId: four.plaques, seuil: 50, stock: 34, coutUnitaire: 2600 }),
      art({ ref: "ENC-C-PRO", name: "Encre cyan process", famille: "encre", unite: "kg", emplacementId: emp["EMP-ENC-B1"], fournisseurId: four.encres, seuil: 5, stock: 9, coutUnitaire: 9500, lot: "C-2409", peremption: "2027-04-30" }),
      art({ ref: "ENC-M-PRO", name: "Encre magenta process", famille: "encre", unite: "kg", emplacementId: emp["EMP-ENC-B2"], fournisseurId: four.encres, seuil: 5, stock: 6.5, coutUnitaire: 9800, lot: "M-2409", peremption: "2027-03-31" }),
      art({ ref: "ENC-J-PRO", name: "Encre jaune process", famille: "encre", unite: "kg", emplacementId: emp["EMP-ENC-B2"], fournisseurId: four.encres, seuil: 5, stock: 8, coutUnitaire: 9200, lot: "J-2410", peremption: "2027-05-31" }),
      art({ ref: "ENC-N-PRO", name: "Encre noire process", famille: "encre", unite: "kg", emplacementId: emp["EMP-ENC-B1"], fournisseurId: four.encres, seuil: 8, stock: 11, coutUnitaire: 8400, lot: "K-2410", peremption: "2027-05-31" }),
      art({ ref: "VER-ACR-B", name: "Vernis acrylique brillant", famille: "vernis", unite: "l", emplacementId: emp["EMP-LIQ-01"], fournisseurId: four.encres, seuil: 20, stock: 18, coutUnitaire: 4200, lot: "V-2408", peremption: "2027-01-31" }),
      art({ ref: "SOL-MOUIL", name: "Solution de mouillage", famille: "consommable", unite: "l", emplacementId: emp["EMP-LIQ-01"], fournisseurId: four.conso, seuil: 20, stock: 40, coutUnitaire: 2100, validationAuto: true }),
      art({ ref: "BL-1030-840", name: "Blanchet presse 4 couleurs", famille: "consommable", unite: "piece", format: "1 030×840 mm", emplacementId: emp["EMP-ATL-A4"], fournisseurId: four.pieces, seuil: 2, stock: 3, coutUnitaire: 85000 }),
      art({ ref: "CHIF-ATEL", name: "Chiffons d'atelier", famille: "consommable", unite: "kg", emplacementId: emp["EMP-ATL-A4"], fournisseurId: four.conso, seuil: 10, stock: 25, coutUnitaire: 900, validationAuto: true }),
      art({ ref: "COL-PUR", name: "Colle PUR reliure", famille: "consommable", unite: "kg", emplacementId: emp["EMP-ATL-A4"], fournisseurId: four.conso, seuil: 5, stock: 12, coutUnitaire: 6500 }),
      art({ ref: "KR-090-1000", name: "Bobine kraft 90 g", famille: "bobine", unite: "piece", format: "Laize 1 000 mm", grammage: 90, emplacementId: emp["EMP-C-R01"], fournisseurId: four.papier, seuil: 2, stock: 2, coutUnitaire: 310000 }),
    ])
    .returning();
  const A = Object.fromEntries(rows.map((r) => [r.ref, r]));

  // Dossiers de fabrication : prévu contre consommé.
  const dossierSpecs = [
    { numero: "OF-2410", titre: "Dépliants 3 volets", quantite: 6000, poste: offset2, papier: "PAP-080-6592", prevu: 3000, consomme: 3190, statut: "termine", start: 27, plaques: 8, encre: 2.4 },
    { numero: "OF-2414", titre: "Flyers A5", quantite: 10000, poste: offset4, papier: "PAP-135-70100", prevu: 1800, consomme: 1990, statut: "termine", start: 22, plaques: 8, encre: 3.1 },
    { numero: "OF-2418", titre: "Brochures A4", quantite: 5000, poste: offset4, papier: "PAP-135-70100", prevu: 2750, consomme: 2912, statut: "en_cours", start: 6, plaques: 8, encre: 6.1 },
    { numero: "OF-2421", titre: "Affiches A2", quantite: 1200, poste: offset4, papier: "PAP-135-70100", prevu: 640, consomme: 702, statut: "en_cours", start: 4, plaques: 4, encre: 1.8 },
    { numero: "OF-2422", titre: "Cartes de visite", quantite: 20000, poste: numerique, papier: "PAP-350-70100", prevu: 420, consomme: 431, statut: "en_cours", start: 3, plaques: 0, encre: 0 },
    { numero: "OF-2425", titre: "Catalogue 48 pages", quantite: 2000, poste: offset2, papier: "PAP-080-6592", prevu: 6200, consomme: 6480, statut: "en_cours", start: 5, plaques: 24, encre: 5.2 },
  ] as const;

  const mvts: (typeof t.mouvements.$inferInsert)[] = [];
  const dossierIds: Record<string, string> = {};
  for (const d of dossierSpecs) {
    const [row] = await db
      .insert(t.dossiers)
      .values({
        orgId,
        numero: d.numero,
        titre: d.titre,
        quantite: d.quantite,
        posteId: d.poste.id,
        feuillesPrevues: d.prevu,
        papierId: A[d.papier].id,
        statut: d.statut,
        termineAt: d.statut === "termine" ? daysAgo(d.start - 4, 17) : null,
        createdAt: daysAgo(d.start + 1, 8),
      })
      .returning();
    dossierIds[d.numero] = row.id;
    const base = { orgId, dossierId: row.id, posteId: d.poste.id, type: "sortie" as const };
    const papier = A[d.papier];
    const calage = Math.round(d.prevu * 0.03);
    const surplus = d.consomme - d.prevu;
    const production = d.consomme - calage - surplus;
    const userId = d.poste.id === offset2.id ? cond2.id : cond4.id;
    mvts.push(
      { ...base, articleId: papier.id, quantite: -calage, motif: "calage", userId, coutUnitaire: papier.coutUnitaire, createdAt: daysAgo(d.start, 8, 20) },
      { ...base, articleId: papier.id, quantite: -production, motif: "production", userId, coutUnitaire: papier.coutUnitaire, createdAt: daysAgo(d.start, 8, 45) },
    );
    if (surplus > 0) {
      mvts.push({ ...base, articleId: papier.id, quantite: -surplus, motif: "gache", userId, coutUnitaire: papier.coutUnitaire, createdAt: daysAgo(Math.max(d.start - 1, 0), 11, 10) });
    }
    if (d.plaques) {
      mvts.push({ ...base, articleId: A["CTP-745-605"].id, quantite: -d.plaques, motif: "production", userId, coutUnitaire: A["CTP-745-605"].coutUnitaire, createdAt: daysAgo(d.start, 7, 50) });
    }
    if (d.encre) {
      const parts = [
        ["ENC-C-PRO", 0.25],
        ["ENC-M-PRO", 0.25],
        ["ENC-J-PRO", 0.2],
        ["ENC-N-PRO", 0.3],
      ] as const;
      for (const [ref, share] of parts) {
        mvts.push({ ...base, articleId: A[ref].id, quantite: -Math.round(d.encre * share * 10) / 10, motif: "production", userId, coutUnitaire: A[ref].coutUnitaire, createdAt: daysAgo(d.start, 8, 5) });
      }
    }
  }
  // Réceptions du mois.
  mvts.push(
    { orgId, articleId: A["PAP-080-6592"].id, type: "entree", quantite: 40000, lot: "2410-22", userId: magasinier.id, coutUnitaire: 38, createdAt: daysAgo(26, 10) },
    { orgId, articleId: A["PAP-135-70100"].id, type: "entree", quantite: 10000, lot: "2411-07", userId: magasinier.id, coutUnitaire: 92, createdAt: daysAgo(20, 10) },
    { orgId, articleId: A["ENC-N-PRO"].id, type: "entree", quantite: 10, lot: "K-2410", userId: magasinier.id, coutUnitaire: 8400, createdAt: daysAgo(15, 9) },
    { orgId, articleId: A["SOL-MOUIL"].id, type: "sortie", quantite: -6, motif: "production", posteId: offset4.id, userId: cond4.id, coutUnitaire: 2100, createdAt: daysAgo(9, 7, 30) },
    { orgId, articleId: A["VER-ACR-B"].id, type: "sortie", quantite: -7, motif: "production", posteId: offset4.id, userId: cond4.id, coutUnitaire: 4200, createdAt: daysAgo(8, 14) },
    { orgId, articleId: A["BL-1030-840"].id, type: "sortie", quantite: -1, motif: "maintenance", posteId: offset4.id, userId: cond4.id, coutUnitaire: 85000, createdAt: daysAgo(12, 16) },
  );
  await db.insert(t.mouvements).values(mvts);

  // Demandes du jour : une à valider, une en préparation, une prête, une remise.
  const today = (h: number, m: number) => daysAgo(0, h, m);
  await db.insert(t.demandes).values([
    { orgId, dossierId: dossierIds["OF-2418"], articleId: A["PAP-135-70100"].id, posteId: offset4.id, demandeurId: cond4.id, quantite: 1000, motif: "production", statut: "demandee", demandeeAt: today(10, 42), createdAt: today(10, 42) },
    { orgId, dossierId: dossierIds["OF-2425"], articleId: A["CTP-745-605"].id, posteId: offset2.id, demandeurId: cond2.id, quantite: 8, motif: "production", statut: "en_preparation", demandeeAt: today(10, 55), valideeAt: today(11, 0), traiteParId: magasinier.id, createdAt: today(10, 55) },
    { orgId, dossierId: dossierIds["OF-2418"], articleId: A["SOL-MOUIL"].id, posteId: offset4.id, demandeurId: cond4.id, quantite: 2, motif: "production", statut: "prete", validationAuto: true, demandeeAt: today(11, 8), valideeAt: today(11, 8), preteAt: today(11, 15), traiteParId: magasinier.id, createdAt: today(11, 8) },
    { orgId, dossierId: dossierIds["OF-2425"], articleId: A["ENC-N-PRO"].id, posteId: offset2.id, demandeurId: cond2.id, quantite: 1, motif: "production", statut: "remise", demandeeAt: today(9, 30), valideeAt: today(9, 33), preteAt: today(9, 38), remiseAt: today(9, 41), traiteParId: magasinier.id, createdAt: today(9, 30) },
  ]);

  // Inventaire tournant du jour.
  const jour = isoDay(now);
  await db.insert(t.comptages).values([
    { orgId, articleId: A["CTP-745-605"].id, jour, attendu: 40, compte: 34, ecart: -6, compteParId: adjoint.id, compteAt: today(8, 15) },
    { orgId, articleId: A["ENC-C-PRO"].id, jour, attendu: 9, compte: 9, ecart: 0, compteParId: adjoint.id, compteAt: today(8, 25) },
    { orgId, articleId: A["PAP-080-6592"].id, jour },
    { orgId, articleId: A["VER-ACR-B"].id, jour },
    { orgId, articleId: A["COL-PUR"].id, jour },
  ]);

  // Commandes fournisseurs attendues.
  const [bc188, bc190] = await db
    .insert(t.commandes)
    .values([
      { orgId, numero: "BC-0188", fournisseurId: four.papier, statut: "envoyee", attenduLe: isoDay(new Date(now.getTime() + DAY)), creeParId: responsable.id, envoyeeAt: daysAgo(9, 15), createdAt: daysAgo(9, 15) },
      { orgId, numero: "BC-0190", fournisseurId: four.encres, statut: "envoyee", attenduLe: isoDay(new Date(now.getTime() + 5 * DAY)), creeParId: responsable.id, envoyeeAt: daysAgo(4, 11), createdAt: daysAgo(4, 11) },
    ])
    .returning();
  await db.insert(t.commandeLignes).values([
    { commandeId: bc188.id, articleId: A["PAP-080-6592"].id, quantite: 40000 },
    { commandeId: bc190.id, articleId: A["ENC-C-PRO"].id, quantite: 5 },
    { commandeId: bc190.id, articleId: A["ENC-J-PRO"].id, quantite: 5 },
    { commandeId: bc190.id, articleId: A["ENC-N-PRO"].id, quantite: 5 },
  ]);

  await db.insert(t.alerteReglages).values([
    { orgId, type: "stock_critique", whatsapp: true, sms: true, email: true },
    { orgId, type: "commande", whatsapp: true, sms: false, email: true },
    { orgId, type: "gache", whatsapp: true, sms: false, email: true },
    { orgId, type: "ecart", whatsapp: false, sms: false, email: true },
    { orgId, type: "retard", whatsapp: true, sms: false, email: false },
    { orgId, type: "sauvegarde", whatsapp: false, sms: true, email: true },
  ]);

  await db.insert(t.journal).values([
    { orgId, userId: responsable.id, acteur: responsable.name, categorie: "reglage", action: "Seuil du vernis acrylique passé de 15 L à 20 L", createdAt: today(8, 2) },
    { orgId, userId: adjoint.id, acteur: adjoint.name, categorie: "stock", action: "Comptage : plaques CTP 745×605, écart de −6", createdAt: today(8, 15) },
    { orgId, userId: magasinier.id, acteur: magasinier.name, categorie: "demande", action: "Sortie remise : encre noire process, 1 kg, OF-2425", createdAt: today(9, 41) },
  ]);

  void massicot;
  await client.end();
  console.log(`Imprimerie « ${DEMO_ACCOUNTS.slug} » prête.`);
  console.log(`  Responsable : ${DEMO_ACCOUNTS.responsable.email} / ${DEMO_ACCOUNTS.responsable.password}`);
  console.log(`  Magasinier  : ${DEMO_ACCOUNTS.magasinier.email} / ${DEMO_ACCOUNTS.magasinier.password}`);
  console.log(`  Conducteurs : PIN ${DEMO_ACCOUNTS.pins.offset4} (offset 4 couleurs), ${DEMO_ACCOUNTS.pins.offset2} (offset 2 couleurs)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
