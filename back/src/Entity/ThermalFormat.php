<?php

declare(strict_types=1);

namespace App\Entity;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Une étiquette de rouleau, en millimètres. Les bornes sont celles de FORMAT_FIELDS (front/app/lib/label-formats.ts).
 */
final readonly class ThermalFormat
{
    public const string OUTPUT = 'thermal';

    public function __construct(
        #[Assert\Range(min: 10, max: 300)]
        public float $width,
        #[Assert\Range(min: 10, max: 300)]
        public float $height,
        #[Assert\Range(min: 0, max: 20)]
        public float $padding,
    ) {
    }

    /**
     * @return array<string, int|float>
     */
    public function toArray(): array
    {
        return ['width' => $this->width, 'height' => $this->height, 'padding' => $this->padding];
    }
}
