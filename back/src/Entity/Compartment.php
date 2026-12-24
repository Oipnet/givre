<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\ApiResource\NewCompartment;
use App\State\CreateCompartmentProcessor;
use App\State\DeleteCompartmentProcessor;
use App\State\ParentProvider;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Emplacement d'un congélateur : un tiroir ou une étagère. Son nom suffit à les distinguer.
 */
#[ORM\Entity]
#[ApiResource(
    operations: [
        new Post(
            uriTemplate: '/freezers/{freezerId}/compartments',
            uriVariables: ['freezerId' => new Link(toProperty: 'freezer', fromClass: Freezer::class)],
            input: NewCompartment::class,
            provider: ParentProvider::class,
            processor: CreateCompartmentProcessor::class,
        ),
        new Get(),
        new Patch(denormalizationContext: ['groups' => ['compartment:write', 'position:write']]),
        new Delete(
            parameters: ['moveTo' => new QueryParameter(description: 'Emplacement où vont les articles', schema: ['type' => 'string', 'format' => 'uuid'])],
            processor: DeleteCompartmentProcessor::class,
        ),
    ],
    normalizationContext: ['groups' => ['compartment:read']],
)]
class Compartment implements HouseholdOwned
{
    use Positioned;

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    #[Groups(['compartment:read', 'freezer:read'])]
    private Uuid $id;

    #[ORM\Column(length: 80)]
    #[Assert\NotBlank(message: 'Donnez un nom à l\'emplacement.')]
    #[Assert\Length(max: 80, maxMessage: 'Ce nom est trop long.')]
    #[Groups(['compartment:read', 'compartment:write', 'freezer:read'])]
    private string $name;

    /**
     * À créer avec Freezer::addCompartment(), qui le met à la fin de la liste.
     */
    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'compartments')]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Freezer $freezer,
        string $name,
    ) {
        $this->id = Uuid::v7();
        $this->setName($name);
    }

    public static function getHouseholdPath(): array
    {
        return ['freezer', 'household'];
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getFreezer(): Freezer
    {
        return $this->freezer;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): void
    {
        $this->name = trim($name);
    }

    private function getSiblings(): Collection
    {
        return $this->freezer->getCompartments();
    }
}
