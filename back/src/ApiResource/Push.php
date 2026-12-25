<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\Post;
use App\State\PushProvider;
use App\State\SubscribeToPushProcessor;
use App\State\UnsubscribeFromPushProcessor;

/**
 * Les notifications sur l'appareil de la personne connectée.
 */
#[ApiResource(operations: [
    new Get(uriTemplate: '/push', normalizationContext: ['skip_null_values' => false], provider: PushProvider::class),
    new Post(uriTemplate: '/push/subscribe', status: 204, input: NewPushSubscription::class, output: false, processor: SubscribeToPushProcessor::class),
    // L'adresse d'envoi est trop longue pour celle de la requête.
    new Post(uriTemplate: '/push/unsubscribe', status: 204, input: OldPushSubscription::class, output: false, processor: UnsubscribeFromPushProcessor::class),
])]
final readonly class Push
{
    public function __construct(
        /**
         * Clé publique du serveur, que le navigateur demande pour s'abonner. Absente si le serveur n'envoie pas de notifications.
         */
        public ?string $publicKey,
    ) {
    }
}
