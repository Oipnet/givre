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
  });

  final Compartment compartment;
  final List<StockLine> lines;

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
            for (final line in lines) _StockLineRow(line),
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
  const _StockLineRow(this.line);

  final StockLine line;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(minHeight: 72),
    // Un lecteur d'écran lit la ligne d'un trait : « 3, Soupe, Encore 9 j ».
    child: MergeSemantics(
      child: Row(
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
      ),
    ),
  );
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
