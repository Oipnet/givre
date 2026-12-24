<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\User;
use Lcobucci\JWT\JwtFacade;
use Lcobucci\JWT\Signer\Hmac\Sha256;
use Lcobucci\JWT\Signer\Key\InMemory;
use Lcobucci\JWT\Validation\Constraint\IssuedBy;
use Lcobucci\JWT\Validation\Constraint\SignedWith;
use Lcobucci\JWT\Validation\Constraint\StrictValidAt;
use Psr\Clock\ClockInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Security\Core\Exception\BadCredentialsException;
use Symfony\Component\Security\Http\AccessToken\AccessTokenHandlerInterface;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;
use Symfony\Component\Uid\Uuid;

/**
 * Crée et vérifie les JWT. Ils ne contiennent que l'identifiant du compte et durent peu :
 * le serveur Nuxt en demande un nouveau avec le jeton de renouvellement.
 */
final readonly class AccessTokenManager implements AccessTokenHandlerInterface
{
    public const int LIFETIME = 900;
    private const string ISSUER = 'givre';

    public function __construct(
        #[Autowire(env: 'JWT_SECRET')]
        #[\SensitiveParameter]
        private string $secret,
        private ClockInterface $clock,
    ) {
    }

    public function issue(User $user): string
    {
        return new JwtFacade(clock: $this->clock)->issue(
            new Sha256(),
            $this->key(),
            static fn ($builder, \DateTimeImmutable $now) => $builder
                ->issuedBy(self::ISSUER)
                ->relatedTo($user->getUserIdentifier())
                ->expiresAt($now->modify(\sprintf('+%d seconds', self::LIFETIME))),
        )->toString();
    }

    public function getUserBadgeFrom(#[\SensitiveParameter] string $accessToken): UserBadge
    {
        if ('' === $accessToken) {
            throw new BadCredentialsException();
        }

        try {
            $token = new JwtFacade()->parse(
                $accessToken,
                new SignedWith(new Sha256(), $this->key()),
                new StrictValidAt($this->clock),
                new IssuedBy(self::ISSUER),
            );
        } catch (\Lcobucci\JWT\Exception $exception) {
            throw new BadCredentialsException(previous: $exception);
        }

        $subject = $token->claims()->get('sub');
        if (!\is_string($subject) || !Uuid::isValid($subject)) {
            throw new BadCredentialsException();
        }

        return new UserBadge($subject);
    }

    private function key(): InMemory
    {
        return InMemory::plainText('' === $this->secret ? throw new \LogicException('JWT_SECRET est vide.') : $this->secret);
    }
}
