<?php

declare(strict_types=1);

namespace App\Tests;

use ApiPlatform\Test\ApiTestCase as BaseApiTestCase;
use ApiPlatform\Test\Client;

/**
 * Base des tests de l'API : le client parle JSON, comme le serveur Nuxt.
 */
abstract class ApiTestCase extends BaseApiTestCase
{
    protected static ?bool $alwaysBootKernel = true;

    protected static function createApiClient(): Client
    {
        return self::createClient([], ['headers' => ['accept' => 'application/json']]);
    }
}
