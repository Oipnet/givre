<?php

declare(strict_types=1);

namespace App\ApiResource;

use Symfony\Component\Validator\Constraints as Assert;
use Symfony\Component\Validator\Context\ExecutionContextInterface;

/**
 * Photo à enregistrer, à la place de la précédente. Le navigateur l'a déjà réduite et débarrassée de ses métadonnées.
 */
final readonly class NewItemPhoto
{
    /**
     * Un tiers de plus que l'image, à cause du base64.
     */
    private const int MAX_LENGTH = 2_800_000;

    public function __construct(
        #[Assert\NotBlank(message: 'Il manque la photo.')]
        #[Assert\Length(max: self::MAX_LENGTH, maxMessage: 'Cette photo est trop lourde.')]
        public string $content = '',
    ) {
    }

    public function decode(): string
    {
        return (string) base64_decode($this->content, true);
    }

    #[Assert\Callback]
    public function checkFormat(ExecutionContextInterface $context): void
    {
        if ('' === $this->content || \strlen($this->content) > self::MAX_LENGTH) {
            return;
        }

        $size = @getimagesizefromstring($this->decode());
        if (false === $size || \IMAGETYPE_JPEG !== $size[2]) {
            $context->buildViolation('La photo doit être une image JPEG.')->atPath('content')->addViolation();
        }
    }
}
