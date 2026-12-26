import 'dart:math';

final _random = Random.secure();

/// UUID v7 : il commence par l'heure, donc l'ordre alphabétique suit l'ordre de création.
/// Le serveur n'accepte que cette version pour un mouvement.
String uuidV7() {
  final time = DateTime.now().millisecondsSinceEpoch
      .toRadixString(16)
      .padLeft(12, '0');
  String random(int digits) =>
      [for (var i = 0; i < digits; i++) _random.nextInt(16).toRadixString(16)]
          .join();
  final variant = (8 + _random.nextInt(4)).toRadixString(16);

  return '${time.substring(0, 8)}-${time.substring(8)}-7${random(3)}-$variant${random(3)}-${random(12)}';
}
