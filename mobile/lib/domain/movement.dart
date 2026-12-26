import 'item.dart';
import 'uuid.dart';

/// Ce qui change le stock d'un lot. Le stock est la somme de ses mouvements : rien d'autre ne le modifie.
///
/// L'appli choisit [id]. Renvoyer le même mouvement est donc sans danger : le serveur le reconnaît et ne le compte
/// qu'une fois.
class Movement {
  Movement._({required this.itemId, required this.type, required this.quantity})
    : id = uuidV7(),
      occurredAt = DateTime.now().toUtc();

  /// Sort une unité d'un lot.
  factory Movement.exit(Item lot) =>
      Movement._(itemId: lot.id, type: 'exit', quantity: -1);

  /// Le mouvement contraire. Rien ne s'efface : l'historique garde les deux.
  Movement undo() =>
      Movement._(itemId: itemId, type: 'correction', quantity: -quantity);

  final String id;
  final String itemId;
  final String type;

  /// Signée : négative pour une sortie.
  final int quantity;
  final DateTime occurredAt;

  Map<String, Object?> toJson() => {
    'id': id,
    'itemId': itemId,
    'type': type,
    'quantity': quantity,
    'occurredAt': occurredAt.toIso8601String(),
  };
}
