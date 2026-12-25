<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Household;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Security\AccessTokenManager;
use App\Tests\ApiTestCase;
use App\Tests\FakeClaude;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpClient\Response\JsonMockResponse;
use Symfony\Component\HttpClient\Response\MockResponse;

/**
 * Les réponses de Claude sont simulées : aucun test n'appelle l'API.
 */
final class DictationTest extends ApiTestCase
{
    private const string SENTENCE = '3 steaks hachés et un sac de haricots verts, tiroir du haut du garage, et j’ai pris 2 pizzas';

    private User $user;
    private Household $household;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = self::createUser('camille@example.com', 'Camille');
        $this->household = new Household('Chez Camille');
        $this->household->addMember($this->user, MemberRole::Owner);
        $this->household->addFreezer('Cuisine', ['Tiroir 1 (haut)', 'Tiroir 2 (bas)']);
        $this->household->addFreezer('Garage', ['Tiroir 1 (haut)']);
        self::save($this->household);
    }

    protected function tearDown(): void
    {
        FakeClaude::$answer = null;
        parent::tearDown();
    }

    public function testUnePhraseDevientDesProduitsAvecLeurEmplacement(): void
    {
        $this->dictate(self::answer([
            self::product(['name' => ' Steaks hachés ', 'quantity' => 3, 'weight' => 125, 'place' => 3]),
            self::product(['name' => 'Haricots verts', 'category' => 'vegetables', 'place' => 3]),
            self::product(['action' => 'exit', 'name' => 'Pizzas', 'quantity' => 2, 'category' => 'homemade']),
        ]));

        self::assertResponseStatusCodeSame(200);
        $garage = $this->household->getFreezers()[1]?->getCompartments()[0]?->getId()->toRfc4122();
        self::assertNotNull($garage);
        self::assertJsonEquals(['products' => [
            ['action' => 'entry', 'name' => 'Steaks hachés', 'quantity' => 3, 'weight' => 125, 'category' => 'meat', 'compartmentId' => $garage],
            ['action' => 'entry', 'name' => 'Haricots verts', 'quantity' => 1, 'weight' => null, 'category' => 'vegetables', 'compartmentId' => $garage],
            ['action' => 'exit', 'name' => 'Pizzas', 'quantity' => 2, 'weight' => null, 'category' => 'homemade', 'compartmentId' => null],
        ]]);
    }

    public function testClaudeNeRecoitQueLaPhraseEtLesEmplacements(): void
    {
        $sent = '';
        $this->dictate(static function (string $method, string $url, array $options) use (&$sent): MockResponse {
            self::assertSame('POST https://api.anthropic.com/v1/messages', $method.' '.$url);
            self::assertIsString($options['body']);
            $sent = $options['body'];

            return self::answer([]);
        });

        self::assertResponseStatusCodeSame(200);
        self::assertJsonEquals(['products' => []]);
        $body = json_decode($sent, true);
        self::assertIsArray($body);
        self::assertSame(
            [['role' => 'user', 'content' => "Emplacements :\n1. Cuisine, Tiroir 1 (haut)\n2. Cuisine, Tiroir 2 (bas)\n3. Garage, Tiroir 1 (haut)\n\nPhrase :\n".self::SENTENCE]],
            $body['messages'],
        );
        self::assertStringNotContainsStringIgnoringCase('camille', $sent);
    }

    #[DataProvider('unreadableAnswers')]
    public function testUneReponseInvalideEstRefusee(MockResponse $answer): void
    {
        $this->dictate($answer);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['detail' => 'Givre n’a pas compris cette phrase.']);
    }

    /**
     * @return iterable<string, array{MockResponse}>
     */
    public static function unreadableAnswers(): iterable
    {
        yield 'coupée' => [self::answer([self::product()], 'max_tokens')];
        yield 'refusée' => [new JsonMockResponse(['stop_reason' => 'refusal', 'content' => []])];
        yield 'sans texte' => [new JsonMockResponse(['stop_reason' => 'end_turn', 'content' => [['type' => 'thinking', 'thinking' => '']]])];
        yield 'pas du JSON' => [new JsonMockResponse(['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => 'Voici vos produits :']]])];
        yield 'sans nom' => [self::answer([self::product(['name' => ' '])])];
        yield 'quantité nulle' => [self::answer([self::product(['quantity' => 0])])];
        yield 'quantité en texte' => [self::answer([self::product(['quantity' => '3'])])];
        yield 'poids négatif' => [self::answer([self::product(['weight' => -1])])];
        yield 'catégorie inconnue' => [self::answer([self::product(['category' => 'cheese'])])];
        yield 'emplacement inconnu' => [self::answer([self::product(['place' => 4])])];
        yield 'correction' => [self::answer([self::product(['action' => 'correction'])])];
        yield 'un bon produit et un mauvais' => [self::answer([self::product(), 'steak'])];
    }

    public function testUnePanneNeDitRienDeLaCle(): void
    {
        $this->dictate(new JsonMockResponse(['error' => ['message' => 'invalid x-api-key']], ['http_code' => 401]));
        self::assertResponseStatusCodeSame(503);
        self::assertJsonContains(['detail' => 'L’analyse des phrases ne répond pas.']);

        $this->dictate(static fn (): MockResponse => new MockResponse('', ['error' => 'Délai dépassé.']));
        self::assertResponseStatusCodeSame(503);
    }

    public function testUnePhraseVideOuTropLongueNAppellePasClaude(): void
    {
        $never = static fn (): never => self::fail('Claude ne devait pas être appelé.');

        $this->dictate($never, '  ');
        self::assertResponseStatusCodeSame(422);
        $this->dictate($never, str_repeat('a', 1001));
        self::assertResponseStatusCodeSame(422);
    }

    public function testLesPhrasesSontLimiteesParPersonne(): void
    {
        $other = self::createUser('dominique@example.com', 'Dominique');
        $this->household->addMember($other, MemberRole::Member);
        self::save($this->household);

        $token = 'Bearer '.self::service(AccessTokenManager::class, AccessTokenManager::class)->issue($other);
        FakeClaude::$answer = static fn (): MockResponse => self::answer([]);
        $client = self::createApiClient($this->user);
        for ($sentence = 0; $sentence < 60; ++$sentence) {
            $client->request('POST', $this->path(), ['json' => ['text' => self::SENTENCE]]);
            self::assertResponseStatusCodeSame(200);
        }
        $client->request('POST', $this->path(), ['json' => ['text' => self::SENTENCE]]);
        self::assertResponseStatusCodeSame(429);

        $client->request('POST', $this->path(), ['json' => ['text' => self::SENTENCE], 'headers' => ['authorization' => $token]]);
        self::assertResponseStatusCodeSame(200);
    }

    private function dictate(MockResponse|\Closure $answer, string $text = self::SENTENCE): void
    {
        FakeClaude::$answer = $answer instanceof \Closure ? $answer : static fn (): MockResponse => $answer;
        self::createApiClient($this->user)->request('POST', $this->path(), ['json' => ['text' => $text]]);
    }

    private function path(): string
    {
        return '/api/households/'.$this->household->getId()->toRfc4122().'/dictations';
    }

    /**
     * Une réponse de l'API de Claude : la réflexion, puis le JSON demandé.
     *
     * @param list<mixed> $products
     */
    private static function answer(array $products, string $stopReason = 'end_turn'): MockResponse
    {
        return new JsonMockResponse([
            'type' => 'message',
            'stop_reason' => $stopReason,
            'content' => [
                ['type' => 'thinking', 'thinking' => '', 'signature' => 'abc'],
                ['type' => 'text', 'text' => json_encode(['products' => $products], \JSON_THROW_ON_ERROR)],
            ],
        ]);
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function product(array $fields = []): array
    {
        return [...['action' => 'entry', 'name' => 'Steaks hachés', 'quantity' => 1, 'weight' => null, 'category' => 'meat', 'place' => null], ...$fields];
    }
}
