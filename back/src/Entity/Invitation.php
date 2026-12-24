<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use App\Repository\InvitationRepository;
use App\Security\HouseholdOwnerVoter;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

/**
 * Lien qui fait entrer une personne dans un foyer. Il est supprimé dès qu'il a servi ou qu'il est annulé.
 *
 * La liste ne contient que les invitations en cours, et reste vide pour qui n'est pas propriétaire
 * (App\Doctrine\InvitationExtension). La création est dans App\ApiResource\CreatedInvitation.
 */
#[ORM\Entity(repositoryClass: InvitationRepository::class)]
#[ApiResource(
    uriTemplate: '/households/{householdId}/invitations',
    operations: [
        new GetCollection(order: ['expiresAt' => 'ASC', 'id' => 'ASC']),
        new Delete(
            uriTemplate: '/invitations/{id}',
            uriVariables: ['id' => new Link(fromClass: self::class)],
            security: 'is_granted("'.HouseholdOwnerVoter::ATTRIBUTE.'", object)',
            securityMessage: 'Seul le propriétaire du foyer peut annuler une invitation.',
        ),
    ],
    uriVariables: ['householdId' => new Link(toProperty: 'household', fromClass: Household::class)],
    normalizationContext: ['groups' => ['invitation:read']],
)]
class Invitation implements HouseholdOwned
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    #[Groups(['invitation:read'])]
    private Uuid $id;

    public function __construct(
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Household $household,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private User $invitedBy,
        #[ORM\Column(length: 64, unique: true)]
        private string $tokenHash,
        #[ORM\Column]
        #[Groups(['invitation:read'])]
        private \DateTimeImmutable $expiresAt,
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

    public function getInvitedBy(): User
    {
        return $this->invitedBy;
    }

    public function getTokenHash(): string
    {
        return $this->tokenHash;
    }

    public function getExpiresAt(): \DateTimeImmutable
    {
        return $this->expiresAt;
    }
}
