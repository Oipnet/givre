import 'package:material_ui/material_ui.dart';

import '../../domain/freezer.dart';
import '../theme.dart';

/// Choix d'un congélateur, dans l'en-tête bleu. Les onglets défilent s'ils ne tiennent pas en largeur.
class FreezerTabs extends StatelessWidget {
  const FreezerTabs({
    super.key,
    required this.freezers,
    required this.chosen,
    required this.onChosen,
  });

  final List<Freezer> freezers;
  final Freezer chosen;
  final ValueChanged<Freezer> onChosen;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsets.symmetric(horizontal: 12),
    child: Row(
      spacing: 6,
      children: [for (final freezer in freezers) _tab(context, freezer)],
    ),
  );

  Widget _tab(BuildContext context, Freezer freezer) {
    final colors = GivreColors.of(context);
    final selected = freezer.id == chosen.id;

    return Semantics(
      selected: selected,
      child: TextButton(
        onPressed: () => onChosen(freezer),
        style: TextButton.styleFrom(
          minimumSize: const Size(64, 56),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          backgroundColor: selected ? colors.fond : colors.onglet,
          foregroundColor: selected ? colors.encre : GivreColors.enteteEncre,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          textStyle: const TextStyle(
            fontFamily: 'Lexend',
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
        child: Text(freezer.name),
      ),
    );
  }
}
