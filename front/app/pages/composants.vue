<script setup lang="ts">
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
const prenom = ref('')
const alerte = ref(true)
const resume = ref(false)
const recherche = ref('')
const message = ref<{ texte: string } | null>(null)

function sortirSteak() {
  steaks.value--
  message.value = { texte: steaks.value ? `Steaks hachés : il en reste ${steaks.value}` : 'Steaks hachés : c’était le dernier' }
}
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
        @sortir="sortirSteak"
      />
      <UxLigneArticle
        nom="Soupe de potiron"
        :quantite="3"
        :echeance="{ etat: 'depasse', texte: 'Dépassé de 4 j' }"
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
    <UxPile>
      <UxEcheance
        etat="bon"
        texte="Jusqu’à mars 2027"
      />
    </UxPile>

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

    <template #message>
      <UxAnnulation
        v-model="message"
        @annuler="steaks++"
      />
    </template>
    <template #pied>
      <UxBarreAction v-model="recherche" />
    </template>
  </UxEcran>
</template>
