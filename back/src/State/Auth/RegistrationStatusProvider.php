<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\ApiResource\Auth\RegistrationStatus;
use App\Security\RegistrationPolicy;

/**
 * @implements ProviderInterface<RegistrationStatus>
 */
final readonly class RegistrationStatusProvider implements ProviderInterface
{
    public function __construct(private RegistrationPolicy $policy)
    {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): RegistrationStatus
    {
        return new RegistrationStatus($this->policy->isOpen);
    }
}
