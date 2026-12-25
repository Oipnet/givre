<?php

declare(strict_types=1);

namespace App\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261225002607 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Abonnements aux notifications et rappels hebdomadaires';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE push_subscription (id UUID NOT NULL, endpoint TEXT NOT NULL, public_key VARCHAR(100) NOT NULL, auth_token VARCHAR(40) NOT NULL, user_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_562830F3C4420F7B ON push_subscription (endpoint)');
        $this->addSql('CREATE INDEX IDX_562830F3A76ED395 ON push_subscription (user_id)');
        $this->addSql('CREATE TABLE reminder (id UUID NOT NULL, weekday SMALLINT NOT NULL, time VARCHAR(5) NOT NULL, next_at TIMESTAMP(0) WITH TIME ZONE DEFAULT NULL, type VARCHAR(20) NOT NULL, member_id UUID NOT NULL, PRIMARY KEY (id))');
        $this->addSql('CREATE INDEX IDX_40374F407F4D6CA4 ON reminder (next_at)');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_40374F407597D3FE8CDE5729 ON reminder (member_id, type)');
        $this->addSql('CREATE INDEX IDX_40374F407597D3FE ON reminder (member_id)');
        // Les membres déjà là reçoivent les mêmes rappels qu'à l'arrivée dans un foyer : App\Entity\Reminder.
        $this->addSql(<<<'SQL'
            INSERT INTO reminder (id, member_id, type, weekday, time, next_at)
            SELECT uuidv7(), member.id, kind.type, kind.weekday, kind.time,
                (date_trunc('week', now() AT TIME ZONE 'Europe/Paris') + (kind.weekday + 6) * INTERVAL '1 day' + kind.time::INTERVAL) AT TIME ZONE 'Europe/Paris'
            FROM member
            CROSS JOIN (VALUES ('to_finish', 1, '18:00'), ('check', 7, '10:00'), ('summary', 7, '10:00')) AS kind (type, weekday, time)
            SQL);
        $this->addSql('ALTER TABLE push_subscription ADD CONSTRAINT FK_562830F3A76ED395 FOREIGN KEY (user_id) REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE reminder ADD CONSTRAINT FK_40374F407597D3FE FOREIGN KEY (member_id) REFERENCES member (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE app_user ADD time_zone VARCHAR(64) DEFAULT \'Europe/Paris\' NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE push_subscription DROP CONSTRAINT FK_562830F3A76ED395');
        $this->addSql('ALTER TABLE reminder DROP CONSTRAINT FK_40374F407597D3FE');
        $this->addSql('DROP TABLE push_subscription');
        $this->addSql('DROP TABLE reminder');
        $this->addSql('ALTER TABLE app_user DROP time_zone');
    }
}
