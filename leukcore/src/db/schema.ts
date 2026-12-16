import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const qty = (name: string) => numeric(name, { precision: 14, scale: 3, mode: "number" });
const money = (name: string) => numeric(name, { precision: 14, scale: 2, mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const roleEnum = pgEnum("role", ["responsable", "magasinier", "conducteur", "lecture"]);
export const familleEnum = pgEnum("famille", [
  "papier",
  "encre",
  "vernis",
  "plaque",
  "consommable",
  "bobine",
  "autre",
]);
export const uniteEnum = pgEnum("unite", ["feuille", "kg", "l", "piece", "m"]);
export const statutDemandeEnum = pgEnum("statut_demande", [
  "demandee",
  "en_preparation",
  "prete",
  "remise",
  "refusee",
]);
export const motifEnum = pgEnum("motif", ["production", "calage", "gache", "maintenance"]);
export const typeMouvementEnum = pgEnum("type_mouvement", ["entree", "sortie", "ajustement"]);

/** Une imprimerie cliente (un espace LeukCore). */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  plan: text("plan").notNull().default("imprimerie"),
  maxUsers: integer("max_users").notNull().default(15),
  gacheObjectif: numeric("gache_objectif", { precision: 5, scale: 2, mode: "number" })
    .notNull()
    .default(5),
  whatsapp: text("whatsapp"),
  /** Fuseau horaire de l'atelier, pour afficher les heures et découper les journées. */
  timezone: text("timezone").notNull().default("Africa/Dakar"),
  rapportEmail: boolean("rapport_email").notNull().default(true),
  rapportWhatsapp: boolean("rapport_whatsapp").notNull().default(false),
  createdAt: createdAt(),
});

export const postes = pgTable(
  "postes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
  },
  (t) => [index("postes_org_idx").on(t.orgId)],
);

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email"),
    passwordHash: text("password_hash"),
    /** HMAC du code PIN, propre à l'imprimerie : un PIN identifie une seule personne. */
    pinLookup: text("pin_lookup"),
    role: roleEnum("role").notNull(),
    posteId: uuid("poste_id").references(() => postes.id, { onDelete: "set null" }),
    active: boolean("active").notNull().default(true),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("users_org_email_idx").on(t.orgId, t.email),
    uniqueIndex("users_org_pin_idx").on(t.orgId, t.pinLookup),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    /** Empreinte SHA-256 du jeton : le jeton lui-même ne reste que dans le cookie. */
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    success: boolean("success").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("login_attempts_key_idx").on(t.key, t.createdAt)],
);

export const emplacements = pgTable(
  "emplacements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    label: text("label").notNull(),
    zone: text("zone"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("emplacements_org_code_idx").on(t.orgId, t.code)],
);

export const fournisseurs = pgTable(
  "fournisseurs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    delaiJours: integer("delai_jours").notNull().default(7),
    contact: text("contact"),
    createdAt: createdAt(),
  },
  (t) => [index("fournisseurs_org_idx").on(t.orgId)],
);

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    ref: text("ref").notNull(),
    name: text("name").notNull(),
    famille: familleEnum("famille").notNull(),
    /** Unité de base du stock : les papiers sont comptés en feuilles. */
    unite: uniteEnum("unite").notNull(),
    feuillesParRame: integer("feuilles_par_rame"),
    format: text("format"),
    grammage: integer("grammage"),
    emplacementId: uuid("emplacement_id").references(() => emplacements.id, {
      onDelete: "set null",
    }),
    fournisseurId: uuid("fournisseur_id").references(() => fournisseurs.id, {
      onDelete: "set null",
    }),
    seuil: qty("seuil").notNull().default(0),
    stock: qty("stock").notNull().default(0),
    /** Coût en FCFA par unité de base (feuille, kg, litre, pièce). */
    coutUnitaire: money("cout_unitaire").notNull().default(0),
    validationAuto: boolean("validation_auto").notNull().default(false),
    lot: text("lot"),
    peremption: date("peremption"),
    photoUrl: text("photo_url"),
    /** actif, propose (proposé par l'atelier, à valider) ou archive */
    statut: text("statut").notNull().default("actif"),
    proposePar: uuid("propose_par").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("articles_org_ref_idx").on(t.orgId, t.ref)],
);

