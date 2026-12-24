<?php

declare(strict_types=1);

namespace App\Entity;

/**
 * Donnée qui appartient à un foyer. App\Doctrine\HouseholdExtension s'en sert pour ne rendre
 * que les données des foyers de l'utilisateur connecté.
 */
interface HouseholdOwned
{
    /**
     * Relations à suivre depuis cette entité pour arriver au foyer, par exemple ['freezer', 'household'].
     *
     * @return list<string>
     */
    public static function getHouseholdPath(): array;
}
