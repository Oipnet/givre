<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewFreezer;
use App\Entity\Freezer;
use App\Entity\Household;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<NewFreezer, Freezer>
 */
final readonly class CreateFreezerProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parents,
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Freezer
    {
        $freezer = $this->parents->get(Household::class, $uriVariables)->addFreezer($data->name, $data->compartments);
        $this->entityManager->persist($freezer);
        $this->entityManager->flush();

        return $freezer;
    }
}
