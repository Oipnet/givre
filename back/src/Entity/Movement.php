<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\IriFilter;
use ApiPlatform\Doctrine\Orm\State\Options;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\ApiResource\NewMovement;
use App\Repository\MovementRepository;
use App\State\CreateMovementProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Doctrine\ORM\QueryBuilder;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;

/**
 * Une entrée, une sortie ou une correction. Un mouvement ne se modifie pas et ne se supprime pas :
 * une erreur se rattrape par un autre mouvement.
 */
#[ORM\Entity(repositoryClass: MovementRepository::class)]
#[ORM\Index(columns: ['revision'])]
#[ApiResource(
    operations: [
        new GetCollection(
            uriTemplate: '/items/{itemId}/movements',
            uriVariables: ['itemId' => new Link(toProperty: 'item', fromClass: Item::class)],
            paginationEnabled: false,
            order: ['occurredAt' => 'DESC', 'id' => 'DESC'],
        ),
        new GetCollection(
            uriTemplate: '/households/{householdId}/movements',
            uriVariables: ['householdId' => new Link(fromClass: Household::class)],
            stateOptions: new Options(handleLinks: [self::class, 'inHousehold']),
            paginationItemsPerPage: 50,
            paginationMaximumItemsPerPage: 500,
            paginationClientItemsPerPage: true,
            order: ['occurredAt' => 'DESC', 'id' => 'DESC'],
            // Un ou plusieurs articles : ?item[]=/api/items/…
            parameters: ['item' => new QueryParameter(filter: new IriFilter())],
        ),
        new Post(
            // Avec cette clé, API Platform accepte un identifiant choisi par le client.
            denormalizationContext: ['api_platform_input_class' => self::class],
            input: NewMovement::class,
            processor: CreateMovementProcessor::class,
        ),
    ],
    normalizationContext: ['groups' => ['movement:read'], 'skip_null_values' => false],
)]
class Movement implements HouseholdOwned
{
    /**
     * Rang d'enregistrement, écrit par App\Doctrine\RevisionListener.
     */
    #[ORM\Column(type: Types::BIGINT, insertable: false, updatable: false, options: ['default' => 0])]
    private int $revision = 0;

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(type: UuidType::NAME)]
        #[Groups(['movement:read'])]
        private Uuid $id,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        #[Groups(['movement:read'])]
        private Item $item,
        #[ORM\Column(length: 20, enumType: MovementType::class)]
        #[Groups(['movement:read'])]
        private MovementType $type,
        /**
         * Signée : positive si le stock augmente, négative s'il diminue.
         */
        #[ORM\Column]
        #[Groups(['movement:read'])]
        private int $quantity,
        /**
         * Heure de l'appareil, qui a pu enregistrer le mouvement hors ligne.
         */
        #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE)]
        #[Groups(['movement:read'])]
        private \DateTimeImmutable $occurredAt,
        /**
         * Identifiant tiré au hasard par l'appareil : il ne dit rien de son modèle ni de son propriétaire.
         */
        #[ORM\Column(type: UuidType::NAME)]
        #[Groups(['movement:read'])]
        private Uuid $device,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(onDelete: 'SET NULL')]
        private ?User $author,
    ) {
    }

    public static function getHouseholdPath(): array
    {
        return ['item', ...Item::getHouseholdPath()];
    }

    /**
     * @param array<string, mixed> $uriVariables
     */
    public static function inHousehold(QueryBuilder $queryBuilder, array $uriVariables): void
    {
        $queryBuilder->join($queryBuilder->getRootAliases()[0].'.item', 'listed_item');
        Item::joinHousehold($queryBuilder, 'listed_item', $uriVariables['householdId']);
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getItem(): Item
    {
        return $this->item;
    }

    public function getType(): MovementType
    {
        return $this->type;
    }

    public function getQuantity(): int
    {
        return $this->quantity;
    }

    public function getOccurredAt(): \DateTimeImmutable
    {
        return $this->occurredAt;
    }

    public function getDevice(): Uuid
    {
        return $this->device;
    }

    /**
     * Prénom de l'auteur, absent si son compte n'existe plus.
     */
    #[Groups(['movement:read'])]
    public function getAuthor(): ?string
    {
        return $this->author?->getFirstName();
    }
}
