<?php

declare(strict_types=1);

namespace App\Doctrine;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Extension\QueryItemExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Member;
use App\Entity\Reminder;
use App\Notification\ReminderContents;
use App\Security\CurrentUser;
use Doctrine\ORM\QueryBuilder;

/**
 * Chacun ne voit et ne règle que ses propres rappels, même dans son foyer.
 */
final readonly class ReminderExtension implements QueryCollectionExtensionInterface, QueryItemExtensionInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private ReminderContents $contents,
    ) {
    }

    public function applyToCollection(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        $this->restrict($queryBuilder, $resourceClass);
    }

    public function applyToItem(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, array $identifiers, ?Operation $operation = null, array $context = []): void
    {
        $this->restrict($queryBuilder, $resourceClass);
    }

    private function restrict(QueryBuilder $queryBuilder, string $resourceClass): void
    {
        if (Reminder::class !== $resourceClass) {
            return;
        }

        $reminder = $queryBuilder->getRootAliases()[0];
        $queryBuilder
            ->andWhere(\sprintf('EXISTS (SELECT 1 FROM %s reminder_owner WHERE reminder_owner = %s.member AND reminder_owner.user = :reminder_user)', Member::class, $reminder))
            ->andWhere(\sprintf('%s.type IN (:reminder_types)', $reminder))
            ->setParameter('reminder_user', $this->currentUser->get()->getId(), 'uuid')
            ->setParameter('reminder_types', $this->contents->types());
    }
}
