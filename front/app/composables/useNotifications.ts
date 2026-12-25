import { toBase64Url } from '~/lib/base64url'

/** Le compte qui reçoit les notifications sur cet appareil. */
const KEY = 'givre-notifications'

/**
 * - `install` : iPhone, où il faut d'abord installer Givre ;
 * - `unsupported` : le navigateur ne sait pas en recevoir ;
 * - `blocked` : la personne les a refusées, et seuls les réglages de l'appareil peuvent revenir dessus.
 */
export type NotificationState = 'install' | 'unsupported' | 'blocked' | 'off' | 'on'

const state = ref<NotificationState>()

function readState(accountId?: string): NotificationState {
  if (isIphoneBrowser()) return 'install'
  // Le service worker reçoit les notifications, et n'existe pas avec « nuxt dev ».
  if (import.meta.dev || !('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && accountId && localStorage.getItem(KEY) === accountId ? 'on' : 'off'
}

/** L'abonnement de ce navigateur. Il est refait si les clés du serveur ont changé. */
async function subscribe(publicKey: string): Promise<PushSubscription> {
  const { pushManager } = await navigator.serviceWorker.ready
  const known = await pushManager.getSubscription()
  const key = known?.options.applicationServerKey
  if (known && key && toBase64Url(key) === publicKey) return known
  await known?.unsubscribe()
  return pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
}

async function send(subscription: PushSubscription) {
  const body: NewPushSubscription = {
    endpoint: subscription.endpoint,
    publicKey: toBase64Url(subscription.getKey('p256dh')!),
    authToken: toBase64Url(subscription.getKey('auth')!),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  }
  await $fetch('/api/push/subscribe', { method: 'POST', body })
}

/** Le navigateur cesse de recevoir, même si le serveur ne le sait pas encore : il l'apprendra au prochain envoi. */
async function forget() {
  localStorage.removeItem(KEY)
  const registration = await navigator.serviceWorker?.getRegistration()
  await (await registration?.pushManager?.getSubscription())?.unsubscribe()
}

/** Les notifications sur cet appareil. */
export function useNotifications() {
  const { account } = useAccount()
  /** `null` si le serveur n'en envoie pas, `undefined` tant qu'il ne l'a pas dit. */
  const publicKey = ref<string | null>()

  async function load() {
    state.value = readState(account.value?.id)
    if (state.value === 'install' || state.value === 'unsupported') return
    publicKey.value = (await $fetch<PushServer>('/api/push')).publicKey
  }

  /** À appeler au toucher d'un bouton : le navigateur pose alors sa question. */
  async function enable() {
    const id = account.value?.id
    if (!id || !publicKey.value) return
    await Notification.requestPermission()
    if (Notification.permission === 'granted') {
      await send(await subscribe(publicKey.value))
      localStorage.setItem(KEY, id)
    }
    state.value = readState(id)
  }

  async function disable() {
    const subscription = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
    if (subscription) await $fetch('/api/push/unsubscribe', { method: 'POST', body: { endpoint: subscription.endpoint } })
    await forget()
    state.value = readState(account.value?.id)
  }

  /**
   * À l'ouverture de l'appli : le serveur apprend un nouveau fuseau ou un abonnement remplacé par le navigateur.
   * Si une autre personne s'est connectée, l'appareil ne reçoit plus les rappels de la précédente.
   */
  async function renew() {
    const id = account.value?.id
    const owner = localStorage.getItem(KEY)
    if (!id || !owner) return
    if (owner !== id) return forget()
    if (readState(id) !== 'on') return
    const { publicKey } = await $fetch<PushServer>('/api/push')
    if (publicKey) await send(await subscribe(publicKey))
  }

  return { state: readonly(state), publicKey: readonly(publicKey), load, enable, disable, renew, forget }
}
