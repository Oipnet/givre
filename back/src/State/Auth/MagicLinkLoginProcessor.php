<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\Session;
use App\ApiResource\Auth\TokenInput;
use App\Security\MagicLinkManager;
use App\Security\SessionManager;
use Symfony\Component\HttpKernel\Exception\UnauthorizedHttpException;

/**
 * @implements ProcessorInterface<TokenInput, Session>
 */
final readonly class MagicLinkLoginProcessor implements ProcessorInterface
{
    public function __construct(
        private MagicLinkManager $magicLinks,
        private SessionManager $sessions,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Session
    {
        $user = $this->magicLinks->consume($data->token)
            ?? throw new UnauthorizedHttpException('Bearer', 'Ce lien a expiré ou a déjà servi. Demandez-en un autre.');

        return $this->sessions->open($user);
    }
}
