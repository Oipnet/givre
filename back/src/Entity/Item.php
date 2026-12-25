<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\State\Options;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\ApiResource\NewItem;
use App\State\CreateItemProcessor;
use App\State\ItemProvider;
use App\Validator\PlausibleDate;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Doctrine\ORM\QueryBuilder;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Context;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Serializer\Normalizer\DateTimeNormalizer;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Un lot rangé dans un emplacement. Sa quantité n'est pas enregistrée : elle se déduit de ses mouvements.
 */
#[ORM\Entity]
#[ApiResource(
    operations: [
        new GetCollection(
            uriTemplate: '/households/{householdId}/items',
            uriVariables: ['householdId' => new Link(fromClass: Household::class)],
            stateOptions: new Options(handleLinks: [self::class, 'inHousehold']),
            paginationEnabled: false,
        ),
        new Get(),
        new Post(
            // Avec cette clé, API Platform accepte un identifiant choisi par le client.
            denormalizationContext: ['api_platform_input_class' => self::class],
            input: NewItem::class,
            processor: CreateItemProcessor::class,
        ),
        new Patch(
            // Une personne peut être membre de deux foyers : l'historique du premier ne doit pas passer dans le second.
            securityPostDenormalize: 'object.getHousehold() === previous_object.getHousehold()',
            securityPostDenormalizeMessage: 'Cet emplacement est dans un autre foyer.',
        ),
    ],
    normalizationContext: ['groups' => ['item:read'], 'skip_null_values' => false],
    denormalizationContext: ['groups' => ['item:write']],
    provider: ItemProvider::class,
)]
class Item implements HouseholdOwned
{
    /**
     * Somme des mouvements, remplie par App\State\StockReader.
     */
    private int $balance = 0;

    /**
     * Heure du dernier mouvement, remplie elle aussi par App\State\StockReader.
     */
    private ?\DateTimeImmutable $movedAt = null;

    /**
     * Dernière fois qu'une personne a regardé si l'article est encore là. Absent s'il n'a jamais été vérifié.
     */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    #[PlausibleDate]
    #[Groups(['item:read', 'item:write'])]
    private ?\DateTimeImmutable $checkedAt = null;

    #[ORM\OneToOne(cascade: ['persist'], orphanRemoval: true)]
    #[ORM\JoinColumn(onDelete: 'SET NULL')]
    private ?Photo $photo = null;

    /**
     * Rang du dernier changement de l'article ou de son stock, écrit par App\Doctrine\RevisionListener.
     */
    #[ORM\Column(type: Types::BIGINT, insertable: false, updatable: false, options: ['default' => 0])]
    private int $revision = 0;

