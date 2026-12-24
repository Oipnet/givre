<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\CreatedInvitation;
use App\Entity\MemberRole;
use App\Repository\MemberRepository;
use App\Security\CurrentUser;
use App\Security\InvitationManager;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * @implements ProcessorInterface<null, CreatedInvitation>
 */
final readonly class CreateInvitationProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private MemberRepository $members,
        private InvitationManager $invitations,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CreatedInvitation
    {
        $householdId = $uriVariables['householdId'] ?? null;
        $user = $this->currentUser->get();
        $member = $householdId instanceof Uuid ? $this->members->findMembership($householdId, $user) : null;
        if (null === $member) {
            throw new NotFoundHttpException('Not Found');
        }
        if (MemberRole::Owner !== $member->getRole()) {
            throw new AccessDeniedHttpException('Seul le propriétaire du foyer peut inviter.');
        }

        [$invitation, $token] = $this->invitations->create($member->getHousehold(), $user);

        return new CreatedInvitation($invitation->getId()->toRfc4122(), $invitation->getExpiresAt(), $token->value);
    }
}
