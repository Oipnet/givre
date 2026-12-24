<?php

declare(strict_types=1);

namespace App\Entity;

/**
 * Mêmes identifiants que front/shared/types/category.ts, où se calcule la date limite conseillée.
 */
enum Category: string
{
    case Meat = 'meat';
    case Poultry = 'poultry';
    case Fish = 'fish';
    case Vegetables = 'vegetables';
    case Fruits = 'fruits';
    case Homemade = 'homemade';
    case Bread = 'bread';
    case Desserts = 'desserts';
    case Herbs = 'herbs';
    case Other = 'other';
}
