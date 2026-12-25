<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Entity\Household;
use App\State\ParentProvider;
use App\State\ReadPhotoProcessor;
use App\Vision\SeenProduct;

/**
 * Les produits vus sur une photo. Rien n'est enregistré, pas même la photo : la personne vérifie d'abord.
 */
#[ApiResource(operations: [
    new Post(
        uriTemplate: '/households/{householdId}/photo-readings',
        uriVariables: ['householdId' => new Link(fromClass: Household::class)],
        status: 200,
        input: NewPhoto::class,
        normalizationContext: ['skip_null_values' => false],
        provider: ParentProvider::class,
        processor: ReadPhotoProcessor::class,
    ),
])]
final readonly class PhotoReading
{
    /**
     * @param list<SeenProduct> $products vide si aucun ne se reconnaît
     */
    public function __construct(
        public array $products,
    ) {
    }
}
