<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Ce qu'un appareil envoie : la file de ses changements, et là où il en était.
 */
final readonly class SyncRequest
{
    /**
     * @param array<mixed> $changes dans l'ordre. Leur contenu est vérifié un par un par App\State\ChangeApplier :
     *                              un changement incorrect ne doit pas bloquer les autres.
     */
    public function __construct(
        /**
         * Le « cursor » de la dernière réponse enregistrée par l'appareil.
         */
        public ?string $since = null,
        /**
         * Heure de l'appareil à l'envoi.
         */
        public ?\DateTimeImmutable $sentAt = null,
        #[Assert\Count(max: 500, maxMessage: 'Envoyez au plus {{ limit }} changements à la fois.')]
        public array $changes = [],
    ) {
    }
}
