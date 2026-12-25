<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Compartment;
use App\Entity\Household;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Uid\Uuid;

final class SynchronizationTest extends ApiTestCase
{
    private const array SHEET = ['columns' => 3, 'rows' => 7, 'width' => 63.5, 'height' => 38.1, 'marginTop' => 15.15, 'marginLeft' => 7.25, 'gapX' => 2.5, 'gapY' => 0];
    private const array THERMAL = ['width' => 50, 'height' => 30, 'padding' => 2];

    private User $camille;
    private User $dominique;
    private Household $household;
    private Compartment $top;
    private Compartment $bottom;

    protected function setUp(): void
    {
        parent::setUp();
        $this->camille = self::createUser('camille@example.com', 'Camille');
        $this->dominique = self::createUser('dominique@example.com', 'Dominique');
        $this->household = self::createHousehold($this->camille, $this->dominique);
        [$this->top, $this->bottom] = array_values($this->household->getFreezers()[0]?->getCompartments()->toArray() ?? []);
    }

    public function testDeuxAppareilsHorsLigneSortentChacunUnArticleDuMemeLot(): void
    {
        $steaks = $this->createSteaks(6);
        $first = $this->sync($this->camille);
        $second = $this->sync($this->dominique);
        self::assertSame([6], array_column($first['items'], 'quantity'));

        // Les deux sont maintenant hors ligne, et envoient leur file l'un après l'autre.
        $this->sync($this->camille, $first['cursor'], [$this->movement($steaks, 'exit', -1)]);
        $answer = $this->sync($this->dominique, $second['cursor'], [$this->movement($steaks, 'exit', -1)]);

        self::assertFalse($answer['reset']);
        self::assertSame([], $answer['refused']);
        self::assertSame([4], array_column($answer['items'], 'quantity'));
        self::assertEqualsCanonicalizing(['Camille', 'Dominique'], array_column($answer['movements'], 'author'));

        $answer = $this->sync($this->camille, $first['cursor']);
        self::assertSame([4], array_column($answer['items'], 'quantity'));
    }

    public function testUneFileRenvoyeeNEstCompteeQuUneFois(): void
    {
        $id = Uuid::v7()->toRfc4122();
        $changes = [
            $this->creation($id),
            $this->movement($id, 'entry', 3),
            $this->update($id, ['name' => 'Steaks']),
            $this->movement($id, 'exit', -1),
        ];

        $lost = $this->sync($this->camille, null, $changes);
        $answer = $this->sync($this->camille, null, $changes);

        self::assertSame([], $answer['refused']);
        self::assertCount(1, $answer['items']);
        self::assertSame(['Steaks', 2], [$answer['items'][0]['name'], $answer['items'][0]['quantity']]);
        self::assertCount(2, $answer['movements']);
        self::assertSame($lost['items'], $answer['items']);
    }

    public function testSeulCeQuiAChangeEstRendu(): void
    {
        $this->createSteaks(6);
        $peas = Uuid::v7()->toRfc4122();
        $cursor = $this->sync($this->camille, null, [$this->creation($peas, ['name' => 'Petits pois']), $this->movement($peas, 'entry', 1)])['cursor'];

        $nothing = $this->sync($this->camille, $cursor);
        self::assertSame([$cursor, false, [], []], [$nothing['cursor'], $nothing['reset'], $nothing['items'], $nothing['movements']]);

        // Un changement fait par une autre adresse de l'API compte aussi.
        self::createApiClient($this->dominique)->request('PATCH', '/api/items/'.$peas, [
            'json' => ['weight' => 400],
            'headers' => ['content-type' => 'application/merge-patch+json'],
        ]);
        $answer = $this->sync($this->camille, $cursor);
        self::assertSame([[$peas, 400, 1]], array_map(static fn (array $item): array => [$item['id'], $item['weight'], $item['quantity']], $answer['items']));
        self::assertSame([], $answer['movements']);
        self::assertNotSame($cursor, $answer['cursor']);
    }

    public function testLaReponseALaMemeFormeQueLesListes(): void
    {
        $this->createSteaks(6);
        $answer = $this->sync($this->camille);
        $client = self::createApiClient($this->camille);

        foreach (['items', 'movements', 'freezers'] as $list) {
            self::assertEquals($client->request('GET', '/api/households/'.$this->household->getId().'/'.$list)->toArray(), $answer[$list], $list);
        }
    }

