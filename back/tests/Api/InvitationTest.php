<?php

declare(strict_types=1);

namespace App\Tests\Api;

use App\Entity\Household;
use App\Entity\Member;
use App\Entity\MemberRole;
use App\Entity\User;
use App\Repository\InvitationRepository;
use App\Security\InvitationManager;
use App\Tests\ApiTestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\MailerAssertionsTrait;
use Symfony\Component\Clock\Test\ClockSensitiveTrait;
use Symfony\Component\Mime\Email;

final class InvitationTest extends ApiTestCase
{
    use ClockSensitiveTrait;
    use MailerAssertionsTrait;

    private const string LINK_LOST = 'Cette invitation a expiré, a été annulée ou a déjà servi. Demandez un autre lien.';

    private User $owner;
    private User $member;
    private User $guest;
    private Household $household;
    private Member $membership;

    protected function setUp(): void
    {
        parent::setUp();
        $this->owner = self::createUser('camille@example.com', 'Camille');
        $this->member = self::createUser('dominique@example.com', 'Dominique');
        $this->guest = self::createUser('sacha@example.com', 'Sacha');
        $this->household = new Household('La maison');
        $this->household->addMember($this->owner, MemberRole::Owner);
        $this->membership = $this->household->addMember($this->member, MemberRole::Member);
        self::save($this->household);
    }

    public function testLaPersonneInviteeRejointLeFoyerCommeMembre(): void
    {
        $token = $this->invite()['token'];

        // L'aperçu précède la connexion.
        self::assertSame(
            ['householdId' => $this->household->getId()->toRfc4122(), 'householdName' => 'La maison', 'invitedBy' => 'Camille'],
            $this->post(null, '/api/invitations/preview', ['token' => $token]),
        );
        self::assertResponseStatusCodeSame(200);
        $this->post($this->guest, '/api/invitations/accept', ['token' => $token]);
        self::assertResponseStatusCodeSame(200);

        self::createApiClient($this->guest)->request('GET', $this->path('members'));
        self::assertJsonContains([
            ['firstName' => 'Camille', 'role' => 'owner'],
            ['firstName' => 'Dominique', 'role' => 'member'],
            ['firstName' => 'Sacha', 'role' => 'member', 'userId' => $this->guest->getId()->toRfc4122()],
        ]);
    }

    public function testUneInvitationNeSertQuUneFois(): void
    {
        $token = $this->invite()['token'];
        $this->post($this->guest, '/api/invitations/accept', ['token' => $token]);

        $this->post(self::createUser('autre@example.com'), '/api/invitations/accept', ['token' => $token]);

        $this->assertLinkLost();
        self::assertSame(3, $this->countMembers());
    }

    public function testUnMembreQuiOuvreUneInvitationGardeSonRoleEtLaLaisseValable(): void
    {
        $token = $this->invite()['token'];

        $this->post($this->owner, '/api/invitations/accept', ['token' => $token]);
        self::assertResponseStatusCodeSame(200);
        $this->post($this->guest, '/api/invitations/accept', ['token' => $token]);
        self::assertResponseStatusCodeSame(200);

        self::createApiClient($this->owner)->request('GET', $this->path('members'));
        self::assertJsonContains([['firstName' => 'Camille', 'role' => 'owner']]);
        self::assertSame(3, $this->countMembers());
    }

    public function testUneInvitationExpire(): void
    {
        $clock = self::mockTime('2026-12-24 10:00:00');
        $token = $this->invite()['token'];
        self::assertCount(1, $this->pendingInvitations($this->owner));

        $clock->sleep(InvitationManager::LIFETIME);

        $this->post(null, '/api/invitations/preview', ['token' => $token]);
        $this->assertLinkLost();
        $this->post($this->guest, '/api/invitations/accept', ['token' => $token]);
        $this->assertLinkLost();
        self::assertSame([], $this->pendingInvitations($this->owner));
    }

    public function testUneInvitationAnnuleeNeSertPlus(): void
    {
        $invitation = $this->invite();

        self::createApiClient($this->owner)->request('DELETE', '/api/invitations/'.$invitation['id']);
        self::assertResponseStatusCodeSame(204);

        $this->post($this->guest, '/api/invitations/accept', ['token' => $invitation['token']]);
        $this->assertLinkLost();
        self::assertSame([], $this->pendingInvitations($this->owner));
    }

    public function testLeJetonNEstRenduQuALaCreationEtNEstPasEnBase(): void
    {
        $invitation = $this->invite();

        self::assertSame(['id', 'expiresAt'], array_keys($this->pendingInvitations($this->owner)[0]));
        $stored = self::service(InvitationRepository::class, InvitationRepository::class)->findAll();
        self::assertCount(1, $stored);
        self::assertNotSame($invitation['token'], $stored[0]->getTokenHash());
    }

