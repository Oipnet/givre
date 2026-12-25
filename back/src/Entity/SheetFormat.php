<?php

declare(strict_types=1);

namespace App\Entity;

use Symfony\Component\Validator\Constraints as Assert;

/**
 * Une planche d'étiquettes A4, en millimètres. Les bornes sont celles de FORMAT_FIELDS (front/app/lib/label-formats.ts).
 */
#[Assert\Expression('this.fitsOnPage()', message: 'Ces étiquettes dépassent de la feuille A4.')]
final readonly class SheetFormat
{
    public const string OUTPUT = 'sheet';

    /**
     * Des marges arrondies peuvent dépasser d'un rien.
     */
    private const float TOLERANCE = 0.05;

    public function __construct(
        #[Assert\Range(min: 1, max: 20)]
        public int $columns,
        #[Assert\Range(min: 1, max: 40)]
        public int $rows,
        #[Assert\Range(min: 10, max: 210)]
        public float $width,
        #[Assert\Range(min: 10, max: 297)]
        public float $height,
        #[Assert\PositiveOrZero]
        public float $marginTop,
        #[Assert\PositiveOrZero]
        public float $marginLeft,
        #[Assert\PositiveOrZero]
        public float $gapX,
        #[Assert\PositiveOrZero]
        public float $gapY,
    ) {
    }

    /**
     * @return array<string, int|float>
     */
    public function toArray(): array
    {
        return [
            'columns' => $this->columns,
            'rows' => $this->rows,
            'width' => $this->width,
            'height' => $this->height,
            'marginTop' => $this->marginTop,
            'marginLeft' => $this->marginLeft,
            'gapX' => $this->gapX,
            'gapY' => $this->gapY,
        ];
    }

    public function fitsOnPage(): bool
    {
        return $this->marginLeft + $this->columns * $this->width + ($this->columns - 1) * $this->gapX <= 210 + self::TOLERANCE + 1e-9
            && $this->marginTop + $this->rows * $this->height + ($this->rows - 1) * $this->gapY <= 297 + self::TOLERANCE + 1e-9;
    }
}
