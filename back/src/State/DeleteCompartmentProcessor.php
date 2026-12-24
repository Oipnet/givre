<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Compartment;
use Doctrine\DBAL\Exception\ForeignKeyConstraintViolationException;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

/**
 * Un congélateur garde au moins un emplacement, et les articles de l'emplacement supprimé vont dans un autre.
 *
 * @implements ProcessorInterface<Compartment, void>
 */
final readonly class DeleteCompartmentProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ItemRelocator $items,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        try {
            $this->entityManager->wrapInTransaction(function (EntityManagerInterface $entityManager) use ($data, $context): void {
                // Deux suppressions simultanées passent l'une après l'autre : la seconde voit le bon compte.
                $entityManager->lock($data->getFreezer(), LockMode::PESSIMISTIC_WRITE);
                if ($entityManager->getRepository(Compartment::class)->count(['freezer' => $data->getFreezer()]) <= 1) {
                    throw new ConflictHttpException('C\'est le dernier emplacement de ce congélateur. Retirez plutôt le congélateur.');
                }

                $neighbour = $data->getFreezer()->getCompartments()->findFirst(static fn (int $index, Compartment $other): bool => $other !== $data);
                $this->items->relocate([$data], $neighbour, $context);
                $entityManager->remove($data);
            });
        } catch (ForeignKeyConstraintViolationException $exception) {
            // Un article est arrivé pendant la suppression.
            throw new ConflictHttpException('Des articles sont rangés dans cet emplacement. Déplacez-les d\'abord.', $exception);
        }
    }
}
