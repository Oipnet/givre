<?php

declare(strict_types=1);

namespace App\Meal;

/**
 * L'envie du moment. Mêmes identifiants que front/shared/types/meal.ts.
 */
enum Wish: string
{
    case Any = 'any';
    /**
     * Prêt en 30 minutes au plus.
     */
    case Quick = 'quick';
    /**
     * Ni viande ni volaille. Le poisson reste.
     */
    case Meatless = 'meatless';
}
