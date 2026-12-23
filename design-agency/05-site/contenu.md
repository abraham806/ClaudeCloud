# Pignon : contenu du site

*Étape 5 · Site, phase A (contenu et structure). Rédacteur : Web designer. Décembre 2026.*
*Source unique : `01-strategie/strategie.md` (v2 approuvée) et la revue `revues/01-revue-strategie.md`. Agence fictive, créée pour un projet de portfolio.*

---

## How to read this file (internal notes, in English)

- Everything under a **French label** (H1, H2, Texte, Bouton, Alt…) is final client-facing copy, ready to paste. Lines starting with `Note:` are build notes, never copy.
- Typography is already set, matching the strategy file character for character: U+00A0 inside « » and before `:`, `€`, `%`, `h`, `m`, `km` and between `€` and `HT`; U+202F before `;` `?` `!` and as the thousands separator (« 2 900 € HT »); curly apostrophes only. Copy-paste keeps them. In HTML, keep the characters (or `&nbsp;` / `&#8239;`).
- Prices, offer names, contents, deadlines and payment terms are copied from strategy §4 without rewording. Do not « improve » them.
- The section order differs slightly from the lead’s suggestion: the projects come **before** the prices (proof first, then the bill). Rationale in `structure.md` §1.
- Humaniseur-fr pass done once, at the strategy’s register (courant, chaleureux, vouvoiement, « on »). Report at the end of this file.

### Voice card (from strategy §6)

- **Register:** franc, chaleureux, concret, une pointe de malice. Vouvoiement. Pignon dit « on ».
- **Sentences:** mostly short; one long sentence per section where it explains. Numbers before adjectives. The trade’s name before « votre activité ».
- **House words:** enseigne, façade, vitrine, camion, sacs, ardoise, devis, cartes, tampon, fiche Google, plans cotés, enseigniste, imprimeur, poseur, l’atelier, le jeudi.
- **Never on the page:** cible, persona, insight, brand identity, points de contact, visibilité, booster, 360°, workshop, call, accompagnement, solution, sur-mesure, « n’hésitez pas », « nous revenons vers vous ».
- **Device budget used:** one brand line (the tagline, hero); one antithesis, kept from the strategy on the CD’s advice (« On n’a rien inventé, on a écouté. »); one negation run (Le Bon Poids, « Pas de nom, pas de logo, pas d’enseigne »); one pun outside the hero (« nous aussi, on a pignon sur rue », taken from strategy §En bref). Humour lives in the microcopy and the Bon Poids card.

### Fictional data (strategy §11), applied

- Address: « près de la Grand’Rue, Saint-Étienne », never a street number. No phone number, no e-mail address, no SIRET anywhere. Contact = form only (with an optional field for the visitor’s own phone number, so Pignon can call back).
- Clients: La Dame du Levain (Nadia, boulangerie, Jacquard), Julien (plombier-chauffagiste, Saint-Chamond, shown by first name and trade only, no business name), Le Bon Poids (Camille et Hugo, café-épicerie, près de la place du Peuple). « Le Bon Poids » was searched with « Saint-Étienne » and « Loire » on 2026-12-23: no business of that name found. Disponibilité à vérifier. (A first idea, « Le Cuchon », was dropped: sources attest « cuchon » (a heap) as Lyonnais and Dauphinois, not as parler gaga, and calling a Lyonnais word Stéphanois is the kind of slip a local reader catches.)
- Every project card carries « Commerce fictif »; the footer and the legal notice say the agency is fictional.

---

## 0. Métadonnées

**Langue :** `<html lang="fr">`

**Title (balise `<title>`, 51 caractères) :**
Pignon, atelier de design graphique à Saint-Étienne

**Meta description (156 caractères) :**
Enseigne, camion, sacs, Instagram : Pignon dessine l’image des commerçants et artisans de Saint-Étienne. Prix fixes affichés, premier rendez-vous chez vous.

**Open Graph :**
- og:title : Pignon, atelier de design graphique à Saint-Étienne
- og:description : Avoir pignon sur rue, ça se dessine. Quatre formules à prix fixes pour les commerçants, artisans et indépendants de la région stéphanoise.
- og:site_name : Pignon, atelier de design graphique
- og:locale : fr_FR
- og:image:alt : Pignon, atelier de design graphique à Saint-Étienne. Avoir pignon sur rue, ça se dessine.

