import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';

import 'fake_server.dart';

/// Parcours joués sur l'appli entière : seuls le serveur et le stockage sont remplacés.
void main() {
  Finder field(String label) => find.bySemanticsLabel(label);

  testWidgets('se connecte avec un mot de passe, puis se déconnecte', (
    tester,
  ) async {
    final server = FakeServer({
      'POST /api/auth/login': (_) => replySession(),
      'GET /api/me': (_) => reply(FakeServer.account),
      'POST /api/auth/logout': (_) => reply(null),
    });
    await server.open(tester);

    await tap(tester, 'Utiliser un mot de passe');
    await tester.enterText(field('Votre email'), ' camille@example.com ');
    await tester.enterText(field('Votre mot de passe'), FakeServer.password);
    await tap(tester, 'Se connecter');

    expect(find.text('camille@example.com'), findsOneWidget);
    expect(jsonDecode(server.requests.first.body), {
      'email': 'camille@example.com',
      'password': FakeServer.password,
    });

    await tap(tester, 'Se déconnecter');
    expect(find.text('Recevoir un lien de connexion'), findsOneWidget);
  });

  testWidgets('se connecte avec le lien reçu par email', (tester) async {
    final server = FakeServer({
      'POST /api/auth/magic-link': (_) => reply(null),
      'POST /api/auth/magic-login': (_) => replySession(),
      'GET /api/me': (_) => reply(FakeServer.account),
    });
    await server.open(tester);

    await tester.enterText(field('Votre email'), 'camille@example.com');
    await tap(tester, 'Recevoir un lien de connexion');
    expect(find.textContaining('parti à camille@example.com'), findsOneWidget);

    await tester.enterText(field('Lien reçu'), 'bonjour');
    await tap(tester, 'Se connecter');
    expect(
      find.text('Ce n’est pas un lien de connexion à Givre.'),
      findsOneWidget,
    );
    expect(server.requests, hasLength(1));

    await tester.enterText(
      field('Lien reçu'),
      'https://givre.example.com/connexion/lien#0a1b',
    );
    await tap(tester, 'Se connecter');
    expect(find.text('camille@example.com'), findsOneWidget);
    expect(jsonDecode(server.requests[1].body), {'token': '0a1b'});
  });

  testWidgets('montre les erreurs sous le champ ou sous le formulaire', (
    tester,
  ) async {
    final server = FakeServer({
      'POST /api/auth/magic-link': (_) =>
          refuse(422, 'Refusé', fields: {'email': 'Indiquez votre email.'}),
      'POST /api/auth/login': (_) =>
          refuse(401, 'Email ou mot de passe incorrect.'),
    });
    await server.open(tester);

    await tap(tester, 'Recevoir un lien de connexion');
    expect(find.text('Indiquez votre email.'), findsOneWidget);
    expect(find.text('Refusé'), findsNothing);

    await tap(tester, 'Utiliser un mot de passe');
    expect(find.text('Indiquez votre email.'), findsNothing);
    await tap(tester, 'Se connecter');
    expect(find.text('Email ou mot de passe incorrect.'), findsOneWidget);
  });

  testWidgets('un double appui n’envoie qu’une demande', (tester) async {
    final server = FakeServer({
      'POST /api/auth/magic-link': (_) => reply(null),
    });
    await server.open(tester);

    await tester.tap(find.text('Recevoir un lien de connexion'));
    await tester.tap(find.text('Recevoir un lien de connexion'));
    await tester.pumpAndSettle();

    expect(server.requests, hasLength(1));
  });

  testWidgets('sans réponse à l’ouverture, propose de réessayer', (
    tester,
  ) async {
    final server = FakeServer({
      'GET /api/me': (_) =>
          refuse(503, 'Le service est momentanément indisponible.'),
    });
    await server.open(tester, signedIn: true);
    expect(
      find.text('Le service est momentanément indisponible.'),
      findsOneWidget,
    );

    server.handlers['GET /api/me'] = (_) => reply(FakeServer.account);
    await tap(tester, 'Réessayer');
    expect(find.text('camille@example.com'), findsOneWidget);
  });
}
