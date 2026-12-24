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
 * La base refuse de supprimer un emplacement où un article est rangé, même épuisé : son historique serait perdu.
 *
 * @implements ProcessorInterface<Freezer, void>
 */
final readonly class DeleteFreezerProcessor implements ProcessorInterface
{
    public function __construct(private EntityManagerInterface $entityManager)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        try {
            $this->entityManager->remove($data);
            $this->entityManager->flush();
        } catch (ForeignKeyConstraintViolationException $exception) {
            throw new ConflictHttpException('Des articles sont rangés dans ce congélateur. Déplacez-les d\'abord.', $exception);
        }
    }
}
