<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\MagicLink;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<MagicLink>
 */
final class MagicLinkRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, MagicLink::class);
    }

    /**
     * Supprime le lien et dit si cet appel l'a fait : de deux requêtes simultanées, une seule reçoit « vrai ».
     */
    public function claim(MagicLink $link): bool
    {
        return 1 === $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\MagicLink l WHERE l.id = :id')
            ->setParameter('id', $link->getId(), 'uuid')
            ->execute();
    }

    public function deleteForEmail(string $email): void
    {
        $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\MagicLink l WHERE l.email = :email')
            ->execute(['email' => $email]);
    }

    public function deleteExpired(\DateTimeImmutable $now): void
    {
        $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\MagicLink l WHERE l.expiresAt <= :now')
            ->execute(['now' => $now]);
    }
}
