<?php

declare(strict_types=1);

namespace App\Tests;

use ApiPlatform\Test\ApiTestCase as BaseApiTestCase;
use ApiPlatform\Test\Client;
use App\Entity\User;
use App\Security\AccessTokenManager;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\CacheItemPoolInterface;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * Base des tests de l'API : le client parle JSON, comme le serveur Nuxt.
 */
abstract class ApiTestCase extends BaseApiTestCase
{
    protected static ?bool $alwaysBootKernel = true;

    protected function setUp(): void
    {
        // Les compteurs d'essais sont dans un cache, que la transaction de chaque test n'annule pas.
        self::service('cache.rate_limiter', CacheItemPoolInterface::class)->clear();
    }

    /**
     * @param User|null $user la personne connectée, ou personne
     */
    protected static function createApiClient(?User $user = null): Client
    {
        $headers = ['accept' => 'application/json'];
        if (null !== $user) {
            $headers['authorization'] = 'Bearer '.self::service(AccessTokenManager::class, AccessTokenManager::class)->issue($user);
        }

        return self::createClient([], ['headers' => $headers]);
    }

    protected static function createUser(string $email, string $firstName = 'Camille', ?string $password = null): User
    {
        $hash = null === $password ? null : self::service(PasswordHasherFactoryInterface::class, PasswordHasherFactoryInterface::class)
            ->getPasswordHasher(User::class)->hash($password);

        return self::save(new User($email, $firstName, $hash));
    }

    /**
     * @template T of object
     *
     * @param T $entity
     *
     * @return T
     */
    protected static function save(object $entity): object
    {
        $entityManager = self::service(EntityManagerInterface::class, EntityManagerInterface::class);
        $entityManager->persist($entity);
        $entityManager->flush();

        return $entity;
    }

    /**
     * @template T of object
     *
     * @param class-string<T> $type
     *
     * @return T
     */
    protected static function service(string $id, string $type): object
    {
        $service = self::getContainer()->get($id);
        self::assertInstanceOf($type, $service);

        return $service;
    }
}
