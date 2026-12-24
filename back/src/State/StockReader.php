<?php

declare(strict_types=1);

namespace App\State;

use App\Entity\Item;
use App\Repository\MovementRepository;

/**
 * Donne à des articles la quantité déduite de leurs mouvements, en une seule requête.
 */
final readonly class StockReader
{
    public function __construct(private MovementRepository $movements)
    {
    }

    /**
     * @param list<Item> $items
     *
     * @return list<Item>
     */
    public function read(array $items): array
    {
        $balances = $this->movements->sumByItem(array_map(static fn (Item $item) => $item->getId(), $items));

        return array_map(static fn (Item $item) => $item->withBalance($balances[$item->getId()->toRfc4122()] ?? 0), $items);
    }
}
