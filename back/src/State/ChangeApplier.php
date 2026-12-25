<?php

declare(strict_types=1);

namespace App\State;

use App\ApiResource\NewItem;
use App\ApiResource\NewMovement;
use App\Entity\Compartment;
use App\Entity\Household;
use App\Entity\Item;
use App\Entity\SheetFormat;
use App\Entity\ShoppingLine;
use App\Entity\ThermalFormat;
use App\Validator\PlausibleDate;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\Serializer\Exception\ExceptionInterface as SerializerException;
use Symfony\Component\Serializer\Normalizer\AbstractNormalizer;
use Symfony\Component\Serializer\Normalizer\DenormalizerInterface;
use Symfony\Component\Uid\Uuid;
use Symfony\Component\Validator\Validator\ValidatorInterface;

/**
 * Enregistre un changement fait sur un appareil, peut-être hors ligne et il y a plusieurs jours.
 *
 * Chaque changement a sa propre transaction. Le même changement peut arriver plusieurs fois : un article
 * et un mouvement ne sont créés qu'une fois, et une modification déjà dépassée par une plus récente est ignorée.
 */
final readonly class ChangeApplier
{
    private const array EDITABLE = ['compartment', 'name', 'category', 'frozenOn', 'bestBefore', 'bestBeforeManual', 'weight', 'checkedAt'];
    private const array SHOPPING_FIELDS = ['quantity', 'inBasket', 'note', 'minimum', 'dismissedAt'];

    public function __construct(
        private EntityManagerInterface $entityManager,
        private ParentProvider $resources,
        private DenormalizerInterface $denormalizer,
        private ValidatorInterface $validator,
        private CreateItemProcessor $items,
        private CreateMovementProcessor $movements,
    ) {
    }

    /**
     * @param array<mixed>  $change
     * @param \DateInterval $clockShift ce qu'il faut ajouter à l'heure de l'appareil pour obtenir celle du serveur
     *
     * @return string|null ce qu'il faut dire à la personne si le changement n'a pas été enregistré tel quel
     *
     * @throws ChangeRefused
     */
    public function apply(Household $household, array $change, \DateInterval $clockShift): ?string
    {
        try {
            return match ($change['kind'] ?? null) {
                'item.create' => $this->createItem($household, self::fields($change['item'] ?? null)),
                'item.update' => $this->updateItem(
                    $this->findItem($household, $change['item'] ?? null),
                    array_intersect_key(self::fields($change['fields'] ?? null), array_flip(self::EDITABLE)),
                    self::readTime($change['at'] ?? null, $clockShift),
                ),
                'labelFormat.update' => $this->updateLabelFormat(
                    $household,
                    self::readLabelOutput($change['output'] ?? null),
                    self::fields($change['format'] ?? null),
                    self::readTime($change['at'] ?? null, $clockShift),
                ),
                'shopping.update' => $this->updateShoppingLine(
                    $household,
                    self::readText($change['key'] ?? null),
                    self::readText($change['name'] ?? null),
                    array_intersect_key(self::fields($change['fields'] ?? null), array_flip(self::SHOPPING_FIELDS)),
                    self::readTime($change['at'] ?? null, $clockShift),
                ),
                'movement' => $this->createMovement($household, self::fields($change['movement'] ?? null)),
                default => throw new ChangeRefused('Cette modification est inconnue. Mettez Givre à jour.'),
            };
        } catch (SerializerException $exception) {
            throw new ChangeRefused('Cette modification est incomplète.', previous: $exception);
        } catch (ConflictHttpException $exception) {
            throw new ChangeRefused($exception->getMessage(), previous: $exception);
        }
    }

    /**
     * @param array<string, mixed> $fields
     */
    private function createItem(Household $household, array $fields): ?string
    {
        $wanted = $this->findCompartment($household, $fields['compartment'] ?? null);
        // Le tiroir a pu être retiré pendant que l'appareil était hors ligne : le produit, lui, est bien au congélateur.
        $compartment = $wanted ?? $household->getFreezers()[0]?->getCompartments()[0] ?? throw new ChangeRefused('Ajoutez d’abord un congélateur.');

        $item = $this->items->create($this->read(NewItem::class, $fields, ['compartment' => $compartment]));

        return null === $wanted ? \sprintf('Le tiroir choisi a été retiré. « %s » est dans %s.', $item->getName(), self::place($item)) : null;
    }

    /**
     * @param array<string, mixed> $fields
     */
    private function createMovement(Household $household, array $fields): null
    {
        $this->movements->create($this->read(NewMovement::class, $fields, ['item' => $this->findItem($household, $fields['item'] ?? null)]));

        return null;
    }

    /**
     * Pour chaque champ, la modification la plus récente gagne, même si elle arrive en premier.
     *
     * @param array<string, mixed> $fields
     */
    private function updateItem(Item $item, array $fields, \DateTimeImmutable $at): ?string
    {
        // Une horloge en avance ne doit pas gagner sur les modifications à venir.
        $at = min($at, new \DateTimeImmutable());

        /** @var array{refused: string|null, adjusted: string|null} $result */
        $result = $this->entityManager->wrapInTransaction(function () use ($item, $fields, $at): array {
            // Deux modifications simultanées passent l'une après l'autre : la seconde voit l'heure de la première.
            $this->entityManager->refresh($item, LockMode::PESSIMISTIC_WRITE);
            $fields = array_filter($fields, static fn (string $field): bool => !$item->wasEditedAfter($field, $at), \ARRAY_FILTER_USE_KEY);

            $adjusted = null;
            if (isset($fields['compartment']) && null === $this->findCompartment($item->getHousehold(), $fields['compartment'])) {
                unset($fields['compartment']);
                $adjusted = \sprintf('Le tiroir choisi a été retiré. « %s » reste dans %s.', $item->getName(), self::place($item));
            }

            $refused = $this->fill($item, $fields, 'item:write');
            if (null !== $refused) {
                // Sans cela, les valeurs refusées seraient enregistrées à la fin de la transaction.
                $this->entityManager->refresh($item);

                return ['refused' => $refused, 'adjusted' => null];
            }
            foreach (array_keys($fields) as $field) {
                $item->markEdited($field, $at);
            }

            return ['refused' => null, 'adjusted' => $adjusted];
        });

        return null === $result['refused'] ? $result['adjusted'] : throw new ChangeRefused($result['refused']);
    }

    /**
     * Le réglage le plus récent d'une sortie remplace l'autre en entier : des mesures mélangées ne tiendraient pas ensemble.
     *
     * @param class-string<SheetFormat|ThermalFormat> $class
     * @param array<string, mixed>                    $fields
     */
    private function updateLabelFormat(Household $household, string $class, array $fields, \DateTimeImmutable $at): null
    {
        $format = $this->read($class, $fields, []);
        $this->entityManager->wrapInTransaction(function () use ($household, $format, $at): void {
            $this->entityManager->refresh($household, LockMode::PESSIMISTIC_WRITE);
            $household->setLabelFormat($format, min($at, new \DateTimeImmutable()));
        });

        return null;
    }

    /**
     * Comme pour un article, la modification la plus récente gagne champ par champ. La ligne naît à la première.
     *
     * @param array<string, mixed> $fields
     */
    private function updateShoppingLine(Household $household, string $key, string $name, array $fields, \DateTimeImmutable $at): null
    {
        $at = min($at, new \DateTimeImmutable());
        /** @var string|null $refused */
        $refused = $this->entityManager->wrapInTransaction(function () use ($household, $key, $name, $fields, $at): ?string {
            // Deux appareils peuvent noter le même produit en même temps : le second attend, puis trouve la ligne du premier.
            $this->entityManager->refresh($household, LockMode::PESSIMISTIC_WRITE);
            $known = $this->entityManager->getRepository(ShoppingLine::class)->findOneBy(['household' => $household, 'key' => $key]);
            if (null !== $known) {
                $this->entityManager->refresh($known);
            }
            $line = $known ?? new ShoppingLine($household, $key, $name);
            $fields = array_filter($fields, static fn (string $field): bool => !$line->wasEditedAfter($field, $at), \ARRAY_FILTER_USE_KEY);

            $refused = $this->fill($line, $fields, 'shopping:write');
            if (null !== $refused) {
                if (null !== $known) {
                    $this->entityManager->refresh($known);
                }

                return $refused;
            }
            foreach (array_keys($fields) as $field) {
                $line->markEdited($field, $at);
            }
            $this->entityManager->persist($line);

            return null;
        });

        return null === $refused ? null : throw new ChangeRefused($refused);
    }

    /**
     * @return class-string<SheetFormat|ThermalFormat>
     */
    private static function readLabelOutput(mixed $value): string
    {
        return match ($value) {
            SheetFormat::OUTPUT => SheetFormat::class,
            ThermalFormat::OUTPUT => ThermalFormat::class,
            default => throw new ChangeRefused('Cette modification est inconnue. Mettez Givre à jour.'),
        };
    }

    /**
     * Modifie une entité comme le ferait un PATCH.
     *
     * @param array<string, mixed> $fields
     *
     * @return string|null la raison d'un refus
     */
    private function fill(Item|ShoppingLine $entity, array $fields, string $group): ?string
    {
        try {
            $this->denormalizer->denormalize($fields, $entity::class, 'json', [
                AbstractNormalizer::OBJECT_TO_POPULATE => $entity,
                AbstractNormalizer::GROUPS => [$group],
            ]);
        } catch (SerializerException) {
            return 'Cette modification est incomplète.';
        }

        $violations = $this->validator->validate($entity);

        return 0 === \count($violations) ? null : (string) $violations->get(0)->getMessage();
    }

    /**
     * Lit et vérifie une création, comme l'API le fait pour le corps d'une requête.
     *
     * @template T of object
     *
     * @param class-string<T>       $class
     * @param array<string, mixed>  $fields
     * @param array<string, object> $relations déjà lues, à la place des adresses reçues
     *
     * @return T
     */
    private function read(string $class, array $fields, array $relations): object
    {
        $data = $this->denormalizer->denormalize(array_diff_key($fields, $relations), $class, 'json', [
            AbstractNormalizer::DEFAULT_CONSTRUCTOR_ARGUMENTS => [$class => $relations],
        ]);
        \assert($data instanceof $class);

        $violations = $this->validator->validate($data);

        return 0 === \count($violations) ? $data : throw new ChangeRefused((string) $violations->get(0)->getMessage());
    }

    private function findItem(Household $household, mixed $iri): Item
    {
        $item = $this->find(Item::class, $iri);

        return null !== $item && $item->getHousehold() === $household ? $item : throw new ChangeRefused('Ce produit n’existe pas ou plus.');
    }

    private function findCompartment(Household $household, mixed $iri): ?Compartment
    {
        $compartment = $this->find(Compartment::class, $iri);

        return $compartment?->getFreezer()->getHousehold() === $household ? $compartment : null;
    }

    /**
     * Lu comme par l'API : une donnée d'un foyer dont la personne n'est pas membre est introuvable.
     *
     * @template T of object
     *
     * @param class-string<T> $class
     *
     * @return T|null
     */
    private function find(string $class, mixed $iri): ?object
    {
        $id = \is_string($iri) ? basename($iri) : '';

        return Uuid::isValid($id) ? $this->resources->find($class, Uuid::fromString($id)) : null;
    }

    /**
     * @return array<string, mixed>
     */
    private static function fields(mixed $value): array
    {
        return \is_array($value) ? array_filter($value, is_string(...), \ARRAY_FILTER_USE_KEY) : [];
    }

    private static function readText(mixed $value): string
    {
        return \is_string($value) ? trim($value) : '';
    }

    /**
     * L'heure du serveur à laquelle le changement a eu lieu.
     */
    private static function readTime(mixed $value, \DateInterval $clockShift): \DateTimeImmutable
    {
        try {
            $time = \is_string($value) ? new \DateTimeImmutable($value)->add($clockShift) : null;
        } catch (\DateMalformedStringException) {
            $time = null;
        }

        return null !== $time && PlausibleDate::accepts($time) ? $time : throw new ChangeRefused('Cette modification n’a pas d’heure.');
    }

    private static function place(Item $item): string
    {
        return $item->getCompartment()->getFreezer()->getName().', '.$item->getCompartment()->getName();
    }
}
