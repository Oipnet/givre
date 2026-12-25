<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261225010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Date de vérification d\'un article';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE item ADD checked_at TIMESTAMP(0) WITH TIME ZONE DEFAULT NULL');
        // Les appareils ont déjà ces articles, sans l'heure de leur dernier mouvement : un nouveau numéro les leur renvoie.
        $this->addSql('UPDATE item SET revision = nextval(\'revision_seq\')');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE item DROP checked_at');
    }
}