Note: og:image needs a raster file (1200 × 630). The brief allows no raster images, so phase B either omits og:image or asks the lead for an exception (a PNG rendered by Playwright from our own SVG, not an external or generated image).

Note: recommended `<meta name="robots" content="noindex">` on every page. The agency is fictional and should not compete in search results with real Saint-Étienne businesses.

---

## 1. En-tête

**Lien du logo** (aria-label) : Pignon, atelier de design graphique. Haut de page

**Lien d’évitement** (visible au focus) : Aller au contenu

**Navigation** (dans l’ordre de la page) :
- Projets → `#projets`
- Formules et prix → `#formules`
- Méthode → `#methode`
- L’atelier → `#atelier`
- Questions → `#questions`

**Bouton principal :** Demander un rendez-vous → `#contact`

**Mobile, bouton du menu :** Menu / Fermer le menu

Note: « Demander un rendez-vous » is the page’s one main action. Same words in the header, the hero and the formulas footnote; the form’s submit button says « Envoyer le message ».

---

## 2. Ouverture (`#haut`)

**Bandeau d’enseigne** (au-dessus du titre, trois cases, lu dans cet ordre) :
Pignon | Atelier de design graphique | Saint-Étienne

Note: this is the only « eyebrow » of the hero. It carries the mandatory descriptor (strategy §8, bike-shop risk) and the place. Rendered as three cells, not as a dot-joined string; screen readers get it as one line: « Pignon, atelier de design graphique, Saint-Étienne ».

**H1 :**
Avoir pignon sur rue, ça se dessine.

**Sous-titre :**
Enseigne, camion, cartes, sacs, Instagram : on dessine l’image des commerçants et des artisans de Saint-Étienne, de la première visite jusqu’à la pose.

**Boutons :**
- Demander un rendez-vous → `#contact`
- Voir les prix → `#formules`

**Repères** (trois faits courts, sous les boutons, à traiter en cotes d’atelier) :
- De 990 € à 4 500 € HT par projet, prix fixes
- Premier rendez-vous chez vous
- Atelier ouvert sans rendez-vous le jeudi

Note: about 60 words on the first screen. The tagline keeps its canonical form: sentence case, final period, no guillemets.

---

## 3. La rue (`#rue`)

**H2 :**
Ce qu’on voit dans la rue

**Chapeau :**
Les commerces du quartier ne manquent ni de savoir-faire ni de clients fidèles. Ce qui leur manque, c’est une image qui le dise.

**Quatre scènes** (H3 + texte) :

1. **La bâche de la boulangerie**
Commandée en ligne en 48 h au moment de la reprise, elle gondole au troisième hiver. Au-dessus de la porte, le nom de l’ancien propriétaire est toujours peint.

2. **Le camion blanc du plombier**
Un panneau magnétique sur la portière, un numéro en lettres adhésives de deux tailles. Garé devant une copropriété, il ne dit ni « sérieux » ni « disponible ». Il dit « peut-être ».

3. **Le menu plastifié**
Imprimé au bureau, prix corrigés au feutre. Le chef cuisine les produits du Forez ; sa carte ressemble à celle d’une cafétéria.

4. **L’Instagram du stand au marché**
Des fromages photographiés sous un néon, sur fond de cagette, avec trois polices dans le même visuel. Le produit est superbe ; la photo le dessert.

**Phrase en exergue** (grand corps, une seule fois sur la page) :
On passe quinze ans à maîtriser son métier, et dix minutes à choisir l’image qui le représente.

**Après l’exergue :**
Ce n’est pas de la négligence. Un indépendant travaille souvent cinquante à soixante heures par semaine, chaque euro compte, et personne ne tient l’ensemble : l’enseigniste fait l’enseigne, l’imprimeur fait les cartes, le neveu fait Instagram.

Note: the scenes are drawn, not photographed (brief: no raster). If phase B illustrates them, each drawing is a generic situation, never a recognisable real shopfront (strategy §11). Alt texts in §12.

---

## 4. Ce qu’on fait (`#ce-quon-fait`)

**H2 :**
Tout ce que vos clients voient de vous

