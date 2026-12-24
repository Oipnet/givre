<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Invitation;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Invitation>
 */
final class InvitationRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Invitation::class);
    }

    /**
     * Supprime l'invitation et dit si cet appel l'a fait : de deux personnes qui ouvrent le même lien, une seule entre.
     */
    public function claim(Invitation $invitation): bool
    {
        return 1 === $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\Invitation i WHERE i.id = :id')
            ->setParameter('id', $invitation->getId(), 'uuid')
            ->execute();
    }

    public function deleteExpired(\DateTimeImmutable $now): void
    {
        $this->getEntityManager()
            ->createQuery('DELETE FROM App\Entity\Invitation i WHERE i.expiresAt <= :now')
            ->execute(['now' => $now]);
    }
}
