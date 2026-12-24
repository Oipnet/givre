<?php

declare(strict_types=1);

namespace App\Doctrine;

use App\Entity\Item;
use App\Entity\Movement;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\PostPersistEventArgs;
use Doctrine\ORM\Event\PostUpdateEventArgs;
use Doctrine\ORM\Events;

/**
 * Numérote tout changement d'un article ou de son stock, d'où qu'il vienne. Doctrine appelle ces méthodes
 * dans la transaction qui enregistre le changement.
 */
#[AsDoctrineListener(Events::postPersist)]
#[AsDoctrineListener(Events::postUpdate)]
final readonly class RevisionListener
{
    public function __construct(private RevisionLog $revisions)
    {
    }

    public function postPersist(PostPersistEventArgs $event): void
    {
        $this->record($event->getObject());
    }

    public function postUpdate(PostUpdateEventArgs $event): void
    {
        $this->record($event->getObject());
    }

    private function record(object $entity): void
    {
        if ($entity instanceof Movement) {
            $this->revisions->record('movement', $entity->getId(), $entity->getItem()->getHousehold()->getId());
        }

        // Un mouvement change le stock de son article : l'article vient après lui, avec un numéro plus grand.
        $item = $entity instanceof Movement ? $entity->getItem() : $entity;
        if ($item instanceof Item) {
            $this->revisions->record('item', $item->getId(), $item->getHousehold()->getId());
        }
    }
}
