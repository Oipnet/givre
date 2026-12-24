<?php

declare(strict_types=1);

namespace App\Security;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Http\Authentication\AuthenticationFailureHandlerInterface;
use Symfony\Component\Security\Http\EntryPoint\AuthenticationEntryPointInterface;

/**
 * Répond en problem+json, comme le reste de l'API, quand le JWT manque ou n'est pas accepté.
 */
final readonly class AuthenticationRequired implements AuthenticationEntryPointInterface, AuthenticationFailureHandlerInterface
{
    public function start(Request $request, ?AuthenticationException $authException = null): Response
    {
        return $this->respond();
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): Response
    {
        return $this->respond();
    }

    private function respond(): Response
    {
        return new JsonResponse(
            ['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'Connectez-vous pour continuer.'],
            Response::HTTP_UNAUTHORIZED,
            ['Content-Type' => 'application/problem+json', 'WWW-Authenticate' => 'Bearer'],
        );
    }
}
