<?php

declare(strict_types=1);

namespace App\Entity;

/**
 * Ce qui peut être annoncé une fois par semaine. Une classe App\Notification\ReminderContent écrit le texte de chaque type.
 */
enum ReminderType: string
{
    case ToFinish = 'to_finish';
    case Check = 'check';
    case Summary = 'summary';

    /**
     * @return int de 1 (lundi) à 7 (dimanche)
     */
    public function defaultWeekday(): int
    {
        return self::ToFinish === $this ? 1 : 7;
    }

    /**
     * @return string au format HH:MM
     */
    public function defaultTime(): string
    {
        return self::ToFinish === $this ? '18:00' : '10:00';
    }
}
