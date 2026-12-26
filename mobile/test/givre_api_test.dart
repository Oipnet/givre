import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:givre/data/givre_api.dart';
import 'package:givre/data/givre_exception.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'fake_server.dart';

void main() {
  test(
    'garde les cookies reçus et les renvoie à la demande suivante',
    () async {
      final store = MemorySessionStore();
      final server = FakeServer({
        'POST /api/auth/login': (_) => replySession(),
        'GET /api/me': (_) => reply(FakeServer.account),
      });
      final api = server.api(store);

      await api.post('/api/auth/login');
      await api.get('/api/me');

      expect(store.cookies, {
        'givre_access': 'jwt',
        'givre_refresh': 'renouvellement',
      });
      expect(server.requests.first.headers, isNot(contains('cookie')));
      expect(
        server.requests.last.headers['cookie'],
        'givre_access=jwt; givre_refresh=renouvellement',
      );
    },
  );

  test('oublie un cookie que le serveur efface', () async {
    final store = MemorySessionStore({'givre_access': 'jwt'});
    final server = FakeServer({
      'POST /api/auth/logout': (_) => http.Response(
        '',
        204,
        headers: {'set-cookie': 'givre_access=; Max-Age=0; Path=/'},
      ),
    });

    await server.api(store).post('/api/auth/logout');

    expect(store.cookies, isEmpty);
  });

  test('se présente avec l’adresse de Givre, que le serveur exige', () async {
    final server = FakeServer({'POST /api/auth/login': (_) => replySession()});

    await server.api(MemorySessionStore()).post('/api/auth/login', {
      'email': 'é',
    });

    final request = server.requests.single;
    expect(request.headers['origin'], 'https://givre.example.com');
    expect(request.body, '{"email":"é"}');
    expect(request.followRedirects, isFalse);
  });

  test('range les refus de Symfony par champ', () async {
    final server = FakeServer({
      'POST /api/auth/login': (_) => refuse(
        422,
        'Refusé',
        fields: {'email': 'Cet email n’est pas valide.'},
      ),
    });

    await expectLater(
      server.api(MemorySessionStore()).post('/api/auth/login'),
      throwsA(
        isA<Refused>().having((error) => error.status, 'status', 422).having(
          (error) => error.fields,
          'fields',
          {'email': 'Cet email n’est pas valide.'},
        ),
      ),
    );
  });

  test('dit qu’il n’y a pas de réponse si le réseau échoue, tarde, ou répond autre chose', () async {
    GivreApi api(Future<http.Response> Function() answer) => GivreApi(
      Uri.parse('https://givre.example.com'),
      MemorySessionStore(),
      client: MockClient((_) => answer()),
      timeout: const Duration(milliseconds: 10),
    );

    for (final answer in [
      () async => throw http.ClientException('coupé'),
      () => Completer<http.Response>().future,
      () async => http.Response('<html>Wi-Fi de la gare</html>', 200),
    ]) {
      await expectLater(api(answer).get('/api/me'), throwsA(isA<NoAnswer>()));
    }
  });
}
