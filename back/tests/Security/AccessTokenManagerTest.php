<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\User;
use App\Security\AccessTokenManager;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Clock\MockClock;
use Symfony\Component\Security\Core\Exception\BadCredentialsException;

final class AccessTokenManagerTest extends TestCase
{
    private const string SECRET = 'un-secret-de-test-de-32-octets-au-moins';

    public function testUnJetonDonneLIdentifiantDuCompteEtRienDePersonnel(): void
    {
        $user = new User('camille@example.com', 'Camille');
        $manager = new AccessTokenManager(self::SECRET, new MockClock());
        $token = $manager->issue($user);

        self::assertSame($user->getUserIdentifier(), $manager->getUserBadgeFrom($token)->getUserIdentifier());
        $payload = base64_decode(explode('.', $token)[1], true);
        self::assertIsString($payload);
        self::assertStringNotContainsString('amille', $payload);
    }

    public function testUnJetonExpireEstRefuse(): void
    {
        $clock = new MockClock();
        $manager = new AccessTokenManager(self::SECRET, $clock);
        $token = $manager->issue(new User('camille@example.com', 'Camille'));
        $clock->sleep(AccessTokenManager::LIFETIME + 1);

        $this->expectException(BadCredentialsException::class);
        $manager->getUserBadgeFrom($token);
    }

    public function testUnJetonSigneAvecUnAutreSecretEstRefuse(): void
    {
        $token = new AccessTokenManager('un-autre-secret-de-32-octets-au-moins!!', new MockClock())->issue(new User('camille@example.com', 'Camille'));

        $this->expectException(BadCredentialsException::class);
        new AccessTokenManager(self::SECRET, new MockClock())->getUserBadgeFrom($token);
    }

    public function testUnTexteQuelconqueEstRefuse(): void
    {
        $this->expectException(BadCredentialsException::class);
        new AccessTokenManager(self::SECRET, new MockClock())->getUserBadgeFrom('pas-un-jeton');
    }
}
