<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use App\State\HealthProvider;

/**
 * État du service, lu par Docker et par la page d'accueil du front.
 */
#[ApiResource(
    shortName: 'Health',
    operations: [new Get(uriTemplate: '/health', provider: HealthProvider::class)],
)]
final readonly class Health
{
    public function __construct(
        public string $status = 'ok',
    ) {
    }
}
