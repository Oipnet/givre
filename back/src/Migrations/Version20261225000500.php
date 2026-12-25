<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261225000500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Code-barres d\'un article scanné';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE item ADD barcode VARCHAR(13) DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE item DROP barcode');
    }
}
