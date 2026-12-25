<?php

declare(strict_types=1);

namespace App\Claude;

/**
 * Claude a répondu, mais sa réponse est inutilisable.
 */
final class UnreadableAnswer extends \RuntimeException
{
}
