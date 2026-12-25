<?php

declare(strict_types=1);

namespace App\ApiResource\Auth;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use App\State\Auth\RegistrationStatusProvider;

/**
 * Dit si l'on peut créer un compte sans invitation.
 */
#[ApiResource(operations: [
    new Get(uriTemplate: '/auth/registration-status', provider: RegistrationStatusProvider::class),
])]
final readonly class RegistrationStatus
{
    public function __construct(public bool $open)
    {
    }
}
