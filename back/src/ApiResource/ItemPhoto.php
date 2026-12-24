<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Entity\Item;
use App\State\DeleteItemPhotoProcessor;
use App\State\ItemPhotoProvider;
use App\State\ParentProvider;
use App\State\SaveItemPhotoProcessor;

/**
 * Photo d'un article, ou rien. L'API ne parle que JSON : l'image y est en base64.
 */
#[ApiResource(
    uriTemplate: '/items/{itemId}/photo',
    uriVariables: ['itemId' => new Link(fromClass: Item::class)],
    operations: [
        new Get(provider: ItemPhotoProvider::class),
        new Post(
            status: 204,
            input: NewItemPhoto::class,
            output: false,
            provider: ParentProvider::class,
            processor: SaveItemPhotoProcessor::class,
        ),
        new Delete(provider: ParentProvider::class, processor: DeleteItemPhotoProcessor::class),
    ],
)]
final readonly class ItemPhoto
{
    public function __construct(public string $content)
    {
    }
}
