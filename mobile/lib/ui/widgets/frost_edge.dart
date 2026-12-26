import 'package:material_ui/material_ui.dart';

import '../theme.dart';

/// Bord de givre sous un en-tête bleu : la vague de `UxGivre.vue`, étirée sur la largeur.
class FrostEdge extends StatelessWidget {
  const FrostEdge({super.key});

  @override
  Widget build(BuildContext context) => CustomPaint(
    size: const Size(double.infinity, 40),
    painter: _FrostPainter(GivreColors.of(context).fond),
  );
}

class _FrostPainter extends CustomPainter {
  const _FrostPainter(this.color);

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final wave = Path()
      ..moveTo(0, 40)
      ..lineTo(0, 24)
      ..cubicTo(14, 20, 22, 25, 34, 19)
      ..cubicTo(47, 12, 55, 17, 68, 20)
      ..cubicTo(84, 24, 92, 9, 110, 7)
      ..cubicTo(128, 5, 136, 18, 152, 20)
      ..cubicTo(170, 22, 178, 14, 194, 16)
      ..cubicTo(212, 18, 220, 27, 238, 24)
      ..cubicTo(256, 21, 262, 6, 282, 5)
      ..cubicTo(300, 4, 308, 17, 324, 20)
      ..cubicTo(342, 23, 352, 12, 366, 13)
      ..cubicTo(378, 14, 384, 19, 390, 18)
      ..lineTo(390, 40)
      ..close();
    canvas
      ..scale(size.width / 390, size.height / 40)
      ..drawPath(wave, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_FrostPainter oldDelegate) => oldDelegate.color != color;
}
