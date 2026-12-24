<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use App\Repository\MemberRepository;
use App\Security\HouseholdOwnerVoter;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

#[ORM\Entity(repositoryClass: MemberRepository::class)]
#[ORM\UniqueConstraint(columns: ['household_id', 'user_id'])]
#[ApiResource(
    uriTemplate: '/households/{householdId}/members',
    operations: [
        new GetCollection(order: ['id' => 'ASC']),
        new Delete(
            uriTemplate: '/members/{id}',
            uriVariables: ['id' => new Link(fromClass: self::class)],
            // Un foyer garde toujours son propriétaire.
            security: 'is_granted("'.HouseholdOwnerVoter::ATTRIBUTE.'", object) and object.getRole().value != "owner"',
            securityMessage: 'Seul le propriétaire du foyer peut retirer un membre, et il ne peut pas se retirer lui-même.',
        ),
    ],
    uriVariables: ['householdId' => new Link(toProperty: 'household', fromClass: Household::class)],
    normalizationContext: ['groups' => ['member:read']],
)]
class Member implements HouseholdOwned
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    #[Groups(['member:read'])]
    private Uuid $id;

    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'members')]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Household $household,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private User $user,
        #[ORM\Column(length: 20, enumType: MemberRole::class)]
        #[Groups(['member:read'])]
        private MemberRole $role,
    ) {
        $this->id = Uuid::v7();
    }

    public static function getHouseholdPath(): array
    {
        return ['household'];
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getHousehold(): Household
    {
        return $this->household;
    }

    public function getUser(): User
    {
        return $this->user;
    }

    public function getRole(): MemberRole
    {
        return $this->role;
    }

    /**
     * Permet à une personne de se reconnaître dans la liste.
     */
    #[Groups(['member:read'])]
    public function getUserId(): Uuid
    {
        return $this->user->getId();
    }

    #[Groups(['member:read'])]
    public function getFirstName(): string
    {
        return $this->user->getFirstName();
    }
}
