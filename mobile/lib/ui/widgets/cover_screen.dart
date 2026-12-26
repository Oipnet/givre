import 'dart:math';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../theme.dart';
import 'freezer_drawing.dart';

/// Écran vu avant la connexion : le nom de l'appli et un congélateur ouvert, puis [children].
/// Le dessin prend la place qui reste ; quand le clavier s'ouvre, l'écran défile.
class CoverScreen extends StatelessWidget {
  const CoverScreen({super.key, required this.children, this.compact = false});

  final List<Widget> children;

  /// Un dessin moins haut, pour un écran qui a beaucoup à dire.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final colors = GivreColors.of(context);

    return AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        body: CustomScrollView(
          slivers: [
            SliverFillRemaining(
              hasScrollBody: false,
              child: Column(
                children: [
                  Expanded(
                    child: ColoredBox(
                      color: colors.entete,
                      child: _cover(context),
                    ),
                  ),
                  SafeArea(
                    top: false,
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 448),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: children,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _cover(BuildContext context) => Column(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 24,
    children: [
      SafeArea(
        bottom: false,
        minimum: const EdgeInsets.only(top: 32),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24),
          child: DefaultTextStyle.merge(
            style: const TextStyle(color: GivreColors.enteteEncre),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 12,
              children: [
                Semantics(
                  header: true,
                  child: const Text(
                    'Givre',
                    style: TextStyle(
                      fontSize: 60,
                      height: 1,
                      letterSpacing: -3,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const Text(
                  'Sachez ce qu’il reste sans ouvrir la porte.',
                  style: TextStyle(fontSize: 20, height: 1.4),
                ),
              ],
            ),
          ),
        ),
      ),
      SizedBox(
        height: min(
          360,
          MediaQuery.sizeOf(context).height * (compact ? 0.15 : 0.3),
        ),
        child: const FreezerDrawing(),
      ),
    ],
  );
}
