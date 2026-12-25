<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Une phrase dictée ou écrite, à transformer en produits.
 */
final readonly class NewDictation
{
    public function __construct(
        #[Assert\NotBlank(message: 'Dites ou écrivez ce que vous rangez.', normalizer: 'trim')]
        #[Assert\Length(max: 1000, maxMessage: 'Cette phrase est trop longue. Faites-le en plusieurs fois.')]
        public string $text = '',
    ) {
    }
}