    public function testLeDernierModifieGagneMemeSIlArriveEnPremier(): void
    {
        $steaks = $this->createSteaks(6);

        $this->sync($this->camille, null, [$this->update($steaks, ['name' => 'Le plus récent'], '-1 minute')]);
        $answer = $this->sync($this->dominique, null, [$this->update($steaks, ['name' => 'Plus ancien', 'compartment' => $this->iri($this->bottom)], '-1 hour')]);

        self::assertSame([], $answer['refused']);
        self::assertSame('Le plus récent', $answer['items'][0]['name']);
        self::assertSame($this->iri($this->bottom), $answer['items'][0]['compartment'], 'Un autre champ, que personne n’a modifié depuis, est enregistré.');

        $answer = $this->sync($this->dominique, null, [$this->update($steaks, ['name' => 'Encore plus récent'], '-1 second')]);
        self::assertSame('Encore plus récent', $answer['items'][0]['name']);
    }

    public function testUneModificationFaiteEnLigneGagneSurUnePlusAncienne(): void
    {
        $steaks = $this->createSteaks(6);
        self::createApiClient($this->camille)->request('PATCH', '/api/items/'.$steaks, [
            'json' => ['bestBefore' => '2027-05-01', 'bestBeforeManual' => true],
            'headers' => ['content-type' => 'application/merge-patch+json'],
        ]);

        $answer = $this->sync($this->dominique, null, [$this->update($steaks, ['bestBefore' => '2027-01-01', 'bestBeforeManual' => false], '-1 hour')]);

        self::assertSame(['2027-05-01', true], [$answer['items'][0]['bestBefore'], $answer['items'][0]['bestBeforeManual']]);
    }

    public function testUneHorlogeDecaleeEstCorrigee(): void
    {
        $steaks = $this->createSteaks(6);

        // Cet appareil avance d'un an : sa modification date en fait d'il y a une heure.
        $this->sync($this->camille, null, [$this->update($steaks, ['name' => 'Horloge en avance'], '+1 year -1 hour')], '+1 year');
        $answer = $this->sync($this->dominique, null, [$this->update($steaks, ['name' => 'Bonne heure'], '-1 minute')]);

        self::assertSame('Bonne heure', $answer['items'][0]['name']);
    }

    public function testUneVerificationEstTransmiseEtPeutEtreDefaite(): void
    {
        $steaks = $this->createSteaks(6);
        $cursor = $this->sync($this->dominique)['cursor'];

        $this->sync($this->camille, null, [$this->update($steaks, ['checkedAt' => '2026-12-24T18:30:00.123Z'], '-2 seconds')]);
        $checkedAt = $this->sync($this->dominique, $cursor)['items'][0]['checkedAt'] ?? null;
        self::assertIsString($checkedAt);
        self::assertSame(new \DateTimeImmutable('2026-12-24T18:30:00Z')->getTimestamp(), new \DateTimeImmutable($checkedAt)->getTimestamp());

        $answer = $this->sync($this->camille, null, [$this->update($steaks, ['checkedAt' => null], '-1 second')]);
        self::assertSame([], $answer['refused']);
        self::assertNull($answer['items'][0]['checkedAt']);
    }

