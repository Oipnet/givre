<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261224231500 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Synchronisation : rang des changements et heure de modification des champs d\'un article';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE SEQUENCE revision_seq');
        $this->addSql('ALTER TABLE item ADD revision BIGINT DEFAULT 0 NOT NULL');
        $this->addSql('ALTER TABLE item ADD edited_at JSON DEFAULT \'{}\' NOT NULL');
        $this->addSql('ALTER TABLE movement ADD revision BIGINT DEFAULT 0 NOT NULL');
        $this->addSql('CREATE INDEX IDX_F4DD95F76D6315CC ON movement (revision)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX IDX_F4DD95F76D6315CC');
        $this->addSql('ALTER TABLE movement DROP revision');
        $this->addSql('ALTER TABLE item DROP edited_at');
        $this->addSql('ALTER TABLE item DROP revision');
        $this->addSql('DROP SEQUENCE revision_seq');
    }
}
