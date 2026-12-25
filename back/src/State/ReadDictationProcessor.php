<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Dictation;
use App\ApiResource\NewDictation;
use App\Dictation\ClaudeUnavailable;
use App\Dictation\SentenceReader;
use App\Dictation\UnreadableAnswer;
use App\Entity\Household;
use App\Security\CurrentUser;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

/**
 * @implements ProcessorInterface<NewDictation, Dictation>
 */
final readonly class ReadDictationProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parents,
        private CurrentUser $currentUser,
        private SentenceReader $reader,
        #[Target('dictation')]
        private RateLimiterFactoryInterface $limiter,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Dictation
    {
        $household = $this->parents->get(Household::class, $uriVariables);

        // Chaque appel à Claude est payant.
        $limit = $this->limiter->create($this->currentUser->get()->getId()->toRfc4122())->consume();
        if (!$limit->isAccepted()) {
            throw new TooManyRequestsHttpException(max(1, $limit->getRetryAfter()->getTimestamp() - time()), 'Beaucoup de phrases en peu de temps. Réessayez dans quelques minutes.');
        }

        try {
            return new Dictation($this->reader->read(trim($data->text), $household));
        } catch (UnreadableAnswer $exception) {
            throw new UnprocessableEntityHttpException('Givre n’a pas compris cette phrase.', $exception);
        } catch (ClaudeUnavailable $exception) {
            throw new ServiceUnavailableHttpException(null, 'L’analyse des phrases ne répond pas.', $exception);
        }
    }
}
