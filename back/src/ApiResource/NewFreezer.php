<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Corps de la création d'un congélateur, avec ses emplacements.
 */
final class NewFreezer
{
    #[Assert\NotBlank(message: 'Donnez un nom au congélateur.', normalizer: 'trim')]
    #[Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.')]
    public string $name = '';

    /**
     * @var list<string> noms des emplacements, du haut vers le bas
     */
    #[Assert\Count(
        min: 1,
        max: 20,
        minMessage: 'Un congélateur a au moins un tiroir ou une étagère.',
        maxMessage: 'Un congélateur est créé avec 20 emplacements au maximum.',
    )]
    #[Assert\All([new Assert\Sequentially([
        new Assert\Type('string'),
        new Assert\NotBlank(message: 'Donnez un nom à l\'emplacement.', normalizer: 'trim'),
        new Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.'),
    ])])]
    public array $compartments = [];
}
