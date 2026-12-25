<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Dictation\DictatedProduct;
use App\Entity\Household;
use App\State\ParentProvider;
use App\State\ReadDictationProcessor;

/**
 * Ce que Givre a compris d'une phrase. Rien n'est enregistré : la personne vérifie d'abord.
 */
#[ApiResource(operations: [
    new Post(
        uriTemplate: '/households/{householdId}/dictations',
        uriVariables: ['householdId' => new Link(fromClass: Household::class)],
        status: 200,
        input: NewDictation::class,
        normalizationContext: ['skip_null_values' => false],
        provider: ParentProvider::class,
        processor: ReadDictationProcessor::class,
    ),
])]
final readonly class Dictation
{
    /**
     * @param list<DictatedProduct> $products dans l'ordre de la phrase, vide si elle n'en contient aucun
     */
    public function __construct(
        public array $products,
    ) {
    }
}
