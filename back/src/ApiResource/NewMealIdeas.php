<?php

declare(strict_types=1);

namespace App\ApiResource;

use App\Meal\Wish;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * De quoi proposer des repas. Le téléphone envoie son stock : des sorties faites hors ligne peuvent encore manquer au serveur.
 */
final class NewMealIdeas
{
    /**
     * @var list<NewMealProduct>
     */
    #[Assert\Count(min: 1, max: 200, minMessage: 'Il n’y a rien en stock.', maxMessage: 'Il y a trop de produits.')]
    #[Assert\Valid]
    public array $products = [];

    #[Assert\Range(min: 1, max: 12, notInRangeMessage: 'De 1 à 12 personnes.')]
    public int $people = 2;

    public Wish $wish = Wish::Any;

    /**
     * @var list<string> repas déjà proposés, à ne pas redonner
     */
    #[Assert\Count(max: 30)]
    #[Assert\All([new Assert\Type('string'), new Assert\Length(max: 120)])]
    public array $avoid = [];
}
