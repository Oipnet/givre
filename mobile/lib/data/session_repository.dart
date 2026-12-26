import 'package:flutter/foundation.dart';

import '../domain/account.dart';
import '../domain/session.dart';
import 'givre_api.dart';
import 'givre_exception.dart';

/// Seule source de vérité sur la connexion. Les écrans l'écoutent et n'appellent jamais [GivreApi] eux-mêmes.
class SessionRepository extends ChangeNotifier {
  SessionRepository(this._api) {
    // Une session peut prendre fin sur n'importe quel écran : la connexion s'ouvre alors d'elle-même.
    _api.onSessionRefused = () => _become(const SignedOut());
  }

  final GivreApi _api;

  Session _session = const SessionLoading();
  Session get session => _session;

  /// Retrouve la session enregistrée, à l'ouverture de l'appli.
  Future<void> restore() async {
    _become(const SessionLoading());
    if (!await _api.hasSession()) return _become(const SignedOut());

    try {
      await _loadAccount();
    } on GivreException catch (error) {
      // Un refus a déjà déconnecté. Une panne ne dit rien de la session : la personne pourra réessayer.
      if (_session is! SignedOut) _become(SessionUnverified(error.message));
    }
  }

  Future<void> signIn({required String email, required String password}) async {
    await _api.post('/api/auth/login', {'email': email, 'password': password});
    await _loadAccount();
  }

  /// Fait envoyer un lien de connexion. La réponse est la même que l'adresse ait un compte ou non.
  Future<void> requestLink(String email) =>
      _api.post('/api/auth/magic-link', {'email': email});

  /// Utilise le jeton d'un lien reçu par email.
  Future<void> signInWithToken(String token) async {
    await _api.post('/api/auth/magic-login', {'token': token});
    await _loadAccount();
  }

  Future<void> signOut() async {
    await _api.post('/api/auth/logout');
    _become(const SignedOut());
  }

  Future<void> _loadAccount() async {
    final json = await _api.get('/api/me');
    _become(SignedIn(Account.fromJson(json! as Map<String, dynamic>)));
  }

  void _become(Session session) {
    _session = session;
    notifyListeners();
  }
}
