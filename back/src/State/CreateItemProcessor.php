<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewItem;
use App\Entity\Item;
use App\Security\CurrentUser;

/**
 * @implements ProcessorInterface<NewItem, Item>
 */
final readonly class CreateItemProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private ReplayableCreation $creation,
        private StockReader $stock,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Item
    {
        return $this->create($data);
    }

    /**
     * @param NewItem $data déjà validé
     */
    public function create(NewItem $data): Item
    {
        // La validation a déjà refusé une demande incomplète.
        \assert(null !== $data->id && null !== $data->compartment && null !== $data->category && null !== $data->frozenOn && null !== $data->bestBefore);
        $household = $data->compartment->getFreezer()->getHousehold();

        $item = $this->creation->create(
            Item::class,
            $data->id,
            fn (): Item => new Item(
                $data->id,
                $data->compartment,
                $data->name,
                $data->category,
                $data->frozenOn,
                $data->bestBefore,
                $data->bestBeforeManual,
                $data->weight,
                $this->currentUser->get(),
                $data->barcode,
            ),
            // Le reste a pu être modifié depuis le premier envoi.
            static fn (Item $item): bool => $item->getHousehold()->getId()->equals($household->getId()),
        );

        return $this->stock->read([$item])[0];
    }
}
