<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261224174438 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Photo d\'un article';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE photo (id UUID NOT NULL, content BYTEA NOT NULL, PRIMARY KEY (id))');
        $this->addSql('ALTER TABLE item ADD photo_id UUID DEFAULT NULL');
        $this->addSql('ALTER TABLE item ADD CONSTRAINT FK_1F1B251E7E9E4C8C FOREIGN KEY (photo_id) REFERENCES photo (id) ON DELETE SET NULL NOT DEFERRABLE');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_1F1B251E7E9E4C8C ON item (photo_id)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE item DROP CONSTRAINT FK_1F1B251E7E9E4C8C');
        $this->addSql('DROP INDEX UNIQ_1F1B251E7E9E4C8C');
        $this->addSql('ALTER TABLE item DROP photo_id');
        $this->addSql('DROP TABLE photo');
    }
}
