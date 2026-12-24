<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\HttpOperation;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Resource\Factory\ResourceMetadataCollectionFactoryInterface;
use ApiPlatform\State\ProviderInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Pour une création sous un parent, comme POST /households/{householdId}/freezers : rend le parent nommé dans l'adresse.
 *
 * Il est lu comme par l'API, donc limité aux foyers de la personne connectée. Un parent d'un autre foyer
 * répond 404 avant même la lecture du corps de la requête. Le processor l'obtient avec get().
 *
 * @implements ProviderInterface<object>
 */
final readonly class ParentProvider implements ProviderInterface
{
    /**
     * @param ProviderInterface<object> $itemProvider
     */
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.item_provider')]
        private ProviderInterface $itemProvider,
        private ResourceMetadataCollectionFactoryInterface $resources,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object
    {
        $link = $operation instanceof HttpOperation ? array_first($operation->getUriVariables() ?? []) : null;
        $parentClass = $link instanceof Link ? $link->getFromClass() : null;
        if (null === $parentClass || !class_exists($parentClass)) {
            throw new \LogicException(\sprintf('%s n\'a pas de parent dans son adresse.', $operation->getName() ?? 'Cette opération'));
        }

        return $this->get($parentClass, $uriVariables);
    }

    /**
     * @template T of object
     *
     * @param class-string<T>      $parentClass
     * @param array<string, mixed> $uriVariables celles de l'opération : le parent est la première
     *
     * @return T
     */
    public function get(string $parentClass, array $uriVariables): object
    {
        return $this->find($parentClass, array_first($uriVariables)) ?? throw new NotFoundHttpException('Not Found');
    }

    /**
     * Une donnée d'un foyer de la personne connectée, ou rien.
     *
     * @template T of object
     *
     * @param class-string<T> $class
     *
     * @return T|null
     */
    public function find(string $class, mixed $id): ?object
    {
        $found = $this->itemProvider->provide($this->resources->create($class)->getOperation(), ['id' => $id]);

        return $found instanceof $class ? $found : null;
    }
}
