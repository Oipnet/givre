<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Tests\ApiTestCase;

final class AccessControlTest extends ApiTestCase
{
    public function testUneRouteNonDeclareePubliqueExigeUneConnexion(): void
    {
        self::createApiClient()->request('GET', '/api');

        self::assertResponseStatusCodeSame(401);
    }

    public function testUnRefusResteLisibleSansFormatDemande(): void
    {
        self::createApiClient()->request('GET', '/api', ['headers' => ['accept' => '*/*']]);

        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('content-type', 'application/problem+json');
    }
}
