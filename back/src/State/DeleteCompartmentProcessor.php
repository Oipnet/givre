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
 * Un congélateur garde au moins un emplacement, et la base refuse d'en supprimer un où un article est rangé.
 *
 * @implements ProcessorInterface<Compartment, void>
 */
final readonly class DeleteCompartmentProcessor implements ProcessorInterface
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        try {
            $this->entityManager->wrapInTransaction(static function (EntityManagerInterface $entityManager) use ($data): void {
                // Deux suppressions simultanées passent l'une après l'autre : la seconde voit le bon compte.
                $entityManager->lock($data->getFreezer(), LockMode::PESSIMISTIC_WRITE);
                if ($entityManager->getRepository(Compartment::class)->count(['freezer' => $data->getFreezer()]) <= 1) {
                    throw new ConflictHttpException('C\'est le dernier emplacement de ce congélateur. Retirez plutôt le congélateur.');
                }

                $entityManager->remove($data);
            });
        } catch (ForeignKeyConstraintViolationException $exception) {
            throw new ConflictHttpException('Des articles sont rangés dans cet emplacement. Déplacez-les d\'abord.', $exception);
        }
    }
}
