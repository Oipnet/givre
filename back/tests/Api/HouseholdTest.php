<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Tests\ApiTestCase;

final class HouseholdTest extends ApiTestCase
{
    public function testLaPersonneQuiCreeUnFoyerEnDevientProprietaire(): void
    {
        $client = self::createApiClient(self::createUser('camille@example.com', 'Camille'));

        $household = $client->request('POST', '/api/households', ['json' => ['name' => 'La maison']])->toArray();
        self::assertResponseStatusCodeSame(201);
        self::assertSame(['id', 'name'], array_keys($household));
        self::assertIsString($household['id']);

        $members = $client->request('GET', '/api/households/'.$household['id'].'/members')->toArray();
        self::assertCount(1, $members);
        self::assertJsonContains([['firstName' => 'Camille', 'role' => 'owner']]);
        self::assertStringNotContainsString('camille@example.com', (string) json_encode($members));
    }

    public function testUnFoyerPeutEtreRenomme(): void
    {
        $client = self::createApiClient(self::createUser('camille@example.com'));
        $id = $client->request('POST', '/api/households', ['json' => ['name' => 'La maison']])->toArray()['id'];
        self::assertIsString($id);

        $client->request('PATCH', '/api/households/'.$id, ['json' => ['name' => 'Chez nous'], 'headers' => ['content-type' => 'application/merge-patch+json']]);

        self::assertResponseStatusCodeSame(200);
        self::assertJsonContains(['id' => $id, 'name' => 'Chez nous']);
    }

    public function testUnFoyerSansNomEstRefuse(): void
    {
        self::createApiClient(self::createUser('camille@example.com'))->request('POST', '/api/households', ['json' => ['name' => ' ']]);

        self::assertResponseStatusCodeSame(422);
    }
}
