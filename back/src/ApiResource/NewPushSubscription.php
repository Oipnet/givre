<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * L'abonnement donné par le navigateur (PushSubscription), et le fuseau de l'appareil.
 */
final class NewPushSubscription
{
    /**
     * Le serveur écrit à cette adresse : seuls les services d'envoi des navigateurs sont acceptés,
     * sinon elle pourrait viser une machine du réseau interne.
     */
    private const string PUSH_SERVICES = '~^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[!-\~]+$~D';

    #[Assert\NotBlank(message: 'L\'adresse d\'envoi manque.')]
    #[Assert\Length(max: 2000, maxMessage: 'Cette adresse est trop longue.')]
    #[Assert\Regex(self::PUSH_SERVICES, message: 'Les notifications de ce navigateur ne sont pas prises en charge.')]
    public string $endpoint = '';

    /**
     * Point d'une courbe elliptique : 65 octets, dont le premier vaut 4.
     */
    #[Assert\NotBlank(message: 'La clé de l\'appareil manque.')]
    #[Assert\Regex('~^B[\w-]{86}$~D', message: 'La clé de l\'appareil est incorrecte.')]
    public string $publicKey = '';

    #[Assert\NotBlank(message: 'Le secret de l\'appareil manque.')]
    #[Assert\Regex('~^[\w-]{22}$~D', message: 'Le secret de l\'appareil est incorrect.')]
    public string $authToken = '';

    /**
     * Des navigateurs donnent encore d'anciens noms, comme Asia/Calcutta.
     */
    #[Assert\NotBlank(message: 'Le fuseau horaire manque.')]
    #[Assert\Timezone(zone: \DateTimeZone::ALL_WITH_BC, message: 'Ce fuseau horaire est inconnu.')]
    public string $timeZone = '';
}
