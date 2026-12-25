<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewPushSubscription;
use App\Entity\PushSubscription;
use App\Repository\PushSubscriptionRepository;
use App\Repository\ReminderRepository;
use App\Security\CurrentUser;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;

/**
 * Appelé aussi à chaque ouverture de l'appli : les clés et le fuseau restent ainsi à jour.
 *
 * @implements ProcessorInterface<NewPushSubscription, null>
 */
final readonly class SubscribeToPushProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private PushSubscriptionRepository $subscriptions,
        private ReminderRepository $reminders,
        private EntityManagerInterface $entityManager,
        private ClockInterface $clock,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $user = $this->currentUser->get();
        $known = $this->subscriptions->findOneBy(['endpoint' => $data->endpoint]);
        if (null === $known) {
            $this->entityManager->persist(new PushSubscription($user, $data->endpoint, $data->publicKey, $data->authToken));
        } else {
            $known->renew($user, $data->publicKey, $data->authToken);
        }

        if ($data->timeZone !== $user->getTimeZone()) {
            $user->setTimeZone($data->timeZone);
            foreach ($this->reminders->findPlannedFor($user) as $reminder) {
                $reminder->plan($this->clock->now());
            }
        }
        $this->entityManager->flush();

        return null;
    }
}
