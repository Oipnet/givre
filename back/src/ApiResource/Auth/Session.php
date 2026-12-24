<?php

declare(strict_types=1);

namespace App\ApiResource\Auth;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use App\State\Auth\MagicLinkLoginProcessor;
use App\State\Auth\PasswordLoginProcessor;
use App\State\Auth\RefreshProcessor;
use App\State\Auth\RevokeProcessor;

/**
 * Jetons d'une session, gardés par le serveur Nuxt dans des cookies httpOnly.
 */
#[ApiResource(operations: [
    new Post(uriTemplate: '/auth/sessions/password', status: 200, input: PasswordCredentials::class, processor: PasswordLoginProcessor::class),
    new Post(uriTemplate: '/auth/sessions/magic-link', status: 200, input: TokenInput::class, processor: MagicLinkLoginProcessor::class),
    new Post(uriTemplate: '/auth/sessions/refresh', status: 200, input: TokenInput::class, processor: RefreshProcessor::class),
    new Post(uriTemplate: '/auth/sessions/revoke', status: 204, input: TokenInput::class, output: false, processor: RevokeProcessor::class),
])]
final readonly class Session
{
    /**
     * @param int $accessTokenLifetime  en secondes
     * @param int $refreshTokenLifetime en secondes
     */
    public function __construct(
        #[\SensitiveParameter]
        public string $accessToken,
        public int $accessTokenLifetime,
        #[\SensitiveParameter]
        public string $refreshToken,
        public int $refreshTokenLifetime,
    ) {
    }
}
