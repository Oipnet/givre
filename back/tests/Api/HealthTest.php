<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Tests\ApiTestCase;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception\ConnectionException;

final class HealthTest extends ApiTestCase
{
    public function testLeServiceRepondQuandLaBaseEstDisponible(): void
    {
        self::createApiClient()->request('GET', '/api/health');

        self::assertResponseIsSuccessful();
        self::assertJsonEquals(['status' => 'ok']);
    }

    public function testLeServiceEstIndisponibleQuandLaBaseNeRepondPas(): void
    {
        $client = self::createApiClient();
        $connection = self::createStub(Connection::class);
        $connection->method('executeQuery')->willThrowException(self::createStub(ConnectionException::class));
        self::getContainer()->set('doctrine.dbal.default_connection', $connection);

        $client->request('GET', '/api/health');

        self::assertResponseStatusCodeSame(503);
    }
}
