<?php

declare(strict_types=1);

namespace App\ApiResource;

use App\Entity\Category;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Un produit en stock, tous tiroirs confondus.
 */
final class NewMealProduct
{
    #[Assert\NotBlank(normalizer: 'trim')]
    #[Assert\Length(max: 120)]
    public string $name = '';

    public Category $category = Category::Other;

    #[Assert\Range(min: 1, max: 100_000)]
    public int $quantity = 1;

    /**
     * Poids d'une unité en grammes, s'il est connu.
     */
    #[Assert\Range(min: 1, max: 1_000_000)]
    public ?int $weight = null;

    /**
     * Jours avant la date limite conseillée, négatif si elle est dépassée. Le téléphone les compte, dans son fuseau.
     */
    #[Assert\Range(min: -100_000, max: 100_000)]
    public int $days = 0;
}