**Chapeau :**
Pignon est un atelier de design graphique de quartier. On dessine votre image, puis tout ce qui la porte : le même dessin partout, pour qu’on vous reconnaisse de loin et qu’on vous prenne au sérieux.

**H3 :** Ce qu’on dessine

- l’enseigne, la vitrophanie et la plaque d’horaires
- le lettrage du camion
- les cartes de visite et le tampon
- les devis et les factures
- les sacs, les étiquettes et les autocollants
- le menu, la carte et l’ardoise
- la fiche Google et les publications Instagram
- la charte qui tient le tout
- et le nom, quand il n’existe pas encore

**H3 :** Les règles de l’atelier

1. **On vient chez vous.**
Le premier rendez-vous a lieu dans votre commerce, devant votre façade. On travaille dans un rayon de quarante kilomètres : on connaît vos rues, on peut passer entre deux livraisons.

2. **Le prix annoncé, c’est le prix.**
Nos tarifs sont sur cette page, et le devis tient sur une page, sans option cachée. On ne prend aucune commission sur la fabrication : si un enseigniste est moins cher qu’un autre, on vous le dit.

3. **Le beau qui sert.**
Une enseigne lisible à 15 m, des sacs qu’on garde, une carte qu’on comprend en dix secondes. Si c’est joli mais inutile, on l’enlève.

4. **Votre image est à vous.**
On part de votre savoir-faire : on ne vous fera ressembler ni à un café de Brooklyn ni à une chaîne. Les fichiers sources et les droits d’auteur vous sont cédés par écrit, pour que vous puissiez la faire vivre sans nous.

---

## 5. Projets (`#projets`)

**Surtitre :** Commerces fictifs

**H2 :**
Trois commerces, avant et après

**Chapeau :**
Une boulangerie à Jacquard, un plombier à Saint-Chamond, un café-épicerie près de la place du Peuple. Ces commerces sont imaginaires, comme l’agence : ce site est un projet de portfolio.

### Carte 1 : La Dame du Levain

- **Étiquette :** Commerce fictif
- **Titre (H3) :** La Dame du Levain
- **Ligne de repère :** Boulangerie-pâtisserie, quartier Jacquard. Formule Pignon sur rue, cinq semaines.
- **Avant :** Une bâche « Boulangerie Pâtisserie » héritée de l’ancien propriétaire, et des clients qui croyaient encore acheter leur pain chez Gérard.
- **Après :** « La Dame du Levain ». C’est comme ça que le quartier l’appelait déjà. On n’a rien inventé, on a écouté. Puis on a dessiné une enseigne lisible depuis l’autre trottoir, des sacs kraft qu’on garde pour le pique-nique et une ardoise que Nadia remplit elle-même chaque matin.
- **Chute :** Une question qu’on ne lui pose plus : « Ah, c’est vous qui faites ce pain-là ? »

### Carte 2 : Julien, plombier-chauffagiste

- **Étiquette :** Artisan fictif
- **Titre (H3) :** Julien, plombier-chauffagiste
- **Ligne de repère :** Saint-Chamond. Formule Le Coup de propre, deux semaines.
- **Avant :** Un camion blanc avec un panneau magnétique sur la portière, un logo fait par son cousin, trois photos sur sa fiche Google.
- **Après :** Son logo, redessiné proprement. Un lettrage simple du camion, son nom et son métier qu’on lit en entier à un feu rouge. Des cartes de visite, un tampon, et des visuels pour sa fiche Google.
- **Chute :** Garé devant une copropriété, son camion ne dit plus « peut-être ».
- **Mention :** La pose du lettrage est facturée à part par le poseur.

### Carte 3 : Le Bon Poids

- **Étiquette :** Commerce fictif
- **Titre (H3) :** Le Bon Poids
- **Ligne de repère :** Café-épicerie de producteurs, près de la place du Peuple. Formule L’Ouverture, huit semaines avant l’ouverture.
- **Avant :** Camille et Hugo avaient signé le prêt et lancé les travaux. Pas de nom, pas de logo, pas d’enseigne, et une ouverture dans quatre mois.
- **Après :** Un nom choisi parmi trois propositions : Le Bon Poids. Chez l’épicier, « faire bon poids », c’est servir un peu plus que demandé ; pour une épicerie de vrac, ça tombait bien. Puis l’enseigne, la vitrophanie de chantier « Bientôt ici », les invitations d’ouverture, et l’enseigniste et l’imprimeur coordonnés jusqu’à la pose.
- **Chute :** Le jour de l’inauguration, le quartier connaissait déjà le nom.

