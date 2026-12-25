<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Category;
use App\Entity\Household;
use App\Entity\Item;
use App\Entity\MemberRole;
use App\Entity\Movement;
use App\Entity\MovementType;
use App\Entity\User;
use App\Notification\ReminderSender;
use App\Repository\PushSubscriptionRepository;
use App\Repository\UserRepository;
use App\Tests\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;
use Minishlink\WebPush\VAPID;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Clock\Test\ClockSensitiveTrait;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Component\Uid\Uuid;

final class PushTest extends ApiTestCase
{
    use ClockSensitiveTrait;

    private const string ENDPOINT = 'https://fcm.googleapis.com/fcm/send/telephone';
    /** Lundi à 18:00 à Paris : l'heure du rappel « à finir ». */
    private const string MONDAY = '2026-12-28T17:00:00Z';

    private User $user;
    private Household $household;

    protected function setUp(): void
    {
        parent::setUp();
        self::mockTime('2026-12-25T10:00:00Z');
        $this->user = self::createUser('camille@example.com');
        $household = new Household('La maison');
        $member = $household->addMember($this->user, MemberRole::Owner);
        foreach ($member->getReminders() as $reminder) {
            $reminder->plan(new \DateTimeImmutable('2026-12-25T10:00:00Z'));
        }
        $household->addFreezer('Cuisine', ['Tiroir 1 (haut)']);
        $this->household = self::save($household);
    }

    public function testLAppareilRecoitLaClePublique(): void
    {
        $key = self::createApiClient($this->user)->request('GET', '/api/push')->toArray()['publicKey'];

        self::assertIsString($key);
        self::assertMatchesRegularExpression('/^B[\w-]{86}$/', $key);
    }

    public function testUnAppareilNEstAbonneQuUneFois(): void
    {
        $this->subscribe($this->user);
        $this->subscribe($this->user);
        self::assertResponseStatusCodeSame(204);
        self::assertSame(1, self::countSubscriptions($this->user));

        // Une autre personne se connecte sur le même appareil.
        $other = self::createUser('dominique@example.com');
        $this->subscribe($other);
        self::assertSame(0, self::countSubscriptions($this->user));
        self::assertSame(1, self::countSubscriptions($other));
    }

    public function testSeuleLaPersonneAbonneePeutSeDesabonner(): void
    {
        $this->subscribe($this->user);

        self::createApiClient(self::createUser('dominique@example.com'))->request('POST', '/api/push/unsubscribe', ['json' => ['endpoint' => self::ENDPOINT]]);
        self::assertResponseStatusCodeSame(204);
        self::assertSame(1, self::countSubscriptions($this->user));

        self::createApiClient($this->user)->request('POST', '/api/push/unsubscribe', ['json' => ['endpoint' => self::ENDPOINT]]);
        self::assertSame(0, self::countSubscriptions($this->user));
    }

    /**
     * @param array<string, string> $body
     */
    #[DataProvider('incorrectSubscriptions')]
    public function testUnAbonnementIncorrectEstRefuse(array $body): void
    {
        $this->subscribe($this->user, $body);

        self::assertResponseStatusCodeSame(422);
    }

    /**
     * @return iterable<string, array{array<string, string>}>
     */
    public static function incorrectSubscriptions(): iterable
    {
        yield 'machine interne' => [['endpoint' => 'https://database:5432/']];
        yield 'sans HTTPS' => [['endpoint' => 'http://fcm.googleapis.com/fcm/send/a']];
        yield 'nom qui ressemble' => [['endpoint' => 'https://fcm.googleapis.com.example.com/a']];
        yield 'identifiant avant le nom' => [['endpoint' => 'https://fcm.googleapis.com@example.com/a']];
        yield 'port ajouté' => [['endpoint' => 'https://fcm.googleapis.com:8080/a']];
        yield 'clé trop courte' => [['publicKey' => 'BAAA']];
        yield 'secret trop court' => [['authToken' => 'AAAA']];
        yield 'fuseau inconnu' => [['timeZone' => 'Europe/Givre']];
    }

    public function testLeRappelNommeLesProduitsAFinirEtPartUneFois(): void
    {
        $this->subscribe($this->user);
        $this->addItem('Steaks hachés', '2026-12-30');
        $this->addItem('steaks hachés', '2027-01-02');
        $this->addItem('Soupe', '2026-12-20');
        $this->addItem('Lasagnes', '2027-01-11');
        $this->addItem('Petits pois', '2027-01-12');
        $this->addItem('Déjà mangé', '2026-12-29', 0);

        self::assertSame([], $this->sendAt('2026-12-28T16:59:00Z'));

        $requests = $this->sendAt(self::MONDAY);
        self::assertCount(1, $requests);
        self::assertSame(self::ENDPOINT, $requests[0]['url']);
        self::assertStringContainsString('Authorization: vapid t=', implode("\n", $requests[0]['headers']));

        self::assertSame([], $this->sendAt('2026-12-28T17:01:00Z'));
        self::assertCount(1, $this->sendAt('2027-01-04T17:00:00Z'));
    }

    public function testRienNEstEnvoyeSIlNYARienAFinir(): void
    {
        $this->subscribe($this->user);
        $this->addItem('Petits pois', '2027-06-01');

        self::assertSame([], $this->sendAt(self::MONDAY));
    }

