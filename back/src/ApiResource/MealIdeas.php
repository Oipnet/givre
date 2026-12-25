<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Entity\Household;
use App\Meal\MealIdea;
use App\State\FindMealIdeasProcessor;
use App\State\ParentProvider;

/**
 * Des repas à préparer avec ce qui reste. Rien n'est enregistré, et rien ne sort du stock.
 */
#[ApiResource(operations: [
    new Post(
        uriTemplate: '/households/{householdId}/meal-ideas',
        uriVariables: ['householdId' => new Link(fromClass: Household::class)],
        status: 200,
        input: NewMealIdeas::class,
        provider: ParentProvider::class,
        processor: FindMealIdeasProcessor::class,
    ),
])]
final readonly class MealIdeas
{
    /**
     * @param list<MealIdea> $ideas trois au plus, vide s'il n'y a rien à proposer
     */
    public function __construct(
        public array $ideas,
    ) {
    }
}
