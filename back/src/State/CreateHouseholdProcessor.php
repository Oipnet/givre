<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewHousehold;
use App\Entity\Household;
use App\Entity\MemberRole;
use App\Security\CurrentUser;
use Doctrine\ORM\EntityManagerInterface;

/**
 * La personne qui crée un foyer en devient propriétaire.
 *
 * @implements ProcessorInterface<NewHousehold, Household>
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
        $household = new Household($data->name);
        $household->addMember($this->currentUser->get(), MemberRole::Owner);
        foreach ($data->freezers as $freezer) {
            $household->addFreezer($freezer->name, $freezer->compartments);
        }
        $this->entityManager->persist($household);
        $this->entityManager->flush();

        return $household;
    }
}
