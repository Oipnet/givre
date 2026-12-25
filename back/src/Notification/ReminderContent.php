<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\Member;
use App\Entity\ReminderType;
use Symfony\Component\DependencyInjection\Attribute\AutoconfigureTag;

/**
 * Écrit les rappels d'un type. Symfony trouve toutes les classes qui l'implémentent.
 */
#[AutoconfigureTag]
interface ReminderContent
{
    public function type(): ReminderType;

    /**
     * @param \DateTimeImmutable $now dans le fuseau de la personne
     *
     * @return PushMessage|null rien s'il n'y a rien à dire : aucune notification ne part
     */
    public function compose(Member $member, \DateTimeImmutable $now): ?PushMessage;
}