    /**
     * Heure de la dernière modification de chaque champ, absente pour un champ jamais modifié.
     * Des téléphones hors ligne peuvent modifier le même champ : le dernier modifié gagne, dans tout ordre d'arrivée.
     *
     * @var array<string, string>
     */
    #[ORM\Column(options: ['default' => '{}'])]
    private array $editedAt = [];

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(type: UuidType::NAME)]
        #[Groups(['item:read'])]
        private Uuid $id,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false)]
        #[Groups(['item:read', 'item:write'])]
        private Compartment $compartment,
        #[ORM\Column(length: 120)]
        #[Assert\NotBlank(message: 'Donnez un nom à l’article.')]
        #[Assert\Length(max: 120, maxMessage: 'Ce nom est trop long.')]
        #[Groups(['item:read', 'item:write'])]
        private string $name,
        #[ORM\Column(length: 20, enumType: Category::class)]
        #[Groups(['item:read', 'item:write'])]
        private Category $category,
        #[ORM\Column(type: Types::DATE_IMMUTABLE)]
        #[PlausibleDate]
        #[Context([DateTimeNormalizer::FORMAT_KEY => 'Y-m-d'])]
        #[Groups(['item:read', 'item:write'])]
        private \DateTimeImmutable $frozenOn,
        #[ORM\Column(type: Types::DATE_IMMUTABLE)]
        #[PlausibleDate]
        #[Context([DateTimeNormalizer::FORMAT_KEY => 'Y-m-d'])]
        #[Groups(['item:read', 'item:write'])]
        private \DateTimeImmutable $bestBefore,
        /**
         * Vrai si la date limite a été saisie à la main : elle ne doit plus être recalculée.
         */
        #[ORM\Column]
        #[Groups(['item:read', 'item:write'])]
        private bool $bestBeforeManual,
        /**
         * En grammes.
         */
        #[ORM\Column(nullable: true)]
        #[Assert\Range(notInRangeMessage: 'Le poids doit être entre {{ min }} et {{ max }} grammes.', min: 1, max: 100_000)]
        #[Groups(['item:read', 'item:write'])]
        private ?int $weight,
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(onDelete: 'SET NULL')]
        private ?User $addedBy,
        /**
         * Code EAN de l'emballage, choisi à la création : il relie les lots d'un même produit scanné.
         */
        #[ORM\Column(length: 13, nullable: true)]
        #[Groups(['item:read'])]
        private ?string $barcode = null,
    ) {
        $this->name = trim($name);
    }

    public static function getHouseholdPath(): array
    {
        return ['compartment', 'freezer', 'household'];
    }

    /**
     * Le chemin jusqu'au foyer a plusieurs étapes, ce qu'un Link ne sait pas décrire.
     *
     * @param array<string, mixed> $uriVariables
     */
    public static function inHousehold(QueryBuilder $queryBuilder, array $uriVariables): void
    {
        self::joinHousehold($queryBuilder, $queryBuilder->getRootAliases()[0], $uriVariables['householdId']);
    }

    /**
     * Ne garde que les articles d'un foyer, dans une requête où ils portent l'alias donné.
     */
    public static function joinHousehold(QueryBuilder $queryBuilder, string $itemAlias, mixed $householdId): void
    {
        $queryBuilder
            ->join($itemAlias.'.compartment', 'listed_compartment')
            ->join('listed_compartment.freezer', 'listed_freezer')
            ->andWhere('listed_freezer.household = :listed_household')
            ->setParameter('listed_household', $householdId, UuidType::NAME);
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getCompartment(): Compartment
    {
        return $this->compartment;
    }

    public function setCompartment(Compartment $compartment): void
    {
        $this->compartment = $compartment;
        $this->markEdited('compartment');
    }

    public function getHousehold(): Household
    {
        return $this->compartment->getFreezer()->getHousehold();
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function setName(string $name): void
    {
        $this->name = trim($name);
        $this->markEdited('name');
    }

    public function getCategory(): Category
    {
        return $this->category;
    }

    public function setCategory(Category $category): void
    {
        $this->category = $category;
        $this->markEdited('category');
    }

    public function getFrozenOn(): \DateTimeImmutable
    {
        return $this->frozenOn;
    }

    public function setFrozenOn(\DateTimeImmutable $frozenOn): void
    {
        $this->frozenOn = $frozenOn;
        $this->markEdited('frozenOn');
    }

    public function getBestBefore(): \DateTimeImmutable
    {
        return $this->bestBefore;
    }

    public function setBestBefore(\DateTimeImmutable $bestBefore): void
    {
        $this->bestBefore = $bestBefore;
        $this->markEdited('bestBefore');
    }

    public function isBestBeforeManual(): bool
    {
        return $this->bestBeforeManual;
    }

    public function setBestBeforeManual(bool $bestBeforeManual): void
    {
        $this->bestBeforeManual = $bestBeforeManual;
        $this->markEdited('bestBeforeManual');
    }

    public function getWeight(): ?int
    {
        return $this->weight;
    }

    public function setWeight(?int $weight): void
    {
        $this->weight = $weight;
        $this->markEdited('weight');
    }

    public function getCheckedAt(): ?\DateTimeImmutable
    {
        return $this->checkedAt;
    }

    public function setCheckedAt(?\DateTimeImmutable $checkedAt): void
    {
        $this->checkedAt = $checkedAt;
        $this->markEdited('checkedAt');
    }

    public function getBarcode(): ?string
    {
        return $this->barcode;
    }

    /**
     * Vrai si ce champ a été modifié après cette heure.
     */
    public function wasEditedAfter(string $field, \DateTimeImmutable $at): bool
    {
        $edited = $this->editedAt[self::editedKey($field)] ?? null;

        return null !== $edited && new \DateTimeImmutable($edited) > $at;
    }

    /**
     * Sans heure donnée, la modification a lieu maintenant.
     */
    public function markEdited(string $field, ?\DateTimeImmutable $at = null): void
    {
        $this->editedAt[self::editedKey($field)] = ($at ?? new \DateTimeImmutable())->format(\DateTimeInterface::RFC3339_EXTENDED);
    }

    /**
     * La date limite et la façon dont elle a été choisie vont ensemble.
     */
    private static function editedKey(string $field): string
    {
        return 'bestBeforeManual' === $field ? 'bestBefore' : $field;
    }

    public function getPhoto(): ?Photo
    {
        return $this->photo;
    }

    public function setPhoto(?Photo $photo): void
    {
        $this->photo = $photo;
    }

    /**
     * Absent sans photo. Il change avec elle : une photo déjà lue sous cet identifiant est toujours à jour.
     */
    #[Groups(['item:read'])]
    public function getPhotoId(): ?Uuid
    {
        return $this->photo?->getId();
    }

    /**
     * Prénom de la personne qui a ajouté l'article, absent si son compte n'existe plus.
     */
    #[Groups(['item:read'])]
    public function getAddedBy(): ?string
    {
        return $this->addedBy?->getFirstName();
    }

    /**
     * Quantité à montrer. Deux téléphones hors ligne peuvent sortir la même dernière unité :
     * les deux sorties sont gardées, et le stock s'arrête à zéro.
     */
    #[Groups(['item:read'])]
    public function getQuantity(): int
    {
        return max(0, $this->balance);
    }

    /**
     * Somme exacte des mouvements, négative si les sorties dépassent les entrées.
     * Une correction se calcule à partir d'elle : quantité comptée - balance.
     */
    #[Groups(['item:read'])]
    public function getBalance(): int
    {
        return $this->balance;
    }

    /**
     * Heure du dernier mouvement, donnée par l'appareil qui l'a fait. Absente sans mouvement.
     */
    #[Groups(['item:read'])]
    public function getMovedAt(): ?\DateTimeImmutable
    {
        return $this->movedAt;
    }

    /**
     * Ne change pas le stock : seul un mouvement le fait.
     */
    public function withStock(int $balance, ?\DateTimeImmutable $movedAt): self
    {
        $this->balance = $balance;
        $this->movedAt = $movedAt;

        return $this;
    }
}
