<?php

declare(strict_types=1);

namespace App\Doctrine;

use ApiPlatform\Doctrine\Orm\Filter\FilterInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\BackwardCompatibleFilterDescriptionTrait;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Parameter;
use Doctrine\DBAL\ArrayParameterType;
use Doctrine\ORM\QueryBuilder;
use Symfony\Component\Uid\Uuid;

/**
 * Ne garde que les mouvements de certains articles : ?item[]=/api/items/….
 *
 * Le filtre d'API Platform échoue pour un article inconnu, mais pas pour celui d'un autre foyer : il dirait ainsi
 * qu'un article existe. Ici, les deux donnent une liste vide.
 */
final class MovementItemFilter implements FilterInterface
{
    use BackwardCompatibleFilterDescriptionTrait;

    public function apply(QueryBuilder $queryBuilder, QueryNameGeneratorInterface $queryNameGenerator, string $resourceClass, ?Operation $operation = null, array $context = []): void
    {
        $parameter = $context['parameter'] ?? null;
        $values = $parameter instanceof Parameter ? $parameter->getValue() : null;
        $ids = [];
        foreach (\is_array($values) ? $values : [$values] as $iri) {
            $id = \is_string($iri) ? basename($iri) : '';
            if (Uuid::isValid($id)) {
                $ids[] = Uuid::fromString($id)->toRfc4122();
            }
        }

        $name = $queryNameGenerator->generateParameterName('items');
        $queryBuilder
            ->andWhere(\sprintf('%s.item IN (:%s)', $queryBuilder->getRootAliases()[0], $name))
            ->setParameter($name, $ids, ArrayParameterType::STRING);
    }
}
