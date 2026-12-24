<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261224162925 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Congélateurs et emplacements';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE compartment (id UUID NOT NULL, name VARCHAR(80) NOT NULL, position INT NOT NULL, freezer_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_CF1E91C63FE9820 ON compartment (freezer_id)');
        $this->addSql('CREATE TABLE freezer (id UUID NOT NULL, name VARCHAR(80) NOT NULL, position INT NOT NULL, household_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_912D9713E79FF843 ON freezer (household_id)');
        $this->addSql('ALTER TABLE compartment ADD CONSTRAINT FK_CF1E91C63FE9820 FOREIGN KEY (freezer_id) REFERENCES freezer (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE freezer ADD CONSTRAINT FK_912D9713E79FF843 FOREIGN KEY (household_id) REFERENCES household (id) ON DELETE CASCADE NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE compartment DROP CONSTRAINT FK_CF1E91C63FE9820');
        $this->addSql('ALTER TABLE freezer DROP CONSTRAINT FK_912D9713E79FF843');
        $this->addSql('DROP TABLE compartment');
        $this->addSql('DROP TABLE freezer');
    }
}
