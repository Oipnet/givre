<?php

declare(strict_types=1);

namespace App\Tests\Api;

use ApiPlatform\Test\Client;
use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;

final class FreezerTest extends ApiTestCase
{
    private const array TWO_FREEZERS = [
        ['name' => 'Cuisine', 'compartments' => ['Tiroir 1 (haut)', 'Tiroir 2', 'Tiroir 3 (bas)']],
        ['name' => 'Garage', 'compartments' => ['Tiroir 1']],
    ];

    private Client $client;

    protected function setUp(): void
    {
        parent::setUp();
        $this->client = self::createApiClient(self::createUser('camille@example.com'));
    }

    public function testUnFoyerEstCreeAvecSesCongelateursDansLOrdre(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);

        self::assertSame([
            'Cuisine' => ['Tiroir 1 (haut)', 'Tiroir 2', 'Tiroir 3 (bas)'],
            'Garage' => ['Tiroir 1'],
        ], $this->names($household));
    }

    public function testUnCongelateurInvalideEmpecheLaCreationDuFoyer(): void
    {
        $response = $this->client->request('POST', '/api/households', ['json' => [
            'name' => 'La maison',
            'freezers' => [['name' => 'Cuisine', 'compartments' => ['Tiroir 1', ' ']], ['name' => 'Garage', 'compartments' => []]],
        ]]);

        self::assertResponseStatusCodeSame(422);
        $violations = $response->toArray(false)['violations'];
        self::assertIsArray($violations);
        self::assertSame(['freezers[0].compartments[1]', 'freezers[1].compartments'], array_column($violations, 'propertyPath'));
        self::assertSame([], $this->client->request('GET', '/api/households')->toArray());
    }

    public function testUnNouveauCongelateurSePlaceALaFin(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);

        $this->client->request('POST', '/api/households/'.$household.'/freezers', ['json' => ['name' => ' Cave ', 'compartments' => ['Étagère']]]);

        self::assertResponseStatusCodeSame(201);
        self::assertJsonContains(['name' => 'Cave', 'compartments' => [['name' => 'Étagère']]]);
        self::assertSame(['Cuisine', 'Garage', 'Cave'], array_keys($this->names($household)));
    }

    public function testUnCongelateurSansNomEstRefuse(): void
    {
        $household = $this->createHousehold([]);

        $this->client->request('POST', '/api/households/'.$household.'/freezers', ['json' => ['name' => ' ', 'compartments' => ['Tiroir 1']]]);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['violations' => [['propertyPath' => 'name', 'message' => 'Donnez un nom au congélateur.']]]);
    }

    public function testUnEmplacementQuiNEstPasUnTexteEstRefuse(): void
    {
        $this->client->request('POST', '/api/households', ['json' => [
            'name' => 'Maison',
            'freezers' => [['name' => 'Cuisine', 'compartments' => [5]]],
        ]]);

        self::assertResponseStatusCodeSame(422);
    }

    public function testUnNouvelEmplacementSePlaceALaFin(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);
        $garage = $this->freezers($household)[1]['id'];

        $this->client->request('POST', '/api/freezers/'.$garage.'/compartments', ['json' => ['name' => 'Tiroir 2']]);

        self::assertResponseStatusCodeSame(201);
        self::assertSame(['Tiroir 1', 'Tiroir 2'], $this->names($household)['Garage']);
    }

    public function testRenommerGardeLaPlace(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);
        $cuisine = $this->freezers($household)[0];

        $this->patch('/api/freezers/'.$cuisine['id'], ['name' => 'Cellier']);
        $this->patch('/api/compartments/'.$cuisine['compartments'][1]['id'], ['name' => 'Bac à glaçons']);

        self::assertSame([
            'Cellier' => ['Tiroir 1 (haut)', 'Bac à glaçons', 'Tiroir 3 (bas)'],
            'Garage' => ['Tiroir 1'],
        ], $this->names($household));
    }

    /**
     * @param list<string> $expected
     */
    #[DataProvider('moves')]
    public function testUnEmplacementChangeDePlace(int $from, int $to, array $expected): void
    {
        $household = $this->createHousehold([['name' => 'Cuisine', 'compartments' => ['A', 'B', 'C']]]);

        $this->patch('/api/compartments/'.$this->freezers($household)[0]['compartments'][$from]['id'], ['position' => $to]);

        self::assertSame($expected, $this->names($household)['Cuisine']);
    }

    /**
     * @return iterable<string, array{int, int, list<string>}>
     */
    public static function moves(): iterable
    {
        yield 'vers le bas' => [0, 1, ['B', 'A', 'C']];
        yield 'vers le haut' => [2, 0, ['C', 'A', 'B']];
        yield 'même place' => [1, 1, ['A', 'B', 'C']];
        yield 'au-delà de la fin' => [0, 9, ['B', 'C', 'A']];
        yield 'avant le début' => [1, -1, ['B', 'A', 'C']];
    }

    public function testLOrdreResteJusteApresUnRetrait(): void
    {
        $household = $this->createHousehold([['name' => 'Cuisine', 'compartments' => ['A', 'B', 'C', 'D']]]);
        $compartments = $this->freezers($household)[0]['compartments'];

        $this->client->request('DELETE', '/api/compartments/'.$compartments[0]['id']);
        self::assertResponseStatusCodeSame(204);
        $this->patch('/api/compartments/'.$compartments[1]['id'], ['position' => 1]);

        self::assertSame(['C', 'B', 'D'], $this->names($household)['Cuisine']);
    }

    public function testUnCongelateurChangeDePlace(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);

        $this->patch('/api/freezers/'.$this->freezers($household)[1]['id'], ['position' => 0]);

        self::assertSame(['Garage', 'Cuisine'], array_keys($this->names($household)));
    }

    public function testRetirerUnCongelateurRetireSesEmplacements(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);
        $cuisine = $this->freezers($household)[0];

        $this->client->request('DELETE', '/api/freezers/'.$cuisine['id']);

        self::assertResponseStatusCodeSame(204);
        self::assertSame(['Garage'], array_keys($this->names($household)));
        $this->client->request('GET', '/api/compartments/'.$cuisine['compartments'][0]['id']);
        self::assertResponseStatusCodeSame(404);
    }

    public function testLeDernierEmplacementNePeutPasEtreRetire(): void
    {
        $household = $this->createHousehold(self::TWO_FREEZERS);

        $this->client->request('DELETE', '/api/compartments/'.$this->freezers($household)[1]['compartments'][0]['id']);

        self::assertResponseStatusCodeSame(409);
        self::assertJsonContains(['detail' => 'C\'est le dernier emplacement de ce congélateur. Retirez plutôt le congélateur.']);
        self::assertSame(['Tiroir 1'], $this->names($household)['Garage']);
    }

    /**
     * @param list<array{name: string, compartments: list<string>}> $freezers
     */
    private function createHousehold(array $freezers): string
    {
        $id = $this->client->request('POST', '/api/households', ['json' => ['name' => 'La maison', 'freezers' => $freezers]])->toArray()['id'];
        self::assertIsString($id);

        return $id;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function patch(string $path, array $body): void
    {
        $this->client->request('PATCH', $path, ['json' => $body, 'headers' => ['content-type' => 'application/merge-patch+json']]);
        self::assertResponseStatusCodeSame(200);
    }

    /**
     * @return list<array{id: string, name: string, compartments: list<array{id: string, name: string}>}>
     */
    private function freezers(string $household): array
    {
        /** @var list<array{id: string, name: string, compartments: list<array{id: string, name: string}>}> $freezers */
        $freezers = $this->client->request('GET', '/api/households/'.$household.'/freezers')->toArray();

        return $freezers;
    }

    /**
     * @return array<string, list<string>> noms des emplacements, par congélateur
     */
    private function names(string $household): array
    {
        return array_map(
            static fn (array $compartments): array => array_column($compartments, 'name'),
            array_column($this->freezers($household), 'compartments', 'name'),
        );
    }
}
