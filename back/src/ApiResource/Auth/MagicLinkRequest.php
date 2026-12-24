<?php

declare(strict_types=1);

namespace App\ApiResource\Auth;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use App\Security\OpaqueToken;
use App\State\Auth\MagicLinkRequestProcessor;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Demande d'un lien de connexion par email.
 */
#[ApiResource(operations: [
    new Post(uriTemplate: '/auth/magic-links', status: 202, output: false, processor: MagicLinkRequestProcessor::class),
])]
final readonly class MagicLinkRequest
{
    public function __construct(
        #[Assert\NotBlank(message: 'Indiquez votre email.', normalizer: 'trim')]
        #[Assert\Email(message: 'Cet email n’est pas valide.', normalizer: 'trim')]
        #[Assert\Length(max: 180, maxMessage: 'Cet email est trop long.')]
        public string $email = '',
        #[Assert\Regex(pattern: OpaqueToken::PATTERN, message: 'Cette invitation n’est pas valide.')]
        #[\SensitiveParameter]
        public ?string $invitation = null,
    ) {
    }
}
