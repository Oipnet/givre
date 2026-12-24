<script setup lang="ts">
/** Les tiroirs du congélateur choisi. Les articles arrivent avec la story #11. */
definePageMeta({ middleware: 'household' })

const { logout } = useAccount()
const { household } = useHousehold()
const { freezers, load } = useFreezers()

const loading = useSubmission(load)
onMounted(() => household.value && loading.submit())

const chosen = useState('chosen-freezer', () => '')
const freezer = computed(() => freezers.value?.find(({ id }) => id === chosen.value) ?? freezers.value?.[0])
const tab = computed({
  get: () => freezer.value?.id ?? '',
  set: (id) => {
    chosen.value = id
  },
})

const leaving = useSubmission(logout)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete titre="Givre">
        <template #actions>
          <UxBoutonIcone
            icone="foyer"
            libelle="Notre foyer"
            variante="entete"
            vers="/foyer"
          />
        </template>
        <UxOnglets
          v-if="freezers?.length"
          v-model="tab"
          libelle="Congélateurs"
          :options="freezers.map(({ id, name }) => ({ valeur: id, libelle: name }))"
        />
      </UxEntete>
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <UxTiroir
      v-for="compartment in freezer?.compartments"
      :key="compartment.id"
      :nom="compartment.name"
      vide="Rien pour le moment."
    />
    <template v-if="freezers?.length === 0">
      <UxTexte>Votre foyer n’a pas de congélateur.</UxTexte>
      <UxBouton vers="/congelateurs">
        En ajouter un
      </UxBouton>
    </template>
    <UxErreur :texte="leaving.errors.value.message" />
    <UxBouton
      variante="discret"
      :desactive="leaving.pending.value"
      @click="leaving.submit()"
    >
      Se déconnecter
    </UxBouton>
  </UxEcran>
</template>
