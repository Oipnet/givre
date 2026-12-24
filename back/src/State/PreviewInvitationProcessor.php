<?php

declare(strict_types=1);

namespace App\State;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\ApiResource\Auth\TokenInput;
use App\ApiResource\ReceivedInvitation;
use App\Security\InvitationManager;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * @implements ProcessorInterface<TokenInput, ReceivedInvitation>
 */
final readonly class PreviewInvitationProcessor implements ProcessorInterface
{
    public function __construct(private InvitationManager $invitations)
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ReceivedInvitation
    {
        $invitation = $this->invitations->find($data->token)
            ?? throw new NotFoundHttpException('Cette invitation a expiré, a été annulée ou a déjà servi. Demandez un autre lien.');

        return new ReceivedInvitation(
            $invitation->getHousehold()->getId()->toRfc4122(),
            $invitation->getHousehold()->getName(),
            $invitation->getInvitedBy()->getFirstName(),
        );
    }
}