Note: one card per formula, on purpose (Coup de propre, Pignon sur rue, L’Ouverture). La Tournée has no case: it is a subscription, shown in the prices. Before/after visuals are SVG drawings made in phase B from the final identity; each client gets a deliberately plain sign, never a logo that could pass for a real shop’s (strategy §11, CD should-fix 9).

---

## 6. Formules et prix (`#formules`)

**H2 :**
Formules et prix

**Chapeau** (texte exact de la stratégie, §4) :
Prix fixes, hors taxes (TVA à 20 % en sus). La fabrication (enseigne, impression, lettrage) est facturée directement par nos partenaires : on compare les devis, on suit la production, on ne prend pas de commission.

### Carte : Le Coup de propre

- **Nom (H3) :** Le Coup de propre
- **Prix :** 990 € HT
- **Pour qui :** Pour les commerces qui ont déjà un nom et des clients, et veulent avoir l’air net, vite.
- **Compris :**
  - un rendez-vous d’une heure sur place ;
  - le logo existant redessiné proprement (ou un logotype simple), en couleur et en noir et blanc ;
  - deux couleurs, deux typographies, une page de règles d’usage ;
  - cartes de visite, tampon et un support au choix : modèle de devis, ardoise ou lettrage simple du camion ;
  - visuels pour la fiche Google et les bandeaux des réseaux sociaux ;
  - cinq modèles de publications Instagram, modifiables par vous ;
  - fichiers sources et cession des droits d’auteur, par écrit.
- **Délai :** deux semaines.
- **Règlement :** Réglé en deux fois : à la commande, à la livraison.
- **Lien :** Choisir le Coup de propre

### Carte : Pignon sur rue

- **Pastille :** La formule phare
- **Nom (H3) :** Pignon sur rue
- **Prix :** 2 900 € HT
- **Pour qui :** Pour les commerces installés qui veulent une vraie identité, de la façade au sac.
- **Compris :**
  - un atelier de deux heures dans votre commerce, pour comprendre votre métier, vos clients et votre rue ;
  - l’identité complète : logo et déclinaisons, palette, typographies, éléments graphiques ;
  - le dessin de votre façade ou de votre véhicule : enseigne, vitrophanie et plaque d’horaires, ou lettrage du camion, avec plans cotés pour l’enseigniste ou le poseur ;
  - trois supports au choix, selon votre métier, parmi : cartes de visite, modèles de devis et de factures, tampon, sacs, étiquettes et autocollants, menu, carte ou ardoise ;
  - pour les réseaux : dix modèles de publications et une fiche Google refaite ;
  - une charte de huit pages, que vous lirez vraiment ;
  - fichiers sources et cession des droits d’auteur, par écrit.
- **Délai :** cinq à six semaines.
- **Règlement :** Réglé en trois fois : à la commande, à la validation des pistes, à la livraison.
- **Lien :** Choisir Pignon sur rue

### Carte : L’Ouverture

- **Nom (H3) :** L’Ouverture
- **Prix :** 4 500 € HT
- **Pour qui :** Pour les créateurs, du nom jusqu’à l’inauguration.
- **Compris :**
  - tout le contenu de « Pignon sur rue » ;
  - la recherche de nom : trois propositions argumentées et une première recherche (INPI, nom de domaine) ; la recherche d’antériorité complète et le dépôt se font avec un conseil en propriété industrielle ;
  - le lancement : vitrophanie de chantier « Bientôt ici », prospectus et invitations d’ouverture, publications de lancement ;
  - la coordination de l’enseigniste et de l’imprimeur, jusqu’à la pose ;
  - fichiers sources et cession des droits d’auteur, par écrit.
- **Délai :** huit semaines, calées sur votre date d’ouverture.
- **Règlement :** Réglé en trois fois : à la commande, à la validation des pistes, à la livraison.
- **Lien :** Choisir L’Ouverture

### Bandeau : La Tournée

