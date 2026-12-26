import 'package:flutter/foundation.dart';

import '../../data/givre_exception.dart';
import '../../data/session_repository.dart';
import '../../domain/login_link.dart';
import '../submission.dart';

enum LoginStep { askLink, password, linkSent }

/// État et actions de l'écran de connexion, sans rien savoir de son apparence.
class LoginViewModel extends ChangeNotifier with Submission {
  LoginViewModel(this._sessions);

  final SessionRepository _sessions;

  LoginStep _step = LoginStep.askLink;
  LoginStep get step => _step;

  /// Adresse à laquelle le lien est parti.
  String _sentTo = '';
  String get sentTo => _sentTo;

  void show(LoginStep step) {
    _step = step;
    clearError();
  }

  Future<void> askLink(String email) => submit(() async {
    await _sessions.requestLink(email);
    _sentTo = email;
    _step = LoginStep.linkSent;
  });

  Future<void> signIn(String email, String password) =>
      submit(() => _sessions.signIn(email: email, password: password));

  Future<void> openPastedLink(String text) => submit(() async {
    final token = readLoginToken(text);
    if (token == null) {
      throw const Refused(422, '', {
        'token': 'Ce n’est pas un lien de connexion à Givre.',
      });
    }
    await _sessions.signInWithToken(token);
  });
}
