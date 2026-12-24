<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Freezer;
use Doctrine\DBAL\Exception\ForeignKeyConstraintViolationException;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Les articles du congélateur supprimé vont dans un autre : sans cela, leur historique serait perdu.
 *
 * @implements ProcessorInterface<Freezer, void>
 */
final readonly class DeleteFreezerProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ItemRelocator $items,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        try {
            $neighbour = $data->getHousehold()->getFreezers()->findFirst(static fn (int $index, Freezer $other): bool => $other !== $data);
            $this->items->relocate(array_values($data->getCompartments()->toArray()), $neighbour?->getCompartments()[0], $context);
            $this->entityManager->remove($data);
            $this->entityManager->flush();
        } catch (ForeignKeyConstraintViolationException $exception) {
            // Un article est arrivé pendant la suppression.
            throw new ConflictHttpException('Des articles sont rangés dans ce congélateur. Déplacez-les d\'abord.', $exception);
        }
    }
}
