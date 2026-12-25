<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewPhoto;
use App\ApiResource\PhotoReading;
use App\Claude\ClaudeUnavailable;
use App\Claude\UnreadableAnswer;
use App\Entity\Household;
use App\Security\CurrentUser;
use App\Vision\PhotoReader;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

/**
 * @implements ProcessorInterface<NewPhoto, PhotoReading>
 */
final readonly class ReadPhotoProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parents,
        private CurrentUser $currentUser,
        private PhotoReader $reader,
        #[Target('photo')]
        private RateLimiterFactoryInterface $limiter,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): PhotoReading
    {
        // Seul un membre du foyer peut faire lire une photo.
        $this->parents->get(Household::class, $uriVariables);

        // Chaque appel à Claude est payant.
        $limit = $this->limiter->create($this->currentUser->get()->getId()->toRfc4122())->consume();
        if (!$limit->isAccepted()) {
            throw new TooManyRequestsHttpException(max(1, $limit->getRetryAfter()->getTimestamp() - time()), 'Beaucoup de photos en peu de temps. Réessayez dans quelques minutes.');
        }

        try {
            return new PhotoReading($this->reader->read($data->content));
        } catch (UnreadableAnswer $exception) {
            throw new UnprocessableEntityHttpException('Givre ne reconnaît rien sur cette photo.', $exception);
        } catch (ClaudeUnavailable $exception) {
            throw new ServiceUnavailableHttpException(null, 'La lecture des photos ne répond pas.', $exception);
        }
    }
}