- **Nom (H3) :** La Tournée
- **Prix :** 290 € HT par mois
- **Pour qui :** Pour garder une image vivante toute l’année, sans y penser.
- **Compris :**
  - un passage par mois dans votre commerce ;
  - quatre visuels par mois : réseaux, affiche, ardoise, opération de saison ;
  - les mises à jour : menu, tarifs, horaires, carte des fêtes ;
  - les petites retouches de l’identité, au fil des mois ;
  - fichiers sources et cession des droits d’auteur, par écrit, pour chaque visuel.
- **Engagement :** six mois, puis sans engagement. Réglé chaque mois.
- **Lien :** Choisir La Tournée

**Sous les formules :**
Vous hésitez entre deux formules ? On en parle sur place. Et si le mieux est de ne rien changer, on vous le dit : gardez votre budget.
Bouton : Demander un rendez-vous

Note: each « Choisir… » link goes to `#contact` and preselects the formula in the form (`?formule=coup-de-propre` read by a few lines of JS; without JS the link still lands on the form). Accessible name = the visible text, which already names the formula.

Note: strategy §4 « Note interne : ce que couvrent les prix » (day rates) never appears on the site.

---

## 7. Méthode (`#methode`)

**H2 :**
De la première visite à la pose

**Chapeau :**
Le parcours de Pignon sur rue, notre formule phare : cinq à six semaines entre la commande et la livraison. Le Coup de propre va plus vite ; L’Ouverture se cale sur votre date d’ouverture.

**Étapes** (liste numérotée, H3 + texte) :

1. **La première visite**
Une vingtaine de minutes devant votre façade ou votre camion, sans frais. On écoute, on regarde, et on vous dit ce qui vaut le coup et ce qui peut attendre.

2. **Le devis d’une page**
Une formule, un prix fixe, un délai. Vous signez, on commence. Premier règlement à la commande.

3. **L’atelier chez vous**
Deux heures dans votre commerce : votre métier, vos clients, votre rue. On mesure la façade et on regarde ce qu’on en voit depuis le trottoir d’en face.

4. **Les pistes**
On revient avec des pistes dessinées, montrées sur votre façade, vos sacs, votre ardoise. Vous choisissez, on affine. Deuxième règlement à la validation des pistes.

5. **La livraison**
Les plans cotés pour l’enseigniste ou le poseur, les fichiers prêts pour l’imprimeur, la charte de huit pages, les fichiers sources et la cession des droits, par écrit. Dernier règlement à la livraison.

6. **La fabrication, jusqu’à la pose**
On compare avec vous les devis des fabricants et on suit la production jusqu’à la pose. Le fabricant vous facture directement.

Note: « sans frais » for the first visit is an inference from strategy §6 Example 2 (Léa offers a 20-minute visit before any purchase). Flagged to the lead for confirmation.

---

## 8. L’atelier (`#atelier`)

**H2 :**
L’atelier, près de la Grand’Rue

**Texte :**
Pignon occupe une ancienne quincaillerie du centre-ville, à deux pas de la Grand’Rue. La vitrine donne sur le trottoir, avec les projets en cours derrière la vitre : nous aussi, on a pignon sur rue.

Le jeudi, on entre sans rendez-vous, pour voir où en est votre enseigne, poser une question ou juste regarder. Les autres jours, on est souvent chez vous, ou chez l’enseigniste.

Derrière le comptoir, deux graphistes stéphanois, passés par des agences lyonnaises et revenus dessiner pour les commerces de leur ville.

**Repères** (liste de définitions) :
- **Adresse :** près de la Grand’Rue, Saint-Étienne
- **Sans rendez-vous :** le jeudi
- **Les autres jours :** sur rendez-vous, à l’atelier ou chez vous
- **On se déplace :** dans un rayon de 40 km

Note: Thursday opening hours are not in the strategy. Shown as « le jeudi » only until the lead or Strategist gives hours. No map, no map link (fictional address).

---

## 9. Questions (`#questions`)

**H2 :**
Les questions qu’on nous pose

**Q1. Le premier rendez-vous est-il payant ?**
Non. On passe une vingtaine de minutes devant votre façade ou votre camion, on écoute, et on vous dit ce qui vaut le coup et ce qui peut attendre. Si le mieux est de ne rien changer, on vous le dit aussi.

