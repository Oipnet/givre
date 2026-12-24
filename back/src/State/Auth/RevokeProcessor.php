<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\TokenInput;
use App\Security\SessionManager;

/**
 * @implements ProcessorInterface<TokenInput, null>
 */
final readonly class RevokeProcessor implements ProcessorInterface
{
    public function __construct(private SessionManager $sessions)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $this->sessions->revoke($data->token);

        return null;
    }
}
