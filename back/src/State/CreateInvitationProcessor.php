<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\CreatedInvitation;
use App\Entity\Household;
use App\Security\CurrentUser;
use App\Security\InvitationManager;

/**
 * @implements ProcessorInterface<mixed, CreatedInvitation>
 */
final readonly class CreateInvitationProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private ParentProvider $parents,
        private InvitationManager $invitations,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CreatedInvitation
    {
        [$invitation, $token] = $this->invitations->create($this->parents->get(Household::class, $uriVariables), $this->currentUser->get());

        return new CreatedInvitation($invitation->getId()->toRfc4122(), $invitation->getExpiresAt(), $token->value);
    }
}
