<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261225000608 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Formats d\'étiquettes du foyer';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE household ADD label_formats JSON DEFAULT \'{}\' NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE household DROP label_formats');
    }
}