    /**
     * @param array<string, mixed> $change
     */
    #[DataProvider('invalidChanges')]
    public function testUnChangementRefuseNArretePasLesSuivants(array $change, string $message): void
    {
        $steaks = $this->createSteaks(6);
        if ('item.update' === ($change['kind'] ?? null)) {
            $change = [...$change, 'item' => '/api/items/'.$steaks];
        }

        $answer = $this->sync($this->camille, null, [['id' => 'refusé', ...$change], $this->movement($steaks, 'exit', -1)]);

        self::assertSame([['id' => 'refusé', 'message' => $message]], $answer['refused']);
        self::assertCount(1, $answer['items']);
        self::assertSame(['Steaks hachés', 5], [$answer['items'][0]['name'], $answer['items'][0]['quantity']]);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, string}>
     */
    public static function invalidChanges(): iterable
    {
        $at = '2026-12-24T18:00:00Z';
        yield 'genre inconnu' => [['kind' => 'photo'], 'Cette modification est inconnue. Mettez Givre à jour.'];
        yield 'rien' => [[], 'Cette modification est inconnue. Mettez Givre à jour.'];
        yield 'article sans contenu' => [['kind' => 'item.create'], 'Il manque l’identifiant de l’article.'];
        yield 'article mal formé' => [['kind' => 'item.create', 'item' => ['id' => 'x', 'name' => ['y']]], 'Cette modification est incomplète.'];
        yield 'mouvement d’un article inconnu' => [['kind' => 'movement', 'movement' => ['item' => '/api/items/01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7']], 'Ce produit n’existe pas ou plus.'];
        yield 'nom vide' => [['kind' => 'item.update', 'at' => $at, 'fields' => ['name' => ' ']], 'Donnez un nom à l’article.'];
        yield 'nom absent' => [['kind' => 'item.update', 'at' => $at, 'fields' => ['name' => null]], 'Cette modification est incomplète.'];
        yield 'date illisible' => [['kind' => 'item.update', 'at' => $at, 'fields' => ['frozenOn' => 'hier matin']], 'Cette modification est incomplète.'];
        yield 'étiquette d’une sortie inconnue' => [['kind' => 'labelFormat.update', 'at' => $at, 'output' => 'photo'], 'Cette modification est inconnue. Mettez Givre à jour.'];
        yield 'étiquette incomplète' => [['kind' => 'labelFormat.update', 'at' => $at, 'output' => 'thermal', 'format' => ['width' => 62]], 'Cette modification est incomplète.'];
        yield 'courses sans nom' => [['kind' => 'shopping.update', 'at' => $at, 'key' => '', 'name' => '', 'fields' => ['quantity' => 1]], 'Donnez un nom au produit.'];
        yield 'courses sans quantité possible' => [['kind' => 'shopping.update', 'at' => $at, 'key' => 'lait', 'name' => 'Lait', 'fields' => ['quantity' => 0]], 'La quantité va de 1 à 99.'];
        yield 'courses illisibles' => [['kind' => 'shopping.update', 'at' => $at, 'key' => 'lait', 'name' => 'Lait', 'fields' => ['inBasket' => 'oui']], 'Cette modification est incomplète.'];
        yield 'planche trop large' => [['kind' => 'labelFormat.update', 'at' => $at, 'output' => 'sheet', 'format' => [...self::SHEET, 'marginLeft' => 20]], 'Ces étiquettes dépassent de la feuille A4.'];
        yield 'date impossible' => [['kind' => 'item.update', 'at' => $at, 'fields' => ['frozenOn' => '0000-00-00']], 'Cette date n’est pas possible.'];
        yield 'vérification impossible' => [['kind' => 'item.update', 'at' => $at, 'fields' => ['checkedAt' => '+12026-01-01T00:00:00Z']], 'Cette date n’est pas possible.'];
        yield 'courses, date impossible' => [['kind' => 'shopping.update', 'at' => $at, 'key' => 'lait', 'name' => 'Lait', 'fields' => ['dismissedAt' => '0000-01-01T00:00:00Z']], 'Cette date n’est pas possible.'];
        yield 'sans heure' => [['kind' => 'item.update', 'fields' => ['name' => 'Steaks']], 'Cette modification n’a pas d’heure.'];
        yield 'heure illisible' => [['kind' => 'item.update', 'at' => 'midi pile', 'fields' => ['name' => 'Steaks']], 'Cette modification n’a pas d’heure.'];
        yield 'heure impossible' => [['kind' => 'item.update', 'at' => '0000-01-01T00:00:00Z', 'fields' => ['name' => 'Steaks']], 'Cette modification n’a pas d’heure.'];
    }

