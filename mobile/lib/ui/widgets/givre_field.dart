import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Champ de saisie, avec son libellé au-dessus et son erreur ou son aide en dessous.
class GivreField extends StatelessWidget {
  const GivreField({
    super.key,
    required this.label,
    required this.controller,
    this.help,
    this.error,
    this.keyboardType,
    this.autofillHints,
    this.obscure = false,
    this.onSubmitted,
  });

  final String label;
  final TextEditingController controller;
  final String? help;
  final String? error;
  final TextInputType? keyboardType;
  final Iterable<String>? autofillHints;
  final bool obscure;

  /// Appelé par la touche « OK » du clavier. Sans lui, elle passe au champ suivant.
  final VoidCallback? onSubmitted;

  @override
  Widget build(BuildContext context) {
    final colors = GivreColors.of(context);

    OutlineInputBorder border(Color color) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(16),
      borderSide: BorderSide(color: color, width: 2),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 8,
      children: [
        // Le champ porte déjà ce libellé pour un lecteur d'écran.
        ExcludeSemantics(
          child: Text(
            label,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500),
          ),
        ),
        Semantics(
          label: label,
          child: TextField(
            controller: controller,
            keyboardType: keyboardType,
            autofillHints: autofillHints,
            obscureText: obscure,
            autocorrect: false,
            enableSuggestions: false,
            textInputAction: onSubmitted == null
                ? TextInputAction.next
                : TextInputAction.done,
            onSubmitted: onSubmitted == null ? null : (_) => onSubmitted!(),
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w500),
            decoration: InputDecoration(
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 16,
                vertical: 18,
              ),
              enabledBorder: border(colors.trait),
              focusedBorder: border(colors.action),
              errorBorder: border(colors.depasse),
              focusedErrorBorder: border(colors.depasse),
              helperText: help,
              helperMaxLines: 4,
              helperStyle: TextStyle(fontSize: 16, color: colors.discret),
              errorText: error,
              errorMaxLines: 4,
              errorStyle: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w500,
                color: colors.depasse,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
