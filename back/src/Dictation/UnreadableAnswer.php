<?php

declare(strict_types=1);

namespace App\Dictation;

/**
 * Claude a répondu, mais pas avec une liste de produits utilisable.
 */
final class UnreadableAnswer extends \RuntimeException
{
}
