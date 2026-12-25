<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Household;
use App\Entity\MemberRole;
use App\Entity\Photo;
use App\Entity\User;
use App\Tests\ApiTestCase;
use App\Tests\FakeClaude;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpClient\Response\JsonMockResponse;
use Symfony\Component\HttpClient\Response\MockResponse;

/**
 * Les réponses de Claude sont simulées : aucun test n'appelle l'API.
 */
final class PhotoReadingTest extends ApiTestCase
{
    /**
     * Une image JPEG de 1 × 1 pixel, réduite à ce que lit getimagesize().
     */
    private const string JPEG = "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xC0\x00\x0B\x08\x00\x01\x00\x01\x01\x01\x11\x00\xFF\xD9";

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

    public function testUnePhotoDevientDesProduitsEtNEstPasGardee(): void
    {
        $this->read(self::answer([
            self::product(['name' => ' Steaks hachés ', 'quantity' => 2, 'weight' => 500]),
            self::product(['name' => null, 'description' => 'Sachet blanc, sans étiquette', 'category' => 'other']),
            self::product(['name' => 'Lait', 'description' => 'Brique', 'category' => 'other', 'freezable' => false]),
        ]));

        self::assertResponseStatusCodeSame(200);
        self::assertJsonEquals(['products' => [
            ['name' => 'Steaks hachés', 'description' => 'Barquette', 'quantity' => 2, 'weight' => 500, 'category' => 'meat', 'freezable' => true],
            ['name' => null, 'description' => 'Sachet blanc, sans étiquette', 'quantity' => 1, 'weight' => null, 'category' => 'other', 'freezable' => true],
            ['name' => 'Lait', 'description' => 'Brique', 'quantity' => 1, 'weight' => null, 'category' => 'other', 'freezable' => false],
        ]]);
        self::assertSame(0, self::service(EntityManagerInterface::class, EntityManagerInterface::class)->getRepository(Photo::class)->count());
    }

    public function testClaudeNeRecoitQueLaPhoto(): void
    {
        $sent = '';
        $this->read(static function (string $method, string $url, array $options) use (&$sent): MockResponse {
            self::assertSame('POST https://api.anthropic.com/v1/messages', $method.' '.$url);
            self::assertIsString($options['body']);
            $sent = $options['body'];

            return self::answer([]);
        });

        self::assertResponseStatusCodeSame(200);
        self::assertJsonEquals(['products' => []]);
        $body = json_decode($sent, true);
        self::assertIsArray($body);
        self::assertSame([['role' => 'user', 'content' => [
            ['type' => 'image', 'source' => ['type' => 'base64', 'media_type' => 'image/jpeg', 'data' => base64_encode(self::JPEG)]],
            ['type' => 'text', 'text' => 'Quels produits vois-tu ?'],
        ]]], $body['messages']);
        self::assertStringNotContainsStringIgnoringCase('camille', $sent);
        self::assertStringNotContainsString('Cuisine', $sent);
    }

    public function testUneValeurHorsLimitesEstCorrigee(): void
    {
        $this->read(self::answer([
            self::product(['quantity' => 0, 'weight' => -1, 'category' => 'cheese']),
            self::product(['quantity' => 400, 'weight' => 200_000]),
            self::product(['name' => ' ', 'description' => '']),
            'steak',
        ]));

        self::assertResponseStatusCodeSame(200);
        self::assertJsonEquals(['products' => [
            ['name' => 'Steaks hachés', 'description' => 'Barquette', 'quantity' => 1, 'weight' => null, 'category' => 'other', 'freezable' => true],
            ['name' => 'Steaks hachés', 'description' => 'Barquette', 'quantity' => 99, 'weight' => null, 'category' => 'meat', 'freezable' => true],
        ]]);
    }

    #[DataProvider('unreadableAnswers')]
    public function testUneReponseInutilisableEstRefusee(MockResponse $answer): void
    {
        $this->read($answer);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['detail' => 'Givre ne reconnaît rien sur cette photo.']);
    }

    /**
     * @return iterable<string, array{MockResponse}>
     */
    public static function unreadableAnswers(): iterable
    {
        yield 'coupée' => [self::answer([self::product()], 'max_tokens')];
        yield 'refusée' => [new JsonMockResponse(['stop_reason' => 'refusal', 'content' => []])];
        yield 'sans liste' => [new JsonMockResponse(['stop_reason' => 'end_turn', 'content' => [['type' => 'text', 'text' => '{}']]])];
    }

    public function testUnePanneNeDitRienDeLaCle(): void
    {
        $this->read(new JsonMockResponse(['error' => ['message' => 'invalid x-api-key']], ['http_code' => 401]));

        self::assertResponseStatusCodeSame(503);
        self::assertJsonContains(['detail' => 'La lecture des photos ne répond pas.']);
    }

    #[DataProvider('unusablePhotos')]
    public function testUneImageInutilisableNAppellePasClaude(string $content): void
    {
        $this->read(static fn (): never => self::fail('Claude ne devait pas être appelé.'), $content);

        self::assertResponseStatusCodeSame(422);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function unusablePhotos(): iterable
    {
        yield 'absente' => [''];
        yield 'pas une image' => [base64_encode('Bonjour')];
        yield 'trop lourde' => [base64_encode(self::JPEG.str_repeat('a', 2_100_000))];
    }

    public function testLesPhotosSontLimiteesParPersonne(): void
    {
        // Le compteur est en mémoire pendant les tests : il ne survit pas à un nouveau client.
        FakeClaude::$answer = static fn (): MockResponse => self::answer([]);
        $client = self::createApiClient($this->user);
        for ($photo = 0; $photo < 30; ++$photo) {
            $client->request('POST', $this->path(), ['json' => ['content' => base64_encode(self::JPEG)]]);
            self::assertResponseStatusCodeSame(200);
        }

        $client->request('POST', $this->path(), ['json' => ['content' => base64_encode(self::JPEG)]]);
        self::assertResponseStatusCodeSame(429);
    }

    private function read(MockResponse|\Closure $answer, ?string $content = null): void
    {
        FakeClaude::$answer = $answer instanceof \Closure ? $answer : static fn (): MockResponse => $answer;
        self::createApiClient($this->user)->request('POST', $this->path(), ['json' => ['content' => $content ?? base64_encode(self::JPEG)]]);
    }

    private function path(): string
    {
        return '/api/households/'.$this->household->getId()->toRfc4122().'/photo-readings';
    }

    /**
     * @param list<mixed> $products
     */
    private static function answer(array $products, string $stopReason = 'end_turn'): MockResponse
    {
        return new JsonMockResponse([
            'type' => 'message',
            'stop_reason' => $stopReason,
            'content' => [['type' => 'text', 'text' => json_encode(['products' => $products], \JSON_THROW_ON_ERROR)]],
        ]);
    }

    /**
     * @param array<string, mixed> $fields
     *
     * @return array<string, mixed>
     */
    private static function product(array $fields = []): array
    {
        return [...['name' => 'Steaks hachés', 'description' => 'Barquette', 'quantity' => 1, 'weight' => null, 'category' => 'meat', 'freezable' => true], ...$fields];
    }
}
