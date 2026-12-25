<?php

declare(strict_types=1);

namespace App\Meal;

/**
 * Un repas à préparer avec ce qu'il y a au congélateur.
 */
final readonly class MealIdea
{
    /**
     * @param int                    $minutes  préparation et cuisson, sans la décongélation
     * @param list<MealUse>          $products ce qu'il faut prendre au congélateur
     * @param list<string>           $extras   ce qu'il faut en plus
     * @param non-empty-list<string> $steps
     */
    public function __construct(
        public string $name,
        public int $minutes,
        public array $products,
        public array $extras,
        public array $steps,
    ) {
    }
}
