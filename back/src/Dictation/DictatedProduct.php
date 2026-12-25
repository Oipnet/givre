<?php

declare(strict_types=1);

namespace App\Dictation;

use App\Entity\Category;
use App\Entity\MovementType;

/**
 * Un produit nommé dans une phrase, à ranger ou à sortir.
 */
final readonly class DictatedProduct
{
    public function __construct(
        /**
         * Entrée ou sortie, jamais une correction.
         */
        public MovementType $action,
        public string $name,
        public int $quantity,
        /**
         * En grammes, absent s'il n'a pas été dit.
         */
        public ?int $weight,
        public Category $category,
        /**
         * Absent si la phrase ne dit pas où.
         */
        public ?string $compartmentId,
    ) {
    }
}
