<?php

declare(strict_types=1);

namespace App\Meal;

/**
 * Un produit du congélateur dans un repas.
 */
final readonly class MealUse
{
    public function __construct(
        /**
         * Le nom reçu, tel quel : c'est lui qui retrouve le produit dans le stock.
         */
        public string $name,
        /**
         * Unités à sortir. 0 si le sac ou la boîte sont seulement entamés et restent au congélateur.
         */
        public int $quantity,
        /**
         * Vrai si `quantity` compte pour une personne, faux si elle vaut pour tout le repas.
         */
        public bool $perPerson,
    ) {
    }
}
