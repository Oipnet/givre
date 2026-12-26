import 'dart:async';

import 'package:flutter/foundation.dart';

import '../../data/givre_exception.dart';
import '../../data/session_repository.dart';
import '../../data/stock_repository.dart';
import '../../domain/freezer.dart';
import '../../domain/movement.dart';
import '../../domain/stock.dart';
import '../submission.dart';
import '../widgets/notice_bar.dart';

/// Ce que « Annuler » peut encore défaire : les sorties qui se suivent sur la même ligne.
typedef _Undoable = ({Notice notice, KeptLine line, List<Movement> exits});

class HomeViewModel extends ChangeNotifier with Submission {
  HomeViewModel(this._sessions, this._stocks) {
    _stocks.addListener(notifyListeners);
  }

  /// Le temps laissé pour annuler, comme sur le site.
  static const undoDelay = Duration(seconds: 6);

  final SessionRepository _sessions;
  final StockRepository _stocks;

  _Undoable? _undoable;
  Timer? _undoTimer;

  /// Une sortie qui n'est pas arrivée au serveur.
  Notice? _problem;

  bool get loaded => _stocks.loaded;

  /// `null` si la personne n'a pas de foyer.
  Stock? get stock => _stocks.stock;

  /// Le message du bas de l'écran. Un problème attend que le temps d'annuler soit passé.
  Notice? get notice => _undoable?.notice ?? _problem;

  String? _chosenId;

  /// Le congélateur affiché : celui de l'onglet choisi, ou le premier. `null` s'il n'y en a pas.
  Freezer? get freezer {
    final freezers = stock?.freezers ?? const [];
    return freezers.where((it) => it.id == _chosenId).firstOrNull ??
        freezers.firstOrNull;
  }

  void choose(Freezer freezer) {
    _chosenId = freezer.id;
    notifyListeners();
  }

  List<StockLine> linesIn(Compartment compartment) =>
      stock?.linesIn(compartment, kept: _undoable?.line) ?? const [];

  /// Relit le stock. Si le serveur ne répond pas, le précédent reste affiché.
  Future<void> refresh() => submit(() => _exchange(_stocks.refresh));

  /// Sort une unité du lot le plus urgent. L'écran change sans attendre le serveur.
  Future<void> takeOut(LineKey key) async {
    // La ligne d'aujourd'hui, pas celle de l'écran : deux appuis peuvent arriver avant qu'il soit redessiné.
    final line = stock?.line(key);
    if (line == null || line.quantity == 0) return;

    final exit = Movement.exit(line.lots.first);
    final previous = _undoable?.line.key == key ? _undoable : null;
    final left = line.quantity - 1;
    _offerUndo((
      notice: Notice(
        '${line.name} : ${left > 0 ? 'il en reste $left' : 'c’était le dernier'}',
        action: 'Annuler',
        onAction: _undo,
      ),
      line: previous?.line ?? (key: key, bestBefore: line.bestBefore),
      exits: [...?previous?.exits, exit],
    ));
    await _move([exit]);
  }

  Future<void> _undo() async {
    final exits = _undoable?.exits ?? const [];
    _offerUndo(null);
    await _move([for (final exit in exits) exit.undo()]);
  }

  void _offerUndo(_Undoable? undoable) {
    _undoTimer?.cancel();
    _undoable = undoable;
    if (undoable != null) {
      _undoTimer = Timer(undoDelay, () => _offerUndo(null));
    }
    notifyListeners();
  }

  Future<void> _move(List<Movement> movements) async {
    try {
      await _exchange(() => _stocks.move(movements));
    } on GivreException catch (error) {
      if (!_stocks.hasUnsent) {
        _problem = Notice(
          'Le changement a été refusé. ${error.message}',
          action: 'Compris',
          onAction: _dismissProblem,
        );
        notifyListeners();
      }
    }
  }

  /// Tout échange réussi règle le problème ; tout échange raté le signale s'il reste des changements à envoyer.
  Future<void> _exchange(Future<void> Function() exchange) async {
    try {
      await exchange();
      _dismissProblem();
    } on GivreException {
      if (_stocks.hasUnsent) {
        _problem = Notice(
          'Pas encore enregistré : le serveur ne répond pas. Gardez l’appli ouverte.',
          action: 'Réessayer',
          onAction: refresh,
        );
        notifyListeners();
      }
      rethrow;
    }
  }

  void _dismissProblem() {
    _problem = null;
    notifyListeners();
  }

  /// Envoie d'abord ce qui attend : se déconnecter l'oublierait.
  Future<void> signOut() => submit(() async {
    await _exchange(_stocks.send);
    await _sessions.signOut();
  });

  @override
  void dispose() {
    _undoTimer?.cancel();
    _stocks.removeListener(notifyListeners);
    super.dispose();
  }
}