    public function testUnSimpleMembreNePeutNiInviterNiAnnulerNiRetirer(): void
    {
        $invitation = $this->invite();

        $this->post($this->member, $this->path('invitations'));
        self::assertResponseStatusCodeSame(403);
        self::assertJsonContains(['detail' => 'Seul le propriétaire du foyer peut inviter.']);

        $client = self::createApiClient($this->member);
        $client->request('DELETE', '/api/invitations/'.$invitation['id']);
        self::assertResponseStatusCodeSame(403);
        self::assertJsonContains(['detail' => 'Seul le propriétaire du foyer peut annuler une invitation.']);
        $client->request('DELETE', '/api/members/'.$this->membership->getId()->toRfc4122());
        self::assertResponseStatusCodeSame(403);

        self::assertSame([], $this->pendingInvitations($this->member));
        self::assertCount(1, $this->pendingInvitations($this->owner));
        self::assertSame(2, $this->countMembers());
    }

    public function testUnMembreRetireNeVoitPlusLeFoyer(): void
    {
        self::createApiClient($this->owner)->request('DELETE', '/api/members/'.$this->membership->getId()->toRfc4122());
        self::assertResponseStatusCodeSame(204);

        self::createApiClient($this->member)->request('GET', '/api/households/'.$this->household->getId()->toRfc4122());
        self::assertResponseStatusCodeSame(404);
        self::assertSame(1, $this->countMembers());
    }

    public function testLeProprietaireNePeutPasSeRetirer(): void
    {
        $owner = $this->household->getMembers()->first();
        self::assertInstanceOf(Member::class, $owner);

        self::createApiClient($this->owner)->request('DELETE', '/api/members/'.$owner->getId()->toRfc4122());

        self::assertResponseStatusCodeSame(403);
        self::assertSame(2, $this->countMembers());
    }

    /**
     * @param array<string, string> $body
     */
    #[DataProvider('emailRequests')]
    public function testLEmailRameneALInvitation(string $path, array $body, string $expected): void
    {
        $invitation = str_repeat('a', 64);
        $this->post(null, $path, [...$body, 'invitation' => $invitation]);

        self::assertResponseStatusCodeSame(202);
        $email = array_last(self::getMailerMessages());
        self::assertInstanceOf(Email::class, $email);
        self::assertMatchesRegularExpression($expected, (string) $email->getTextBody());
    }

    /**
     * @return iterable<string, array{string, array<string, string>, string}>
     */
    public static function emailRequests(): iterable
    {
        $login = '~/connexion/lien#[0-9a-f]{64}\.a{64}\s~';
        yield 'inscription' => ['/api/auth/registrations', ['email' => 'nouveau@example.com', 'firstName' => 'Noa'], $login];
        yield 'inscription avec un compte' => ['/api/auth/registrations', ['email' => 'sacha@example.com', 'firstName' => 'Sacha'], $login];
        yield 'connexion' => ['/api/auth/magic-links', ['email' => 'sacha@example.com'], $login];
        yield 'connexion sans compte' => ['/api/auth/magic-links', ['email' => 'nouveau@example.com'], '~/inscription#a{64}\s~'];
    }

    public function testUnTexteQuelconqueNePeutPasEtreGlisseDansLEmail(): void
    {
        foreach (["https://ailleurs.example\n", str_repeat('a', 64)."\n"] as $invitation) {
            $this->post(null, '/api/auth/magic-links', ['email' => 'sacha@example.com', 'invitation' => $invitation]);
            self::assertResponseStatusCodeSame(422);
        }

        self::assertEmailCount(0);
    }

    /**
     * @return array{id: string, token: string}
     */
    private function invite(): array
    {
        $invitation = $this->post($this->owner, $this->path('invitations'));
        self::assertResponseStatusCodeSame(201);
        self::assertIsString($invitation['id'] ?? null);
        self::assertIsString($invitation['token'] ?? null);

        return ['id' => $invitation['id'], 'token' => $invitation['token']];
    }

    /**
     * @param array<string, string> $body
     *
     * @return array<mixed>
     */
    private function post(?User $user, string $path, array $body = []): array
    {
        $response = self::createApiClient($user)->request('POST', $path, [] === $body ? [] : ['json' => $body]);

        return '' === $response->getContent(false) ? [] : $response->toArray(false);
    }

    /**
     * @return list<array<mixed>>
     */
    private function pendingInvitations(User $user): array
    {
        $invitations = self::createApiClient($user)->request('GET', $this->path('invitations'))->toArray();
        self::assertResponseStatusCodeSame(200);

        return array_values(array_filter($invitations, is_array(...)));
    }

    private function countMembers(): int
    {
        return \count(self::createApiClient($this->owner)->request('GET', $this->path('members'))->toArray());
    }

    private function path(string $collection): string
    {
        return '/api/households/'.$this->household->getId()->toRfc4122().'/'.$collection;
    }

    private function assertLinkLost(): void
    {
        self::assertResponseStatusCodeSame(404);
        self::assertJsonContains(['detail' => self::LINK_LOST]);
    }
}
