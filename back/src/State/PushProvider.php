<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\ApiResource\Push;
use App\Notification\VapidKeys;

/**
 * @implements ProviderInterface<Push>
 */
final readonly class PushProvider implements ProviderInterface
{
    public function __construct(private VapidKeys $keys)
    {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): Push
    {
        return new Push($this->keys->exist() ? $this->keys->publicKey : null);
    }
}