**Q2. La fabrication de l’enseigne est-elle comprise ?**
Non, et c’est voulu. On dessine l’enseigne et on fournit les plans cotés ; l’enseigniste la fabrique et vous la facture directement, sans commission pour nous. On compare les devis avec vous et on suit la production jusqu’à la pose. Une enseigne se chiffre souvent en milliers d’euros : autant ne la payer qu’une fois.

**Q3. Je n’ai pas de boutique. Pignon, c’est pour moi ?**
Oui. Un plombier n’a pas de vitrine, mais il a un camion, des devis et une fiche Google. Dans Pignon sur rue, le lettrage du camion remplace l’enseigne ; dans le Coup de propre, il peut être votre support au choix.

**Q4. J’ai déjà un logo. Faut-il tout refaire ?**
Pas forcément. Le Coup de propre part de votre logo existant et le redessine proprement. S’il tient la route, on le garde, et on vous le dit.

**Q5. À qui appartiennent les fichiers ?**
À vous. À la livraison, vous recevez les fichiers sources et une cession des droits d’auteur, par écrit. Vous faites imprimer où vous voulez, et vous modifiez vos modèles vous-même.

**Q6. Vous vous déplacez jusqu’où ?**
Dans un rayon de quarante kilomètres autour de Saint-Étienne : Saint-Chamond, Firminy, Rive-de-Gier, Andrézieux-Bouthéon, jusqu’à Montbrison et au Pilat. Au-delà, on vous le dit dès votre premier message, et on vous indique un graphiste plus proche si on en connaît un.

Note: questions are the only headings phrased as questions on the page. Answers start with « Oui », « Non » or « À vous »: the shopkeeper gets the answer in the first word.

---

## 10. Contact (`#contact`)

**H2 :**
Écrivez-nous, on passe vous voir

**Chapeau :**
Dites-nous où vous êtes et ce qui vous gêne aujourd’hui. Réponse sous 48 h, pour fixer un premier rendez-vous chez vous.

**À côté du formulaire :**
- **Réponse sous 48 h.**
- **L’atelier :** près de la Grand’Rue, Saint-Étienne. Ouvert sans rendez-vous le jeudi.
- **Pas envie d’écrire ?** Passez nous voir jeudi.

### Formulaire

**Consigne au-dessus des champs :**
Seuls le nom, l’e-mail et le message sont obligatoires.

| Champ | Libellé | Aide (sous le libellé) | Obligatoire | Note technique |
|---|---|---|---|---|
| nom | Votre nom | | oui | `autocomplete="name"` |
| metier | Votre commerce ou votre métier (facultatif) | Par exemple : boulangerie, plombier, café-épicerie. | non | `autocomplete="organization"` |
| commune | Commune (facultatif) | Pour savoir si on peut passer vous voir. | non | `autocomplete="address-level2"` |
| email | E-mail | C’est là qu’on vous répond. | oui | `type="email"`, `autocomplete="email"` |
| telephone | Téléphone (facultatif) | Si vous préférez qu’on vous rappelle. | non | `type="tel"`, `autocomplete="tel"` |
| formule | La formule qui vous intéresse (facultatif) | | non | liste, voir ci-dessous |
| message | Votre message | Ce qui vous gêne aujourd’hui, ce que vous aimeriez changer. Trois lignes suffisent. | oui | `textarea`, 5 lignes |

**Options de la liste « formule » :**
- Je ne sais pas encore (par défaut)
- Le Coup de propre, 990 € HT
- Pignon sur rue, 2 900 € HT
- L’Ouverture, 4 500 € HT
- La Tournée, 290 € HT par mois

**Bouton d’envoi :** Envoyer le message

**Sous le bouton :**
On utilise ces informations pour vous répondre, rien d’autre. Détails dans les mentions légales.

### Messages d’erreur (sous le champ concerné)

- **Nom vide :** Indiquez votre nom, pour qu’on sache à qui répondre.
- **E-mail vide :** Indiquez votre adresse e-mail : c’est là qu’on vous répond.
- **E-mail mal formé :** Cette adresse e-mail semble incomplète : il manque le @ ou la fin (.fr, .com…).
- **Téléphone mal formé :** Ce numéro semble incomplet. Indiquez dix chiffres, ou laissez le champ vide.
- **Message vide :** Écrivez-nous deux ou trois lignes : votre métier, ce qui vous gêne, ce que vous aimeriez changer.

