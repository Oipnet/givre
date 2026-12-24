<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Item;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Ne fait rien si l'article n'a pas de photo : la demande a pu être renvoyée.
 *
 * @implements ProcessorInterface<Item, null>
 */
final readonly class DeleteItemPhotoProcessor implements ProcessorInterface
{
    public function __construct(
        private ParentProvider $parent,
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): null
    {
        $this->parent->get(Item::class, $uriVariables)->setPhoto(null);
        $this->entityManager->flush();

        return null;
    }
}
