<script setup lang="ts">
import { newDraft, toNewItem } from '~/lib/draft'
import { DEFAULT_FORMATS, sheetCells } from '~/lib/label-formats'
import { labelsOf } from '~/lib/labels'

/** Démonstration des composants de components/ux. Les données sont inventées. */
const congelateurs = [
  { valeur: 'cuisine', libelle: 'Cuisine' },
  { valeur: 'garage', libelle: 'Garage' },
  { valeur: 'freezer', libelle: 'Freezer du frigo' },
]
const categories = ['Tout', 'À finir', 'Plats maison', 'Viande', 'Volaille', 'Poisson', 'Légumes']
  .map(nom => ({ valeur: nom, libelle: nom }))
const icones = Object.keys(ICONES) as NomIcone[]

const congelateur = ref('cuisine')
const categorie = ref('Tout')
const steaks = ref(4)
const quantite = ref(3)
const tiroirs = ref(3)
const rangement = ref(['Tiroir 1 (haut)', 'Tiroir 2', 'Tiroir 3 (bas)'])
const choisis = ref(['Garage'])
const prenom = ref('')
const alerte = ref(true)
const resume = ref(false)
const rappel = ref({ actif: true, jour: 1, heure: '18:00' })
const recherche = ref('')
const rayon = ref('Légumes')
const propositions = [
  { nom: 'Haricots verts', detail: 'Légumes, Garage, Tiroir 1 (haut). Il en reste 2.' },
  { nom: 'Haricots rouges', detail: 'Légumes, Garage, Tiroir 1 (haut)' },
]
const photo = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 240"><path fill="#9AD4FF" d="M0 0h400v240H0z"/><path fill="#0B47C9" d="M80 90h240v90a30 30 0 0 1-30 30H110a30 30 0 0 1-30-30z"/></svg>')}`
const article = ref(newDraft({ name: 'Lasagnes', category: 'homemade', compartmentId: 'haut', quantity: 0 }))
const congelateursArticle = [{ id: 'garage', name: 'Garage', compartments: [{ id: 'haut', name: 'Tiroir 1 (haut)' }] }]
const phrase = ref('3 steaks hachés et un sac de haricots verts')
const sortis = ref(2)
const personnes = ref(2)
const envie = ref('any')
const lotSteaks: Item = { id: 'steaks', compartmentId: 'haut', name: 'Steaks hachés', category: 'meat', frozenOn: '2026-10-03', bestBefore: '2027-01-03', bestBeforeManual: false, weight: null, addedBy: null, quantity: 4, balance: 4, photoId: null, barcode: null }
const vu = ref(newDraft({ name: 'Pavés de saumon', category: 'fish', compartmentId: 'haut', quantity: 0 }, 2))
const inconnu = ref({ ...newDraft({ name: '', category: 'other', compartmentId: 'haut', quantity: 0 }) })
const saumon: SeenProduct = { name: 'Pavés de saumon', description: 'Barquette', quantity: 2, weight: null, category: 'fish', freezable: true }
const place = ref('')
const image = shallowRef<ArrayBuffer>()
onMounted(() => {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')!
  context.fillStyle = '#9AD4FF'
  context.fillRect(0, 0, canvas.width, canvas.height)
  canvas.toBlob(async (blob) => {
    image.value = await blob?.arrayBuffer()
  }, 'image/jpeg')
})
const aRanger = ref(newDraft({ name: 'Petits pois', category: 'vegetables', compartmentId: 'haut', quantity: 0 }))
const deplie = ref(false)
const jours = [
  {
    titre: 'Aujourd’hui',
    lignes: [
      { id: 'a', quantite: '−2', entree: false, nom: 'Steaks hachés', detail: 'Arnaud, Cuisine', heure: '12:10' },
      { id: 'b', quantite: '+1', entree: true, nom: 'Haricots verts', detail: 'Camille, Garage', heure: '09:42' },
    ],
  },
]
const cases = sheetCells(DEFAULT_FORMATS.sheet)
const premiereCase = ref(4)
const sortie = ref('planche')
const { layout, prepare } = useLabelPrinter()
onMounted(() => prepare('Lasagnes'))
const etiquette = computed(() => {
  const plat = { ...toNewItem(article.value), frozenOn: '2026-10-03', bestBefore: '2027-01-03', addedBy: null, quantity: 2, balance: 2, photoId: null }
  const [premiere] = labelsOf(plat, { onePerPortion: false, origin: 'https://givre.example' })
  return layout(premiere!, { output: 'thermal', format: DEFAULT_FORMATS.thermal })
})
const message = ref<{ texte: string } | null>(null)

