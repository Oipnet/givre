<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Types\UuidType;
use Symfony\Component\Uid\Uuid;

/**
 * La photo d'un article, dans sa propre table : la liste des articles ne la charge pas.
 * Elle ne se modifie pas : une nouvelle photo a un nouvel identifiant.
 */
#[ORM\Entity]
class Photo
{
    #[ORM\Id]
    #[ORM\Column(type: UuidType::NAME)]
    private Uuid $id;

    /**
     * Image JPEG. Doctrine rend une ressource quand il lit la base.
     *
     * @var string|resource
     */
    #[ORM\Column(type: Types::BLOB)]
    private mixed $content;

    public function __construct(string $content)
    {
        $this->id = Uuid::v7();
        $this->content = $content;
    }

    public function getId(): Uuid
    {
        return $this->id;
    }

    public function getContent(): string
    {
        return \is_string($this->content) ? $this->content : (string) stream_get_contents($this->content, offset: 0);
    }
}
