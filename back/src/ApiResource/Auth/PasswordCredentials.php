<?php

declare(strict_types=1);

namespace App\ApiResource\Auth;

use Symfony\Component\Validator\Constraints as Assert;

final readonly class PasswordCredentials
{
    public function __construct(
        #[Assert\NotBlank(message: 'Indiquez votre email.', normalizer: 'trim')]
        #[Assert\Length(max: 180, maxMessage: 'Cet email est trop long.')]
        public string $email = '',
        #[Assert\NotBlank(message: 'Indiquez votre mot de passe.')]
        #[Assert\Length(max: 128, maxMessage: 'Ce mot de passe est trop long.')]
        #[\SensitiveParameter]
        public string $password = '',
    ) {
    }
}
