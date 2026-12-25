<?php

declare(strict_types=1);

namespace App\Tests\Api;

use ApiPlatform\Metadata\CollectionOperationInterface;
use ApiPlatform\Metadata\HttpOperation;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\NotExposed;
use ApiPlatform\Metadata\Resource\Factory\ResourceMetadataCollectionFactoryInterface;
use ApiPlatform\Metadata\Resource\Factory\ResourceNameCollectionFactoryInterface;
use App\Entity\Category;
use App\Entity\Compartment;
use App\Entity\Freezer;
use App\Entity\Household;
use App\Entity\Invitation;
use App\Entity\Item;
use App\Entity\Member;
use App\Entity\MemberRole;
use App\Entity\Movement;
use App\Entity\MovementType;
use App\Entity\Photo;
use App\Entity\Reminder;
use App\Entity\User;
use App\Security\OpaqueToken;
use App\Tests\ApiTestCase;
use Symfony\Component\Uid\Uuid;

/**
 * Parcourt toutes les opérations de l'API et vérifie qu'une personne d'un autre foyer n'atteint rien.
 *
 * Une nouvelle ressource est vérifiée d'office. Le test échoue tant qu'il manque :
 * - un exemple de cette ressource dans createHouseholdData() ;
 * - pour une création hors d'un foyer donné dans l'adresse, un corps de requête dans creations().
 */
final class HouseholdIsolationTest extends ApiTestCase
{
    /**
     * Opérations qui ne portent sur les données d'aucun foyer existant,
     * ou qui en montrent le nom à qui présente le jeton d'une invitation (InvitationTest).
     */
    private const array WITHOUT_HOUSEHOLD_DATA = [
        'GET /health',
        'GET /me',
        'GET /push',
        'POST /push/subscribe',
        'POST /push/unsubscribe',
        'GET /auth/registration-status',
        'POST /auth/registrations',
        'POST /auth/magic-links',
        'POST /auth/sessions/password',
        'POST /auth/sessions/magic-link',
        'POST /auth/sessions/refresh',
        'POST /auth/sessions/revoke',
        'POST /households',
        'POST /invitations/preview',
    ];

    private User $insider;
    private User $outsider;

    /**
     * @var array<class-string, string> identifiant, par ressource, d'une donnée du foyer à protéger
     */
    private array $foreignIds;

    protected function setUp(): void
    {
        parent::setUp();
        $this->insider = self::createUser('dedans@example.com', 'Dedans');
        $this->outsider = self::createUser('dehors@example.com', 'Dehors');
        $this->foreignIds = $this->createHouseholdData($this->insider);
        $this->createHouseholdData($this->outsider);
    }

    /**
     * @return array<class-string, string>
     */
    private function createHouseholdData(User $owner): array
    {
        $household = new Household('Foyer de '.$owner->getFirstName());
        $member = $household->addMember($owner, MemberRole::Owner);
        $freezer = $household->addFreezer('Cuisine', ['Tiroir 1 (haut)', 'Tiroir 2 (bas)']);
        $compartment = $freezer->getCompartments()[0];
        self::assertNotNull($compartment);
        self::save($household);
        $invitation = self::save(new Invitation($household, $owner, OpaqueToken::hash($household->getId()->toRfc4122()), new \DateTimeImmutable('+1 day')));
        $today = new \DateTimeImmutable('today');
        $item = new Item(Uuid::v7(), $compartment, 'Steaks hachés', Category::Meat, $today, $today, false, null, $owner);
        $item->setPhoto(new Photo('photo'));
        self::save($item);
        $movement = self::save(new Movement(Uuid::v7(), $item, MovementType::Entry, 3, $today, Uuid::v4(), $owner));

        return [
            Household::class => $household->getId()->toRfc4122(),
            Freezer::class => $freezer->getId()->toRfc4122(),
            Compartment::class => $compartment->getId()->toRfc4122(),
            Invitation::class => $invitation->getId()->toRfc4122(),
            Member::class => $member->getId()->toRfc4122(),
            Reminder::class => $member->getReminders()[0]?->getId()->toRfc4122() ?? '',
            Item::class => $item->getId()->toRfc4122(),
            Movement::class => $movement->getId()->toRfc4122(),
        ];
    }

