import 'package:flutter/foundation.dart';

import '../data/givre_exception.dart';

/// Envoi d'un formulaire ou d'une action : un seul à la fois, et les erreurs prêtes à afficher.
/// C'est l'équivalent de `useSubmission()` du site.
mixin Submission on ChangeNotifier {
  bool _pending = false;
  bool get pending => _pending;

  GivreException? _error;

  /// Message du serveur pour ce champ de formulaire.
  String? fieldError(String field) => switch (_error) {
    Refused(:final fields) => fields[field],
    _ => null,
  };

  /// Message à montrer sous le formulaire, quand aucun champ n'est en cause.
  String? get message => switch (_error) {
    Refused(:final fields) when fields.isNotEmpty => null,
    final error => error?.message,
  };

  @protected
  Future<void> submit(Future<void> Function() send) async {
    if (_pending) return;
    _pending = true;
    clearError();
    try {
      await send();
    } on GivreException catch (error) {
      _error = error;
    } finally {
      _pending = false;
      notifyListeners();
    }
  }

  @protected
  void clearError() {
    _error = null;
    notifyListeners();
  }
}
