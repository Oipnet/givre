<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\PasswordCredentials;
use App\ApiResource\Auth\Session;
use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\AuthenticationThrottler;
use App\Security\EmailNormalizer;
use App\Security\SessionManager;
use Symfony\Component\HttpKernel\Exception\UnauthorizedHttpException;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * @implements ProcessorInterface<PasswordCredentials, Session>
 */
final readonly class PasswordLoginProcessor implements ProcessorInterface
{
    public function __construct(
        private AuthenticationThrottler $throttler,
        private UserRepository $users,
        private PasswordHasherFactoryInterface $hasherFactory,
        private SessionManager $sessions,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Session
    {
        $email = EmailNormalizer::normalize($data->email);
        $this->throttler->countPasswordAttempt($email);

        $user = $this->users->findByEmail($email);
        $hash = $user?->getPassword();
        $hasher = $this->hasherFactory->getPasswordHasher(User::class);

        if (null === $user || null === $hash) {
            // Même travail que pour un compte existant, donc même temps de réponse.
            $hasher->hash($data->password);
            throw $this->refusal();
        }

        return $hasher->verify($hash, $data->password) ? $this->sessions->open($user) : throw $this->refusal();
    }

    private function refusal(): UnauthorizedHttpException
    {
        return new UnauthorizedHttpException('Bearer', 'Email ou mot de passe incorrect.');
    }
}
