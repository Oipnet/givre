<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\PushSubscription;
use App\Entity\User;
use App\Repository\PushSubscriptionRepository;
use Doctrine\ORM\EntityManagerInterface;
use Minishlink\WebPush\ContentEncoding;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Psr\Http\Message\RequestFactoryInterface;
use Psr\Http\Message\StreamFactoryInterface;
use Psr\Log\LoggerInterface;
use Psr\Log\NullLogger;
use Symfony\Component\HttpClient\Psr18Client;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Envoie une notification à tous les appareils d'une personne.
 */
final readonly class PushSender
{
    /**
     * Un téléphone éteint plus longtemps ne reçoit pas un rappel périmé. En secondes.
     */
    private const int LIFETIME = 24 * 3600;

    public function __construct(
        private VapidKeys $keys,
        private PushSubscriptionRepository $subscriptions,
        private EntityManagerInterface $entityManager,
        private HttpClientInterface $httpClient,
        private RequestFactoryInterface $requests,
        private StreamFactoryInterface $streams,
        private LoggerInterface $logger,
    ) {
    }

    public function canReach(User $user): bool
    {
        return $this->keys->exist() && $this->subscriptions->count(['user' => $user]) > 0;
    }

    /**
     * @param string $topic une notification remplace celle du même sujet, si elle n'a pas encore été lue
     */
    public function send(User $user, PushMessage $message, string $topic): void
    {
        $webPush = new WebPush(
            ['VAPID' => ['subject' => $this->keys->subject, 'publicKey' => $this->keys->publicKey, 'privateKey' => $this->keys->privateKey]],
            ['TTL' => self::LIFETIME, 'topic' => $topic],
            // L'adresse vient du navigateur : ne pas suivre une redirection vers un autre serveur.
            new Psr18Client($this->httpClient->withOptions(['max_redirects' => 0, 'timeout' => 10, 'max_duration' => 20])),
            $this->requests,
            $this->streams,
            // Sans lui, la bibliothèque conseille GMP par une erreur PHP, qui arrête l'envoi en développement.
            logger: new NullLogger(),
        );
        $payload = json_encode(['title' => $message->title, 'body' => $message->body, 'path' => $message->path, 'topic' => $topic], \JSON_THROW_ON_ERROR);

        foreach ($this->subscriptions->findBy(['user' => $user]) as $subscription) {
            $this->sendTo($subscription, $payload, $webPush);
        }
        $this->entityManager->flush();
    }

    private function sendTo(PushSubscription $subscription, string $payload, WebPush $webPush): void
    {
        try {
            $report = $webPush->sendOneNotification(
                new Subscription($subscription->getEndpoint(), $subscription->getPublicKey(), $subscription->getAuthToken(), ContentEncoding::aes128gcm),
                $payload,
            );
        } catch (\ErrorException|\RuntimeException $error) {
            // Des clés inutilisables ne doivent pas priver les autres appareils.
            $this->logger->error('Notification impossible à chiffrer.', ['exception' => $error, 'subscription' => $subscription->getId()->toRfc4122()]);

            return;
        }

        if ($report->isSubscriptionExpired()) {
            $this->entityManager->remove($subscription);
        } elseif (!$report->isSuccess()) {
            $this->logger->error('Notification refusée : {reason}', ['reason' => $report->getReason(), 'subscription' => $subscription->getId()->toRfc4122()]);
        }
    }
}
