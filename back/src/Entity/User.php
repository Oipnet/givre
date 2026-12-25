<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\UserRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Security\Core\User\PasswordAuthenticatedUserInterface;
use Symfony\Component\Security\Core\User\UserInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Une personne qui a un compte. Son adresse a été vérifiée par un lien reçu par email, ou donnée par
 * la personne qui gère le serveur (App\Command\CreateAccountCommand).
 */
#[ORM\Entity(repositoryClass: UserRepository::class)]
#[ORM\Table(name: 'app_user')]
class User implements UserInterface, PasswordAuthenticatedUserInterface
{
    private const string DEFAULT_TIME_ZONE = 'Europe/Paris';

    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $id;

    /**
     * Celui du dernier appareil ouvert qui reçoit les notifications.
     */
    #[ORM\Column(length: 64, options: ['default' => self::DEFAULT_TIME_ZONE])]
    private string $timeZone = self::DEFAULT_TIME_ZONE;

    public function __construct(
        #[ORM\Column(length: 180, unique: true)]
        private string $email,
        #[ORM\Column(length: 80)]
        private string $firstName,
        #[ORM\Column(nullable: true)]
        private ?string $password = null,
    ) {
        $this->id = Uuid::v7();
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function getFirstName(): string
    {
        return $this->firstName;
    }

    public function getTimeZone(): string
    {
        return $this->timeZone;
    }

    public function setTimeZone(string $timeZone): void
    {
        $this->timeZone = $timeZone;
    }

    /**
     * Empreinte du mot de passe, absente pour un compte qui n'utilise que les liens de connexion.
     */
    public function getPassword(): ?string
    {
        return $this->password;
    }

    /**
     * @return non-empty-string
     */
    public function getUserIdentifier(): string
    {
        return $this->id->toRfc4122();
    }

    public function getRoles(): array
    {
        return ['ROLE_USER'];
    }
}
