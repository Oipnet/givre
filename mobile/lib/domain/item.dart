/// Un lot : ce qui a été rangé en une fois, avec ses dates.
/// Le serveur envoie d'autres champs. Seuls ceux que l'appli utilise sont lus.
class Item {
  const Item({
    required this.id,
    required this.compartmentId,
    required this.name,
    required this.frozenOn,
    required this.bestBefore,
    required this.quantity,
  });

  factory Item.fromJson(Map<String, dynamic> json) => Item(
    id: json['id'] as String,
    compartmentId: json['compartmentId'] as String,
    name: json['name'] as String,
    frozenOn: json['frozenOn'] as String,
    bestBefore: json['bestBefore'] as String,
    quantity: json['quantity'] as int,
  );

  final String id;
  final String compartmentId;
  final String name;

  /// AAAA-MM-JJ : ces dates se comparent comme du texte.
  final String frozenOn;
  final String bestBefore;
  final int quantity;
}