### Récapitulatif d’erreurs (en haut du formulaire, reçoit le focus)

- **Titre :** Le message n’est pas parti.
- **Texte, une erreur :** Il manque une information :
- **Texte, plusieurs erreurs :** Il manque quelques informations :
- Puis la liste des erreurs, chacune en lien vers son champ, avec le même texte que sous le champ.

### États d’envoi

- **Pendant l’envoi (texte du bouton) :** Envoi en cours…
- **Envoyé, titre :** Message reçu, merci.
- **Envoyé, texte :** Réponse sous 48 h. Si c’est pressé, passez nous voir jeudi, près de la Grand’Rue.
- **Envoyé, mention de démonstration :** Site de démonstration : aucun message n’a été envoyé.
- **Échec réseau :** Le message n’est pas parti : la connexion a coupé. Réessayez dans un instant, ce que vous avez écrit est toujours là.

Note: the site is a fictional demo, so the form never posts. Phase B shows the « Envoyé » state after client-side validation, with the demo line. No e-mail address appears anywhere, not even a `.example` one.

---

## 11. Pied de page

**Bandeau d’enseigne :** Pignon | Atelier de design graphique | Saint-Étienne

**Adresse :** Près de la Grand’Rue, Saint-Étienne. Ouvert sans rendez-vous le jeudi.

**Liens :** Projets · Formules et prix · Méthode · L’atelier · Questions · Contact

Note: the dots above only separate the list in this file; on the page the links are a plain list.

**Ligne légale :**
- © 2026 Pignon, atelier de design graphique
- Mentions légales → `mentions-legales.html`
- Agence fictive, créée pour un projet de portfolio.

**Crédits :** Polices : [names from the identity] (Google Fonts, licence SIL Open Font License).

Note: the bracket above is filled in phase B from `03-identite/`; it is the only unfinished line in this file. No tagline in the footer (CD should-fix 10: keep it off small formats where it doubles the name; it already leads the hero). No social handle: none is defined in the strategy.

**Lien de retour :** Haut de page

---

## 12. Textes alternatifs

Note: alt texts describe what the drawing shows, in one sentence. Final wording is checked in phase B against the real drawings. Decorative shapes (serrated edge, pentagon frames, rules, measuring marks) get `alt=""` or `aria-hidden="true"`.

| Visuel | Texte alternatif |
|---|---|
| Logo, en-tête et pied de page | Pignon, atelier de design graphique, Saint-Étienne |
| Scène 1, la bâche | Dessin : une bâche de boulangerie gondolée au-dessus d’une vitrine, sous un ancien nom peint sur la façade. |
| Scène 2, le camion | Dessin : un camion blanc avec un panneau magnétique sur la portière et un numéro en lettres de deux tailles. |
| Scène 3, le menu | Dessin : un menu plastifié dont les prix sont corrigés au feutre. |
| Scène 4, le stand | Dessin : une photo de fromages sur une cagette, prise sous un néon, avec trois polices différentes. |
| La Dame du Levain, avant | Avant : la boulangerie sous une bâche « Boulangerie Pâtisserie » héritée de l’ancien propriétaire. |
| La Dame du Levain, après | Après : la façade de La Dame du Levain, avec sa nouvelle enseigne, son ardoise et un sac kraft. Commerce fictif. |
| Julien, avant | Avant : le camion blanc de Julien, avec un panneau magnétique sur la portière. |
| Julien, après | Après : le camion lettré de Julien, plombier-chauffagiste à Saint-Chamond, son nom et son métier sur toute la longueur. Artisan fictif. |
| Le Bon Poids, avant | Avant : un local en travaux, vitrine nue, sans nom ni enseigne. |
| Le Bon Poids, après | Après : la vitrine du Bon Poids couverte de la vitrophanie de chantier « Bientôt ici », puis l’enseigne posée. Commerce fictif. |
| L’atelier (si dessiné) | Dessin : la vitrine de l’atelier Pignon, une ancienne quincaillerie, avec des projets en cours derrière la vitre. |
| Image de partage (og:image) | Pignon, atelier de design graphique à Saint-Étienne. Avoir pignon sur rue, ça se dessine. |

