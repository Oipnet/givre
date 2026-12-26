import 'package:material_ui/material_ui.dart';

import '../../domain/deadline.dart';
import '../../domain/freezer.dart';
import '../../domain/stock.dart';
import '../theme.dart';

/// Un tiroir, avec sa poignée, et ce qu'il contient.
class CompartmentCard extends StatelessWidget {
  const CompartmentCard({
    super.key,
    required this.compartment,
    required this.lines,
    required this.onTakeOut,
  });

  final Compartment compartment;
  final List<StockLine> lines;
  final ValueChanged<LineKey> onTakeOut;

  @override
  Widget build(BuildContext context) {
    final colors = GivreColors.of(context);
    const shape = BorderRadius.vertical(
      top: Radius.circular(12),
      bottom: Radius.circular(24),
    );

    // Le bord du tiroir dépasse en haut, derrière la façade.
    return DecoratedBox(
      decoration: BoxDecoration(color: colors.poignee, borderRadius: shape),
      child: Container(
        margin: const EdgeInsets.only(top: 5),
        padding: const EdgeInsets.fromLTRB(8, 10, 12, 0),
        decoration: BoxDecoration(color: colors.tiroir, borderRadius: shape),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Semantics(
                header: true,
                child: Text(
                  compartment.name,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w500,
                    color: colors.discret,
                  ),
                ),
              ),
            ),
            if (lines.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 8,
                  vertical: 14,
                ),
                child: Text(
                  'C’est vide.',
                  style: TextStyle(fontSize: 16, color: colors.discret),
                ),
              ),
            for (final line in lines)
              _StockLineRow(line, onTakeOut: () => onTakeOut(line.key)),
            const SizedBox(height: 8),
            Center(
              child: Container(
                width: 112,
                height: 12,
                decoration: BoxDecoration(
                  color: colors.poignee,
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(12),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StockLineRow extends StatelessWidget {
  const _StockLineRow(this.line, {required this.onTakeOut});

  final StockLine line;
  final VoidCallback onTakeOut;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 72),
    child: Row(
      spacing: 12,
      children: [
        // Un lecteur d'écran lit la ligne d'un trait, « 3, Soupe, Encore 9 j », puis le bouton.
        Expanded(child: MergeSemantics(child: _description())),
        _takeOutButton(context),
      ],
    ),
  );

  Widget _description() => Row(
    spacing: 12,
    children: [
      ConstrainedBox(
        constraints: const BoxConstraints(minWidth: 36),
        child: Text(
          '${line.quantity}',
          textAlign: TextAlign.center,
          style: const TextStyle(
            fontSize: 30,
            height: 1,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      Expanded(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 4,
            children: [
              Text(
                line.name,
                style: const TextStyle(
                  fontSize: 18,
                  height: 1.25,
                  fontWeight: FontWeight.w600,
                ),
              ),
              _DeadlineBadge(deadline(line.bestBefore, DateTime.now())),
            ],
          ),
        ),
      ),
    ],
  );

  Widget _takeOutButton(BuildContext context) {
    final colors = GivreColors.of(context);

    return TextButton(
      onPressed: line.quantity > 0 ? onTakeOut : null,
      style: TextButton.styleFrom(
        minimumSize: const Size(60, 56),
        padding: const EdgeInsets.symmetric(horizontal: 8),
        backgroundColor: colors.touche,
        foregroundColor: colors.toucheEncre,
        disabledBackgroundColor: colors.touche.withValues(alpha: 0.5),
        disabledForegroundColor: colors.toucheEncre.withValues(alpha: 0.5),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        textStyle: const TextStyle(
          fontFamily: 'Lexend',
          fontSize: 20,
          fontWeight: FontWeight.w600,
        ),
      ),
      child: Text('−1', semanticsLabel: 'Sortir 1 ${line.name}'),
    );
  }
}

class _DeadlineBadge extends StatelessWidget {
  const _DeadlineBadge(this.deadline);

  final Deadline deadline;

  @override
  Widget build(BuildContext context) {
    final colors = GivreColors.of(context);
    final (background, ink) = switch (deadline.freshness) {
      Freshness.good => (null, colors.discret),
      Freshness.soon => (GivreColors.bientot, GivreColors.bientotEncre),
      Freshness.over => (colors.depasse, colors.depasseEncre),
    };

    return Container(
      padding: background == null
          ? null
          : const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        deadline.text,
        style: TextStyle(
          fontSize: 14,
          color: ink,
          fontWeight: background == null ? null : FontWeight.w600,
        ),
      ),
    );
  }
}
