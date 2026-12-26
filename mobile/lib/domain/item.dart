import 'dart:math';

/// Un lot : ce qui a été rangé en une fois, avec ses dates.
/// Le serveur envoie d'autres champs. Seuls ceux que l'appli utilise sont lus.
class Item {
  const Item({
    required this.id,
    required this.compartmentId,
    required this.name,
    required this.frozenOn,
    required this.bestBefore,
    required this.balance,
  });

  factory Item.fromJson(Map<String, dynamic> json) => Item(
    id: json['id'] as String,
    compartmentId: json['compartmentId'] as String,
    name: json['name'] as String,
    frozenOn: json['frozenOn'] as String,
    bestBefore: json['bestBefore'] as String,
    balance: json['balance'] as int,
  );

  final String id;
  final String compartmentId;
  final String name;

  /// AAAA-MM-JJ : ces dates se comparent comme du texte.
  final String frozenOn;
  final String bestBefore;

  /// Somme exacte des mouvements. Négative si deux téléphones ont sorti la même dernière unité.
  final int balance;

  /// Ce qu'on montre.
  int get quantity => max(0, balance);

  Item moved(int quantity) => Item(
    id: id,
    compartmentId: compartmentId,
    name: name,
    frozenOn: frozenOn,
    bestBefore: bestBefore,
    balance: balance + quantity,
  );
}
