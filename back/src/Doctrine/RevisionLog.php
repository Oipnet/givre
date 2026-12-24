<?php

declare(strict_types=1);

namespace App\Doctrine;

use Doctrine\DBAL\Connection;
use Symfony\Component\Uid\Uuid;

/**
 * Numérote les changements, pour qu'un appareil demande ceux qui suivent le dernier numéro qu'il connaît.
 *
 * Un numéro est pris avant que son changement soit visible. Sans précaution, une lecture pourrait donc voir le numéro 8
 * alors que le 7 n'est pas encore validé, et l'appareil ne recevrait jamais le 7. Un verrou l'évite : chaque écriture
 * le partage jusqu'à la fin de sa transaction, et une lecture attend que toutes les écritures commencées soient finies.
 */
final readonly class RevisionLog
{
    public function __construct(private Connection $connection)
    {
    }

    /**
     * Donne un nouveau numéro à une ligne. À appeler dans la transaction qui la change.
     *
     * @param 'item'|'movement' $table
     */
    public function record(string $table, Uuid $id, Uuid $householdId): void
    {
        $this->connection->executeStatement('SELECT pg_advisory_xact_lock_shared(hashtextextended(?, 0))', [self::lockName($householdId)]);
        $this->connection->executeStatement(\sprintf('UPDATE %s SET revision = nextval(\'revision_seq\') WHERE id = ?', $table), [$id->toRfc4122()]);
    }

    /**
     * Attend les écritures en cours dans ce foyer. À appeler dans la transaction qui lit, et avant de lire.
     */
    public function waitForWrites(Uuid $householdId): void
    {
        $this->connection->executeStatement('SELECT pg_advisory_xact_lock(hashtextextended(?, 0))', [self::lockName($householdId)]);
    }

    private static function lockName(Uuid $householdId): string
    {
        return 'revision '.$householdId->toRfc4122();
    }
}
