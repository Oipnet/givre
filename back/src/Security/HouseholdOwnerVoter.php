<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\Household;
use App\Entity\Invitation;
use App\Entity\Member;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Repository\MemberRepository;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Vote;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

/**
 * Accepte le propriétaire du foyer auquel appartient l'objet.
 *
 * @extends Voter<self::ATTRIBUTE, Household|Invitation|Member>
 */
final class HouseholdOwnerVoter extends Voter
{
    public const string ATTRIBUTE = 'HOUSEHOLD_OWNER';

    public function __construct(private readonly MemberRepository $members)
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return self::ATTRIBUTE === $attribute
            && ($subject instanceof Household || $subject instanceof Invitation || $subject instanceof Member);
    }

    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token, ?Vote $vote = null): bool
    {
        $user = $token->getUser();
        $household = $subject instanceof Household ? $subject : $subject->getHousehold();

        return $user instanceof User && MemberRole::Owner === $this->members->findMembership($household, $user)?->getRole();
    }
}
