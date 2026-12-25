<?php

declare(strict_types=1);

namespace App\Dictation;

/**
 * Claude ne répond pas, refuse la clé, ou aucune clé n'est configurée.
 */
final class ClaudeUnavailable extends \RuntimeException
{
}
