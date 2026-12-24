<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

/**
 * Freine les essais de mots de passe et les envois d'emails en série.
 * Les compteurs avancent de la même façon que l'adresse ait un compte ou non.
 */
final readonly class AuthenticationThrottler
{
    public function __construct(
        private RequestStack $requestStack,
        #[Target('auth_client')]
        private RateLimiterFactoryInterface $clientLimiter,
        #[Target('auth_password')]
        private RateLimiterFactoryInterface $passwordLimiter,
        #[Target('auth_email')]
        private RateLimiterFactoryInterface $emailLimiter,
    ) {
    }

    public function countPasswordAttempt(string $email): void
    {
        $this->consume($this->clientLimiter, $this->clientIp());
        $this->consume($this->passwordLimiter, $email.'|'.$this->clientIp());
    }

    public function countEmail(string $email): void
    {
        $this->consume($this->clientLimiter, $this->clientIp());
        $this->consume($this->emailLimiter, $email);
    }

    private function consume(RateLimiterFactoryInterface $limiter, string $key): void
    {
        $limit = $limiter->create($key)->consume();
        if (!$limit->isAccepted()) {
            throw new TooManyRequestsHttpException(max(1, $limit->getRetryAfter()->getTimestamp() - time()), 'Trop de tentatives. Réessayez dans quelques minutes.');
        }
    }

    private function clientIp(): string
    {
        return $this->requestStack->getCurrentRequest()?->getClientIp() ?? '';
    }
}
