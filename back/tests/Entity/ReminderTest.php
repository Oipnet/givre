<?php

declare(strict_types=1);

namespace App\Tests\Entity;

use App\Entity\Household;
use App\Entity\MemberRole;
use App\Entity\Reminder;
use App\Entity\ReminderType;
use App\Entity\User;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ReminderTest extends TestCase
{
    /**
     * Le rappel « à finir » est réglé au lundi à 18:00.
     */
    #[DataProvider('schedules')]
    public function testLeProchainEnvoiSuitLHeureLocale(string $timeZone, string $after, string $expected): void
    {
        self::assertSame($expected, self::plan(ReminderType::ToFinish, $timeZone, $after));
    }

    /**
     * @return iterable<string, array{string, string, string}>
     */
    public static function schedules(): iterable
    {
        yield 'le même jour, avant l\'heure' => ['Europe/Paris', '2026-12-28T16:59:59Z', '2026-12-28T17:00:00Z'];
        yield 'à l\'heure pile, la semaine suivante' => ['Europe/Paris', '2026-12-28T17:00:00Z', '2027-01-04T17:00:00Z'];
        yield 'en milieu de semaine' => ['Europe/Paris', '2026-12-31T08:00:00Z', '2027-01-04T17:00:00Z'];
        yield 'par-dessus le passage à l\'heure d\'été' => ['Europe/Paris', '2027-03-22T17:00:00Z', '2027-03-29T16:00:00Z'];
        yield 'par-dessus le passage à l\'heure d\'hiver' => ['Europe/Paris', '2027-10-25T16:00:00Z', '2027-11-01T17:00:00Z'];
        yield 'le jour local n\'est pas celui de Paris' => ['Pacific/Auckland', '2026-12-27T20:00:00Z', '2026-12-28T05:00:00Z'];
        yield 'à l\'ouest' => ['America/Montreal', '2026-12-28T17:00:00Z', '2026-12-28T23:00:00Z'];
    }

    public function testLeJourDuChangementDHeureGardeLHeureChoisie(): void
    {
        // La vérification est le dimanche à 10:00, et l'heure change dans la nuit de samedi à dimanche.
        self::assertSame('2027-03-28T08:00:00Z', self::plan(ReminderType::Check, 'Europe/Paris', '2027-03-27T12:00:00Z'));
        self::assertSame('2027-10-31T09:00:00Z', self::plan(ReminderType::Check, 'Europe/Paris', '2027-10-30T12:00:00Z'));
    }

    private static function plan(ReminderType $type, string $timeZone, string $after): ?string
    {
        $user = new User('camille@example.com', 'Camille');
        $user->setTimeZone($timeZone);
        $reminder = new Household('La maison')->addMember($user, MemberRole::Owner)->getReminders()
            ->findFirst(static fn (int $index, Reminder $reminder) => $reminder->getType() === $type);
        $reminder?->plan(new \DateTimeImmutable($after));

        return $reminder?->getNextAt()?->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:sp');
    }
}
