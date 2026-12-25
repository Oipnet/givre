<?php

declare(strict_types=1);

namespace App\Validator;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Une date que PostgreSQL sait garder et que Doctrine sait relire. Hors de ces bornes, un appareil mal réglé rendrait
 * toute la file, ou toute la liste du foyer, illisible. Une horloge remise à zéro (1970) reste acceptée.
 */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
final class PlausibleDate extends Assert\Compound
{
    public const string MIN = '1900-01-01';
    public const string MAX = '2200-01-01';

    protected function getConstraints(array $options): array
    {
        return [new Assert\Range(notInRangeMessage: 'Cette date n’est pas possible.', min: self::MIN, max: self::MAX)];
    }

    public static function accepts(\DateTimeImmutable $date): bool
    {
        return $date >= new \DateTimeImmutable(self::MIN) && $date <= new \DateTimeImmutable(self::MAX);
    }
}
