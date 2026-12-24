<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use App\State\MeProvider;

/**
 * Le compte connecté.
 */
#[ApiResource(shortName: 'Me', operations: [new Get(uriTemplate: '/me', provider: MeProvider::class)])]
final readonly class Me
{
    public function __construct(
        public string $id,
        public string $email,
        public string $firstName,
    ) {
    }
}
