import { asc, desc, eq } from "drizzle-orm";
import { OFFRES, type OffreId } from "@/lib/offres";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { ActionForm, InviteFields } from "@/components/form-card";
import { Icon } from "@/components/icons";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { alerteReglages, db, journal, postes, users } from "@/db";
import { DEFAULT_ALERTS } from "@/lib/alerts";
import { requireUser } from "@/lib/auth/session";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtRelative, fmtTime, isoDay } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/roles";
import {
  ajouterPoste,
  basculerActif,
  basculerAlerte,
  basculerPoste,
  enregistrerReglages,
  inviterUtilisateur,
  reinitialiserAcces,
} from "./actions";

export const metadata: Metadata = { title: "Administration" };

const ROLE_CHIP: Record<string, string> = { responsable: "chip-ink", magasinier: "chip-warn", conducteur: "chip-neutral", lecture: "chip-neutral" };
const CANAUX = [
  ["whatsapp", "WhatsApp"],
  ["sms", "SMS"],
  ["email", "E-mail"],
] as const;
const FUSEAUX = ["Africa/Dakar", "Africa/Abidjan", "Africa/Bamako", "Africa/Conakry", "Africa/Lome", "Africa/Douala", "Africa/Libreville", "Africa/Casablanca", "Europe/Paris"];

export default function AdministrationPage() {
  return (
    <>
      <PageHeader title="Administration" sub="Qui a accès, qui est prévenu, et tout ce qui a été fait." />
      <Suspense fallback={<LoadingBlock />}>
        <Admin />
      </Suspense>
    </>
  );
}

