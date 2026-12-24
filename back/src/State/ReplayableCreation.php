<?php

declare(strict_types=1);

namespace App\State;

use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Crée une donnée dont l'identifiant vient du client. Si la réponse s'est perdue, le client renvoie
 * la même demande : elle rend alors la donnée déjà créée, sans la créer une deuxième fois.
 */
final readonly class ReplayableCreation
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    /**
     * @template T of object
     *
     * @param class-string<T>   $class
     * @param \Closure(): T     $create
     * @param \Closure(T): bool $isSame dit si la donnée déjà enregistrée correspond à la demande ;
     *                                  doit être faux pour une donnée d'un autre foyer
     *
     * @return T
     */
    public function create(string $class, Uuid $id, \Closure $create, \Closure $isSame): object
    {
        $entity = $this->entityManager->wrapInTransaction(function () use ($class, $id, $create): object {
            // Deux envois simultanés du même identifiant passent l'un après l'autre.
            $this->entityManager->getConnection()->executeStatement('SELECT pg_advisory_xact_lock(hashtextextended(?, 0))', [$id->toRfc4122()]);

            $entity = $this->entityManager->find($class, $id);
            if (null === $entity) {
                $entity = $create();
                $this->entityManager->persist($entity);
            }

            return $entity;
        });

        return $isSame($entity) ? $entity : throw new ConflictHttpException('Cet identifiant est déjà utilisé.');
    }
}
