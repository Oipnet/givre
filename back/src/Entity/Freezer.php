<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\ApiResource\NewFreezer;
use App\State\CreateFreezerProcessor;
use App\State\DeleteFreezerProcessor;
use App\State\ParentProvider;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Un congélateur a toujours au moins un emplacement : c'est là que se rangent les articles.
 */
#[ORM\Entity]
#[ApiResource(
    operations: [
        new GetCollection(
            uriTemplate: '/households/{householdId}/freezers',
            uriVariables: ['householdId' => new Link(toProperty: 'household', fromClass: Household::class)],
            order: ['position' => 'ASC', 'id' => 'ASC'],
        ),
        new Post(
            uriTemplate: '/households/{householdId}/freezers',
            uriVariables: ['householdId' => new Link(toProperty: 'household', fromClass: Household::class)],
            input: NewFreezer::class,
            provider: ParentProvider::class,
            processor: CreateFreezerProcessor::class,
        ),
        new Get(),
        new Patch(denormalizationContext: ['groups' => ['freezer:write', 'position:write']]),
        new Delete(
            parameters: ['moveTo' => new QueryParameter(description: 'Emplacement où vont les articles', schema: ['type' => 'string', 'format' => 'uuid'])],
            processor: DeleteFreezerProcessor::class,
        ),
    ],
    normalizationContext: ['groups' => ['freezer:read']],
)]
class Freezer implements HouseholdOwned
{
    use Positioned;

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    #[Groups(['freezer:read'])]
    private Uuid $id;

    #[ORM\Column(length: 80)]
    #[Assert\NotBlank(message: 'Donnez un nom au congélateur.')]
    #[Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.')]
    #[Groups(['freezer:read', 'freezer:write'])]
    private string $name;

    /**
     * @var Collection<int, Compartment>
     */
    #[ORM\OneToMany(targetEntity: Compartment::class, mappedBy: 'freezer', cascade: ['persist'])]
    #[ORM\OrderBy(['position' => 'ASC', 'id' => 'ASC'])]
    #[Groups(['freezer:read'])]
    private Collection $compartments;

    /**
     * À créer avec Household::addFreezer(), qui le met à la fin de la liste.
     */
    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'freezers')]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Household $household,
        string $name,
    ) {
        $this->id = Uuid::v7();
        $this->setName($name);
        $this->compartments = new ArrayCollection();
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

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): void
    {
        $this->name = trim($name);
    }

    /**
     * @return Collection<int, Compartment>
     */
    public function getCompartments(): Collection
    {
        return $this->compartments;
    }

    public function addCompartment(string $name): Compartment
    {
        $compartment = new Compartment($this, $name);
        $this->compartments->add($compartment);
        $compartment->setPosition(\count($this->compartments));

        return $compartment;
    }

    private function getSiblings(): Collection
    {
        return $this->household->getFreezers();
    }
}
