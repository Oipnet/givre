<?php

declare(strict_types=1);

namespace App\ApiResource;

use App\Entity\Category;
use App\Entity\Compartment;
use App\Validator\PlausibleDate;
use Symfony\Component\Serializer\Attribute\Context;
use Symfony\Component\Serializer\Normalizer\DateTimeNormalizer;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Article à créer. Son stock est à zéro jusqu'à son premier mouvement.
 */
final readonly class NewItem
{
    public function __construct(
        #[Assert\NotNull(message: 'Il manque l’identifiant de l’article.')]
        #[Assert\Uuid(message: 'L’identifiant de l’article doit être un UUID v7.', versions: [Assert\Uuid::V7_MONOTONIC])]
        public ?Uuid $id = null,
        #[Assert\NotNull(message: 'Choisissez un emplacement.')]
        public ?Compartment $compartment = null,
        #[Assert\NotBlank(message: 'Donnez un nom à l’article.', normalizer: 'trim')]
        #[Assert\Length(max: 120, maxMessage: 'Ce nom est trop long.')]
        public string $name = '',
        #[Assert\NotNull(message: 'Choisissez une catégorie.')]
        public ?Category $category = null,
        #[Assert\NotNull(message: 'Indiquez la date de congélation.')]
        #[PlausibleDate]
        #[Context([DateTimeNormalizer::FORMAT_KEY => 'Y-m-d'])]
        public ?\DateTimeImmutable $frozenOn = null,
        #[Assert\NotNull(message: 'Indiquez la date limite.')]
        #[PlausibleDate]
        #[Context([DateTimeNormalizer::FORMAT_KEY => 'Y-m-d'])]
        public ?\DateTimeImmutable $bestBefore = null,
        public bool $bestBeforeManual = false,
        #[Assert\Range(notInRangeMessage: 'Le poids doit être entre {{ min }} et {{ max }} grammes.', min: 1, max: 100_000)]
        public ?int $weight = null,
        #[Assert\Regex('/^(\d{8}|\d{13})$/D', message: 'Ce code-barres n’est pas valable.')]
        public ?string $barcode = null,
    ) {
    }
}
