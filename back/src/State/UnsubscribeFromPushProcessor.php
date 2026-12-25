<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\OldPushSubscription;
use App\Repository\PushSubscriptionRepository;
use App\Security\CurrentUser;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<OldPushSubscription, null>
 */
final readonly class UnsubscribeFromPushProcessor implements ProcessorInterface
{
    public function __construct(
        private CurrentUser $currentUser,
        private PushSubscriptionRepository $subscriptions,
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $subscription = $this->subscriptions->findOneBy(['endpoint' => $data->endpoint, 'user' => $this->currentUser->get()]);
        if (null !== $subscription) {
            $this->entityManager->remove($subscription);
            $this->entityManager->flush();
        }

        return null;
    }
}
