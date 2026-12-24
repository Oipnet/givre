<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\MagicLinkRequest;
use App\Security\AuthenticationThrottler;
use App\Security\EmailNormalizer;
use App\Security\MagicLinkManager;

/**
 * @implements ProcessorInterface<MagicLinkRequest, null>
 */
final readonly class MagicLinkRequestProcessor implements ProcessorInterface
{
    public function __construct(
        private AuthenticationThrottler $throttler,
        private MagicLinkManager $magicLinks,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $email = EmailNormalizer::normalize($data->email);
        $this->throttler->countEmail($email);
        $this->magicLinks->sendLoginLink($email, $data->invitation);

        return null;
    }
}
