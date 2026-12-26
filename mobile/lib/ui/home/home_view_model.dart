import 'package:flutter/foundation.dart';

import '../../data/session_repository.dart';
import '../../data/stock_repository.dart';
import '../../domain/freezer.dart';
import '../../domain/stock.dart';
import '../submission.dart';

class HomeViewModel extends ChangeNotifier with Submission {
  HomeViewModel(this._sessions, this._stocks);

  final SessionRepository _sessions;
  final StockRepository _stocks;

  /// Vrai dès que le serveur a répondu une fois : avant, un tiroir vide serait un mensonge.
  bool _loaded = false;
  bool get loaded => _loaded;

  /// `null` si la personne n'a pas de foyer.
  Stock? _stock;
  Stock? get stock => _stock;

  String? _chosenId;

  /// Le congélateur affiché : celui de l'onglet choisi, ou le premier. `null` s'il n'y en a pas.
  Freezer? get freezer {
    final freezers = _stock?.freezers ?? const [];
    return freezers.where((it) => it.id == _chosenId).firstOrNull ??
        freezers.firstOrNull;
  }

  void choose(Freezer freezer) {
    _chosenId = freezer.id;
    notifyListeners();
  }

  /// Relit le stock. Si le serveur ne répond pas, le précédent reste affiché.
  Future<void> refresh() => submit(() async {
    _stock = await _stocks.load();
    _loaded = true;
  });

  Future<void> signOut() => submit(_sessions.signOut);
}
