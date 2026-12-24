<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\ApiResource\Health;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception as DbalException;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;

/**
 * @implements ProviderInterface<Health>
 */
final readonly class HealthProvider implements ProviderInterface
{
    public function __construct(private Connection $connection)
    {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): Health
    {
        try {
            $this->connection->executeQuery('SELECT 1');
        } catch (DbalException $exception) {
            throw new ServiceUnavailableHttpException(message: 'La base de données ne répond pas.', previous: $exception);
        }

        return new Health();
    }
}
