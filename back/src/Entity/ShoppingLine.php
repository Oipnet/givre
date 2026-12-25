<?php

declare(strict_types=1);

namespace App\Entity;

use App\Validator\PlausibleDate;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Ce que le foyer a noté d'un produit pour ses courses : à acheter, dans le panier, ou un minimum à garder.
 *
 * Une ligne par nom de produit, qu'il aille au congélateur ou non. Elle n'est jamais supprimée : l'heure de ses
 * modifications permet au dernier modifié de gagner. Ce qui manque au stock se calcule sur l'appareil (front/app/lib/shopping.ts).
 */
#[ORM\Entity]
#[ORM\UniqueConstraint(columns: ['household_id', 'key'])]
class ShoppingLine implements HouseholdOwned
{
    public const int MAX_QUANTITY = 99;

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $id;

    /**
     * Nombre d'unités demandé. Absent, le produit n'est sur la liste que si le stock est sous le minimum.
     */
    #[ORM\Column(type: Types::SMALLINT, nullable: true)]
    #[Assert\Range(notInRangeMessage: 'La quantité va de 1 à {{ max }}.', min: 1, max: self::MAX_QUANTITY)]
    #[Groups(['shopping:read', 'shopping:write'])]
    private ?int $quantity = null;

    #[ORM\Column]
    #[Groups(['shopping:read', 'shopping:write'])]
    private bool $inBasket = false;

    /**
     * Pourquoi l'acheter, par exemple pour une recette.
     */
    #[ORM\Column(length: 160)]
    #[Assert\Length(max: 160, maxMessage: 'Cette note est trop longue.')]
    #[Groups(['shopping:read', 'shopping:write'])]
    private string $note = '';

    /**
     * Unités à garder, tous congélateurs confondus. Zéro : aucun minimum.
     */
    #[ORM\Column(type: Types::SMALLINT)]
    #[Assert\Range(notInRangeMessage: 'Le minimum va de 0 à {{ max }}.', min: 0, max: self::MAX_QUANTITY)]
    #[Groups(['shopping:read', 'shopping:write'])]
    private int $minimum = 0;

    /**
     * Heure où la personne a retiré de la liste un produit sous son minimum. Il y revient au mouvement suivant.
     */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    #[PlausibleDate]
    #[Groups(['shopping:read', 'shopping:write'])]
    private ?\DateTimeImmutable $dismissedAt = null;

    /**
     * @var array<string, string> heure de la dernière modification de chaque champ
     */
    #[ORM\Column(options: ['default' => '{}'])]
    private array $editedAt = [];

    public function __construct(
        #[ORM\ManyToOne]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Household $household,
        /**
         * Le nom sans accents, au singulier : « Steaks hachés » et « steak haché » sont le même produit.
         */
        #[ORM\Column(length: 160)]
        #[Assert\NotBlank(message: 'Donnez un nom au produit.')]
        #[Assert\Length(max: 160, maxMessage: 'Ce nom est trop long.')]
        #[Groups(['shopping:read'])]
        private string $key,
        #[ORM\Column(length: 120)]
        #[Assert\NotBlank(message: 'Donnez un nom au produit.')]
        #[Assert\Length(max: 120, maxMessage: 'Ce nom est trop long.')]
        #[Groups(['shopping:read'])]
        private string $name,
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

    public function getKey(): string
    {
        return $this->key;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getQuantity(): ?int
    {
        return $this->quantity;
    }

    public function setQuantity(?int $quantity): void
    {
        $this->quantity = $quantity;
    }

    public function isInBasket(): bool
    {
        return $this->inBasket;
    }

    public function setInBasket(bool $inBasket): void
    {
        $this->inBasket = $inBasket;
    }

    public function getNote(): string
    {
        return $this->note;
    }

    public function setNote(string $note): void
    {
        $this->note = trim($note);
    }

    public function getMinimum(): int
    {
        return $this->minimum;
    }

    public function setMinimum(int $minimum): void
    {
        $this->minimum = $minimum;
    }

    public function getDismissedAt(): ?\DateTimeImmutable
    {
        return $this->dismissedAt;
    }

    public function setDismissedAt(?\DateTimeImmutable $dismissedAt): void
    {
        $this->dismissedAt = $dismissedAt;
    }

    public function wasEditedAfter(string $field, \DateTimeImmutable $at): bool
    {
        $edited = $this->editedAt[$field] ?? null;

        return null !== $edited && new \DateTimeImmutable($edited) > $at;
    }

    public function markEdited(string $field, \DateTimeImmutable $at): void
    {
        $this->editedAt[$field] = $at->format(\DateTimeInterface::RFC3339_EXTENDED);
    }
}
