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
     * Somme des mouvements de chaque article. Un article sans mouvement est absent du résultat.
     *
     * @param list<Uuid> $itemIds
     *
     * @return array<string, int> par identifiant d'article
     */
    public function sumByItem(array $itemIds): array
    {
        if ([] === $itemIds) {
            return [];
        }

        /** @var list<array{item: string, balance: int|string}> $rows */
        $rows = $this->createQueryBuilder('movement')
            ->select('IDENTITY(movement.item) AS item', 'SUM(movement.quantity) AS balance')
            ->where('movement.item IN (:items)')
            ->groupBy('movement.item')
            ->setParameter('items', array_map(static fn (Uuid $id): string => $id->toRfc4122(), $itemIds), ArrayParameterType::STRING)
            ->getQuery()
            ->getArrayResult();

        return array_map(intval(...), array_column($rows, 'balance', 'item'));
    }
}
