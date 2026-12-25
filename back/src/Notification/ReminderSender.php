<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\Reminder;
use App\Entity\ReminderType;
use App\Repository\ReminderRepository;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;
use Symfony\Component\DependencyInjection\Attribute\AutowireIterator;

/**
 * Envoie les rappels dont l'heure est venue.
 */
final readonly class ReminderSender
{
    /**
     * Après une panne plus longue, le rappel attend la semaine suivante plutôt que d'arriver en pleine nuit.
     */
    private const string MAX_DELAY = '-3 hours';

    /**
     * @param iterable<ReminderContent> $contents
     */
    public function __construct(
        #[AutowireIterator(ReminderContent::class)]
        private iterable $contents,
        private ReminderRepository $reminders,
        private PushSender $sender,
        private EntityManagerInterface $entityManager,
        private ClockInterface $clock,
    ) {
    }

    public function sendDue(): void
    {
        $now = $this->clock->now();
        foreach ($this->reminders->findDue($now) as $reminder) {
            $late = $reminder->getNextAt() < $now->modify(self::MAX_DELAY);
            // D'abord le prochain envoi : une panne au milieu fait perdre un rappel, jamais répéter le même chaque minute.
            $reminder->plan($now);
            $this->entityManager->flush();

            if (!$late) {
                $this->send($reminder, $now);
            }
        }
    }

    private function send(Reminder $reminder, \DateTimeImmutable $now): void
    {
        $user = $reminder->getMember()->getUser();
        $content = $this->contentOf($reminder->getType());
        if (null === $content || !$this->sender->canReach($user)) {
            return;
        }

        $message = $content->compose($reminder->getMember(), $now->setTimezone(new \DateTimeZone($user->getTimeZone())));
        if (null !== $message) {
            $this->sender->send($user, $message, $reminder->getType()->value);
        }
    }

    private function contentOf(ReminderType $type): ?ReminderContent
    {
        foreach ($this->contents as $content) {
            if ($content->type() === $type) {
                return $content;
            }
        }

        return null;
    }
}
