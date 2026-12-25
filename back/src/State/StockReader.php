<?php

declare(strict_types=1);

namespace App\State;

use App\Entity\Item;
use App\Repository\MovementRepository;

/**
 * Donne à des articles leur quantité et l'heure de leur dernier mouvement, en une seule requête.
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
        $stock = $this->movements->stockByItem(array_map(static fn (Item $item) => $item->getId(), $items));

        return array_map(static function (Item $item) use ($stock): Item {
            ['balance' => $balance, 'movedAt' => $movedAt] = $stock[$item->getId()->toRfc4122()] ?? ['balance' => 0, 'movedAt' => null];

            return $item->withStock($balance, $movedAt);
        }, $items);
    }
}
