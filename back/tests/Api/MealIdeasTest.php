<?php

declare(strict_types=1);

namespace App\Tests\Api;

use ApiPlatform\Test\Client;
use App\Entity\Household;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Tests\ApiTestCase;
use App\Tests\FakeClaude;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpClient\Response\JsonMockResponse;
use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Les réponses de Claude sont simulées : aucun test n'appelle l'API.
 */
final class MealIdeasTest extends ApiTestCase
{
    private const array STOCK = [
        ['name' => 'Soupe de potiron', 'category' => 'homemade', 'quantity' => 3, 'weight' => null, 'days' => -4],
        ['name' => 'Steaks hachés', 'category' => 'meat', 'quantity' => 4, 'weight' => 125, 'days' => 9],
        ['name' => 'Petits pois', 'category' => 'vegetables', 'quantity' => 1, 'weight' => 750, 'days' => 260],
    ];

    private User $user;
    private Household $household;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = self::createUser('camille@example.com', 'Camille');
        $this->household = new Household('Chez Camille');
        $this->household->addMember($this->user, MemberRole::Owner);
        $this->household->addFreezer('Cuisine', ['Tiroir 1 (haut)']);
        self::save($this->household);
    }

    protected function tearDown(): void
    {
        FakeClaude::$answer = null;
        parent::tearDown();
    }

    public function testLesIdeesNommentLesProduitsDuStock(): void
    {
        $this->find(self::answer([self::idea([
            'name' => ' Steaks hachés et petits pois ',
            'products' => [['product' => 2, 'quantity' => 1, 'per_person' => true], ['product' => 3, 'quantity' => 0, 'per_person' => false]],
            'extras' => ['Beurre', ' '],
        ])]));

        self::assertResponseStatusCodeSame(200);
        self::assertJsonEquals(['ideas' => [[
            'name' => 'Steaks hachés et petits pois',
            'minutes' => 25,
            'products' => [
                ['name' => 'Steaks hachés', 'quantity' => 1, 'perPerson' => true],
                ['name' => 'Petits pois', 'quantity' => 0, 'perPerson' => false],
            ],
            'extras' => ['Beurre'],
            'steps' => ['Réchauffer.', 'Servir.'],
        ]]]);
    }

    public function testClaudeNeRecoitQueLeStockEtLesReglages(): void
    {
        $sent = $this->sent(['people' => 4, 'wish' => 'quick', 'avoid' => ["Steaks\nfrites"]]);

        self::assertSame(
            "Produits :\n"
            ."1. Soupe de potiron : 3 en stock, dépassé de 4 jours\n"
            ."2. Steaks hachés : 4 en stock de 125 g, encore 9 jours\n"
            ."3. Petits pois : 1 en stock de 750 g, encore 260 jours\n"
            ."\nNombre de personnes : 4\n"
            ."Envie : rapide, 30 minutes au plus.\n"
            ."Repas déjà proposés, à ne pas redonner :\n- Steaks frites\n",
            $sent,
        );
    }

    public function testSansViandeClaudeNeVoitPasLaViande(): void
    {
        $sent = $this->sent(['wish' => 'meatless']);

        self::assertStringNotContainsString('Steaks', $sent);
        self::assertStringContainsString('2. Petits pois', $sent);
        self::assertStringContainsString('sans viande', $sent);
    }

    public function testSansRienDAutreQueDeLaViandeIlNYAPasDIdeeSansViande(): void
    {
        $this->find(static fn (): never => self::fail('Claude ne devait pas être appelé.'), ['products' => [self::STOCK[1]], 'wish' => 'meatless']);

        self::assertResponseStatusCodeSame(200);
        self::assertJsonEquals(['ideas' => []]);
    }

    public function testUneIdeeTropLongueNEstPasRapide(): void
    {
        $response = $this->find(self::answer([self::idea(['minutes' => 31]), self::idea(['name' => 'Soupe', 'minutes' => 30])]), ['wish' => 'quick']);

        self::assertSame(['Soupe'], self::names($response));
    }

    public function testTroisIdeesAuPlus(): void
    {
        $response = $this->find(self::answer([self::idea(), self::idea(), self::idea(), self::idea()]));

        self::assertCount(3, self::names($response));
    }

    /**
     * @param array<string, mixed> $fields
     */
    #[DataProvider('invalidIdeas')]
    public function testUneIdeeInvalideEstEcartee(array $fields): void
    {
        $response = $this->find(self::answer([self::idea($fields), self::idea(['name' => 'Soupe'])]));
        self::assertSame(['Soupe'], self::names($response));

        $this->find(self::answer([self::idea($fields)]));
        self::assertResponseStatusCodeSame(503);
    }

    /**
     * @return iterable<string, array{array<string, mixed>}>
     */
    public static function invalidIdeas(): iterable
    {
        yield 'sans nom' => [['name' => ' ']];
        yield 'sans durée' => [['minutes' => 0]];
        yield 'sans étape' => [['steps' => []]];
        yield 'sans produit' => [['products' => []]];
        yield 'produit absent du stock' => [['products' => [['product' => 4, 'quantity' => 1, 'per_person' => true]]]];
        yield 'quantité négative' => [['products' => [['product' => 1, 'quantity' => -1, 'per_person' => true]]]];
        yield 'produit en double' => [['products' => [['product' => 1, 'quantity' => 1, 'per_person' => true], ['product' => 1, 'quantity' => 1, 'per_person' => true]]]];
    }

    public function testUnePanneNeDitRienDeLaCle(): void
    {
        foreach ([
            new JsonMockResponse(['error' => ['message' => 'invalid x-api-key']], ['http_code' => 401]),
            self::answer([], 'max_tokens'),
            new JsonMockResponse(['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => '{}']]]),
        ] as $answer) {
            $this->find($answer);
            self::assertResponseStatusCodeSame(503);
            self::assertJsonContains(['detail' => 'La recherche d’idées ne répond pas.']);
        }
    }

    /**
     * @param array<string, mixed> $fields
     */
    #[DataProvider('invalidRequests')]
    public function testUneDemandeInvalideNAppellePasClaude(array $fields): void
    {
        $this->find(static fn (): never => self::fail('Claude ne devait pas être appelé.'), $fields);

        self::assertResponseStatusCodeSame(422);
    }

    /**
     * @return iterable<string, array{array<string, mixed>}>
     */
    public static function invalidRequests(): iterable
    {
        yield 'rien en stock' => [['products' => []]];
        yield 'produit sans nom' => [['products' => [['name' => ' '] + self::STOCK[0]]]];
        yield 'produit épuisé' => [['products' => [['quantity' => 0] + self::STOCK[0]]]];
        yield 'trop de produits' => [['products' => array_fill(0, 201, self::STOCK[0])]];
        yield 'personne à table' => [['people' => 0]];
        yield 'repas à éviter sans nom' => [['avoid' => [5]]];
        yield 'trop de repas à éviter' => [['avoid' => array_fill(0, 31, 'Soupe')]];
    }

    public function testLesDemandesSontLimiteesParPersonne(): void
    {
        $client = self::createApiClient($this->user);
        for ($request = 0; $request < 30; ++$request) {
            $this->find(self::answer([]), client: $client);
            self::assertResponseStatusCodeSame(200);
        }
        $this->find(self::answer([]), client: $client);
        self::assertResponseStatusCodeSame(429);
    }

    /**
     * @param array<string, mixed> $fields
     */
    private function find(MockResponse|\Closure $answer, array $fields = [], ?Client $client = null): ResponseInterface
    {
        FakeClaude::$answer = $answer instanceof \Closure ? $answer : static fn (): MockResponse => $answer;

        return ($client ?? self::createApiClient($this->user))->request('POST', '/api/households/'.$this->household->getId()->toRfc4122().'/meal-ideas', [
            'json' => [...['products' => self::STOCK, 'people' => 2, 'wish' => 'any', 'avoid' => []], ...$fields],
        ]);
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return string ce que Claude a reçu, instructions exclues
     */
    private function sent(array $fields): string
    {
        $sent = '';
        $this->find(static function (string $method, string $url, array $options) use (&$sent): MockResponse {
            self::assertIsString($options['body']);
            $sent = $options['body'];

            return self::answer([]);
        }, $fields);
        self::assertResponseStatusCodeSame(200);
        self::assertStringNotContainsStringIgnoringCase('camille', $sent);
        self::assertStringNotContainsString('Tiroir', $sent);

        $body = json_decode($sent, true);
        self::assertIsArray($body);
        self::assertIsArray($body['messages']);
        self::assertIsArray($body['messages'][0]);
        self::assertIsString($body['messages'][0]['content']);

        return $body['messages'][0]['content'];
    }

    /**
     * @return list<mixed>
     */
    private static function names(ResponseInterface $response): array
    {
        self::assertResponseStatusCodeSame(200);
        $ideas = $response->toArray()['ideas'] ?? null;
        self::assertIsArray($ideas);

        return array_column($ideas, 'name');
    }

    /**
     * @param list<mixed> $ideas
     */
    private static function answer(array $ideas, string $stopReason = 'end_turn'): MockResponse
    {
        return new JsonMockResponse([
            'type' => 'message',
            'stop_reason' => $stopReason,
            'content' => [['type' => 'text', 'text' => json_encode(['ideas' => $ideas], \JSON_THROW_ON_ERROR)]],
        ]);
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function idea(array $fields = []): array
    {
        return [...[
            'name' => 'Soupe et tartines',
            'minutes' => 25,
            'products' => [['product' => 1, 'quantity' => 1, 'per_person' => true]],
            'extras' => [],
            'steps' => ['Réchauffer.', 'Servir.'],
        ], ...$fields];
    }
}
