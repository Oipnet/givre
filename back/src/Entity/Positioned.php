<?php

declare(strict_types=1);

namespace App\Entity;

use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

/**
 * Place d'un élément dans une liste que le foyer range à son goût.
 * L'API rend ces listes dans l'ordre : la place s'écrit, mais ne se lit pas.
 */
trait Positioned
{
    #[ORM\Column]
    private int $position = 0;

    /**
     * @return Collection<int, self> les éléments de la même liste, dans l'ordre, celui-ci compris
     */
    abstract private function getSiblings(): Collection;

    /**
     * Met l'élément à cette place, comptée depuis 0, et décale les autres.
     */
    #[Groups(['position:write'])]
    public function setPosition(int $position): void
    {
        $ordered = array_values($this->getSiblings()->filter(fn (self $sibling): bool => $sibling !== $this)->toArray());
        array_splice($ordered, max(0, $position), 0, [$this]);

        foreach ($ordered as $index => $sibling) {
            $sibling->position = $index;
        }
    }
}
