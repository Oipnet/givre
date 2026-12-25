<?php

declare(strict_types=1);

namespace App\Tests\Api;

use ApiPlatform\Test\Client;
use App\Entity\Household;
use App\Repository\UserRepository;
use App\Security\InvitationManager;
use App\Security\MagicLinkManager;
use App\Security\SessionManager;
use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\MailerAssertionsTrait;
use Symfony\Component\Clock\Test\ClockSensitiveTrait;
use Symfony\Component\Mime\Email;

final class AuthenticationTest extends ApiTestCase
{
    use ClockSensitiveTrait;
    use MailerAssertionsTrait;

    private const string PASSWORD = 'un mot de passe solide';

    protected function tearDown(): void
    {
        unset($_ENV['REGISTRATION_OPEN']);
        parent::tearDown();
    }

    public function testUneInscriptionCreeLeCompteQuandLeLienEstOuvert(): void
    {
        $client = self::createApiClient();
        $client->request('POST', '/api/auth/registrations', ['json' => ['email' => ' Camille@Example.com ', 'firstName' => ' Camille ']]);

        self::assertResponseStatusCodeSame(202);
        self::assertNull(self::service(UserRepository::class, UserRepository::class)->findByEmail('camille@example.com'));

        $session = $this->openLink($client, $this->tokenFromEmail());
        self::assertResponseStatusCodeSame(200);

        $client->request('GET', '/api/me', ['auth_bearer' => $session['accessToken']]);
        self::assertJsonContains(['email' => 'camille@example.com', 'firstName' => 'Camille']);
    }

    public function testLeMotDePasseChoisiALInscriptionPermetDeSeConnecter(): void
    {
        $client = self::createApiClient();
        $client->request('POST', '/api/auth/registrations', ['json' => ['email' => 'camille@example.com', 'firstName' => 'Camille', 'password' => self::PASSWORD]]);
        $this->openLink($client, $this->tokenFromEmail());

        $client->request('POST', '/api/auth/sessions/password', ['json' => ['email' => 'CAMILLE@example.com', 'password' => self::PASSWORD]]);

        self::assertResponseStatusCodeSame(200);
    }

    public function testUneInscriptionAvecUneAdresseConnueRepondPareilEtNeChangePasLeCompte(): void
    {
        self::createUser('camille@example.com', 'Camille', self::PASSWORD);
        $client = self::createApiClient();
        $register = static fn (string $email): array => [
            $client->request('POST', '/api/auth/registrations', ['json' => ['email' => $email, 'firstName' => 'Intrus', 'password' => 'le mot de passe d’un autre']])->getStatusCode(),
            $client->getResponse()?->getContent(false),
        ];

        self::assertSame($register('inconnu@example.com'), $register('camille@example.com'));
        self::assertEmailCount(2);
        $this->openLink($client, $this->tokenFromEmail());

        $user = self::service(UserRepository::class, UserRepository::class)->findByEmail('camille@example.com');
        self::assertSame('Camille', $user?->getFirstName());
        $client->request('POST', '/api/auth/sessions/password', ['json' => ['email' => 'camille@example.com', 'password' => 'le mot de passe d’un autre']]);
        self::assertResponseStatusCodeSame(401);
    }

    public function testUneDemandeDeLienRepondPareilPourUneAdresseInconnue(): void
    {
        self::createUser('camille@example.com');
        $client = self::createApiClient();
        $ask = static fn (string $email): array => [
            $client->request('POST', '/api/auth/magic-links', ['json' => ['email' => $email]])->getStatusCode(),
            $client->getResponse()?->getContent(false),
        ];

        $unknown = $ask('inconnu@example.com');
        self::assertEmailCount(1);
        self::assertStringNotContainsString('/connexion/lien', $this->emailText());

        self::assertSame($unknown, $ask('camille@example.com'));
        self::assertEmailCount(2);
        self::assertStringContainsString('/connexion/lien#', $this->emailText());
    }