---

## 13. Page « Mentions légales » (`mentions-legales.html`)

**Title :** Mentions légales | Pignon, atelier de design graphique

**Meta description :** Mentions légales du site de Pignon, atelier de design graphique imaginaire créé pour un projet de portfolio.

**H1 :** Mentions légales

**Chapeau :**
Pignon n’existe pas. C’est un atelier de design graphique imaginaire, créé pour un projet de portfolio : son nom, son adresse, ses formules et ses clients sont fictifs. Toute ressemblance avec un commerce existant serait fortuite.

**H2 : Édition et hébergement**
Ce site est une maquette. Aucune société ne l’édite : il n’y a donc ni raison sociale, ni numéro SIRET, ni directeur de la publication à indiquer. Sur un site réel, on trouverait ici ces informations, ainsi que le nom et l’adresse de l’hébergeur.

**H2 : Données personnelles**
Le formulaire de contact n’envoie rien et n’enregistre rien. Sur un site réel, les informations saisies (nom, commerce, commune, e-mail, téléphone, message) serviraient uniquement à vous répondre. Elles ne seraient ni vendues ni transmises, et vous pourriez demander à tout moment de les consulter ou de les supprimer.

**H2 : Cookies**
Ce site ne dépose aucun cookie et ne mesure pas l’audience. Les polices de caractères sont chargées depuis les serveurs de Google Fonts : comme pour toute ressource externe, votre navigateur leur transmet votre adresse IP.

**H2 : Propriété intellectuelle**
Les textes, le logo et les dessins ont été créés pour ce projet. Les polices sont distribuées sous licence SIL Open Font License.

**Lien :** Revenir à l’accueil

---

## 14. Page d’erreur 404 (facultative)

**Title :** Page introuvable | Pignon
**H1 :** Cette page n’a pas pignon sur rue.
**Texte :** L’adresse a peut-être changé, ou il manque une lettre. Les formules, les prix et le formulaire de contact sont sur la page d’accueil.
**Bouton :** Revenir à l’accueil

---

## 15. Humaniseur-fr pass (internal report)

Register: courant, chaleureux, vouvoiement, « on » (strategy §6). One pass, as the skill requires.

**What I removed or avoided while drafting:**
- AI vocabulary (pattern 7): no « essentiel », « également », « notamment », « permettre de », « offrir », « garantir », « accompagner », « solution », « au cœur de ».
- Copula avoidance (8): « Pignon est un atelier », « Pignon occupe », not « se positionne comme ».
- Negative parallelisms (9): the strategy’s « X, pas Y » tic is not carried over. One kept on purpose (« On n’a rien inventé, on a écouté. »), the CD’s choice.
- Ghost Q&A and question headings (34): questions only in the FAQ, where shopkeepers really ask them. One rhetorical question in body copy (« Vous hésitez entre deux formules ? »).
- Bold-label lists (17): the offer lists are real inventories, copied from the strategy; rules and steps carry a short title because they are scanned, not read.
- Uniformity (27): sentence lengths range from 4 words (« Vous signez, on commence. ») to 38 (« Un indépendant travaille souvent… »). Card bodies are deliberately uneven.
- Anglicisms (13): none. « Instagram », « fiche Google » kept as the trades say them.
- Typography (20): one convention throughout (« » with U+00A0, curly apostrophes), checked by script.

**« Qu’est-ce qui rend ce texte évidemment IA ? »**
- The four street scenes share one mould (object, then a short verdict). Fixed by letting scene 2 run longer than the others and ending scene 1 on a fact rather than a verdict.
- The rules section ended every rule on a neat moral. Rule 1 now ends on « entre deux livraisons », a fact.
- « Simplement », « honnêtement » crept into drafts (virtue words). Removed.

**Anchored content (part 4):** every section carries one hard fact from the strategy: a price, a deadline, a place (Jacquard, Saint-Chamond, place du Peuple, Grand’Rue), a distance (40 km, 15 m) or a person (Nadia, Julien, Camille et Hugo). One admission: « Si le mieux est de ne rien changer, on vous le dit. » One open limit: beyond 40 km, Pignon sends you to someone closer.
