<?php

declare(strict_types=1);

namespace App\ApiResource;

use App\Entity\Item;
use App\Entity\MovementType;
use App\Validator\PlausibleDate;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Mouvement à enregistrer. L'auteur est la personne connectée.
 */
final readonly class NewMovement
{
    public function __construct(
        #[Assert\NotNull(message: 'Il manque l’identifiant du mouvement.')]
        #[Assert\Uuid(message: 'L’identifiant du mouvement doit être un UUID v7.', versions: [Assert\Uuid::V7_MONOTONIC])]
        public ?Uuid $id = null,
        #[Assert\NotNull(message: 'Choisissez un article.')]
        public ?Item $item = null,
        #[Assert\NotNull(message: 'Indiquez le type du mouvement.')]
        public ?MovementType $type = null,
        #[Assert\NotNull(message: 'Indiquez une quantité.')]
        #[Assert\Range(notInRangeMessage: 'La quantité doit être entre {{ min }} et {{ max }}.', min: -9999, max: 9999)]
        #[Assert\Expression(
            'value === null or this.type === null or this.type.accepts(value)',
            message: 'La quantité est positive pour une entrée, négative pour une sortie, et jamais nulle.',
        )]
        public ?int $quantity = null,
        #[Assert\NotNull(message: 'Indiquez la date du mouvement.')]
        #[PlausibleDate]
        public ?\DateTimeImmutable $occurredAt = null,
        #[Assert\NotNull(message: 'Il manque l’identifiant de l’appareil.')]
        public ?Uuid $device = null,
    ) {
    }
}
