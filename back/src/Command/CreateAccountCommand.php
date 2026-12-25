<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\EmailNormalizer;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\Argument;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Style\SymfonyStyle;
use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/**
 * Quand l'inscription se fait sur invitation, le premier compte ne peut venir que d'ici.
 */
#[AsCommand('app:account:create', 'Crée un compte, qui se connecte ensuite par un lien reçu par email')]
final readonly class CreateAccountCommand
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private UserRepository $users,
        private ValidatorInterface $validator,
    ) {
    }

    public function __invoke(
        SymfonyStyle $io,
        #[Argument('Email de la personne')] string $email,
        #[Argument('Prénom, que les membres du foyer verront')] string $firstName,
    ): int {
        $email = EmailNormalizer::normalize($email);
        $firstName = trim($firstName);
        if (\count($this->validator->validate($email, [new Assert\NotBlank(), new Assert\Email(), new Assert\Length(max: 180)])) > 0) {
            $io->error('Cet email n’est pas valide.');

            return Command::FAILURE;
        }
        if (\count($this->validator->validate($firstName, [new Assert\NotBlank(), new Assert\Length(max: 80)])) > 0) {
            $io->error('Indiquez un prénom de 80 caractères au plus.');

            return Command::FAILURE;
        }
        if (null !== $this->users->findByEmail($email)) {
            $io->error('Cette adresse a déjà un compte.');

            return Command::FAILURE;
        }

        $this->entityManager->persist(new User($email, $firstName));
        $this->entityManager->flush();
        $io->success('Compte créé. Pour l’ouvrir, demander un lien de connexion dans Givre.');

        return Command::SUCCESS;
    }
}
