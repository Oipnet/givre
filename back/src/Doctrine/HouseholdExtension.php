<?php

declare(strict_types=1);

namespace App\Doctrine;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Extension\QueryItemExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\HouseholdOwned;
use App\Entity\Member;
use App\Security\CurrentUser;
use Doctrine\ORM\QueryBuilder;

/**
 * Limite toutes les lectures de l'API aux foyers de l'utilisateur connecté.
 *
 * Les modifications et suppressions passent aussi par ici : API Platform lit d'abord l'objet,
 * et résout de la même façon les relations reçues dans le corps d'une requête.
 * Une donnée d'un autre foyer est donc introuvable, comme si elle n'existait pas.
 */
final readonly class HouseholdExtension implements QueryCollectionExtensionInterface, QueryItemExtensionInterface
{
    public function __construct(private CurrentUser $currentUser)
    {
    }

    public function applyToCollection(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        $this->restrict($queryBuilder, $queryNameGenerator, $resourceClass);
    }

    public function applyToItem(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, array $identifiers, ?Operation $operation = null, array $context = []): void
    {
        $this->restrict($queryBuilder, $queryNameGenerator, $resourceClass);
    }

    /**
     * @param class-string $entityClass
     */
    private function restrict(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $names, string $entityClass): void
    {
        // Un oubli doit se voir tout de suite, pas ouvrir les données à tous.
        if (!is_a($entityClass, HouseholdOwned::class, true)) {
            throw new \LogicException(\sprintf('%s est exposée par l\'API sans implémenter %s.', $entityClass, HouseholdOwned::class));
        }

        $household = $queryBuilder->getRootAliases()[0];
        foreach ($entityClass::getHouseholdPath() as $relation) {
            $alias = $names->generateJoinAlias($relation);
            $queryBuilder->innerJoin($household.'.'.$relation, $alias);
            $household = $alias;
        }

        $membership = $names->generateJoinAlias('membership');
        $user = $names->generateParameterName('user');
        $queryBuilder
            ->andWhere(\sprintf('EXISTS (SELECT 1 FROM %s %2$s WHERE %2$s.household = %3$s AND %2$s.user = :%4$s)', Member::class, $membership, $household, $user))
            ->setParameter($user, $this->currentUser->get()->getId(), 'uuid');
    }
}
