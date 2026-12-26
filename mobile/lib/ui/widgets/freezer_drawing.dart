import 'dart:math';

import 'package:material_ui/material_ui.dart';

/// Un congélateur ouvert, décoratif : le dessin de `UxDessinCongelateur.vue`, dans le même repère.
class FreezerDrawing extends StatelessWidget {
  const FreezerDrawing({super.key});

  @override
  Widget build(BuildContext context) => const ExcludeSemantics(
    child: CustomPaint(painter: _FreezerPainter(), size: Size.infinite),
  );
}

class _FreezerPainter extends CustomPainter {
  const _FreezerPainter();

  static const _drawing = Size(390, 370);
  static const _white = Color(0xFFFFFFFF);

  @override
  void paint(Canvas canvas, Size size) {
    // Le dessin remplit toute la place, centré, et déborde en bas ou sur les côtés.
    final scale = max(
      size.width / _drawing.width,
      size.height / _drawing.height,
    );
    canvas
      ..clipRect(Offset.zero & size)
      ..translate((size.width - _drawing.width * scale) / 2, 0)
      ..scale(scale);

    void fill(Path path, Color color) =>
        canvas.drawPath(path, Paint()..color = color);
    void box(double x, double y, double width, double height, Color color) =>
        fill(Path()..addRect(Rect.fromLTWH(x, y, width, height)), color);
    void circle(double x, double y, double radius, Color color) =>
        canvas.drawCircle(Offset(x, y), radius, Paint()..color = color);

    // La caisse, puis le givre au plafond.
    fill(
      Path()..addRRect(
        RRect.fromRectAndCorners(
          const Rect.fromLTWH(56, 40, 278, 330),
          topLeft: const Radius.circular(14),
          topRight: const Radius.circular(14),
        ),
      ),
      const Color(0xFFF4FBFF),
    );
    box(76, 60, 238, 310, const Color(0xFF9CCBEA));
    fill(
      Path()
        ..moveTo(76, 60)
        ..lineTo(314, 60)
        ..lineTo(314, 86)
        ..cubicTo(296, 98, 284, 84, 262, 92)
        ..cubicTo(240, 102, 226, 84, 204, 92)
        ..cubicTo(180, 100, 168, 82, 144, 94)
        ..cubicTo(120, 102, 98, 84, 76, 96)
        ..close(),
      _white,
    );

    void drawer(double top) {
      fill(
        Path()..addRRect(
          RRect.fromRectAndCorners(
            Rect.fromLTWH(84, top, 222, 74),
            bottomLeft: const Radius.circular(12),
            bottomRight: const Radius.circular(12),
          ),
        ),
        const Color(0xDBDDF1FD),
      );
      box(84, top, 222, 8, _white);
      fill(
        Path()..addRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(158, top + 34, 74, 13),
            const Radius.circular(6.5),
          ),
        ),
        const Color(0xFF6FAFD8),
      );
    }

    // Des boîtes dans le premier tiroir.
    box(106, 118, 52, 50, const Color(0xFFE8523F));
    box(106, 118, 52, 14, _white);
    box(170, 108, 44, 60, const Color(0xFF2F8F5B));
    circle(192, 138, 13, const Color(0xFFA9E07F));
    box(226, 126, 62, 42, const Color(0xFFFFC22E));
    box(226, 140, 62, 10, _white);
    drawer(146);

    // Des fruits et un plat étiqueté dans le deuxième.
    circle(126, 262, 26, const Color(0xFFC9447A));
    circle(162, 268, 20, const Color(0xFFE0709B));
    box(196, 240, 86, 50, const Color(0xFFF1E3C8));
    box(206, 250, 40, 5, const Color(0xFF7A5C32));
    box(206, 260, 54, 5, const Color(0xFF7A5C32));
    drawer(262);

    // La porte ouverte.
    fill(
      Path()..addPolygon(const [
        Offset(334, 54),
        Offset(390, 28),
        Offset(390, 370),
        Offset(334, 370),
      ], true),
      const Color(0xFFD3EAF8),
    );
    fill(
      Path()..addPolygon(const [
        Offset(334, 54),
        Offset(390, 28),
        Offset(390, 40),
        Offset(334, 66),
      ], true),
      _white,
    );
  }

  @override
  bool shouldRepaint(_FreezerPainter oldDelegate) => false;
}
