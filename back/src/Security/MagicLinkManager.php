<?php

declare(strict_types=1);

namespace App\Security;

use App\Entity\MagicLink;
use App\Entity\User;
use App\Repository\MagicLinkRepository;
use App\Repository\UserRepository;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Clock\ClockInterface;
use Symfony\Bridge\Twig\Mime\TemplatedEmail;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Mailer\MailerInterface;

/**
 * Envoie les liens de connexion et d'inscription, et les échange contre un compte.
 *
 * Un email part dans tous les cas, que l'adresse ait un compte ou non : seule la personne
 * qui lit cette boîte apprend si un compte existe.
 */
final readonly class MagicLinkManager
{
    public const int LIFETIME = 900;

    public function __construct(
        private EntityManagerInterface $entityManager,
        private MagicLinkRepository $links,
        private UserRepository $users,
        private MailerInterface $mailer,
        private ClockInterface $clock,
        #[Autowire(env: 'DEFAULT_URI')]
        private string $publicUrl,
    ) {
    }

    public function sendLoginLink(string $email): void
    {
        if (null === $this->users->findByEmail($email)) {
            $this->send($email, 'Aucun compte Givre à cette adresse', 'no_account', $this->url('/inscription'));

            return;
        }

        $this->send($email, 'Votre lien de connexion à Givre', 'login', $this->create($email));
    }

    public function sendRegistrationLink(string $email, string $firstName, ?string $passwordHash): void
    {
        if (null !== $this->users->findByEmail($email)) {
            $this->send($email, 'Vous avez déjà un compte Givre', 'already_registered', $this->create($email));

            return;
        }

        $this->send($email, 'Confirmez votre inscription à Givre', 'registration', $this->create($email, $firstName, $passwordHash));
    }

    /**
     * @return User|null rien si le lien est inconnu, expiré ou déjà utilisé
     */
    public function consume(#[\SensitiveParameter] string $token): ?User
    {
        $link = $this->links->findOneBy(['tokenHash' => OpaqueToken::hash($token)]);
        if (null === $link || $link->getExpiresAt() <= $this->clock->now() || !$this->links->claim($link)) {
            return null;
        }

        $user = $this->users->findByEmail($link->getEmail());
        if (null === $user && null !== $link->getFirstName()) {
            $user = new User($link->getEmail(), $link->getFirstName(), $link->getPasswordHash());
            $this->entityManager->persist($user);
            $this->entityManager->flush();
        }
        $this->links->deleteForEmail($link->getEmail());

        return $user;
    }

    private function create(string $email, ?string $firstName = null, ?string $passwordHash = null): string
    {
        $now = $this->clock->now();
        $this->links->deleteExpired($now);

        $token = OpaqueToken::generate();
        $expiresAt = $now->modify(\sprintf('+%d seconds', self::LIFETIME));
        $this->entityManager->persist(new MagicLink(OpaqueToken::hash($token->value), $email, $expiresAt, $firstName, $passwordHash));
        $this->entityManager->flush();

        // Après le « # », le jeton n'est envoyé à aucun serveur et n'apparaît dans aucun journal.
        return $this->url('/connexion/lien#'.$token->value);
    }

    private function url(string $path): string
    {
        return rtrim($this->publicUrl, '/').$path;
    }

    private function send(string $email, string $subject, string $template, string $url): void
    {
        $this->mailer->send(new TemplatedEmail()
            ->to($email)
            ->subject($subject)
            ->textTemplate('email/'.$template.'.txt.twig')
            ->context(['url' => $url, 'minutes' => intdiv(self::LIFETIME, 60)]));
    }
}