async function Admin() {
  const me = await requireUser(["responsable"]);
  const org = await getOrg(me.orgId);
  const tz = org.timezone;
  const now = new Date();
  const [team, posteRows, alertRows, logs] = await Promise.all([
    db
      .select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active, pin: users.pinLookup, lastSeenAt: users.lastSeenAt, poste: postes.name })
      .from(users)
      .leftJoin(postes, eq(postes.id, users.posteId))
      .where(eq(users.orgId, me.orgId))
      .orderBy(desc(users.active), asc(users.role), asc(users.name)),
    db.select().from(postes).where(eq(postes.orgId, me.orgId)).orderBy(desc(postes.active), asc(postes.name)),
    db.select().from(alerteReglages).where(eq(alerteReglages.orgId, me.orgId)),
    db.select().from(journal).where(eq(journal.orgId, me.orgId)).orderBy(desc(journal.createdAt)).limit(40),
  ]);
  const actifs = team.filter((u) => u.active).length;
  const tablettes = team.filter((u) => u.active && u.role === "conducteur").length;
  const alertMap = new Map(alertRows.map((a) => [a.type, a]));
  const activePostes = posteRows.filter((p) => p.active);
  const today = isoDay(now, tz);

  return (
    <>
      <section aria-labelledby="ab-titre" className="card flex flex-wrap items-center gap-x-10 gap-y-4 px-[22px] py-[18px]">
        <h2 id="ab-titre" className="flex items-center gap-2.5 text-[19px] font-medium tracking-[-0.01em]">
          Abonnement <span className="tag">{OFFRES[org.plan as OffreId]?.nom ?? org.plan}</span>
        </h2>
        <div className="flex min-w-[220px] flex-[1_1_260px] flex-col gap-2">
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-muted-2">Utilisateurs actifs</span>
            <span className="mono">
              {actifs} sur {org.maxUsers}
            </span>
          </div>
          <span aria-hidden="true" className="bar">
            <span className="bar-fill bg-cmyk" style={{ width: `${Math.min(100, (actifs / org.maxUsers) * 100)}%` }} />
          </span>
        </div>
        <div className="flex flex-col gap-0.5 text-sm">
          <span className="text-[13px] text-muted">Postes atelier</span>
          <span className="mono">
            {tablettes} conducteur{tablettes > 1 ? "s" : ""}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 text-sm">
          <span className="text-[13px] text-muted">Adresse de connexion</span>
          <span className="mono">{org.slug}</span>
        </div>
        <Link href="/#tarifs" className="btn btn-sm">
          Voir les offres
          <Icon name="chevron" size={15} />
        </Link>
      </section>

      <section aria-labelledby="u-titre" className="card min-w-0 px-2.5 pb-2 pt-[18px]">
        <h2 id="u-titre" className="px-3 pb-2.5 text-[19px] font-medium tracking-[-0.01em]">Utilisateurs</h2>
        <div className="overflow-x-auto">
          <table className="table-lk min-w-[820px]">
            <thead>
              <tr>
                <th scope="col" className="w-[28%]">Nom ou poste</th>
                <th scope="col" className="w-[13%]">Rôle</th>
                <th scope="col" className="w-[13%]">Connexion</th>
                <th scope="col" className="w-[15%]">Dernière connexion</th>
                <th scope="col" className="w-[31%] !text-right"><span className="sr-only-lk">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {team.map((u) => (
                <tr key={u.id} className={u.active ? "" : "opacity-60"}>
                  <th scope="row">
                    {u.name}
                    <span className="sub">{u.email ?? u.poste ?? "Sans poste"}</span>
                  </th>
                  <td>
                    <span className={`chip ${ROLE_CHIP[u.role]}`}>{ROLE_LABEL[u.role]}</span>
                  </td>
                  <td className="whitespace-nowrap">{u.pin ? "Code PIN" : "Mot de passe"}</td>
                  <td className="text-sm">{u.active ? (u.lastSeenAt ? fmtRelative(u.lastSeenAt, now, tz) : "Jamais") : "Désactivé"}</td>
                  <td>
                    {u.id === me.userId ? (
                      <span className="block text-right text-sm text-muted">Vous</span>
                    ) : (
                      <div className="flex items-start justify-end gap-2">
                        {u.active ? (
                          <ActionButton action={reinitialiserAcces} fields={{ id: u.id }} className="btn btn-sm btn-outline" showOk confirm={`Donner un nouvel accès à ${u.name} ? L'ancien ne marchera plus.`}>
                            {u.pin ? "Nouveau code" : "Nouveau mot de passe"}
                          </ActionButton>
                        ) : null}
                        <ActionButton
                          action={basculerActif}
                          fields={{ id: u.id }}
                          className="btn btn-sm btn-outline"
                          confirm={u.active ? `Désactiver ${u.name} ? La personne sera déconnectée.` : undefined}
                        >
                          {u.active ? "Désactiver" : "Réactiver"}
                        </ActionButton>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <details className="mx-3 mb-3 mt-2 rounded-[4px] border border-line p-4 open:bg-paper-2">
          <summary className="cursor-pointer font-medium">Ajouter une personne</summary>
          <div className="mt-4">
            <ActionForm action={inviterUtilisateur} submitLabel="Créer l'accès" resetOnSuccess okMono>
              <InviteFields postes={activePostes.map((p) => ({ id: p.id, name: p.name }))} />
            </ActionForm>
          </div>
        </details>
      </section>


      <div className="flex flex-wrap items-start gap-4">
        <section id="alertes" aria-labelledby="al-titre" className="card min-w-0 flex-[1_1_440px] p-6">
          <h2 id="al-titre" className="text-[19px] font-medium">Alertes</h2>
          <p className="mb-3 text-sm text-muted">
            Envoyées au responsable{org.whatsapp ? `, WhatsApp ${org.whatsapp}` : ". Indiquez un numéro WhatsApp dans les réglages."}
          </p>
          <table className="table-lk">
            <thead>
              <tr>
                <th scope="col">Quand</th>
                {CANAUX.map(([, l]) => (
                  <th key={l} scope="col" className="!text-center">
                    {l}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DEFAULT_ALERTS.map((a) => {
                const cur = alertMap.get(a.type) ?? { ...a.defaults };
                return (
                  <tr key={a.type}>
                    <th scope="row" className="!whitespace-normal !font-normal">
                      {a.label}
                    </th>
                    {CANAUX.map(([c, l]) => {
                      const on = cur[c];
                      return (
                        <td key={c} className="!text-center">
                          <ActionButton
                            action={basculerAlerte}
                            fields={{ type: a.type, canal: c }}
                            className={`inline-flex h-7 w-12 items-center rounded-full p-0.5 transition-colors ${on ? "justify-end bg-ink" : "justify-start bg-line"}`}
                          >
                            <span className={`block size-6 rounded-full ${on ? "bg-cmyk" : "bg-white"}`} />
                            <span className="sr-only-lk">
                              {a.label} par {l} : {on ? "activé" : "désactivé"}
                            </span>
                          </ActionButton>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section aria-labelledby="r-titre" className="card min-w-0 flex-[1_1_380px] p-6">
          <h2 id="r-titre" className="mb-4 text-[19px] font-medium">Réglages de l&apos;imprimerie</h2>
          <ActionForm action={enregistrerReglages} submitLabel="Enregistrer">
            <label className="label">
              Nom
              <input name="name" defaultValue={org.name} required className="field font-normal" />
            </label>
            <div className="flex flex-wrap gap-4">
              <label className="label w-44">
                Objectif de gâche (%)
                <input name="gacheObjectif" defaultValue={String(org.gacheObjectif).replace(".", ",")} inputMode="decimal" className="field mono font-normal" />
              </label>
              <label className="label min-w-48 flex-1">
                WhatsApp des alertes
                <input name="whatsapp" defaultValue={org.whatsapp ?? ""} placeholder="+221 77 000 00 00" inputMode="tel" className="field mono font-normal" />
              </label>
            </div>
            <label className="label">
              Fuseau horaire
              <select name="timezone" defaultValue={org.timezone} className="field font-normal">
                {(FUSEAUX.includes(org.timezone) ? FUSEAUX : [org.timezone, ...FUSEAUX]).map((z) => (
                  <option key={z} value={z}>
                    {z.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </ActionForm>
        </section>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section aria-labelledby="p-titre" className="card min-w-0 flex-[1_1_340px] p-6">
          <h2 id="p-titre" className="mb-1 text-[19px] font-medium">Machines et postes</h2>
          <p className="mb-2 text-sm text-muted">Ils servent pour la gâche par machine et le poste de chaque tablette.</p>
          {posteRows.map((p) => (
            <div key={p.id} className={`flex items-center justify-between gap-3 border-t border-line-2 py-2.5 ${p.active ? "" : "opacity-60"}`}>
              <span>{p.name}</span>
              <ActionButton action={basculerPoste} fields={{ id: p.id }} className="btn btn-sm">
                {p.active ? "Retirer" : "Remettre"}
              </ActionButton>
            </div>
          ))}
          <ActionForm action={ajouterPoste} submitLabel="Ajouter" className="mt-3 flex flex-wrap items-end gap-3 border-t border-line-2 pt-4" resetOnSuccess>
            <label className="label min-w-48 flex-1">
              Nouveau poste
              <input name="name" placeholder="Plieuse, massicot 2…" className="field font-normal" />
            </label>
          </ActionForm>
        </section>

        <section aria-labelledby="j-titre" className="card min-w-0 flex-[2_1_560px] px-2.5 pb-2 pt-5">
          <div className="flex items-baseline justify-between gap-3 px-3 pb-2.5">
            <h2 id="j-titre" className="text-[19px] font-medium">Journal des actions</h2>
            <a href={`/api/export?type=journal&du=${isoDay(new Date(now.getTime() - 30 * 86400000), tz)}&au=${today}&format=xlsx`} className="text-sm font-medium">
              Exporter 30 jours
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="table-lk min-w-[560px]">
              <thead>
                <tr>
                  <th scope="col" className="w-[18%]">Quand</th>
                  <th scope="col" className="w-[24%]">Qui</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td className="mono text-sm">{isoDay(l.createdAt, tz) === today ? fmtTime(l.createdAt, tz) : `${fmtDate(l.createdAt, tz)} ${fmtTime(l.createdAt, tz)}`}</td>
                    <td>{l.acteur}</td>
                    <td className="!whitespace-normal">{l.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