function sortirSteak() {
  steaks.value--
  message.value = { texte: steaks.value ? `Steaks hachés : il en reste ${steaks.value}` : 'Steaks hachés : c’était le dernier' }
}

function deplacer(index: number, vers: number) {
  rangement.value.splice(vers, 0, ...rangement.value.splice(index, 1))
}
const aAcheter = ref(false)
const compte = ref(false)
const demande = ref(2)
const panier = ref(false)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Composants"
        sous-titre="Les pièces qui forment les écrans de Givre."
        retour="/"
      >
        <template #actions>
          <UxBoutonIcone
            icone="courses"
            libelle="Courses, 5 à acheter"
            variante="entete"
            :compte="5"
          />
          <UxBoutonIcone
            icone="semaine"
            libelle="Vérification de la semaine"
            variante="entete"
          />
          <UxBoutonIcone
            icone="foyer"
            libelle="Notre foyer"
            variante="entete"
          />
        </template>
        <UxOnglets
          v-model="congelateur"
          libelle="Congélateurs"
          :options="congelateurs"
        />
      </UxEntete>
    </template>

    <UxTexte niveau="section">
      Tiroirs
    </UxTexte>
    <UxTiroir nom="Tiroir 1 (haut)">
      <UxLigneArticle
        v-if="steaks > 0"
        nom="Steaks hachés"
        :quantite="steaks"
        :echeance="{ etat: 'bientot', texte: 'Encore 9 j' }"
        @ouvrir="() => {}"
        @sortir="sortirSteak"
      />
      <UxLigneArticle
        nom="Soupe de potiron"
        :quantite="3"
        :echeance="{ etat: 'depasse', texte: 'Dépassé de 4 j' }"
        @sortir="() => {}"
      />
      <UxLigneArticle
        nom="Petits pois 750 g"
        :quantite="12"
        :echeance="{ etat: 'bon', texte: 'Jusqu’à sept. 2027' }"
        lieu="Cuisine, Tiroir 2"
      />
    </UxTiroir>
    <UxTiroir nom="Tiroir 2" />

    <UxTexte niveau="section">
      Filtres
    </UxTexte>
    <UxFiltres
      v-model="categorie"
      libelle="Catégories"
      :options="categories"
    />

    <UxTexte niveau="section">
      Boutons
    </UxTexte>
    <UxBouton icone="valider">
      Tout ranger
    </UxBouton>
    <UxPile sens="grille">
      <UxBouton variante="secondaire">
        Sortir
      </UxBouton>
      <UxBouton desactive>
        Ranger
      </UxBouton>
    </UxPile>
    <UxBouton variante="discret">
      Écrire à la place
    </UxBouton>
    <UxPile sens="ligne">
      <UxBoutonIcone
        icone="fermer"
        libelle="Fermer"
      />
      <UxBoutonIcone
        icone="scanner"
        libelle="Scanner"
        taille="grande"
      />
      <UxBoutonIcone
        icone="micro"
        libelle="Parler"
        variante="action"
        taille="geante"
      />
      <UxBoutonIcone
        icone="imprimer"
        libelle="Imprimer"
        desactive
      />
    </UxPile>

    <UxTexte niveau="section">
      Saisie
    </UxTexte>
    <UxFormulaire>
      <UxChamp
        v-model="prenom"
        libelle="Votre prénom"
        aide="Les membres du foyer le verront."
        autocomplete="given-name"
      />
      <UxChamp
        model-value="arnaud@"
        libelle="Votre email"
        type="email"
        erreur="Cette adresse n’est pas complète."
      />
      <UxChamp
        model-value="La maison"
        libelle="Nom du foyer"
        desactive
      />
    </UxFormulaire>
    <UxChoix
      v-model="rayon"
      libelle="Catégorie"
      :options="categories.slice(2)"
    />
    <UxChoix
      model-value=""
      libelle="Emplacement"
      :options="[{ valeur: 'haut', libelle: 'Tiroir 1 (haut)' }]"
      erreur="Choisissez un tiroir."
    />
    <UxCarte
      titre="Haricots verts"
      sous-titre="Légumes"
    >
      <template #action>
        <UxQuantite
          v-model="quantite"
          libelle="Haricots verts"
          :max="5"
        />
      </template>
      <UxTexte>Garage, Tiroir 1 (haut)</UxTexte>
    </UxCarte>
    <UxPile espace="serre">
      <UxInterrupteur
        v-model="alerte"
        libelle="À finir cette semaine"
        aide="Le lundi à 18:00"
      />
      <UxInterrupteur
        v-model="resume"
        libelle="Résumé de la semaine"
        aide="Le dimanche à 10:00"
      />
      <UxInterrupteur
        libelle="Vérification des 5 articles"
        aide="Indisponible pour le moment"
        desactive
      />
    </UxPile>

    <UxRappel
      v-model:actif="rappel.actif"
      v-model:jour="rappel.jour"
      v-model:heure="rappel.heure"
      libelle="Produits à finir"
    />

    <UxTexte niveau="section">
      Recherche
    </UxTexte>
    <UxEnteteRecherche
      titre="Ajouter"
      sous-titre="Écrivez un nom, ou reprenez un produit."
    />
    <UxResultats libelle="En stock">
      <UxLigneArticle
        nom="Blancs de poulet"
        :quantite="2"
        :echeance="{ etat: 'bientot', texte: 'Encore 6 j' }"
        lieu="Garage, Tiroir 1 (haut)"
      />
      <UxLigneArticle
        nom="Poulet entier"
        :quantite="1"
        :echeance="{ etat: 'bon', texte: 'Jusqu’à juin 2027' }"
        lieu="Cuisine, Tiroir 2"
      />
    </UxResultats>
    <UxPropositions
      libelle="Produits à ajouter"
      :propositions="propositions"
      @choisir="nom => recherche = nom"
    />

    <UxTexte niveau="section">
      Hors ligne
    </UxTexte>
    <UxEtatReseau texte="Hors ligne, 2 modifications en attente" />
    <UxEncart
      texte="Steaks hachés : ce tiroir n’existe plus."
      action="Compris"
    />
    <UxEncart
      texte="2 modifications en attente. Si vous vous déconnectez maintenant, tout ce qui n’est pas envoyé sera perdu."
      action="Se déconnecter quand même"
      refus="Rester"
    />

    <UxTexte niveau="section">
      Dictée
    </UxTexte>
    <UxZoneTexte
      v-model="phrase"
      libelle="Ce que vous rangez ou sortez"
      aide="Entrée valide."
    />
    <UxPhraseEnAttente :phrase="{ id: 'attente', text: phrase }" />
    <UxPhraseEnAttente :phrase="{ id: 'prete', text: phrase, products: [] }" />
    <UxCarteSortie
      v-model="sortis"
      dit="steaks"
      nom="Steaks hachés"
      :choix="['Steaks hachés', 'Steaks de thon']"
      :lots="[{ item: lotSteaks, quantity: sortis }]"
      :stock="4"
      :demande="sortis"
      :congelateurs="congelateursArticle"
    />
    <UxCarteSortie
      v-model="sortis"
      dit="Pizza"
      nom=""
      :choix="[]"
      :lots="[]"
      :stock="0"
      :demande="1"
      :congelateurs="[]"
    />
    <UxCarteRangement
      v-model="aRanger"
      v-model:ouverte="deplie"
      :congelateurs="congelateursArticle"
      :erreurs="{}"
    />
    <UxSelonEcran sur="ordinateur">
      <UxPile>
        <UxVolet libelle="Exemple de dictée">
          <UxEcoute :phrase="phrase" />
        </UxVolet>
      </UxPile>
    </UxSelonEcran>

    <UxTexte niveau="section">
      Ajout par photo
    </UxTexte>
    <UxMenu
      v-model="place"
      libelle="Où ranger&nbsp;?"
      :options="[{ valeur: '', libelle: 'Chacun à sa place' }, { valeur: 'haut', libelle: 'Garage, Tiroir 1 (haut)' }]"
    />
    <UxProduitVu
      v-model="inconnu"
      description="Sachet blanc, sans étiquette"
      inconnu
      :deja-la="0"
      :congelateurs="congelateursArticle"
      :erreurs="{}"
      @nommer="inconnu = { ...inconnu, name: $event }"
    />
    <UxProduitVu
      v-model="vu"
      description="Barquette"
      :deja-la="4"
      :congelateurs="congelateursArticle"
      :erreurs="{}"
    />
    <UxHorsCongelateur :noms="['Lait']" />
    <template v-if="image">
      <UxPhotoEnAttente :photo="{ id: 'attente', image }" />
      <UxPhotoEnAttente :photo="{ id: 'prete', image, products: [saumon] }" />
    </template>
    <UxEntetePhoto
      titre="C’est bien ça&nbsp;?"
      sous-titre="1 produit à préciser"
      :source="photo"
    />
    <UxSelonEcran sur="ordinateur">
      <UxPile>
        <UxVolet libelle="Exemple de dépôt">
          <UxEcran>
            <template #entete>
              <UxEntete titre="Ajouter par photo" />
            </template>
            <UxDepotPhoto />
          </UxEcran>
        </UxVolet>
      </UxPile>
      <UxPile>
        <UxVolet libelle="Exemple de lecture">
          <UxLecturePhoto :source="photo" />
        </UxVolet>
      </UxPile>
    </UxSelonEcran>

    <UxTexte niveau="section">
      Fiche et historique
    </UxTexte>
    <UxFiche
      :quantite="2"
      :echeance="{ etat: 'bientot', texte: 'Encore 10 j' }"
      :details="[{ nom: 'Congelé le', valeur: '3 octobre 2026' }, { nom: 'Ajouté par', valeur: 'Arnaud' }]"
    />
    <UxPhoto description="Lasagnes" />
    <UxPhoto
      :source="photo"
      description="Une photo"
    />
    <UxActionsFiche />
    <UxHistorique :jours="jours" />
    <UxFormulaire>
      <UxChampsArticle
        v-model="article"
        :congelateurs="congelateursArticle"
        :erreurs="{ weight: 'Écrivez un nombre de grammes, comme 500.' }"
      />
    </UxFormulaire>

    <UxTexte niveau="section">
      Semaine
    </UxTexte>
    <UxProgression
      :etape="2"
      :total="5"
    />
    <UxProduitAVerifier
      nom="Framboises 500 g"
      :quantite="1"
      lieu="Garage, Tiroir 2 (bas)"
      raison="Pas touché depuis 5 mois"
    />
    <UxPile sens="grille">
      <UxBouton
        variante="secondaire"
        grand
      >
        Non
      </UxBouton>
      <UxBouton grand>
        Oui
      </UxBouton>
    </UxPile>
    <UxChiffres :chiffres="[{ valeur: 7, libelle: 'entrés' }, { valeur: 9, libelle: 'sortis' }]" />
    <UxCarte titre="À finir en premier">
      <UxListe :lignes="[{ nom: 'Soupe de potiron', echeance: { etat: 'depasse', texte: 'Dépassé de 4 j' } }, { nom: 'Steaks hachés', echeance: { etat: 'bientot', texte: 'Encore 9 j' } }]" />
    </UxCarte>
    <UxListe :lignes="[{ nom: 'Pavés de saumon', quantite: 4 }, { nom: 'Baguettes', quantite: 2 }]" />
    <UxListe
      :lignes="[]"
      vide="Rien n’est entré."
    />

    <UxTexte niveau="section">
      Idées de repas
    </UxTexte>
    <UxCarteRepas
      nom="Soupe de potiron, tartines au basilic"
      :minutes="15"
      :echeances="[{ etat: 'depasse', texte: 'Soupe de potiron, dépassé de 4 j' }]"
      principale
    />
    <UxCarteRepas
      nom="Steaks hachés, purée et petits pois"
      :minutes="30"
      :echeances="[{ etat: 'bientot', texte: 'Steaks hachés, 9 j' }]"
    />
    <UxCarte>
      <UxLigneQuantite
        v-model="personnes"
        nom="Soupe de potiron"
        detail="Cuisine, Tiroir 3 (bas)"
        :echeance="{ etat: 'depasse', texte: 'Dépassé de 4 j' }"
        :max="3"
      />
      <UxLigneQuantite
        :model-value="0"
        nom="Basilic ciselé"
        detail="Garage, Étagère. Entamé, il reste au congélateur."
        :max="1"
      />
    </UxCarte>
    <UxRecette
      :extras="['Fromage frais']"
      :etapes="['Réchauffer la soupe à feu doux, jusqu’à ébullition.', 'Tartiner de fromage frais et parsemer de basilic.']"
      :sur-liste="aAcheter"
      @acheter="aAcheter = true"
    />
    <UxTexte niveau="section">
      Courses
    </UxTexte>
    <UxCarte>
      <UxLigneCourse
        v-model:ouverte="compte"
        nom="Steaks hachés"
        note="Il en reste 4, minimum 6"
        :quantite="demande"
        :coche="panier"
        @cocher="panier = !panier"
        @compter="demande = $event"
      />
    </UxCarte>
    <UxLigneCourse
      nom="Lait"
      :quantite="2"
      coche
    />
    <UxPuces
      titre="Il n’y en a plus, à racheter&nbsp;?"
      :noms="['Crevettes', 'Frites 1 kg']"
    />
    <UxAjoutListe libelle="Ajouter à la liste" />
    <UxFiltres
      v-model="envie"
      libelle="Envies"
      :options="[{ valeur: 'any', libelle: 'Peu importe' }, { valeur: 'quick', libelle: 'Rapide' }]"
    />
    <UxSelonEcran sur="ordinateur">
      <UxPile>
        <UxVolet libelle="Exemple d’attente">
          <UxAttente
            titre="Je cherche des idées avec"
            :produits="[{ nom: 'Soupe de potiron', echeance: { etat: 'depasse', texte: 'Dépassé de 4 j' } }]"
            suite="et le reste du congélateur."
            note="Quelques secondes suffisent."
          />
        </UxVolet>
      </UxPile>
    </UxSelonEcran>

    <UxTexte niveau="section">
      Étiquettes
    </UxTexte>
    <UxEtiquette
      :etiquette="etiquette"
      description="Étiquette de lasagnes"
    />
    <UxChoix
      v-model="sortie"
      libelle="Imprimer sur"
      :options="[{ valeur: 'planche', libelle: 'Planche A4', detail: '21 par feuille' }, { valeur: 'rouleau', libelle: 'Thermique', detail: '62 × 40 mm' }]"
    />
    <UxPlanche
      v-model="premiereCase"
      :cases="cases"
      :nombre="2"
    />
    <UxApercuFormat
      titre="21 par feuille"
      note="Feuille A4, 210 × 297 mm."
      alerte="Ça dépasse de la feuille A4."
    >
      <UxPlanche :cases="cases" />
    </UxApercuFormat>

    <UxTexte niveau="section">
      Congélateurs
    </UxTexte>
    <UxNombreTiroirs
      v-model="tiroirs"
      nom="Cellier"
      unite="tiroir"
      :max="12"
    />
    <UxPile>
      <UxLigneOrdre
        v-for="(nom, index) in rangement"
        :key="nom"
        :nom="nom"
        :premier="index === 0"
        :dernier="index === rangement.length - 1"
        @monter="deplacer(index, index - 1)"
        @descendre="deplacer(index, index + 1)"
      />
      <UxLigneOrdre
        nom="Garage"
        detail="2 tiroirs"
        vers="/composants"
        premier
        dernier
      />
    </UxPile>
    <UxChoixNom
      libelle="Nom du congélateur"
      :suggestions="['Garage', 'Cave', 'Buanderie']"
      :pris="choisis"
      @choisir="nom => choisis.push(nom)"
    />

    <UxTexte niveau="section">
      Foyer
    </UxTexte>
    <UxCarte titre="Membres">
      <UxLigne
        titre="Arnaud"
        detail="Propriétaire (vous)"
        pastille
      />
      <UxLigne
        titre="Camille"
        detail="Membre"
        pastille
        action="Retirer"
        confirmation="Retirer Camille du foyer ?"
      />
      <UxPartage
        libelle="Lien à envoyer"
        lien="https://givre.example/invitation#exemple"
        message="Rejoins notre foyer sur Givre."
        aide="Pour une seule personne."
      />
    </UxCarte>

    <UxTexte niveau="section">
      Connexion
    </UxTexte>
    <UxCouverture
      titre="Givre"
      sous-titre="Sachez ce qu’il reste sans ouvrir la porte."
    />
    <UxLienEnvoye email="camille@example.com" />
    <UxErreur texte="Email ou mot de passe incorrect." />

    <UxTexte niveau="section">
      Textes
    </UxTexte>
    <UxTexte>Un texte courant.</UxTexte>
    <UxTexte niveau="discret">
      Durées conseillées, pas une règle sanitaire.
    </UxTexte>
    <UxTexte
      niveau="discret"
      centre
    >
      Un texte centré.
    </UxTexte>
    <UxPile>
      <UxEcheance
        etat="bon"
        texte="Jusqu’à mars 2027"
      />
    </UxPile>

    <UxTexte niveau="section">
      Grand écran
    </UxTexte>
    <UxColonnes>
      <UxCarte titre="Côte à côte sur grand écran" />
      <UxCarte titre="L’un sous l’autre sur téléphone" />
    </UxColonnes>
    <UxSelonEcran sur="telephone">
      <UxTexte>Ce texte ne se voit que sur téléphone.</UxTexte>
    </UxSelonEcran>
    <UxSelonEcran sur="ordinateur">
      <UxTexte>Ce texte ne se voit que sur grand écran.</UxTexte>
    </UxSelonEcran>
    <UxColonnes>
      <UxCongelateur
        nom="Garage"
        choisi
      >
        <UxTiroir nom="Étagère" />
      </UxCongelateur>
      <UxCongelateur nom="Cave, visible sur grand écran">
        <UxTiroir nom="Étagère" />
      </UxCongelateur>
    </UxColonnes>
    <UxSelonEcran sur="ordinateur">
      <UxPile>
        <UxVolet libelle="Volet d’exemple">
          <UxEcran>
            <template #entete>
              <UxEntete
                titre="Lasagnes"
                sous-titre="Cuisine, Tiroir 3 (bas)"
              />
            </template>
            <UxTexte>À droite du stock, sur grand écran.</UxTexte>
          </UxEcran>
        </UxVolet>
      </UxPile>
    </UxSelonEcran>
    <UxDessinCongelateur />

    <UxTexte niveau="section">
      Icônes
    </UxTexte>
    <UxPile sens="ligne">
      <UxIcone
        v-for="icone in icones"
        :key="icone"
        :nom="icone"
      />
    </UxPile>

    <UxTexte niveau="section">
      Installation et mise à jour
    </UxTexte>
    <UxEtapes
      :etapes="[
        { icone: 'partager', titre: 'Dans Safari, touchez Partager', detail: 'En bas de l’écran.' },
        { icone: 'ecranAccueil', titre: 'Ouvrez Givre depuis son icône' },
      ]"
    />
    <UxAvis
      texte="Une nouvelle version de Givre est prête."
      action="Mettre à jour"
    />

    <template #message>
      <UxAnnulation
        v-model="message"
        @annuler="steaks++"
      />
    </template>
    <template #pied>
      <UxBarreAction
        v-model="recherche"
        scan
        dictee
      />
    </template>
  </UxEcran>
</template>
