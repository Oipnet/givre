<?php

declare(strict_types=1);

namespace App\Tests;

use Symfony\Component\HttpClient\Response\MockResponse;
use Symfony\Contracts\HttpClient\ResponseInterface;

/**
 * Répond à la place de tout serveur extérieur pendant les tests : aucune demande ne sort.
 * La réponse est statique, car le conteneur est recréé entre deux requêtes d'un même test.
 */
final class FakeClaude
{
    /**
     * @var (\Closure(string, string, array<string, mixed>): ResponseInterface)|null
     */
    public static ?\Closure $answer = null;

    /**
     * @param array<string, mixed> $options
     */
    public function __invoke(string $method, string $url, array $options): ResponseInterface
    {
        return null === self::$answer
            ? new MockResponse('', ['error' => 'Aucune réponse simulée pour '.$url])
            : (self::$answer)($method, $url, $options);
    }
}
