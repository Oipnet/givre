import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Message d'erreur d'un écran, lu tout de suite par un lecteur d'écran. Sans texte, rien ne s'affiche.
class GivreError extends StatelessWidget {
  const GivreError(this.text, {super.key});

  final String? text;

  @override
  Widget build(BuildContext context) => switch (text) {
    null || '' => const SizedBox.shrink(),
    final text => Semantics(
      liveRegion: true,
      child: Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Text(
          text,
          style: TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w500,
            color: GivreColors.of(context).depasse,
          ),
        ),
      ),
    ),
  };
}
