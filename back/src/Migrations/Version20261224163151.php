<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261224163151 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Articles et mouvements de stock';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE item (id UUID NOT NULL, name VARCHAR(120) NOT NULL, category VARCHAR(20) NOT NULL, frozen_on DATE NOT NULL, best_before DATE NOT NULL, best_before_manual BOOLEAN NOT NULL, weight INT DEFAULT NULL, compartment_id UUID NOT NULL, added_by_id UUID DEFAULT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_1F1B251E6136A935 ON item (compartment_id)');
        $this->addSql('CREATE INDEX IDX_1F1B251E55B127A4 ON item (added_by_id)');
        $this->addSql('CREATE TABLE movement (id UUID NOT NULL, type VARCHAR(20) NOT NULL, quantity INT NOT NULL, occurred_at TIMESTAMP(0) WITH TIME ZONE NOT NULL, device UUID NOT NULL, item_id UUID NOT NULL, author_id UUID DEFAULT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_F4DD95F7126F525E ON movement (item_id)');
        $this->addSql('CREATE INDEX IDX_F4DD95F7F675F31B ON movement (author_id)');
        $this->addSql('ALTER TABLE item ADD CONSTRAINT FK_1F1B251E6136A935 FOREIGN KEY (compartment_id) REFERENCES compartment (id) NOT DEFERRABLE');
        $this->addSql('ALTER TABLE item ADD CONSTRAINT FK_1F1B251E55B127A4 FOREIGN KEY (added_by_id) REFERENCES app_user (id) ON DELETE SET NULL NOT DEFERRABLE');
        $this->addSql('ALTER TABLE movement ADD CONSTRAINT FK_F4DD95F7126F525E FOREIGN KEY (item_id) REFERENCES item (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE movement ADD CONSTRAINT FK_F4DD95F7F675F31B FOREIGN KEY (author_id) REFERENCES app_user (id) ON DELETE SET NULL NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE item DROP CONSTRAINT FK_1F1B251E6136A935');
        $this->addSql('ALTER TABLE item DROP CONSTRAINT FK_1F1B251E55B127A4');
        $this->addSql('ALTER TABLE movement DROP CONSTRAINT FK_F4DD95F7126F525E');
        $this->addSql('ALTER TABLE movement DROP CONSTRAINT FK_F4DD95F7F675F31B');
        $this->addSql('DROP TABLE item');
        $this->addSql('DROP TABLE movement');
    }
}
