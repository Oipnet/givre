<?php

declare(strict_types=1);

namespace App\Notification;

use App\Entity\Item;
use App\Entity\Member;
use App\Entity\ReminderType;
use App\State\StockReader;
use Doctrine\ORM\EntityManagerInterface;

/**
 * Les produits à vérifier cette semaine. Le choix des produits se fait dans l'appli (front/app/lib/check.ts) :
 * ici, il suffit de savoir combien il en reste, une fois retirés ceux que le foyer a déjà vérifiés.
 */
final readonly class CheckContent implements ReminderContent
{
    /**
     * Les mêmes que WEEKLY_CHECKS et WEEK, dans front/app/lib/check.ts.
     */
    private const int WEEKLY_CHECKS = 5;
    private const string WEEK = '-6 days';

    public function __construct(
        private EntityManagerInterface $entityManager,
        private StockReader $stock,
    ) {
    }

    public function type(): ReminderType
    {
        return ReminderType::Check;
    }

    public function compose(Member $member, \DateTimeImmutable $now): ?PushMessage
    {
        $count = $this->countChecks($member, $now->modify(self::WEEK));
        if ($count <= 0) {
            return null;
        }

        return new PushMessage(
            'Toujours là ?',
            1 === $count ? 'Un produit à vérifier devant le congélateur.' : $count.' produits à vérifier, une minute devant la porte ouverte.',
            '/verification',
        );
    }

    private function countChecks(Member $member, \DateTimeImmutable $since): int
    {
        $query = $this->entityManager->createQueryBuilder()->select('item')->from(Item::class, 'item');
        Item::joinHousehold($query, 'item', $member->getHousehold()->getId());
        /** @var list<Item> $items */
        $items = $query->getQuery()->getResult();

        $checked = [];
        $inStock = [];
        foreach ($this->stock->read($items) as $item) {
            // Les lots d'un produit du même tiroir ne font qu'une question.
            $line = $item->getCompartment()->getId().' '.mb_strtolower($item->getName());
            if (null !== $item->getCheckedAt() && $item->getCheckedAt() > $since) {
                $checked[$line] = true;
            }
            if ($item->getQuantity() > 0) {
                $inStock[$line] = true;
            }
        }

        return min(self::WEEKLY_CHECKS - \count($checked), \count(array_diff_key($inStock, $checked)));
    }
}
