import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Bouton sur toute la largeur, assez haut pour des gants. [discreet] pour une action secondaire.
/// Sans [onPressed], il est désactivé.
class GivreButton extends StatelessWidget {
  const GivreButton(
    this.label, {
    super.key,
    required this.onPressed,
    this.discreet = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool discreet;

  @override
  Widget build(BuildContext context) {
    final colors = GivreColors.of(context);
    final ink = discreet ? colors.toucheEncre : colors.actionEncre;

    return TextButton(
      onPressed: onPressed,
      style: TextButton.styleFrom(
        minimumSize: Size.fromHeight(discreet ? 56 : 64),
        backgroundColor: discreet ? null : colors.action,
        foregroundColor: ink,
        disabledBackgroundColor: discreet
            ? null
            : colors.action.withValues(alpha: 0.6),
        disabledForegroundColor: ink,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        textStyle: TextStyle(
          fontFamily: 'Lexend',
          fontSize: discreet ? 16 : 18,
          fontWeight: FontWeight.w600,
        ),
      ),
      child: Text(label, textAlign: TextAlign.center),
    );
  }
}
