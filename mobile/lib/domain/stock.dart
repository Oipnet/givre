import 'freezer.dart';
import 'item.dart';
import 'movement.dart';
import 'text.dart';

/// Ce que contiennent les congélateurs d'un foyer.
class Stock {
  Stock({required this.freezers, required this.items}) : _lines = _group(items);

  final List<Freezer> freezers;
  final List<Item> items;
  final Map<LineKey, StockLine> _lines;

  /// Les produits d'un emplacement, le plus urgent en premier.
  ///
  /// [kept] reste visible à zéro et garde sa place, même si sa date change avec le lot suivant : sinon, un deuxième
  /// appui rapide sur « −1 » toucherait la ligne voisine.
  List<StockLine> linesIn(Compartment compartment, {KeptLine? kept}) {
    String urgency(StockLine line) =>
        line.key == kept?.key ? kept!.bestBefore : line.bestBefore;

    return [
      for (final line in _lines.values)
        if (line.key.compartmentId == compartment.id &&
            (line.quantity > 0 || line.key == kept?.key))
          line,
    ]..sort(
      (a, b) => _firstDifference([
        urgency(a).compareTo(urgency(b)),
        normalize(a.name).compareTo(normalize(b.name)),
      ]),
    );
  }

  /// La ligne de ce produit, même s'il n'en reste plus.
  StockLine? line(LineKey key) => _lines[key];

  /// Le stock après ce mouvement.
  Stock after(Movement movement) => Stock(
    freezers: freezers,
    items: [
      for (final item in items)
        item.id == movement.itemId ? item.moved(movement.quantity) : item,
    ],
  );
}

/// Un produit dans un emplacement. « Steak haché » et « Steaks hachés » sont le même produit.
typedef LineKey = ({String compartmentId, String product});

/// La ligne d'où l'on vient de sortir une unité, avec la date qu'elle avait.
typedef KeptLine = ({LineKey key, String bestBefore});

/// Un produit dans un tiroir : la ligne qu'on voit. Derrière elle, un lot par ajout, chacun avec ses dates.
/// Les règles sont celles du site (`front/app/lib/stock.ts`).
class StockLine {
  const StockLine(this.key, this.lots);

  final LineKey key;

  /// Les lots en stock, le plus urgent en premier : c'est lui qui donne son nom et sa date à la ligne, et c'est de lui
  /// qu'on sort. Quand tout est sorti, il reste le dernier lot, à zéro.
  final List<Item> lots;

  String get name => lots.first.name;
  String get bestBefore => lots.first.bestBefore;
  int get quantity => lots.fold(0, (total, lot) => total + lot.quantity);
}

Map<LineKey, StockLine> _group(List<Item> items) {
  final groups = <LineKey, List<Item>>{};
  for (final item in items) {
    final key = (
      compartmentId: item.compartmentId,
      product: singular(item.name),
    );
    groups.putIfAbsent(key, () => []).add(item);
  }
  return groups.map((key, group) {
    group.sort(_byUrgency);
    final left = group.where((lot) => lot.quantity > 0).toList();
    return MapEntry(key, StockLine(key, left.isEmpty ? [group.last] : left));
  });
}

int _byUrgency(Item a, Item b) => _firstDifference([
  a.bestBefore.compareTo(b.bestBefore),
  a.frozenOn.compareTo(b.frozenOn),
  a.id.compareTo(b.id),
]);

int _firstDifference(List<int> comparisons) =>
    comparisons.firstWhere((result) => result != 0, orElse: () => 0);
