<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\MagicLinkRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * Lien envoyé par email. Il ouvre une session, et crée le compte s'il vient d'une inscription.
 * Il est supprimé dès qu'il a servi.
 */
#[ORM\Entity(repositoryClass: MagicLinkRepository::class)]
class MagicLink
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $id;

    public function __construct(
        #[ORM\Column(length: 64, unique: true)]
        private string $tokenHash,
        #[ORM\Column(length: 180)]
        private string $email,
        #[ORM\Column]
        private \DateTimeImmutable $expiresAt,
        #[ORM\Column(length: 80, nullable: true)]
        private ?string $firstName = null,
        #[ORM\Column(nullable: true)]
        private ?string $passwordHash = null,
    ) {
        $this->id = Uuid::v7();
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getTokenHash(): string
    {
        return $this->tokenHash;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function getExpiresAt(): \DateTimeImmutable
    {
        return $this->expiresAt;
    }

    /**
     * Rempli seulement si le lien vient d'une inscription.
     */
    public function getFirstName(): ?string
    {
        return $this->firstName;
    }

    public function getPasswordHash(): ?string
    {
        return $this->passwordHash;
    }
}
