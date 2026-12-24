<?php

declare(strict_types=1);

namespace App\ApiResource\Auth;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Jeton d'un lien de connexion, ou jeton de renouvellement.
 */
final readonly class TokenInput
{
    public function __construct(
        #[Assert\NotBlank(message: 'Le jeton manque.')]
        #[\SensitiveParameter]
        public string $token = '',
    ) {
    }
}
