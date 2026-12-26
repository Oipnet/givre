import 'freezer.dart';
import 'item.dart';
import 'text.dart';

/// Ce que contiennent les congélateurs d'un foyer.
class Stock {
  Stock({required this.freezers, required List<Item> items})
    : _lines = _byCompartment(items);

  final List<Freezer> freezers;
  final Map<String, List<StockLine>> _lines;

  /// Les produits d'un emplacement, le plus urgent en premier.
  List<StockLine> linesIn(Compartment compartment) =>
      _lines[compartment.id] ?? const [];
}

/// Un produit dans un tiroir : la ligne qu'on voit. Derrière elle, un lot par ajout, chacun avec ses dates.
/// Les règles sont celles du site (`front/app/lib/stock.ts`).
class StockLine {
  /// [lots] n'est jamais vide, et le plus urgent est en premier : c'est lui qui donne son nom et sa date à la ligne.
  const StockLine(this.lots);

  final List<Item> lots;

  String get name => lots.first.name;
  String get bestBefore => lots.first.bestBefore;
  int get quantity => lots.fold(0, (total, lot) => total + lot.quantity);
}

Map<String, List<StockLine>> _byCompartment(List<Item> items) {
  // « Steak haché » et « Steaks hachés » dans le même tiroir sont le même produit.
  final groups = <(String, String), List<Item>>{};
  for (final item in items.where((item) => item.quantity > 0)) {
    groups
        .putIfAbsent((item.compartmentId, singular(item.name)), () => [])
        .add(item);
  }

  final compartments = <String, List<StockLine>>{};
  for (final MapEntry(key: (compartmentId, _), value: lots) in groups.entries) {
    compartments
        .putIfAbsent(compartmentId, () => [])
        .add(StockLine(lots..sort(_byUrgency)));
  }
  for (final lines in compartments.values) {
    lines.sort(
      (a, b) => _firstDifference([
        a.bestBefore.compareTo(b.bestBefore),
        normalize(a.name).compareTo(normalize(b.name)),
      ]),
    );
  }
  return compartments;
}

int _byUrgency(Item a, Item b) => _firstDifference([
  a.bestBefore.compareTo(b.bestBefore),
  a.frozenOn.compareTo(b.frozenOn),
  a.id.compareTo(b.id),
]);

int _firstDifference(List<int> comparisons) =>
    comparisons.firstWhere((result) => result != 0, orElse: () => 0);
