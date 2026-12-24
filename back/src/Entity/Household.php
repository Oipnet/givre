<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\ApiResource\NewHousehold;
use App\State\CreateHouseholdProcessor;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

#[ORM\Entity]
#[ApiResource(
    operations: [
        new GetCollection(order: ['id' => 'ASC']),
        new Get(),
        new Post(input: NewHousehold::class, processor: CreateHouseholdProcessor::class),
        new Patch(denormalizationContext: ['groups' => ['household:write']]),
    ],
    normalizationContext: ['groups' => ['household:read']],
)]
class Household implements HouseholdOwned
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    #[Groups(['household:read'])]
    private Uuid $id;

    #[ORM\Column(length: 80)]
    #[Assert\NotBlank(message: 'Donnez un nom au foyer.')]
    #[Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.')]
    #[Groups(['household:read', 'household:write'])]
    private string $name;

    /**
     * @var Collection<int, Member>
     */
    #[ORM\OneToMany(targetEntity: Member::class, mappedBy: 'household', cascade: ['persist'])]
    private Collection $members;

    /**
     * @var Collection<int, Freezer>
     */
    #[ORM\OneToMany(targetEntity: Freezer::class, mappedBy: 'household', cascade: ['persist'])]
    #[ORM\OrderBy(['position' => 'ASC', 'id' => 'ASC'])]
    private Collection $freezers;

    public function __construct(string $name = '')
    {
        $this->id = Uuid::v7();
        $this->setName($name);
        $this->members = new ArrayCollection();
        $this->freezers = new ArrayCollection();
    }

    public static function getHouseholdPath(): array
    {
        return [];
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): void
    {
        $this->name = trim($name);
    }

    /**
     * @return Collection<int, Member>
     */
    public function getMembers(): Collection
    {
        return $this->members;
    }

    public function addMember(User $user, MemberRole $role): Member
    {
        $member = new Member($this, $user, $role);
        $this->members->add($member);

        return $member;
    }

    /**
     * @return Collection<int, Freezer>
     */
    public function getFreezers(): Collection
    {
        return $this->freezers;
    }

    /**
     * @param list<string> $compartments noms des emplacements, du haut vers le bas
     */
    public function addFreezer(string $name, array $compartments): Freezer
    {
        $freezer = new Freezer($this, $name);
        $this->freezers->add($freezer);
        $freezer->setPosition(\count($this->freezers));
        foreach ($compartments as $compartment) {
            $freezer->addCompartment($compartment);
        }

        return $freezer;
    }
}
