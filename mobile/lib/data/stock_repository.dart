import 'package:flutter/foundation.dart';

import '../domain/freezer.dart';
import '../domain/item.dart';
import '../domain/movement.dart';
import '../domain/session.dart';
import '../domain/stock.dart';
import '../domain/uuid.dart';
import 'givre_api.dart';
import 'givre_exception.dart';
import 'session_repository.dart';

/// Le stock du foyer, et les changements à envoyer au serveur.
///
/// Un changement se voit tout de suite, puis part au serveur. Sans réponse, il reste dans la file et repart au prochain
/// échange. Il n'y a qu'un échange à la fois : une lecture faite pendant un envoi pourrait contenir ce changement ou
/// non, et il serait compté deux fois ou pas du tout.
class StockRepository extends ChangeNotifier {
  StockRepository(this._api, SessionRepository sessions) {
    // Rien ne passe d'un compte à l'autre.
    sessions.addListener(() {
      if (sessions.session is SignedOut) _forget();
    });
  }

  final GivreApi _api;

  /// Le serveur demande quel appareil a fait le mouvement. Personne ne lit encore cette réponse :
  /// un identifiant par ouverture de l'appli suffit.
  final _device = uuidV7();

  /// Le dernier stock connu du serveur, `null` si la personne n'a pas de foyer.
  Stock? _saved;

  /// La file, dans l'ordre des gestes. Elle disparaît avec l'appli.
  final List<Movement> _waiting = [];

  bool _toRead = false;
  Future<void>? _running;

  /// Vrai dès que le serveur a répondu une fois : avant, un tiroir vide serait un mensonge.
  bool _loaded = false;
  bool get loaded => _loaded;

  /// Ce que montrent les écrans : le stock du serveur, plus la file.
  Stock? _stock;
  Stock? get stock => _stock;

  bool get hasUnsent => _waiting.isNotEmpty;

  /// Envoie la file, puis relit le stock.
  Future<void> refresh() {
    _toRead = true;
    return send();
  }

  /// Change le stock. Échoue avec une [GivreException] ; si [hasUnsent] est vrai, le changement n'est pas perdu.
  Future<void> move(List<Movement> movements) {
    _waiting.addAll(movements);
    _show();
    return send();
  }

  /// Envoie la file. Un appel fait pendant un échange le prolonge.
  Future<void> send() {
    if (_waiting.isEmpty && !_toRead) return Future.value();
    return _running ??= _exchange();
  }

  Future<void> _exchange() async {
    Refused? refusal;
    try {
      while (_waiting.isNotEmpty || _toRead) {
        if (_waiting.isEmpty) {
          _toRead = false;
          _saved = await _read();
          _loaded = true;
        } else {
          final movement = _waiting.first;
          try {
            await _api.post('/api/movements', {
              ...movement.toJson(),
              'device': _device,
            });
            _saved = _saved?.after(movement);
          } on Refused catch (error) {
            if (error.isTemporary) rethrow;
            // Le renvoyer ne servirait à rien, et bloquerait les suivants. Le stock a changé sans nous : on le relit.
            refusal = error;
            _toRead = true;
          }
          _waiting.remove(movement);
        }
        _show();
      }
    } finally {
      _toRead = false;
      _running = null;
    }
    if (refusal != null) throw refusal;
  }

  /// Le stock du foyer de la personne connectée, le premier si elle en a plusieurs, comme sur le site.
  Future<Stock?> _read() async {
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

  void _show() {
    _stock = _waiting.fold(_saved, (stock, movement) => stock?.after(movement));
    notifyListeners();
  }

  void _forget() {
    _waiting.clear();
    _saved = null;
    _loaded = false;
    _toRead = false;
    _show();
  }
}
