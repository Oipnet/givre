<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Entity\Household;
use App\Security\HouseholdOwnerVoter;
use App\State\CreateInvitationProcessor;
use App\State\ParentProvider;

/**
 * Une invitation qui vient d'être créée. C'est la seule réponse qui contient son jeton.
 */
#[ApiResource(operations: [
    new Post(
        uriTemplate: '/households/{householdId}/invitations',
        uriVariables: ['householdId' => new Link(fromClass: Household::class)],
        security: 'is_granted("'.HouseholdOwnerVoter::ATTRIBUTE.'", object)',
        securityMessage: 'Seul le propriétaire du foyer peut inviter.',
        input: false,
        provider: ParentProvider::class,
        processor: CreateInvitationProcessor::class,
    ),
])]
final readonly class CreatedInvitation
{
    public function __construct(
        public string $id,
        public \DateTimeImmutable $expiresAt,
        #[\SensitiveParameter]
        public string $token,
    ) {
    }
}
