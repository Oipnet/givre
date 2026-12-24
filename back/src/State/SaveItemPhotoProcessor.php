<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\NewItemPhoto;
use App\Entity\Item;
use App\Entity\Photo;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<NewItemPhoto, null>
 */
final readonly class SaveItemPhotoProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parent,
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $this->parent->get(Item::class, $uriVariables)->setPhoto(new Photo($data->decode()));
        $this->entityManager->flush();

        return null;
    }
}