    public function testLesFormatsDEtiquettesSontPartagesEtLeDernierRegleGagne(): void
    {
        $change = static fn (string $output, array $format, string $at): array => [
            'id' => Uuid::v7()->toRfc4122(), 'kind' => 'labelFormat.update', 'output' => $output, 'format' => $format, 'at' => new \DateTimeImmutable($at)->format(\DATE_ATOM),
        ];
        self::assertSame([], $this->sync($this->camille)['labelFormats']);

        $this->sync($this->camille, null, [$change('sheet', self::SHEET, '-1 minute'), $change('thermal', self::THERMAL, '-1 minute')]);
        $answer = $this->sync($this->dominique, null, [
            $change('sheet', [...self::SHEET, 'rows' => 6], '-1 hour'),
            $change('thermal', [...self::THERMAL, 'padding' => 1.5], '-1 second'),
        ]);

        self::assertSame([], $answer['refused']);
        self::assertEquals([['output' => 'sheet', 'format' => self::SHEET], ['output' => 'thermal', 'format' => [...self::THERMAL, 'padding' => 1.5]]], $answer['labelFormats']);

        $outsider = self::createUser('voisin@example.com', 'Voisin');
        $elsewhere = self::createHousehold($outsider);
        self::assertSame([], $this->sync($outsider, household: $elsewhere)['labelFormats']);
    }

    public function testLaListeDeCoursesEstPartageeEtLeDernierModifieGagneChampParChamp(): void
    {
        self::assertSame([], $this->sync($this->camille)['shopping']);
        $milk = ['quantity' => 2, 'inBasket' => false, 'note' => '', 'minimum' => 0, 'dismissedAt' => null, 'key' => 'lait', 'name' => 'Lait'];

        $answer = $this->sync($this->camille, null, [self::shopping('lait', 'Lait', ['quantity' => 2], '-1 minute')]);
        self::assertSame([], $answer['refused']);
        self::assertSame([$milk], $answer['shopping']);

        // L'autre téléphone, hors ligne depuis une heure, a noté du lait lui aussi, et l'a mis dans le panier.
        $answer = $this->sync($this->dominique, $answer['cursor'], [
            self::shopping('lait', 'lait', ['quantity' => 1, 'inBasket' => true], '-1 hour'),
            self::shopping('petit pois', 'Petits pois', ['minimum' => 3]),
        ]);
        self::assertSame([], $answer['refused']);
        self::assertSame([[...$milk, 'inBasket' => true], ['petit pois', 3]], [$answer['shopping'][0], [$answer['shopping'][1]['key'], $answer['shopping'][1]['minimum']]]);

        $answer = $this->sync($this->camille, $answer['cursor'], [self::shopping('lait', 'Lait', ['quantity' => null, 'inBasket' => false], '-1 second')]);
        self::assertSame([...$milk, 'quantity' => null], $answer['shopping'][0]);
    }

    public function testUneModificationRefuseeDesCoursesNeChangeRien(): void
    {
        $this->sync($this->camille, null, [self::shopping('lait', 'Lait', ['quantity' => 2], '-1 minute')]);
        $answer = $this->sync($this->camille, null, [self::shopping('lait', 'Lait', ['note' => 'Entier', 'quantity' => 100])]);

        self::assertSame(['La quantité va de 1 à 99.'], array_column($answer['refused'], 'message'));
        self::assertSame([2, ''], [$answer['shopping'][0]['quantity'], $answer['shopping'][0]['note']]);
    }

    public function testChaqueFoyerASaListeDeCourses(): void
    {
        $outsider = self::createUser('voisin@example.com', 'Voisin');
        $elsewhere = self::createHousehold($outsider);
        $this->sync($this->camille, null, [self::shopping('lait', 'Lait', ['quantity' => 2])]);
        self::assertSame([], $this->sync($outsider, household: $elsewhere)['shopping']);

        $this->sync($outsider, null, [self::shopping('lait', 'Lait', ['quantity' => 5])], household: $elsewhere);
        self::assertSame([2], array_column($this->sync($this->camille)['shopping'], 'quantity'));
    }

