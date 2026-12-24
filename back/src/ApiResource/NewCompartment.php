<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Corps de la création d'un emplacement.
 */
final class NewCompartment
{
    #[Assert\NotBlank(message: 'Donnez un nom à l\'emplacement.', normalizer: 'trim')]
    #[Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.')]
    public string $name = '';
}
