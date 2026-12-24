<?php

declare(strict_types=1);

namespace App\Entity;

enum MemberRole: string
{
    case Owner = 'owner';
    case Member = 'member';
}
