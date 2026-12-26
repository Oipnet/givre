final _link = RegExp(r'/connexion/lien#([0-9a-z]+)', caseSensitive: false);

/// Retrouve le jeton d'un lien de connexion collé, même entouré du texte de l'email.
String? readLoginToken(String text) => _link.firstMatch(text)?.group(1);