    /**
     * Corps des créations qui désignent un foyer, ou une donnée d'un foyer, par une relation.
     *
     * @param array<class-string, string> $ids identifiants à viser
     *
     * @return array<string, array<string, mixed>> par opération, par exemple 'POST /items'
     */
    private function creations(array $ids): array
    {
        return [
            // L'identifiant d'une invitation, visible dans la liste, ne fait pas entrer dans le foyer.
            'POST /invitations/accept' => ['token' => $ids[Invitation::class]],
            'POST /items' => [
                'id' => Uuid::v7()->toRfc4122(),
                'compartment' => '/api/compartments/'.$ids[Compartment::class],
                'name' => 'Steaks hachés',
                'category' => 'meat',
                'frozenOn' => '2026-12-24',
                'bestBefore' => '2027-03-24',
            ],
            'POST /movements' => [
                'id' => Uuid::v7()->toRfc4122(),
                'item' => '/api/items/'.$ids[Item::class],
                'type' => 'exit',
                'quantity' => -1,
                'occurredAt' => '2026-12-24T18:30:00+01:00',
                'device' => Uuid::v4()->toRfc4122(),
            ],
        ];
    }

    public function testUneDonneeDUnAutreFoyerRepondCommeUneDonneeInexistante(): void
    {
        $checked = 0;
        foreach ($this->operations() as $name => $operation) {
            $variables = $operation->getUriVariables() ?? [];
            if ([] === $variables) {
                continue;
            }

            $foreign = $this->send($this->outsider, $operation, $this->path($name, $operation, $this->foreignIds));
            $unknown = $this->send($this->outsider, $operation, $this->path($name, $operation, null));

            self::assertSame($unknown, $foreign, $name.' distingue une donnée d\'un autre foyer d\'une donnée inexistante.');
            self::assertContains($foreign, [[404, 'Not Found'], [200, []]], $name.' laisse passer une personne d\'un autre foyer.');

            if ('GET' === $operation->getMethod()) {
                $allowed = $this->send($this->insider, $operation, $this->path($name, $operation, $this->foreignIds));
                self::assertSame(200, $allowed[0], $name.' devrait répondre à un membre du foyer.');
                self::assertNotSame([], $allowed[1], $name.' devrait rendre des données à un membre du foyer.');
            }
            ++$checked;
        }

        self::assertGreaterThan(0, $checked);
    }

    public function testUneListeNeContientRienDUnAutreFoyer(): void
    {
        $checked = 0;
        foreach ($this->operations() as $name => $operation) {
            if ([] !== ($operation->getUriVariables() ?? []) || !$operation instanceof CollectionOperationInterface) {
                continue;
            }

            $id = $this->foreignId($name, $operation->getClass());
            $path = $this->path($name, $operation, $this->foreignIds);
            self::assertStringContainsString($id, (string) json_encode($this->send($this->insider, $operation, $path)), $name.' devrait lister les données d\'un membre du foyer.');
            self::assertStringNotContainsString($id, (string) json_encode($this->send($this->outsider, $operation, $path)), $name.' liste les données d\'un autre foyer.');
            ++$checked;
        }

        self::assertGreaterThan(0, $checked);
    }

    public function testRienNePeutEtreCreeDansUnAutreFoyer(): void
    {
        $unknownIds = array_map(static fn (): string => Uuid::v7()->toRfc4122(), $this->foreignIds);
        $expected = [];
        foreach ($this->operations() as $name => $operation) {
            if ([] !== ($operation->getUriVariables() ?? []) || $operation instanceof CollectionOperationInterface) {
                continue;
            }

            $expected[] = $name;
            $body = $this->creations($this->foreignIds)[$name] ?? null;
            self::assertNotNull($body, $name.' n\'est pas couverte : ajouter un corps de requête dans creations().');

            $path = $this->path($name, $operation, null);
            $foreign = $this->send($this->outsider, $operation, $path, $body);
            $unknown = $this->send($this->outsider, $operation, $path, $this->creations($unknownIds)[$name]);
            self::assertSame($unknown[0], $foreign[0], $name.' distingue un autre foyer d\'un foyer inexistant.');
            self::assertGreaterThanOrEqual(400, $foreign[0], $name.' écrit dans un autre foyer.');
            self::assertLessThan(500, $foreign[0]);
        }

        self::assertSame($expected, array_keys($this->creations($this->foreignIds)), 'creations() décrit une opération qui n\'existe pas.');
    }

