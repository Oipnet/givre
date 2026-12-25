<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261225083017 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Liste de courses et minimums à garder';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE shopping_line (id UUID NOT NULL, quantity SMALLINT DEFAULT NULL, in_basket BOOLEAN NOT NULL, note VARCHAR(160) NOT NULL, minimum SMALLINT NOT NULL, dismissed_at TIMESTAMP(0) WITH TIME ZONE DEFAULT NULL, edited_at JSON DEFAULT \'{}\' NOT NULL, key VARCHAR(160) NOT NULL, name VARCHAR(120) NOT NULL, household_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_A81DE8B7E79FF8438A90ABA9 ON shopping_line (household_id, key)');
        $this->addSql('CREATE INDEX IDX_A81DE8B7E79FF843 ON shopping_line (household_id)');
        $this->addSql('ALTER TABLE shopping_line ADD CONSTRAINT FK_A81DE8B7E79FF843 FOREIGN KEY (household_id) REFERENCES household (id) ON DELETE CASCADE NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE shopping_line DROP CONSTRAINT FK_A81DE8B7E79FF843');
        $this->addSql('DROP TABLE shopping_line');
    }
}
