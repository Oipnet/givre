import 'package:material_ui/material_ui.dart';

/// Couleurs du site (`front/app/assets/css/main.css`), sous les mêmes noms.
class GivreColors extends ThemeExtension<GivreColors> {
  const GivreColors({
    required this.fond,
    required this.encre,
    required this.discret,
    required this.tiroir,
    required this.poignee,
    required this.touche,
    required this.toucheEncre,
    required this.entete,
    required this.onglet,
    required this.action,
    required this.actionEncre,
    required this.depasse,
    required this.depasseEncre,
    required this.trait,
  });

  static const clair = GivreColors(
    fond: Color(0xFFFFFFFF),
    encre: Color(0xFF071F33),
    discret: Color(0xFF46606F),
    tiroir: Color(0xFFDDEEF9),
    poignee: Color(0xFFBBDBEF),
    touche: Color(0xFFFFFFFF),
    toucheEncre: Color(0xFF0A3FB0),
    entete: Color(0xFF0B47C9),
    onglet: Color(0xFF0A3AA6),
    action: Color(0xFF0B47C9),
    actionEncre: Color(0xFFFFFFFF),
    depasse: Color(0xFFB81429),
    depasseEncre: Color(0xFFFFFFFF),
    trait: Color(0xFFC9DCE8),
  );

  static const sombre = GivreColors(
    fond: Color(0xFF06141F),
    encre: Color(0xFFEAF6FF),
    discret: Color(0xFF9DB8C8),
    tiroir: Color(0xFF0F2A3D),
    poignee: Color(0xFF1F4661),
    touche: Color(0xFF1B435E),
    toucheEncre: Color(0xFFD5EEFF),
    entete: Color(0xFF0A2C73),
    onglet: Color(0xFF071F54),
    action: Color(0xFF9AD4FF),
    actionEncre: Color(0xFF04233A),
    depasse: Color(0xFFFF8B8F),
    depasseEncre: Color(0xFF36000A),
    trait: Color(0xFF24465C),
  );

  /// Le texte posé sur [entete], dans les deux thèmes.
  static const enteteEncre = Color(0xFFFFFFFF);

  /// Un produit à finir, dans les deux thèmes.
  static const bientot = Color(0xFFFFC22E);
  static const bientotEncre = Color(0xFF2B1D00);

  static GivreColors of(BuildContext context) =>
      Theme.of(context).extension<GivreColors>()!;

  final Color fond;
  final Color encre;
  final Color discret;
  final Color tiroir;
  final Color poignee;
  final Color touche;
  final Color toucheEncre;
  final Color entete;
  final Color onglet;
  final Color action;
  final Color actionEncre;
  final Color depasse;
  final Color depasseEncre;
  final Color trait;

  @override
  GivreColors copyWith() => this;

  /// Le thème change d'un coup, sans fondu.
  @override
  GivreColors lerp(GivreColors? other, double t) =>
      other == null || t < 0.5 ? this : other;
}

ThemeData givreTheme(GivreColors colors, Brightness brightness) => ThemeData(
  fontFamily: 'Lexend',
  colorScheme: ColorScheme.fromSeed(
    seedColor: colors.action,
    brightness: brightness,
    primary: colors.action,
    onPrimary: colors.actionEncre,
    surface: colors.fond,
    onSurface: colors.encre,
    error: colors.depasse,
  ),
  extensions: [colors],
);
