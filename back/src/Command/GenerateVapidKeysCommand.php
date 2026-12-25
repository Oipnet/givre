<?php

declare(strict_types=1);

namespace App\Command;

use Minishlink\WebPush\VAPID;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand('app:vapid:generate', 'Crée les clés des notifications, à copier dans la configuration')]
final readonly class GenerateVapidKeysCommand
{
    public function __invoke(OutputInterface $output): int
    {
        /** @var array{publicKey: string, privateKey: string} $keys */
        $keys = VAPID::createVapidKeys();
        $output->writeln(['VAPID_PUBLIC_KEY='.$keys['publicKey'], 'VAPID_PRIVATE_KEY='.$keys['privateKey']]);

        return Command::SUCCESS;
    }
}
