<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\Item;
use App\Entity\Member;
use App\Entity\Movement;
use App\Entity\ReminderType;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Le résumé de la semaine, s'il s'est passé quelque chose. Ses chiffres sont calculés par l'appli (front/app/lib/week.ts) :
 * les annoncer ici obligerait à tenir deux fois les mêmes règles.
 */
final readonly class SummaryContent implements ReminderContent
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    public function type(): ReminderType
    {
        return ReminderType::Summary;
    }

    public function compose(Member $member, \DateTimeImmutable $now): ?PushMessage
    {
        $query = $this->entityManager->createQueryBuilder()
            ->select('COUNT(movement.id)')
            ->from(Movement::class, 'movement')
            ->join('movement.item', 'item')
            ->where('movement.occurredAt >= :start')
            // Sept jours, aujourd'hui compris.
            ->setParameter('start', $now->modify('-6 days midnight'), Types::DATETIMETZ_IMMUTABLE);
        Item::joinHousehold($query, 'item', $member->getHousehold()->getId());

        return 0 === (int) $query->getQuery()->getSingleScalarResult()
            ? null
            : new PushMessage('Votre semaine au congélateur', 'Ce qui est entré, ce qui est sorti et ce qu’il faut finir.', '/resume');
    }
}
