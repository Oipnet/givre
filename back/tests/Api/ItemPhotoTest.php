<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Category;
use App\Entity\Household;
use App\Entity\Item;
use App\Entity\MemberRole;
use App\Entity\Photo;
use App\Entity\User;
use App\Tests\ApiTestCase;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Uid\Uuid;

final class ItemPhotoTest extends ApiTestCase
{
    /**
     * Une image JPEG de 1 × 1 pixel, réduite à ce que lit getimagesize().
     */
    private const string JPEG = "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xFF\xC0\x00\x0B\x08\x00\x01\x00\x01\x01\x01\x11\x00\xFF\xD9";

    private User $user;
    private string $path;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = self::createUser('camille@example.com');
        $household = new Household('Foyer');
        $household->addMember($this->user, MemberRole::Owner);
        $compartment = $household->addFreezer('Cuisine', ['Tiroir'])->getCompartments()[0];
        self::assertNotNull($compartment);
        self::save($household);
        $today = new \DateTimeImmutable('today');
        $item = self::save(new Item(Uuid::v7(), $compartment, 'Soupe', Category::Homemade, $today, $today, false, null, $this->user));
        $this->path = '/api/items/'.$item->getId()->toRfc4122();
    }

    public function testUnePhotoSAjouteSeRemplaceEtSeRetire(): void
    {
        self::assertNull($this->photoId());
        $this->request('GET');
        self::assertResponseStatusCodeSame(404);

        $this->request('POST', base64_encode(self::JPEG));
        self::assertResponseStatusCodeSame(204);
        $first = $this->photoId();
        self::assertNotNull($first);
        $this->request('GET');
        self::assertJsonContains(['content' => base64_encode(self::JPEG)]);

        $other = self::JPEG.'autre';
        $this->request('POST', base64_encode($other));
        self::assertNotSame($first, $this->photoId());
        $this->request('GET');
        self::assertJsonContains(['content' => base64_encode($other)]);
        self::assertSame(1, $this->countPhotos(), 'La photo remplacée ne reste pas en base.');

        $this->request('DELETE');
        self::assertResponseStatusCodeSame(204);
        self::assertNull($this->photoId());
        self::assertSame(0, $this->countPhotos());

        $this->request('DELETE');
        self::assertResponseStatusCodeSame(204);
    }

    #[DataProvider('invalidPhotos')]
    public function testUnFichierIncorrectEstRefuse(string $content, string $message): void
    {
        $this->request('POST', $content);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['violations' => [['propertyPath' => 'content', 'message' => $message]]]);
        self::assertNull($this->photoId());
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function invalidPhotos(): iterable
    {
        yield 'rien' => ['', 'Il manque la photo.'];
        yield 'pas du base64' => ['***', 'La photo doit être une image JPEG.'];
        yield 'une page HTML' => [base64_encode('<script>alert(1)</script>'), 'La photo doit être une image JPEG.'];
        yield 'une image GIF' => ['R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'La photo doit être une image JPEG.'];
        yield 'trop lourde' => [base64_encode(self::JPEG.str_repeat('0', 2_100_000)), 'Cette photo est trop lourde.'];
    }

    private function request(string $method, ?string $content = null): void
    {
        self::createApiClient($this->user)->request($method, $this->path.'/photo', null === $content ? [] : ['json' => ['content' => $content]]);
    }

    private function photoId(): mixed
    {
        return self::createApiClient($this->user)->request('GET', $this->path)->toArray()['photoId'];
    }

    private function countPhotos(): int
    {
        return self::service(EntityManagerInterface::class, EntityManagerInterface::class)->getRepository(Photo::class)->count();
    }
}
