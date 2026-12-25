<?php

declare(strict_types=1);

namespace App\Vision;

use App\Entity\Category;

/**
 * Un produit vu sur une photo.
 */
final readonly class SeenProduct
{
    public function __construct(
        /**
         * Absent si Claude voit un produit sans pouvoir dire lequel.
         */
        public ?string $name,
        /**
         * Ce qui se voit, comme « Sachet blanc, sans étiquette », pour que la personne le retrouve.
         */
        public string $description,
        public int $quantity,
        /**
         * En grammes, absent s'il ne se lit pas.
         */
        public ?int $weight,
        public Category $category,
        /**
         * Faux pour ce qui se garde au frigo ou au placard.
         */
        public bool $freezable,
    ) {
    }
}
