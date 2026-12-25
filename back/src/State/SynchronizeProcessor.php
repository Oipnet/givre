<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Synchronization;
use App\ApiResource\SyncRequest;
use App\Doctrine\RevisionLog;
use App\Entity\Freezer;
use App\Entity\Household;
use App\Entity\Item;
use App\Entity\Movement;
use App\Entity\ShoppingLine;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\QueryBuilder;
use Symfony\Component\Serializer\Normalizer\NormalizerInterface;
use Symfony\Component\Uid\Uuid;

/**
 * Enregistre la file d'un appareil, puis lui rend ce qui a changé dans le foyer depuis son dernier passage.
 *
 * @implements ProcessorInterface<SyncRequest, Synchronization>
 */
final readonly class SynchronizeProcessor implements ProcessorInterface
{
    /**
     * Mouvements rendus à un appareil qui n'a encore rien : de quoi montrer l'historique récent hors ligne.
     */
    private const int FIRST_MOVEMENTS = 500;

    public function __construct(
        private ParentProvider $parents,
        private ChangeApplier $applier,
        private RevisionLog $revisions,
        private StockReader $stock,
        private EntityManagerInterface $entityManager,
        private NormalizerInterface $normalizer,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Synchronization
    {
        $household = $this->parents->get(Household::class, $uriVariables);
        $now = new \DateTimeImmutable();
        $clockShift = ($data->sentAt ?? $now)->diff($now);

        $refused = [];
        $adjusted = [];
        foreach ($data->changes as $change) {
            $id = \is_array($change) ? $change['id'] ?? null : null;
            if (!\is_array($change) || !\is_string($id)) {
                continue;
            }
            try {
                $message = $this->applier->apply($household, $change, $clockShift);
                if (null !== $message) {
                    $adjusted[] = ['id' => $id, 'message' => $message];
                }
            } catch (ChangeRefused $exception) {
                $refused[] = ['id' => $id, 'message' => $exception->getMessage()];
            }
        }

        // La lecture qui suit doit voir la base, pas les objets chargés avant les changements des autres appareils.
        $this->entityManager->clear();

        return $this->entityManager->wrapInTransaction(
            fn (): Synchronization => $this->readChanges($household->getId(), $data->since, $refused, $adjusted),
        );
    }

    /**
     * @param list<array{id: string, message: string}> $refused
     * @param list<array{id: string, message: string}> $adjusted
     */
    private function readChanges(Uuid $householdId, ?string $since, array $refused, array $adjusted): Synchronization
    {
        $this->revisions->waitForWrites($householdId);

        // Un mouvement est toujours suivi de son article : le plus grand numéro est celui d'un article.
        $last = (int) $this->itemsOf($householdId)->select('MAX(item.revision)')->getQuery()->getSingleScalarResult();
        $known = null !== $since && ctype_digit($since) ? (int) $since : null;
        // Un numéro que le foyer n'a pas encore atteint vient d'avant la restauration d'une sauvegarde.
        $reset = null === $known || $known > $last;

        $items = $this->itemsOf($householdId);
        $movements = $this->movementsOf($householdId);
        if ($reset) {
            $movements->orderBy('movement.occurredAt', 'DESC')->addOrderBy('movement.id', 'DESC')->setMaxResults(self::FIRST_MOVEMENTS);
        } else {
            $items->andWhere('item.revision > :known')->setParameter('known', $known);
            $movements->andWhere('movement.revision > :known')->setParameter('known', $known);
        }

        /** @var list<Item> $changedItems */
        $changedItems = $items->getQuery()->getResult();
        $household = $this->entityManager->find(Household::class, $householdId) ?? throw new \LogicException('Le foyer vient d\'être lu.');
        $freezers = $this->entityManager->getRepository(Freezer::class)->findBy(['household' => $householdId], ['position' => 'ASC', 'id' => 'ASC']);
        $shopping = $this->entityManager->getRepository(ShoppingLine::class)->findBy(['household' => $householdId], ['id' => 'ASC']);

        return new Synchronization(
            (string) $last,
            $reset,
            $refused,
            $adjusted,
            $this->normalize($this->stock->read($changedItems), 'item:read'),
            $this->normalize($movements->getQuery()->getResult(), 'movement:read'),
            $this->normalize($freezers, 'freezer:read'),
            $household->getLabelFormats(),
            $this->normalize($shopping, 'shopping:read'),
        );
    }

    private function itemsOf(Uuid $householdId): QueryBuilder
    {
        $query = $this->entityManager->getRepository(Item::class)->createQueryBuilder('item');
        Item::joinHousehold($query, 'item', $householdId);

        return $query;
    }

    private function movementsOf(Uuid $householdId): QueryBuilder
    {
        $query = $this->entityManager->getRepository(Movement::class)->createQueryBuilder('movement')->join('movement.item', 'item');
        Item::joinHousehold($query, 'item', $householdId);

        return $query;
    }

    /**
     * Les mêmes champs que dans les listes de l'API.
     *
     * @return array<mixed>
     */
    private function normalize(mixed $entities, string $group): array
    {
        $normalized = $this->normalizer->normalize($entities, 'json', ['groups' => [$group], 'skip_null_values' => false]);
        \assert(\is_array($normalized));

        return $normalized;
    }
}
