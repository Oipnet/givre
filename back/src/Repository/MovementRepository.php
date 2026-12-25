<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Movement;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\DBAL\ArrayParameterType;
use Doctrine\Persistence\ManagerRegistry;
use Symfony\Component\Uid\Uuid;

/**
 * @extends ServiceEntityRepository<Movement>
 */
final class MovementRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Movement::class);
    }

    /**
     * Somme des mouvements de chaque article, et heure du dernier. Un article sans mouvement est absent du résultat.
     *
     * @param list<Uuid> $itemIds
     *
     * @return array<string, array{balance: int, movedAt: \DateTimeImmutable}> par identifiant d'article
     */
    public function stockByItem(array $itemIds): array
    {
        if ([] === $itemIds) {
            return [];
        }

        /** @var list<array{item: string, balance: int|string, movedAt: string}> $rows */
        $rows = $this->createQueryBuilder('movement')
            ->select('IDENTITY(movement.item) AS item', 'SUM(movement.quantity) AS balance', 'MAX(movement.occurredAt) AS movedAt')
            ->where('movement.item IN (:items)')
            ->groupBy('movement.item')
            ->setParameter('items', array_map(static fn (Uuid $id): string => $id->toRfc4122(), $itemIds), ArrayParameterType::STRING)
            ->getQuery()
            ->getArrayResult();

        return array_map(static fn (array $row): array => [
            'balance' => (int) $row['balance'],
            'movedAt' => new \DateTimeImmutable($row['movedAt']),
        ], array_column($rows, null, 'item'));
    }
}