/** Ordre de fabrication (OF) : un travail à imprimer. */
export const dossiers = pgTable(
  "dossiers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    numero: text("numero").notNull(),
    titre: text("titre").notNull(),
    quantite: integer("quantite").notNull(),
    posteId: uuid("poste_id").references(() => postes.id, { onDelete: "set null" }),
    /** Papier prévu pour le dossier, en feuilles. */
    feuillesPrevues: integer("feuilles_prevues").notNull().default(0),
    papierId: uuid("papier_id").references(() => articles.id, { onDelete: "set null" }),
    statut: text("statut").notNull().default("en_cours"),
    termineAt: timestamp("termine_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("dossiers_org_numero_idx").on(t.orgId, t.numero)],
);

export const demandes = pgTable(
  "demandes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    /** Identifiant créé par la tablette : un envoi rejoué hors ligne ne crée pas de doublon. */
    clientId: uuid("client_id").unique(),
    dossierId: uuid("dossier_id").references(() => dossiers.id, { onDelete: "set null" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    posteId: uuid("poste_id").references(() => postes.id, { onDelete: "set null" }),
    demandeurId: uuid("demandeur_id").references(() => users.id, { onDelete: "set null" }),
    quantite: qty("quantite").notNull(),
    motif: motifEnum("motif").notNull(),
    statut: statutDemandeEnum("statut").notNull().default("demandee"),
    validationAuto: boolean("validation_auto").notNull().default(false),
    traiteParId: uuid("traite_par_id").references(() => users.id, { onDelete: "set null" }),
    demandeeAt: timestamp("demandee_at", { withTimezone: true }).notNull().defaultNow(),
    valideeAt: timestamp("validee_at", { withTimezone: true }),
    preteAt: timestamp("prete_at", { withTimezone: true }),
    remiseAt: timestamp("remise_at", { withTimezone: true }),
    refuseeAt: timestamp("refusee_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("demandes_org_statut_idx").on(t.orgId, t.statut, t.createdAt)],
);

export const mouvements = pgTable(
  "mouvements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    type: typeMouvementEnum("type").notNull(),
    /** Positive pour une entrée, négative pour une sortie, signée pour un ajustement. */
    quantite: qty("quantite").notNull(),
    dossierId: uuid("dossier_id").references(() => dossiers.id, { onDelete: "set null" }),
    posteId: uuid("poste_id").references(() => postes.id, { onDelete: "set null" }),
    demandeId: uuid("demande_id").references(() => demandes.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    motif: motifEnum("motif"),
    lot: text("lot"),
    note: text("note"),
    coutUnitaire: money("cout_unitaire").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    index("mouvements_org_date_idx").on(t.orgId, t.createdAt),
    index("mouvements_article_idx").on(t.articleId, t.createdAt),
    index("mouvements_dossier_idx").on(t.dossierId),
  ],
);

export const commandes = pgTable(
  "commandes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    numero: text("numero").notNull(),
    fournisseurId: uuid("fournisseur_id").references(() => fournisseurs.id, {
      onDelete: "set null",
    }),
    /** preparee, envoyee, recue ou annulee */
    statut: text("statut").notNull().default("preparee"),
    attenduLe: date("attendu_le"),
    creeParId: uuid("cree_par_id").references(() => users.id, { onDelete: "set null" }),
    envoyeeAt: timestamp("envoyee_at", { withTimezone: true }),
    recueAt: timestamp("recue_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("commandes_org_numero_idx").on(t.orgId, t.numero)],
);

export const commandeLignes = pgTable("commande_lignes", {
  id: uuid("id").primaryKey().defaultRandom(),
  commandeId: uuid("commande_id")
    .notNull()
    .references(() => commandes.id, { onDelete: "cascade" }),
  articleId: uuid("article_id")
    .notNull()
    .references(() => articles.id, { onDelete: "cascade" }),
  quantite: qty("quantite").notNull(),
});

/** Inventaire tournant : quelques articles à compter chaque jour. */
export const comptages = pgTable(
  "comptages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    articleId: uuid("article_id")
      .notNull()
      .references(() => articles.id, { onDelete: "cascade" }),
    jour: date("jour").notNull(),
    attendu: qty("attendu"),
    compte: qty("compte"),
    ecart: qty("ecart"),
    compteParId: uuid("compte_par_id").references(() => users.id, { onDelete: "set null" }),
    compteAt: timestamp("compte_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("comptages_article_jour_idx").on(t.articleId, t.jour)],
);

export const alerteReglages = pgTable(
  "alerte_reglages",
  {
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    whatsapp: boolean("whatsapp").notNull().default(false),
    sms: boolean("sms").notNull().default(false),
    email: boolean("email").notNull().default(true),
  },
  (t) => [primaryKey({ columns: [t.orgId, t.type] })],
);

/** Journal des actions : qui a fait quoi, et quand. */
export const journal = pgTable(
  "journal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    acteur: text("acteur").notNull(),
    categorie: text("categorie").notNull(),
    action: text("action").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("journal_org_date_idx").on(t.orgId, t.createdAt)],
);

export const sauvegardes = pgTable(
  "sauvegardes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    /** auto, manuelle ou avant_restauration */
    type: text("type").notNull(),
    creeParId: uuid("cree_par_id").references(() => users.id, { onDelete: "set null" }),
    taille: integer("taille").notNull(),
    donnees: jsonb("donnees").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sauvegardes_org_date_idx").on(t.orgId, t.createdAt)],
);

export type Role = (typeof roleEnum.enumValues)[number];
export type Famille = (typeof familleEnum.enumValues)[number];
export type Unite = (typeof uniteEnum.enumValues)[number];
export type StatutDemande = (typeof statutDemandeEnum.enumValues)[number];
export type Motif = (typeof motifEnum.enumValues)[number];
export type Article = typeof articles.$inferSelect;
