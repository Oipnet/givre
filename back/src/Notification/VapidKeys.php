<?php

declare(strict_types=1);

namespace App\Notification;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Clés qui prouvent aux services d'envoi des navigateurs que les notifications viennent de ce serveur.
 * Changer de clés oblige chaque appareil à se réabonner, ce qu'il fait à la prochaine ouverture de l'appli.
 */
final readonly class VapidKeys
{
    public function __construct(
        #[Autowire(env: 'VAPID_PUBLIC_KEY')]
        public string $publicKey,
        #[Autowire(env: 'VAPID_PRIVATE_KEY')]
        #[\SensitiveParameter]
        public string $privateKey,
        /**
         * Adresse de l'appli : le service d'envoi sait ainsi qui contacter.
         */
        #[Autowire(env: 'DEFAULT_URI')]
        public string $subject,
    ) {
    }

    /**
     * Faux tant que les clés ne sont pas dans la configuration : l'appli marche alors sans notifications.
     */
    public function exist(): bool
    {
        return '' !== $this->publicKey && '' !== $this->privateKey;
    }
}
