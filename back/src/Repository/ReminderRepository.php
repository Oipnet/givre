<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Reminder;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Reminder>
 */
final class ReminderRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Reminder::class);
    }

    /**
     * @return list<Reminder> les rappels dont l'heure est venue, le plus ancien en premier
     */
    public function findDue(\DateTimeImmutable $now): array
    {
        /** @var list<Reminder> $reminders */
        $reminders = $this->createQueryBuilder('reminder')
            ->addSelect('membership', 'person', 'household')
            ->join('reminder.member', 'membership')
            ->join('membership.user', 'person')
            ->join('membership.household', 'household')
            ->where('reminder.nextAt <= :now')
            ->orderBy('reminder.nextAt')
            ->addOrderBy('reminder.id')
            ->setParameter('now', $now, Types::DATETIMETZ_IMMUTABLE)
            ->getQuery()
            ->getResult();

        return $reminders;
    }

    /**
     * @return list<Reminder> les rappels actifs d'une personne, dans tous ses foyers
     */
    public function findPlannedFor(User $user): array
    {
        /** @var list<Reminder> $reminders */
        $reminders = $this->createQueryBuilder('reminder')
            ->join('reminder.member', 'membership')
            ->where('membership.user = :user')
            ->andWhere('reminder.nextAt IS NOT NULL')
            ->setParameter('user', $user->getId(), 'uuid')
            ->getQuery()
            ->getResult();

        return $reminders;
    }
}
