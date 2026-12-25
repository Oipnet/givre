<?php

declare(strict_types=1);

namespace App\ApiResource;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Link;
use ApiPlatform\Metadata\Post;
use App\Entity\Household;
use App\State\ParentProvider;
use App\State\SynchronizeProcessor;

/**
 * Réponse à un appareil : ce qui a changé dans le foyer depuis son dernier passage, ses propres changements compris.
 *
 * Un téléphone peut garder une ancienne version de l'appli plusieurs jours : ajouter un champ est permis,
 * en retirer un ou changer son sens ne l'est pas.
 */
#[ApiResource(operations: [
    new Post(
        uriTemplate: '/households/{householdId}/sync',
        uriVariables: ['householdId' => new Link(fromClass: Household::class)],
        status: 200,
        input: SyncRequest::class,
        provider: ParentProvider::class,
        processor: SynchronizeProcessor::class,
    ),
])]
final readonly class Synchronization
{
    /**
     * @param list<array{id: string, message: string}>                      $refused      changements refusés, à ne pas renvoyer
     * @param list<array{id: string, message: string}>                      $adjusted     changements enregistrés autrement que demandé
     * @param array<mixed>                                                  $items        articles changés, comme dans la liste du foyer
     * @param array<mixed>                                                  $movements    mouvements nouveaux, comme dans l'historique
     * @param array<mixed>                                                  $freezers     tous les congélateurs, dans l'ordre
     * @param list<array{output: string, format: array<string, int|float>}> $labelFormats formats d'étiquettes réglés par le foyer
     * @param array<mixed>                                                  $shopping     tout ce que le foyer a noté pour ses courses
     */
    public function __construct(
        /**
         * À renvoyer dans « since » la prochaine fois.
         */
        public string $cursor,
        /**
         * Vrai si tout est rendu : l'appareil remplace ce qu'il avait gardé.
         */
        public bool $reset,
        public array $refused,
        public array $adjusted,
        public array $items,
        public array $movements,
        public array $freezers,
        public array $labelFormats,
        public array $shopping,
    ) {
    }
}