    public function testSansInscriptionLibreIlFautUneInvitation(): void
    {
        self::closeRegistrations();
        $owner = self::createUser('camille@example.com');
        $household = self::save(new Household('La maison'));
        [, $token] = self::service(InvitationManager::class, InvitationManager::class)->create($household, $owner);
        $client = self::createApiClient();
        $register = static fn (string $email, ?string $invitation = null) => $client->request('POST', '/api/auth/registrations', [
            'json' => ['email' => $email, 'firstName' => 'Sacha', 'invitation' => $invitation],
        ]);
        $refusal = ['status' => 403, 'detail' => 'Les comptes se créent sur invitation, et chaque lien sert une fois. Demandez-en un à une personne de votre foyer.'];

        $client->request('GET', '/api/auth/registration-status');
        self::assertJsonContains(['open' => false]);

        // Une adresse connue et une inconnue reçoivent la même réponse, et aucun email ne part.
        $register('inconnu@example.com');
        self::assertJsonContains($refusal);
        $register('camille@example.com');
        self::assertJsonContains($refusal);
        $register('inconnu@example.com', str_repeat('0', 64));
        self::assertJsonContains($refusal);
        self::assertEmailCount(0);

        $register('inconnu@example.com', $token->value);
        self::assertResponseStatusCodeSame(202);
        self::assertStringContainsString('.'.$token->value, $this->emailText());
    }

    public function testSansInscriptionLibreLEmailNeProposePasDeCreerUnCompte(): void
    {
        self::closeRegistrations();

        self::createApiClient()->request('POST', '/api/auth/magic-links', ['json' => ['email' => 'inconnu@example.com']]);

        self::assertResponseStatusCodeSame(202);
        self::assertStringNotContainsString('/inscription', $this->emailText());
        self::assertStringContainsString('sur invitation', $this->emailText());
    }

    public function testUnLienNeSertQuUneFois(): void
    {
        self::createUser('camille@example.com');
        $client = self::createApiClient();
        $client->request('POST', '/api/auth/magic-links', ['json' => ['email' => 'camille@example.com']]);
        $token = $this->tokenFromEmail();

        $this->openLink($client, $token);
        self::assertResponseStatusCodeSame(200);
        $this->openLink($client, $token);
        self::assertResponseStatusCodeSame(401);
    }

    public function testUnLienExpire(): void
    {
        $clock = self::mockTime('2026-12-24 10:00:00');
        self::createUser('camille@example.com');
        $client = self::createApiClient();
        $client->request('POST', '/api/auth/magic-links', ['json' => ['email' => 'camille@example.com']]);
        $token = $this->tokenFromEmail();

        $clock->sleep(MagicLinkManager::LIFETIME);
        $this->openLink($client, $token);

        self::assertResponseStatusCodeSame(401);
    }

    public function testUnMauvaisMotDePasseEtUneAdresseInconnueDonnentLaMemeErreur(): void
    {
        self::createUser('camille@example.com', password: self::PASSWORD);
        self::createUser('sans-mot-de-passe@example.com');
        $client = self::createApiClient();

        foreach (['camille@example.com', 'sans-mot-de-passe@example.com', 'inconnu@example.com'] as $email) {
            $client->request('POST', '/api/auth/sessions/password', ['json' => ['email' => $email, 'password' => 'raté']]);
            self::assertResponseStatusCodeSame(401);
            self::assertJsonContains(['detail' => 'Email ou mot de passe incorrect.']);
        }
    }

    public function testLesEssaisDeMotDePasseSontLimites(): void
    {
        self::createUser('camille@example.com', password: self::PASSWORD);
        $client = self::createApiClient();
        for ($i = 0; $i < 5; ++$i) {
            $client->request('POST', '/api/auth/sessions/password', ['json' => ['email' => 'camille@example.com', 'password' => 'raté']]);
            self::assertResponseStatusCodeSame(401);
        }

        $client->request('POST', '/api/auth/sessions/password', ['json' => ['email' => 'camille@example.com', 'password' => self::PASSWORD]]);
        self::assertResponseStatusCodeSame(429);

        // Une autre adresse IP, transmise par le serveur Nuxt, garde son propre compteur.
        $client->request('POST', '/api/auth/sessions/password', [
            'json' => ['email' => 'camille@example.com', 'password' => self::PASSWORD],
            'headers' => ['x-forwarded-for' => '203.0.113.7'],
        ]);
        self::assertResponseStatusCodeSame(200);
    }

    public function testLesEmailsEnvoyesAUneAdresseSontLimites(): void
    {
        $client = self::createApiClient();
        for ($i = 0; $i < 5; ++$i) {
            $client->request('POST', '/api/auth/magic-links', ['json' => ['email' => 'camille@example.com']]);
        }

        $client->request('POST', '/api/auth/magic-links', ['json' => ['email' => 'camille@example.com']]);

        self::assertResponseStatusCodeSame(429);
        self::assertEmailCount(5);
    }

