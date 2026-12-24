<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Household;
use App\Entity\MemberRole;
use App\Security\CurrentUser;
use Doctrine\ORM\EntityManagerInterface;

/**
 * La personne qui crée un foyer en devient propriétaire.
 *
 * @implements ProcessorInterface<Household, Household>
 */
final readonly class CreateHouseholdProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Household
    {
        $data->addMember($this->currentUser->get(), MemberRole::Owner);
        $this->entityManager->persist($data);
        $this->entityManager->flush();

        return $data;
    }
}
