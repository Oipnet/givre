import '../domain/freezer.dart';
import '../domain/item.dart';
import '../domain/stock.dart';
import 'givre_api.dart';

class StockRepository {
  const StockRepository(this._api);

  final GivreApi _api;

  /// Le stock du foyer de la personne connectée, le premier si elle en a plusieurs, comme sur le site.
  /// `null` si elle n'en a pas encore.
  Future<Stock?> load() async {
    final households = await _list('/api/households');
    if (households.isEmpty) return null;

    final household = '/api/households/${households.first['id']}';
    // Les deux demandes partent ensemble : l'écran attend la plus lente, pas la somme.
    final [freezers, items] = await Future.wait([
      _list('$household/freezers'),
      _list('$household/items'),
    ]);
    return Stock(
      freezers: freezers.map(Freezer.fromJson).toList(),
      items: items.map(Item.fromJson).toList(),
    );
  }

  Future<List<Map<String, dynamic>>> _list(String path) async =>
      ((await _api.get(path))! as List).cast<Map<String, dynamic>>();
}
