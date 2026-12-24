export function useHealth() {
  const { status } = useFetch('/api/health')

  const message = computed(() => {
    if (status.value === 'success') return 'Le service répond.'
    if (status.value === 'error') return 'Le service ne répond pas.'
    return 'Connexion au service…'
  })

  return { message }
}
