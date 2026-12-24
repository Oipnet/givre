<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261224154535 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Comptes, sessions, liens de connexion, foyers et membres';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE app_user (id UUID NOT NULL, email VARCHAR(180) NOT NULL, first_name VARCHAR(80) NOT NULL, password VARCHAR(255) DEFAULT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_88BDF3E9E7927C74 ON app_user (email)');
        $this->addSql('CREATE TABLE household (id UUID NOT NULL, name VARCHAR(80) NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE TABLE magic_link (id UUID NOT NULL, token_hash VARCHAR(64) NOT NULL, email VARCHAR(180) NOT NULL, expires_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, first_name VARCHAR(80) DEFAULT NULL, password_hash VARCHAR(255) DEFAULT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_6B40B1C6B3BC57DA ON magic_link (token_hash)');
        $this->addSql('CREATE TABLE member (id UUID NOT NULL, role VARCHAR(20) NOT NULL, household_id UUID NOT NULL, user_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_70E4FA78E79FF843A76ED395 ON member (household_id, user_id)');
        $this->addSql('CREATE INDEX IDX_70E4FA78E79FF843 ON member (household_id)');
        $this->addSql('CREATE INDEX IDX_70E4FA78A76ED395 ON member (user_id)');
        $this->addSql('CREATE TABLE refresh_token (id UUID NOT NULL, token_hash VARCHAR(64) NOT NULL, expires_at TIMESTAMP(0) WITHOUT TIME ZONE NOT NULL, user_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_C74F2195B3BC57DA ON refresh_token (token_hash)');
        $this->addSql('CREATE INDEX IDX_C74F2195A76ED395 ON refresh_token (user_id)');
        $this->addSql('ALTER TABLE member ADD CONSTRAINT FK_70E4FA78E79FF843 FOREIGN KEY (household_id) REFERENCES household (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE member ADD CONSTRAINT FK_70E4FA78A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE refresh_token ADD CONSTRAINT FK_C74F2195A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE member DROP CONSTRAINT FK_70E4FA78E79FF843');
        $this->addSql('ALTER TABLE member DROP CONSTRAINT FK_70E4FA78A76ED395');
        $this->addSql('ALTER TABLE refresh_token DROP CONSTRAINT FK_C74F2195A76ED395');
        $this->addSql('DROP TABLE app_user');
        $this->addSql('DROP TABLE household');
        $this->addSql('DROP TABLE magic_link');
        $this->addSql('DROP TABLE member');
        $this->addSql('DROP TABLE refresh_token');
    }
}
