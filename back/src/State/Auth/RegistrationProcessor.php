<?php

declare(strict_types=1);

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\Registration;
use App\Entity\User;
use App\Security\AuthenticationThrottler;
use App\Security\EmailNormalizer;
use App\Security\MagicLinkManager;
use Symfony\Component\PasswordHasher\Hasher\PasswordHasherFactoryInterface;

/**
 * @implements ProcessorInterface<Registration, null>
 */
final readonly class RegistrationProcessor implements ProcessorInterface
{
    public function __construct(
        private AuthenticationThrottler $throttler,
        private MagicLinkManager $magicLinks,
        private PasswordHasherFactoryInterface $hasherFactory,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $email = EmailNormalizer::normalize($data->email);
        $this->throttler->countEmail($email);

        // Calculée avant de chercher le compte, pour que le temps de réponse ne dise pas s'il existe.
        $passwordHash = null === $data->password ? null : $this->hasherFactory->getPasswordHasher(User::class)->hash($data->password);
        $this->magicLinks->sendRegistrationLink($email, trim($data->firstName), $passwordHash, $data->invitation);

        return null;
    }
}
