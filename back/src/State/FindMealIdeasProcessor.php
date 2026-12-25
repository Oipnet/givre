<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\MealIdeas;
use App\ApiResource\NewMealIdeas;
use App\Claude\ClaudeUnavailable;
use App\Claude\UnreadableAnswer;
use App\Entity\Household;
use App\Meal\MealFinder;
use App\Security\CurrentUser;
use Symfony\Component\DependencyInjection\Attribute\Target;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

/**
 * @implements ProcessorInterface<NewMealIdeas, MealIdeas>
 */
final readonly class FindMealIdeasProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parents,
        private CurrentUser $currentUser,
        private MealFinder $finder,
        #[Target('meal_ideas')]
        private RateLimiterFactoryInterface $limiter,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): MealIdeas
    {
        // Le foyer ne sert qu'à refuser une personne qui n'en est pas membre.
        $this->parents->get(Household::class, $uriVariables);

        // Chaque appel à Claude est payant.
        $limit = $this->limiter->create($this->currentUser->get()->getId()->toRfc4122())->consume();
        if (!$limit->isAccepted()) {
            throw new TooManyRequestsHttpException(max(1, $limit->getRetryAfter()->getTimestamp() - time()), 'Beaucoup d’idées en peu de temps. Réessayez dans quelques minutes.');
        }

        try {
            return new MealIdeas($this->finder->find($data));
        } catch (ClaudeUnavailable|UnreadableAnswer $exception) {
            throw new ServiceUnavailableHttpException(null, 'La recherche d’idées ne répond pas.', $exception);
        }
    }
}
