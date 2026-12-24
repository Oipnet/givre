<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\RefreshToken;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<RefreshToken>
 */
final class RefreshTokenRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, RefreshToken::class);
    }

    public function deleteByHash(string $tokenHash): void
    {
        $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\RefreshToken t WHERE t.tokenHash = :hash')
            ->execute(['hash' => $tokenHash]);
    }

    public function deleteExpired(\DateTimeImmutable $now): void
    {
        $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\RefreshToken t WHERE t.expiresAt <= :now')
            ->execute(['now' => $now]);
    }
}
