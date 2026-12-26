import 'account.dart';

/// Où en est la connexion. La classe est `sealed` : un `switch` qui oublie un cas ne compile pas.
sealed class Session {
  const Session();
}

/// L'appli vient de s'ouvrir et cherche une session enregistrée.
class SessionLoading extends Session {
  const SessionLoading();
}

class SignedOut extends Session {
  const SignedOut();
}

class SignedIn extends Session {
  const SignedIn(this.account);

  final Account account;
}

/// Une session est enregistrée, mais le serveur n'a pas pu dire si elle est encore valable.
class SessionUnverified extends Session {
  const SessionUnverified(this.reason);

  final String reason;
}
