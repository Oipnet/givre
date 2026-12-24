<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use App\ApiResource\Auth\TokenInput;
use App\State\AcceptInvitationProcessor;
use App\State\PreviewInvitationProcessor;

/**
 * Ce que voit la personne invitée. L'aperçu est public : il précède souvent la création du compte.
 * Le jeton passe dans le corps de la requête, pour n'apparaître dans aucun journal.
 */
#[ApiResource(operations: [
    new Post(uriTemplate: '/invitations/preview', status: 200, input: TokenInput::class, processor: PreviewInvitationProcessor::class),
    new Post(uriTemplate: '/invitations/accept', status: 200, input: TokenInput::class, processor: AcceptInvitationProcessor::class),
])]
final readonly class ReceivedInvitation
{
    public function __construct(
        public string $householdId,
        public string $householdName,
        public string $invitedBy,
    ) {
    }
}
