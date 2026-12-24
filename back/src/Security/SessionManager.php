<?php

declare(strict_types=1);

namespace App\Security;

use App\ApiResource\Auth\Session;
use App\Entity\RefreshToken;
use App\Entity\User;
use App\Repository\RefreshTokenRepository;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;

/**
 * Une session par appareil. Elle reste ouverte tant que l'appareil revient au moins une fois tous les six mois.
 *
 * Le jeton de renouvellement ne change pas à chaque usage : une réponse perdue (réseau coupé)
 * ou deux requêtes simultanées déconnecteraient sinon l'appareil. Il reste dans un cookie
 * illisible par la page.
 */
final readonly class SessionManager
{
    public const int LIFETIME = 180 * 24 * 3600;

    public function __construct(
        private EntityManagerInterface $entityManager,
        private RefreshTokenRepository $refreshTokens,
        private AccessTokenManager $accessTokens,
        private ClockInterface $clock,
    ) {
    }

    public function open(User $user): Session
    {
        $this->refreshTokens->deleteExpired($this->clock->now());

        $token = OpaqueToken::generate();
        $this->entityManager->persist(new RefreshToken($user, OpaqueToken::hash($token->value), $this->expiration()));
        $this->entityManager->flush();

        return $this->describe($user, $token->value);
    }

    /**
     * @return Session|null rien si le jeton est inconnu, révoqué ou expiré
     */
    public function refresh(#[\SensitiveParameter] string $token): ?Session
    {
        $refreshToken = $this->refreshTokens->findOneBy(['tokenHash' => OpaqueToken::hash($token)]);
        if (null === $refreshToken || $refreshToken->getExpiresAt() <= $this->clock->now()) {
            return null;
        }

        $refreshToken->extendUntil($this->expiration());
        $this->entityManager->flush();

        return $this->describe($refreshToken->getUser(), $token);
    }

    public function revoke(#[\SensitiveParameter] string $token): void
    {
        $this->refreshTokens->deleteByHash(OpaqueToken::hash($token));
    }

    private function expiration(): \DateTimeImmutable
    {
        return $this->clock->now()->modify(\sprintf('+%d seconds', self::LIFETIME));
    }

    private function describe(User $user, #[\SensitiveParameter] string $refreshToken): Session
    {
        return new Session($this->accessTokens->issue($user), AccessTokenManager::LIFETIME, $refreshToken, self::LIFETIME);
    }
}
