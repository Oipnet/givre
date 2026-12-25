<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\ReminderType;
use Symfony\Component\DependencyInjection\Attribute\AutowireIterator;

/**
 * Les textes connus, par type.
 */
final readonly class ReminderContents
{
    /**
     * @param iterable<ReminderContent> $contents
     */
    public function __construct(
        #[AutowireIterator(ReminderContent::class)]
        private iterable $contents,
    ) {
    }

    public function of(ReminderType $type): ?ReminderContent
    {
        foreach ($this->contents as $content) {
            if ($content->type() === $type) {
                return $content;
            }
        }

        return null;
    }

    /**
     * @return list<ReminderType> les types qui ont un texte : les autres ne sont ni envoyés ni proposés
     */
    public function types(): array
    {
        return array_values(array_filter(ReminderType::cases(), fn (ReminderType $type) => null !== $this->of($type)));
    }
}
