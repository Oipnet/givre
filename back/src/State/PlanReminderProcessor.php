<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Reminder;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;

/**
 * Enregistre un réglage et recalcule le prochain envoi.
 *
 * @implements ProcessorInterface<Reminder, Reminder>
 */
final readonly class PlanReminderProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ClockInterface $clock,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Reminder
    {
        if ($data->isEnabled()) {
            $data->plan($this->clock->now());
        }
        $this->entityManager->flush();

        return $data;
    }
}
