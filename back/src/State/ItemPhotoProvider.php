<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\ApiResource\ItemPhoto;
use App\Entity\Item;

/**
 * Lit la photo à travers son article, donc avec le filtre par foyer.
 *
 * @implements ProviderInterface<ItemPhoto>
 */
final readonly class ItemPhotoProvider implements ProviderInterface
{
    public function __construct(private ParentProvider $parent)
    {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): ?ItemPhoto
    {
        $photo = $this->parent->get(Item::class, $uriVariables)->getPhoto();

        return null === $photo ? null : new ItemPhoto(base64_encode($photo->getContent()));
    }
}
