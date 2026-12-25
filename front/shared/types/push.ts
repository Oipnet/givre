export interface PushServer {
  /** Absente si le serveur n'envoie pas de notifications. */
  publicKey: string | null
}

/** L'abonnement d'un appareil, avec ses clés en base64url. */
export interface NewPushSubscription {
  endpoint: string
  publicKey: string
  authToken: string
  /** Par exemple Europe/Paris. */
  timeZone: string
}

/** Ce que reçoit le service worker, écrit par App\Notification\PushSender. */
export interface PushMessage {
  title: string
  body: string
  /** Page à ouvrir, qui commence par « / ». */
  path: string
  /** Type du rappel. */
  topic: string
}
