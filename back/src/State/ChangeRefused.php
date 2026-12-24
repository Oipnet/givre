<?php

declare(strict_types=1);

namespace App\State;

/**
 * Un changement d'un appareil ne peut pas être enregistré, et ne pourra pas l'être plus tard.
 * Son message est montré à la personne.
 */
final class ChangeRefused extends \RuntimeException
{
}
