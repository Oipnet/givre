<?php

declare(strict_types=1);

namespace App\ApiResource\Auth;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use App\Security\OpaqueToken;
use App\State\Auth\RegistrationProcessor;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Demande d'inscription. Le compte est créé quand le lien reçu par email est ouvert.
 */
#[ApiResource(operations: [
    new Post(uriTemplate: '/auth/registrations', status: 202, output: false, processor: RegistrationProcessor::class),
])]
final readonly class Registration
{
    public function __construct(
        #[Assert\NotBlank(message: 'Indiquez votre email.', normalizer: 'trim')]
        #[Assert\Email(message: 'Cet email n’est pas valide.', normalizer: 'trim')]
        #[Assert\Length(max: 180, maxMessage: 'Cet email est trop long.')]
        public string $email = '',
        #[Assert\NotBlank(message: 'Indiquez votre prénom.', normalizer: 'trim')]
        #[Assert\Length(max: 80, maxMessage: 'Ce prénom est trop long.')]
        public string $firstName = '',
        #[Assert\Length(
            min: 10,
            max: 128,
            minMessage: 'Choisissez un mot de passe d’au moins {{ limit }} caractères.',
            maxMessage: 'Ce mot de passe est trop long.',
        )]
        #[\SensitiveParameter]
        public ?string $password = null,
        #[Assert\Regex(pattern: OpaqueToken::PATTERN, message: 'Cette invitation n’est pas valide.')]
        #[\SensitiveParameter]
        public ?string $invitation = null,
    ) {
    }
}
