<?php

declare(strict_types=1);

namespace App\Security;

/**
 * Jeton aléatoire remis une seule fois en clair ; la base n'en garde que l'empreinte.
 */
final readonly class OpaqueToken
{
    public const string PATTERN = '/\A[0-9a-f]{64}\z/';

    private function __construct(
        #[\SensitiveParameter]
        public string $value,
    ) {
    }

    public static function generate(): self
    {
        return new self(bin2hex(random_bytes(32)));
    }

    public static function hash(#[\SensitiveParameter] string $value): string
    {
        return hash('sha256', $value);
    }
}
