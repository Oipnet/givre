<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\CollectionOperationInterface;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Item;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Lit les articles par Doctrine, donc avec le filtre par foyer, puis y ajoute leur stock.
 *
 * @implements ProviderInterface<Item>
 */
final readonly class ItemProvider implements ProviderInterface
{
    /**
     * @param ProviderInterface<Item> $itemProvider
     * @param ProviderInterface<Item> $collectionProvider
     */
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.item_provider')]
        private ProviderInterface $itemProvider,
        #[Autowire(service: 'api_platform.doctrine.orm.state.collection_provider')]
        private ProviderInterface $collectionProvider,
        private StockReader $stock,
    ) {
    }

    /**
     * @return Item|list<Item>|null
     */
    public function provide(Operation $operation, array $uriVariables = [], array $context = []): Item|array|null
    {
        if ($operation instanceof CollectionOperationInterface) {
            /** @var iterable<Item> $items */
            $items = $this->collectionProvider->provide($operation, $uriVariables, $context) ?? [];

            return $this->stock->read(iterator_to_array($items, false));
        }

        $item = $this->itemProvider->provide($operation, $uriVariables, $context);

        return $item instanceof Item ? $this->stock->read([$item])[0] : null;
    }
}
