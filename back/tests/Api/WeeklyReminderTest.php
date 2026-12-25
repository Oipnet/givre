<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Category;
use App\Entity\Household;
use App\Entity\Item;
use App\Entity\Member;
use App\Entity\MemberRole;
use App\Entity\Movement;
use App\Entity\MovementType;
use App\Notification\CheckContent;
use App\Notification\PushMessage;
use App\Notification\SummaryContent;
use App\Tests\ApiTestCase;
use Symfony\Component\Uid\Uuid;

final class WeeklyReminderTest extends ApiTestCase
{
    /** Dimanche à 10:00 à Paris. */
    private const string SUNDAY = '2026-12-27T10:00:00+01:00';

    private Member $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->member = self::createMember('camille@example.com');
    }

    public function testLaVerificationAnnonceCinqProduitsAuPlus(): void
    {
        self::assertNull($this->check());

        $this->addItem('Soupe');
        self::assertSame('Un produit à vérifier devant le congélateur.', $this->check()?->body);

        // Un autre lot du même produit ne fait pas une question de plus.
        $this->addItem('soupe');
        self::assertSame('Un produit à vérifier devant le congélateur.', $this->check()?->body);

        foreach (['Pain', 'Pois', 'Glace', 'Basilic', 'Lasagnes'] as $name) {
            $this->addItem($name);
        }
        $message = $this->check();
        self::assertSame(['5 produits à vérifier, une minute devant la porte ouverte.', '/verification'], [$message?->body, $message?->path]);
    }

    public function testLesProduitsDejaVerifiesNeSontPlusAnnonces(): void
    {
        $this->addItem('Soupe', checkedAt: '2026-12-26T18:00:00Z');
        // Vérifié, puis sorti : il compte dans les cinq de la semaine.
        $this->addItem('Pain', quantity: 0, checkedAt: '2026-12-26T18:00:00Z');
        self::assertNull($this->check());

        $this->addItem('Pois', checkedAt: '2026-12-20T18:00:00Z');
        foreach (['Glace', 'Basilic', 'Lasagnes', 'Steaks'] as $name) {
            $this->addItem($name);
        }
        self::assertStringStartsWith('3 produits', $this->check()->body ?? '');
    }

    public function testLeResumeNEstAnnonceQueSIlSEstPasseQuelqueChose(): void
    {
        self::assertNull($this->summary());

        $this->addItem('Soupe', movedAt: '2026-12-20T23:59:00+01:00');
        self::assertNull($this->summary());

        $this->addItem('Pain', movedAt: '2026-12-21T00:01:00+01:00');
        self::assertSame('/resume', $this->summary()?->path);
    }

    public function testUnAutreFoyerNeCompteJamais(): void
    {
        $this->addItem('Soupe', movedAt: '2026-12-26T12:00:00Z');
        $this->member = self::createMember('dehors@example.com');

        self::assertNull($this->check());
        self::assertNull($this->summary());
    }

    private function check(): ?PushMessage
    {
        return self::service(CheckContent::class, CheckContent::class)->compose($this->member, new \DateTimeImmutable(self::SUNDAY));
    }

    private function summary(): ?PushMessage
    {
        return self::service(SummaryContent::class, SummaryContent::class)->compose($this->member, new \DateTimeImmutable(self::SUNDAY));
    }

    private static function createMember(string $email): Member
    {
        $household = new Household('La maison');
        $member = $household->addMember(self::createUser($email), MemberRole::Owner);
        $household->addFreezer('Cuisine', ['Tiroir 1 (haut)']);
        self::save($household);

        return $member;
    }

    private function addItem(string $name, int $quantity = 1, ?string $checkedAt = null, string $movedAt = '2026-12-01T12:00:00Z'): void
    {
        $compartment = $this->member->getHousehold()->getFreezers()[0]?->getCompartments()[0];
        self::assertNotNull($compartment);
        $day = new \DateTimeImmutable('2026-12-01');
        $item = new Item(Uuid::v7(), $compartment, $name, Category::Other, $day, new \DateTimeImmutable('2027-12-01'), true, null, null);
        $item->setCheckedAt(null === $checkedAt ? null : new \DateTimeImmutable($checkedAt));
        self::save($item);
        $at = new \DateTimeImmutable($movedAt);
        self::save(new Movement(Uuid::v7(), $item, MovementType::Entry, 1, $at, Uuid::v4(), null));
        if (1 !== $quantity) {
            self::save(new Movement(Uuid::v7(), $item, MovementType::Correction, $quantity - 1, $at, Uuid::v4(), null));
        }
    }
}
