<?php

declare(strict_types=1);

namespace App\Command;

use App\Notification\ReminderSender;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;

/**
 * Lancée chaque minute par le service « reminders » de compose.yaml.
 */
#[AsCommand('app:reminders:send', 'Envoie les notifications dont l\'heure est venue')]
final readonly class SendRemindersCommand
{
    public function __construct(private ReminderSender $reminders)
    {
    }

    public function __invoke(): int
    {
        $this->reminders->sendDue();

        return Command::SUCCESS;
    }
}