    public function testUneModificationRefuseeNeChangeRien(): void
    {
        $path = '/api/households/'.$this->foreignIds[Household::class];
        self::createApiClient($this->outsider)->request('PATCH', $path, [
            'json' => ['name' => 'Pris'],
            'headers' => ['content-type' => 'application/merge-patch+json'],
        ]);
        self::assertResponseStatusCodeSame(404);

        self::createApiClient($this->insider)->request('GET', $path);
        self::assertJsonContains(['name' => 'Foyer de Dedans']);
    }

    public function testToutesLesOperationsExigentUneConnexion(): void
    {
        foreach ($this->operations() as $name => $operation) {
            self::assertSame(401, $this->send(null, $operation, $this->path($name, $operation, null))[0], $name.' est ouverte sans connexion.');
        }
    }

    /**
     * @return iterable<string, HttpOperation>
     */
    private function operations(): iterable
    {
        $names = self::service(ResourceNameCollectionFactoryInterface::class, ResourceNameCollectionFactoryInterface::class);
        $metadata = self::service(ResourceMetadataCollectionFactoryInterface::class, ResourceMetadataCollectionFactoryInterface::class);

        $found = [];
        foreach ($names->create() as $class) {
            if (!str_starts_with($class, 'App\\')) {
                continue;
            }
            foreach ($metadata->create($class) as $resource) {
                foreach ($resource->getOperations() ?? [] as $operation) {
                    if ($operation instanceof NotExposed) {
                        continue;
                    }
                    $found[$operation->getMethod().' '.str_replace('{._format}', '', (string) $operation->getUriTemplate())] = $operation;
                }
            }
        }

        self::assertSame([], array_diff(self::WITHOUT_HOUSEHOLD_DATA, array_keys($found)), 'WITHOUT_HOUSEHOLD_DATA cite une opération qui n\'existe pas.');

        return array_diff_key($found, array_flip(self::WITHOUT_HOUSEHOLD_DATA));
    }

    /**
     * @param array<class-string, string>|null $ids identifiants à viser, ou rien pour des identifiants inexistants
     */
    private function path(string $name, HttpOperation $operation, ?array $ids): string
    {
        $path = '/api'.str_replace('{._format}', '', (string) $operation->getUriTemplate());
        foreach ($operation->getUriVariables() ?? [] as $variable => $link) {
            self::assertInstanceOf(Link::class, $link);
            $id = null === $ids ? Uuid::v7()->toRfc4122() : $this->foreignId($name, $link->getFromClass());
            $path = str_replace('{'.$variable.'}', $id, $path);
        }

        return $path;
    }

    private function foreignId(string $name, ?string $class): string
    {
        return $this->foreignIds[$class ?? '']
            ?? self::fail(\sprintf('%s n\'est pas couverte : ajouter un exemple de %s dans createHouseholdData().', $name, $class));
    }

    /**
     * @param array<string, mixed> $body
     *
     * @return array{int, mixed} le statut, puis le titre de l'erreur ou le contenu
     */
    private function send(?User $user, HttpOperation $operation, string $path, array $body = []): array
    {
        $method = $operation->getMethod();
        $options = match ($method) {
            'GET', 'DELETE' => [],
            'PATCH' => ['body' => (string) json_encode((object) $body), 'headers' => ['content-type' => 'application/merge-patch+json']],
            default => ['body' => (string) json_encode((object) $body), 'headers' => ['content-type' => 'application/json']],
        };
        $response = self::createApiClient($user)->request($method, $path, $options);
        $status = $response->getStatusCode();
        $content = '' === $response->getContent(false) ? null : $response->toArray(false);

        return [$status, $status >= 400 ? $content['detail'] ?? null : $content];
    }
}
