<?php

declare(strict_types=1);

namespace App\Doctrine;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Invitation;
use App\Entity\Member;
use App\Entity\MemberRole;
use App\Security\CurrentUser;
use Doctrine\ORM\QueryBuilder;
use Psr\Clock\ClockInterface;

/**
 * Ne liste que les invitations en cours, et seulement pour le propriétaire du foyer.
 */
final readonly class InvitationExtension implements QueryCollectionExtensionInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private ClockInterface $clock,
    ) {
    }

    public function applyToCollection(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        if (Invitation::class !== $resourceClass) {
            return;
        }

        $invitation = $queryBuilder->getRootAliases()[0];
        $queryBuilder
            ->andWhere(\sprintf('%s.expiresAt > :invitation_now', $invitation))
            ->andWhere(\sprintf('EXISTS (SELECT 1 FROM %s invitation_owner WHERE invitation_owner.household = %s.household AND invitation_owner.user = :invitation_user AND invitation_owner.role = :invitation_role)', Member::class, $invitation))
            ->setParameter('invitation_now', $this->clock->now())
            ->setParameter('invitation_user', $this->currentUser->get()->getId(), 'uuid')
            ->setParameter('invitation_role', MemberRole::Owner);
    }
}
