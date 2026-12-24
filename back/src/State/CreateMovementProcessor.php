<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewMovement;
use App\Entity\Movement;
use App\Security\CurrentUser;

/**
 * Une sortie est enregistrée même si elle dépasse le stock : elle a pu avoir lieu hors ligne.
 *
 * @implements ProcessorInterface<NewMovement, Movement>
 */
final readonly class CreateMovementProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private ReplayableCreation $creation,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Movement
    {
        return $this->create($data);
    }

    /**
     * @param NewMovement $data déjà validé
     */
    public function create(NewMovement $data): Movement
    {
        // La validation a déjà refusé une demande incomplète.
        \assert(null !== $data->id && null !== $data->item && null !== $data->type && null !== $data->quantity && null !== $data->occurredAt && null !== $data->device);

        return $this->creation->create(
            Movement::class,
            $data->id,
            fn (): Movement => new Movement(
                $data->id,
                $data->item,
                $data->type,
                $data->quantity,
                $data->occurredAt,
                $data->device,
                $this->currentUser->get(),
            ),
            static fn (Movement $movement): bool => $movement->getItem()->getId()->equals($data->item->getId())
                && $movement->getType() === $data->type
                && $movement->getQuantity() === $data->quantity,
        );
    }
}
