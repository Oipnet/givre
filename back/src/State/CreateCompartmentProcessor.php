<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewCompartment;
use App\Entity\Compartment;
use App\Entity\Freezer;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<NewCompartment, Compartment>
 */
final readonly class CreateCompartmentProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parents,
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Compartment
    {
        $compartment = $this->parents->get(Freezer::class, $uriVariables)->addCompartment($data->name);
        $this->entityManager->persist($compartment);
        $this->entityManager->flush();

        return $compartment;
    }
}
