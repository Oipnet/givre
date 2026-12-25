<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\ReminderRepository;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Un rappel hebdomadaire d'un membre : le jour et l'heure se lisent dans le fuseau de la personne.
 */
#[ORM\Entity(repositoryClass: ReminderRepository::class)]
#[ORM\UniqueConstraint(columns: ['member_id', 'type'])]
#[ORM\Index(columns: ['next_at'])]
class Reminder
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $id;

    /**
     * De 1 (lundi) à 7 (dimanche).
     */
    #[ORM\Column(type: Types::SMALLINT)]
    private int $weekday;

    /**
     * Au format HH:MM.
     */
    #[ORM\Column(length: 5)]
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
        private ReminderType $type,
    ) {
        $this->id = Uuid::v7();
        $this->weekday = $type->defaultWeekday();
        $this->time = $type->defaultTime();
        $this->plan(new \DateTimeImmutable());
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
