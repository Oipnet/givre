<?php

declare(strict_types=1);

namespace App\Entity;

enum MovementType: string
{
    case Entry = 'entry';
    case Exit = 'exit';
    case Correction = 'correction';

    /**
     * Une entrée ajoute, une sortie retire, une correction fait l'un ou l'autre.
     */
    public function accepts(int $quantity): bool
    {
        return match ($this) {
            self::Entry => $quantity > 0,
            self::Exit => $quantity < 0,
            self::Correction => 0 !== $quantity,
        };
    }
}