    public function testUnTiroirRetireEntreTempsNeFaitPasPerdreLeProduit(): void
    {
        $steaks = $this->createSteaks(6);
        self::createApiClient($this->dominique)->request('DELETE', $this->iri($this->bottom));
        self::assertResponseStatusCodeSame(204);

        $peas = Uuid::v7()->toRfc4122();
        $changes = [
            $this->creation($peas, ['name' => 'Petits pois', 'compartment' => $this->iri($this->bottom)]),
            $this->movement($peas, 'entry', 2),
            $this->update($steaks, ['compartment' => $this->iri($this->bottom), 'weight' => 300]),
        ];
        $answer = $this->sync($this->camille, null, $changes);

        self::assertSame([], $answer['refused']);
        self::assertSame([
            ['id' => $changes[0]['id'], 'message' => 'Le tiroir choisi a été retiré. « Petits pois » est dans Cuisine, Tiroir 1 (haut).'],
            ['id' => $changes[2]['id'], 'message' => 'Le tiroir choisi a été retiré. « Steaks hachés » reste dans Cuisine, Tiroir 1 (haut).'],
        ], $answer['adjusted']);
        self::assertEquals([$steaks => 6, $peas => 2], array_column($answer['items'], 'quantity', 'id'));
        self::assertEquals([$steaks => 300, $peas => null], array_column($answer['items'], 'weight', 'id'));
    }

    public function testUneSuppressionEstTransmiseAuxAutresAppareils(): void
    {
        $steaks = $this->createSteaks(6);
        $cursor = $this->sync($this->camille)['cursor'];

        self::createApiClient($this->dominique)->request('DELETE', $this->iri($this->top).'?moveTo='.$this->bottom->getId());
        self::assertResponseStatusCodeSame(204);
        $answer = $this->sync($this->camille, $cursor);

        self::assertIsArray($answer['freezers'][0]['compartments']);
        self::assertSame(['Tiroir 2 (bas)'], array_column($answer['freezers'][0]['compartments'], 'name'));
        self::assertSame([$steaks => $this->iri($this->bottom)], array_column($answer['items'], 'compartment', 'id'));
    }

    public function testUnReperePlusRecentQueLeFoyerRemetToutAPlat(): void
    {
        $steaks = $this->createSteaks(6);

        foreach (['999999999999', 'illisible', ''] as $since) {
            $answer = $this->sync($this->camille, $since);
            self::assertTrue($answer['reset']);
            self::assertSame([$steaks], array_column($answer['items'], 'id'));
        }
    }

    public function testUnAutreFoyerResteInvisibleEtIntact(): void
    {
        $steaks = $this->createSteaks(6);
        $outsider = self::createUser('dehors@example.com', 'Dehors');
        $elsewhere = self::createHousehold($outsider);

        self::createApiClient($outsider)->request('POST', '/api/households/'.$this->household->getId().'/sync', ['json' => ['changes' => [$this->movement($steaks, 'exit', -1)]]]);
        self::assertResponseStatusCodeSame(404);

        $taken = $this->creation($steaks, ['compartment' => $this->iri($elsewhere->getFreezers()[0]?->getCompartments()[0] ?? self::fail())]);
        $hidden = $this->creation(Uuid::v7()->toRfc4122());
        $changes = [$this->movement($steaks, 'exit', -1), $this->update($steaks, ['name' => 'Pris']), $taken, $hidden];
        $answer = $this->sync($outsider, null, $changes, household: $elsewhere);

        self::assertSame([
            ['id' => $changes[0]['id'], 'message' => 'Ce produit n’existe pas ou plus.'],
            ['id' => $changes[1]['id'], 'message' => 'Ce produit n’existe pas ou plus.'],
            ['id' => $changes[2]['id'], 'message' => 'Cet identifiant est déjà utilisé.'],
        ], $answer['refused']);
        self::assertCount(1, $answer['items'], 'Le tiroir d’un autre foyer est traité comme un tiroir retiré.');
        self::assertStringNotContainsString($steaks, (string) json_encode([$answer['items'], $answer['movements'], $answer['freezers']]));

        $answer = $this->sync($this->camille);
        self::assertSame([['Steaks hachés', 6]], array_map(static fn (array $item): array => [$item['name'], $item['quantity']], $answer['items']));
    }

    public function testLesFoyersDUneMemePersonneNeSeMelangentPas(): void
    {
        $holidays = self::createHousehold($this->camille);
        $steaks = $this->createSteaks(6);

        $answer = $this->sync($this->camille, null, [$this->movement($steaks, 'exit', -1)], household: $holidays);

        self::assertCount(1, $answer['refused']);
        self::assertSame([], $answer['items']);
        self::assertSame([], $answer['movements']);
    }

