<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * L'appareil qui ne veut plus de notifications.
 */
final class OldPushSubscription
{
    #[Assert\NotBlank(message: 'L\'adresse d\'envoi manque.')]
    public string $endpoint = '';
}
