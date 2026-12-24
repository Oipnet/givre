<?php

declare(strict_types=1);

namespace App\State;

use App\Entity\Compartment;
use App\Entity\Item;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Uid\Uuid;

/**
 * Vide des emplacements avant leur suppression, sans perdre l'historique de leurs articles.
 *
 * La personne choisit où vont les articles, avec « ?moveTo= » et l'identifiant d'un emplacement.
 * Elle n'a rien à choisir pour des articles épuisés, qu'elle ne voit plus : ils suivent en silence.
 */
final readonly class ItemRelocator
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ParentProvider $resources,
        private StockReader $stock,
    ) {
    }

    /**
     * @param list<Compartment>    $emptied les emplacements à vider, tous du même foyer
     * @param Compartment|null     $default où vont les articles épuisés sans choix de la personne
     * @param array<string, mixed> $context celui du processor
     */
    public function relocate(array $emptied, ?Compartment $default, array $context): void
    {
        $items = $this->entityManager->getRepository(Item::class)->findBy(['compartment' => $emptied]);
        $destination = $this->readDestination($emptied, $context);
        if ([] === $items) {
            return;
        }

        if (null === $destination) {
            $left = \count(array_filter($this->stock->read($items), static fn (Item $item): bool => $item->getQuantity() > 0));
            if ($left > 0) {
                throw new ConflictHttpException(1 === $left ? 'Il reste 1 article ici. Choisissez où le déplacer.' : \sprintf('Il reste %d articles ici. Choisissez où les déplacer.', $left));
            }
            $destination = $default ?? throw new ConflictHttpException('Ajoutez d\'abord un autre congélateur : il gardera l\'historique de celui-ci.');
        }

        foreach ($items as $item) {
            $item->setCompartment($destination);
        }
    }

    /**
     * @param list<Compartment>    $emptied
     * @param array<string, mixed> $context
     */
    private function readDestination(array $emptied, array $context): ?Compartment
    {
        $request = $context['request'] ?? null;
        $id = $request instanceof Request ? $request->query->getString('moveTo') : '';
        if ('' === $id) {
            return null;
        }

        // Lu comme par l'API : un emplacement d'un foyer dont la personne n'est pas membre est introuvable.
        $destination = Uuid::isValid($id) ? $this->resources->find(Compartment::class, Uuid::fromString($id)) : null;
        if (null === $destination
            || \in_array($destination, $emptied, true)
            || $destination->getFreezer()->getHousehold() !== $emptied[0]->getFreezer()->getHousehold()
        ) {
            throw new UnprocessableEntityHttpException('Les articles ne peuvent pas aller dans cet emplacement. Choisissez-en un autre.');
        }

        return $destination;
    }
}
