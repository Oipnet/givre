<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\Item;
use App\Entity\Member;
use App\Entity\ReminderType;
use App\State\StockReader;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Les produits à finir, dépassés compris : les mêmes que ceux du filtre « À finir » de l'accueil, qu'elle ouvre.
 */
final readonly class ToFinishContent implements ReminderContent
{
    /**
     * Le même délai que SOON_DAYS, dans front/app/lib/stock.ts.
     */
    private const int SOON_DAYS = 14;

    private const int NAMED = 3;

    public function __construct(
        private EntityManagerInterface $entityManager,
        private StockReader $stock,
    ) {
    }

    public function type(): ReminderType
    {
        return ReminderType::ToFinish;
    }

    public function compose(Member $member, \DateTimeImmutable $now): ?PushMessage
    {
        $names = $this->findNames($member, $now);
        if ([] === $names) {
            return null;
        }

        return new PushMessage('À finir en priorité', self::enumerate($names).'.', '/?q=&filtre=soon');
    }

    /**
     * @return list<string> sans répétition, le plus urgent en premier
     */
    private function findNames(Member $member, \DateTimeImmutable $now): array
    {
        $query = $this->entityManager->createQueryBuilder()
            ->select('item')
            ->from(Item::class, 'item')
            ->where('item.bestBefore <= :limit')
            ->orderBy('item.bestBefore')
            ->addOrderBy('item.id')
            ->setParameter('limit', $now->modify(\sprintf('+%d days', self::SOON_DAYS)), Types::DATE_IMMUTABLE);
        Item::joinHousehold($query, 'item', $member->getHousehold()->getId());
        /** @var list<Item> $items */
        $items = $query->getQuery()->getResult();

        $names = [];
        foreach ($this->stock->read($items) as $item) {
            if ($item->getQuantity() > 0) {
                $names[mb_strtolower($item->getName())] ??= $item->getName();
            }
        }

        return array_values($names);
    }

    /**
     * @param non-empty-list<string> $names
     */
    private static function enumerate(array $names): string
    {
        $others = \count($names) - self::NAMED;
        if ($others > 0) {
            $names = [...\array_slice($names, 0, self::NAMED), 1 === $others ? '1 autre produit' : $others.' autres produits'];
        }
        $last = array_pop($names);

        return [] === $names ? $last : implode(', ', $names).' et '.$last;
    }
}
