<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Compartment;
use App\Entity\Freezer;
use App\Entity\Household;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Tests\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Uid\Uuid;
use Symfony\Contracts\HttpClient\ResponseInterface;

final class StockTest extends ApiTestCase
{
    private const string DEVICE = '6f1d3c52-8a0b-4c57-9d0e-2b7f1a4c9e10';

    private User $user;
    private Household $household;
    private Compartment $compartment;
    private Compartment $otherCompartment;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = self::createUser('camille@example.com', 'Camille');
        [$this->household, $this->compartment, $this->otherCompartment] = self::createHousehold($this->user);
    }

    public function testUnNouvelArticleEstVideJusquASonPremierMouvement(): void
    {
        $item = $this->createItem();

        self::assertResponseStatusCodeSame(201);
        self::assertEquals([
            'id' => $item['id'],
            'compartment' => '/api/compartments/'.$this->compartment->getId()->toRfc4122(),
            'name' => 'Steaks hachés',
            'category' => 'meat',
            'frozenOn' => '2026-11-30',
            'bestBefore' => '2027-02-28',
            'bestBeforeManual' => false,
            'weight' => 500,
            'addedBy' => 'Camille',
            'quantity' => 0,
            'balance' => 0,
            'photoId' => null,
            'barcode' => null,
            'checkedAt' => null,
            'movedAt' => null,
        ], $item);
    }

    public function testUnArticleScanneGardeSonCodeBarres(): void
    {
        self::assertSame('3017620422003', $this->createItem(['barcode' => '3017620422003'])['barcode']);

        $this->postItem(['barcode' => '3017620422003/../autre']);
        self::assertResponseStatusCodeSame(422);
    }

    public function testLeStockEstLaSommeDesEntreesSortiesEtCorrections(): void
    {
        $id = $this->createItemId();

        $this->move($id, 'entry', 6);
        self::assertResponseStatusCodeSame(201);
        self::assertSame(6, $this->quantity($id));

        $this->move($id, 'exit', -2);
        self::assertSame(4, $this->quantity($id));

        $this->move($id, 'correction', -1);
        self::assertSame(3, $this->quantity($id));

        $this->move($id, 'correction', 2);
        self::assertSame(5, $this->quantity($id));
    }

    public function testLaListeDuFoyerDonneLeStockDeChaqueArticle(): void
    {
        $steaks = $this->createItemId();
        $peas = $this->createItemId(['name' => 'Petits pois']);
        $this->move($steaks, 'entry', 6);
        $this->move($steaks, 'exit', -1);
        $this->move($peas, 'entry', 2);

        $items = self::createApiClient($this->user)->request('GET', '/api/households/'.$this->household->getId().'/items')->toArray();

        self::assertEquals([$steaks => 5, $peas => 2], array_column($items, 'quantity', 'id'));
    }

    public function testUnArticleDonneLHeureDeSonDernierMouvement(): void
    {
        $steaks = $this->createItemId();
        $this->move($steaks, 'entry', 6, ['occurredAt' => '2026-12-24T18:30:00+01:00']);
        // Un téléphone hors ligne envoie ses mouvements plus tard.
        $this->move($steaks, 'exit', -1, ['occurredAt' => '2026-12-20T12:00:00+01:00']);

        $movedAt = $this->read($steaks)['movedAt'];

        self::assertIsString($movedAt);
        self::assertEquals(new \DateTimeImmutable('2026-12-24T18:30:00+01:00'), new \DateTimeImmutable($movedAt));
    }

    public function testLaListeSeLimiteAuFoyerDemande(): void
    {
        $client = self::createApiClient($this->user);
        $this->createItemId();
        $other = $client->request('POST', '/api/households', ['json' => ['name' => 'Vacances']])->toArray()['id'];
        self::assertIsString($other);

        self::assertSame([], $client->request('GET', '/api/households/'.$other.'/items')->toArray());
    }

    public function testUnArticleNePassePasDansUnAutreFoyerDeLaMemePersonne(): void
    {
        [, $elsewhere] = self::createHousehold($this->user);
        $id = $this->createItemId();
        $client = self::createApiClient($this->user);

        $client->request('PATCH', '/api/items/'.$id, [
            'json' => ['compartment' => '/api/compartments/'.$elsewhere->getId()],
            'headers' => ['content-type' => 'application/merge-patch+json'],
        ]);

        self::assertResponseStatusCodeSame(403);
        self::assertJsonContains(['detail' => 'Cet emplacement est dans un autre foyer.']);
        self::assertSame('/api/compartments/'.$this->compartment->getId(), $this->read($id)['compartment']);
    }

    public function testUnMouvementRenvoyeNEstCompteQuUneFois(): void
    {
        $id = $this->createItemId();
        $this->move($id, 'entry', 3);
        $movement = Uuid::v7()->toRfc4122();

        $first = $this->move($id, 'exit', -1, ['id' => $movement])->toArray();
        $second = $this->move($id, 'exit', -1, ['id' => $movement])->toArray();

        self::assertResponseStatusCodeSame(201);
        self::assertSame($first['id'], $second['id']);
        self::assertSame(2, $this->quantity($id));
        self::assertCount(2, $this->movements($id));
    }

    public function testDeuxSortiesDistinctesSAdditionnent(): void
    {
        $id = $this->createItemId();
        $this->move($id, 'entry', 3);
        $this->move($id, 'exit', -1, ['occurredAt' => '2026-12-24T18:00:00+01:00']);
        $this->move($id, 'exit', -1, ['occurredAt' => '2026-12-24T18:00:00+01:00', 'device' => Uuid::v4()->toRfc4122()]);

        self::assertSame(1, $this->quantity($id));
    }

    public function testUnIdentifiantReprisPourUnAutreMouvementEstRefuse(): void
    {
        $id = $this->createItemId();
        $movement = Uuid::v7()->toRfc4122();
        $this->move($id, 'entry', 3, ['id' => $movement]);

        $this->move($id, 'entry', 4, ['id' => $movement]);

        self::assertResponseStatusCodeSame(409);
        self::assertSame(3, $this->quantity($id));
    }

    public function testUneSortieAuDelaDuStockEstGardeeEtLeStockSArreteAZero(): void
    {
        $id = $this->createItemId();
        $this->move($id, 'entry', 1);
        $this->move($id, 'exit', -1);
        $this->move($id, 'exit', -1);
        self::assertResponseStatusCodeSame(201);

        $item = $this->read($id);
        self::assertSame(0, $item['quantity']);
        self::assertSame(-1, $item['balance']);
        self::assertCount(3, $this->movements($id));

        // Annuler la sortie en trop ne fait pas réapparaître un article déjà sorti.
        $this->move($id, 'correction', 1);
        self::assertSame(0, $this->quantity($id));

        $this->move($id, 'correction', 2);
        self::assertSame(2, $this->quantity($id));
    }

    public function testLaQuantiteNeSeModifiePasDirectement(): void
    {
        $id = $this->createItemId(['quantity' => 9, 'balance' => 9]);
        self::assertSame(0, $this->quantity($id));
        $this->move($id, 'entry', 3);

        $item = $this->patch($id, ['quantity' => 50, 'balance' => 50, 'name' => 'Steaks']);

        self::assertSame('Steaks', $item['name']);
        self::assertSame(3, $item['quantity']);
        self::assertSame(3, $this->quantity($id));
    }

    public function testUnArticleSeModifieEtSeDeplace(): void
    {
        $id = $this->createItemId();
        $other = '/api/compartments/'.$this->otherCompartment->getId();

        $item = $this->patch($id, [
            'compartment' => $other,
            'category' => 'homemade',
            'bestBefore' => '2027-05-01',
            'bestBeforeManual' => true,
            'weight' => null,
        ]);

        self::assertResponseStatusCodeSame(200);
        self::assertSame($other, $item['compartment']);
        self::assertSame(['homemade', '2027-05-01', true, null], [$item['category'], $item['bestBefore'], $item['bestBeforeManual'], $item['weight']]);
    }

    public function testUnArticleNePeutPasAllerDansLEmplacementDUnAutreFoyer(): void
    {
        $id = $this->createItemId();
        [, $foreign] = self::createHousehold(self::createUser('autre@example.com'));

        $this->patch($id, ['compartment' => '/api/compartments/'.$foreign->getId()]);

        self::assertResponseStatusCodeSame(400);
        self::assertSame('/api/compartments/'.$this->compartment->getId(), $this->read($id)['compartment']);
    }

    public function testRetirerUnEmplacementDemandeOuDeplacerSesArticles(): void
    {
        $steaks = $this->createItemId();
        $peas = $this->createItemId(['name' => 'Petits pois']);
        $this->move($steaks, 'entry', 2);

        $this->remove($this->compartment);
        self::assertResponseStatusCodeSame(409);
        self::assertJsonContains(['detail' => 'Il reste 1 article ici. Choisissez où le déplacer.']);

        $this->move($peas, 'entry', 1);
        $this->remove($this->compartment);
        self::assertJsonContains(['detail' => 'Il reste 2 articles ici. Choisissez où les déplacer.']);
        self::assertSame($this->iri($this->compartment), $this->read($steaks)['compartment']);

        $this->remove($this->compartment, $this->otherCompartment);
        self::assertResponseStatusCodeSame(204);
        self::assertSame($this->iri($this->otherCompartment), $this->read($steaks)['compartment']);
        self::assertSame($this->iri($this->otherCompartment), $this->read($peas)['compartment']);
        self::assertSame(2, $this->quantity($steaks));
    }

    public function testRetirerUnCongelateurDeplaceSesArticles(): void
    {
        $garage = $this->addFreezer('Garage');
        $id = $this->createItemId();
        $this->move($id, 'entry', 2);

        $this->remove($this->compartment->getFreezer());
        self::assertResponseStatusCodeSame(409);

        $this->remove($this->compartment->getFreezer(), $garage);
        self::assertResponseStatusCodeSame(204);
        self::assertSame($this->iri($garage), $this->read($id)['compartment']);
    }

    public function testUnArticleEpuiseSuitSansRienDemander(): void
    {
        $id = $this->createItemId();
        $this->move($id, 'entry', 1);
        $this->move($id, 'exit', -1);

        $this->remove($this->compartment);
        self::assertResponseStatusCodeSame(204);
        self::assertSame($this->iri($this->otherCompartment), $this->read($id)['compartment']);
        self::assertCount(2, $this->movements($id));

        $this->remove($this->otherCompartment->getFreezer());
        self::assertResponseStatusCodeSame(409);
        self::assertJsonContains(['detail' => 'Ajoutez d\'abord un autre congélateur : il gardera l\'historique de celui-ci.']);

        $garage = $this->addFreezer('Garage');
        $this->remove($this->otherCompartment->getFreezer());
        self::assertResponseStatusCodeSame(204);
        self::assertSame($this->iri($garage), $this->read($id)['compartment']);
    }

    public function testLesArticlesNeVontNiDansUnAutreFoyerNiDansCeQuiEstRetire(): void
    {
        [, $secondHome] = self::createHousehold($this->user);
        $id = $this->createItemId();
        $this->move($id, 'entry', 2);
        [, $foreign] = self::createHousehold(self::createUser('autre@example.com'));

        foreach ([$foreign->getId()->toRfc4122(), $secondHome->getId()->toRfc4122(), $this->compartment->getId()->toRfc4122(), Uuid::v7()->toRfc4122()] as $destination) {
            self::createApiClient($this->user)->request('DELETE', $this->iri($this->compartment).'?moveTo='.$destination);
            self::assertResponseStatusCodeSame(422);
            self::assertJsonContains(['detail' => 'Les articles ne peuvent pas aller dans cet emplacement. Choisissez-en un autre.']);
        }

        $this->remove($this->compartment->getFreezer(), $this->otherCompartment);
        self::assertResponseStatusCodeSame(422);
        self::assertSame($this->iri($this->compartment), $this->read($id)['compartment']);
    }

    public function testUnArticleRenvoyeNEstCreeQuUneFois(): void
    {
        $id = $this->createItemId();
        $this->move($id, 'entry', 2);
        $this->patch($id, ['name' => 'Steaks']);

        $item = $this->createItem(['id' => $id]);

        self::assertResponseStatusCodeSame(201);
        self::assertSame('Steaks', $item['name'], 'Un renvoi tardif ne doit pas annuler une modification.');
        self::assertSame(2, $item['quantity']);
    }

    public function testLIdentifiantDUnArticleDUnAutreFoyerEstRefuseSansRienDonner(): void
    {
        $id = $this->createItemId();
        $this->user = self::createUser('autre@example.com');
        [$this->household, $this->compartment] = self::createHousehold($this->user);

        $response = $this->postItem(['id' => $id]);

        self::assertSame(409, $response->getStatusCode());
        self::assertStringNotContainsString('Steaks', $response->getContent(false));
    }

    public function testUnMouvementGardeSonAuteurSonAppareilEtSonHeure(): void
    {
        $id = $this->createItemId();
        $this->move($id, 'entry', 3, ['occurredAt' => '2026-12-24T09:00:00+01:00']);
        $this->move($id, 'exit', -1, ['occurredAt' => '2026-12-24T18:30:00.250+01:00', 'author' => 'Quelqu’un d’autre']);

        $movements = $this->movements($id);

        self::assertSame(['exit', 'entry'], array_column($movements, 'type'));
        self::assertSame('/api/items/'.$id, $movements[0]['item']);
        self::assertSame(-1, $movements[0]['quantity']);
        self::assertSame('Camille', $movements[0]['author']);
        self::assertSame(self::DEVICE, $movements[0]['device']);
        self::assertIsString($movements[0]['occurredAt']);
        self::assertSame(new \DateTimeImmutable('2026-12-24T17:30:00Z')->getTimestamp(), new \DateTimeImmutable($movements[0]['occurredAt'])->getTimestamp());
    }

    public function testLHistoriqueDuFoyerMontreLesDerniersMouvementsDeTousSesArticles(): void
    {
        $steaks = $this->createItemId();
        $peas = $this->createItemId(['name' => 'Petits pois']);
        $this->move($steaks, 'entry', 3, ['occurredAt' => '2026-12-22T09:00:00+01:00']);
        $this->move($peas, 'entry', 2, ['occurredAt' => '2026-12-24T09:00:00+01:00']);
        $this->move($steaks, 'exit', -1, ['occurredAt' => '2026-12-23T09:00:00+01:00']);
        $other = self::createApiClient($this->user)->request('POST', '/api/households', ['json' => ['name' => 'Vacances']])->toArray()['id'];
        self::assertIsString($other);

        self::assertSame([2, -1, 3], $this->householdMovements());
        self::assertSame([2, -1], $this->householdMovements('?itemsPerPage=2'));
        self::assertSame([-1, 3], $this->householdMovements('?item[]=/api/items/'.$steaks));
        self::assertSame([2, -1, 3], $this->householdMovements('?item[]=/api/items/'.$steaks.'&item[]=/api/items/'.$peas));
        self::assertSame([], $this->householdMovements('?item[]=/api/items/'.Uuid::v7()->toRfc4122()), 'Un produit que le serveur ne connaît pas n’a pas d’historique.');
        self::assertSame([-1, 3], $this->householdMovements('?item[]=/api/items/'.$steaks.'&item[]=n-importe-quoi'));
        self::assertSame([], self::createApiClient($this->user)->request('GET', '/api/households/'.$other.'/movements')->toArray());
    }

    /**
     * @param array<string, mixed> $changes
     */
    #[DataProvider('invalidMovements')]
    public function testUnMouvementIncorrectEstRefuse(array $changes, string $field): void
    {
        $id = $this->createItemId();

        $error = $this->move($id, 'entry', 1, $changes)->toArray(false);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($error['violations']);
        self::assertSame([$field], array_column($error['violations'], 'propertyPath'));
        self::assertSame(0, $this->quantity($id));
    }

    /**
     * @return iterable<string, array{array<string, mixed>, string}>
     */
    public static function invalidMovements(): iterable
    {
        yield 'entrée négative' => [['type' => 'entry', 'quantity' => -1], 'quantity'];
        yield 'sortie positive' => [['type' => 'exit', 'quantity' => 1], 'quantity'];
        yield 'correction nulle' => [['type' => 'correction', 'quantity' => 0], 'quantity'];
        yield 'quantité démesurée' => [['quantity' => 10_000], 'quantity'];
        yield 'identifiant absent' => [['id' => null], 'id'];
        yield 'identifiant UUID v4' => [['id' => '6f1d3c52-8a0b-4c57-9d0e-2b7f1a4c9e10'], 'id'];
        yield 'appareil absent' => [['device' => null], 'device'];
        yield 'date absente' => [['occurredAt' => null], 'occurredAt'];
        yield 'date impossible' => [['occurredAt' => '+12026-12-24T18:30:00Z'], 'occurredAt'];
    }

    public function testUnArticleIncompletEstRefuse(): void
    {
        $error = self::createApiClient($this->user)->request('POST', '/api/items', ['json' => (object) []])->toArray(false);

        self::assertResponseStatusCodeSame(422);
        self::assertIsArray($error['violations']);
        self::assertSame(['id', 'compartment', 'name', 'category', 'frozenOn', 'bestBefore'], array_column($error['violations'], 'propertyPath'));
    }

    /**
     * @return array{Household, Compartment, Compartment} le foyer et ses deux tiroirs
     */
    private static function createHousehold(User $user): array
    {
        $household = new Household('Foyer');
        $household->addMember($user, MemberRole::Owner);
        $freezer = $household->addFreezer('Cuisine', []);
        $compartments = [$freezer->addCompartment('Tiroir 1 (haut)'), $freezer->addCompartment('Tiroir 2 (bas)')];
        self::save($household);

        return [$household, ...$compartments];
    }

    /**
     * @param array<string, mixed> $changes
     */
    private function postItem(array $changes = []): ResponseInterface
    {
        return self::createApiClient($this->user)->request('POST', '/api/items', ['json' => [
            'id' => Uuid::v7()->toRfc4122(),
            'compartment' => '/api/compartments/'.$this->compartment->getId(),
            'name' => 'Steaks hachés',
            'category' => 'meat',
            'frozenOn' => '2026-11-30',
            'bestBefore' => '2027-02-28',
            'weight' => 500,
            ...$changes,
        ]]);
    }

    /**
     * @param array<string, mixed> $changes
     *
     * @return array<mixed>
     */
    private function createItem(array $changes = []): array
    {
        return $this->postItem($changes)->toArray();
    }

    /**
     * @param array<string, mixed> $changes
     */
    private function createItemId(array $changes = []): string
    {
        $id = $this->createItem($changes)['id'];
        self::assertIsString($id);

        return $id;
    }

    /**
     * @param array<string, mixed> $changes
     */
    private function move(string $itemId, string $type, int $quantity, array $changes = []): ResponseInterface
    {
        return self::createApiClient($this->user)->request('POST', '/api/movements', ['json' => [
            'id' => Uuid::v7()->toRfc4122(),
            'item' => '/api/items/'.$itemId,
            'type' => $type,
            'quantity' => $quantity,
            'occurredAt' => '2026-12-24T18:30:00+01:00',
            'device' => self::DEVICE,
            ...$changes,
        ]]);
    }

    /**
     * @param array<string, mixed> $changes
     *
     * @return array<mixed>
     */
    private function patch(string $itemId, array $changes): array
    {
        return self::createApiClient($this->user)->request('PATCH', '/api/items/'.$itemId, [
            'json' => $changes,
            'headers' => ['content-type' => 'application/merge-patch+json'],
        ])->toArray(false);
    }

    /**
     * @return array<mixed>
     */
    private function read(string $itemId): array
    {
        return self::createApiClient($this->user)->request('GET', '/api/items/'.$itemId)->toArray();
    }

    private function quantity(string $itemId): mixed
    {
        return $this->read($itemId)['quantity'];
    }

    /**
     * @return list<array<mixed>>
     */
    private function movements(string $itemId): array
    {
        /** @var list<array<mixed>> $movements */
        $movements = self::createApiClient($this->user)->request('GET', '/api/items/'.$itemId.'/movements')->toArray();

        return $movements;
    }

    /**
     * @return array<mixed> les quantités, dans l'ordre reçu
     */
    private function householdMovements(string $query = ''): array
    {
        $path = '/api/households/'.$this->household->getId()->toRfc4122().'/movements';

        return array_column(self::createApiClient($this->user)->request('GET', $path.$query)->toArray(), 'quantity');
    }

    private function iri(Compartment|Freezer $place): string
    {
        return ($place instanceof Freezer ? '/api/freezers/' : '/api/compartments/').$place->getId()->toRfc4122();
    }

    private function remove(Compartment|Freezer $place, ?Compartment $destination = null): void
    {
        $query = null === $destination ? '' : '?moveTo='.$destination->getId()->toRfc4122();
        self::createApiClient($this->user)->request('DELETE', $this->iri($place).$query);
    }

    /**
     * Ajoute par l'API un congélateur d'un seul tiroir, et rend ce tiroir.
     */
    private function addFreezer(string $name): Compartment
    {
        $id = self::createApiClient($this->user)->request('POST', '/api/households/'.$this->household->getId()->toRfc4122().'/freezers', [
            'json' => ['name' => $name, 'compartments' => ['Tiroir']],
        ])->toArray()['id'];
        $freezer = self::service(EntityManagerInterface::class, EntityManagerInterface::class)->find(Freezer::class, $id);
        $compartment = $freezer?->getCompartments()[0];
        self::assertInstanceOf(Compartment::class, $compartment);

        return $compartment;
    }
}
