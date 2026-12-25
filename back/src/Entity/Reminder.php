<?php

declare(strict_types=1);

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\State\Options;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Patch;
use App\Repository\ReminderRepository;
use App\State\PlanReminderProcessor;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Doctrine\ORM\QueryBuilder;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Constraints as Assert;

/**
 * Un rappel hebdomadaire d'un membre : le jour et l'heure se lisent dans le fuseau de la personne.
 * App\Doctrine\ReminderExtension ne montre à chacun que les siens.
 */
#[ORM\Entity(repositoryClass: ReminderRepository::class)]
#[ORM\UniqueConstraint(columns: ['member_id', 'type'])]
#[ORM\Index(columns: ['next_at'])]
#[ApiResource(
    operations: [
        new GetCollection(
            uriTemplate: '/households/{householdId}/reminders',
            uriVariables: ['householdId' => new Link(fromClass: Household::class)],
            stateOptions: new Options(handleLinks: [self::class, 'inHousehold']),
            paginationEnabled: false,
        ),
        new Patch(processor: PlanReminderProcessor::class),
    ],
    normalizationContext: ['groups' => ['reminder:read']],
    denormalizationContext: ['groups' => ['reminder:write']],
)]
class Reminder implements HouseholdOwned
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    #[Groups(['reminder:read'])]
    private Uuid $id;

    /**
     * De 1 (lundi) à 7 (dimanche).
     */
    #[ORM\Column(type: Types::SMALLINT)]
    #[Assert\Range(notInRangeMessage: 'Choisissez un jour de la semaine.', min: 1, max: 7)]
    #[Groups(['reminder:read', 'reminder:write'])]
    private int $weekday;

    /**
     * Au format HH:MM.
     */
    #[ORM\Column(length: 5)]
    #[Assert\Regex('/^([01]\d|2[0-3]):[0-5]\d$/D', message: 'Choisissez une heure, comme 18:00.')]
    #[Groups(['reminder:read', 'reminder:write'])]
    private string $time;

    /**
     * Absent si le rappel est désactivé.
     */
    #[ORM\Column(type: Types::DATETIMETZ_IMMUTABLE, nullable: true)]
    private ?\DateTimeImmutable $nextAt = null;

    public function __construct(
        #[ORM\ManyToOne(inversedBy: 'reminders')]
        #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
        private Member $member,
        #[ORM\Column(length: 20, enumType: ReminderType::class)]
        #[Groups(['reminder:read'])]
        private ReminderType $type,
    ) {
        $this->id = Uuid::v7();
        $this->weekday = $type->defaultWeekday();
        $this->time = $type->defaultTime();
        $this->plan(new \DateTimeImmutable());
    }

    public static function getHouseholdPath(): array
    {
        return ['member', 'household'];
    }

    /**
     * @param array<string, mixed> $uriVariables
     */
    public static function inHousehold(QueryBuilder $queryBuilder, array $uriVariables): void
    {
        $queryBuilder
            ->join($queryBuilder->getRootAliases()[0].'.member', 'listed_member')
            ->andWhere('listed_member.household = :listed_household')
            ->setParameter('listed_household', $uriVariables['householdId'], UuidType::NAME);
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getMember(): Member
    {
        return $this->member;
    }

    public function getType(): ReminderType
    {
        return $this->type;
    }

    public function getWeekday(): int
    {
        return $this->weekday;
    }

    public function setWeekday(int $weekday): void
    {
        $this->weekday = $weekday;
    }

    public function getTime(): string
    {
        return $this->time;
    }

    public function setTime(string $time): void
    {
        $this->time = $time;
    }

    #[Groups(['reminder:read'])]
    public function isEnabled(): bool
    {
        return null !== $this->nextAt;
    }

    /**
     * PlanReminderProcessor calcule ensuite l'heure exacte, une fois le jour et l'heure vérifiés.
     */
    #[Groups(['reminder:write'])]
    public function setEnabled(bool $enabled): void
    {
        $this->nextAt = $enabled ? new \DateTimeImmutable() : null;
    }

    public function getNextAt(): ?\DateTimeImmutable
    {
        return $this->nextAt;
    }

    /**
     * Prévoit le premier envoi après cette heure. À refaire après chaque envoi, et quand la personne change de fuseau.
     *
     * L'heure est cherchée sur l'horloge locale : elle reste la même au passage à l'heure d'été ou d'hiver.
     */
    public function plan(\DateTimeImmutable $after): void
    {
        [$hour, $minute] = array_map(intval(...), explode(':', $this->time));
        $local = $after->setTimezone(new \DateTimeZone($this->member->getUser()->getTimeZone()));
        $days = ($this->weekday - (int) $local->format('N') + 7) % 7;
        $next = $local->modify(\sprintf('+%d days', $days))->setTime($hour, $minute);

        $this->nextAt = $next > $after ? $next : $next->modify('+7 days')->setTime($hour, $minute);
    }
}