    public function testLaSessionSeRenouvelleEtSeProlonge(): void
    {
        $clock = self::mockTime('2026-01-01 10:00:00');
        $client = self::createApiClient();
        $session = self::service(SessionManager::class, SessionManager::class)->open(self::createUser('camille@example.com'));

        $clock->sleep(3600);
        $client->request('GET', '/api/me', ['auth_bearer' => $session->accessToken]);
        self::assertResponseStatusCodeSame(401);
        self::assertResponseHeaderSame('content-type', 'application/problem+json');

        // Deux renouvellements espacés dépassent la durée initiale : chaque usage la prolonge.
        $refresh = static fn (): array => $client->request('POST', '/api/auth/sessions/refresh', ['json' => ['token' => $session->refreshToken]])->toArray();
        $clock->sleep(SessionManager::LIFETIME - 7200);
        $refresh();
        $clock->sleep(SessionManager::LIFETIME - 7200);
        $renewed = $refresh();
        self::assertIsString($renewed['accessToken']);
        $client->request('GET', '/api/me', ['auth_bearer' => $renewed['accessToken']]);
        self::assertResponseStatusCodeSame(200);

        $clock->sleep(SessionManager::LIFETIME);
        $client->request('POST', '/api/auth/sessions/refresh', ['json' => ['token' => $session->refreshToken]]);
        self::assertResponseStatusCodeSame(401);
    }

    public function testSeDeconnecterRevoqueLeJetonDeCetAppareilSeulement(): void
    {
        $client = self::createApiClient();
        $user = self::createUser('camille@example.com');
        $phone = self::service(SessionManager::class, SessionManager::class)->open($user);
        $tablet = self::service(SessionManager::class, SessionManager::class)->open($user);

        $client->request('POST', '/api/auth/sessions/revoke', ['json' => ['token' => $phone->refreshToken]]);
        self::assertResponseStatusCodeSame(204);

        $client->request('POST', '/api/auth/sessions/refresh', ['json' => ['token' => $phone->refreshToken]]);
        self::assertResponseStatusCodeSame(401);
        $client->request('POST', '/api/auth/sessions/refresh', ['json' => ['token' => $tablet->refreshToken]]);
        self::assertResponseStatusCodeSame(200);
    }

    /**
     * @param array<string, string> $body
     */
    #[DataProvider('invalidRegistrations')]
    public function testUneInscriptionIncorrecteEstExpliqueeEnFrancais(array $body, string $field, string $message): void
    {
        self::createApiClient()->request('POST', '/api/auth/registrations', ['json' => $body]);

        self::assertResponseStatusCodeSame(422);
        self::assertJsonContains(['violations' => [['propertyPath' => $field, 'message' => $message]]]);
    }

    /**
     * @return iterable<string, array{array<string, string>, string, string}>
     */
    public static function invalidRegistrations(): iterable
    {
        yield 'email absent' => [['firstName' => 'Camille'], 'email', 'Indiquez votre email.'];
        yield 'email incorrect' => [['email' => 'camille', 'firstName' => 'Camille'], 'email', 'Cet email n’est pas valide.'];
        yield 'prénom vide' => [['email' => 'camille@example.com', 'firstName' => '  '], 'firstName', 'Indiquez votre prénom.'];
        yield 'mot de passe court' => [['email' => 'camille@example.com', 'firstName' => 'Camille', 'password' => 'court'], 'password', 'Choisissez un mot de passe d’au moins 10 caractères.'];
    }

    /** À appeler avant le premier usage d'un service. */
    private static function closeRegistrations(): void
    {
        $_ENV['REGISTRATION_OPEN'] = '0';
    }

    /**
     * @return array<mixed>
     */
    private function openLink(Client $client, string $token): array
    {
        return $client->request('POST', '/api/auth/sessions/magic-link', ['json' => ['token' => $token]])->toArray(false);
    }

    private function tokenFromEmail(): string
    {
        self::assertSame(1, preg_match('~/connexion/lien#([0-9a-f]{64})\s~', $this->emailText(), $matches));

        return $matches[1];
    }

    private function emailText(): string
    {
        $email = array_last(self::getMailerMessages());
        self::assertInstanceOf(Email::class, $email);
        $text = $email->getTextBody();
        self::assertIsString($text);

        return $text;
    }
}