    public function testTropDeChangementsALaFoisSontRefuses(): void
    {
        self::createApiClient($this->camille)->request('POST', '/api/households/'.$this->household->getId().'/sync', ['json' => ['changes' => array_fill(0, 501, [])]]);

        self::assertResponseStatusCodeSame(422);
    }

    private static function createHousehold(User ...$members): Household
    {
        $household = new Household('Foyer');
        foreach ($members as $index => $member) {
            $household->addMember($member, 0 === $index ? MemberRole::Owner : MemberRole::Member);
        }
        $household->addFreezer('Cuisine', ['Tiroir 1 (haut)', 'Tiroir 2 (bas)']);

        return self::save($household);
    }

    private function createSteaks(int $quantity): string
    {
        $id = Uuid::v7()->toRfc4122();
        $this->sync($this->camille, null, [$this->creation($id), $this->movement($id, 'entry', $quantity)]);

        return $id;
    }

    /**
     * @param array<string, mixed> $item
     *
     * @return array{id: string, ...}
     */
    private function creation(string $id, array $item = []): array
    {
        return self::change('item.create', ['item' => [
            'id' => $id,
            'compartment' => $this->iri($this->top),
            'name' => 'Steaks hachés',
            'category' => 'meat',
            'frozenOn' => '2026-11-30',
            'bestBefore' => '2027-02-28',
            'bestBeforeManual' => false,
            'weight' => null,
            ...$item,
        ]]);
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function shopping(string $key, string $name, array $fields, string $at = 'now'): array
    {
        return self::change('shopping.update', ['key' => $key, 'name' => $name, 'fields' => $fields], $at);
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array{id: string, ...}
     */
    private function update(string $itemId, array $fields, string $at = 'now'): array
    {
        return self::change('item.update', ['item' => '/api/items/'.$itemId, 'fields' => $fields], $at);
    }

    /**
     * @return array{id: string, ...}
     */
    private function movement(string $itemId, string $type, int $quantity): array
    {
        return self::change('movement', ['movement' => [
            'id' => Uuid::v7()->toRfc4122(),
            'item' => '/api/items/'.$itemId,
            'type' => $type,
            'quantity' => $quantity,
            'occurredAt' => '2026-12-24T18:30:00+01:00',
            'device' => Uuid::v4()->toRfc4122(),
        ]]);
    }

    /**
     * @param array<string, mixed> $content
     *
     * @return array{id: string, ...}
     */
    private static function change(string $kind, array $content, string $at = 'now'): array
    {
        $content['id'] = Uuid::v7()->toRfc4122();
        $content['kind'] = $kind;
        $content['at'] = self::time($at);

        return $content;
    }

    private static function time(string $time): string
    {
        return new \DateTimeImmutable($time)->format(\DateTimeInterface::RFC3339_EXTENDED);
    }

    private function iri(Compartment $compartment): string
    {
        return '/api/compartments/'.$compartment->getId();
    }

    /**
     * @param list<array<string, mixed>> $changes
     *
     * @return array{cursor: string, reset: bool, refused: list<array{id: string, message: string}>, adjusted: list<array{id: string, message: string}>, items: list<array<string, mixed>>, movements: list<array<string, mixed>>, freezers: list<array<string, mixed>>, labelFormats: list<array<string, mixed>>, shopping: list<array<string, mixed>>}
     */
    private function sync(User $user, ?string $since = null, array $changes = [], string $sentAt = 'now', ?Household $household = null): array
    {
        $response = self::createApiClient($user)->request('POST', '/api/households/'.($household ?? $this->household)->getId().'/sync', [
            'json' => ['since' => $since, 'sentAt' => self::time($sentAt), 'changes' => $changes],
        ]);
        self::assertResponseStatusCodeSame(200);

        /** @var array{cursor: string, reset: bool, refused: list<array{id: string, message: string}>, adjusted: list<array{id: string, message: string}>, items: list<array<string, mixed>>, movements: list<array<string, mixed>>, freezers: list<array<string, mixed>>, labelFormats: list<array<string, mixed>>, shopping: list<array<string, mixed>>} $answer */
        $answer = $response->toArray();

        return $answer;
    }
}
