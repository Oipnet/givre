import 'package:flutter_test/flutter_test.dart';
import 'package:givre/data/givre_exception.dart';
import 'package:givre/domain/login_link.dart';
import 'package:givre/domain/session.dart';
import 'package:http/http.dart' as http;

import 'fake_server.dart';

void main() {
  const saved = {'givre_refresh': 'renouvellement'};

  test(
    'sans session enregistrée, demande de se connecter sans appeler le serveur',
    () async {
      final server = FakeServer();
      final sessions = server.sessions();

      await sessions.restore();

      expect(sessions.session, isA<SignedOut>());
      expect(server.requests, isEmpty);
    },
  );

  test('retrouve la session enregistrée', () async {
    final server = FakeServer({
      'GET /api/me': (_) => reply(FakeServer.account),
    });
    final sessions = server.sessions(MemorySessionStore(saved));

    await sessions.restore();

    expect(
      sessions.session,
      isA<SignedIn>().having((it) => it.account.firstName, 'prénom', 'Camille'),
    );
  });

  test('une session refusée renvoie à la connexion', () async {
    final server = FakeServer({'GET /api/me': (_) => refuse(401, 'Expirée')});
    final sessions = server.sessions(MemorySessionStore(saved));

    await sessions.restore();

    expect(sessions.session, isA<SignedOut>());
  });

  test('une panne ou une coupure ne déconnecte pas', () async {
    for (final failure in <Handler>[
      (_) => refuse(503, 'Le service est momentanément indisponible.'),
      (_) => throw http.ClientException('coupé'),
    ]) {
      final store = MemorySessionStore(saved);
      final sessions = FakeServer({'GET /api/me': failure}).sessions(store);

      await sessions.restore();

      expect(sessions.session, isA<SessionUnverified>());
      expect(store.cookies, saved);
    }
  });

  test(
    'une déconnexion que le serveur n’a pas reçue ne déconnecte pas',
    () async {
      final server = FakeServer({
        'GET /api/me': (_) => reply(FakeServer.account),
      });
      final sessions = server.sessions(MemorySessionStore(saved));
      await sessions.restore();
      server.handlers['POST /api/auth/logout'] = (_) => refuse(503, 'Panne');

      await expectLater(sessions.signOut(), throwsA(isA<Refused>()));

      expect(sessions.session, isA<SignedIn>());
    },
  );

  test('lit le jeton d’un lien collé, même au milieu de l’email', () {
    expect(
      readLoginToken(
        'Bonjour,\nhttps://givre.example.com/connexion/lien#0a1b.2c3d\nÀ bientôt',
      ),
      '0a1b',
    );
    expect(readLoginToken('https://givre.example.com/connexion'), isNull);
  });
}
