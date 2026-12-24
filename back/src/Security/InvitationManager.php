<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\Household;
use App\Entity\Invitation;
use App\Entity\Member;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Repository\InvitationRepository;
use App\Repository\MemberRepository;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;

/**
 * Crée les invitations et fait entrer dans le foyer la personne qui présente le jeton.
 */
final readonly class InvitationManager
{
    public const int LIFETIME = 7 * 24 * 3600;

    public function __construct(
        private EntityManagerInterface $entityManager,
        private InvitationRepository $invitations,
        private MemberRepository $members,
        private ClockInterface $clock,
    ) {
    }

    /**
     * @return array{Invitation, OpaqueToken} le jeton n'est lisible qu'ici : la base n'en garde que l'empreinte
     */
    public function create(Household $household, User $invitedBy): array
    {
        $now = $this->clock->now();
        $this->invitations->deleteExpired($now);

        $token = OpaqueToken::generate();
        $invitation = new Invitation($household, $invitedBy, OpaqueToken::hash($token->value), $now->modify(\sprintf('+%d seconds', self::LIFETIME)));
        $this->entityManager->persist($invitation);
        $this->entityManager->flush();

        return [$invitation, $token];
    }

    /**
     * @return Invitation|null rien si l'invitation est inconnue, expirée, annulée ou déjà utilisée
     */
    public function find(#[\SensitiveParameter] string $token): ?Invitation
    {
        $invitation = $this->invitations->findOneBy(['tokenHash' => OpaqueToken::hash($token)]);

        return null !== $invitation && $invitation->getExpiresAt() > $this->clock->now() ? $invitation : null;
    }

    /**
     * Une personne déjà membre garde son rôle, et l'invitation reste valable pour quelqu'un d'autre.
     *
     * @return bool faux si le lien a servi ou a été annulé entre-temps
     */
    public function accept(Invitation $invitation, User $user): bool
    {
        $household = $invitation->getHousehold();
        if (null !== $this->members->findMembership($household, $user)) {
            return true;
        }

        return $this->entityManager->wrapInTransaction(function () use ($invitation, $household, $user): bool {
            if (!$this->invitations->claim($invitation)) {
                return false;
            }
            $this->entityManager->persist(new Member($household, $user, MemberRole::Member));

            return true;
        });
    }
}