    public function testLesProduitsDUnAutreFoyerNeSontPasAnnonces(): void
    {
        $outsider = self::createUser('dehors@example.com');
        $other = new Household('Ailleurs');
        foreach ($other->addMember($outsider, MemberRole::Owner)->getReminders() as $reminder) {
            $reminder->plan(new \DateTimeImmutable('2026-12-25T10:00:00Z'));
        }
        self::save($other);
        $this->subscribe($outsider);
        $this->addItem('Steaks hachés', '2026-12-30');

        self::assertSame([], $this->sendAt(self::MONDAY));
    }

    public function testUnAbonnementExpireEstSupprime(): void
    {
        $this->subscribe($this->user);
        $this->subscribe($this->user, ['endpoint' => 'https://web.push.apple.com/tablette']);
        $this->addItem('Steaks hachés', '2026-12-30');

        $requests = $this->sendAt(self::MONDAY, static fn (string $url): int => self::ENDPOINT === $url ? 410 : 201);

        self::assertCount(2, $requests);
        self::assertSame(1, self::countSubscriptions($this->user));
    }

    public function testUnePanneDuServiceDEnvoiGardeLAbonnement(): void
    {
        $this->subscribe($this->user);
        $this->addItem('Steaks hachés', '2026-12-30');

        $this->sendAt(self::MONDAY, static fn (): int => 503);

        self::assertSame(1, self::countSubscriptions($this->user));
    }

    public function testDesClesInutilisablesNePriventPasLesAutresAppareils(): void
    {
        // Le bon format, mais pas un point de la courbe.
        $this->subscribe($this->user, ['publicKey' => 'B'.str_repeat('A', 86)]);
        $this->subscribe($this->user, ['endpoint' => 'https://web.push.apple.com/tablette']);
        $this->addItem('Steaks hachés', '2026-12-30');

        self::assertSame(['https://web.push.apple.com/tablette'], array_column($this->sendAt(self::MONDAY), 'url'));
    }

    public function testLHeureEstCelleDuFuseauDeLAppareil(): void
    {
        $this->subscribe($this->user, ['timeZone' => 'America/Montreal']);
        $this->addItem('Steaks hachés', '2026-12-30');

        self::assertSame([], $this->sendAt(self::MONDAY));
        self::assertCount(1, $this->sendAt('2026-12-28T23:00:00Z'));
    }

    public function testApresUneLonguePanneLeRappelAttendLaSemaineSuivante(): void
    {
        $this->subscribe($this->user);
        $this->addItem('Steaks hachés', '2026-12-30');

        self::assertSame([], $this->sendAt('2026-12-29T03:00:00Z'));
        self::assertCount(1, $this->sendAt('2027-01-04T17:00:00Z'));
    }

    /**
     * @param array<string, string> $body
     */
    private function subscribe(User $user, array $body = []): void
    {
        /** @var array{publicKey: string} $keys */
        $keys = VAPID::createVapidKeys();
        self::createApiClient($user)->request('POST', '/api/push/subscribe', ['json' => $body + [
            'endpoint' => self::ENDPOINT,
            'publicKey' => $keys['publicKey'],
            'authToken' => str_repeat('a', 22),
            'timeZone' => 'Europe/Paris',
        ]]);
    }

    private function addItem(string $name, string $bestBefore, int $quantity = 1): void
    {
        $entityManager = self::service(EntityManagerInterface::class, EntityManagerInterface::class);
        $compartment = $entityManager->find(Household::class, $this->household->getId())?->getFreezers()[0]?->getCompartments()[0];
        self::assertNotNull($compartment);
        $day = new \DateTimeImmutable('2026-12-01');
        $item = self::save(new Item(Uuid::v7(), $compartment, $name, Category::Other, $day, new \DateTimeImmutable($bestBefore), true, null, null));
        self::save(new Movement(Uuid::v7(), $item, MovementType::Entry, 1, $day, Uuid::v4(), null));
        if (1 !== $quantity) {
            self::save(new Movement(Uuid::v7(), $item, MovementType::Correction, $quantity - 1, $day, Uuid::v4(), null));
        }
    }

    /**
     * Fait passer l'envoi à cette heure, avec un faux service d'envoi.
     *
     * @param (\Closure(string): int)|null $status
     *
     * @return list<array{url: string, headers: list<string>}>
     */
    private function sendAt(string $time, ?\Closure $status = null): array
    {
        self::bootKernel();
        self::mockTime($time);
        $requests = [];
        self::getContainer()->set('http_client', new MockHttpClient(static function (string $method, string $url, array $options) use (&$requests, $status): MockResponse {
            /** @var list<string> $headers */
            $headers = $options['headers'];
            $requests[] = ['url' => $url, 'headers' => $headers];

            return new MockResponse('', ['http_code' => null === $status ? 201 : $status($url)]);
        }));
        self::service(ReminderSender::class, ReminderSender::class)->sendDue();

        return $requests;
    }

    private static function countSubscriptions(User $user): int
    {
        $user = self::service(UserRepository::class, UserRepository::class)->find($user->getId());

        return self::service(PushSubscriptionRepository::class, PushSubscriptionRepository::class)->count(['user' => $user]);
    }
}
