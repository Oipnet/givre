<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Repository\UserRepository;
use App\Tests\ApiTestCase;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;

final class CreateAccountCommandTest extends ApiTestCase
{
    public function testCreeUnCompteUneSeuleFois(): void
    {
        $command = new CommandTester(new Application(self::bootKernel())->find('app:account:create'));

        self::assertSame(0, $command->execute(['email' => ' Camille@Example.com ', 'first-name' => 'Camille']));
        self::assertSame('Camille', self::service(UserRepository::class, UserRepository::class)->findByEmail('camille@example.com')?->getFirstName());
        self::assertSame(1, $command->execute(['email' => 'camille@example.com', 'first-name' => 'Camille']));
    }

    public function testRefuseUnEmailIncorrect(): void
    {
        $command = new CommandTester(new Application(self::bootKernel())->find('app:account:create'));

        self::assertSame(1, $command->execute(['email' => 'camille', 'first-name' => 'Camille']));
    }
}
