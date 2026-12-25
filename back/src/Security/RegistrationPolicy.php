<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Dit qui peut créer un compte : tout le monde, ou seulement les personnes invitées dans un foyer.
 */
final readonly class RegistrationPolicy
{
    public function __construct(
        private InvitationManager $invitations,
        #[Autowire(env: 'bool:REGISTRATION_OPEN')]
        public bool $isOpen,
    ) {
    }

    public function allows(#[\SensitiveParameter] ?string $invitation): bool
    {
        return $this->isOpen || (null !== $invitation && null !== $this->invitations->find($invitation));
    }
}
