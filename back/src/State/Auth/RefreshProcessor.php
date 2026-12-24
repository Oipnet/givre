<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\Session;
use App\ApiResource\Auth\TokenInput;
use App\Security\SessionManager;
use Symfony\Component\HttpKernel\Exception\UnauthorizedHttpException;

/**
 * @implements ProcessorInterface<TokenInput, Session>
 */
final readonly class RefreshProcessor implements ProcessorInterface
{
    public function __construct(private SessionManager $sessions)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Session
    {
        return $this->sessions->refresh($data->token)
            ?? throw new UnauthorizedHttpException('Bearer', 'Votre session est terminée. Reconnectez-vous.');
    }
}
