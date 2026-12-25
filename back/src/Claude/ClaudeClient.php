<?php

declare(strict_types=1);

namespace App\Claude;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Contracts\HttpClient\Exception\ExceptionInterface as HttpClientException;
use Symfony\Contracts\HttpClient\HttpClientInterface;

/**
 * Pose une question à Claude et rend sa réponse en JSON.
 *
 * Le schéma guide la réponse, mais ne garantit pas ses valeurs : c'est à l'appelant de les vérifier.
 */
final readonly class ClaudeClient
{
    private const string URL = 'https://api.anthropic.com/v1/messages';
    /**
     * Le modèle Claude le plus économique, et le plus rapide.
     */
    private const string MODEL = 'claude-haiku-5-5';

    public function __construct(
        private HttpClientInterface $httpClient,
        #[Autowire(env: 'ANTHROPIC_API_KEY')]
        #[\SensitiveParameter]
        private string $apiKey,
    ) {
    }

    /**
     * @param array<string, mixed> $schema  schéma JSON de la réponse
     * @param int                  $timeout en secondes
     * @param string|null          $photo   image JPEG en base64, sur laquelle porte la question
     *
     * @return array<mixed>
     *
     * @throws ClaudeUnavailable
     * @throws UnreadableAnswer
     */
    public function ask(string $instructions, string $question, array $schema, int $timeout, ?string $photo = null): array
    {
        if ('' === $this->apiKey) {
            throw new ClaudeUnavailable('ANTHROPIC_API_KEY n\'est pas renseignée.');
        }

        // L'image se place avant la question.
        $content = null === $photo ? $question : [
            ['type' => 'image', 'source' => ['type' => 'base64', 'media_type' => 'image/jpeg', 'data' => $photo]],
            ['type' => 'text', 'text' => $question],
        ];

        try {
            $answer = $this->httpClient->request('POST', self::URL, [
                'headers' => ['x-api-key' => $this->apiKey, 'anthropic-version' => '2026-10-21'],
                'json' => [
                    'model' => self::MODEL,
                    // Compte aussi la réflexion du modèle.
                    'max_tokens' => 8000,
                    'system' => $instructions,
                    'messages' => [['role' => 'user', 'content' => $content]],
                    'output_config' => ['effort' => 'low', 'format' => ['type' => 'json_schema', 'schema' => $schema]],
                ],
                'max_duration' => $timeout,
            ])->toArray();
        } catch (HttpClientException $exception) {
            throw new ClaudeUnavailable('Claude ne répond pas : '.$exception->getMessage(), previous: $exception);
        }

        return self::parse($answer);
    }

    /**
     * @param array<mixed> $answer la réponse de l'API
     *
     * @return array<mixed>
     */
    private static function parse(array $answer): array
    {
        // Une réponse coupée ou refusée n'a pas de JSON complet.
        if ('end_turn' !== ($answer['stop_reason'] ?? null)) {
            throw new UnreadableAnswer('Réponse incomplète.');
        }

        // La réflexion du modèle, si elle est là, précède le texte.
        $texts = array_filter(
            \is_array($answer['content'] ?? null) ? $answer['content'] : [],
            static fn (mixed $block): bool => \is_array($block) && 'text' === ($block['type'] ?? null),
        );
        $text = array_last($texts)['text'] ?? null;
        $data = \is_string($text) ? json_decode($text, true) : null;

        return \is_array($data) ? $data : throw new UnreadableAnswer('Réponse sans JSON.');
    }
}
