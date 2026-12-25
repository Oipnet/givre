<?php

declare(strict_types=1);

namespace App\Notification;

/**
 * Ce que montre une notification, et la page qu'elle ouvre.
 */
final readonly class PushMessage
{
    /**
     * @param string $path adresse dans l'appli, qui commence par « / »
     */
    public function __construct(
        public string $title,
        public string $body,
        public string $path,
    ) {
    }
}
