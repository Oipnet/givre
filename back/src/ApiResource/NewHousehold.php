<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Corps de la création d'un foyer. Les congélateurs de l'assistant sont créés en même temps :
 * une réponse perdue ne laisse pas un foyer à moitié rempli.
 */
final class NewHousehold
{
    #[Assert\NotBlank(message: 'Donnez un nom au foyer.', normalizer: 'trim')]
    #[Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.')]
    public string $name = '';

    /**
     * @var list<NewFreezer>
     */
    #[Assert\Count(max: 20, maxMessage: 'Un foyer est créé avec 20 congélateurs au maximum.')]
    #[Assert\Valid]
    public array $freezers = [];
}
