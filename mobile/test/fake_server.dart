import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:givre/app.dart';
import 'package:givre/data/givre_api.dart';
import 'package:givre/data/session_repository.dart';
import 'package:givre/data/session_store.dart';
import 'package:givre/data/stock_repository.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class MemorySessionStore implements SessionStore {
  MemorySessionStore([this.cookies = const {}]);

  Map<String, String> cookies;

  @override
  Future<Map<String, String>> read() async => {...cookies};

  @override
  Future<void> write(Map<String, String> cookies) async =>
      this.cookies = {...cookies};
}

typedef Handler = http.Response Function(http.Request request);

/// Remplace le serveur Nuxt : une réponse par route, et la liste des demandes reçues.
class FakeServer {
  FakeServer([Map<String, Handler> handlers = const {}])
    : handlers = {'GET /api/households': (_) => reply([]), ...handlers};

  static const password = 'un mot de passe solide';
  static const account = {
    'id': '0198',
    'email': 'camille@example.com',
    'firstName': 'Camille',
  };

  final Map<String, Handler> handlers;
  final List<http.Request> requests = [];

  /// Tant qu'il n'a pas abouti, les réponses attendent.
  Future<void>? delay;

  late final client = MockClient((request) async {
    requests.add(request);
    await delay;
    final handler = handlers['${request.method} ${request.url.path}'];
    return handler?.call(request) ?? refuse(404, 'Route inconnue.');
  });

  GivreApi api(SessionStore store) =>
      GivreApi(Uri.parse('https://givre.example.com'), store, client: client);

  SessionRepository sessions([SessionStore? store]) =>
      SessionRepository(api(store ?? MemorySessionStore()));

  /// Ouvre l'appli sur un téléphone. Avec [signedIn], une session y est déjà enregistrée.
  Future<void> open(WidgetTester tester, {bool signedIn = false}) async {
    tester.view
      ..physicalSize = const Size(1170, 2532)
      ..devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final api = this.api(
      MemorySessionStore({if (signedIn) 'givre_refresh': 'renouvellement'}),
    );
    final sessions = SessionRepository(api);
    await sessions.restore();
    await tester.pumpWidget(
      GivreApp(sessions: sessions, stocks: StockRepository(api, sessions)),
    );
    await tester.pumpAndSettle();
  }
}

/// Touche un bouton par son texte, en défilant jusqu'à lui.
Future<void> tap(WidgetTester tester, String label) async {
  await tester.ensureVisible(find.text(label));
  await tester.pumpAndSettle();
  await tester.tap(find.text(label));
  await tester.pumpAndSettle();
}

http.Response reply(Object? json, {int status = 200}) => http.Response.bytes(
  utf8.encode(jsonEncode(json)),
  status,
  headers: {'content-type': 'application/json'},
);

/// Réponse à une connexion : pas de corps, et les deux cookies, joints par une virgule comme le fait `http`.
http.Response replySession() => http.Response(
  '',
  204,
  headers: {
    'set-cookie':
        'givre_access=jwt; Max-Age=900; Path=/; Expires=Sat, 26 Dec 2026 12:00:00 GMT; HttpOnly; Secure; SameSite=Strict,'
        'givre_refresh=renouvellement; Max-Age=15552000; Path=/; HttpOnly; Secure; SameSite=Strict',
  },
);

http.Response refuse(
  int status,
  String message, {
  Map<String, String> fields = const {},
}) => reply({
  'message': message,
  if (fields.isNotEmpty)
    'data': {
      'violations': [
        for (final MapEntry(:key, :value) in fields.entries)
          {'propertyPath': key, 'message': value},
      ],
    },
}, status: status);
